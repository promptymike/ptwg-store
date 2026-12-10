"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";

import { useAnalytics } from "@/components/analytics/analytics-provider";
import { Button } from "@/components/ui/button";

export function FinanceHeroActions({ productId, isOwned }: { productId: string | null; isOwned: boolean }) {
  const { analyticsEnabled, track } = useAnalytics();
  const reported = useRef(false);
  const surface = isOwned ? "home_finance_open" : "home_finance_demo";

  useEffect(() => {
    if (!analyticsEnabled || reported.current) return;
    track("cta_impression", { surface, product_id: productId, product_slug: "planer-finansow" });
    reported.current = true;
  }, [analyticsEnabled, productId, surface, track]);

  function trackClick(clickedSurface: string) {
    track("cta_click", { surface: clickedSurface, product_id: productId, product_slug: "planer-finansow" });
  }

  return (
    <div className="landing-hero-actions">
      <Button size="lg" className="landing-primary-button shadow-none" render={<Link href={isOwned ? "/narzedzia/planer-finansow" : "/planery/planer-finansow/demo"} onClick={() => trackClick(surface)} />}>
        {isOwned ? "Otwórz mój planer" : "Sprawdź demo"}<ArrowRight className="size-4" />
      </Button>
      <Link href={productId ? "/planery/planer-finansow" : "/planery"} onClick={() => trackClick("home_finance_details")} className="landing-details-link">
        {productId ? "Poznaj planer" : "Zobacz wszystkie planery"}
      </Link>
    </div>
  );
}
