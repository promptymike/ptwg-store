"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  FlaskConical,
  Gift,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

import { useAnalytics } from "@/components/analytics/analytics-provider";
import { useCart } from "@/components/cart/cart-provider";
import { PurchaseCarePromise } from "@/components/checkout/purchase-care-promise";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readAffiliateRef } from "@/lib/affiliate";
import { readCheckoutAttribution } from "@/lib/attribution";
import { getClientStripeStatus } from "@/lib/env";
import {
  PURCHASES_ENABLED,
  PURCHASES_UNAVAILABLE_MESSAGE,
  PURCHASES_UNAVAILABLE_TITLE,
} from "@/lib/purchase-availability";
import { formatCurrency } from "@/lib/format";
import { checkoutAmounts } from "@/lib/checkout-amounts";
import type { PromoRule } from "@/lib/promo";
import {
  clearStoredPromoCode,
  getStoredPromoCode,
  setStoredPromoCode,
} from "@/lib/promo-code-storage";

type CheckoutResponse = {
  url?: string;
  message?: string;
  code?: string;
  missing?: string[];
};

type CheckoutHealth = {
  ready: boolean;
  testMode: boolean;
  liveMode: boolean;
  siteUrl: string | null;
  missing?: string[];
  webhookConfigured: boolean;
  diagnosticsVisible?: boolean;
};

type OrderBumpSnapshot = {
  product: {
    id: string;
    slug: string;
    name: string;
    category: string;
    shortDescription: string;
    price: number;
    coverGradient: string;
  };
  discountPercent: number;
  originalPrice: number;
  discountedPrice: number;
};

type CheckoutClientProps = {
  initialEmail: string;
  orderBump?: OrderBumpSnapshot | null;
};

type CouponValidationResponse = {
  ok?: boolean;
  code?: string;
  label?: string;
  percentOff?: number;
  discountAmount?: number;
  message?: string;
};

