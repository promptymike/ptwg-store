import {
  expect,
  test,
  type APIRequestContext,
} from "@playwright/test";

import {
  getProductBadgeLabel,
  shouldShowProductPageCount,
} from "../src/lib/product-display";

type PublicProduct = {
  id: string;
  slug: string;
  name: string;
  price: number;
};

type PublicBundle = {
  id: string;
  slug: string;
  bundle_products: Array<{ product_id: string }>;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function publicHeaders() {
  expect(supabaseUrl, "NEXT_PUBLIC_SUPABASE_URL must be configured").toBeTruthy();
  expect(
    supabaseKey,
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be configured",
  ).toBeTruthy();
  return { apikey: supabaseKey! };
}

async function readPublicProducts(
  request: APIRequestContext,
) {
  const response = await request.get(
    `${supabaseUrl}/rest/v1/products?select=id,slug,name,price&status=eq.published&is_active=eq.true&order=sort_order.asc`,
    { headers: publicHeaders() },
  );
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()) as PublicProduct[];
}

async function readPublicBundles(request: APIRequestContext) {
  const response = await request.get(
    `${supabaseUrl}/rest/v1/bundles?select=id,slug,bundle_products(product_id)&is_active=eq.true`,
    { headers: publicHeaders() },
  );
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()) as PublicBundle[];
}

test("anonimowy kontrakt katalogu zwraca wyłącznie prawdziwe dane", async ({
  request,
}) => {
  const products = await readPublicProducts(request);
  expect(products.length).toBeGreaterThan(0);
  expect(products.every((product) => uuidPattern.test(product.id))).toBe(true);
  expect(products.every((product) => product.slug && product.price > 0)).toBe(
    true,
  );

  const bundleRows = await readPublicBundles(request);
  expect(bundleRows.length).toBeGreaterThan(0);
  expect(bundleRows.every((bundle) => bundle.bundle_products.length > 0)).toBe(
    true,
  );

  const testimonials = await request.get(
    `${supabaseUrl}/rest/v1/testimonials?select=id&limit=1`,
    { headers: publicHeaders() },
  );
  expect(testimonials.status()).toBe(401);
});

test("storefront nie publikuje nieudowodnionych rankingów ani ocen", async ({
  page,
}) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.goto("/");
  await expect(page.getByRole("main")).not.toContainText(
    /bestseller|opini[aei]|gwiazdek/i,
  );
  await expect(page.locator('a[href^="/produkty/"]').first()).toBeVisible();
  expect(browserErrors).toEqual([]);
});

test("cena i identyfikator produktu są spójne od bazy do koszyka", async ({
  page,
  request,
}) => {
  const [product] = await readPublicProducts(request);
  expect(product).toBeTruthy();

  await page.goto(`/produkty/${product.slug}`);
  const formattedPrice = new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
    maximumFractionDigits: 0,
  }).format(product.price);
  await expect(page.getByText(formattedPrice).first()).toBeVisible();

  const addButton = page.getByRole("button", { name: /Dodaj do koszyka/i });
  if ((await addButton.count()) === 0) {
    await expect(
      page.getByRole("button", { name: "Zakupy chwilowo niedostępne" }).first(),
    ).toBeDisabled();
    return;
  }

  await expect(addButton.first()).toBeVisible();
  await addButton.first().click();

  const cartRaw = await page.evaluate(() => localStorage.getItem("ptwg.cart"));
  expect(cartRaw).toBeTruthy();
  expect(cartRaw).not.toContain("template-");
  const cart = JSON.parse(cartRaw!) as Array<{
    productId: string;
    product: { id: string; price: number };
  }>;
  expect(cart[0]?.productId).toBe(product.id);
  expect(cart[0]?.product.id).toBe(product.id);
  expect(cart[0]?.product.price).toBe(product.price);
});

