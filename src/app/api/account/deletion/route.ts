import { NextResponse } from "next/server";
import { z } from "zod";

import { sendEmail } from "@/lib/email/client";
import { renderAccountDeletionEmail } from "@/lib/email/templates";
import { getCanonicalUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const schema = z.object({ confirmation: z.literal("USUŃ KONTO") });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) return NextResponse.json({ ok: false }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Wpisz dokładnie: USUŃ KONTO" },
      { status: 400 },
    );
  }
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });
  const scheduledFor = new Date(Date.now() + 14 * 24 * 60 * 60_000).toISOString();
  const { data, error } = await supabase
    .from("account_deletion_requests")
    .insert({
      user_id: user.id,
      email: user.email,
      scheduled_for: scheduledFor,
    })
    .select("id, scheduled_for")
    .single();
  if (error?.code === "23505") {
    return NextResponse.json({ ok: true, message: "Wniosek jest już aktywny." });
  }
  if (error || !data) {
    return NextResponse.json(
      { ok: false, message: "Nie udało się zapisać wniosku." },
      { status: 500 },
    );
  }
  const content = renderAccountDeletionEmail({
    accountUrl: getCanonicalUrl("/konto#ustawienia"),
    scheduledFor: data.scheduled_for,
  });
  await sendEmail({
    to: user.email,
    ...content,
    messageKey: `account-deletion-requested:${data.id}`,
    messageType: "account-deletion-requested",
    recipientUserId: user.id,
    expiresAt: data.scheduled_for,
  });
  return NextResponse.json({
    ok: true,
    message:
      "Wniosek zapisany. Konto pozostanie aktywne przez 14 dni i w tym czasie możesz anulować usunięcie.",
  });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("account_deletion_requests")
    .update({ status: "cancelled", cancelled_at: now })
    .eq("user_id", user.id)
    .in("status", ["requested", "processing"])
    .select("id, email, scheduled_for")
    .maybeSingle();
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  if (data) {
    const content = renderAccountDeletionEmail({
      accountUrl: getCanonicalUrl("/konto#ustawienia"),
      scheduledFor: data.scheduled_for,
      cancelled: true,
    });
    await sendEmail({
      to: data.email,
      ...content,
      messageKey: `account-deletion-cancelled:${data.id}`,
      messageType: "account-deletion-cancelled",
      recipientUserId: user.id,
    });
  }
  return NextResponse.json({
    ok: true,
    message: "Wniosek o usunięcie został anulowany.",
  });
}
