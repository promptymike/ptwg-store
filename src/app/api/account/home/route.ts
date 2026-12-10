import { NextResponse } from "next/server";

import { getInteractivePlanner } from "@/data/interactive-planners";
import { getCurrentUser } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCustomerLibrarySnapshot, getOwnedProductIds, getStoreProducts } from "@/lib/supabase/store";

export const dynamic = "force-dynamic";


const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json(null, { headers });

  const supabase = await createSupabaseServerClient();
  const [profile, library, owned, products] = await Promise.all([
    supabase?.from("profiles").select("full_name, role, is_tester").eq("id", user.id).maybeSingle(),
    getCustomerLibrarySnapshot(user.id),
    getOwnedProductIds(user.id),
    getStoreProducts(),
  ]);
  const details = profile?.data;
  const product = products.find((entry) => entry.slug === "planer-finansow");
  const email = user.email ?? "";
  const displayName = details?.full_name || "Moje konto";

  return NextResponse.json({
    profile: {
      initials: (details?.full_name || email || "K").slice(0, 2).toUpperCase(),
      displayName,
      email,
      isAdmin: details?.role === "admin",
      isTester: Boolean(details?.is_tester),
    },
    ownsFinance: Boolean(
      (product && owned.has(product.id)) || library?.items.some((item) => item.slug === "planer-finansow"),
    ),
    library: (library?.items ?? []).slice(0, 4).map((item) => {
      const planner = Boolean(getInteractivePlanner(item.slug));
      return {
        id: item.id,
        name: item.name,
        href: planner ? "/narzedzia/" + item.slug : "/api/library/" + item.productId + "/read",
        opensInNewTab: !planner,
      };
    }),
  }, { headers });
}
