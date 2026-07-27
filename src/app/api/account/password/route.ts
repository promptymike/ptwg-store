import { NextResponse } from "next/server";
import { z } from "zod";

import { sendEmail } from "@/lib/email/client";
import { renderPasswordChangedEmail } from "@/lib/email/templates";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getCanonicalUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z
  .object({
    currentPassword: z.string().min(8).max(128),
    password: z.string().min(8).max(128),
    passwordConfirmation: z.string(),
  })
  .refine((value) => value.password === value.passwordConfirmation, {
    path: ["passwordConfirmation"],
  })
  .refine((value) => value.password !== value.currentPassword, {
    path: ["password"],
  });

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const limit = await consumeRateLimit("account-password", user.id, {
    limit: 5,
    windowMs: 60 * 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, message: "Zbyt wiele prób. Spróbuj ponownie później." },
      { status: 429 },
    );
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Sprawdź obecne i nowe hasło. Nowe hasła muszą być identyczne." },
      { status: 400 },
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    current_password: parsed.data.currentPassword,
  });
  if (error) {
    return NextResponse.json(
      { ok: false, message: "Obecne hasło jest nieprawidłowe albo zmiana nie może zostać wykonana." },
      { status: 400 },
    );
  }
  if (user.email) {
    const content = renderPasswordChangedEmail({
      resetUrl: getCanonicalUrl("/reset-hasla/zapomniane"),
    });
    await sendEmail({
      to: user.email,
      ...content,
      messageKey: `password-changed:${user.id}:${Date.now()}`,
      messageType: "password-changed",
      recipientUserId: user.id,
    });
  }
  return NextResponse.json({ ok: true, message: "Hasło zostało zmienione." });
}
