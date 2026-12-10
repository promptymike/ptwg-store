"use client";

import { CONSENT_STORAGE_KEY, CONSENT_UPDATED_EVENT, readConsentFromStorage } from "@/lib/consent";
import { readCampaignParams, type CampaignParams } from "@/lib/campaign-params";

export const ATTRIBUTION_STORAGE_KEY = "templify:attribution";
const ATTRIBUTION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type Attribution = CampaignParams & { captured_at: string };
let landing: Attribution | null = null;

function readStored(kind: "sessionStorage" | "localStorage"): Attribution | null {
  try {
    const raw = window[kind].getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw);
    const capturedAt = Date.parse(stored?.captured_at);
    if (!Number.isFinite(capturedAt) || capturedAt > Date.now() ||
        Date.now() - capturedAt >= ATTRIBUTION_TTL_MS) {
      window[kind].removeItem(ATTRIBUTION_STORAGE_KEY);
      return null;
    }
    const params = readCampaignParams((key) => stored[key]);
    return Object.keys(params).length ? { ...params, captured_at: stored.captured_at } : null;
  } catch {
    return null;
  }
}

function persist(kind: "sessionStorage" | "localStorage", attribution: Attribution | null) {
  try {
    if (attribution) {
      const serialized = JSON.stringify(attribution);
      if (window[kind].getItem(ATTRIBUTION_STORAGE_KEY) !== serialized) {
        window[kind].setItem(ATTRIBUTION_STORAGE_KEY, serialized);
      }
    } else {
      window[kind].removeItem(ATTRIBUTION_STORAGE_KEY);
    }
  } catch {
    // Unavailable storage must never interrupt shopping or authentication.
  }
}

function permitted(attribution: Attribution | null, consent: ReturnType<typeof readConsentFromStorage>) {
  if (!attribution) return null;
  const { captured_at, fbclid, ...utm } = attribution;
  const params = {
    ...(consent?.analytics === true ? utm : {}),
    ...(consent?.marketing === true && fbclid ? { fbclid } : {}),
  };
  return Object.keys(params).length ? { ...params, captured_at } : null;
}

export function captureAttributionFromLocation() {
  if (typeof window === "undefined") return null;

  const url = new URL(window.location.href);
  const incoming = readCampaignParams((key) => url.searchParams.get(key));
  const consent = readConsentFromStorage();
  if (landing && Date.now() - Date.parse(landing.captured_at) >= ATTRIBUTION_TTL_MS) {
    landing = null;
  }
  if (Object.keys(incoming).length && !landing) {
    landing = { ...incoming, captured_at: new Date().toISOString() };
  }
  if (!consent) return null;

  // A tagged tab has its own first touch. An untagged tab (e.g. a magic link)
  // reuses the seven-day backup without refreshing its expiry.
  const stored = readStored("sessionStorage") ?? readStored("localStorage");
  const source = landing ?? stored;
  const attribution = permitted(source, consent);
  persist("sessionStorage", attribution);
  // A second tab with older session attribution must not erase a newer backup.
  const backup = readStored("localStorage");
  const permittedBackup = permitted(backup, consent);
  persist("localStorage",
    attribution && (!permittedBackup || attribution.captured_at >= permittedBackup.captured_at)
      ? attribution
      : permittedBackup);
  return attribution;
}

export function clearCampaignAttribution() {
  landing = null;
  persist("sessionStorage", null);
  persist("localStorage", null);
}

export function readCheckoutAttribution() {
  return captureAttributionFromLocation();
}

export function readAttribution() {
  if (typeof window === "undefined") return null;
  const consent = readConsentFromStorage();
  if (consent?.analytics !== true) return null;
  const attribution = permitted(readStored("sessionStorage") ?? readStored("localStorage"), consent);
  if (!attribution) return null;

  const { fbclid: _clickId, ...analyticsAttribution } = attribution;
  return Object.keys(analyticsAttribution).length > 1 ? analyticsAttribution : null;
}

export function subscribeToAttributionConsent(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CONSENT_STORAGE_KEY) callback();
  };
  window.addEventListener(CONSENT_UPDATED_EVENT, callback);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(CONSENT_UPDATED_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}
