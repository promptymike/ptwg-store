"use client";

import {
  CONSENT_COOKIE_KEY,
  CONSENT_STORAGE_KEY,
  CONSENT_UPDATED_EVENT,
  type ConsentState,
} from "@/lib/consent";

import { clearCampaignAttribution } from "@/lib/attribution";

const OPTIONAL_STORAGE_KEYS = [
  "templify:visitor-id",

  "templify:affiliate-ref",
] as const;

function deleteOptionalCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
  document.cookie = `${name}=; path=/; domain=.templify.pl; max-age=0; samesite=lax`;
}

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
      Object.keys(window.localStorage)
        .filter(
          (key) =>
            key === "templify-posthog-consent" || key.startsWith("ph_"),
        )
        .forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // The cookie below still resets the server-side consent marker.
    }

    document.cookie = `${CONSENT_COOKIE_KEY}=; path=/; max-age=0; samesite=lax`;
    document.cookie
      .split(";")
      .map((cookie) => cookie.split("=")[0]?.trim())
      .filter(
        (name): name is string =>
          Boolean(
            name &&
              (name === "_ga" ||
                name.startsWith("_ga_") ||
                name === "_gid" ||
                name.startsWith("_gat") ||
                name.startsWith("_gcl_") ||
                name.startsWith("_gac_") ||
                name.startsWith("ph_")),
          ),
      )
      .forEach(deleteOptionalCookie);
    clearCampaignAttribution();
    deleteOptionalCookie("_fbp");
    deleteOptionalCookie("_fbc");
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
