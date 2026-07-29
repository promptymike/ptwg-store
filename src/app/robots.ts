import type { MetadataRoute } from "next";

import { SEO_SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/api/",
        "/auth/",
        "/konto/",
        "/biblioteka",
        "/checkout",
        "/koszyk",
        "/lista-zyczen",
        "/logowanie",
        "/rejestracja",
        "/reset-hasla",
        "/aktywuj-konto",
        "/potwierdz-email",
        "/newsletter/wypisz",
        "/pomoc/zgloszenie/",
        "/narzedzia/",
        "/planery/*/demo",
        "/szukaj",
      ],
    },
    sitemap: `${SEO_SITE_URL}/sitemap.xml`,
    host: SEO_SITE_URL,
  };
}
