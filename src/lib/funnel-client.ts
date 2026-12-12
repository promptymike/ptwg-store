"use client";

import { getCampaignQuery } from "@/lib/attribution";
import { campaignLabel, type FunnelEvent } from "@/lib/funnel";

const sent = new Set<FunnelEvent>();
const endpoint = "/api/funnel-count";

export function countFunnelEvent(event: FunnelEvent) {
  try {
    if (navigator.webdriver === true || sent.has(event)) return;
    const params = new URLSearchParams(getCampaignQuery());
    const campaign = params.get("utm_campaign") ?? "";
    const content = params.get("utm_content") ?? "";
    const body = new Blob([JSON.stringify({
      event_name: event,
      utm_campaign: campaignLabel.test(campaign) ? campaign : "",
      utm_content: campaignLabel.test(content) ? content : "",
    })], { type: "application/json" });
    sent.add(event);
    try {
      if (navigator.sendBeacon?.(endpoint, body)) return;
    } catch {
      // A blocked beacon can still fall back to a keepalive request.
    }
    void fetch(endpoint, {
      method: "POST", body, keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
    }).catch(() => {});
  } catch {
    // Metrics must never interrupt the planner or navigation.
  }
}
