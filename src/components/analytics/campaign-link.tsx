"use client";

import Link from "next/link";
import { useSyncExternalStore, type ComponentProps } from "react";

import { getCampaignQuery, subscribeToCampaignTags } from "@/lib/attribution";
import { appendCampaignTags, readCampaignTags } from "@/lib/campaign-navigation";

const emptyQuery = () => "";

export function CampaignLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const query = useSyncExternalStore(subscribeToCampaignTags, getCampaignQuery, emptyQuery);
  const target = query ? appendCampaignTags(href, readCampaignTags(new URLSearchParams(query))) : href;
  return <Link {...props} href={target} />;
}
