import { NextResponse } from "next/server";
import { resolveAffiliateCode } from "@/lib/affiliate-server";

import { getCheckoutBuyer } from "@/lib/checkout-buyer";
import { resolveCouponCode } from "@/lib/coupons";
import { getMissingStripeCheckoutEnv, env } from "@/lib/env";
import { lookupGiftCode } from "@/lib/gift-codes";
import {
  CURRENT_TERMS_VERSION,
  hasCompleteSellerIdentity,
} from "@/lib/legal-readiness";
import { applyPromoPercent } from "@/lib/promo";
import { PURCHASES_ENABLED, purchaseUnavailablePayload } from "@/lib/purchase-availability";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  createCheckoutIntegrationIdentifier,
  getStripeServerClient,
} from "@/lib/stripe";
import { getStripeAccountReadiness } from "@/lib/stripe/account-readiness";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkoutSchema } from "@/lib/validations/catalog";
import { isStorefrontProduct } from "@/lib/storefront-offer";

const isDev = process.env.NODE_ENV !== "production";

function logCheckout(event: string, details?: Record<string, unknown>) {
  // Never log the raw Stripe secret or full user email in prod logs.
  // In dev we include the details map so QA can see exactly what failed.
  if (isDev) {
    console.info(`[checkout] ${event}`, details ?? {});
    return;
  }
  console.info(`[checkout] ${event}`);
}

function logCheckoutError(event: string, error: unknown) {
  const payload = {
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  };

  console.error(`[checkout] ${event}`, payload);
}

function trimMetadata(value: string | null | undefined, max = 300) {
  return value?.trim().slice(0, max) ?? "";
}

function parsePercent(value: string | null | undefined, fallback = 20) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, 1), 80);
}

async function getOrderBumpConfig(
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
) {
  const { data } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", [
      "order_bump_enabled",
      "order_bump_product_id",
      "order_bump_percent_off",
      "business_name",
      "business_address",
      "business_phone",
    ]);

  const settings = new Map((data ?? []).map((entry) => [entry.key, entry.value]));

  return {
    enabled: settings.get("order_bump_enabled") !== "false",
    productId: trimMetadata(settings.get("order_bump_product_id"), 80),
    percentOff: parsePercent(settings.get("order_bump_percent_off"), 20),
    sellerIdentityConfigured: hasCompleteSellerIdentity({
      businessName: settings.get("business_name"),
      businessAddress: settings.get("business_address"),
      businessPhone: settings.get("business_phone"),
    }),
  };
}

