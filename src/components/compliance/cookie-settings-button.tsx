"use client";

import {
  CONSENT_COOKIE_KEY,
  CONSENT_STORAGE_KEY,
  CONSENT_UPDATED_EVENT,
  type ConsentState,
} from "@/lib/consent";

const OPTIONAL_STORAGE_KEYS = [
  "templify:visitor-id",
  "templify:attribution",
  "templify:affiliate-ref",
] as const;

export function CookieSettingsButton() {
  function reopenSettings() {
    const withdrawnConsent: ConsentState = {
      necessary: true,
      analytics: false,
      marketing: false,
      updatedAt: new Date().toISOString(),
    };

    try {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      OPTIONAL_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // The cookie below still resets the server-side consent marker.
    }

    document.cookie = `${CONSENT_COOKIE_KEY}=; path=/; max-age=0; samesite=lax`;
    window.dispatchEvent(
      new CustomEvent(CONSENT_UPDATED_EVENT, {
        detail: withdrawnConsent,
      }),
    );
    window.location.reload();
  }

  return (
    <button
      type="button"
      onClick={reopenSettings}
      className="text-left transition hover:text-foreground"
    >
      Ustawienia cookies
    </button>
  );
}
