"use client";

import type { User } from "@supabase/supabase-js";
import posthog, {
  type CaptureOptions,
  type CaptureResult,
  type Properties,
} from "posthog-js";

import { hasAnalyticsConsent } from "@/lib/consent";
import { sanitizeAnalyticsProperties } from "@/lib/analytics/privacy";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
const POSTHOG_REGION_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com";
const POSTHOG_PROXY_PATH = "/relay-vista";
const POSTHOG_UI_HOST = POSTHOG_REGION_HOST.includes("eu.i.posthog.com")
  ? "https://eu.posthog.com"
  : "https://us.posthog.com";

const SENSITIVE_PROPERTY_KEYS = new Set([
  "access_token",
  "authorization",
  "code",
  "confirmation_token",
  "password",
  "refresh_token",
  "token",
  "token_hash",
]);
const POSTHOG_PROPERTY_DENYLIST = [...SENSITIVE_PROPERTY_KEYS].filter(
  (key) => key !== "token",
);

const URL_PROPERTY_KEYS = new Set([
  "$current_url",
  "$external_click_url",
  "$initial_current_url",
  "$referrer",
  "$session_entry_url",
  "href",
  "url",
]);

let initialized = false;
let identifiedUserId: string | null = null;

function stripUrlSecrets(value: unknown) {
  if (typeof value !== "string" || !value) return value;

  try {
    const url = new URL(value, window.location.origin);
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return value.split(/[?#]/, 1)[0];
  }
}

function sanitizeProperties(
  properties: Properties | undefined,
  options: { preserveIngestionToken?: boolean } = {},
) {
  if (!properties) return properties;

  const sanitized: Properties = sanitizeAnalyticsProperties(properties);
  if (options.preserveIngestionToken && properties.token === POSTHOG_KEY) {
    sanitized.token = POSTHOG_KEY;
  }
  for (const key of Object.keys(sanitized)) {
    if (
      SENSITIVE_PROPERTY_KEYS.has(key.toLowerCase()) &&
      !(options.preserveIngestionToken && key.toLowerCase() === "token")
    ) {
      delete sanitized[key];
      continue;
    }

    if (URL_PROPERTY_KEYS.has(key)) {
      sanitized[key] = stripUrlSecrets(sanitized[key]);
    }
  }

  const elements = sanitized.$elements;
  if (Array.isArray(elements)) {
    sanitized.$elements = elements.map((element) => {
      if (!element || typeof element !== "object" || Array.isArray(element)) {
        return element;
      }

      const next = { ...(element as Record<string, unknown>) };
      delete next.attr__value;
      if (typeof next.attr__href === "string") {
        next.attr__href = stripUrlSecrets(next.attr__href);
      }
      return next;
    });
  }

  return sanitized;
}

function sanitizeCapture(result: CaptureResult | null) {
  if (!result) return null;

  return {
    ...result,
    // Current PostHog SDKs add their public project token to event properties
    // before this hook. It is required for ingestion and must not be confused
    // with a user-supplied token, which is removed before capture below.
    properties:
      sanitizeProperties(result.properties, {
        preserveIngestionToken: true,
      }) ?? {},
    $set: sanitizeProperties(result.$set),
    $set_once: sanitizeProperties(result.$set_once),
  };
}

export function initializePostHog() {
  if (
    initialized ||
    !POSTHOG_KEY ||
    typeof window === "undefined" ||
    !hasAnalyticsConsent()
  ) {
    return initialized;
  }

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_PROXY_PATH,
    ui_host: POSTHOG_UI_HOST,
    defaults: "2026-06-25",
    person_profiles: "identified_only",
    persistence: "localStorage+cookie",
    cookie_expiration: 180,
    secure_cookie: window.location.protocol === "https:",
    cross_subdomain_cookie: false,
    opt_out_capturing_by_default: true,
    opt_out_persistence_by_default: true,
    opt_out_capturing_persistence_type: "localStorage",
    consent_persistence_name: "templify-posthog-consent",
    respect_dnt: true,
    capture_pageview: "history_change",
    capture_pageleave: true,
    mask_all_text: true,
    mask_all_element_attributes: true,
    autocapture: {
      dom_event_allowlist: ["click", "submit"],
      element_allowlist: [
        "a",
        "button",
        "form",
        "input",
        "select",
        "textarea",
        "label",
      ],
      css_selector_ignorelist: [
        ".ph-no-autocapture",
        "[data-ph-no-autocapture]",
        ".ph-no-capture",
        "[data-ph-no-capture]",
      ],
      element_attribute_ignorelist: [
        "value",
        "data-value",
        "data-token",
        "data-secret",
      ],
      capture_copied_text: false,
    },
    rageclick: true,
    capture_dead_clicks: true,
    capture_heatmaps: true,
    capture_exceptions: true,
    capture_performance: {
      network_timing: true,
      web_vitals: true,
    },
    disable_session_recording: false,
    enable_recording_console_log: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "*",
      blockSelector: ".ph-no-capture, [data-ph-no-capture]",
      recordCrossOriginIframes: false,
      recordHeaders: false,
      recordBody: false,
      maskCapturedNetworkRequestFn: (request) => ({
        ...request,
        name: stripUrlSecrets(request.name) as string,
      }),
      collectFonts: false,
      slimDOMOptions: "all",
    },
    disable_capture_url_hashes: true,
    mask_personal_data_properties: true,
    custom_personal_data_properties: [
      "email",
      "token",
      "token_hash",
      "code",
    ],
    // `token` cannot be listed here because it is PostHog's required public
    // ingestion key. App-supplied token properties are removed by
    // sanitizeProperties before posthog.capture is called.
    property_denylist: POSTHOG_PROPERTY_DENYLIST,
    before_send: sanitizeCapture,
  });

  initialized = true;
  return true;
}

