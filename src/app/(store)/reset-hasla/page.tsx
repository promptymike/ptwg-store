import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { PasswordResetForm } from "@/components/auth/password-reset-form";
import { PASSWORD_RECOVERY_COOKIE } from "@/lib/password-recovery";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Ustaw nowe hasło",
  robots: {
    index: false,
    follow: false,
  },
  referrer: "no-referrer",
};

export default async function ResetPasswordPage() {
  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
  const hasRecoveryProof =
    cookieStore.get(PASSWORD_RECOVERY_COOKIE)?.value === "1";

  if (!user || !hasRecoveryProof) {
    redirect("/reset-hasla/zapomniane");
  }

  return (
    <div className="shell section-space">
      <PasswordResetForm />
    </div>
  );
}