export async function POST(request: Request) {
  if (!PURCHASES_ENABLED) {
    logCheckout("purchases-disabled");
    return NextResponse.json(purchaseUnavailablePayload(), { status: 503 });
  }

  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    logCheckout("supabase-client-missing");
    return NextResponse.json(
      {
        message: "Brak konfiguracji Supabase.",
        code: "supabase_missing",
      },
      { status: 500 },
    );
  }

  const user = await getCheckoutBuyer();

  if (!user) {
    logCheckout("user-unauthenticated");
    return NextResponse.json(
      {
        message: "Zaloguj się, aby przejść do płatności.",
        code: "unauthenticated",
      },
      { status: 401 },
    );
  }

  const rateLimit = await consumeRateLimit("checkout", user.id, {
    limit: 10,
    windowMs: 10 * 60_000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { message: "Za dużo prób rozpoczęcia płatności.", code: "rate_limited" },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const payload = await request.json().catch(() => null);

  if (!payload) {
    logCheckout("invalid-json", { userId: user.id });
    return NextResponse.json(
      { message: "Nieprawidłowe dane wejściowe.", code: "bad_payload" },
      { status: 400 },
    );
  }

  const parsed = checkoutSchema.safeParse(payload);

  if (!parsed.success) {
    logCheckout("schema-invalid", {
      userId: user.id,
      issues: parsed.error.issues.map((issue) => issue.message),
    });
    return NextResponse.json(
      {
        message: parsed.error.issues[0]?.message ?? "Niepoprawne dane checkoutu.",
        code: "validation_error",
      },
      { status: 400 },
    );
  }

  const orderBumpConfig = await getOrderBumpConfig(supabase);
  if (!orderBumpConfig.sellerIdentityConfigured) {
    return NextResponse.json(
      {
        message: "Płatności są chwilowo niedostępne.",
        code: "seller_identity_missing",
      },
      { status: 503 },
    );
  }

  const missingEnv = getMissingStripeCheckoutEnv();

  if (missingEnv.length > 0) {
    logCheckoutError(
      "stripe-env-missing",
      new Error(`Brakuje konfiguracji: ${missingEnv.join(", ")}`),
    );
    return NextResponse.json(
      {
        message: isDev
          ? `Brakuje konfiguracji Stripe: ${missingEnv.join(", ")}. Uzupełnij .env.local i zrestartuj serwer.`
          : "Płatności są chwilowo niedostępne. Spróbuj ponownie za chwilę.",
        code: "stripe_env_missing",
        missing: isDev ? missingEnv : undefined,
      },
      { status: 503 },
    );
  }

  const stripe = getStripeServerClient();

  if (!stripe) {
    logCheckoutError("stripe-client-init-failed", new Error("getStripeServerClient returned null"));
    return NextResponse.json(
      {
        message: "Nie udało się zainicjalizować klienta Stripe.",
        code: "stripe_init_failed",
      },
      { status: 500 },
    );
  }

  const aggregatedItems = Array.from(
    parsed.data.items.reduce((map, item) => {
      const currentQuantity = map.get(item.productId) ?? 0;
      map.set(item.productId, currentQuantity + item.quantity);
      return map;
    }, new Map<string, number>()),
  );

  const productIds = aggregatedItems.map(([productId]) => productId);
  const requestedOrderBumpProductId = parsed.data.orderBumpProductId?.trim() || null;
  const orderBumpAlreadyInCart =
    requestedOrderBumpProductId && productIds.includes(requestedOrderBumpProductId);

  if (
    requestedOrderBumpProductId &&
    (!orderBumpConfig.enabled ||
      orderBumpAlreadyInCart ||
      (orderBumpConfig.productId &&
        orderBumpConfig.productId !== requestedOrderBumpProductId))
  ) {
    logCheckout("order-bump-unavailable", {
      userId: user.id,
      requestedOrderBumpProductId,
      configuredProductId: orderBumpConfig.productId || null,
      orderBumpAlreadyInCart,
    });
    return NextResponse.json(
      {
        message:
          "Oferta dodatkowa jest już nieaktualna. Odśwież checkout i spróbuj ponownie.",
        code: "order_bump_unavailable",
      },
      { status: 400 },
    );
  }

  const orderBumpProductId = requestedOrderBumpProductId;
  const checkoutProductIds = Array.from(
    new Set([...productIds, ...(orderBumpProductId ? [orderBumpProductId] : [])]),
  );

  const { data: products, error } = await supabase
    .from("products")
    .select(
      "id, slug, name, short_description, price, is_active, status, stripe_product_id, stripe_price_id",
    )
    .in("id", checkoutProductIds)
    .eq("is_active", true);

  if (error || !products) {
    logCheckoutError("products-fetch-failed", error ?? new Error("empty products result"));
    return NextResponse.json(
      {
        message: "Nie udało się pobrać produktów do checkoutu.",
        code: "products_fetch_failed",
      },
      { status: 500 },
    );
  }

  const productMap = new Map(products.map((product) => [product.id, product]));
  const missingProducts = checkoutProductIds.filter((productId) => !productMap.has(productId));
  const unpublishedProducts = products.filter((product) => product.status !== "published" || !isStorefrontProduct(product.slug));

  if (missingProducts.length > 0 || unpublishedProducts.length > 0) {
    logCheckout("products-unavailable", {
      missingProducts,
      unpublishedProducts: unpublishedProducts.map((product) => product.id),
    });
    return NextResponse.json(
      {
        message:
          "Część produktów nie jest już dostępna. Odśwież koszyk i spróbuj ponownie.",
        code: "products_unavailable",
      },
      { status: 400 },
    );
  }

  const account = await getStripeAccountReadiness();
  if (!account.ready) {
    logCheckout("stripe-account-not-ready", {
      checked: account.checked,
      chargesEnabled: account.chargesEnabled,
    });
    return NextResponse.json(
      {
        message: "Płatności są chwilowo niedostępne.",
        code: "stripe_account_not_ready",
      },
      { status: 503 },
    );
  }

  const unmappedProducts = products.filter(
    (product) => !product.stripe_product_id || !product.stripe_price_id,
  );
  if (unmappedProducts.length > 0) {
    logCheckout("stripe-catalog-unmapped", {
      productIds: unmappedProducts.map((product) => product.id),
    });
    return NextResponse.json(
      {
        message:
          "Ten produkt jest chwilowo synchronizowany z płatnościami. Spróbuj ponownie za moment.",
        code: "stripe_catalog_unmapped",
      },
      { status: 503 },
    );
  }

  const promoRule = await resolveCouponCode(parsed.data.promoCode);

  if (parsed.data.promoCode?.trim() && !promoRule) {
    return NextResponse.json(
      {
        message: "Kod rabatowy jest nieaktywny albo wygasł.",
        code: "coupon_invalid",
      },
      { status: 400 },
    );
  }

  const orderBumpProduct = orderBumpProductId
    ? productMap.get(orderBumpProductId)
    : null;
  const orderBumpBaseUnitMinor = orderBumpProduct
    ? Math.round(orderBumpProduct.price * 100)
    : 0;
  const orderBumpDiscountMinor = orderBumpProduct
    ? Math.max(
        orderBumpBaseUnitMinor -
          applyPromoPercent(orderBumpBaseUnitMinor, orderBumpConfig.percentOff),
        0,
      )
    : 0;
  const orderBumpUnitBeforeCoupon = Math.max(
    orderBumpBaseUnitMinor - orderBumpDiscountMinor,
    0,
  );

  const checkoutLines = [
    ...aggregatedItems.map(([productId, quantity]) => {
      const product = productMap.get(productId);

      if (!product) {
        throw new Error(`Brak produktu ${productId} w mapie checkoutu.`);
      }

      const unitBeforeCoupon = Math.round(product.price * 100);
      const unitAmount = promoRule
        ? applyPromoPercent(unitBeforeCoupon, promoRule.percentOff)
        : unitBeforeCoupon;

      return {
        product,
        quantity,
        unitBeforeCoupon,
        unitAmount,
        kind: "regular" as const,
      };
    }),
    ...(orderBumpProduct
      ? [
          {
            product: orderBumpProduct,
            quantity: 1,
            unitBeforeCoupon: orderBumpUnitBeforeCoupon,
            unitAmount: promoRule
              ? applyPromoPercent(orderBumpUnitBeforeCoupon, promoRule.percentOff)
              : orderBumpUnitBeforeCoupon,
            kind: "order_bump" as const,
          },
        ]
      : []),
  ];

  const subtotalBeforeCouponMinor = checkoutLines.reduce(
    (sum, line) => sum + line.unitBeforeCoupon * line.quantity,
    0,
  );
  const subtotalAfterCouponMinor = checkoutLines.reduce(
    (sum, line) => sum + line.unitAmount * line.quantity,
    0,
  );
  const couponDiscountMinor = Math.max(
    subtotalBeforeCouponMinor - subtotalAfterCouponMinor,
    0,
  );

  // Resolve the gift voucher (if any). Vouchers are stacked AFTER the
  // percentage promo: we shave dollars off the discounted total. If the
  // lookup fails we hard-stop so the buyer doesn't think their voucher
  // worked when it didn't.
  let giftCodeRow: { id: string; code: string; amountMinor: number } | null =
    null;
  const rawGiftCode = parsed.data.giftCode?.trim();
  if (rawGiftCode) {
    const lookup = await lookupGiftCode(rawGiftCode);
    if (lookup.status !== "ok") {
      return NextResponse.json(
        { message: lookup.message, code: "gift_code_invalid" },
        { status: 400 },
      );
    }
    giftCodeRow = {
      id: lookup.id,
      code: lookup.code,
      amountMinor: lookup.amountMinor,
    };
  }

  let affiliateCode: string | null;
  try {
    affiliateCode = await resolveAffiliateCode(parsed.data.affiliateRef, promoRule?.code);
  } catch (error) {
    logCheckoutError("affiliate-lookup-failed", error);
    return NextResponse.json({ message: "Nie udało się sprawdzić polecenia. Spróbuj ponownie za chwilę.", code: "affiliate_unavailable" }, { status: 503 });
  }
  const attribution = parsed.data.attribution;

  // Compute the discount amount the gift code grants. Capped at the
  // post-promo subtotal because Stripe rejects coupons larger than the
  // order. We create a single-use Stripe coupon below — never reuse it.
  let giftCoupon: { couponId: string; appliedMinor: number } | null = null;
  if (giftCodeRow) {
    const appliedMinor = Math.min(giftCodeRow.amountMinor, subtotalAfterCouponMinor);
    if (appliedMinor > 0) {
      try {
        const coupon = await stripe.coupons.create({
          amount_off: appliedMinor,
          currency: "pln",
          duration: "once",
          name: `Voucher ${giftCodeRow.code}`,
          metadata: { gift_code_id: giftCodeRow.id, gift_code: giftCodeRow.code },
        });
        giftCoupon = { couponId: coupon.id, appliedMinor };
      } catch (error) {
        logCheckoutError("gift-coupon-create-failed", error);
        return NextResponse.json(
          {
            message: "Nie udało się zastosować vouchera. Spróbuj ponownie.",
            code: "gift_coupon_failed",
          },
          { status: 502 },
        );
      }
    }
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      integration_identifier: createCheckoutIntegrationIdentifier("cart"),
      ...(giftCoupon
        ? { discounts: [{ coupon: giftCoupon.couponId }] }
        : {}),
      success_url: `${env.siteUrl}/checkout/sukces?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.siteUrl}/checkout/anulowano`,
      customer_email: user.email ?? parsed.data.email,
      client_reference_id: user.id,
      locale: "pl",
      metadata: {
        user_id: user.id,
        user_email: user.email ?? parsed.data.email,
        coupon_code: promoRule?.code ?? "",
        coupon_discount_amount: String(couponDiscountMinor / 100),
        promo_code: promoRule?.code ?? "",
        order_bump_product_id: orderBumpProduct?.id ?? "",
        order_bump_percent_off: orderBumpProduct
          ? String(orderBumpConfig.percentOff)
          : "",
        order_bump_discount_amount: String(orderBumpDiscountMinor / 100),
        affiliate_ref: affiliateCode ?? "",
        gift_code: giftCodeRow?.code ?? "",
        gift_code_id: giftCodeRow?.id ?? "",
        digital_delivery_consent: String(parsed.data.digitalDeliveryConsent),
        digital_delivery_consent_at: new Date().toISOString(),
        terms_version: CURRENT_TERMS_VERSION,
        utm_source: trimMetadata(attribution?.utm_source),
        utm_medium: trimMetadata(attribution?.utm_medium),
        utm_campaign: trimMetadata(attribution?.utm_campaign),
        utm_content: trimMetadata(attribution?.utm_content),
        utm_term: trimMetadata(attribution?.utm_term),
        ...(attribution?.fbclid ? { fbclid: attribution.fbclid } : {}),
        referrer: trimMetadata(attribution?.referrer),
        landing_page: trimMetadata(attribution?.landing_page),
      },
      line_items: checkoutLines.map((line) => {
        const usesBasePrice = line.unitAmount === Math.round(line.product.price * 100);
        if (usesBasePrice && line.product.stripe_price_id) {
          return {
            quantity: line.quantity,
            price: line.product.stripe_price_id,
          };
        }

        return {
          quantity: line.quantity,
          price_data: {
            currency: "pln",
            unit_amount: line.unitAmount,
            product: line.product.stripe_product_id!,
          },
        };
      }),
    });

    if (!session.url) {
      logCheckoutError("session-url-missing", new Error("Stripe returned no URL"));
      return NextResponse.json(
        {
          message: "Stripe nie zwrócił adresu Checkout Session.",
          code: "session_url_missing",
        },
        { status: 500 },
      );
    }

    logCheckout("session-created", {
      userId: user.id,
      sessionId: session.id,
      items: aggregatedItems.length,
      promoCode: promoRule?.code ?? null,
      orderBumpProductId: orderBumpProduct?.id ?? null,
    });

    return NextResponse.json({
      url: session.url,
    });
  } catch (error) {
    logCheckoutError("session-create-failed", error);
    return NextResponse.json(
      {
        message: isDev
          ? `Stripe odrzucił utworzenie sesji: ${
              error instanceof Error ? error.message : String(error)
            }`
          : "Nie udało się utworzyć sesji płatności. Spróbuj ponownie za chwilę.",
        code: "session_create_failed",
      },
      { status: 502 },
    );
  }
}
