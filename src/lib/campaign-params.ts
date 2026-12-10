export const campaignFieldLimits = {
  utm_source: 120,
  utm_medium: 120,
  utm_campaign: 160,
  utm_content: 160,
  utm_term: 160,
  fbclid: 500,
} as const;

export type CampaignField = keyof typeof campaignFieldLimits;
export type CampaignParams = Partial<Record<CampaignField, string>>;

const fields = Object.keys(campaignFieldLimits) as CampaignField[];

export function readCampaignParams(getValue: (key: CampaignField) => unknown): CampaignParams {
  const params: CampaignParams = {};

  for (const key of fields) {
    const raw = getValue(key);
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (!value || /[\u0000-\u001f\u007f]/.test(value)) continue;
    if (key === "fbclid" && (!/^[\w-]+$/.test(value) || value.length > campaignFieldLimits[key])) continue;
    params[key] = value.slice(0, campaignFieldLimits[key]);
  }

  return params;
}
