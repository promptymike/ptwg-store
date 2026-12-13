import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { catchUp } from "../../src/lib/planners/finance-owned/recurring";

const base = "http://127.0.0.1:34177";
const planner = "/narzedzia/planer-finansow";
const date = "2026-12-12";
const rule = { id: 1770000000000, active: true, day: 5, freq: "monthly", lastApplied: null,
  type: "expense", name: "Czynsz", category: "Dom", amount: 800 };
const coffee = { id: 1, type: "expense", category: "Jedzenie", description: "Kawa", amount: 15, date };
const user = { id: "00000000-0000-4000-8000-000000000001" };
let version: number;
let state: Record<string, string>;
let owns: boolean;
let writes: number;
let mixed = false;
let feedback: Record<string, unknown> | null;
let limited = false;
let saveGate: Promise<void> | undefined;
const feedbackUrl = "/api/planner-instances/planer-finansow/feedback";
const financeId = "a1100001-2026-4000-8000-000000000001";
const adhdId = "a1100002-2026-4000-8000-000000000002";
const bookId = "00000000-0000-4000-8000-000000000011";
const book = { id: bookId, slug: "czytanie", name: "E-book na dobry początek", format: "PDF", file_path: "book.pdf" };
const finance = { id: financeId, slug: "planer-finansow", name: "Planer Finansów", price: 69, categories: { name: "Finanse osobiste" } };
const adhd = { id: adhdId, slug: "adhd-flow", name: "ADHD Flow", price: 69, categories: { name: "Produktywność" } };
const posts = [
  { slug: "budzet", title: "Jak kontrolować wydatki", tags: [], related_product_ids: [financeId] },
  { slug: "tag", title: "Finanse na co dzień", tags: ["Budżet domowy"], related_product_ids: [] },
  { slug: "adhd", title: "Jak planować dzień z ADHD", tags: ["ADHD"], related_product_ids: [adhdId] },
  { slug: "projekt", title: "Budżet remontu", tags: ["wydatki", "budżet remontu"], related_product_ids: [] },
].map((p, i) => ({ ...p, id: String(i), status: "published", published_at: date, updated_at: date,
  reading_minutes: 3, excerpt: "Prosty sposób na dobry początek.", body: "## Pierwszy krok\n\nZacznij od małego kroku." }));

// Only replace the external service. Page, iframe, session middleware, GET/PATCH,
// conflict detection and PlannerSaveController run in the actual Next build.
const service = createServer(async (req, res) => {
  const url = new URL(req.url!, base);
  function json(body: unknown) {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body));
  }
  if (url.pathname === "/auth/v1/user") return json(user);
  if (url.pathname === "/rest/v1/rpc/consume_rate_limit") return json([{ allowed: !limited, retry_after_seconds: 30 }]);
  if (url.pathname === "/rest/v1/profiles") return json([{ ...user, full_name: "Jan Testowy", role: "user", is_tester: false }]);
  if (url.pathname === "/rest/v1/library_items") {
    const ids = owns ? (mixed ? [bookId, financeId] : [financeId]) : [];
    return json(ids.filter(id => !url.searchParams.has("product_id") || url.searchParams.get("product_id") === "eq." + id)
      .map(id => ({ id, product_id: id, created_at: date, download_count: 0 })));
  }
  if (url.pathname === "/rest/v1/products") {
    const items = url.searchParams.has("id") ? [finance, book] : [finance, adhd];
    return json(items.map(p => ({ updated_at: date, format: "HTML", ...p })));
  }
  if (url.pathname === "/rest/v1/blog_posts") {
    const slug = url.searchParams.get("slug");
    return json(posts.filter(p => !slug || slug === "eq." + p.slug));
  }
  if (url.pathname === "/rest/v1/planner_feedback" && req.method === "POST") {
    if (feedback) {
      res.statusCode = 409;
      return json({ code: "23505", message: "duplicate" });
    }
    let raw = "";
    for await (const chunk of req) raw += chunk;
    feedback = JSON.parse(raw);
    res.statusCode = 201;
    return res.end();
  }
  if (url.pathname === "/rest/v1/planner_instances") {
    if (req.method === "PATCH") {
      await saveGate;
      if (url.searchParams.get("version") !== "eq." + version) return json([]);
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw);
      version = body.version;
      state = body.data;
      writes++;
    }
    return json([{ id: "instance", version, data: state }]);
  }
  return json([]);
});