export function syncPostHogConsent(
  enabled: boolean,
  options: { capturePageview?: boolean } = {},
) {
  if (!enabled) {
    if (!initialized) return;
    posthog.stopSessionRecording();
    posthog.opt_out_capturing();
    identifiedUserId = null;
    return;
  }

  if (!initializePostHog()) return;
  posthog.opt_in_capturing({ captureEventName: false });
  posthog.startSessionRecording({ sampling: true });
  if (options.capturePageview) {
    posthog.capture("$pageview");
  }
}

export function capturePostHogEvent(
  name: string,
  properties: Properties = {},
  options?: CaptureOptions,
) {
  if (!hasAnalyticsConsent() || !initializePostHog()) return;
  posthog.capture(name, sanitizeProperties(properties), options);
}

export function capturePostHogException(
  error: unknown,
  properties: Properties = {},
) {
  if (!hasAnalyticsConsent() || !initializePostHog()) return;
  posthog.captureException(error, sanitizeProperties(properties));
}

export function identifyPostHogUser(user: User) {
  if (!hasAnalyticsConsent() || !initializePostHog()) return;
  if (identifiedUserId === user.id && posthog.get_distinct_id() === user.id) {
    return;
  }

  const provider =
    typeof user.app_metadata?.provider === "string"
      ? user.app_metadata.provider
      : undefined;

  posthog.identify(user.id, {
    auth_provider: provider,
    account_created_at: user.created_at,
  });
  identifiedUserId = user.id;
}

export function resetPostHogIdentity() {
  if (!initialized) return;

  const analyticsAllowed = hasAnalyticsConsent();
  posthog.reset();
  identifiedUserId = null;
  if (analyticsAllowed) {
    posthog.opt_in_capturing({ captureEventName: false });
    posthog.startSessionRecording({ sampling: true });
  }
}

export function isPostHogConfigured() {
  return Boolean(POSTHOG_KEY);
}
