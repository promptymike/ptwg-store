import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Layers3 } from "lucide-react";

import { BundleCheckoutButton } from "@/components/cart/bundle-checkout-button";
import { getProductHref } from "@/data/interactive-planners";
import { formatCurrency } from "@/lib/format";
import { buildCanonicalMetadata } from "@/lib/seo";
import { getBundlesSnapshot } from "@/lib/supabase/store";

type BundlePageProps = {
  params: Promise<{ slug: string }>;
};

async function getBundle(slug: string) {
  const bundles = await getBundlesSnapshot();
  return bundles.find((bundle) => bundle.slug === slug) ?? null;
}

export async function generateStaticParams() {
  const bundles = await getBundlesSnapshot();
  return bundles.map((bundle) => ({ slug: bundle.slug }));
}

export async function generateMetadata({
  params,
}: BundlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const bundle = await getBundle(slug);

  if (!bundle) {
    return {
      title: "Pakiet nie istnieje",
      robots: { index: false, follow: true },
    };
  }

  return buildCanonicalMetadata({
    title: bundle.name,
    description: bundle.description,
    path: `/pakiety/${bundle.slug}`,
  });
}

export default async function BundlePage({ params }: BundlePageProps) {
  const { slug } = await params;
  const bundle = await getBundle(slug);
  if (!bundle) notFound();

  const saving = Math.max(bundle.compareAtPrice - bundle.price, 0);

  return (
    <main className="shell section-space space-y-8">
      <nav aria-label="Okruszki" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="transition hover:text-foreground">
              Strona główna
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href="/#bundles" className="transition hover:text-foreground">
              Pakiety
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            {bundle.name}
          </li>
        </ol>
      </nav>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <div className="surface-panel space-y-6 p-6 sm:p-8">
          <span className="eyebrow">
            <Layers3 className="size-4" aria-hidden />
            Pakiet produktów cyfrowych
          </span>
          <div className="space-y-4">
            <h1 className="max-w-3xl text-4xl text-foreground sm:text-6xl">
              {bundle.name}
            </h1>
            <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
              {bundle.description}
            </p>
          </div>

          <section aria-labelledby="bundle-products" className="space-y-4">
            <h2 id="bundle-products" className="text-3xl text-foreground">
              Co zawiera pakiet?
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {bundle.products.map((product) => (
                <Link
                  key={product.id}
                  href={getProductHref(product.slug)}
                  className="rounded-[1.4rem] border border-border/70 bg-background/70 p-4 transition hover:border-primary/30"
                >
                  <span className="text-xs uppercase tracking-[0.18em] text-primary/75">
                    {product.category}
                  </span>
                  <span className="mt-2 block font-semibold text-foreground">
                    {product.name}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {bundle.perks.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {bundle.perks.map((perk) => (
                <li
                  key={perk}
                  className="flex items-start gap-2 rounded-[1.3rem] border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground"
                >
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden
                  />
                  {perk}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <aside className="surface-panel h-fit space-y-5 p-6 lg:sticky lg:top-28">
          <p className="text-xs uppercase tracking-[0.22em] text-primary/75">
            Cena pakietu
          </p>
          <div>
            {bundle.compareAtPrice > bundle.price ? (
              <p className="text-sm text-muted-foreground line-through">
                {formatCurrency(bundle.compareAtPrice)}
              </p>
            ) : null}
            <p className="text-4xl font-semibold text-foreground">
              {formatCurrency(bundle.price)}
            </p>
            {saving > 0 ? (
              <p className="mt-2 text-sm font-semibold text-emerald-700">
                Oszczędzasz {formatCurrency(saving)}
              </p>
            ) : null}
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            Jednorazowy zakup. Wszystkie pozycje z pakietu pojawią się w
            bibliotece po opłaceniu zamówienia.
          </p>
          <BundleCheckoutButton
            bundleId={bundle.id}
            bundleSlug={bundle.slug}
            bundleName={bundle.name}
            price={bundle.price}
          />
        </aside>
      </section>
    </main>
  );
}
