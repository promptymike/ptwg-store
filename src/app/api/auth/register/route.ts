import { createHash } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { normalizeAuthRedirectPath } from "@/lib/auth-url";
import { sendEmail } from "@/lib/email/client";
import { renderSignupConfirmationEmail } from "@/lib/email/templates";
import { CURRENT_TERMS_VERSION } from "@/lib/legal-readiness";
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit";
import { getCanonicalUrl } from "@/lib/seo";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { registerSchema } from "@/lib/validations/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = registerSchema.extend({
  acceptedTerms: z.literal(true),
  nextPath: z.string().max(300).optional().default("/konto"),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Nieprawidłowe dane formularza." },
      { status: 400 },
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "Sprawdź dane formularza.",
      },
      { status: 400 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const emailDigest = createHash("sha256")
    .update(email)
    .digest("hex")
    .slice(0, 12);
  const [ipLimit, emailLimit] = await Promise.all([
    consumeRateLimit("register-ip", getClientAddress(request.headers), {
      limit: 8,
      windowMs: 60 * 60_000,
    }),
    consumeRateLimit("register-email", email, {
      limit: 3,
      windowMs: 60 * 60_000,
    }),
  ]);

  if (!ipLimit.allowed || !emailLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.",
      },
      { status: 429 },
    );
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      {
        ok: false,
        message: "Rejestracja jest chwilowo niedostępna.",
      },
      { status: 503 },
    );
  }

  const acceptedAt = new Date().toISOString();
  const nextPath = normalizeAuthRedirectPath(parsed.data.nextPath);
  const { data, error } = await supabase.auth.admin.generateLink({
    type: "signup",
    email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        terms_accepted_at: acceptedAt,
        terms_version: CURRENT_TERMS_VERSION,
        privacy_notice_acknowledged_at: acceptedAt,
      },
      redirectTo: getCanonicalUrl(nextPath),
    },
  });

  if (error || !data.properties?.hashed_token) {
    const alreadyExists =
      error?.code === "email_exists" ||
      error?.message.toLowerCase().includes("already");
    console.info(
      JSON.stringify({
        level: "info",
        message: "signup_link_not_generated",
        emailDigest,
        authCode: error?.code ?? null,
      }),
    );
    return NextResponse.json(
      {
        ok: false,
        code: alreadyExists ? "user_already_registered" : "signup_failed",
        message: alreadyExists
          ? "Konto z tym adresem już istnieje. Zaloguj się albo wyślij nowy link aktywacyjny."
          : "Nie udało się utworzyć konta. Spróbuj ponownie.",
      },
      { status: alreadyExists ? 409 : 400 },
    );
  }

  const confirmationUrl = new URL("/aktywuj-konto", getCanonicalUrl("/"));
  confirmationUrl.searchParams.set(
    "token_hash",
    data.properties.hashed_token,
  );
  confirmationUrl.searchParams.set("type", "signup");
  confirmationUrl.searchParams.set("next", nextPath);

  const content = renderSignupConfirmationEmail({
    confirmationUrl: confirmationUrl.toString(),
  });
  const tokenDigest = createHash("sha256")
    .update(data.properties.hashed_token)
    .digest("hex")
    .slice(0, 16);
  const sent = await sendEmail({
    to: email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    tags: [
      { name: "type", value: "signup-confirmation" },
      { name: "recipient", value: emailDigest },
    ],
    messageKey: `signup-confirmation:${data.user.id}:${tokenDigest}`,
    messageType: "signup-confirmation",
    recipientUserId: data.user.id,
    expiresAt: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
  });

  if (sent.error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "signup_confirmation_queued_after_provider_error",
        emailDigest,
        outboxId: sent.outboxId,
      }),
    );
  }

  return NextResponse.json(
    {
      ok: true,
      message:
        "Konto zostało utworzone. Sprawdź skrzynkę i kliknij link aktywacyjny.",
    },
    { status: 201 },
  );
}
