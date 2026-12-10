import Link from "next/link";

import { ProductCard } from "@/components/products/product-card";
import type { Product } from "@/types/store";

export function FeaturedProductsSection({ products, ownedProductIds }: { products: Product[]; ownedProductIds?: Set<string> }) {
  if (products.length === 0) return null;

  return (
    <section id="featured" className="shell section-space">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold sm:text-4xl">Pozostałe planery</h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">Do planowania dnia, spraw rodzinnych i posiłków.</p>
        </div>
        <div className="flex gap-5 text-sm font-semibold">
          <Link href="/planery" className="underline underline-offset-4">Wszystkie planery</Link>
        </div>
      </div>
      <div className="landing-planner-list">
        {products.map((product) => <ProductCard key={product.id} product={product} priority="featured" appearance="landing" isOwned={ownedProductIds?.has(product.id)} />)}
      </div>
    </section>
  );
}
