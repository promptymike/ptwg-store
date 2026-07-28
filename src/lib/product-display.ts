import type { ProductBadge } from "@/types/store";

const productBadgeLabels: Record<ProductBadge, string> = {
  new: "Nowość",
  featured: "Polecane",
  pack: "Pakiet",
};

export function getProductBadgeLabel(badge: ProductBadge | null | undefined) {
  return badge ? productBadgeLabels[badge] : null;
}

export function shouldShowProductPageCount(
  pages: number,
  format: string,
) {
  return pages > 0 && !/\bplaner\b/i.test(format);
}
