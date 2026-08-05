import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, NotebookText, SearchCheck, Sparkles } from "lucide-react";

import { BlogCover } from "@/components/blog/blog-cover";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeading } from "@/components/shared/section-heading";
import { SEO_CATEGORIES } from "@/data/seo-categories";
import { formatAdminDate } from "@/lib/format";
import { buildCanonicalMetadata } from "@/lib/seo";
import { getPublishedBlogPosts } from "@/lib/supabase/blog";

export const metadata: Metadata = buildCanonicalMetadata({
  title: "Blog Templify",
  description:
    "Poradniki i wskazówki o finansach, zdrowiu, macierzyństwie i produktywności. Praktyczne treści z naszych ebooków.",
  path: "/blog",
});

export default async function BlogIndexPage() {
  const posts = await getPublishedBlogPosts();

  return (
    <div className="shell section-space space-y-8">
      <SectionHeading
        as="h1"
        badge="Blog"
        title="Praktyczne odpowiedzi na codzienne problemy"
        description="Poradniki o pieniądzach, czasie, ADHD, domu i rodzinnej organizacji. Bez lania wody: konkretne kroki, przykłady, checklisty i narzędzia, które możesz przetestować od razu."
      />

      {posts.length > 0 ? (
        <section className="surface-panel relative overflow-hidden p-6 sm:p-8">
          <div className="absolute -right-20 -top-20 size-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
            <div className="max-w-3xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary/80">
                <SearchCheck className="size-4" />
                Biblioteka wiedzy Templify
              </p>
              <h2 className="mt-3 text-2xl text-foreground sm:text-3xl">
                {posts.length} konkretnych poradników — jeden problem na raz
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
                Każdy wpis powstaje wokół realnego pytania i prowadzi od
                problemu do możliwego następnego kroku. Wybierz temat, który
                jest Ci potrzebny dzisiaj.
              </p>
            </div>
            <Link
              href="#najnowsze-poradniki"
              className="inline-flex items-center gap-2 font-semibold text-primary"
            >
              Przejdź do poradników
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      ) : null}

      <nav aria-label="Tematy bloga" className="surface-panel p-5">
        <p className="text-xs uppercase tracking-[0.2em] text-primary/75">
          Przeglądaj według tematu
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {SEO_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/kategorie/${category.slug}`}
              className="rounded-full border border-border/70 bg-background/70 px-4 py-2 text-sm text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
            >
              Poradniki i produkty: {category.name}
            </Link>
          ))}
        </div>
      </nav>

      {posts.length === 0 ? (
        <EmptyState
          icon={NotebookText}
          badge="Wkrótce"
          title="Pierwsze wpisy są w drodze"
          description="Trwa pierwszy etap publikacji bloga. Zapisz się na newsletter, a powiadomimy Cię o pierwszych artykułach."
          action={{ href: "/produkty", label: "Przeglądaj ebooki" }}
        />
      ) : (
        <div
          id="najnowsze-poradniki"
          className="grid scroll-mt-28 gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {posts.map((post) => (
            <article
              key={post.id}
              className="surface-panel group flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_24px_70px_-30px_rgba(0,0,0,0.45)]"
            >
              <Link
                href={`/blog/${post.slug}`}
                aria-label={`Przeczytaj poradnik: ${post.title}`}
                className="block aspect-[16/9] overflow-hidden bg-gradient-to-br from-primary/15 via-secondary/40 to-background/80"
              >
                <BlogCover
                  title={post.title}
                  imageUrl={post.coverImageUrl}
                  compact
                />
              </Link>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  {post.publishedAt ? (
                    <time dateTime={post.publishedAt}>
                      {formatAdminDate(post.publishedAt)}
                    </time>
                  ) : null}
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" />
                    {post.readingMinutes} min
                  </span>
                </div>
                <Link
                  href={`/blog/${post.slug}`}
                  className="block break-words text-xl font-semibold text-foreground transition group-hover:text-primary"
                >
                  {post.title}
                </Link>
                {post.excerpt ? (
                  <p className="line-clamp-3 break-words text-sm leading-6 text-muted-foreground">
                    {post.excerpt}
                  </p>
                ) : null}
                {post.tags.length > 0 ? (
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {post.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-border/70 bg-background/60 px-2.5 py-0.5 text-[11px] text-muted-foreground"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                ) : null}
                <span className="inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-primary">
                  Czytaj poradnik
                  <Sparkles className="size-3.5" />
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
