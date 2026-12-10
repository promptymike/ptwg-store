import "server-only";

import { normalizeCouponCode } from "@/lib/coupons";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/** A redeemed partner coupon takes precedence over a remembered link. */
export async function resolveAffiliateCode(
  ref: string | null | undefined,
  redeemedCoupon?: string | null,
) {
  const candidates = [...new Set([redeemedCoupon, ref].map(normalizeCouponCode).filter(Boolean))];
  if (!candidates.length) return null;
  const supabase = createSupabaseAdminClient();
  if (!supabase) throw new Error("Brak konfiguracji afiliacji.");
  // Affiliates are deliberately private under RLS. Never query via the buyer's client.
  const { data, error } = await supabase.from("affiliates")
    .select("code").in("code", candidates).eq("is_active", true);
  if (error) throw new Error(`Nie udało się sprawdzić afiliacji: ${error.message}`);
  return candidates.find((code) => data?.some((row) => row.code === code)) ?? null;
}
