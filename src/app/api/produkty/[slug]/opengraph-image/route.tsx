import { formatCurrency } from "@/lib/format";
import { createProductSocialImage } from "@/lib/social-images";
import { getStoreProductBySlug } from "@/lib/supabase/store";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const product = await getStoreProductBySlug(slug);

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
