import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import "@/components/sections/landing.css";
import "@/components/planners/storefront.css";
import { notFound } from "next/navigation";
import { ArrowUpRight, Check, Plus } from "lucide-react";

import { CatalogProductCard } from "@/components/planners/catalog-product-card";
import { AnalyticsProductView } from "@/components/analytics/analytics-product-view";
import { AddToCartButton } from "@/components/products/add-to-cart-button";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { getInteractivePlanner, interactivePlanners } from "@/data/interactive-planners";
import { formatCurrency } from "@/lib/format";
import {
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
  const business = planner.audience === "Firma i zespół";
  const plannerFaqs = [
    {
      question: "Czy mogę sprawdzić planer przed zakupem?",
      answer: "Tak. Wybierz Sprawdź demo, aby otworzyć planer i wypróbować jego widoki bez zakładania konta.",
    },
    {
      question: `Dla kogo jest ${planner.name}?`,
      answer: planner.audienceDescription,
    },
    {
      question: "Czy potrzebuję aplikacji?",
      answer: "Planer działa w przeglądarce na telefonie lub komputerze. Nie wymaga instalacji osobnej aplikacji.",
    },
    {
      question: "Jak korzystać z planera po zakupie?",
      answer:
        "Po opłaceniu zamówienia otwórz bibliotekę na swoim koncie i wybierz planer. Wpisane dane zapisują się automatycznie.",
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
    <div className="landing-v2 planner-store">
      <div className="shell detail-shell">
        <AnalyticsProductView id={planner.id} slug={planner.slug} name={planner.name} category={planner.category} price={planner.price} />
        <JsonLd data={structuredData} />
        <JsonLd data={faqStructuredData} />
        <Breadcrumbs items={[
          {name:"Strona główna",href:"/"},
          {name:business ? "Dla biznesu" : "Planery",href:business ? "/dla-biznesu" : "/planery"},
          {name:planner.name,href:`/planery/${planner.slug}`},
        ]} />
        <section className="detail-hero" aria-labelledby="planner-title">
          <figure className="detail-media">
            <Link href={`/planery/${planner.slug}/demo`} aria-label={`Otwórz demo ${planner.name}`}>
              {planner.slug === "planer-finansow" ? (
                <picture>
                  <source media="(max-width: 767px)" srcSet="/previews/finance-sales/overview-mobile.webp" width={780} height={1056} />
                  <Image src="/previews/finance-sales/overview-desktop.webp" width={1440} height={922} unoptimized loading="eager" fetchPriority="high" alt="Przegląd Planera Finansów z prognozą wydatków do końca miesiąca i bilansem dla przykładowych danych" />
                </picture>
              ) : planner.thumbnail ? <Image src={planner.thumbnail} alt={`Ekran ${planner.name} z przykładowymi danymi`} width={2880} height={1800} sizes="(max-width: 767px) 100vw, 700px" priority /> : <span>{planner.name}</span>}
            </Link>
            <figcaption><span>Rzeczywisty widok · przykładowe dane</span><Link href={`/planery/${planner.slug}/demo`}>Zobacz w działaniu ↗</Link></figcaption>
          </figure>
          <div className="detail-summary">

            <h1 id="planner-title">{planner.name}</h1>
            <p className="detail-tagline">{planner.tagline}</p>
            {isOwned ? (
              <>
                <p className="detail-owned">Ten planer jest już w Twojej bibliotece.</p>
                <div className="detail-actions"><Button size="lg" render={<Link href={`/narzedzia/${planner.slug}`} />}>Otwórz mój planer<ArrowUpRight size={16} aria-hidden /></Button><Button variant="outline" render={<Link href="/biblioteka" />}>Przejdź do biblioteki</Button></div>
              </>
            ) : (
              <>
                <div className="detail-price"><strong>{formatCurrency(planner.price)}</strong><span>Zakup jednorazowy<br />Dostęp na Twoim koncie</span></div>
                <div className="detail-actions"><AddToCartButton product={cartProduct} /><Button size="lg" variant="outline" render={<Link href={`/planery/${planner.slug}/demo`} />}>Sprawdź demo<ArrowUpRight size={16} aria-hidden /></Button></div>
              </>
            )}
            <p className="detail-note">Działa w przeglądarce na telefonie i komputerze.<br />Po zakupie otworzysz go w swojej bibliotece.</p>

          </div>
        </section>
        <section className="detail-overview" aria-label="Opis i funkcje planera">
          <div><h2>Do czego służy?</h2><p>{planner.audienceDescription}</p></div>
          <ul>{planner.features.map(feature => <li key={feature}><Check size={16} aria-hidden />{feature}</li>)}</ul>
        </section>
        <section className="detail-section">
          <h2>Pytania przed zakupem</h2>
          <div className="detail-faq">{plannerFaqs.map(faq => <details key={faq.question}><summary>{faq.question}<Plus size={16} aria-hidden /></summary><p>{faq.answer}</p></details>)}</div>
        </section>
        <section className="detail-section">
          <h2>{business ? "Inne narzędzia dla biznesu" : "Zobacz też inne planery"}</h2>
          <div className="catalog-grid detail-related">{related.map(item => <CatalogProductCard key={item.slug} planner={item} isOwned={ownedProductIds.has(item.id)} />)}</div>
        </section>
        {relatedArticles.length > 0 ? <section className="detail-section"><h2>Poradniki</h2><div className="detail-articles">{relatedArticles.map(post => <Link key={post.id} href={`/blog/${post.slug}`}>{post.title} ↗</Link>)}</div></section> : null}
      </div>
    </div>
  );
}