test.beforeAll(async ({}, info) => {
  test.skip(info.project.use.baseURL !== base, "Run with tests/finance-owned/playwright.config.ts");
  await new Promise<void>(resolve => service.listen(34179, "127.0.0.1", resolve));
});
test.afterAll(() => { if (service.listening) service.close(); });

test.beforeEach(async ({ page }) => {
  user.id = randomUUID();
  mixed = limited = false;
  saveGate = undefined;
  feedback = null;
  version = 1;
  writes = 0;
  owns = true;
  state = {};
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const session = { user, expires_at: exp, refresh_token: "local",
    access_token: [encode({ alg: "HS256" }), encode({ exp, sub: user.id }), "dGVzdA"].join(".") };
  await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: "base64-" + encode(session) }]);
  await page.clock.install({ time: new Date(date + "T12:00:00+01:00") });
  await page.addInitScript(() => {
    if (window === window.top) localStorage.setItem("templify-cookie-consent", JSON.stringify({ necessary: true }));
  });
  await page.route("https://**/*", route => route.abort());
});

async function open(page: Page) {
  await page.goto(planner);
  await expect(page.locator("iframe[title='Planer Finansów']")).toHaveCount(1);
  const frame = page.frameLocator("iframe[title='Planer Finansów']");
  await expect(frame.locator(".fo-presets")).toHaveCount(1, { timeout: 10000 });
  await expect(frame.locator("#data-path-bar")).toHaveCount(0);
  return frame;
}

