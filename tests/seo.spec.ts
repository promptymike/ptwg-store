import { expect, test, type Page } from "@playwright/test";

const categoryPaths = [
  "/kategorie/finanse-osobiste",
  "/kategorie/produktywnosc-i-czas",
  "/kategorie/praca-i-kariera",
  "/kategorie/zdrowie-i-dieta",
  "/kategorie/fitness-i-ruch",
  "/kategorie/macierzynstwo-i-rodzina",
  "/kategorie/mindset-i-rozwoj-osobisty",
];

const mainPublicPaths = ["/", "/produkty", "/planery", "/blog", ...categoryPaths];

function sitemapLocations(xml: string) {
  return Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1]);
}

async function parseJsonLd(page: Page) {
  return page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
    scripts.map((script) => JSON.parse(script.textContent ?? "")),
  );
}

test.describe("publiczne SEO", () => {
  test("sitemap i robots odpowiadają 200 oraz nie ujawniają tras prywatnych", async ({
    request,
  }) => {
    const [sitemapResponse, robotsResponse] = await Promise.all([
      request.get("/sitemap.xml"),
      request.get("/robots.txt"),
    ]);

    expect(sitemapResponse.status()).toBe(200);
    expect(robotsResponse.status()).toBe(200);

    const sitemapXml = await sitemapResponse.text();
    const locations = sitemapLocations(sitemapXml);
    expect(locations.length).toBeGreaterThan(0);
    expect(locations.every((location) => !location.includes("?"))).toBeTruthy();

    const forbiddenFragments = [
      "/admin",
      "/api/",
      "/biblioteka",
      "/checkout",
      "/konto",
      "/koszyk",
      "/lista-zyczen",
      "/logowanie",
      "/rejestracja",
      "/reset-hasla",
      "/szukaj",
      "/demo",
    ];
    for (const fragment of forbiddenFragments) {
      expect(locations.some((location) => location.includes(fragment))).toBeFalsy();
    }

    for (const categoryPath of categoryPaths) {
      expect(locations).toContain(`https://templify.pl${categoryPath}`);
    }

    const robotsText = await robotsResponse.text();
    expect(robotsText).toContain("Sitemap: https://templify.pl/sitemap.xml");
    expect(robotsText).toContain("Allow: /");
  });

  test("główne strony mają unikalne metadata, canonical i dokładnie jeden H1", async ({
    page,
  }) => {
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();

    for (const path of mainPublicPaths) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);

      const title = await page.title();
      const description =
        (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
      const canonical =
        (await page.locator('link[rel="canonical"]').getAttribute("href")) ?? "";

      expect(title, path).not.toBe("");
      expect(description, path).not.toBe("");
      expect(canonical, path).toBe(
        path === "/"
          ? "https://templify.pl"
          : `https://templify.pl${path}`,
      );
      await expect(page.locator("h1"), path).toHaveCount(1);

      expect(titles.has(title), `Powtórzony title: ${title}`).toBeFalsy();
      expect(
        descriptions.has(description),
        `Powtórzony description: ${description}`,
      ).toBeFalsy();
      titles.set(title, path);
      descriptions.set(description, path);
    }
  });

  test("JSON-LD jest poprawnym JSON, a cena i dostępność produktu zgadzają się z UI", async ({
    page,
    request,
  }) => {
    const sitemapResponse = await request.get("/sitemap.xml");
    const locations = sitemapLocations(await sitemapResponse.text());
    const productUrl = locations.find((location) =>
      /\/produkty\/[^/?#]+$/.test(location),
    );

    await page.goto("/");
    const homeJsonLd = await parseJsonLd(page);
    expect(homeJsonLd.some((entry) => entry["@type"] === "Organization")).toBeTruthy();
    expect(homeJsonLd.some((entry) => entry["@type"] === "WebSite")).toBeTruthy();

    if (!productUrl) {
      test.skip(true, "Brak opublikowanego e-booka w środowisku testowym.");
      return;
    }

    const productPath = new URL(productUrl).pathname;
    const response = await page.goto(productPath);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);

    const entries = await parseJsonLd(page);
    const product = entries.find((entry) => entry["@type"] === "Product");
    expect(product).toBeTruthy();
    expect(product.offers?.priceCurrency).toBe("PLN");

    const bodyText = (await page.locator("body").innerText()).replace(/\s/g, " ");
    const uiPrice = Number(product.offers.price).toLocaleString("pl-PL", {
      maximumFractionDigits: 0,
    });
    expect(bodyText).toContain(uiPrice.replace(/\s/g, " "));

    if (product.offers.availability === "https://schema.org/InStock") {
      expect(bodyText).toContain("Dodaj do koszyka");
    } else {
      expect(product.offers.availability).toBe("https://schema.org/OutOfStock");
      expect(bodyText).toContain("Zakupy chwilowo niedostępne");
    }
  });

  test("trasy prywatne i filtrowane mają noindex", async ({ page }) => {
    const paths = [
      "/logowanie",
      "/rejestracja",
      "/koszyk",
      "/lista-zyczen",
      "/szukaj?q=budzet",
      "/produkty?typ=PDF",
      "/produkty?kategoria=Finanse%20osobiste&typ=PDF",
    ];

    for (const path of paths) {
      await page.goto(path);
      const robots =
        (await page.locator('meta[name="robots"]').getAttribute("content")) ?? "";
      expect(robots, path).toContain("noindex");
    }
  });
});
