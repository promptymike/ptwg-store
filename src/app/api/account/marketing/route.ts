import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const schema = z.object({ enabled: z.boolean() });
const CONSENT_VERSION = "2026-07-27-account-v1";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) return NextResponse.json({ ok: false }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });
  const now = new Date().toISOString();
  const { error } = await supabase.from("newsletter_subscribers").upsert(
    {
      email: user.email.toLowerCase(),
      user_id: user.id,
      source: "account-settings",
      consent: parsed.data.enabled,
      consented_at: parsed.data.enabled ? now : null,
      consent_version: parsed.data.enabled ? CONSENT_VERSION : null,
      unsubscribed_at: parsed.data.enabled ? null : now,
      updated_at: now,
    },
    { onConflict: "email" },
  );
  return error
    ? NextResponse.json({ ok: false, message: "Nie udało się zapisać preferencji." }, { status: 500 })
    : NextResponse.json({
        ok: true,
        message: parsed.data.enabled
          ? "Wiadomości marketingowe zostały włączone."
          : "Wiadomości marketingowe zostały wyłączone.",
      });
}
