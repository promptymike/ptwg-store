"use client";

import Script from "next/script";
import { useEffect, useRef, useSyncExternalStore } from "react";

import {
  CONSENT_UPDATED_EVENT,
  hasAnalyticsConsent,
  hasMarketingConsent,
} from "@/lib/consent";
import { env } from "@/lib/env";
import { GOOGLE_ADS_ID } from "@/lib/google-ads";

type GoogleTagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

function subscribeToConsent(onChange: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  window.addEventListener(CONSENT_UPDATED_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(CONSENT_UPDATED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getAnalyticsConsent() {
  return hasAnalyticsConsent();
}

function getMarketingConsent() {
  return hasMarketingConsent();
}

function getServerConsent() {
  return false;
}

export function GoogleAnalyticsTracker() {
  const analyticsEnabled = useSyncExternalStore(
    subscribeToConsent,
    getAnalyticsConsent,
    getServerConsent,
  );
  const marketingEnabled = useSyncExternalStore(
    subscribeToConsent,
    getMarketingConsent,
    getServerConsent,
  );
  const measurementId = env.gaMeasurementId;
  const configuredDestinations = useRef(new Set<string>());

  useEffect(() => {
    const googleWindow = window as GoogleTagWindow;
    googleWindow.dataLayer = googleWindow.dataLayer ?? [];
    googleWindow.gtag =
      googleWindow.gtag ??
      (function gtag() {
        // Keep the native gtag.js command shape (an Arguments object).
        // eslint-disable-next-line prefer-rest-params
        googleWindow.dataLayer?.push(arguments);
      } as (...args: unknown[]) => void);

    const gtag = googleWindow.gtag;
    gtag("consent", "update", {
      analytics_storage: analyticsEnabled ? "granted" : "denied",
      ad_storage: marketingEnabled ? "granted" : "denied",
      ad_user_data: marketingEnabled ? "granted" : "denied",
      ad_personalization: marketingEnabled ? "granted" : "denied",
    });

    const destinations = [
      // Advanced Consent Mode keeps the Ads destination visible to Google's
      // verifier while all advertising consent signals remain denied. In that
      // state gtag.js cannot store advertising cookies or personalize ads.
      GOOGLE_ADS_ID,
      analyticsEnabled && measurementId ? measurementId : null,
    ].filter((id): id is string => Boolean(id));

    for (const destination of destinations) {
      if (configuredDestinations.current.has(destination)) {
        continue;
      }

      gtag("config", destination);
      configuredDestinations.current.add(destination);
    }
  }, [analyticsEnabled, marketingEnabled, measurementId]);

  return (
    <Script
      id="google-tag-loader"
      src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`}
      strategy="afterInteractive"
    />
  );
}
