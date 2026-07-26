import type { Metadata } from "next";

import { RegulaminContent } from "@/components/legal/regulamin-content";
import { buildCanonicalMetadata } from "@/lib/seo";
import { getSiteSettingsSnapshot } from "@/lib/supabase/store";

// The customer-facing terms are code-owned and intentionally do not read from
// content_pages.
export function generateMetadata(): Metadata {
  return buildCanonicalMetadata({
    title: "Regulamin",
    description:
      "Regulamin serwisu templify.pl — zasady zakupów treści i usług cyfrowych, płatności Stripe, reklamacje, odstąpienie od umowy i licencja na korzystanie z produktów.",
    path: "/regulamin",
  });
}

export default async function TermsPage() {
  const identity = await getSiteSettingsSnapshot();
  return <RegulaminContent identity={identity} />;
}
