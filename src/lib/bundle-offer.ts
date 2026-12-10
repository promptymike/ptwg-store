import type { Bundle } from "@/types/store";

/** Public offer copy must describe the products actually granted at checkout. */
export function getBundleOffer(bundle: Pick<Bundle, "price" | "productIds" | "products">) {
  const products = [...new Map(bundle.products.map((product) => [product.id, product])).values()];
  const complete = products.length > 0 && bundle.productIds.length > 0
    && new Set(bundle.productIds).size === products.length
    && bundle.productIds.every((id) => products.some((product) => product.id === id))
    && products.every((product) => Number.isFinite(product.price) && product.price >= 0);
  const standaloneTotal = complete
    ? Math.round(products.reduce((total, product) => total + product.price, 0) * 100) / 100
    : null;

  return {
    description: products.length > 0
      ? `W zestawie: ${products.map((product) => product.name).join("; ")}.`
      : "Zawartość pakietu wymaga potwierdzenia.",
    standaloneTotal,
    saving: standaloneTotal === null ? 0 : Math.max(0, Math.round((standaloneTotal - bundle.price) * 100) / 100),
  };
}
