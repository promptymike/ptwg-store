"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { LibraryBig, ShoppingBag } from "lucide-react";

import { useAnalytics } from "@/components/analytics/analytics-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  BUNDLE_CTA_EXPERIMENT,
  pickVariant,
} from "@/lib/experiments";
import {
  PURCHASES_ENABLED,
  PURCHASES_UNAVAILABLE_MESSAGE,
} from "@/lib/purchase-availability";

type BundleCheckoutButtonProps = {
  bundleId: string;
  bundleSlug: string;
  bundleName: string;
  price: number;
  /** When the buyer already owns every product in the pack the CTA flips
   *  to a "you already have this" link instead of opening payment. */
  allOwned?: boolean;
};

export function BundleCheckoutButton({
  bundleId,
  bundleSlug,
  bundleName,
  price,
  allOwned,
}: BundleCheckoutButtonProps) {
  const variant = pickVariant(BUNDLE_CTA_EXPERIMENT);
  const { track } = useAnalytics();
  const reportedRef = useRef(false);

  useEffect(() => {
    if (reportedRef.current || allOwned) return;
    reportedRef.current = true;
    track("cta_impression", {
      experiment: BUNDLE_CTA_EXPERIMENT.key,
      variant,
      surface: "bundle_cta_impression",
      bundleId,
    });
  }, [track, variant, bundleId, allOwned]);

  if (allOwned) {
    return (
      <Link
        href="/biblioteka"
        className={buttonVariants({
          variant: "outline",
          className:
            "w-full border-stone-950/10 bg-stone-100 text-stone-950 hover:bg-stone-200",
        })}
      >
        <LibraryBig className="size-4" />
        Masz już wszystkie pozycje
      </Link>
    );
  }

  if (!PURCHASES_ENABLED) {
    return (
      <div className="space-y-2">
        <Button
          className="w-full border-stone-950/10 bg-stone-200 text-stone-500"
          size="lg"
          disabled
          title={PURCHASES_UNAVAILABLE_MESSAGE}
        >
          <ShoppingBag className="size-4" />
          Zakupy chwilowo niedostępne
        </Button>
        <p className="text-xs leading-5 text-stone-500">
          {PURCHASES_UNAVAILABLE_MESSAGE}
        </p>
      </div>
    );
  }

  function handleClick() {
    track("add_to_cart", {
      experiment: BUNDLE_CTA_EXPERIMENT.key,
      variant,
      surface: "bundle_cta_click",
      bundleId,
      bundle_id: bundleId,
      bundle_name: bundleName,
      value: price,
      currency: "PLN",
    });
  }

  return (
    <Link
      href={`/koszyk/pakiet/${encodeURIComponent(bundleSlug)}`}
      onClick={handleClick}
      aria-label={`Dodaj pakiet ${bundleName} do koszyka`}
      className={buttonVariants({
        size: "lg",
        className:
          "w-full border-stone-950 bg-stone-950 text-[#fff] shadow-[0_18px_45px_-28px_rgba(20,16,10,.8)] hover:bg-stone-800",
      })}
    >
      <ShoppingBag className="size-4" />
      Dodaj pakiet do koszyka
    </Link>
  );
}
