import { formatCurrency } from "@/lib/format";
import { getBundleOffer } from "@/lib/bundle-offer";
import { createBundleSocialImage } from "@/lib/social-images";
import { getBundlesSnapshot } from "@/lib/supabase/store";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const bundles = await getBundlesSnapshot();
  const bundle = bundles.find((candidate) => candidate.slug === slug);

  if (!bundle) {
    return new Response("Nie znaleziono pakietu.", { status: 404 });
  }

  const { description, saving } = getBundleOffer(bundle);

  return createBundleSocialImage({
    slug: bundle.slug,
    name: bundle.name,
    description,
    products: bundle.products.map((product) => ({
      name: product.name,
      category: product.category,
    })),
    priceLabel: formatCurrency(bundle.price),
    savingLabel: saving > 0 ? formatCurrency(saving) : null,
  });
}
