import { readCampaignParams, type CampaignParams } from "@/lib/campaign-params";

export type CampaignTags = Omit<CampaignParams, "fbclid">;

export function readCampaignTags(params: URLSearchParams): CampaignTags {
  // Free-form input such as email addresses, URLs and click IDs must not
  // become navigation context. These values are campaign labels only.
  const { fbclid: _clickId, ...tags } = readCampaignParams((key) => {
    if (key === "fbclid") return null;
    const value = params.get(key)?.trim();
    return value && /^[\p{L}\p{N}_.~ -]+$/u.test(value) ? value : null;
  });
  return tags;
}

export function appendCampaignTags(href: string, tags: CampaignTags): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const origin = "https://templify.local";
  const target = new URL(href, origin);
  if (target.origin !== origin) return href;

  for (const [key, value] of Object.entries(tags)) {
    if (value && !target.searchParams.get(key)) target.searchParams.set(key, value);
  }
  return target.pathname + target.search + target.hash;
}
