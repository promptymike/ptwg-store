import type { Metadata } from "next";
import { SearchX } from "lucide-react";

import { CategoryFilterBar } from "@/components/products/category-filter-bar";
import { FormatFilterBar } from "@/components/products/format-filter-bar";
import { ProductCard } from "@/components/products/product-card";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeading } from "@/components/shared/section-heading";
import { CATEGORY_OPTIONS } from "@/types/store";
import {
  getCategoryFilterOptions,
  getOwnedProductIds,
  getStoreProducts,
} from "@/lib/supabase/store";
import { getCurrentUser } from "@/lib/session";
import { buildCanonicalMetadata } from "@/lib/seo";
import { getInteractivePlanner } from "@/data/interactive-planners";
import { getCategoryRouteByName } from "@/lib/category-routes";

type ProductsPageProps = {
  searchParams: Promise<{
    kategoria?: string;
    typ?: string;
    [key: string]: string | string[] | undefined;
  }>;
};

const PRODUCTS_TITLE = "E-booki i praktyczne poradniki online";
const PRODUCTS_DESCRIPTION =
  "E-booki o finansach, produktywności, pracy, zdrowiu i codziennym życiu. Natychmiastowy dostęp online i możliwość pobrania materiałów.";

export async function generateMetadata({
  searchParams,
}: ProductsPageProps): Promise<Metadata> {
  const resolved = await searchParams;
  const keys = Object.keys(resolved).filter(
    (key) => resolved[key] !== undefined && resolved[key] !== "",
  );
  const category =
    typeof resolved.kategoria === "string"
      ? getCategoryRouteByName(resolved.kategoria)
      : null;
  const isSingleKnownCategory =
    Boolean(category) && keys.length === 1 && keys[0] === "kategoria";

  return buildCanonicalMetadata({
    title: PRODUCTS_TITLE,
    description: PRODUCTS_DESCRIPTION,
    path: isSingleKnownCategory
      ? `/kategorie/${category!.slug}`
      : "/produkty",
    index: keys.length === 0,
    follow: true,
  });
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const resolvedSearchParams = await searchParams;
  const requestedCategory =
    typeof resolvedSearchParams.kategoria === "string"
      ? resolvedSearchParams.kategoria
      : undefined;
  const category = CATEGORY_OPTIONS.includes(
    requestedCategory as (typeof CATEGORY_OPTIONS)[number],
  )
    ? requestedCategory
    : undefined;
  const [allProducts, allCategories, user] = await Promise.all([
    getStoreProducts(),
    getCategoryFilterOptions(),
    getCurrentUser(),
  ]);
  const ownedProductIds = await getOwnedProductIds(user?.id ?? null);

  // /produkty is the ebook shelf. Interactive planners have their own,
  // purpose-built storefront under /planery and should not leak into this
  // listing just because they also exist in the shared products table.
  const ebookProducts = allProducts.filter(
    (product) => !getInteractivePlanner(product.slug),
  );

  const formatOptions = Array.from(
    new Set(ebookProducts.map((p) => p.format).filter(Boolean) as string[]),
  ).sort();
  const requestedFormat =
    typeof resolvedSearchParams.typ === "string"
      ? resolvedSearchParams.typ
      : undefined;
  const format = formatOptions.includes(requestedFormat ?? "")
    ? requestedFormat
    : undefined;

  const products = ebookProducts.filter(
    (p) =>
      (!category || p.category === category) &&
      (!format || p.format === format),
  );
  const populatedCategories = new Set(ebookProducts.map((p) => p.category));
  const categories = allCategories.filter((c) => populatedCategories.has(c));

  return (
    <div className="shell section-space space-y-8">
      <SectionHeading
        badge="Katalog"
        title="Praktyczne e-booki i poradniki online"
        description={PRODUCTS_DESCRIPTION}
        as="h1"
      />

      <div className="surface-panel space-y-5 p-6">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.2em] text-primary/75">
            Kategorie
          </p>
          <CategoryFilterBar
            activeCategory={category}
            categories={categories}
            preserveFormat={format}
          />
        </div>

        {formatOptions.length > 1 ? (
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.2em] text-primary/75">
              Typ
            </p>
            <FormatFilterBar
              activeFormat={format}
              formats={formatOptions}
              preserveCategory={category}
            />
          </div>
        ) : null}

        <p className="text-sm text-muted-foreground">
          Wyniki: <span className="text-foreground">{products.length}</span>
          {category || format ? (
            <>
              {" "}— filtry:{" "}
              {[category, format].filter(Boolean).map((label, idx, arr) => (
                <span key={label}>
                  <span className="text-foreground">{label}</span>
                  {idx < arr.length - 1 ? ", " : ""}
                </span>
              ))}
            </>
          ) : null}
        </p>

        {products.length === 0 ? (
          <EmptyState
            icon={SearchX}
            badge="Brak wyników"
            title="Nie znaleziono produktów w tej kategorii"
            description="Spróbuj wrócić do wszystkich produktów albo wybierz inny obszar życia z filtra powyżej."
            action={{ href: "/produkty", label: "Pokaż wszystkie produkty" }}
            secondaryAction={{ href: "/test", label: "Zrób test dopasowania" }}
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isOwned={ownedProductIds.has(product.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
