"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

import {
  CONSENT_UPDATED_EVENT,
  hasMarketingConsent,
  readConsentFromStorage,
} from "@/lib/consent";
import {
  clearMetaEventQueue,
  flushMetaEventQueue,
} from "@/lib/meta-events";

type MetaWindow = Window & {
  fbq?: (...args: unknown[]) => void;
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

function getConsent() {
  return hasMarketingConsent();
}

function getServerConsent() {
  return false;
}

export function MetaPixel() {
  const pathname = usePathname();
  const enabled = useSyncExternalStore(
    subscribeToConsent,
    getConsent,
    getServerConsent,
  );
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    const fbq = (window as MetaWindow).fbq;

    if (!enabled) {
      fbq?.("consent", "revoke");
      if (readConsentFromStorage()?.marketing === false) {
        clearMetaEventQueue();
      }
      lastTrackedPath.current = null;
      return;
    }

    if (!fbq) {
      return;
    }

    const grantConsent = () => {
      if (hasMarketingConsent()) {
        fbq("consent", "grant");
        flushMetaEventQueue();
      }
    };

    grantConsent();
    // The Meta loader can finish replaying its initial `revoke` command just
    // after a very fast consent click. Reassert the still-valid choice after
    // initialization so queued conversions are reliably released.
    const grantTimers = [250, 1_000].map((delay) =>
      window.setTimeout(grantConsent, delay),
    );

    // The initial PageView is queued by the base snippet while consent is
    // revoked. Granting consent releases it; only client-side navigations need
    // an additional PageView.
    if (
      lastTrackedPath.current !== null &&
      lastTrackedPath.current !== pathname
    ) {
      fbq("track", "PageView");
    }

    lastTrackedPath.current = pathname;

    return () => {
      grantTimers.forEach(window.clearTimeout);
    };
  }, [enabled, pathname]);

  return null;
}
