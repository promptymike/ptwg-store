import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { expect, test } from "@playwright/test";

function source(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function decodePostHogPayload(payload: Buffer) {
  try {
    return gunzipSync(payload).toString("utf8");
  } catch {
    return payload.toString("utf8");
  }
}

test("PostHog stays consent-gated and masks sensitive session data", () => {
  const posthogClient = source("src/lib/analytics/posthog-client.ts");
  const nextConfig = source("next.config.ts");
  const provider = source("src/components/analytics/analytics-provider.tsx");

  expect(posthogClient).toContain("opt_out_capturing_by_default: true");
  expect(posthogClient).toContain("opt_out_persistence_by_default: true");
  expect(posthogClient).toContain("!hasAnalyticsConsent()");
  expect(posthogClient).toContain("respect_dnt: true");
  expect(posthogClient).toContain("maskAllInputs: true");
  expect(posthogClient).toContain("recordHeaders: false");
  expect(posthogClient).toContain("recordBody: false");
  expect(posthogClient).toContain("property_denylist: POSTHOG_PROPERTY_DENYLIST");
  expect(posthogClient).toContain("preserveIngestionToken: true");
  expect(posthogClient).toContain("posthog.identify(user.id");
  expect(posthogClient).toContain("posthog.reset()");
  expect(posthogClient).toContain('const POSTHOG_PROXY_PATH = "/relay-vista"');
  expect(posthogClient).toContain("api_host: POSTHOG_PROXY_PATH");
  expect(nextConfig).toContain('const posthogProxyPath = "/relay-vista"');
  expect(nextConfig).toContain("https://eu.i.posthog.com/:path*");
  expect(provider).toContain(
    "capturePostHogEvent(payload.name, payload.properties)",
  );
});

test("storefront loads cleanly and starts PostHog only after consent", async ({
  browser,
}) => {
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  });

  // PostHog intentionally suppresses likely bots. Present this browser as a
  // regular visitor so the test can verify the real ingestion boundary.
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", {
      configurable: true,
      get: () => false,
    });
    Object.defineProperty(Navigator.prototype, "userAgentData", {
      configurable: true,
      get: () => ({
        brands: [
          { brand: "Chromium", version: "140" },
          { brand: "Google Chrome", version: "140" },
        ],
        mobile: false,
        platform: "Windows",
      }),
    });
  });
  const page = await context.newPage();

  const posthogRequests: string[] = [];
  const posthogPayloads: Buffer[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("posthog.com") ||
      request.url().includes("/relay-vista/")
    ) {
      posthogRequests.push(request.url());
      if (/\/relay-vista\/(?:e|i\/v0\/e)\//.test(request.url())) {
        const payload = request.postDataBuffer();
        if (payload?.length) posthogPayloads.push(payload);
      }
    }
  });

  await page.goto("/");
  await expect(page.locator("body")).not.toHaveText("");
  await expect(
    page.locator(
      "[data-nextjs-dialog], .vite-error-overlay, #webpack-dev-server-client-overlay",
    ),
  ).toHaveCount(0);
  await page.waitForTimeout(750);
  expect(posthogRequests).toEqual([]);

  await page.screenshot({ path: "test-results/posthog-runtime-home.png" });
  await page.getByRole("button", { name: "Akceptuję wszystkie" }).click();

  await expect
    .poll(() => posthogRequests.length, { timeout: 10_000 })
    .toBeGreaterThan(0);
  expect(posthogRequests.some((url) => url.includes("/relay-vista/"))).toBeTruthy();
  expect(posthogRequests.some((url) => url.includes("eu.i.posthog.com"))).toBeFalsy();
  await expect
    .poll(
      () =>
        posthogRequests.filter((url) =>
          /\/relay-vista\/(?:e|i\/v0\/e)\//.test(url),
        ).length,
      { timeout: 10_000 },
    )
    .toBeGreaterThan(0);

  const ingestionRequestsBeforeProduct = posthogRequests.filter((url) =>
    /\/relay-vista\/(?:e|i\/v0\/e)\//.test(url),
  ).length;
  await page.goto("/planery/adhd-flow");
  await expect
    .poll(
      () =>
        posthogRequests.filter((url) =>
          /\/relay-vista\/(?:e|i\/v0\/e)\//.test(url),
        ).length,
      { timeout: 10_000 },
    )
    .toBeGreaterThan(ingestionRequestsBeforeProduct);
  await expect
    .poll(
      () =>
        posthogPayloads.some((payload) =>
          decodePostHogPayload(payload).includes("view_product"),
        ),
      { timeout: 10_000 },
    )
    .toBeTruthy();

  await context.close();
});

test("the storefront no longer renders an automatic PWA install prompt", () => {
  const bootstrap = source("src/components/pwa/pwa-bootstrap.tsx");

  expect(bootstrap).not.toContain("beforeinstallprompt");
  expect(bootstrap).not.toContain("Zainstaluj Templify");
  expect(bootstrap).toContain('navigator.serviceWorker');
  expect(bootstrap).toContain("return null");
});

test("mobile planner pages expose price and purchase CTA before features", () => {
  const plannerPage = source("src/app/(store)/planery/[slug]/page.tsx");
  const mobilePurchase = plannerPage.indexOf(
    '<div className="mt-5 space-y-3 sm:hidden">',
  );
  const features = plannerPage.indexOf('<ul className="mt-6 grid gap-3');

  expect(mobilePurchase).toBeGreaterThan(-1);
  expect(features).toBeGreaterThan(mobilePurchase);
  expect(plannerPage).toContain("<AddToCartButton product={cartProduct} fullWidth />");
  expect(plannerPage).toContain('className="mt-5 hidden gap-3 sm:grid sm:grid-cols-2"');
});

test("Supabase persists only the small checkout lifecycle", () => {
  const provider = source("src/components/analytics/analytics-provider.tsx");
  const route = source("src/app/api/analytics/event/route.ts");

  expect(provider).toMatch(
    /SUPABASE_PERSISTED_EVENTS\s*=\s*new Set<AnalyticsEventName>\(\[\s*"begin_checkout",\s*"purchase",?\s*\]\)/,
  );
  expect(route).toContain(
    'const SUPABASE_EVENT_NAMES = new Set(["begin_checkout", "purchase"]);',
  );
  expect(route).toContain("if (!SUPABASE_EVENT_NAMES.has(parsed.data.name))");
  expect(route).toContain("skipped: true");
});

test("experiment impressions and clicks are not mislabeled as funnel events", () => {
  const heroCta = source("src/components/experiments/hero-cta.tsx");
  const bundleCta = source("src/components/cart/bundle-checkout-button.tsx");

  expect(heroCta).toContain('track("cta_impression"');
  expect(heroCta).toContain('track("cta_click"');
  expect(heroCta).not.toContain('track("begin_checkout"');
  expect(bundleCta).toContain('track("cta_impression"');
  expect(bundleCta).not.toContain('track("page_view"');
});
