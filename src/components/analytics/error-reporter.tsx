"use client";

import { useEffect } from "react";

// Operational telemetry, not marketing: client-side crashes use a page-scoped
// identifier. Nothing is persisted in localStorage without analytics consent.

const MAX_REPORTS_PER_PAGELOAD = 5;

let reportsSent = 0;
let pageLoadId: string | null = null;

function getVisitorId(): string {
  pageLoadId ??=
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `error-${crypto.randomUUID()}`
      : `error-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return pageLoadId;
}

export function reportClientError(input: {
  message: string;
  source?: string;
  stack?: string;
  digest?: string;
}) {
  if (reportsSent >= MAX_REPORTS_PER_PAGELOAD) return;
  reportsSent += 1;

  const message = String(input.message ?? "unknown").slice(0, 300);
  const path = window.location.pathname;

  const body = JSON.stringify({
    name: "client_error",
    visitorId: getVisitorId(),
    path,
    properties: {
      message,
      source: input.source?.slice(0, 200),
      stack: input.stack?.slice(0, 600),
      digest: input.digest,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
    },
  });

  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/analytics/event",
        new Blob([body], { type: "application/json" }),
      );
    } else {
      void fetch("/api/analytics/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
    }
  } catch {
    // never let error reporting throw
  }
}

/** Global listeners for uncaught errors and promise rejections. */
export function ErrorReporter() {
  useEffect(() => {
    function onError(event: ErrorEvent) {
      reportClientError({
        message: event.message,
        source: `${event.filename ?? ""}:${event.lineno ?? 0}`,
        stack: event.error instanceof Error ? event.error.stack : undefined,
      });
    }

    function onRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      reportClientError({
        message:
          reason instanceof Error
            ? reason.message
            : `unhandledrejection: ${String(reason).slice(0, 200)}`,
        stack: reason instanceof Error ? reason.stack : undefined,
      });
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
