import { NextResponse } from "next/server";
import { z } from "zod";

import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tokenSchema = z.string().uuid();

async function unsubscribe(token: string | null) {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return { ok: false as const, status: 400, code: "invalid_token" };
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return { ok: false as const, status: 503, code: "service_unavailable" };
  }

  const unsubscribedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("newsletter_subscribers")
    .update({
      consent: false,
      unsubscribed_at: unsubscribedAt,
      updated_at: unsubscribedAt,
    })
    .eq("unsubscribe_token", parsed.data)
    .select("id, resend_contact_id")
    .maybeSingle();

  if (error) {
    return { ok: false as const, status: 500, code: "update_failed" };
  }

  // The public response is deliberately idempotent and does not reveal
  // whether the token currently exists.
  if (data?.resend_contact_id && env.resendApiKey) {
    await fetch(`https://api.resend.com/contacts/${data.resend_contact_id}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ unsubscribed: true }),
    }).catch(() => null);
  }

  return { ok: true as const, status: 200, code: "unsubscribed" };
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("token");
  let shouldRedirect = url.searchParams.get("redirect") === "1";

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/x-www-form-urlencoded")) {
    const form = await request.formData();
    token = String(form.get("token") ?? token ?? "");
    shouldRedirect = form.get("redirect") === "1";
  }

  const result = await unsubscribe(token);
  if (shouldRedirect) {
    const destination = new URL("/newsletter/wypisz", url.origin);
    destination.searchParams.set("status", result.ok ? "success" : "error");
    return NextResponse.redirect(destination, 303);
  }

  return NextResponse.json(
    { ok: result.ok, code: result.code },
    {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