test("empty account, onboarding, presets, neutral forecast, income and limit", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack ?? error.message));
  page.on("console", message => {
    if (message.type() === "error" && /sandbox|autofocus|cross-origin subframe|allow-same-origin|service\s?worker|localStorage/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  const f = await open(page);
  await expect(f.locator("#af-amount")).toHaveCount(1);
  await expect(f.locator("[autofocus]")).toHaveCount(0);
  await expect(f.locator(".fo-step")).toHaveCount(3);
  await expect(f.locator("body")).not.toHaveClass(/no-chartjs/);
  await expect(f.locator("#dashboard-view canvas").first()).toBeVisible();
  expect(writes).toBe(0);
  await page.screenshot({ path: info.outputPath("start.png"), scale: "css" });
  await f.getByText("Zapisz pierwszy wydatek").click();
  await f.getByRole("button", { name: "Paliwo", exact: true }).click();
  await expect(f.locator("#tm-category")).toHaveValue("Transport");
  await expect(f.locator("#tm-desc")).toHaveValue("Paliwo");
  await expect(f.locator("#tm-amount")).toBeFocused();
  await expect(f.locator("#tm-amount")).toHaveAttribute("inputmode", "decimal");
  await expect(f.locator("#tm-date")).toHaveValue(date);
  await f.getByText("+50 zł", { exact: true }).click();
  await f.getByText("+20 zł", { exact: true }).click();
  await expect(f.locator("#tm-amount")).toHaveValue("70");
  await page.screenshot({ path: info.outputPath("modal.png"), scale: "css" });
  expect(await f.locator("#transaction-modal .modal-content").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await f.locator("#tm-desc").fill("");
  await f.locator("#transaction-modal .btn-primary").click();
  await expect(f.locator("#spending-forecast")).toContainText("Dodaj przychód");
  await expect(f.locator("#spending-forecast")).not.toContainText("przekracza");
  await expect(f.locator("#spending-forecast")).toBeInViewport();
  await f.getByText("Dodaj miesięczny przychód").click();
  await expect(f.locator("#tm-type")).toHaveValue("income");
  await expect(f.locator(".fo-presets")).toBeHidden();
  await f.locator("#tm-amount").fill("6000");
  await f.locator("#transaction-modal .btn-primary").click();
  await f.getByText("Ustaw pierwszy limit").click();
  await expect(f.locator("#bm-category")).toHaveValue("Transport");
  await f.locator("#bm-limit").fill("500");
  await f.locator("#budget-modal .btn-primary").click();
  await expect(f.locator(".fo-start")).toHaveCount(0);
  await expect.poll(() => state.pw_budgets).toBeTruthy();
  expect(JSON.parse(state.pw_transactions)).toMatchObject([{ description: "Transport", amount: 70 }, { type: "income" }]);
  expect(JSON.parse(state.pw_budgets)).toEqual([{ category: "Transport", limit: 500 }]);
  await expect(page.getByText("Zapisano na koncie")).toBeVisible();
  await page.reload();
  await expect(f.locator(".fo-presets")).toHaveCount(1);
  await expect(f.locator(".fo-start")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("11 transactions, five rules, only a one-line hint, dismiss persists, repeat once", async ({ page }) => {
  state = {
    pw_transactions: JSON.stringify(Array.from({ length: 11 }, (_, i) => ({ ...coffee, id: i + 1 }))),
    pw_recurring: JSON.stringify(Array.from({ length: 5 }, (_, i) => ({ ...rule, id: rule.id + i, day: 20 }))),
    pw_goals: "[]", custom: "preserve",
  };
  const initial = { ...state };
  const f = await open(page);
  await expect(f.locator(".fo-step")).toHaveCount(0);
  await f.getByText("Ustaw limit · Jedzenie").click();
  await expect(f.locator("#bm-category")).toHaveValue("Jedzenie");
  await f.locator("#budget-modal .btn-secondary").click();
  await f.getByText("Pomiń").click();
  await expect(f.locator(".fo-start")).toHaveCount(0);
  await open(page);
  await expect(f.locator(".fo-start")).toHaveCount(0);
  expect(state).toEqual(initial);
  await f.locator("#dashboard-view .page-header .btn-primary").click();
  await expect(f.locator(".fo-repeats button")).toHaveCount(1);
  await f.locator(".fo-repeats button").evaluate((el: HTMLButtonElement) => { el.click(); el.click(); });
  await expect.poll(() => JSON.parse(state.pw_transactions).length).toBe(12);
  expect(state.pw_recurring).toBe(initial.pw_recurring);
  expect(state.custom).toBe("preserve");
});

test("partial limit never substitutes for monthly income", async ({ page }, info) => {
  state = {
    pw_transactions: JSON.stringify([{ ...coffee, amount: 100 }, { ...coffee, id: 2, category: "Dom", amount: 1300 },
      { ...coffee, id: 3, type: "income", category: "Wynagrodzenie", amount: 6000 }]),
    pw_budgets: JSON.stringify([{ category: "Jedzenie", limit: 800 }]),
  };
  const f = await open(page);
  await expect(f.locator("#spending-forecast")).toContainText("Przychody");
  await expect(f.locator("#spending-forecast")).not.toContainText("przekracza");
  await expect(f.locator("#budget-summary-card")).toContainText("100,00");
  await expect(f.locator("#budget-summary-card")).not.toContainText("1400");
  if (info.project.name === "desktop-1440") {
    const header = await f.locator("#dashboard-view .page-header").boundingBox();
    const stats = await f.locator("#dashboard-view .stats-grid").boundingBox();
    if (!header || !stats) throw new Error("Missing planner thumbnail content");
    await page.screenshot({ path: info.outputPath("planer-finansow-card-v2.png"),
      animations: "disabled", clip: { x: header.x - 24, y: header.y - 20, width: header.width + 48,
        height: stats.y + stats.height - header.y + 44 } });
  }
  expect(writes).toBe(0);
});

test("catch-up follows confirmed hydration, one atomic save over three reloads", async ({ page }) => {
  state = { pw_transactions: JSON.stringify([coffee]), pw_recurring: JSON.stringify([rule]) };
  await page.addInitScript(() => {
    if (window !== window.top) return;
    let ready = false;
    window.addEventListener("message", e => {
      if (e.data?.type === "templify:planner-ready" && e.data.hydrationNonce) ready = true;
    });
    const send = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (init?.method === "PATCH" && String(input).includes("/api/planner-instances/")) {
        document.documentElement.dataset.hydratedAtPatch = String(ready);
      }
      return send(input, init);
    };
  });
  const f = await open(page);
  await expect.poll(() => writes).toBe(1);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated-at-patch", "true");
  expect(JSON.parse(state.pw_transactions)).toMatchObject([coffee, { date: "2026-12-05", fromRecurring: true }]);
  expect(JSON.parse(state.pw_recurring)[0].lastApplied).toBe("2026-12-05");
  for (let i = 0; i < 3; i++) {
    await page.reload();
    await expect(f.locator(".fo-presets")).toHaveCount(1);
  }
  expect(writes).toBe(1);
  expect(JSON.parse(state.pw_transactions)).toHaveLength(2);
});

test("a conflicting save locks the frame, preserves the draft and the remote version", async ({ page }) => {
  const f = await open(page);
  version++;
  state = { pw_transactions: JSON.stringify([coffee]) };
  await f.getByText("Zapisz pierwszy wydatek").click();
  await f.locator("#tm-amount").fill("55");
  await f.locator("#transaction-modal .btn-primary").click();
  await expect(page.getByText("Pobierz kopię zmian")).toBeVisible();
  await expect(page.locator("iframe[title='Planer Finansów']")).toHaveAttribute("inert", "");
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).toContain("55");
  expect(writes).toBe(0);
  expect(JSON.parse(state.pw_transactions)).toEqual([coffee]);
});

test("rollback, membership, anonymous redirect and embed signature", async ({ page, request }) => {
  expect((await request.get(planner + "/embed")).status()).toBe(401);
  const anonymous = await page.context().browser()!.newPage();
  await anonymous.route("https://**/*", route => route.abort());
  await anonymous.goto(base + planner);
  await expect(anonymous).toHaveURL(/logowanie\?next=/);
  await anonymous.close();
  await page.goto("http://127.0.0.1:34178" + planner);
  await expect(page.locator("iframe[title='Planer Finansów']")).toHaveAttribute("src", /api\/planners\/planer-finansow\/embed/);
  owns = false;
  await page.goto(planner);
  await expect(page).toHaveURL(/planery\/planer-finansow\?dostep=brak/);
});

test("empty account can hide onboarding without writing financial data", async ({ page }) => {
  const f = await open(page);
  await f.getByText("Ukryj", { exact: true }).click();
  await expect(f.locator(".fo-start")).toHaveCount(0);
  await open(page);
  await expect(f.locator(".fo-start")).toHaveCount(0);
  expect(state).toEqual({});
  expect(writes).toBe(0);
});

test("December to January rollover, short months and individual weekly occurrences", () => {
  const previous = { pw_recurring: JSON.stringify([{ ...rule, lastApplied: "2026-10-05" }]) };
  const dec = catchUp(previous, new Date(2026, 11, 12))!;
  const jan = catchUp(dec, new Date(2027, 0, 5))!;
  expect(JSON.parse(jan.pw_transactions)).toMatchObject([{ date: "2026-12-05" }, { date: "2027-01-05" }]);
  expect(catchUp(jan, new Date(2027, 0, 31))).toBeNull();
  const end = catchUp({ pw_recurring: JSON.stringify([{ ...rule, day: 31 }]) }, new Date(2027, 1, 28))!;
  expect(JSON.parse(end.pw_transactions)[0].date).toBe("2027-02-28");
  const weekly = catchUp({ pw_recurring: JSON.stringify([{ ...rule, freq: "weekly", day: 2 }]) }, new Date(2026, 11, 12))!;
  expect(JSON.parse(weekly.pw_transactions)).toMatchObject([{ date: "2026-12-01" }, { date: "2026-12-08" }]);
  expect(catchUp(weekly, new Date(2026, 11, 14))).toBeNull();
});

test("home and demo have no paid extensions, demo still gets sample data", async ({ request }) => {
  for (const path of ["/", "/planery/planer-finansow/demo", "/api/planners/planer-finansow/embed?mode=demo"]) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect(html).not.toMatch(/finance:start|fo-presets|60 sekund na start|Zgłoś problem \/ uwagi|Sprawdź darmowe demo|planer-finansow-card-v2|narzedzia\/planer-finansow\/embed/);
    if (path.includes("mode=demo")) expect(html).toContain('"sample":true');
  }
  expect(writes).toBe(0);
});

test("legacy auto or manual records, lastApplied, disabled and future rules are respected", () => {
  const today = new Date(2026, 11, 12);
  expect(catchUp({ pw_recurring: JSON.stringify([{ ...rule, lastApplied: "2026-12-01" },
    { ...rule, id: 2, active: false }, { ...rule, id: 3, day: 20 }]) }, today)).toBeNull();
  for (const description of [rule.name, rule.name + " (auto)"]) {
    const data = { pw_recurring: JSON.stringify([rule]), pw_transactions: JSON.stringify([
      { ...coffee, description, fromRecurring: true, amount: rule.amount, category: rule.category },
    ]) };
    const result = catchUp(data, today)!;
    expect(result.pw_transactions).toBe(data.pw_transactions);
    expect(catchUp(result, today)).toBeNull();
  }
});

test("1B dark onboarding, transaction chips and limit hint", async ({ page }, info) => {
  state = { pw_darkMode: "true" };
  const f = await open(page);
  await expect(f.locator("body")).toHaveClass(/dark-mode/);
  await expect(f.locator(".fo-step").first()).toHaveCSS("background-color", "rgb(43, 41, 61)");
  await page.screenshot({ path: info.outputPath("dark.png"), scale: "css", animations: "disabled" });
  await f.getByText("Zapisz pierwszy wydatek").click();
  await f.getByRole("button", { name: "Kawa", exact: true }).click();
  await f.getByText("+10 zł", { exact: true }).click();
  await expect(f.locator(".fo-presets [aria-pressed=true]")).toHaveCSS("color", "rgb(255, 223, 168)");
  await page.screenshot({ path: info.outputPath("dark-modal.png"), scale: "css", animations: "disabled" });
  await f.locator("#transaction-modal .btn-primary").click();
  await expect.poll(() => writes).toBe(1);
  await open(page);
  await expect(f.locator(".fo-hint")).toHaveCSS("background-color", "rgb(39, 38, 59)");
  await page.screenshot({ path: info.outputPath("dark-hint.png"), scale: "css", animations: "disabled" });
});

test("1B feedback waits for third manual save and idle dashboard then stays dismissed", async ({ page }, info) => {
  state = { pw_transactions: JSON.stringify([coffee, { ...coffee, id: 2 }, { ...coffee, id: 3, fromRecurring: true }]) };
  const f = await open(page);
  const panel = page.getByRole("region", { name: "Opinia o planerze" });
  await page.clock.fastForward(2500);
  await expect(panel).toBeHidden();
  let confirm!: () => void;
  saveGate = new Promise<void>(resolve => { confirm = resolve; });
  const add = f.locator("#dashboard-view .page-header .btn-primary");
  await add.click();
  await f.locator("#tm-amount").fill("21");
  await f.locator("#transaction-modal .btn-primary").click();
  await expect(page.getByText("Zapisywanie…")).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(panel).toBeHidden();
  await add.click();
  confirm();
  await expect(page.getByText("Zapisano na koncie")).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(panel).toBeHidden();
  await f.locator("#transaction-modal .btn-secondary").click();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("group").getByRole("button")).toHaveCount(3);
  await panel.getByText("Świetnie").click();
  await page.screenshot({ path: info.outputPath("feedback.png"), scale: "css", animations: "disabled" });
  await page.getByLabel("Zamknij opinię").click();
  await open(page);
  await page.clock.fastForward(3000);
  await expect(panel).toBeHidden();
  expect(feedback).toBeNull();
});

test("1B feedback manual at zero, no financial data and duplicate is idempotent", async ({ page }) => {
  await open(page);
  const panel = page.getByRole("region", { name: "Opinia o planerze" });
  await page.getByText("Zgłoś problem / uwagi").click();
  await panel.getByText("Słabo").click();
  await panel.getByRole("textbox").fill("Nie wiem, jak zacząć");
  const outbound = page.waitForRequest(r => r.url().endsWith(feedbackUrl));
  await panel.getByText("Wyślij opinię").click();
  expect((await outbound).postDataJSON()).toEqual({ rating: 1, survey_version: 1, comment: "Nie wiem, jak zacząć" });
  await expect(panel).toContainText("Dziękujemy");
  expect(feedback).toEqual({ rating: 1, comment: "Nie wiem, jak zacząć", survey_version: 1, user_id: user.id, product_id: financeId });
  const second = await page.request.post(feedbackUrl, { data: { rating: 2, survey_version: 1 } });
  expect(second.status()).toBe(200);
  expect(await second.json()).toEqual({ alreadySent: true });
  expect(feedback?.rating).toBe(1);
  expect(writes).toBe(0);
});

test("1B feedback rejects invalid, unauthorized, non-owner and rate-limited requests", async ({ request, page }) => {
  const data = { rating: 3, survey_version: 1 };
  expect((await request.post(feedbackUrl, { data })).status()).toBe(401);
  owns = false;
  expect((await page.request.post(feedbackUrl, { data })).status()).toBe(403);
  owns = true;
  for (const invalid of [{ rating: 4 }, { comment: "a".repeat(501) }, { amount: 123 }, { survey_version: 2 }]) {
    expect((await page.request.post(feedbackUrl, { data: { ...data, ...invalid } })).status()).toBe(400);
  }
  limited = true;
  expect((await page.request.post(feedbackUrl, { data })).status()).toBe(429);
  expect(feedback).toBeNull();
});

test("1B library for planner only, then mixed and PDF reading progress", async ({ page }, info) => {
  await page.goto("/biblioteka");
  const cta = page.getByRole("link", { name: "Otwórz Planer Finansów" });
  await expect(cta).toBeInViewport();
  await expect(cta).toHaveAttribute("href", planner);
  await expect(page.locator("img[src*='planer-finansow-card-v2']")).toBeVisible();
  await page.clock.fastForward(1500);
  await expect(page.getByText("Gdzie znajdziesz swoje planery")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/streak|pobierz|czytasz|czytania|pobranie/i);
  await page.screenshot({ path: info.outputPath("library.png"), scale: "css" });
  mixed = true;
  await page.reload();
  await expect(cta).toHaveCount(1);
  await expect(page.locator("a").filter({ hasText: /^Czytaj$/ })).toHaveAttribute("href", "/api/library/" + bookId + "/read");
  await expect(page.getByLabel("Pobierz PDF")).toHaveAttribute("href", "/api/library/" + bookId + "/download");
  await page.evaluate(id => localStorage.setItem("templify:reading-progress:" + id, "42"), bookId);
  await page.reload();
  await expect(page.getByText("Wróć do czytania")).toBeVisible();
  await expect(page.locator('a[href$="/download"]')).toHaveCount(1);
});

test("1B finance CTA from product or tag, correct links, non-financial article and headings", async ({ page }, info) => {
  // First render with a buyer cookie must still produce a public, cacheable article.
  const first = await page.request.get("/blog/budzet");
  expect(first.status()).toBe(200);
  expect(await first.text()).not.toContain("Jan Testowy");
  await page.context().clearCookies();
  // Another device may request an expired page while ISR is regenerating it.
  await expect(async () => {
    const cached = await page.request.get("/blog/budzet");
    expect(cached.headers()["x-nextjs-cache"]).toBe("HIT");
    expect(cached.headers()["cache-control"]).toContain("s-maxage=60");
    expect(await cached.text()).not.toContain("Jan Testowy");
  }).toPass({ timeout: 5000 });
  await page.goto("/blog/budzet");
  const cta = page.locator("article aside[aria-label='Planer Finansów']");
  await expect(cta).toContainText("69 zł jednorazowo, bez abonamentu i bez podawania haseł do banku");
  await expect(cta.getByText("Sprawdź darmowe demo")).toHaveAttribute("href", "/planery/planer-finansow/demo");
  await expect(cta.getByText("Zobacz szczegóły")).toHaveAttribute("href", "/");
  await cta.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await cta.screenshot({ path: info.outputPath("blog.png"), scale: "css" });
  await page.goto("/blog/tag");
  await expect(cta).toHaveCount(1);
  // A no-credentials build can cache an empty catalogue for 60s, then the page for 60s.
  test.setTimeout(155_000);
  await expect(async () => {
    await page.goto("/blog/adhd");
    await expect(page.getByRole("heading", { name: "Powiązane planery" })).toBeVisible({ timeout: 1500 });
  }).toPass({ intervals: [1500, 4000], timeout: 140_000 });
  await expect(cta).toHaveCount(0);
  await page.goto("/blog/projekt");
  await expect(cta).toHaveCount(0);
});
