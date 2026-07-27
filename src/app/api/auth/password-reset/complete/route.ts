import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { sendEmail } from "@/lib/email/client";
import { renderPasswordChangedEmail } from "@/lib/email/templates";
import { PASSWORD_RECOVERY_COOKIE } from "@/lib/password-recovery";
import { getCanonicalUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";

export async function POST() {
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  cookieStore.delete(PASSWORD_RECOVERY_COOKIE);
  if (user?.email) {
    const content = renderPasswordChangedEmail({
      resetUrl: getCanonicalUrl("/reset-hasla/zapomniane"),
    });
    await sendEmail({
      to: user.email,
      ...content,
      messageKey: `password-reset-completed:${user.id}:${Date.now()}`,
      messageType: "password-changed",
      recipientUserId: user.id,
    });
  }
  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
