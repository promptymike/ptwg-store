import { ProductCard } from "@/components/products/product-card";
import { SectionHeading } from "@/components/shared/section-heading";
import type { Product } from "@/types/store";

type TopSellingSectionProps = {
  products: Product[];
  ownedProductIds?: Set<string>;
};

export function TopSellingSection({
  products,
  ownedProductIds,
}: TopSellingSectionProps) {
  if (products.length === 0) return null;

  return (
    <section className="shell section-space">
      <div className="space-y-8">
        <SectionHeading
          badge="Na podstawie zakupów"
          title="Najczęściej wybierane"
          description="Ranking aktualizuje się wyłącznie na podstawie opłaconych i zrealizowanych zamówień."
        />
        <div className="grid gap-5 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isOwned={ownedProductIds?.has(product.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
