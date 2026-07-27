import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { sendEmail } from "@/lib/email/client";
import { renderPasswordResetEmail } from "@/lib/email/templates";
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit";
import { getCanonicalUrl } from "@/lib/seo";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { passwordResetRequestSchema } from "@/lib/validations/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NEUTRAL_RESPONSE = {
  ok: true,
  message:
    "Jeśli konto z tym adresem istnieje, wysłaliśmy link do ustawienia nowego hasła.",
};

function neutralResponse() {
  return NextResponse.json(NEUTRAL_RESPONSE, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const requestId = request.headers.get("x-vercel-id") ?? "local";
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Podaj poprawny adres e-mail." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = passwordResetRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "Podaj poprawny adres e-mail.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = parsed.data.email;
  const emailDigest = createHash("sha256").update(email).digest("hex").slice(0, 12);
  const clientAddress = getClientAddress(request.headers);
  const [ipLimit, emailLimit] = await Promise.all([
    consumeRateLimit("password-reset-ip", clientAddress, {
      limit: 10,
      windowMs: 60 * 60 * 1000,
    }),
    consumeRateLimit("password-reset-email", email, {
      limit: 3,
      windowMs: 60 * 60 * 1000,
    }),
  ]);

  if (!ipLimit.allowed || !emailLimit.allowed) {
    console.warn(
      JSON.stringify({
        level: "warn",
        message: "password_reset_rate_limited",
        requestId,
        emailDigest,
        durationMs: Date.now() - startedAt,
      }),
    );
    return neutralResponse();
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "password_reset_supabase_unavailable",
        requestId,
        durationMs: Date.now() - startedAt,
      }),
    );
    return neutralResponse();
  }

  const { data, error } = await supabase.auth.admin.generateLink({
    type: "recovery",
    email,
    options: {
      redirectTo: getCanonicalUrl("/reset-hasla"),
    },
  });

  if (error || !data.properties?.hashed_token) {
    // Keep the public response identical for existing and unknown accounts.
    console.info(
      JSON.stringify({
        level: "info",
        message: "password_reset_link_not_generated",
        requestId,
        emailDigest,
        authCode: error?.code ?? null,
        durationMs: Date.now() - startedAt,
      }),
    );
    return neutralResponse();
  }

  const resetUrl = new URL("/reset-hasla/potwierdz", getCanonicalUrl("/"));
  resetUrl.searchParams.set("token_hash", data.properties.hashed_token);

  const content = renderPasswordResetEmail({
    resetUrl: resetUrl.toString(),
    expiresInMinutes: 60,
  });
  const sent = await sendEmail({
    to: email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    tags: [
      { name: "type", value: "password-reset" },
      { name: "recipient", value: emailDigest },
    ],
    messageKey: `password-reset:${emailDigest}:${createHash("sha256").update(data.properties.hashed_token).digest("hex").slice(0, 16)}`,
    messageType: "password-reset",
    expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
  });

  if (sent.skipped || sent.error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "password_reset_email_not_sent",
        requestId,
        emailDigest,
        skipped: sent.skipped,
        error: sent.error ?? null,
        durationMs: Date.now() - startedAt,
      }),
    );
    return neutralResponse();
  }

  console.info(
    JSON.stringify({
      level: "info",
      message: "password_reset_email_sent",
      requestId,
      emailDigest,
      emailId: sent.id,
      durationMs: Date.now() - startedAt,
    }),
  );

  return neutralResponse();
}
