"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Layers3,
  Loader2,
  Lock,
  ShoppingBag,
  Zap,
} from "lucide-react";

import { useAnalytics } from "@/components/analytics/analytics-provider";
import { PurchaseCarePromise } from "@/components/checkout/purchase-care-promise";
import { Button, buttonVariants } from "@/components/ui/button";
import { getProductHref } from "@/data/interactive-planners";
import { readAffiliateRef } from "@/lib/affiliate";
import { readCheckoutAttribution } from "@/lib/attribution";
import { formatCurrency } from "@/lib/format";
import { getBundleOffer } from "@/lib/bundle-offer";
import {
  PURCHASES_ENABLED,
  PURCHASES_UNAVAILABLE_MESSAGE,
} from "@/lib/purchase-availability";
import type { Bundle } from "@/types/store";

type BundleCartViewProps = {
  bundle: Bundle;
};

function formatProductCount(count: number) {
  if (count === 1) return "1 produkt";
  if (count >= 2 && count <= 4) return `${count} produkty`;
  return `${count} produktów`;
}

export function BundleCartView({ bundle }: BundleCartViewProps) {
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { track } = useAnalytics();
  const { description, standaloneTotal, saving } = getBundleOffer(bundle);

  async function handleCheckout() {
    track("begin_checkout", {
      surface: "bundle_cart",
      bundleId: bundle.id,
      bundle_id: bundle.id,
      bundle_name: bundle.name,
      value: bundle.price,
      currency: "PLN",
    });
    setError(null);
    setIsLoading(true);

    try {
      const ref = readAffiliateRef()?.code;
      const url = ref
        ? `/api/checkout/bundle/${bundle.id}?ref=${encodeURIComponent(ref)}`
        : `/api/checkout/bundle/${bundle.id}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attribution: readCheckoutAttribution() ?? undefined,
          digitalDeliveryConsent: acceptedTerms,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        url?: string;
        message?: string;
        code?: string;
      } | null;

      if (!response.ok || !payload?.url) {
        if (payload?.code === "unauthenticated") {
          window.location.href = `/logowanie?next=${encodeURIComponent(
            `/koszyk/pakiet/${bundle.slug}`,
          )}`;
          return;
        }

        setError(
          payload?.message ??
            "Nie udało się rozpocząć płatności. Spróbuj ponownie.",
        );
        setIsLoading(false);
        return;
      }

      window.location.href = payload.url;
    } catch {
      setError("Wystąpił błąd sieci. Spróbuj ponownie.");
      setIsLoading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <section className="min-w-0 space-y-4" aria-label="Zawartość pakietu">
        <article className="surface-panel overflow-hidden p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-3 py-1.5 text-xs font-semibold text-primary">
                <Layers3 className="size-3.5" aria-hidden />
                Pakiet w koszyku
              </span>
              <div>
                <h2 className="break-words text-3xl text-foreground sm:text-4xl">
                  {bundle.name}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                  {description}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-left sm:text-right">
              {standaloneTotal !== null ? (
                <p className="text-sm text-muted-foreground">
                  Osobno {formatCurrency(standaloneTotal)}
                </p>
              ) : null}
              <p className="text-3xl font-semibold text-foreground">
                {formatCurrency(bundle.price)}
              </p>
              {saving > 0 ? (
                <p className="mt-1 text-xs font-semibold text-emerald-700">
                  Oszczędzasz {formatCurrency(saving)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Otrzymujesz {formatProductCount(bundle.products.length)}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {bundle.products.map((product) => (
                <Link
                  key={product.id}
                  href={getProductHref(product.slug)}
                  className="group flex min-w-0 items-start gap-3 rounded-[1.3rem] border border-border/70 bg-background/70 p-4 transition hover:border-primary/30 hover:bg-primary/5"
                >
                  <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <CheckCircle2 className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      {product.category}
                    </span>
                    <span className="mt-1 block break-words text-sm font-semibold text-foreground transition group-hover:text-primary">
                      {product.name}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <Link
            href="/#bundles"
            className={buttonVariants({
              variant: "ghost",
              className: "mt-6",
            })}
          >
            <ArrowLeft className="size-4" aria-hidden />
            Wróć do pakietów
          </Link>
        </article>
      </section>

      <aside className="surface-panel h-fit space-y-5 p-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.22em] text-primary/75">
            Podsumowanie zamówienia
          </p>
          <h2 className="text-3xl text-foreground">Wszystko gotowe</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Sprawdź cenę, zaakceptuj warunki i przejdź do bezpiecznej
            płatności.
          </p>
        </div>

        <div className="rounded-[1.4rem] border border-border/70 bg-background/70 p-5">
          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>Pakiet</span>
            <span>{formatCurrency(bundle.price)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>Dostawa cyfrowa</span>
            <span>0,00 zł</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>Dodatkowe opłaty w sklepie</span>
            <span>0 zł</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-3 text-base font-semibold text-foreground">
            <span>Łącznie</span>
            <span>{formatCurrency(bundle.price)}</span>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Cena końcowa w PLN. Płatność jest bezpiecznie obsługiwana przez
            Stripe.
          </p>
        </div>

        <label className="flex items-start gap-3 rounded-[1.3rem] border border-border/70 bg-background/70 p-4 text-xs leading-5 text-muted-foreground">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(event) => setAcceptedTerms(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            Akceptuję{" "}
            <Link
              href="/regulamin"
              target="_blank"
              className="font-semibold text-foreground underline underline-offset-2"
            >
              Regulamin
            </Link>{" "}
            i żądam rozpoczęcia dostarczania produktu cyfrowego przed upływem
            14 dni. W przypadku e-booka zgadzam się na natychmiastowe
            dostarczenie i przyjmuję do wiadomości utratę prawa odstąpienia po
            uzyskaniu dostępu. Samo rozpoczęcie usługi cyfrowej nie powoduje
            automatycznie utraty tego prawa.
          </span>
        </label>

        <PurchaseCarePromise />

        {PURCHASES_ENABLED ? (
          <Button
            className="w-full"
            size="lg"
            onClick={() => void handleCheckout()}
            disabled={isLoading || !acceptedTerms}
            aria-label={`Kup pakiet ${bundle.name}`}
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Przekierowanie do płatności…
              </>
            ) : (
              <>
                <ShoppingBag className="size-4" aria-hidden />
                Kupuję i płacę
              </>
            )}
          </Button>
        ) : (
          <div className="space-y-2">
            <Button className="w-full" size="lg" disabled>
              Zakupy chwilowo niedostępne
            </Button>
            <p className="text-xs leading-5 text-muted-foreground">
              {PURCHASES_UNAVAILABLE_MESSAGE}
            </p>
          </div>
        )}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <ul className="space-y-2 text-xs text-muted-foreground">
          <li className="flex items-start gap-2">
            <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            Bezpieczna płatność i przypisanie całego pakietu do Twojego konta.
          </li>
          <li className="flex items-start gap-2">
            <Zap className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            Wszystkie pozycje pojawią się w bibliotece po opłaceniu.
          </li>
        </ul>
      </aside>
    </div>
  );
}
