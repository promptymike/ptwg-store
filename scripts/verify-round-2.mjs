import assert from "node:assert/strict";
import { chromium, devices } from "@playwright/test";

const base = process.argv[2] ?? "https://templify.pl";
const url = new URL("/?utm_source=meta&utm_medium=paid&utm_campaign=r2_test&utm_content=test_utm", base);
const storageKey = "templify:attribution";
const metaRequest = /https:\/\/(?:www\.)?facebook\.com\/tr\/?(?:\?|$)/;
const browser = await chromium.launch({ headless: true });
const mobile = { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, serviceWorkers: "block" };

async function resizeAndThrottle(context, page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 4 * 1024 * 1024 / 8,
    uploadThroughput: 3 * 1024 * 1024 / 8,
    connectionType: "cellular4g",
  });
}

async function timedNavigation() {
  const context = await browser.newContext(mobile);
  try {
    await context.addInitScript(() => {
      window.r2Vitals = { lcp: null, cls: 0 };
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) window.r2Vitals.lcp = entry.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          if (!entry.hadRecentInput) window.r2Vitals.cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    const page = await context.newPage();
    await resizeAndThrottle(context, page);
    const response = await page.goto(url.href, { waitUntil: "load", timeout: 45_000 });
    const html = await response.text();
    await page.locator("h1#sales-title").waitFor();
    await page.waitForTimeout(1400);

    const nav = await page.evaluate(() => {
      const entry = performance.getEntriesByType("navigation")[0];
      return {
        ttfbMs: Math.round(entry.responseStart),
        lcpMs: Math.round(window.r2Vitals.lcp ?? 0),
        cls: Number(window.r2Vitals.cls.toFixed(3)),
        redirects: entry.redirectCount,
      };
    });
    const headers = response.headers();
    return {
      status: response.status(),
      vercelId: headers["x-vercel-id"] ?? null,
      vercelCache: headers["x-vercel-cache"] ?? null,
      nextCache: headers["x-nextjs-cache"] ?? null,
      cacheControl: headers["cache-control"] ?? null,
      verificationInHead: /name="facebook-domain-verification"/.test(html.split("</head>")[0]),
      ...nav,
    };
  } finally {
    await context.close();
  }
}

async function visitAndBuy({ approve, marketingClickId }) {
  const context = await browser.newContext(mobile);
  const hits = [];
  await context.route(metaRequest, (route) => {
    const params = new URL(route.request().url()).searchParams;
    hits.push(params.get("ev"));
    return route.fulfill({ status: 204 });
  });
  await context.route("**/relay-vista/**", (route) => route.abort());
  await context.route("https://www.google-analytics.com/**", (route) => route.abort());
  await context.route("https://plausible.io/api/**", (route) => route.abort());
  await context.route("**/api/analytics/event", (route) => route.fulfill({ status: 204 }));
  if (!approve) await context.route("https://connect.facebook.net/**", (route) => route.abort());
  try {
    const page = await context.newPage();
    const landing = new URL(url.href);
    if (marketingClickId) landing.searchParams.set("fbclid", "r2_QA_click");
    await page.goto(landing.href, { waitUntil: "load" });
    const readStorage = (tab) => tab.evaluate((key) => ({
      session: JSON.parse(sessionStorage.getItem(key)),
      local: JSON.parse(localStorage.getItem(key)),
    }), storageKey);
    await page.getByRole("button", { name: "Akceptuję wszystkie" }).waitFor();
    assert.equal(hits.filter((hit) => hit === "PageView").length, 0);
    assert.deepEqual(await readStorage(page), { session: null, local: null });

    const choose = page.getByRole("button", { name: approve ? "Akceptuję wszystkie" : "Odrzucam" });
    if (approve) {
      await Promise.all([
        page.waitForRequest((request) =>
          metaRequest.test(request.url()) && new URL(request.url()).searchParams.get("ev") === "PageView",
          { timeout: 12_000 },
        ),
        choose.click(),
      ]);
      await page.waitForFunction((key) => Boolean(localStorage.getItem(key)), storageKey);
    } else {
      await choose.click();
    }
    const afterChoice = await readStorage(page);
    const pageViewsAfterChoice = hits.filter((hit) => hit === "PageView").length;
    await page.getByRole("link", { name: "Sprawdź demo", exact: true }).first().click();
    await page.waitForURL(/\/planery\/planer-finansow\/demo/);
    const fullDemo = new URL(page.url()).pathname;
    await page.goto(new URL("/", base).href, { waitUntil: "load" });
    await page.getByRole("button", { name: /^Kup —/ }).click();
    await page.waitForURL(/\/checkout$/);
    await page.getByRole("link", { name: /mam już konto/i }).waitFor();
    const atGate = await readStorage(page);
    const newTab = await context.newPage();
    await newTab.goto(new URL("/logowanie?next=/checkout", base).href, { waitUntil: "load" });
    if (approve) await newTab.waitForFunction((key) => Boolean(sessionStorage.getItem(key)), storageKey);
    const recovery = await readStorage(newTab);
    const expected = approve
      ? { utm_source: "meta", utm_medium: "paid", utm_campaign: "r2_test", utm_content: "test_utm", fbclid: marketingClickId ? "r2_QA_click" : undefined }
      : null;
    for (const entry of [afterChoice.session, afterChoice.local, atGate.session, recovery.session]) {
      if (expected) {
        for (const [k, v] of Object.entries(expected)) assert.equal(entry?.[k], v, k);
        assert.ok(Date.parse(entry.captured_at));
      } else {
        assert.equal(entry, null);
      }
    }
    return { consent: approve, fullDemo, gate: new URL(page.url()).pathname, attribution: recovery.session, pageViewsBeforeChoice: 0, pageViewsAfterChoice };
  } finally {
    await context.close();
  }
}

try {
  const samples = [];
  for (let n = 0; n < 3; n++) samples.push(await timedNavigation());
  console.log(JSON.stringify({ fast4g: samples }));
  console.log(JSON.stringify(await visitAndBuy({ approve: true, marketingClickId: true })));
  console.log(JSON.stringify(await visitAndBuy({ approve: false, marketingClickId: true })));
} finally {
  await browser.close();
}
