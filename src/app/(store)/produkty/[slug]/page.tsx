import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, BookOpen, CheckCircle2, Download, LibraryBig, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { cache } from "react";

import { AnalyticsProductView } from "@/components/analytics/analytics-product-view";
import { AddToCartButton } from "@/components/products/add-to-cart-button";
import { ProductCard } from "@/components/products/product-card";
import { ProductPreviewGallery } from "@/components/products/product-preview-gallery";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ViewTransition } from "@/components/ui/view-transition";
import { formatCurrency } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { getCoverImageOverlayOpacity } from "@/lib/product";
import {
  getProductBadgeLabel,
  shouldShowProductPageCount,
} from "@/lib/product-display";
import {
  buildProductSeoDescription,
  getProductFaqs,
  getRelatedBlogPosts,
} from "@/lib/product-seo";
import { PURCHASES_ENABLED } from "@/lib/purchase-availability";
import {
  buildCanonicalMetadata,
  getCanonicalUrl,
  safeJsonLd,
} from "@/lib/seo";
import { getCategoryPath } from "@/lib/category-routes";
import { getPublishedBlogPosts } from "@/lib/supabase/blog";
import {
  getCustomerOwnedProductAccess,
  getOwnedProductBySlug,
  getOwnedProductIds,
  getRelatedStoreProducts,
  getStoreProductBySlug,
} from "@/lib/supabase/store";

type ProductPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

const getPublicProduct = cache(getStoreProductBySlug);

