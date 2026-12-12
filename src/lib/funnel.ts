export const funnelEvents = ["lp_view", "mini_demo_85", "full_demo_open", "buy_click"] as const;
export type FunnelEvent = (typeof funnelEvents)[number];

export const campaignLabel = /^[a-zA-Z0-9_-]{1,64}$/;
