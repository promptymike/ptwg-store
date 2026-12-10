const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const EXTERNAL_CALLBACKS = new Set([
  "/api/stripe/webhook",
  "/api/webhooks/resend",
  "/api/newsletter/unsubscribe",
  // Browser security reports can use an opaque Origin (for example from a
  // sandboxed frame). This write-only collector validates size and rate-limits;
  // it has no access to account data or business mutations.
  "/api/csp-report",
]);

/** Browser mutation requests must originate from this deployment. Server
 * callbacks retain their own signature/token verification in the handler;
 * the CSP collector uses its own size and rate limits. */
export function isCrossOriginMutation(request: Request) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/") || SAFE_METHODS.has(request.method)) return false;
  if (EXTERNAL_CALLBACKS.has(url.pathname) || url.pathname.startsWith("/api/cron/")) return false;

  const origin = request.headers.get("origin");
  if (origin !== null) {
    // Next's internal URL can use localhost while the browser uses 127.0.0.1
    // or a custom deployment domain. Host is the browser-visible authority.
    const host = request.headers.get("host") ?? url.host;
    const expectedOrigin = `${url.protocol}//${host}`;
    return origin !== expectedOrigin;
  }
  const site = request.headers.get("sec-fetch-site");
  return site === "cross-site" || site === "same-site";
}

export function isPrivateApiPath(pathname: string) {
  return /^\/api\/(?:account|admin|auth|checkout|finance-pro|gift|library|planner-instances|push|tester-feedback)(?:\/|$)/.test(pathname)
    || /^\/api\/planners\/[^/]+\/embed$/.test(pathname);
}
