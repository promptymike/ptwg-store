"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { CheckCircle2, Mail, Sparkles } from "lucide-react";

import { useAnalytics } from "@/components/analytics/analytics-provider";
import { useCart } from "@/components/cart/cart-provider";
import { Button } from "@/components/ui/button";
import {
  CONSENT_UPDATED_EVENT,
  hasMarketingConsent,
} from "@/lib/consent";
import {
  sendGoogleAdsPurchase,
  type GoogleTagCommand,
} from "@/lib/google-ads";
import { clearStoredPromoCode } from "@/lib/promo-code-storage";

type MarketingWindow = Window & {
  fbq?: (...args: unknown[]) => void;
  gtag?: GoogleTagCommand;
};

function subscribeToMarketingConsent(onChange: () => void) {
  window.addEventListener(CONSENT_UPDATED_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(CONSENT_UPDATED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getServerMarketingConsent() {
  return false;
}

type CheckoutSuccessClientProps = {
  awaitingActivation?: boolean;
  orderId: string;
  orderNumber: string;
  amount: string;
  orderTotal: number;
  email: string;
  itemCount: number;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
  }>;
};

export function CheckoutSuccessClient({
  awaitingActivation = false,
  orderId,
  orderNumber,
  amount,
  orderTotal,
  email,
  itemCount,
  items,
}: CheckoutSuccessClientProps) {
  const { clearCart } = useCart();
  const { analyticsEnabled, track } = useAnalytics();
  const marketingEnabled = useSyncExternalStore(
    subscribeToMarketingConsent,
    hasMarketingConsent,
    getServerMarketingConsent,
  );
  const clearedRef = useRef(false);
  const trackedPurchaseRef = useRef(false);
  const trackedMetaPurchaseRef = useRef(false);
  const trackedGoogleAdsPurchaseRef = useRef(false);

  useEffect(() => {
    if (clearedRef.current) {
      return;
    }

    clearCart();
    // The promo code was consumed by this purchase — don't silently re-apply
    // it to the next order.
    clearStoredPromoCode();
    clearedRef.current = true;
  }, [clearCart]);

  useEffect(() => {
    if (!analyticsEnabled || trackedPurchaseRef.current) {
      return;
    }

    // Server-side fulfillment is idempotent on stripe_checkout_session_id,
    // but trackedPurchaseRef resets when the success page is hard-refreshed,
    // which would refire the purchase event into analytics_events and the
    // dataLayer (GA4/Meta Pixel). Persist a per-order marker so a refresh
    // is a no-op for analytics too.
    const storageKey = `templify:purchase-fired:${orderId}`;
    if (typeof window !== "undefined") {
      try {
        if (window.sessionStorage.getItem(storageKey)) {
          trackedPurchaseRef.current = true;
          return;
        }
      } catch {
        // sessionStorage may be blocked (private mode / ITP). Fall through
        // and accept a possible duplicate over a hard skip of the event.
      }
    }

    track("purchase", {
      orderId,
      order_id: orderId,
      transaction_id: orderId,
      amount,
      order_total: orderTotal,
      currency: "PLN",
      itemCount,
      items: items.map((item) => ({
        productId: item.productId,
        product_id: item.productId,
        productName: item.productName,
        product_name: item.productName,
        quantity: item.quantity,
        price: item.unitPrice,
      })),
    });

    // Mark only after consent allowed the event to be queued. A visitor who
    // grants analytics consent on this page must still be able to record it.
    try {
      window.sessionStorage.setItem(storageKey, new Date().toISOString());
    } catch {
      // The in-memory ref still prevents duplicates for this page mount.
    }

    trackedPurchaseRef.current = true;
  }, [analyticsEnabled, amount, itemCount, items, orderId, orderTotal, track]);

  useEffect(() => {
    if (!marketingEnabled || trackedMetaPurchaseRef.current) {
      return;
    }

    const fbq = (window as MarketingWindow).fbq;
    if (!fbq) {
      return;
    }

    const storageKey = `templify:meta-purchase-fired:${orderId}`;

    try {
      if (window.sessionStorage.getItem(storageKey)) {
        trackedMetaPurchaseRef.current = true;
        return;
      }
    } catch {
      // Continue without storage-based deduplication when storage is blocked.
    }

    const contents = items.map((item) => ({
      id: item.productId,
      quantity: item.quantity,
      item_price: item.unitPrice,
    }));

    fbq(
      "track",
      "Purchase",
      {
        value: orderTotal,
        currency: "PLN",
        content_ids: items.map((item) => item.productId),
        content_type: "product",
        contents,
        num_items: contents.reduce(
          (total, item) => total + item.quantity,
          0,
        ),
      },
      {
        eventID: `purchase_${orderId}`,
      },
    );
    // Meta's consent queue flushes when consent is granted. Reassert the
    // already-approved state after queuing Purchase so a fast success-page
    // mount cannot leave the conversion waiting behind PageView.
    fbq("consent", "grant");

    try {
      window.sessionStorage.setItem(storageKey, new Date().toISOString());
    } catch {
      // The stable eventID still supports deduplication when storage is blocked.
    }

    trackedMetaPurchaseRef.current = true;
  }, [items, marketingEnabled, orderId, orderTotal]);

  useEffect(() => {
    if (trackedGoogleAdsPurchaseRef.current) {
      return;
    }

    // Google Ads has built-in Consent Mode checks. Always queue the purchase:
    // with consent it is a regular conversion, while denied consent produces
    // a cookieless conversion ping used for privacy-safe modelling. Adding an
    // extra application-level consent gate here would turn Advanced Consent
    // Mode into Basic Consent Mode and hide real orders from campaign learning.
    const timer = window.setTimeout(() => {
      const gtag = (window as MarketingWindow).gtag;
      if (!gtag) {
        return;
      }

      const storageKey = `templify:google-ads-purchase-fired:${orderId}`;

      try {
        if (window.sessionStorage.getItem(storageKey)) {
          trackedGoogleAdsPurchaseRef.current = true;
          return;
        }
      } catch {
        // Google also deduplicates the stable transaction_id when storage is
        // unavailable, so the conversion can still be sent safely.
      }

      sendGoogleAdsPurchase(gtag, {
        orderId,
        value: orderTotal,
      });

      try {
        window.sessionStorage.setItem(storageKey, new Date().toISOString());
      } catch {
        // The transaction_id remains the cross-refresh deduplication key.
      }

      trackedGoogleAdsPurchaseRef.current = true;
    }, 0);

    return () => window.clearTimeout(timer);
  }, [orderId, orderTotal]);

  return (
    <section className="surface-panel space-y-6 p-6 sm:p-8">
      <div className="space-y-3">
        <span className="eyebrow">Zamówienie zakończone</span>
        <div>
          <h1 className="text-4xl text-foreground sm:text-5xl">Dziękujemy za zakup</h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
            {awaitingActivation ? "Zakup jest zapisany. Otwórz e-mail z linkiem aktywacyjnym, żeby przejść do swojej biblioteki." : "Kupione produkty czekają w Twojej bibliotece. Potwierdzenie wysyłamy również e-mailem."}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <article className="rounded-[1.4rem] border border-border/70 bg-background/70 p-5">
          <p className="text-xs uppercase tracking-[0.22em] text-primary/75">Numer zamówienia</p>
          <p className="mt-3 text-lg text-foreground">{orderNumber}</p>
        </article>
        <article className="rounded-[1.4rem] border border-border/70 bg-background/70 p-5">
          <p className="text-xs uppercase tracking-[0.22em] text-primary/75">Kwota</p>
          <p className="mt-3 text-lg text-foreground">{amount}</p>
        </article>
        <article className="rounded-[1.4rem] border border-border/70 bg-background/70 p-5">
          <p className="text-xs uppercase tracking-[0.22em] text-primary/75">Produkty</p>
          <p className="mt-3 text-lg text-foreground">{itemCount}</p>
        </article>
      </div>

      <div className="rounded-[1.4rem] border border-primary/20 bg-primary/10 p-5 text-sm text-muted-foreground">
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 size-5 text-primary" />
          <p>
            Potwierdzenie zakupu wysyłamy na adres{" "}
            <span className="font-medium text-foreground">{email}</span>. Jeśli e-mail nie dotrze
            w ciągu kilku minut, sprawdź folder „Oferty” lub napisz do nas na{" "}
            <span className="text-foreground">kontakt@templify.pl</span>.
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-[1.4rem] border border-border/70 bg-background/70 p-5">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Sparkles className="size-4 text-primary" />
          Co dalej?
        </p>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 text-primary" />
            {awaitingActivation ? "Potwierdź adres e-mail i otwórz bibliotekę." : "Otwórz bibliotekę i wybierz kupiony produkt."}
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 text-primary" />
            Planer otworzysz na swoim koncie; dostępne e-booki możesz pobrać jako pliki.
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 text-primary" />
            Do swoich zakupów wrócisz przez bibliotekę.
          </li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button size="lg" render={<Link href={awaitingActivation ? "/logowanie?next=/biblioteka" : "/biblioteka"} />}>
          {awaitingActivation ? "Zaloguj się do biblioteki" : "Otwórz moją bibliotekę"}
        </Button>
        <Button size="lg" variant="outline" render={<Link href={`/konto/zamowienia/${orderId}`} />}>
          Zobacz szczegóły zamówienia
        </Button>
      </div>
    </section>
  );
}
