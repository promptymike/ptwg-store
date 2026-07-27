import { createHash } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { sendEmail } from "@/lib/email/client";
import { renderEmailChangeEmail } from "@/lib/email/templates";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getCanonicalUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

const schema = z.object({
  newEmail: z.string().trim().toLowerCase().email().max(254),
  currentPassword: z.string().max(128).optional().default(""),
});

function confirmationUrl(tokenHash: string) {
  const url = new URL("/potwierdz-email", getCanonicalUrl("/"));
  url.searchParams.set("token_hash", tokenHash);
  url.searchParams.set("type", "email_change");
  return url.toString();
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) return NextResponse.json({ ok: false }, { status: 401 });
  const limit = await consumeRateLimit("account-email", user.id, {
    limit: 3,
    windowMs: 60 * 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, message: "Zbyt wiele prób. Spróbuj ponownie później." },
      { status: 429 },
    );
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.newEmail === user.email.toLowerCase()) {
    return NextResponse.json(
      { ok: false, message: "Podaj inny, poprawny adres e-mail." },
      { status: 400 },
    );
  }

  const providers = new Set(
    (user.identities ?? []).map((identity) => identity.provider),
  );
  if (providers.has("email")) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { ok: false, message: "Podaj obecne hasło." },
        { status: 400 },
      );
    }
    const sessionClient = await createSupabaseServerClient();
    const { error: passwordError } =
      !sessionClient
        ? { error: new Error("Supabase unavailable") }
        : await sessionClient.auth.signInWithPassword({
            email: user.email,
            password: parsed.data.currentPassword,
          });
    if (passwordError) {
      return NextResponse.json(
        { ok: false, message: "Obecne hasło jest nieprawidłowe." },
        { status: 400 },
      );
    }
  } else {
    const signedInAt = user.last_sign_in_at
      ? new Date(user.last_sign_in_at).getTime()
      : 0;
    if (Date.now() - signedInAt > 15 * 60_000) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Dla bezpieczeństwa wyloguj się, zaloguj ponownie przez Google i wróć do tej operacji.",
        },
        { status: 403 },
      );
    }
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });
  const currentEmail = user.email.toLowerCase();
  const newEmail = parsed.data.newEmail;
  const [currentResult, newResult] = await Promise.all([
    admin.auth.admin.generateLink({
      type: "email_change_current",
      email: currentEmail,
      newEmail,
      options: { redirectTo: getCanonicalUrl("/konto#ustawienia") },
    }),
    admin.auth.admin.generateLink({
      type: "email_change_new",
      email: currentEmail,
      newEmail,
      options: { redirectTo: getCanonicalUrl("/konto#ustawienia") },
    }),
  ]);
  if (
    currentResult.error ||
    newResult.error ||
    !currentResult.data.properties?.hashed_token ||
    !newResult.data.properties?.hashed_token
  ) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Nie udało się rozpocząć zmiany. Sprawdź, czy nowy adres nie jest już zajęty.",
      },
      { status: 400 },
    );
  }

  const currentContent = renderEmailChangeEmail({
    confirmationUrl: confirmationUrl(
      currentResult.data.properties.hashed_token,
    ),
    otherAddress: newEmail,
    sentToNewAddress: false,
  });
  const newContent = renderEmailChangeEmail({
    confirmationUrl: confirmationUrl(newResult.data.properties.hashed_token),
    otherAddress: currentEmail,
    sentToNewAddress: true,
  });
  const keyPart = (token: string) =>
    createHash("sha256").update(token).digest("hex").slice(0, 16);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60_000).toISOString();
  await Promise.all([
    sendEmail({
      to: currentEmail,
      ...currentContent,
      messageKey: `email-change-current:${user.id}:${keyPart(currentResult.data.properties.hashed_token)}`,
      messageType: "email-change-current",
      recipientUserId: user.id,
      expiresAt,
    }),
    sendEmail({
      to: newEmail,
      ...newContent,
      messageKey: `email-change-new:${user.id}:${keyPart(newResult.data.properties.hashed_token)}`,
      messageType: "email-change-new",
      recipientUserId: user.id,
      expiresAt,
    }),
  ]);

  return NextResponse.json({
    ok: true,
    message:
      "Wysłaliśmy potwierdzenia na obecny i nowy adres. Zmiana nastąpi po kliknięciu obu wiadomości.",
  });
}
