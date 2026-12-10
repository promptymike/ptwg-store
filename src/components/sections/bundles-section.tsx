import Link from "next/link";

import { BundleCheckoutButton } from "@/components/cart/bundle-checkout-button";
import { getProductHref } from "@/data/interactive-planners";
import { formatCurrency } from "@/lib/format";
import { getBundleOffer } from "@/lib/bundle-offer";
import type { Bundle } from "@/types/store";

type BundlesSectionProps = {
  bundles: Bundle[];
  recommendedBundle?: Bundle | null;
  ownedProductIds?: Set<string>;
};

export function BundlesSection({ bundles, recommendedBundle, ownedProductIds }: BundlesSectionProps) {
  if (bundles.length === 0) return null;

  const orderedBundles = recommendedBundle
    ? [recommendedBundle, ...bundles.filter((bundle) => bundle.id !== recommendedBundle.id)]
    : bundles;

  return (
    <section id="bundles" className="shell section-space scroll-mt-24">
      <div className="mb-7">
        <h2 className="text-3xl font-semibold sm:text-4xl">W jednym zestawie.</h2>
        <p className="mt-3 text-base leading-7 text-muted-foreground">Sprawdź zawartość pakietów i wybierz materiały, z których chcesz korzystać.</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        {orderedBundles.map((bundle) => {
          const ownedCount = bundle.products.filter((product) => ownedProductIds?.has(product.id)).length;
          const allOwned = bundle.products.length > 0 && ownedCount === bundle.products.length;
          const { standaloneTotal, saving } = getBundleOffer(bundle);

          return (
            <article key={bundle.id} className="flex flex-col rounded-xl border border-border bg-card p-6 sm:p-7">
              <h3 className="text-2xl font-semibold">{bundle.name}</h3>
              <div className="mt-4 flex flex-wrap items-baseline gap-3">
                <p className="text-3xl font-semibold">{formatCurrency(bundle.price)}</p>
                {standaloneTotal !== null ? <p className="text-xs text-muted-foreground">Osobno {formatCurrency(standaloneTotal)}{saving > 0 ? ` · oszczędzasz ${formatCurrency(saving)}` : ""}</p> : null}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Zakup jednorazowy · dostęp bezterminowy</p>
              <div className="mb-7 mt-6 border-t border-border pt-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[.12em] text-muted-foreground">W zestawie</p>
                <ul className="space-y-3">
                  {bundle.products.map((product) => (
                    <li key={product.id}>
                      <Link href={getProductHref(product.slug)} className="text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">{product.name}</Link>
                      {ownedProductIds?.has(product.id) ? <p className="mt-1 text-xs text-muted-foreground">Masz w bibliotece</p> : null}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-auto space-y-3">
                {ownedCount > 0 && !allOwned ? <p className="text-xs text-muted-foreground">Masz już {ownedCount} z {bundle.products.length} pozycji.</p> : null}
                <BundleCheckoutButton bundleId={bundle.id} bundleSlug={bundle.slug} bundleName={bundle.name} price={bundle.price} allOwned={allOwned} />
                <Link href={`/pakiety/${bundle.slug}`} aria-label={`Zobacz szczegóły pakietu ${bundle.name}`} className="block py-1 text-center text-sm font-medium underline decoration-border underline-offset-4">Szczegóły zestawu</Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
