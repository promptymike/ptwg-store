import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { normalizeAuthRedirectPath } from "@/lib/auth-url";
import { appendCampaignTags, readCampaignTags } from "@/lib/campaign-navigation";
import { getCurrentProfile } from "@/lib/session";

export const metadata: Metadata = {
  title: "Logowanie",
  robots: {
    index: false,
    follow: false,
  },
};

type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
    auth_error?: string;
    [key: string]: string | string[] | undefined;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = await searchParams;
  const profile = await getCurrentProfile();
  const nextPath = normalizeAuthRedirectPath(resolvedSearchParams.next ?? "/konto");

  if (profile) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(resolvedSearchParams)) {
      if (typeof value === "string") query.set(key, value);
    }
    redirect(appendCampaignTags(nextPath, readCampaignTags(query)));
  }

  const rawAuthError = resolvedSearchParams.auth_error?.trim();
  const initialFeedback = rawAuthError
    ? `Link z maila nie mógł zostać zweryfikowany (${rawAuthError}). Zaloguj się ręcznie lub poproś o wysłanie nowego linku.`
    : null;

  return (
    <div className="shell section-space">
      <AuthCard
        mode="login"
        nextPath={nextPath}
        initialFeedback={initialFeedback}
      />
    </div>
  );
}