export function CheckoutClient({ initialEmail, orderBump }: CheckoutClientProps) {
  const { items, subtotal, isReady } = useCart();
  const { track, analyticsEnabled } = useAnalytics();
  const [email, setEmail] = useState(initialEmail);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoRule, setPromoRule] = useState<PromoRule | null>(null);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [orderBumpAccepted, setOrderBumpAccepted] = useState(false);
  const [giftInput, setGiftInput] = useState("");
  const [giftCode, setGiftCode] = useState<{
    code: string;
    amountMinor: number;
  } | null>(null);
  const [giftMessage, setGiftMessage] = useState<string | null>(null);
  const [giftBusy, setGiftBusy] = useState(false);
  const [health, setHealth] = useState<CheckoutHealth | null>(null);
  const [digitalDeliveryConsent, setDigitalDeliveryConsent] = useState(false);
  const trackedCheckoutRef = useRef(false);
  const trackedReadyRef = useRef(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const clientStripeStatus = useMemo(() => getClientStripeStatus(), []);

  const orderBumpAlreadyInCart = Boolean(
    orderBump && items.some((item) => item.productId === orderBump.product.id),
  );
  const orderBumpAvailable = Boolean(orderBump && !orderBumpAlreadyInCart);
  const appliedOrderBump =
    orderBumpAvailable && orderBumpAccepted && orderBump ? orderBump : null;
  const orderBumpPrice = appliedOrderBump?.discountedPrice ?? 0;
  const orderBumpSavings = appliedOrderBump
    ? Math.max(appliedOrderBump.originalPrice - appliedOrderBump.discountedPrice, 0)
    : 0;
  const checkoutSubtotal = subtotal + orderBumpPrice;
  const { discount: discountAmount, giftApplied, total: totalAfterGift } = checkoutAmounts(
    [...items.flatMap((item) => item.product ? [{ price: item.product.price, quantity: item.quantity }] : []),
      ...(appliedOrderBump ? [{ price: orderBumpPrice, quantity: 1 }] : [])],
    promoRule?.percentOff ?? 0, giftCode?.amountMinor ?? 0,
  );
  const giftAmountPln = (giftCode?.amountMinor ?? 0) / 100;

  useEffect(() => {
    if (!analyticsEnabled || !isReady || !items.length || trackedReadyRef.current) return;
    trackedReadyRef.current = true;
    track("checkout_ready", { item_count: items.length, currency: "PLN" });
  }, [analyticsEnabled, isReady, items.length, track]);

  useEffect(() => { if (errorMessage) errorRef.current?.focus(); }, [errorMessage]);

  async function handleApplyPromo(codeArg?: string) {
    const code = (codeArg ?? promoInput).trim();
    setPromoMessage(null);
    if (!code) {
      setPromoRule(null);
      return;
    }

    setPromoBusy(true);
    try {
      const response = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: checkoutSubtotal }),
      });
      const data = (await response.json().catch(() => null)) as
        | CouponValidationResponse
        | null;

      if (!response.ok || !data?.ok || !data.code || !data.percentOff) {
        setPromoRule(null);
        clearStoredPromoCode();
        setPromoMessage(data?.message ?? "Ten kod nie działa lub wygasł.");
        return;
      }

      setPromoRule({
        code: data.code,
        label: data.label ?? `Kod ${data.code}`,
        percentOff: data.percentOff,
      });
      setStoredPromoCode(data.code);
      setPromoMessage(`Zastosowano: ${data.label ?? data.code}`);
    } catch {
      setPromoRule(null);
      setPromoMessage("Nie udało się sprawdzić kodu. Spróbuj ponownie.");
    } finally {
      setPromoBusy(false);
    }
  }

  function handleRemovePromo() {
    setPromoRule(null);
    setPromoInput("");
    setPromoMessage(null);
    clearStoredPromoCode();
  }

  async function handleApplyGift() {
    setGiftMessage(null);
    const code = giftInput.trim();
    if (!code) {
      setGiftCode(null);
      return;
    }
    setGiftBusy(true);
    try {
      const response = await fetch("/api/gift/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; code?: string; amountMinor?: number; message?: string }
        | null;
      if (!response.ok || !data?.ok || !data.code || !data.amountMinor) {
        setGiftCode(null);
        setGiftMessage(data?.message ?? "Voucher nie został rozpoznany.");
        return;
      }
      setGiftCode({ code: data.code, amountMinor: data.amountMinor });
      setGiftMessage(
        `Voucher na ${formatCurrency(data.amountMinor / 100)} zostanie zastosowany przy płatności.`,
      );
    } catch {
      setGiftCode(null);
      setGiftMessage("Nie udało się sprawdzić kodu. Spróbuj ponownie.");
    } finally {
      setGiftBusy(false);
    }
  }

  function handleRemoveGift() {
    setGiftCode(null);
    setGiftInput("");
    setGiftMessage(null);
  }

  function handleOrderBumpToggle(nextValue: boolean) {
    setOrderBumpAccepted(nextValue);

    if (nextValue && orderBump) {
      track("add_to_cart", {
        productId: orderBump.product.id,
        product_id: orderBump.product.id,
        slug: orderBump.product.slug,
        product_slug: orderBump.product.slug,
        name: orderBump.product.name,
        product_name: orderBump.product.name,
        category: orderBump.product.category,
        price: orderBump.discountedPrice,
        original_price: orderBump.originalPrice,
        discount_percent: orderBump.discountPercent,
        currency: "PLN",
        quantity: 1,
        surface: "checkout_order_bump",
      });
    }
  }

  const lines = useMemo(
    () =>
      items
        .map((item) =>
          item.product ? { ...item.product, quantity: item.quantity } : null,
        )
        .filter(Boolean),
    [items],
  );

  useEffect(() => {
    if (!isReady || lines.length === 0 || trackedCheckoutRef.current) {
      return;
    }

    track("begin_checkout", {
      itemCount: lines.length,
      subtotal: checkoutSubtotal,
      order_total: totalAfterGift,
      currency: "PLN",
      order_bump_available: orderBumpAvailable,
      items: lines.map((line) =>
        line
          ? {
              productId: line.id,
              product_id: line.id,
              slug: line.slug,
              product_slug: line.slug,
              name: line.name,
              product_name: line.name,
              category: line.category,
              quantity: line.quantity,
              price: line.price,
            }
          : null,
      ),
    });

    trackedCheckoutRef.current = true;
  }, [
    checkoutSubtotal,
    isReady,
    lines,
    orderBumpAvailable,
    totalAfterGift,
    track,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function fetchHealth() {
      try {
        const response = await fetch("/api/checkout/health", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as CheckoutHealth;
        if (!cancelled) {
          setHealth(data);
        }
      } catch {
        // Silent — the server route remains the source of truth for blocking.
      }
    }

    fetchHealth();

    return () => {
      cancelled = true;
    };
  }, []);

  // Re-apply the promo code the buyer entered in the cart (or that survived
  // the login redirect) so the discount is visible without re-typing.
  const restoredStoredPromoRef = useRef(false);
  useEffect(() => {
    if (!isReady || restoredStoredPromoRef.current || promoRule) return;
    restoredStoredPromoRef.current = true;
    const stored = getStoredPromoCode();
    if (stored && items.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe post-mount read of localStorage
      setPromoInput(stored);
      void handleApplyPromo(stored);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot restore after hydration
  }, [isReady]);

  async function handleCheckout() {
    if (!PURCHASES_ENABLED) {
      setErrorMessage(PURCHASES_UNAVAILABLE_MESSAGE);
      return;
    }

    if (!emailInputRef.current?.reportValidity()) return;
    track("payment_started", { order_total: totalAfterGift, currency: "PLN", item_count: items.length });
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          promoCode: promoRule?.code,
          orderBumpProductId: appliedOrderBump?.product.id,
          giftCode: giftCode?.code,
          affiliateRef: readAffiliateRef()?.code,
          attribution: readCheckoutAttribution() ?? undefined,
          digitalDeliveryConsent,
        }),
      });

      const data = (await response.json()) as CheckoutResponse;

      if (!response.ok || !data.url) {
        track("payment_failed", { reason: data.code ?? "checkout_rejected", status: response.status });
        if (data.code === "stripe_env_missing" && data.missing && data.missing.length > 0) {
          // Dev/admin response — surface the missing vars so QA can fix .env.
          throw new Error(
            `Stripe nie jest skonfigurowany: brakuje ${data.missing.join(", ")}.`,
          );
        }

        throw new Error(
          data.message ?? "Nie udało się rozpocząć płatności. Spróbuj ponownie za chwilę.",
        );
      }

      track("payment_redirected", { order_total: totalAfterGift, currency: "PLN" });
      window.location.assign(data.url);
    } catch (error) {
      if (error instanceof TypeError) track("payment_failed", { reason: "network_error" });
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Nie udało się rozpocząć płatności. Spróbuj ponownie za chwilę.",
      );
      setIsSubmitting(false);
    }
  }

  if (!isReady) {
    return <div className="surface-panel h-80 animate-pulse bg-primary/5" />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        badge="Płatność"
        title="Najpierw dodaj coś do koszyka"
        description="Żeby przejść do płatności, wybierz przynajmniej jeden produkt z katalogu."
        action={{ href: "/produkty", label: "Przeglądaj katalog" }}
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <section className="surface-panel space-y-6 p-6 sm:p-8">
        <div className="space-y-3">
          <span className="eyebrow">Bezpieczna płatność</span>
          <div>
            <h1 className="text-4xl text-foreground sm:text-5xl">Finalizacja zamówienia</h1>
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
              Jeszcze tylko jeden krok. Po kliknięciu poniżej przejdziesz do bezpiecznej strony
              płatności. Produkt pojawi się w Twojej bibliotece po potwierdzeniu płatności.
            </p>
          </div>
          {health?.diagnosticsVisible && (clientStripeStatus.testMode || !health.ready) ? (
            <CheckoutDevBanner health={health} testMode={clientStripeStatus.testMode} />
          ) : null}
          {!PURCHASES_ENABLED ? (
            <div className="rounded-[1.4rem] border border-amber-400/35 bg-amber-500/10 p-4 text-sm leading-6 text-foreground">
              <p className="font-semibold">{PURCHASES_UNAVAILABLE_TITLE}</p>
              <p className="mt-1 text-muted-foreground">
                {PURCHASES_UNAVAILABLE_MESSAGE}
              </p>
            </div>
          ) : null}
        </div>

        <label className="space-y-2">
          <span className="text-sm font-medium text-foreground">Adres e-mail do zamówienia</span>
          <Input
            ref={emailInputRef}
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="twoj@email.pl"
            type="email"
          />
          <span className="block text-xs text-muted-foreground">
            Na ten adres wyślemy potwierdzenie zakupu i szczegóły zamówienia.
          </span>
        </label>

        <div className="space-y-3 rounded-[1.5rem] border border-border/70 bg-background/70 p-5">
          <p className="text-sm font-medium text-foreground">Co dzieje się po kliknięciu?</p>
          <ol className="space-y-2 text-sm text-muted-foreground">
            <li>1. Przejdziesz do bezpiecznej strony Stripe. Dostępne dla Ciebie metody zobaczysz przed zatwierdzeniem płatności.</li>
            <li>2. Po zapłaceniu zobaczysz potwierdzenie i numer zamówienia.</li>
            <li>3. Otworzysz zakupiony planer lub pobierzesz e-book z biblioteki Templify.</li>
          </ol>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-[1.2rem] border border-border/70 bg-background/70 p-4 text-sm leading-6 text-muted-foreground">
          <input
            type="checkbox"
            checked={digitalDeliveryConsent}
            onChange={(event) => setDigitalDeliveryConsent(event.target.checked)}
            className="mt-1 size-4 shrink-0 accent-[var(--color-foreground)]"
          />
          <span>
            Akceptuję <Link href="/regulamin" target="_blank" className="font-semibold text-foreground underline underline-offset-2">Regulamin</Link> i żądam rozpoczęcia dostarczania produktu cyfrowego przed upływem 14 dni. W przypadku e-booka wyrażam zgodę na natychmiastowe dostarczenie i przyjmuję do wiadomości, że po uzyskaniu dostępu tracę ustawowe prawo odstąpienia. Samo rozpoczęcie usługi cyfrowej nie powoduje automatycznie utraty tego prawa.
          </span>
        </label>

        <PurchaseCarePromise />

        <Button
          className="w-full"
          size="lg"
          onClick={handleCheckout}
          disabled={
            !PURCHASES_ENABLED ||
            isSubmitting ||
            lines.length === 0 ||
            !digitalDeliveryConsent
          }
        >
          {!PURCHASES_ENABLED
            ? "Zakupy chwilowo niedostępne"
            : isSubmitting
              ? "Przekierowanie do płatności..."
              : "Zamawiam i płacę"}
        </Button>

        <ul className="grid gap-3 sm:grid-cols-3">
          <li className="flex items-start gap-2 text-xs text-muted-foreground">
            <Lock className="mt-0.5 size-4 text-primary" />
            Szyfrowane połączenie SSL.
          </li>
          <li className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 text-primary" />
            Reklamacje rozpatrywane w 14 dni.
          </li>
          <li className="flex items-start gap-2 text-xs text-muted-foreground">
            <Zap className="mt-0.5 size-4 text-primary" />
            Dostęp w Twojej bibliotece.
          </li>
        </ul>

        {errorMessage ? (
          <div ref={errorRef} tabIndex={-1} role="alert" className="rounded-[1.5rem] border border-destructive/30 bg-destructive/10 p-5 text-sm text-foreground">
            {errorMessage}
          </div>
        ) : null}
      </section>

      <aside className="surface-panel h-fit space-y-4 p-6">
        <h2 className="text-2xl text-foreground">Podsumowanie</h2>
        <div className="space-y-3">
          {lines.map((line) =>
            line ? (
              <div
                key={line.id}
                className="flex items-center justify-between gap-4 rounded-[1.2rem] border border-border/60 bg-background/70 px-4 py-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 break-words font-medium text-foreground">
                    {line.name}
                  </p>
                  <p className="text-muted-foreground">Ilość: {line.quantity}</p>
                </div>
                <span className="shrink-0 text-foreground">
                  {formatCurrency(line.price * line.quantity)}
                </span>
              </div>
            ) : null,
          )}
        </div>

        {orderBumpAvailable && orderBump ? (
          <div
            className={`rounded-[1.2rem] border p-4 transition ${
              orderBumpAccepted
                ? "border-primary/40 bg-primary/10"
                : "border-border/60 bg-background/70"
            }`}
          >
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={orderBumpAccepted}
                onChange={(event) => handleOrderBumpToggle(event.target.checked)}
                className="mt-1 size-4 shrink-0 accent-[var(--color-foreground)]"
              />
              <span className="min-w-0 flex-1 space-y-2">
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  <Sparkles className="size-4" />
                  Dodatek do zamówienia
                </span>
                <span className="block text-sm font-semibold text-foreground">
                  Dodaj {orderBump.product.name}
                </span>
                <span className="block text-xs leading-5 text-muted-foreground">
                  Jednorazowa cena w tym zamówieniu:{" "}
                  <span className="font-medium text-foreground">
                    {formatCurrency(orderBump.discountedPrice)}
                  </span>{" "}
                  zamiast {formatCurrency(orderBump.originalPrice)}.
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
                -{orderBump.discountPercent}%
              </span>
            </label>
          </div>
        ) : null}

        <details open={promoRule ? true : undefined} className="space-y-2 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">Kod rabatowy</summary>
          <label className="sr-only" htmlFor="checkout-promo">Kod rabatowy</label>
          {promoRule ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-primary/10 px-3 py-2 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-primary">
                <Check className="size-4" />
                {promoRule.code} · -{promoRule.percentOff}%
              </span>
              <button
                type="button"
                onClick={handleRemovePromo}
                className="min-h-11 px-2 text-sm text-muted-foreground transition hover:text-foreground"
              >
                Usuń
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input
                id="checkout-promo"
                autoComplete="off"
                aria-describedby="checkout-promo-status"
                aria-invalid={Boolean(promoMessage && !promoRule && !promoBusy)}
                onKeyDown={(event) => { if (event.key === "Enter" && !promoBusy) { event.preventDefault(); void handleApplyPromo(); } }}
                value={promoInput}
                onChange={(event) => setPromoInput(event.target.value)}
                placeholder="Wpisz swój kod"
                className="uppercase tracking-[0.16em]"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleApplyPromo()}
                disabled={promoBusy || !promoInput.trim()}
              >
                Użyj
              </Button>
            </div>
          )}
          <p id="checkout-promo-status" role="status" className={`text-xs ${promoRule ? "text-primary" : "text-destructive"}`}>{promoMessage}</p>
        </details>

        <div className="space-y-2 rounded-[1.2rem] border border-border/60 bg-background/70 p-4">
          <label htmlFor="checkout-gift" className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Gift className="size-4 text-primary" />
            Voucher podarunkowy
          </label>
          {giftCode ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-primary/10 px-3 py-2 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-primary">
                <Check className="size-4" />
                {giftCode.code} · -{formatCurrency(giftAmountPln)}
              </span>
              <button
                type="button"
                onClick={handleRemoveGift}
                className="min-h-11 px-2 text-sm text-muted-foreground transition hover:text-foreground"
              >
                Usuń
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input
                id="checkout-gift"
                autoComplete="off"
                aria-describedby="checkout-gift-status"
                aria-invalid={Boolean(giftMessage && !giftCode && !giftBusy)}
                onKeyDown={(event) => { if (event.key === "Enter" && !giftBusy) { event.preventDefault(); void handleApplyGift(); } }}
                value={giftInput}
                onChange={(event) => setGiftInput(event.target.value)}
                placeholder="GIFT-XXXX-XXXX-XXXX"
                className="uppercase tracking-[0.16em]"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleApplyGift}
                disabled={giftBusy || !giftInput.trim()}
              >
                {giftBusy ? <Loader2 className="size-4 animate-spin" /> : "Użyj"}
              </Button>
            </div>
          )}
          <p id="checkout-gift-status" role="status" className={`text-xs ${giftCode ? "text-primary" : "text-destructive"}`}>{giftMessage}</p>
        </div>

        <div className="space-y-2 border-t border-border/60 pt-3 text-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Suma produktów</span>
            <span>{formatCurrency(checkoutSubtotal)}</span>
          </div>
          {appliedOrderBump ? (
            <div className="flex items-center justify-between text-primary">
              <span>Dodatek ({appliedOrderBump.discountPercent}%)</span>
              <span>
                {formatCurrency(appliedOrderBump.discountedPrice)}
                {orderBumpSavings > 0 ? `, oszczędzasz ${formatCurrency(orderBumpSavings)}` : ""}
              </span>
            </div>
          ) : null}
          {promoRule ? (
            <div className="flex items-center justify-between text-primary">
              <span>Rabat ({promoRule.code})</span>
              <span>-{formatCurrency(discountAmount)}</span>
            </div>
          ) : null}
          {giftCode ? (
            <div className="flex items-center justify-between text-primary">
              <span>Voucher ({giftCode.code})</span>
              <span>-{formatCurrency(giftApplied)}</span>
            </div>
          ) : null}
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Dostawa cyfrowa</span>
            <span>0,00 zł</span>
          </div>
          <div className="flex items-center justify-between gap-4 text-muted-foreground">
            <span>Dodatkowe opłaty w sklepie</span>
            <span className="text-right">0 zł</span>
          </div>
          <div className="flex items-center justify-between pt-1 text-base font-semibold text-foreground">
            <span>Do zapłaty</span>
            <span>{formatCurrency(totalAfterGift)}</span>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Kwota końcowa w PLN, bez kosztów dostawy i innych opłat. Jeśli potrzebujesz dokumentu
          potwierdzającego sprzedaż, odpisz na maila z potwierdzeniem.
        </p>
        <Link href="/koszyk" className="inline-flex text-sm text-primary transition hover:text-primary/80">
          ← Wróć do koszyka
        </Link>
      </aside>
    </div>
  );
}

