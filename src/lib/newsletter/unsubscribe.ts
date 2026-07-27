import { getCanonicalUrl } from "@/lib/seo";

export function buildNewsletterUnsubscribeUrl(token: string) {
  const url = new URL("/newsletter/wypisz", getCanonicalUrl("/"));
  url.searchParams.set("token", token);
  return url.toString();
}

export function buildNewsletterOneClickUrl(token: string) {
  const url = new URL("/api/newsletter/unsubscribe", getCanonicalUrl("/"));
  url.searchParams.set("token", token);
  return url.toString();
}

export function newsletterUnsubscribeHeaders(token: string) {
  return {
    "List-Unsubscribe": `<${buildNewsletterOneClickUrl(token)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}
