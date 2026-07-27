import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { sendEmail } from "@/lib/email/client";
import { renderAccountDeletionEmail } from "@/lib/email/templates";
import { env } from "@/lib/env";
import { getCanonicalUrl } from "@/lib/seo";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function pseudonym(userId: string) {
  return createHash("sha256").update(`templify-account:${userId}`).digest("hex");
}

async function processDeletion(
  request: {
    id: string;
    user_id: string | null;
    email: string;
    scheduled_for: string;
  },
) {
  if (!request.user_id) return { status: "skipped" as const };
  const supabase = createSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase service client is unavailable.");

  const startedAt = new Date().toISOString();
  const { data: claimed } = await supabase
    .from("account_deletion_requests")
    .update({ status: "processing", updated_at: startedAt })
    .eq("id", request.id)
    .eq("status", "requested")
    .select("id")
    .maybeSingle();
  if (!claimed) return { status: "skipped" as const };

  const subject = pseudonym(request.user_id);
  const anonymousEmail = `deleted+${subject.slice(0, 20)}@privacy.templify.pl`;
  const originalEmail = request.email.toLowerCase();

  try {
    const updates = await Promise.all([
      supabase
        .from("orders")
        .update({ email: anonymousEmail })
        .eq("user_id", request.user_id),
      supabase
        .from("newsletter_subscribers")
        .update({
          email: anonymousEmail,
          consent: false,
          unsubscribed_at: startedAt,
          resend_contact_id: null,
        })
        .eq("email", originalEmail),
      supabase
        .from("support_requests")
        .update({ name: "Usunięty użytkownik", email: anonymousEmail })
        .or(`user_id.eq.${request.user_id},email.eq.${originalEmail}`),
      supabase
        .from("gift_codes")
        .update({ purchaser_email: anonymousEmail })
        .eq("purchaser_email", originalEmail),
      supabase
        .from("gift_codes")
        .update({ recipient_email: anonymousEmail, recipient_name: null })
        .eq("recipient_email", originalEmail),
      supabase
        .from("affiliate_referrals")
        .update({ customer_email: anonymousEmail })
        .eq("customer_email", originalEmail),
      supabase
        .from("email_outbox")
        .update({
          recipient_email: anonymousEmail,
          subject: "Zanonimizowany zapis wysyłki",
          html_body: "<p>Dane wiadomości usunięto na wniosek użytkownika.</p>",
          text_body: "Dane wiadomości usunięto na wniosek użytkownika.",
          headers: {},
          tags: [],
        })
        .or(
          `recipient_user_id.eq.${request.user_id},recipient_email.eq.${originalEmail}`,
        ),
    ]);

    const updateError = updates.find((result) => result.error)?.error;
    if (updateError) throw updateError;

    const { error: authError } = await supabase.auth.admin.deleteUser(
      request.user_id,
    );
    if (authError) throw authError;

    const completedAt = new Date().toISOString();
    const { error: requestError } = await supabase
      .from("account_deletion_requests")
      .update({
        status: "completed",
        completed_at: completedAt,
        email: anonymousEmail,
        anonymized_subject: subject,
        reason: null,
      })
      .eq("id", request.id);
    if (requestError) throw requestError;

    // This final notification is deliberately not persisted in the outbox:
    // after deletion we must not recreate a durable copy of the address.
    const content = renderAccountDeletionEmail({
      accountUrl: getCanonicalUrl("/"),
      scheduledFor: request.scheduled_for,
      completed: true,
    });
    await sendEmail({ to: originalEmail, ...content });
    return { status: "completed" as const };
  } catch (error) {
    await supabase
      .from("account_deletion_requests")
      .update({
        status: "requested",
        reason: "automated_processing_failed",
      })
      .eq("id", request.id)
      .eq("status", "processing");
    throw error;
  }
}

async function handleCron(request: Request) {
  if (!env.cronSecret) {
    return NextResponse.json(
      { ok: false, error: "cron_secret_missing" },
      { status: 503 },
    );
  }
  if (request.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "supabase_missing" }, { status: 503 });
  }
  const { data, error } = await supabase
    .from("account_deletion_requests")
    .select("id, user_id, email, scheduled_for")
    .eq("status", "requested")
    .lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(20);
  if (error) {
    return NextResponse.json({ ok: false, error: "request_read_failed" }, { status: 500 });
  }

  let completed = 0;
  let failed = 0;
  for (const deletion of data ?? []) {
    try {
      const result = await processDeletion(deletion);
      if (result.status === "completed") completed += 1;
    } catch (processingError) {
      failed += 1;
      console.error(
        JSON.stringify({
          level: "error",
          message: "account_deletion_failed",
          requestId: deletion.id,
          error:
            processingError instanceof Error
              ? processingError.message
              : String(processingError),
        }),
      );
    }
  }
  return NextResponse.json({
    ok: failed === 0,
    processed: data?.length ?? 0,
    completed,
    failed,
  });
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
