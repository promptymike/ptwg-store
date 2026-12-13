import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Clock, ListTree } from "lucide-react";
import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { getInteractivePlanner } from "@/data/interactive-planners";
import { FinanceArticleCta, isFinanceArticle } from "@/components/blog/finance-article-cta";
import { BlogCover } from "@/components/blog/blog-cover";
import { ProductCard } from "@/components/products/product-card";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import {
  extractBlogHeadings,
  slugifyBlogHeading,
} from "@/lib/blog-content";
import { formatAdminDate } from "@/lib/format";
import { getCategoryPath } from "@/lib/category-routes";
import { buildCanonicalMetadata, getCanonicalUrl } from "@/lib/seo";
import {
  getAllBlogSlugs,
  getBlogPostBySlug,
  getPublishedBlogPosts,
} from "@/lib/supabase/blog";
import { getStoreProducts } from "@/lib/supabase/store";

// The HTML is public, including the store layout. Never cache a buyer's profile or ownership.
export const dynamic = "force-static";
export const revalidate = 60;

export async function generateStaticParams() {
  // The slug loader returns [] without build credentials. New posts use on-demand ISR.
  const slugs = await getAllBlogSlugs();
  return slugs.map(slug => ({ slug }));
}

type BlogPostPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  if (!post) return { title: "Wpis nie istnieje" };
  const metadata = buildCanonicalMetadata({
    title: post.title,
    description: post.excerpt || post.title,
    path: `/blog/${post.slug}`,
    image: `/api/blog/${post.slug}/opengraph-image`,
  });
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: post.publishedAt ?? undefined,
      modifiedTime: post.modifiedAt ?? post.publishedAt ?? undefined,
      authors: post.authorName ? [post.authorName] : ["Templify"],
      tags: post.tags,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  if (!post) notFound();

  const [allProducts, allPosts] = await Promise.all([
    getStoreProducts(),
    getPublishedBlogPosts(),
  ]);
  const relatedProducts = post.relatedProductIds
    .map((id) => allProducts.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const financeArticle = isFinanceArticle(post.tags, post.relatedProductIds, relatedProducts);
  // The dedicated CTA replaces the generic finance card (which uses the retired thumbnail).
  const recommendations = relatedProducts.filter(p => !financeArticle || p.slug !== "planer-finansow");
  const plannerCount = recommendations.filter(p => getInteractivePlanner(p.slug)).length;
  const primaryCategory = relatedProducts[0]?.category ?? null;
  const primaryCategoryPath = primaryCategory
    ? getCategoryPath(primaryCategory)
    : null;
  const relatedArticles = allPosts
    .filter((candidate) => candidate.slug !== post.slug)
    .map((candidate) => ({
      ...candidate,
      score:
        candidate.tags.filter((tag) => post.tags.includes(tag)).length * 3 +
        candidate.tags.filter((tag) =>
          post.tags.some((postTag) => {
            const candidateTag = tag.toLocaleLowerCase("pl-PL");
            const normalizedPostTag = postTag.toLocaleLowerCase("pl-PL");
            return (
              normalizedPostTag.includes(candidateTag) ||
              candidateTag.includes(normalizedPostTag)
            );
          }),
        ).length,
    }))
    .sort(
      (left, right) =>
        right.score - left.score ||
        (right.publishedAt ?? "").localeCompare(left.publishedAt ?? ""),
    )
    .slice(0, 3);
  const headings = extractBlogHeadings(post.body);
  const socialImage = getCanonicalUrl(`/api/blog/${post.slug}/opengraph-image`);

  const articleStructuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: [socialImage],
    datePublished: post.publishedAt,
    dateModified: post.modifiedAt ?? post.publishedAt,
    inLanguage: "pl-PL",
    author: post.authorName
      ? { "@type": "Person", name: post.authorName }
      : { "@type": "Organization", name: "Templify" },
    publisher: {
      "@type": "Organization",
      name: "Templify",
      url: getCanonicalUrl("/"),
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": getCanonicalUrl(`/blog/${post.slug}`),
    },
  };

  return (
    <article className="shell space-y-10 py-10 sm:py-12 lg:py-16">
      <JsonLd data={articleStructuredData} />

      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Blog", href: "/blog" },
          ...(primaryCategory && primaryCategoryPath
            ? [{ name: primaryCategory, href: primaryCategoryPath }]
            : []),
          { name: post.title, href: `/blog/${post.slug}` },
        ]}
      />

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.18em] text-muted-foreground">
          {post.publishedAt ? (
            <time dateTime={post.publishedAt}>
              {formatAdminDate(post.publishedAt)}
            </time>
          ) : null}
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" />
            {post.readingMinutes} min czytania
          </span>
          {post.authorName ? (
            <>
              <span aria-hidden>·</span>
              <span>{post.authorName}</span>
            </>
          ) : null}
        </div>
        <h1 className="max-w-3xl text-balance break-words font-heading text-4xl font-semibold text-foreground sm:text-5xl">
          {post.title}
        </h1>
        {post.excerpt ? (
          <p className="max-w-3xl break-words text-base leading-7 text-muted-foreground sm:text-lg">
            {post.excerpt}
          </p>
        ) : null}
      </header>

      <div className="surface-panel group aspect-[16/9] overflow-hidden">
        <BlogCover title={post.title} imageUrl={post.coverImageUrl} />
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
        <div className="prose prose-stone max-w-3xl break-words text-foreground prose-headings:scroll-mt-28 prose-headings:font-heading prose-headings:font-semibold prose-headings:text-foreground prose-p:text-foreground/90 prose-p:leading-7 prose-a:font-medium prose-a:text-primary prose-strong:text-foreground prose-li:text-foreground/90 prose-blockquote:rounded-r-2xl prose-blockquote:border-primary/40 prose-blockquote:bg-primary/5 prose-blockquote:py-1 prose-blockquote:pr-5 prose-blockquote:text-muted-foreground prose-img:rounded-2xl prose-table:block prose-table:overflow-x-auto">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h2: ({ children }) => {
                const title = reactNodeToText(children);
                return <h2 id={slugifyBlogHeading(title)}>{children}</h2>;
              },
              h3: ({ children }) => {
                const title = reactNodeToText(children);
                return <h3 id={slugifyBlogHeading(title)}>{children}</h3>;
              },
              a: ({ href, children }) => {
                if (href?.startsWith("/")) {
                  return <Link href={href}>{children}</Link>;
                }
                return (
                  <a href={href} rel="noreferrer">
                    {children}
                  </a>
                );
              },
            }}
          >
            {post.body}
          </ReactMarkdown>
        </div>

        {headings.length > 0 ? (
          <aside className="surface-panel top-28 hidden p-5 lg:sticky lg:block">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary/80">
              <ListTree className="size-4" />
              W tym poradniku
            </p>
            <nav aria-label="Spis treści artykułu" className="mt-4">
              <ol className="space-y-2.5 text-sm">
                {headings
                  .filter((heading) => heading.level === 2)
                  .map((heading) => (
                    <li key={heading.id}>
                      <a
                        href={`#${heading.id}`}
                        className="block leading-5 text-muted-foreground transition hover:text-primary"
                      >
                        {heading.title}
                      </a>
                    </li>
                  ))}
              </ol>
            </nav>
          </aside>
        ) : null}
      </div>

      {financeArticle ? <FinanceArticleCta /> : primaryCategory && primaryCategoryPath ? (
        <aside className="surface-panel flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-primary/75">
              Kontynuuj temat
            </p>
            <h2 className="mt-2 text-2xl text-foreground">
              Materiały z kategorii {primaryCategory}
            </h2>
          </div>
          <Link
            href={primaryCategoryPath}
            className="inline-flex items-center gap-2 font-semibold text-primary"
          >
            Zobacz e-booki i planery: {primaryCategory}
          </Link>
        </aside>
      ) : null}

      {recommendations.length > 0 ? (
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
              Zgłębisz temat dalej
            </p>
            <h2 className="text-3xl text-foreground sm:text-4xl">
              {plannerCount === 0 ? "Powiązane e-booki" : plannerCount === recommendations.length ? "Powiązane planery" : "Powiązane produkty"}
            </h2>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {recommendations.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        </section>
      ) : null}

      {relatedArticles.length > 0 ? (
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.24em] text-primary/75">
              Czytaj dalej
            </p>
            <h2 className="text-3xl text-foreground sm:text-4xl">
              Powiązane poradniki
            </h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {relatedArticles.map((article) => (
              <Link
                key={article.id}
                href={`/blog/${article.slug}`}
                className="surface-panel group flex h-full flex-col p-5 transition hover:-translate-y-1 hover:border-primary/30"
              >
                <span className="text-lg font-semibold leading-7 text-foreground transition group-hover:text-primary">
                  {article.title}
                </span>
                <span className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">
                  {article.excerpt}
                </span>
                <span className="mt-auto inline-flex items-center gap-2 pt-5 text-sm font-semibold text-primary">
                  Przeczytaj
                  <ArrowRight className="size-4" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}

function reactNodeToText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(reactNodeToText).join("");
  }
  if (node && typeof node === "object" && "props" in node) {
    return reactNodeToText(
      (node as { props?: { children?: ReactNode } }).props?.children,
    );
  }
  return "";
}
