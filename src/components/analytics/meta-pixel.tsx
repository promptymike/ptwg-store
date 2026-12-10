"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

import {
  CONSENT_UPDATED_EVENT,
  hasMarketingConsent,
  readConsentFromStorage,
} from "@/lib/consent";
import { clearMetaEventQueue, flushMetaEventQueue } from "@/lib/meta-events";

const META_PIXEL_ID = "1944238486270939";

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  push?: (...args: unknown[]) => void;
  queue?: unknown[][];
  loaded?: boolean;
  version?: string;
};
type MetaWindow = Window & { fbq?: Fbq; _fbq?: Fbq };

function subscribeToConsent(onChange: () => void) {
  window.addEventListener(CONSENT_UPDATED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_UPDATED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getServerConsent() {
  return false;
}

function getOrLoadPixel() {
  const trackingWindow = window as MetaWindow;
  if (trackingWindow.fbq) return trackingWindow.fbq;

  const fbq: Fbq = (...args) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue?.push(args);
  };
  fbq.push = fbq;
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = "2.0";
  trackingWindow.fbq = fbq;
  trackingWindow._fbq ??= fbq;

  fbq("consent", "grant");
  fbq("set", "autoConfig", true, META_PIXEL_ID);
  fbq("init", META_PIXEL_ID);
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.append(script);

  return fbq;
}

export function MetaPixel() {
  const pathname = usePathname();
  const enabled = useSyncExternalStore(subscribeToConsent, hasMarketingConsent, getServerConsent);
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !hasMarketingConsent()) {
      (window as MetaWindow).fbq?.("consent", "revoke");
      if (readConsentFromStorage()?.marketing === false) clearMetaEventQueue();
      lastTrackedPath.current = null;
      return;
    }

    const fbq = getOrLoadPixel();
    fbq("consent", "grant");
    if (lastTrackedPath.current !== pathname) {
      fbq("track", "PageView");
      lastTrackedPath.current = pathname;
    }
    flushMetaEventQueue();
  }, [enabled, pathname]);

  return null;
}
