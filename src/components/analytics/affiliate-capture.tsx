"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { clearAffiliateRef, writeAffiliateRef } from "@/lib/affiliate";
import {
  CONSENT_UPDATED_EVENT,
  hasAnalyticsConsent,
} from "@/lib/consent";

/**
 * Mounts in the (store) layout so any landing on the site captures a
 * `?ref=` code into localStorage. Bounded to one read on mount — we
 * don't strip the param from the URL because it's harmless and lets
 * the affiliate verify the link they shared.
 */
export function AffiliateCapture() {
  const pathname = usePathname();
  useEffect(() => {
    if (typeof window === "undefined") return;

    function capture() {
      if (!hasAnalyticsConsent()) {
        clearAffiliateRef();
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const code = params.get("ref");
      if (code) writeAffiliateRef(code);
    }

    capture();
    window.addEventListener(CONSENT_UPDATED_EVENT, capture);
    return () => window.removeEventListener(CONSENT_UPDATED_EVENT, capture);
  }, [pathname]);
  return null;
}