test("metadane produktu nie pokazują technicznych kodów ani fałszywej liczby stron", () => {
  expect(getProductBadgeLabel("new")).toBe("Nowość");
  expect(getProductBadgeLabel("featured")).toBe("Polecane");
  expect(getProductBadgeLabel("pack")).toBe("Pakiet");
  expect(shouldShowProductPageCount(0, "Interaktywny planer")).toBe(false);
  expect(shouldShowProductPageCount(12, "Interaktywny planer")).toBe(false);
  expect(shouldShowProductPageCount(35, "Dostęp online + PDF")).toBe(true);
});

test("etykiety karty produktu mieszczą się także na telefonie", async ({
  page,
}) => {
  await page.goto("/produkty");
  const productLinks = page.locator('a[href^="/produkty/"]');
  const productLinkCount = await productLinks.count();
  test.skip(
    productLinkCount === 0,
    "Lokalne środowisko nie ma podłączonego katalogu produktów",
  );
  const productHref = await productLinks.first().getAttribute("href");
  expect(productHref).toBeTruthy();

  await page.goto(productHref!);

  await expect(page.getByTestId("product-hero-badges")).toBeVisible();
  await expect(page.getByText("new", { exact: true })).toHaveCount(0);
  await expect(page.getByText("featured", { exact: true })).toHaveCount(0);
  await expect(page.getByText("pack", { exact: true })).toHaveCount(0);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("pakiety nie udają posiadanych i zawierają realne pozycje", async ({
  page,
}) => {
  await page.goto("/");
  const cards = page.locator("#bundles article");
  await expect(cards.first()).toBeVisible();
  await expect(cards.first()).not.toContainText(/Masz już wszystkie pozycje/i);
  await expect(
    cards.first().getByText("W zestawie", { exact: true }),
  ).toBeVisible();
  expect((await cards.first().innerText()).trim().length).toBeGreaterThan(40);
});

test("zgoda dla pakietu jest dopiero w koszyku, nie na stronie głównej", async ({
  page,
  request,
}) => {
  const [bundle] = await readPublicBundles(request);
  expect(bundle).toBeTruthy();

  await page.goto("/");
  const firstBundle = page.locator("#bundles article").first();
  await expect(firstBundle).toBeVisible();
  await expect(firstBundle.getByRole("checkbox")).toHaveCount(0);
  await expect(firstBundle).not.toContainText(/Akceptuję.*Regulamin/i);

  const cartLink = firstBundle.getByRole("link", {
    name: /Dodaj pakiet .* do koszyka/i,
  });
  if ((await cartLink.count()) > 0) {
    await expect(cartLink).toBeVisible();
    const href = await cartLink.getAttribute("href");
    expect(href).toMatch(/^\/koszyk\/pakiet\/[^/]+$/);
    await cartLink.click();
  } else {
    await expect(
      firstBundle.getByRole("button", {
        name: "Zakupy chwilowo niedostępne",
      }),
    ).toBeDisabled();
    await page.goto(`/koszyk/pakiet/${bundle.slug}`);
  }

  await expect(page).toHaveURL(/\/koszyk\/pakiet\/[^/]+$/);
  await expect(
    page.getByRole("heading", {
      name: /Pakiet wybrany.*spokojnie sprawdź szczegóły/i,
    }),
  ).toBeVisible();

  const consent = page.getByRole("checkbox", {
    name: /Akceptuję.*Regulamin/i,
  });
  await expect(consent).toBeVisible();
  await expect(consent).not.toBeChecked();

  const payButton = page.getByRole("button", {
    name: /Kup pakiet/i,
  });
  if ((await payButton.count()) > 0) {
    await expect(payButton).toBeDisabled();
    await consent.check();
    await expect(payButton).toBeEnabled();
  } else {
    await expect(
      page.getByRole("button", {
        name: "Zakupy chwilowo niedostępne",
      }),
    ).toBeDisabled();
  }
});

test("newsletter i rejestracja wymagają świadomej, pustej domyślnie zgody", async ({
  page,
}) => {
  await page.goto("/");
  const newsletterConsent = page.getByRole("checkbox", {
    name: /newsletter Templify/i,
  });
  await expect(newsletterConsent).toBeVisible();
  await expect(newsletterConsent).not.toBeChecked();
  await expect(newsletterConsent).toHaveAttribute("required", "");

  await page.goto("/rejestracja");
  const terms = page.getByRole("checkbox");
  await expect(terms).toBeVisible();
  await expect(terms).not.toBeChecked();
  await page.getByLabel("Imię i nazwisko").fill("Test Komercyjny");
  await page.getByLabel("Adres e-mail").fill("commercial-no-submit@example.com");
  await page.getByLabel("Hasło").fill("BezpieczneHaslo123!");
  await page.getByRole("button", { name: "Utwórz konto" }).click();
  await expect(
    page.getByText(/zaakceptuj regulamin.*polityką prywatności/i),
  ).toBeVisible();
});

test("zgoda cookies oferuje osobną kategorię marketingową dla Meta Pixel", async ({
  page,
}) => {
  await page.route("https://connect.facebook.net/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("head script#meta-pixel")).toHaveCount(1);
  const beforeConsent = await page.evaluate(() => {
    const fbq = (
      window as typeof window & {
        fbq?: { queue?: unknown[][] };
      }
    ).fbq;

    return {
      initialized: Boolean(
        fbq?.queue?.some(
          (call) => call[0] === "init" && call[1] === "2502237873575530",
        ),
      ),
      revoked: Boolean(
        fbq?.queue?.some(
          (call) => call[0] === "consent" && call[1] === "revoke",
        ),
      ),
      pageView: Boolean(
        fbq?.queue?.some(
          (call) => call[0] === "track" && call[1] === "PageView",
        ),
      ),
    };
  });
  expect(beforeConsent).toEqual({
    initialized: true,
    revoked: true,
    pageView: true,
  });
  await page
    .getByRole("button", { name: "Ustawienia", exact: true })
    .click();
  await expect(page.getByText("Analityczne", { exact: true })).toBeVisible();
  await expect(page.getByText("Marketingowe", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: /Marketingowe/ }).check();
  await page.getByRole("button", { name: "Zapisz wybór" }).click();

  const consent = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("templify-cookie-consent") ?? "{}"),
  );
  expect(consent.analytics).toBe(false);
  expect(consent.marketing).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const fbq = (
          window as typeof window & {
            fbq?: { queue?: unknown[][] };
          }
        ).fbq;

        return Boolean(
          fbq?.queue?.some(
            (call) => call[0] === "consent" && call[1] === "grant",
          ) &&
            fbq?.queue?.some(
              (call) => call[0] === "track" && call[1] === "PageView",
            ),
        );
      }),
    )
    .toBe(true);
});

