// Publishes the editorially reviewed SEO articles from content/blog-posts,
// generates branded covers, uploads them to Supabase Storage and upserts the
// corresponding blog_posts records.
//
// Usage:
//   node scripts/sync-seo-blog-posts.mjs          # validation only
//   node scripts/sync-seo-blog-posts.mjs --apply  # publish to linked project

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const shouldApply = process.argv.includes("--apply");
const root = process.cwd();
const contentDirectory = resolve(root, "content", "blog-posts");
const manifest = JSON.parse(
  readFileSync(resolve(contentDirectory, "manifest.json"), "utf8"),
);

function readEnvFile(path) {
  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const separator = line.indexOf("=");
        const key = line.slice(0, separator).trim();
        const rawValue = line.slice(separator + 1).trim();
        const value =
          (rawValue.startsWith('"') && rawValue.endsWith('"')) ||
          (rawValue.startsWith("'") && rawValue.endsWith("'"))
            ? rawValue.slice(1, -1)
            : rawValue;
        return [key, value];
      }),
  );
}

function validatePost(post) {
  const body = readFileSync(resolve(contentDirectory, `${post.slug}.md`), "utf8");
  const words = body.trim().split(/\s+/).length;

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)) {
    throw new Error(`Nieprawidłowy slug: ${post.slug}`);
  }
  if (post.title.length < 35 || post.title.length > 110) {
    throw new Error(`Tytuł poza zakresem 35–110 znaków: ${post.slug}`);
  }
  if (post.excerpt.length < 110 || post.excerpt.length > 220) {
    throw new Error(`Opis poza zakresem 110–220 znaków: ${post.slug}`);
  }
  if (words < 650) {
    throw new Error(`Artykuł ${post.slug} jest zbyt krótki (${words} słów).`);
  }
  if (!body.includes("## Najczęstsze pytania")) {
    throw new Error(`Artykuł ${post.slug} nie ma sekcji FAQ.`);
  }

  return { ...post, body, words };
}

const posts = manifest.map(validatePost);

console.log(
  posts
    .map((post) => `${post.slug}: ${post.words} słów, ${post.readingMinutes} min`)
    .join("\n"),
);

if (!shouldApply) {
  console.log("\nWalidacja zakończona. Dodaj --apply, aby opublikować wpisy.");
  process.exit(0);
}

const env = {
  ...readEnvFile(resolve(root, ".env.local")),
  ...process.env,
};
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !serviceKey) {
  throw new Error("Brak NEXT_PUBLIC_SUPABASE_URL lub klucza serwisowego.");
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const productSlugs = [...new Set(posts.flatMap((post) => post.relatedProductSlugs))];
const { data: products, error: productsError } = await supabase
  .from("products")
  .select("id, slug")
  .in("slug", productSlugs);

if (productsError) throw productsError;
const productIds = new Map((products ?? []).map((product) => [product.slug, product.id]));
const missingProducts = productSlugs.filter((slug) => !productIds.has(slug));
if (missingProducts.length > 0) {
  throw new Error(`Nie znaleziono produktów: ${missingProducts.join(", ")}`);
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function coverHtml(post) {
  const { tag, subtitle, symbol, accent, accentSoft } = post.cover;
  return `<!doctype html>
  <html lang="pl"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}body{margin:0;width:1200px;height:675px;overflow:hidden;
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#17130f;
  background:linear-gradient(135deg,#f7f2e8 0%,#efe7d8 100%)}
  .grid{position:absolute;inset:0;background-image:linear-gradient(rgba(23,19,15,.045) 1px,transparent 1px),
  linear-gradient(90deg,rgba(23,19,15,.045) 1px,transparent 1px);background-size:48px 48px;
  mask-image:linear-gradient(to bottom,black,transparent 88%)}
  .glow{position:absolute;width:620px;height:620px;border-radius:999px;right:-180px;top:-220px;
  background:${accentSoft};filter:blur(18px)}
  .card{position:absolute;right:82px;top:116px;width:265px;height:350px;border-radius:44px;
  border:1px solid rgba(23,19,15,.12);background:rgba(255,255,255,.5);box-shadow:0 35px 80px rgba(31,24,17,.13);
  display:flex;align-items:center;justify-content:center;color:${accent};font-size:126px;font-weight:800;letter-spacing:-8px;
  transform:rotate(4deg)}
  .inner{position:relative;height:100%;padding:72px 82px;display:flex;flex-direction:column;justify-content:space-between}
  .tag{display:flex;align-items:center;gap:13px;text-transform:uppercase;letter-spacing:.2em;
  font-weight:800;font-size:20px;color:${accent}}.tag:before{content:"";width:34px;height:3px;border-radius:4px;background:${accent}}
  h1{margin:28px 0 0;max-width:790px;font-size:66px;line-height:1.03;letter-spacing:-2.7px;text-wrap:balance}
  .subtitle{margin-top:20px;max-width:730px;color:rgba(23,19,15,.62);font-size:27px}
  .brand{display:flex;align-items:center;gap:12px;font-size:22px;font-weight:750}.logo{width:38px;height:38px;border-radius:999px;
  display:flex;align-items:center;justify-content:center;background:#b7783d;color:white;font-weight:900}
  </style></head><body><div class="grid"></div><div class="glow"></div>
  <div class="card">${escapeHtml(symbol)}</div>
  <main class="inner"><div><div class="tag">${escapeHtml(tag)}</div><h1>${escapeHtml(post.title)}</h1>
  <p class="subtitle">${escapeHtml(subtitle)}</p></div><div class="brand"><span class="logo">T</span>templify.pl / blog</div></main>
  </body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 675 },
  deviceScaleFactor: 2,
});

try {
  for (const post of posts) {
    await page.setContent(coverHtml(post), { waitUntil: "networkidle" });
    const coverBuffer = await page.screenshot({ type: "jpeg", quality: 86 });
    const coverPath = `blog/${post.slug}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from("product-covers")
      .upload(coverPath, coverBuffer, {
        contentType: "image/jpeg",
        cacheControl: "3600",
        upsert: true,
      });
    if (uploadError) throw uploadError;

    const relatedProductIds = post.relatedProductSlugs.map((slug) => productIds.get(slug));
    const { error: postError } = await supabase.from("blog_posts").upsert(
      {
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        body: post.body,
        cover_path: coverPath,
        status: "published",
        published_at: post.publishedAt,
        reading_minutes: post.readingMinutes,
        related_product_ids: relatedProductIds,
        tags: post.tags,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "slug" },
    );
    if (postError) throw postError;
    console.log(`Opublikowano ${post.slug}`);
  }
} finally {
  await browser.close();
}

console.log(`\nGotowe: opublikowano ${posts.length} artykułów.`);
