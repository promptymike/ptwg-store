"use client";

import { capturePostHogException } from "@/lib/analytics/posthog-client";

export function reportClientError(input: {
  message: string;
  source?: string;
  stack?: string;
  digest?: string;
}) {
  const message = String(input.message ?? "unknown").slice(0, 300);
  const error = new Error(message);
  if (input.stack) error.stack = input.stack.slice(0, 2_000);

  capturePostHogException(error, {
    source: input.source?.slice(0, 200),
    digest: input.digest,
    path: window.location.pathname,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
  });
}

// Uncaught errors and rejected promises are captured by posthog-js. This
// component remains as a stable layout hook while route error boundaries call
// reportClientError() with Next.js-specific digest metadata.
export function ErrorReporter() {
  return null;
}