type CheckoutDevBannerProps = {
  health: CheckoutHealth | null;
  testMode: boolean;
};

function CheckoutDevBanner({ health, testMode }: CheckoutDevBannerProps) {
  const blocked = health ? !health.ready : false;
  const missing = health?.missing ?? [];

  if (blocked) {
    return (
      <div className="flex items-start gap-3 rounded-[1.3rem] border border-amber-400/40 bg-amber-500/10 p-4 text-xs text-amber-100">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden />
        <div className="space-y-1">
          <p className="font-semibold uppercase tracking-[0.18em] text-amber-200">
            Checkout zablokowany przez konfigurację
          </p>
          {missing.length > 0 ? (
            <p className="leading-5">
              Uzupełnij w <code className="rounded bg-black/20 px-1">.env.local</code>:{" "}
              {missing.map((key, index) => (
                <span key={key}>
                  <code className="rounded bg-black/20 px-1">{key}</code>
                  {index < missing.length - 1 ? ", " : ""}
                </span>
              ))}{" "}
              i zrestartuj serwer. Komunikat widzą tylko dev/admin.
            </p>
          ) : (
            <p className="leading-5">
              Serwer zgłasza brak konfiguracji Stripe. Sprawdź <code className="rounded bg-black/20 px-1">.env.local</code> i restart.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (testMode) {
    return (
      <div className="flex items-start gap-3 rounded-[1.3rem] border border-primary/25 bg-primary/10 p-4 text-xs text-muted-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="space-y-1">
          <p className="font-semibold uppercase tracking-[0.18em] text-primary">
            Stripe test mode
          </p>
          <p className="leading-5">
            Użyj karty testowej <code className="rounded bg-black/20 px-1">4242 4242 4242 4242</code>, dowolnej
            przyszłej daty i <code className="rounded bg-black/20 px-1">CVC 123</code>. Po zakupie sprawdź{" "}
            <Link className="text-primary underline" href="/biblioteka">
              bibliotekę
            </Link>
            {health?.webhookConfigured === false
              ? " (webhook nieustawiony — success page sam zapisze order)"
              : ""}
            .
          </p>
        </div>
      </div>
    );
  }

  return null;
}
