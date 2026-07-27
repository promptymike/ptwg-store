import type { Metadata } from "next";

import { PolitykaCookiesContent } from "@/components/legal/polityka-cookies-content";
import { buildCanonicalMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  return buildCanonicalMetadata({
    title: "Polityka cookies",
    description:
      "Informacje o wykorzystaniu plików cookies, pamięci przeglądarki i zgodach użytkownika w templify.pl.",
    path: "/polityka-cookies",
  });
}

export default function CookiesPolicyPage() {
  return <PolitykaCookiesContent />;
}
