import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, CheckCircle2, Cloud, LockKeyhole, Smartphone, Sparkles } from "lucide-react";

import { PlannerCard, PlannerLivePreview } from "@/components/planners/planner-card";
import { AnalyticsProductView } from "@/components/analytics/analytics-product-view";
import { AddToCartButton } from "@/components/products/add-to-cart-button";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getInteractivePlanner, interactivePlanners } from "@/data/interactive-planners";
import { formatCurrency } from "@/lib/format";
import {
  getPlannerCategoryPath,
  getRelatedBlogPosts,
} from "@/lib/product-seo";
import { PURCHASES_ENABLED } from "@/lib/purchase-availability";
import { buildCanonicalMetadata, getCanonicalUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";
import { getPublishedBlogPosts } from "@/lib/supabase/blog";
import { getOwnedProductIds } from "@/lib/supabase/store";

export function generateStaticParams() {
  return interactivePlanners.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const planner = getInteractivePlanner(slug);
  if (!planner) return {};
  return buildCanonicalMetadata({
    title: `${planner.name} — interaktywny planer online`,
    description: `${planner.description} ${planner.promise} Dostęp online po zakupie.`,
    path: `/planery/${planner.slug}`,
    image: `/api/planners/${planner.slug}/opengraph-image`,
  });
}

export default async function PlannerDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const planner = getInteractivePlanner(slug);
  if (!planner) notFound();
  const [user, blogPosts] = await Promise.all([
    getCurrentUser(),
    getPublishedBlogPosts(),
  ]);
  const ownedProductIds = await getOwnedProductIds(user?.id ?? null);
  const isOwned = ownedProductIds.has(planner.id);
  const cartProduct = {
    id: planner.id,
    slug: planner.slug,
    name: planner.name,
    category: planner.category,
    shortDescription: planner.description,
    price: planner.price,
    coverGradient: planner.accent,
  };
  const related = interactivePlanners.filter((item) => item.audience === planner.audience && item.slug !== planner.slug).slice(0, 2);
  const relatedArticles = getRelatedBlogPosts(blogPosts, [
    planner.name,
    planner.category,
    ...planner.features,
  ]);
  const categoryPath = getPlannerCategoryPath(planner.category);
  const plannerFaqs = [
    {
      question: `Czym jest ${planner.name}?`,
      answer: `${planner.name} to interaktywny planer online. ${planner.description}`,
    },
    {
      question: `Dla kogo jest ${planner.name}?`,
      answer: `Planer jest przeznaczony dla osób z obszaru „${planner.audience}”, które chcą osiągnąć rezultat: ${planner.promise}`,
    },
    {
      question: "Co znajduje się w planerze?",
      answer: `Planer zawiera funkcje: ${planner.features.join(", ")}.`,
    },
    {
      question: "Jak korzystać z planera po zakupie?",
      answer:
        "Po opłaceniu zamówienia planer pojawi się w bibliotece konta. Działa online w przeglądarce i zapisuje dane w prywatnym dostępie użytkownika.",
    },
  ];
  const plannerUrl = getCanonicalUrl(`/planery/${planner.slug}`);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": ["Product", "SoftwareApplication"],
    name: planner.name,
    description: planner.description,
    sku: planner.slug,
    productID: planner.id,
    category: planner.category,
    applicationCategory: "ProductivityApplication",
    operatingSystem: "Web",
    url: plannerUrl,
    image: getCanonicalUrl(`/api/planners/${planner.slug}/opengraph-image`),
    offers: {
      "@type": "Offer",
      price: planner.price,
      priceCurrency: "PLN",
      availability: PURCHASES_ENABLED
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: plannerUrl,
      seller: {
        "@type": "Organization",
        name: "Templify",
        url: getCanonicalUrl("/"),
      },
    },
    featureList: planner.features.join(", "),
    brand: { "@type": "Brand", name: "Templify" },
  };
  const faqStructuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: plannerFaqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <main className="shell section-space">
      <AnalyticsProductView
        id={planner.id}
        slug={planner.slug}
        name={planner.name}
        category={planner.category}
        price={planner.price}
      />
      <JsonLd data={structuredData} />
      <JsonLd data={faqStructuredData} />
      <Breadcrumbs
        items={[
          { name: "Strona główna", href: "/" },
          { name: "Planery", href: "/planery" },
          { name: planner.category, href: categoryPath },
          { name: planner.name, href: `/planery/${planner.slug}` },
        ]}
      />
      <section className="mt-6 grid gap-8 lg:grid-cols-[1.04fr_.96fr] lg:items-start">
        <div className="order-2 lg:order-1">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="eyebrow">Zajrzyj do środka</span>
              <h2 className="mt-3 text-2xl text-foreground sm:text-3xl">To nie okładka. To działający planer.</h2>
            </div>
            <p className="max-w-xs text-sm leading-6 text-muted-foreground">Klikaj w menu i sprawdź prawdziwe widoki przed zakupem.</p>
          </div>
          <PlannerLivePreview planner={planner} />
        </div>
        <div className="surface-panel order-1 p-6 sm:p-8 lg:order-2 lg:sticky lg:top-28">
          <div className="flex flex-wrap gap-2"><Badge>{planner.audience}</Badge><Badge variant="outline">Interaktywny planer</Badge>{isOwned ? <Badge variant="outline" className="border-emerald-700/30 bg-emerald-50/95 text-emerald-900"><CheckCircle2 className="mr-1 size-3" />W bibliotece</Badge> : null}</div>
          <h1 className="mt-5 text-4xl text-foreground sm:text-6xl">{planner.name}</h1>
          <p className="mt-4 text-xl font-medium leading-8 text-foreground">{planner.tagline}</p>
          <p className="mt-4 leading-7 text-muted-foreground">{planner.description}</p>
          <div className="mt-6 rounded-2xl bg-primary/10 p-4 text-sm font-medium text-foreground"><Sparkles className="mr-2 inline size-4 text-primary" />{planner.promise}</div>
          {!isOwned ? (
            <div className="mt-5 space-y-3 sm:hidden">
              <div className="flex items-end justify-between gap-4 border-t border-border/60 pt-5">
                <div>
                  <p className="text-xs uppercase tracking-[.2em] text-muted-foreground">
                    Płacisz raz
                  </p>
                  <p className="mt-1 text-4xl font-semibold text-foreground">
                    {formatCurrency(planner.price)}
                  </p>
                </div>
                <span className="text-right text-xs leading-5 text-muted-foreground">
                  Dostęp bezterminowy
                  <br />
                  Aktualizacje w cenie
                </span>
              </div>
              <AddToCartButton product={cartProduct} fullWidth />
              <Button
                size="lg"
                variant="outline"
                className="w-full"
                render={<Link href={`/planery/${planner.slug}/demo`} />}
              >
                Sprawdź darmowe demo
                <ArrowRight className="size-4" />
              </Button>
            </div>
          ) : null}
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">{planner.features.map((feature) => <li key={feature} className="flex items-center gap-2 text-sm text-foreground"><Check className="size-4 text-primary" />{feature}</li>)}</ul>
          <div className="mt-7 hidden items-end justify-between border-t border-border/60 pt-6 sm:flex"><div><p className="text-xs uppercase tracking-[.2em] text-muted-foreground">Płacisz raz</p><p className="mt-1 text-4xl font-semibold text-foreground">{formatCurrency(planner.price)}</p></div><span className="text-right text-xs leading-5 text-muted-foreground">Dostęp bezterminowy<br />Aktualizacje w cenie</span></div>
          {isOwned ? (
            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-emerald-700/20 bg-emerald-50/70 p-4 text-sm leading-6 text-emerald-950">
                Masz już ten planer na swoim koncie — możesz otworzyć go od razu, bez ponownego zakupu.
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Button size="lg" render={<Link href={`/narzedzia/${planner.slug}`} />}><Sparkles className="size-4" />Otwórz mój planer</Button>
                <Button size="lg" variant="outline" render={<Link href="/biblioteka" />}>Przejdź do biblioteki</Button>
              </div>
            </div>
          ) : (
            <div className="mt-5 hidden gap-3 sm:grid sm:grid-cols-2"><AddToCartButton product={cartProduct} fullWidth /><Button size="lg" variant="outline" render={<Link href={`/planery/${planner.slug}/demo`} />}>Sprawdź darmowe demo<ArrowRight className="size-4" /></Button></div>
          )}
          <div className="mt-6 grid gap-3 text-xs text-muted-foreground sm:grid-cols-3"><span className="flex items-center gap-1.5"><Cloud className="size-3.5 text-primary" />Autosave</span><span className="flex items-center gap-1.5"><Smartphone className="size-3.5 text-primary" />Każde urządzenie</span><span className="flex items-center gap-1.5"><LockKeyhole className="size-3.5 text-primary" />Prywatny dostęp</span></div>
        </div>
      </section>
      <section className="mt-16 grid gap-5 lg:grid-cols-3">
        <article className="surface-panel p-6">
          <span className="eyebrow">Problem</span>
          <h2 className="mt-4 text-2xl text-foreground">
            Co pomaga uporządkować?
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {planner.description}
          </p>
        </article>
        <article className="surface-panel p-6">
          <span className="eyebrow">Dla kogo</span>
          <h2 className="mt-4 text-2xl text-foreground">
            Dla kogo jest ten planer?
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Dla osób z obszaru {planner.audience.toLocaleLowerCase("pl-PL")},
            które chcą osiągnąć rezultat: {planner.promise} Zobacz także{" "}
            <Link href={categoryPath} className="font-semibold text-primary">
              materiały powiązane z kategorią {planner.category}
            </Link>
            .
          </p>
        </article>
        <article className="surface-panel p-6">
          <span className="eyebrow">Korzystanie</span>
          <h2 className="mt-4 text-2xl text-foreground">Jak to działa?</h2>
          <ol className="mt-3 space-y-2 text-sm leading-7 text-muted-foreground">
            <li>1. Kupujesz planer i otwierasz go w swojej bibliotece.</li>
            <li>2. Uzupełniasz dane w przeglądarce na telefonie lub komputerze.</li>
            <li>3. Planer automatycznie zapisuje Twoje postępy.</li>
          </ol>
        </article>
      </section>
      <section className="mt-16 space-y-6">
        <span className="eyebrow">Co otrzymujesz?</span>
        <h2 className="text-3xl text-foreground sm:text-4xl">
          Funkcje dostępne w {planner.name}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {planner.features.map((feature) => (
            <div key={feature} className="surface-panel p-5 text-sm text-foreground">
              <Check className="mr-2 inline size-4 text-primary" aria-hidden />
              {feature}
            </div>
          ))}
        </div>
      </section>
      {relatedArticles.length > 0 ? (
        <section className="mt-16 space-y-6">
          <span className="eyebrow">Poradniki</span>
          <h2 className="text-3xl text-foreground sm:text-4xl">
            Przeczytaj przed wyborem planera
          </h2>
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
                <span className="mt-auto pt-2 text-sm font-semibold text-primary">
                  Przeczytaj poradnik: {post.title}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <section className="mt-16 space-y-6">
        <span className="eyebrow">FAQ</span>
        <h2 className="text-3xl text-foreground sm:text-4xl">
          Pytania o {planner.name}
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {plannerFaqs.map((faq) => (
            <article key={faq.question} className="surface-panel p-6">
              <h3 className="text-xl text-foreground">{faq.question}</h3>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                {faq.answer}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-20"><span className="eyebrow">Zobacz też</span><h2 className="mt-5 text-4xl text-foreground">Inne planery dla Ciebie</h2><div className="mt-8 grid gap-6 lg:grid-cols-2">{related.map((item) => <PlannerCard key={item.slug} planner={item} isOwned={ownedProductIds.has(item.id)} />)}</div></section>
    </main>
  );
}
