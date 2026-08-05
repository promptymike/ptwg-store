import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, NotebookText } from "lucide-react";

import { ProductCard } from "@/components/products/product-card";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { getProductHref } from "@/data/interactive-planners";
import { SEO_CATEGORIES, getSeoCategory } from "@/data/seo-categories";
import { buildCanonicalMetadata, getCanonicalUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";
import { getPublishedBlogPosts } from "@/lib/supabase/blog";
import {
  getOwnedProductIds,
  getStoreProducts,
} from "@/lib/supabase/store";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

function getRelatedPosts(
  posts: Awaited<ReturnType<typeof getPublishedBlogPosts>>,
  terms: string[],
) {
  return posts
    .map((post) => {
      const searchable = [
        post.title,
        post.excerpt,
        ...post.tags,
      ]
        .join(" ")
        .toLocaleLowerCase("pl-PL");
      const score = terms.reduce(
        (total, term) =>
          total + (searchable.includes(term.toLocaleLowerCase("pl-PL")) ? 1 : 0),
        0,
      );
      return { post, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3)
    .map(({ post }) => post);
}

export function generateStaticParams() {
  return SEO_CATEGORIES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getSeoCategory(slug);

  if (!category) {
    return {
      title: "Kategoria nie istnieje",
      robots: { index: false, follow: true },
    };
  }

  return buildCanonicalMetadata({
    title: category.title,
    description: category.description,
    path: `/kategorie/${category.slug}`,
  });
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = getSeoCategory(slug);
  if (!category) notFound();

  const [allProducts, posts, user] = await Promise.all([
    getStoreProducts(),
    getPublishedBlogPosts(),
    getCurrentUser(),
  ]);
  const products = allProducts.filter(
    (product) => product.category === category.name,
  );
  const ownedProductIds = await getOwnedProductIds(user?.id ?? null);
  const relatedPosts = getRelatedPosts(posts, category.relatedTerms);
  const itemListStructuredData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: category.heading,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: product.name,
      url: getCanonicalUrl(getProductHref(product.slug)),
    })),
  };

  const faqStructuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: category.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <main className="shell section-space space-y-12">
      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Produkty", href: "/produkty" },
          { name: category.name, href: `/kategorie/${category.slug}` },
        ]}
      />
      <JsonLd data={itemListStructuredData} />
      <JsonLd data={faqStructuredData} />

      <header className="max-w-4xl space-y-5">
        <span className="eyebrow">Kategoria</span>
        <h1 className="text-balance text-4xl text-foreground sm:text-6xl">
          {category.heading}
        </h1>
        <p className="text-lg leading-8 text-muted-foreground">
          {category.introduction}
        </p>
      </header>

      <section aria-labelledby="category-products" className="space-y-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
            Materiały w kategorii
          </p>
          <h2 id="category-products" className="text-3xl text-foreground sm:text-4xl">
            Wybierz produkt dla siebie
          </h2>
        </div>
        {products.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isOwned={ownedProductIds.has(product.id)}
              />
            ))}
          </div>
        ) : (
          <div className="surface-panel flex items-start gap-4 p-6">
            <NotebookText className="mt-1 size-5 shrink-0 text-primary" />
            <p className="leading-7 text-muted-foreground">
              Obecnie nie ma opublikowanych produktów w tej kategorii. Zobacz{" "}
              <Link href="/produkty" className="font-semibold text-primary">
                wszystkie praktyczne e-booki i poradniki
              </Link>
              .
            </p>
          </div>
        )}
      </section>

      <section className="surface-panel space-y-6 p-6 sm:p-8">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
            Pierwszy krok
          </p>
          <h2 className="text-3xl text-foreground sm:text-4xl">
            Od czego zacząć?
          </h2>
          <p className="max-w-3xl leading-7 text-muted-foreground">
            {category.startIntro}
          </p>
        </div>
        <ol className="grid gap-4 lg:grid-cols-3">
          {category.startSteps.map((step, index) => (
            <li
              key={step}
              className="rounded-[1.4rem] border border-border/70 bg-background/70 p-5"
            >
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                Krok {index + 1}
              </span>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                {step}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {relatedPosts.length > 0 ? (
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
              Wiedza przed wyborem
            </p>
            <h2 className="text-3xl text-foreground sm:text-4xl">
              Powiązane poradniki
            </h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {relatedPosts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="surface-panel group flex h-full flex-col gap-3 p-5 transition hover:-translate-y-1 hover:border-primary/30"
              >
                <span className="text-xs uppercase tracking-[0.2em] text-primary/75">
                  Poradnik
                </span>
                <span className="text-xl font-semibold text-foreground transition group-hover:text-primary">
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

      <section className="space-y-6" aria-labelledby="category-faq">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
            FAQ
          </p>
          <h2 id="category-faq" className="text-3xl text-foreground sm:text-4xl">
            Pytania o kategorię {category.name.toLocaleLowerCase("pl-PL")}
          </h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {category.faqs.map((faq) => (
            <article key={faq.question} className="surface-panel p-6">
              <h3 className="text-xl text-foreground">{faq.question}</h3>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                {faq.answer}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
