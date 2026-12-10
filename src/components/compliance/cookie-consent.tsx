"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  CONSENT_COOKIE_KEY,
  CONSENT_STORAGE_KEY,
  CONSENT_UPDATED_EVENT,
  type ConsentState,
  readConsentFromStorage,
} from "@/lib/consent";

type CookieConsentBannerProps = {
  initialHasConsent: boolean;
};

type ConsentCategory = "necessary" | "analytics" | "marketing";

function writeConsent(consent: ConsentState) {
  const serialized = JSON.stringify(consent);
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
  } catch {
    // private mode or storage quota — safe to ignore, cookie still persists
  }
  try {
    document.cookie = `${CONSENT_COOKIE_KEY}=${encodeURIComponent(serialized)}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  } catch {
    // no-op
  }
  try {
    window.dispatchEvent(
      new CustomEvent(CONSENT_UPDATED_EVENT, {
        detail: consent,
      }),
    );
  } catch {
    // no-op
  }
}

function buildConsentState(
  overrides: Partial<Omit<ConsentState, "updatedAt">>,
): ConsentState {
  return {
    necessary: true,
    analytics: overrides.analytics ?? false,
    marketing: overrides.marketing ?? false,
    updatedAt: new Date().toISOString(),
  };
}

function subscribeToConsent(onChange: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  window.addEventListener("storage", onChange);
  window.addEventListener(CONSENT_UPDATED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CONSENT_UPDATED_EVENT, onChange);
  };
}

let cachedConsentSnapshot: Partial<ConsentState> | null = null;
let cachedConsentRaw: string | null = "";

function getConsentSnapshot(): Partial<ConsentState> | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
  if (raw === cachedConsentRaw) {
    return cachedConsentSnapshot;
  }

  cachedConsentRaw = raw;
  cachedConsentSnapshot = readConsentFromStorage();
  return cachedConsentSnapshot;
}

const SERVER_HAS_CONSENT_SENTINEL: Partial<ConsentState> = Object.freeze({});

export function CookieConsentBanner({
  initialHasConsent,
}: CookieConsentBannerProps) {
  const getServerSnapshot = useCallback(
    () => (initialHasConsent ? SERVER_HAS_CONSENT_SENTINEL : null),
    [initialHasConsent],
  );
  const consent = useSyncExternalStore(
    subscribeToConsent,
    getConsentSnapshot,
    getServerSnapshot,
  );
  const [dismissed, setDismissed] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPreviewLightboxOpen, setIsPreviewLightboxOpen] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isSettingsOpen) {
      settingsRef.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus();
    }
  }, [isSettingsOpen]);

  useEffect(() => {
    const banner = bannerRef.current;
    const spacer = spacerRef.current;
    if (!banner || !spacer) return;
    // Keep the last links scrollable above the fixed consent panel, including
    // when settings expand or the phone changes orientation.
    const resize = () => {
      spacer.style.height = `${Math.ceil(banner.getBoundingClientRect().height) + 28}px`;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(banner);
    return () => observer.disconnect();
  }, [consent, dismissed, isPreviewLightboxOpen]);

  useEffect(() => {
    if (consent) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync checkbox from external store
      setAnalytics(Boolean(consent.analytics));
      setMarketing(Boolean(consent.marketing));
    }
  }, [consent]);

  useEffect(() => {
    function syncPreviewHash() {
      setIsPreviewLightboxOpen(window.location.hash.startsWith("#preview-"));
    }

    syncPreviewHash();
    window.addEventListener("hashchange", syncPreviewHash);
    return () => window.removeEventListener("hashchange", syncPreviewHash);
  }, []);

  const saveConsent = useCallback((next: ConsentState) => {
    writeConsent(next);
    setDismissed(true);
    setIsSettingsOpen(false);
  }, []);

  if (consent !== null || dismissed || isPreviewLightboxOpen) {
    return null;
  }

  // Compact consent card. On desktop it stays in the corner instead of
  // floating over the main purchase CTA.
  return (
    <>
    <div ref={spacerRef} aria-hidden="true" />
    <div ref={bannerRef} role="region" aria-label="Cookies i prywatność" className="pointer-events-none fixed inset-x-0 bottom-2 z-0 max-h-[calc(100dvh-16px)] overflow-y-auto overscroll-contain px-2 sm:inset-x-auto sm:bottom-4 sm:left-4 sm:w-[min(410px,calc(100vw-2rem))] sm:px-0" onKeyDown={(event) => {
      if (event.key === "Escape" && isSettingsOpen) {
        event.preventDefault();
        setIsSettingsOpen(false);
        settingsButtonRef.current?.focus();
      }
    }}>
      <div className="pointer-events-auto mx-auto max-w-5xl space-y-2 sm:mx-0 sm:max-w-none">
        {isSettingsOpen ? (
          <div ref={settingsRef} id="cookie-category-settings" className="rounded-lg border border-border bg-card p-3 shadow-md">
            <div className="grid gap-2">
              {[
                {
                  key: "necessary" as ConsentCategory,
                  label: "Niezbędne",
                  description: "Wymagane do działania sklepu, logowania i biblioteki.",
                  checked: true,
                  disabled: true,
                },
                {
                  key: "analytics" as ConsentCategory,
                  label: "Analityczne",
                  description:
                    "Pomiar stron, kliknięć i zamaskowane nagrania sesji wyłącznie po zgodzie.",
                  checked: analytics,
                  disabled: false,
                },
                {
                  key: "marketing" as ConsentCategory,
                  label: "Marketingowe",
                  description:
                    "Meta Pixel i Google Ads pomagają mierzyć reklamy i tworzyć trafniejsze kampanie.",
                  checked: marketing,
                  disabled: false,
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className={`flex items-start justify-between gap-3 rounded-[1.1rem] border border-border/70 bg-secondary/45 p-3 transition ${item.disabled ? "opacity-70" : "cursor-pointer hover:border-primary/30"}`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    disabled={item.disabled}
                    onChange={(event) => {
                      if (item.key === "analytics") {
                        setAnalytics(event.target.checked);
                      }
                      if (item.key === "marketing") {
                        setMarketing(event.target.checked);
                      }
                    }}
                    className="mt-1 size-4 shrink-0 accent-[var(--color-foreground)]"
                  />
                </label>
              ))}
            </div>
          </div>
        ) : null}

        <div className="rounded-lg border border-border bg-card px-3 pt-2.5 pb-2 text-foreground shadow-md">
          <p className="text-[13px] leading-[18px]">
            Niezbędne cookies obsługują sklep. Analityczne i reklamowe włączymy za Twoją zgodą.
          </p>
          <div className="mt-1.5 grid grid-cols-[auto_1fr_1.35fr] items-stretch gap-1.5 text-xs leading-4 font-semibold">
            <button
              ref={settingsButtonRef}
              aria-controls={isSettingsOpen ? "cookie-category-settings" : undefined}
              aria-expanded={isSettingsOpen}
              type="button"
              onClick={() => {
                if (isSettingsOpen) {
                  saveConsent(
                    buildConsentState({ analytics, marketing }),
                  );
                  return;
                }
                setIsSettingsOpen(true);
              }}
              className="min-h-11 rounded px-1.5 underline decoration-current/50 underline-offset-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-1"
            >
              {isSettingsOpen ? "Zapisz wybór" : "Ustawienia"}
            </button>
            <button
              type="button"
              onClick={() =>
                saveConsent(
                  buildConsentState({ analytics: false, marketing: false }),
                )
              }
              className="min-h-11 rounded border border-border px-1.5 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-1"
            >
              Odrzucam
            </button>
            <button
              type="button"
              onClick={() =>
                saveConsent(
                  buildConsentState({ analytics: true, marketing: true }),
                )
              }
              className="min-h-11 rounded border border-border px-1.5 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-1"
            >
              Akceptuję wszystkie
            </button>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
