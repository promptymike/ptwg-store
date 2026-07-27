import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BundleCartView } from "@/components/cart/bundle-cart-view";
import { SectionHeading } from "@/components/shared/section-heading";
import { getBundlesSnapshot } from "@/lib/supabase/store";

export const metadata: Metadata = {
  title: "Pakiet w koszyku",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function BundleCartPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const bundles = await getBundlesSnapshot();
  const bundle = bundles.find((candidate) => candidate.slug === slug);

  if (!bundle) {
    notFound();
  }

  return (
    <div className="shell section-space space-y-8">
      <SectionHeading
        as="h1"
        badge="Twój koszyk"
        title="Pakiet wybrany — spokojnie sprawdź szczegóły"
        description="Sprawdź zawartość zestawu, cenę i warunki zakupu przed bezpieczną płatnością."
      />
      <BundleCartView bundle={bundle} />
    </div>
  );
}
