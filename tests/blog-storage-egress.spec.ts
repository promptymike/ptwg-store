import { expect, test } from "@playwright/test";

test("publiczny blog nie generuje podpisanych URL-i Supabase dla okładek", async ({
  request,
}) => {
  const blogResponse = await request.get("/blog");
  expect(blogResponse.ok()).toBeTruthy();

  const html = await blogResponse.text();
  expect(html).not.toContain(
    "/storage/v1/object/sign/product-covers/blog/",
  );

  const coverUrls = Array.from(
    html.matchAll(/\/api\/blog\/[^"'\\\s<]+\/cover\?v=[^"'\\\s<]+/g),
    (match) => match[0],
  );
  expect(coverUrls.length).toBeGreaterThan(0);

  const coverResponse = await request.get(coverUrls[0]);
  expect(coverResponse.ok()).toBeTruthy();
  expect(coverResponse.headers()["content-type"]).toMatch(/^image\//);
  expect(coverResponse.headers()["cache-control"]).toContain("public");
  expect(coverResponse.headers()["cache-control"]).toContain("max-age=86400");
});
