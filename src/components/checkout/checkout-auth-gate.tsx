"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CampaignLink } from "@/components/analytics/campaign-link";
import { useAnalytics } from "@/components/analytics/analytics-provider";
import { useCart } from "@/components/cart/cart-provider";
import { buttonVariants } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { AuthCard } from "@/components/auth/auth-card";
import { PURCHASES_ENABLED, PURCHASES_UNAVAILABLE_MESSAGE, PURCHASES_UNAVAILABLE_TITLE } from "@/lib/purchase-availability";

export function CheckoutAuthGate() {
  const { items, subtotal, isReady } = useCart();
  const { track, analyticsEnabled } = useAnalytics();
  const tracked = useRef(false);

  useEffect(() => {
    if (!PURCHASES_ENABLED || !isReady || !items.length || !analyticsEnabled || tracked.current) return;
    tracked.current = true;
    track("checkout_auth_viewed", { item_count: items.length, subtotal, currency: "PLN" });
  }, [isReady, items.length, subtotal, analyticsEnabled, track]);

  if (!PURCHASES_ENABLED) return (
    <section className="surface-panel space-y-5 p-6 sm:p-8">
      <h1 className="text-3xl">{PURCHASES_UNAVAILABLE_TITLE}</h1>
      <p>{PURCHASES_UNAVAILABLE_MESSAGE}</p>
      <Link className={buttonVariants({ variant: "outline" })} href="/planery">Zobacz planery</Link>
    </section>
  );

  if (!isReady) return <div className="surface-panel h-80 animate-pulse bg-primary/5" role="status" aria-label="Wczytywanie zamówienia" />;
  if (!items.length) return (
    <section className="surface-panel space-y-5 p-6 sm:p-8">
      <h1 className="text-3xl">Twój koszyk jest pusty</h1>
      <p className="text-muted-foreground">Wybierz produkt, żeby przejść do zakupu.</p>
      <Link className={buttonVariants({ size: "lg" })} href="/planery">Zobacz planery</Link>
    </section>
  );

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="surface-panel min-w-0 space-y-6 p-6 sm:p-8">
        <h1 className="text-3xl sm:text-4xl">Twoje zamówienie</h1>
        <ul className="divide-y divide-border">
          {items.map((item) => <li key={item.productId} className="flex items-start justify-between gap-4 py-4">
            <div className="min-w-0"><p className="font-medium">{item.product?.name ?? "Produkt w koszyku"}</p><p className="mt-1 text-sm text-muted-foreground">Ilość: {item.quantity}</p></div>
            <span className="shrink-0 tabular-nums">{item.product ? formatCurrency(item.product.price * item.quantity) : "Cena w kolejnym kroku"}</span>
          </li>)}
        </ul>
        <div className="flex justify-between gap-4 border-t border-border pt-4 font-semibold"><span>Suma produktów</span><span className="tabular-nums">{formatCurrency(subtotal)}</span></div>
        <Link href="/koszyk" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Edytuj koszyk</Link>
      </section>
      <div className="min-w-0 space-y-3">
        <CampaignLink href="/logowanie?next=/checkout" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4" onClick={() => track("checkout_auth_selected", { method: "login" })}>Mam już konto — zaloguj się</CampaignLink>
        <AuthCard mode="register" nextPath="/checkout" />
      </div>
    </div>
  );
}
