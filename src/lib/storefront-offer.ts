import { getInteractivePlanner } from "@/data/interactive-planners";

// Sales policy only. Never apply this filter to orders, fulfillment or libraries.
export function isStorefrontProduct(slug: string) {
  return Boolean(getInteractivePlanner(slug));
}

export const STOREFRONT_BUNDLES_ENABLED = false;
