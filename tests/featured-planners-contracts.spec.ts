import { expect, test } from "@playwright/test";

test("featured storefront products contain only interactive planners", async ({
  page,
}) => {
  await page.goto("/");

  const featuredSection = page.locator("#featured");
  await expect(featuredSection).toBeVisible();
  await expect(
    featuredSection.getByText("Macierzyństwo od A do Z", { exact: true }),
  ).toHaveCount(0);

  const productCards = featuredSection.locator("article");
  await expect(productCards.first()).toBeVisible();

  const count = await productCards.count();
  for (let index = 0; index < count; index += 1) {
    const productLink = productCards
      .nth(index)
      .locator('a[aria-label^="Zobacz produkt:"]')
      .first();
    await expect(productLink).toHaveAttribute("href", /^\/planery\//);
  }
});