const trustItems = [
  {
    icon: Zap,
    title: "Natychmiastowy dostęp",
    description: "Pliki pojawiają się w bibliotece od razu po opłaceniu zamówienia.",
  },
  {
    icon: ShieldCheck,
    title: "Reklamacje w 14 dni",
    description: "Coś nie działa? Zgłoś reklamację w sekcji Pomoc — odpowiadamy maksymalnie w 14 dni.",
  },
  {
    icon: Sparkles,
    title: "Licencja osobista",
    description: "Korzystasz bezterminowo na własny użytek, bez prawa odsprzedaży lub publicznego udostępniania.",
  },
];

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProduct(slug);

  if (!product) {
    return {
      title: "Produkt nie istnieje",
    };
  }

  // Stable first-party URL. The endpoint proxies private Supabase assets, so
  // crawlers never receive an expiring JWT URL.
  const shareImageUrl = getCanonicalUrl(`/api/produkty/${product.slug}/cover`);

  return buildCanonicalMetadata({
    title:
      product.seoTitle ??
      `${product.name} – e-book lub planer online`,
    description:
      product.seoDescription ?? buildProductSeoDescription(product),
    path: `/produkty/${product.slug}`,
    image: shareImageUrl,
    imageAlt: `Okładka produktu ${product.name}`,
    imageWidth: 800,
    imageHeight: 1000,
  });
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [user, publicProduct, blogPosts] = await Promise.all([
    getCurrentUser(),
    getPublicProduct(slug),
    getPublishedBlogPosts(),
  ]);
  const ownedFallback =
    !publicProduct && user ? await getOwnedProductBySlug(user.id, slug) : null;
  const product = publicProduct ?? ownedFallback;

  if (!product) {
    notFound();
  }

  const [
    relatedProducts,
    ownedAccess,
    ownedProductIds,
  ] = await Promise.all([
    getRelatedStoreProducts(product),
    user
      ? getCustomerOwnedProductAccess(user.id, product.id)
      : Promise.resolve(null),
    getOwnedProductIds(user?.id ?? null),
  ]);
  const faqs = getProductFaqs(product);
  const relatedArticles = getRelatedBlogPosts(blogPosts, [
    product.category,
    product.name,
    ...product.tags,
  ]);
  const hasOwnedAccess = Boolean(ownedAccess);
  const productBadgeLabel = getProductBadgeLabel(product.badge);
  const libraryActivityLabel = ownedAccess?.updateLabel ?? null;
  const showPageCount = shouldShowProductPageCount(
    product.pages,
    product.format,
  );
  const ownedDownloadHref =
    hasOwnedAccess && ownedAccess?.filePath
      ? `/api/library/${product.id}/download`
      : null;

  const productUrl = getCanonicalUrl(`/produkty/${product.slug}`);
  const productStructuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || product.shortDescription,
    category: product.category,
    sku: product.slug,
    productID: product.id,
    image: [getCanonicalUrl(`/api/produkty/${product.slug}/cover`)],
    url: productUrl,
    brand: {
      "@type": "Brand",
      name: "Templify",
      url: getCanonicalUrl("/"),
    },
    offers: {
      "@type": "Offer",
      priceCurrency: "PLN",
      price: product.price,
      availability: PURCHASES_ENABLED
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      url: productUrl,
      seller: {
        "@type": "Organization",
        name: "Templify",
        url: getCanonicalUrl("/"),
      },
    },
  };

  const faqStructuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
  const categoryPath = getCategoryPath(product.category);

  return (
    <div className="shell space-y-8 py-10 pb-28 sm:py-12 sm:pb-0 lg:py-16">
      <AnalyticsProductView
        id={product.id}
        slug={product.slug}
        name={product.name}
        category={product.category}
        price={product.price}
      />
      <JsonLd data={productStructuredData} />
      <JsonLd data={faqStructuredData} />
      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Produkty", href: "/produkty" },
          { name: product.category, href: categoryPath },
          { name: product.name, href: `/produkty/${product.slug}` },
        ]}
      />

      <section className="grid gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        {(() => {
          // Same rule as product-card.tsx: a real uploaded cover is the
          // hero artwork itself (title baked in), so we drop the gradient
          // and the stacked <h1> overlay there. The dynamic /api fallback
          // is title-empty on purpose, so it still gets the overlay title.
          const isUploadedCover = Boolean(product.hasUploadedCover);
          const heroOpacity = getCoverImageOverlayOpacity(product);

          return (
            <ViewTransition
              name={`product-cover-${product.id}`}
              share="morph"
              default="none"
            >
            <div
              className={`surface-panel relative min-h-[340px] overflow-hidden ${
                isUploadedCover
                  ? "bg-stone-100"
                  : `bg-gradient-to-br ${product.coverGradient}`
              } p-6 sm:min-h-[400px] sm:p-8`}
            >
              {!isUploadedCover ? (
                <>
                  <div className="hero-orb right-10 top-8 size-28 bg-white/35" />
                  <div className="hero-orb bottom-8 left-10 size-24 bg-primary/24" />
                </>
              ) : null}

              {product.coverImageUrl && (isUploadedCover || heroOpacity > 0) ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage: `url(${product.coverImageUrl})`,
                    backgroundPosition: "center",
                    backgroundSize: "cover",
                    opacity: isUploadedCover ? 1 : heroOpacity,
                  }}
                />
              ) : null}

              {!isUploadedCover ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-stone-950/35 via-stone-950/10 to-transparent"
                />
              ) : null}

              <div className="relative flex h-full flex-col justify-between">
                <div
                  className="flex flex-wrap items-center gap-2"
                  data-testid="product-hero-badges"
                >
                  <Badge
                    className={`border-0 bg-stone-950/85 font-semibold uppercase tracking-[0.18em] text-stone-50 backdrop-blur-sm`}
                  >
                    {product.category}
                  </Badge>
                  {hasOwnedAccess ? (
                    <Badge
                      variant="outline"
                      className="border-stone-950/20 bg-stone-50/95 text-stone-900"
                    >
                      Kupione
                    </Badge>
                  ) : null}
                  <Badge
                    variant="outline"
                    className="max-w-full border-stone-950/15 bg-stone-50/95 font-semibold text-stone-900"
                  >
                    {product.format}
                  </Badge>
                </div>

                {!isUploadedCover ? (
                  <div className="space-y-4">
                    <p className="text-xs uppercase tracking-[0.28em] text-stone-900/85 [text-shadow:0_1px_0_rgba(255,255,255,0.4)]">
                      {product.heroNote}
                    </p>
                    <p className="max-w-xl text-balance font-heading text-5xl font-semibold text-stone-950 sm:text-6xl [overflow-wrap:anywhere] [text-shadow:0_1px_0_rgba(255,255,255,0.5)]">
                      {product.name}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
            </ViewTransition>
          );
        })()}

        <div className="surface-panel space-y-6 p-6 sm:p-8">
          <div className="space-y-4">
            <h1 className="text-balance font-heading text-4xl font-semibold text-foreground sm:text-5xl">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="rounded-full border border-border/70 bg-background/70 px-3 py-1 text-muted-foreground">
                {product.format}
              </span>
              {showPageCount ? (
                <span className="rounded-full border border-border/70 bg-background/70 px-3 py-1 text-muted-foreground">
                  {product.pages} stron
                </span>
              ) : null}
              {productBadgeLabel &&
              productBadgeLabel !== libraryActivityLabel ? (
                <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-primary">
                  {productBadgeLabel}
                </span>
              ) : null}
              {libraryActivityLabel ? (
                <span className="rounded-full border border-border/70 bg-background/70 px-3 py-1 text-foreground">
                  {libraryActivityLabel}
                </span>
              ) : null}
            </div>

            <p className="text-lg leading-8 text-muted-foreground">{product.description}</p>
          </div>

          {hasOwnedAccess ? (
            <div className="rounded-[1.7rem] border border-primary/20 bg-primary/10 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="border-primary/20 bg-background/70 text-primary">
                      Kupione
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      Masz już ten produkt na swoim koncie.
                    </span>
                  </div>
                  <p className="max-w-xl text-sm leading-7 text-muted-foreground">
                    Produkt jest przypisany do Twojej biblioteki. Możesz pobrać PDF od razu albo
                    wrócić do biblioteki i otworzyć pozostałe zakupy.
                  </p>
                </div>
                <div className="text-sm text-muted-foreground">
                  <p>Pobrań: {ownedAccess?.downloadCount ?? 0}</p>
                  <p>
                    {ownedAccess?.lastDownloadedAt
                      ? `Ostatnio pobrano ${new Date(ownedAccess.lastDownloadedAt).toLocaleDateString("pl-PL")}`
                      : "Jeszcze nie pobrano"}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid gap-2 sm:grid-cols-3">
            {trustItems.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-border/70 bg-background/65 p-3.5"
              >
                <div className="flex items-start gap-3">
                  <item.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{item.title}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl text-foreground">Co otrzymujesz?</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {product.includes.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.4rem] border border-border/70 bg-background/70 px-4 py-4 text-sm text-muted-foreground"
                >
                  <span className="inline-flex items-center gap-2 text-foreground">
                    <CheckCircle2 className="size-4 text-primary" />
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[1.7rem] border border-primary/18 bg-primary/8 p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-4xl text-foreground">{formatCurrency(product.price)}</p>
              </div>
              <p className="max-w-xs text-sm text-muted-foreground">
                {hasOwnedAccess
                  ? "Zakup jest już przypisany do Twojego konta. Czytanie online i pobieranie PDF działa tylko dla zalogowanego właściciela produktu."
                  : "Produkt cyfrowy. Po zakupie pliki pojawią się w Twojej bibliotece natychmiast, bez czekania i bez wysyłki."}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {hasOwnedAccess ? (
              <>
                {ownedDownloadHref ? (
                  <Button
                    size="lg"
                    render={<Link href={ownedDownloadHref} />}
                  >
                    <Download className="size-4" />
                    Pobierz PDF
                  </Button>
                ) : null}
                <Button size="lg" variant="outline" render={<Link href="/biblioteka" />}>
                  <LibraryBig className="size-4" />
                  Otwórz w bibliotece
                </Button>
              </>
            ) : (
              <>
                <AddToCartButton
                  product={{
                    id: product.id,
                    slug: product.slug,
                    name: product.name,
                    category: product.category,
                    shortDescription: product.shortDescription,
                    price: product.price,
                    coverGradient: product.coverGradient,
                  }}
                  fullWidth
                />
                {product.filePath &&
                !product.filePath.toLowerCase().endsWith(".pdf") ? (
                  <Button
                    size="lg"
                    variant="outline"
                    render={
                      <a
                        href={`/api/produkty/${product.slug}/probka`}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                  >
                    <BookOpen className="size-4" />
                    Pokaż bezpłatną próbkę
                  </Button>
                ) : null}
              </>
            )}
            <Button variant="outline" size="lg" render={<Link href="/produkty" />}>
              Wróć do katalogu
            </Button>
          </div>
        </div>
      </section>

      {product.previews && product.previews.length > 0 ? (
        <ProductPreviewGallery previews={product.previews} />
      ) : null}

      <section className="grid gap-5 lg:grid-cols-3">
        <article className="surface-panel p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-primary/75">
            Problem
          </p>
          <h2 className="mt-3 text-2xl text-foreground">
            Jaki problem rozwiązuje?
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {product.shortDescription}
          </p>
        </article>
        <article className="surface-panel p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-primary/75">
            Odbiorca
          </p>
          <h2 className="mt-3 text-2xl text-foreground">
            Dla kogo jest ten produkt?
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Dla osób, które chcą uporządkować obszar{" "}
            <Link href={categoryPath} className="font-semibold text-primary">
              {product.category.toLocaleLowerCase("pl-PL")}
            </Link>
            {product.tags.length > 0
              ? ` i szukają materiału dotyczącego: ${product.tags
                  .slice(0, 4)
                  .join(", ")}.`
              : "."}
          </p>
        </article>
        <article className="surface-panel p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-primary/75">
            Korzystanie
          </p>
          <h2 className="mt-3 text-2xl text-foreground">Jak to działa?</h2>
          <ol className="mt-3 space-y-2 text-sm leading-7 text-muted-foreground">
            <li>1. Dodajesz produkt do koszyka i finalizujesz zakup.</li>
            <li>2. Materiał pojawia się w bibliotece Twojego konta.</li>
            <li>3. Korzystasz z niego w formacie: {product.format}.</li>
          </ol>
        </article>
      </section>

      {relatedArticles.length > 0 ? (
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
              Przed i po zakupie
            </p>
            <h2 className="text-3xl text-foreground sm:text-4xl">
              Powiązane poradniki
            </h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {relatedArticles.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="surface-panel group flex h-full flex-col gap-3 p-5 transition hover:-translate-y-1 hover:border-primary/30"
              >
                <span className="text-lg font-semibold text-foreground transition group-hover:text-primary">
                  {post.title}
                </span>
                <span className="line-clamp-3 text-sm leading-6 text-muted-foreground">
                  {post.excerpt}
                </span>
                <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold text-primary">
                  Przeczytaj poradnik: {post.title}
                  <ArrowUpRight className="size-4 shrink-0" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {faqs.length > 0 ? (
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.24em] text-primary/75">FAQ</p>
            <h2 className="text-4xl text-foreground">Najczęstsze pytania przed zakupem</h2>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {faqs.map((faq) => (
              <article key={faq.id} className="surface-panel p-6">
                <h3 className="text-xl text-foreground">{faq.question}</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {relatedProducts.length > 0 ? (
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
              Polecane razem
            </p>
            <h2 className="text-4xl text-foreground">
              Może Ci się też przydać
            </h2>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {relatedProducts.map((relatedProduct) => (
              <ProductCard
                key={relatedProduct.id}
                product={relatedProduct}
                isOwned={ownedProductIds.has(relatedProduct.id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/95 p-4 backdrop-blur sm:hidden">
        <div className="shell flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-muted-foreground">{product.name}</p>
            <p className="text-lg font-semibold text-foreground">{formatCurrency(product.price)}</p>
          </div>
          <div className="w-[min(48vw,12rem)] shrink-0">
            {hasOwnedAccess ? (
              ownedDownloadHref ? (
                <Button
                  className="w-full"
                  render={<Link href={ownedDownloadHref} />}
                >
                  <Download className="size-4" />
                  Pobierz PDF
                </Button>
              ) : (
                <Button className="w-full" variant="outline" render={<Link href="/biblioteka" />}>
                  <LibraryBig className="size-4" />
                  Biblioteka
                </Button>
              )
            ) : (
              <AddToCartButton
                product={{
                  id: product.id,
                  slug: product.slug,
                  name: product.name,
                  category: product.category,
                  shortDescription: product.shortDescription,
                  price: product.price,
                  coverGradient: product.coverGradient,
                }}
                fullWidth
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
