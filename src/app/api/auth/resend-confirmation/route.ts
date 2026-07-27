import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { normalizeAuthRedirectPath } from "@/lib/auth-url";
import { sendEmail } from "@/lib/email/client";
import { renderSignupConfirmationEmail } from "@/lib/email/templates";
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit";
import { getCanonicalUrl } from "@/lib/seo";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { passwordResetRequestSchema } from "@/lib/validations/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NEUTRAL_MESSAGE =
  "Jeśli konto oczekuje na aktywację, wysłaliśmy nowy link.";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Podaj poprawny e-mail." }, { status: 400 });
  }

  const parsed = passwordResetRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Podaj poprawny e-mail." }, { status: 400 });
  }

  const email = parsed.data.email;
  const emailDigest = createHash("sha256").update(email).digest("hex").slice(0, 12);
  const [ipLimit, emailLimit] = await Promise.all([
    consumeRateLimit("resend-confirmation-ip", getClientAddress(request.headers), {
      limit: 8,
      windowMs: 60 * 60_000,
    }),
    consumeRateLimit("resend-confirmation-email", email, {
      limit: 3,
      windowMs: 60 * 60_000,
    }),
  ]);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    return NextResponse.json({ ok: true, message: NEUTRAL_MESSAGE });
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, message: NEUTRAL_MESSAGE });
  }

  const nextPath = normalizeAuthRedirectPath(
    typeof (body as { nextPath?: unknown }).nextPath === "string"
      ? (body as { nextPath: string }).nextPath
      : "/konto",
  );
  const { data, error } = await supabase.auth.admin.generateLink({
    type: "magiclink",
    email,
    options: { redirectTo: getCanonicalUrl(nextPath) },
  });

  if (error || !data.properties?.hashed_token) {
    console.info(
      JSON.stringify({
        level: "info",
        message: "signup_resend_link_not_generated",
        emailDigest,
        authCode: error?.code ?? null,
      }),
    );
    return NextResponse.json({ ok: true, message: NEUTRAL_MESSAGE });
  }

  const confirmationUrl = new URL("/aktywuj-konto", getCanonicalUrl("/"));
  confirmationUrl.searchParams.set("token_hash", data.properties.hashed_token);
  confirmationUrl.searchParams.set("type", "magiclink");
  confirmationUrl.searchParams.set("next", nextPath);
  const content = renderSignupConfirmationEmail({
    confirmationUrl: confirmationUrl.toString(),
  });
  const tokenDigest = createHash("sha256")
    .update(data.properties.hashed_token)
    .digest("hex")
    .slice(0, 16);
  await sendEmail({
    to: email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    tags: [{ name: "type", value: "signup-confirmation-resend" }],
    messageKey: `signup-confirmation-resend:${data.user.id}:${tokenDigest}`,
    messageType: "signup-confirmation",
    recipientUserId: data.user.id,
    expiresAt: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
  });

  return NextResponse.json({ ok: true, message: NEUTRAL_MESSAGE });
}
