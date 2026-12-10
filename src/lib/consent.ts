export type ConsentState = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
};

export const CONSENT_STORAGE_KEY = "templify-cookie-consent";
export const CONSENT_COOKIE_KEY = "templify_cookie_consent";
export const CONSENT_UPDATED_EVENT = "templify-consent-updated";

export function readConsentFromStorage() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored) return JSON.parse(stored) as Partial<ConsentState>;
  } catch {
    // The consent cookie also works in contexts with blocked local storage.
  }

  try {
    const cookie = document.cookie.split("; ").find((value) => value.startsWith(CONSENT_COOKIE_KEY + "="));
    return cookie
      ? JSON.parse(decodeURIComponent(cookie.slice(CONSENT_COOKIE_KEY.length + 1))) as Partial<ConsentState>
      : null;
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent() {
  const consent = readConsentFromStorage();
  return consent?.analytics === true;
}

export function hasMarketingConsent() {
  const consent = readConsentFromStorage();
  return consent?.marketing === true;
}
