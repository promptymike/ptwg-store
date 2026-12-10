import { formatCurrency } from "@/lib/format";
import { createProductSocialImage } from "@/lib/social-images";
import { getStoreProductBySlug } from "@/lib/supabase/store";

export const runtime = "nodejs";

export const alt = "Templify — karta produktu";
export const size = { width: 1200, height: 630 } as const;
export const contentType = "image/png";

// Next.js 16 makes route segment params async; awaiting `params` is the
// only way to read `slug` correctly, otherwise the destructure resolves
// to undefined and every product gets the same "fallback" PNG.
type Props = {
  params: Promise<{ slug: string }>;
};

export default async function Image({ params }: Props) {
  const { slug } = await params;
  const product = await getStoreProductBySlug(slug).catch(() => null);

  if (!product) {
    return new Response("Nie znaleziono produktu.", { status: 404 });
  }

  return createProductSocialImage({
    slug: product.slug,
    name: product.name,
    category: product.category,
    shortDescription: product.shortDescription,
    format: product.format,
    priceLabel: formatCurrency(product.price),
  });
}