test("Google Analytics 4 uruchamia się dopiero po zgodzie analitycznej", async ({
  page,
}) => {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  test.skip(
    !measurementId,
    "NEXT_PUBLIC_GA_MEASUREMENT_ID nie jest skonfigurowany",
  );

  await page.route("https://www.googletagmanager.com/**", (route) =>
    route.abort(),
  );
  await page.goto("/");
  await expect(page.locator("head script#google-consent-mode")).toHaveCount(1);
  await expect(
    page.locator(
      'script[src*="googletagmanager.com/gtag/js?id=AW-18362562520"]',
    ),
  ).toHaveCount(1);

  await page
    .getByRole("button", { name: "Ustawienia", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /Analityczne/ }).check();
  await page.getByRole("button", { name: "Zapisz wybór" }).click();

  await expect
    .poll(() =>
      page.evaluate((id) => {
        const entries = (
          window as typeof window & { dataLayer?: Array<ArrayLike<unknown>> }
        ).dataLayer ?? [];
        return entries.some((entry) => {
          const command = Array.from(entry);
          return command[0] === "config" && command[1] === id;
        });
      }, measurementId),
    )
    .toBe(true);
});

test("Google Ads uruchamia się po zgodzie marketingowej z Consent Mode v2", async ({
  page,
}) => {
  const googleAdsId = "AW-18362562520";
  await page.route("https://www.googletagmanager.com/**", (route) =>
    route.abort(),
  );
  await page.goto("/");
  await expect(
    page.locator(
      `script[src*="googletagmanager.com/gtag/js?id=${googleAdsId}"]`,
    ),
  ).toHaveCount(1);
  await expect
    .poll(() =>
      page.evaluate((id) => {
        const entries = (
          window as typeof window & { dataLayer?: Array<ArrayLike<unknown>> }
        ).dataLayer ?? [];
        const commands = entries.map((entry) => Array.from(entry));
        return {
          configured: commands.some(
            (command) => command[0] === "config" && command[1] === id,
          ),
          consentDenied: commands.some(
            (command) =>
              command[0] === "consent" &&
              command[1] === "update" &&
              (command[2] as { ad_storage?: string } | undefined)
                ?.ad_storage === "denied" &&
              (command[2] as { ad_user_data?: string } | undefined)
                ?.ad_user_data === "denied" &&
              (command[2] as { ad_personalization?: string } | undefined)
                ?.ad_personalization === "denied",
          ),
        };
      }, googleAdsId),
    )
    .toEqual({ configured: true, consentDenied: true });

  await page
    .getByRole("button", { name: "Ustawienia", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /Marketingowe/ }).check();
  await page.getByRole("button", { name: "Zapisz wybór" }).click();

  await expect
    .poll(() =>
      page.evaluate((id) => {
        const entries = (
          window as typeof window & { dataLayer?: Array<ArrayLike<unknown>> }
        ).dataLayer ?? [];
        const commands = entries.map((entry) => Array.from(entry));
        return {
          configured: commands.some(
            (command) => command[0] === "config" && command[1] === id,
          ),
          consentGranted: commands.some(
            (command) =>
              command[0] === "consent" &&
              command[1] === "update" &&
              (command[2] as { ad_storage?: string } | undefined)
                ?.ad_storage === "granted" &&
              (command[2] as { ad_user_data?: string } | undefined)
                ?.ad_user_data === "granted" &&
              (command[2] as { ad_personalization?: string } | undefined)
                ?.ad_personalization === "granted",
          ),
        };
      }, googleAdsId),
    )
    .toEqual({ configured: true, consentGranted: true });
});

