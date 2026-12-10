"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import {
  captureAttributionFromLocation,
  subscribeToAttributionConsent,
} from "@/lib/attribution";

export function CampaignAttributionCapture() {
  const pathname = usePathname();
  const query = useSearchParams().toString();

  useEffect(() => {
    captureAttributionFromLocation();
  }, [pathname, query]);

  useEffect(() => {
    return subscribeToAttributionConsent(() => {
      captureAttributionFromLocation();
    });
  }, []);

  return null;
}