test("publiczny healthcheck jest minimalny, a operacje uprzywilejowane chronione", async ({
  request,
}) => {
  const health = await request.get("/api/checkout/health");
  expect(health.ok()).toBeTruthy();
  const payload = (await health.json()) as Record<string, unknown>;
  expect(Object.keys(payload).sort()).toEqual(
    ["message", "purchasesEnabled", "ready"].filter(
      (key) => key in payload,
    ).sort(),
  );
  expect(payload).not.toHaveProperty("catalog");
  expect(payload).not.toHaveProperty("siteUrl");
  expect(payload).not.toHaveProperty("accountPinned");

  const checkout = await request.post("/api/checkout", { data: { items: [] } });
  if (payload.purchasesEnabled === false) {
    expect(payload.ready).toBe(false);
    expect(checkout.status()).toBe(503);
  } else {
    expect(payload.ready).toBe(true);
    expect(checkout.status()).toBe(401);
  }

  const webhook = await request.post("/api/stripe/webhook", { data: {} });
  expect(webhook.status()).toBe(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET
      ? 400
      : 500,
  );
});

test("nagłówki bezpieczeństwa, semantyka i responsywność są gotowe", async ({
  page,
  request,
}) => {
  const home = await request.get("/");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  expect(home.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(home.headers()["content-security-policy"]).toContain(
    "object-src 'none'",
  );
  expect(home.headers()["content-security-policy"]).toContain(
    "https://www.googletagmanager.com",
  );

  await page.goto("/blog");
  await expect(page.locator("h1")).toHaveCount(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  const protectedResponse = await request.get("/biblioteka", {
    maxRedirects: 0,
  });
  expect(protectedResponse.status()).toBeGreaterThanOrEqual(300);
  expect(protectedResponse.status()).toBeLessThan(400);
  expect(protectedResponse.headers().location).toContain("/logowanie");
});
