import "server-only";

import type Stripe from "stripe";
import { isCheckoutSettled } from "@/lib/checkout-amounts";

import { recordCouponRedemption } from "@/lib/coupons";
import { sendEmail } from "@/lib/email/client";
import { renderOrderConfirmationEmail } from "@/lib/email/templates";
import { formatOrderNumber } from "@/lib/format";
import { markGiftCodeRedeemed } from "@/lib/gift-codes";
import { getStripeServerClient } from "@/lib/stripe";
import { getCanonicalUrl } from "@/lib/seo";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  buildInstanceStoragePath,
  copyProductFileToInstance,
} from "@/lib/supabase/storage";

type FulfillmentOptions = {
  eventId?: string;
  eventType?: string;
};

type FulfilledLineItem = {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
};

type ExistingOrderRow = {
  id: string;
  status: "new" | "paid" | "fulfilled" | "cancelled" | "refunded";
  stripe_checkout_session_id: string | null;
  email: string;
  total: number;
  subtotal: number;
  user_id: string;
  created_at: string;
  digital_delivery_consent_at: string | null;
  terms_version: string | null;
  order_items: Array<{
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price: number;
  }>;
};

export type CheckoutFulfillmentResult = {
  orderId: string;
  status: ExistingOrderRow["status"];
  sessionId: string;
  email: string;
  total: number;
  subtotal: number;
  userId: string;
  createdAt: string;
  digitalDeliveryConsentAt: string | null;
  termsVersion: string | null;
  items: FulfilledLineItem[];
};

function getProductMetadataFromLineItem(
  lineItem: Stripe.LineItem,
): Record<string, string> | null {
  const product = lineItem.price?.product;
  if (!product || typeof product === "string") return null;
  if ("deleted" in product && product.deleted) return null;
  return product.metadata ?? {};
}

function getSessionMetadataValue(
  metadata: Stripe.Metadata | null | undefined,
  key: string,
  max = 300,
) {
  const value = metadata?.[key]?.trim();
  return value ? value.slice(0, max) : null;
}

function getSessionMetadataAmount(
  metadata: Stripe.Metadata | null | undefined,
  key: string,
) {
  const value = getSessionMetadataValue(metadata, key, 32);
  if (!value) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(parsed, 0) : 0;
}

async function expandBundleLineItem(
  supabase: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  bundleId: string,
  bundlePriceMinor: number,
  bundleName: string,
): Promise<FulfilledLineItem[]> {
  const { data, error } = await supabase
    .from("bundle_products")
    .select("position, products(id, name)")
    .eq("bundle_id", bundleId)
    .order("position", { ascending: true });

  type Row = { position: number; products: { id: string; name: string } | null };
  const rows = ((data as Row[]) ?? []).filter((r) => r.products);

  if (error || rows.length === 0) {
    throw new Error(
      `Nie udało się rozwinąć pakietu ${bundleId} (${bundleName}) do listy produktów.`,
    );
  }

  // Distribute the gross price across the bundle's products. Splitting in
  // grosze and assigning the remainder to the last item keeps the per-item
  // sum exactly equal to the bundle price — orders.subtotal will match
  // Stripe.amount_total without a rounding mismatch.
  const baseShare = Math.floor(bundlePriceMinor / rows.length);
  const remainder = bundlePriceMinor - baseShare * rows.length;

  return rows.map((row, idx) => {
    const product = row.products!;
    const grosze = baseShare + (idx === rows.length - 1 ? remainder : 0);
    return {
      productId: product.id,
      productName: product.name,
      quantity: 1,
      unitPrice: grosze / 100,
    };
  });
}

async function getCheckoutLineItems(
  stripe: ReturnType<typeof getStripeServerClient>,
  supabase: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  sessionId: string,
) {
  if (!stripe) {
    throw new Error("Brak konfiguracji Stripe.");
  }

  const response = await stripe.checkout.sessions.listLineItems(sessionId, {
    limit: 100,
    expand: ["data.price.product"],
  });

  const items: FulfilledLineItem[] = [];

  for (const lineItem of response.data) {
    const metadata = getProductMetadataFromLineItem(lineItem);
    if (!metadata) continue;

    // Bundle path — line item represents a pack, expand to per-product
    // library entries using bundle_products metadata in our DB.
    if (metadata.bundle_id) {
      const bundleAmount =
        lineItem.amount_subtotal ?? lineItem.price?.unit_amount ?? 0;
      const expanded = await expandBundleLineItem(
        supabase,
        metadata.bundle_id,
        bundleAmount,
        lineItem.description || "Pakiet Templify",
      );
      items.push(...expanded);
      continue;
    }

    // Regular per-product path — same shape as before.
    if (!metadata.product_id) continue;
    const quantity = lineItem.quantity ?? 1;
    const unitAmount =
      lineItem.price?.unit_amount ?? Math.round(lineItem.amount_subtotal / quantity);
    items.push({
      productId: metadata.product_id,
      productName: lineItem.description || "Produkt cyfrowy",
      quantity,
      unitPrice: unitAmount / 100,
    });
  }

  if (items.length === 0) {
    throw new Error("Checkout Session nie zawiera żadnych produktów do fulfillmentu.");
  }

  return items;
}

async function getExistingFulfillmentResult(
  supabase: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  sessionId: string,
): Promise<CheckoutFulfillmentResult | null> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, status, stripe_checkout_session_id, email, total, subtotal, user_id, created_at, digital_delivery_consent_at, terms_version, order_items(product_id, product_name, quantity, unit_price)",
    )
    .eq("stripe_checkout_session_id", sessionId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const order = data as ExistingOrderRow;

  return {
    orderId: order.id,
    status: order.status,
    sessionId: order.stripe_checkout_session_id ?? sessionId,
    email: order.email,
    total: order.total,
    subtotal: order.subtotal,
    userId: order.user_id,
    createdAt: order.created_at,
    digitalDeliveryConsentAt: order.digital_delivery_consent_at,
    termsVersion: order.terms_version,
    items: order.order_items.map((item) => ({
      productId: item.product_id,
      productName: item.product_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
    })),
  };
}

async function getCustomerName(
  supabase: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  userId: string,
) {
  const { data } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", userId)
    .maybeSingle();
  return data?.full_name ?? null;
}

async function sendOrderConfirmationEmail(
  result: CheckoutFulfillmentResult,
  customerName: string | null,
) {
  const orderNumber = formatOrderNumber(result.orderId, result.createdAt);
  const message = renderOrderConfirmationEmail({
    customerName,
    email: result.email,
    orderNumber,
    items: result.items.map((item) => ({
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    total: result.total,
    libraryUrl: getCanonicalUrl("/biblioteka"),
    orderDate: result.createdAt,
    digitalDeliveryConsentAt: result.digitalDeliveryConsentAt,
    termsVersion: result.termsVersion,
    termsUrl: getCanonicalUrl("/regulamin"),
    supportUrl: getCanonicalUrl("/pomoc"),
  });

  try {
    const send = await sendEmail({
      to: result.email,
      subject: message.subject,
      html: message.html,
      text: message.text,
      tags: [
        { name: "type", value: "order-confirmation" },
        { name: "order_id", value: result.orderId },
      ],
      messageKey: `order-confirmation:${result.orderId}`,
      messageType: "order-confirmation",
      recipientUserId: result.userId,
      orderId: result.orderId,
    });
    if (send.skipped) {
      console.info("[fulfillment] order confirmation email skipped (Resend disabled)");
    } else if (send.error) {
      console.warn("[fulfillment] order confirmation email failed", send.error);
    }
  } catch (error) {
    // Email failures must never roll back fulfillment — the customer
    // already paid and Library access is already provisioned. Log loud,
    // continue silent.
    console.error("[fulfillment] order confirmation email crashed", error);
  }
}

async function ensureLibraryAccess(
  supabase: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  userId: string,
  orderId: string,
  items: FulfilledLineItem[],
) {
  if (items.length === 0) {
    return;
  }

  // Find which library rows already exist (and whether they already have an
  // instance_path), so we don't pay for an unnecessary storage copy on
  // repeat purchases of the same product.
  const productIds = items.map((item) => item.productId);
  const { data: existingRows, error: existingError } = await supabase
    .from("library_items")
    .select("product_id, instance_path")
    .eq("user_id", userId)
    .in("product_id", productIds);

  if (existingError) {
    throw new Error(existingError.message);
  }

  const existingByProductId = new Map(
    (existingRows ?? []).map((row) => [row.product_id, row.instance_path]),
  );

  // Provision per-user instances ("klatki") in storage. Only for items that
  // don't already have one (new purchase or a previous purchase that ran
  // before this feature shipped). Failures degrade gracefully — null
  // instance_path means read/download falls back to the master file.
  const masterPathsResult = await supabase
    .from("products")
    .select("id, file_path")
    .in("id", productIds);

  const masterPathByProductId = new Map(
    (masterPathsResult.data ?? [])
      .filter(
        (row): row is { id: string; file_path: string } =>
          typeof row.file_path === "string" && row.file_path.length > 0,
      )
      .map((row) => [row.id, row.file_path]),
  );

  const instancePathByProductId = new Map<string, string>();

  await Promise.all(
    items.map(async (item) => {
      if (existingByProductId.get(item.productId)) {
        // Already provisioned on a prior purchase — keep the existing copy.
        return;
      }
      const masterPath = masterPathByProductId.get(item.productId);
      if (!masterPath) return;

      const destinationPath = buildInstanceStoragePath(
        userId,
        item.productId,
        masterPath,
      );
      const copied = await copyProductFileToInstance(
        masterPath,
        destinationPath,
      );
      if (copied) {
        instancePathByProductId.set(item.productId, copied);
      }
    }),
  );

  const { error } = await supabase.from("library_items").upsert(
    items.map((item) => {
      const existingInstance = existingByProductId.get(item.productId);
      const newInstance = instancePathByProductId.get(item.productId);
      return {
        user_id: userId,
        product_id: item.productId,
        order_id: orderId,
        // Preserve a previously provisioned instance_path; otherwise save
        // the freshly copied path; otherwise leave null so consumers fall
        // back to products.file_path.
        instance_path: existingInstance ?? newInstance ?? null,
      };
    }),
    {
      onConflict: "user_id,product_id",
      ignoreDuplicates: false,
    },
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function fulfillCheckoutSession(
  sessionId: string,
  options: FulfillmentOptions = {},
): Promise<CheckoutFulfillmentResult> {
  const stripe = getStripeServerClient();
  const supabase = createSupabaseAdminClient();

  if (!stripe || !supabase) {
    throw new Error("Brakuje konfiguracji Stripe lub Supabase dla fulfillmentu.");
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);

  if (!isCheckoutSettled(session)) {
    throw new Error("Płatność dla tej sesji nie została jeszcze oznaczona jako opłacona.");
  }

  const existingOrder = await getExistingFulfillmentResult(
    supabase,
    sessionId,
  );
  if (existingOrder?.status === "refunded") {
    console.info(
      JSON.stringify({
        level: "info",
        message: "stripe_fulfillment_skipped_refunded_order",
        sessionId,
        orderId: existingOrder.orderId,
      }),
    );
    return existingOrder;
  }

  const userId = session.client_reference_id ?? session.metadata?.user_id;
  const email =
    session.customer_details?.email ??
    session.customer_email ??
    session.metadata?.user_email ??
    null;

  if (!userId || !email) {
    throw new Error("Brakuje danych użytkownika wymaganych do fulfillmentu.");
  }

  const items = await getCheckoutLineItems(stripe, supabase, sessionId);
  const subtotal = Math.round((items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  ) + getSessionMetadataAmount(session.metadata, "coupon_discount_amount")) * 100) / 100;
  const total = session.amount_total !== null ? session.amount_total / 100 : subtotal;
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;
  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;

  const consentAt = getSessionMetadataValue(
    session.metadata,
    "digital_delivery_consent_at",
    80,
  );
  const normalizedConsentAt =
    consentAt && !Number.isNaN(Date.parse(consentAt)) ? consentAt : null;
  const orderBumpProductId = getSessionMetadataValue(
    session.metadata,
    "order_bump_product_id",
    80,
  );
  const couponCode =
    getSessionMetadataValue(session.metadata, "coupon_code", 40) ??
    getSessionMetadataValue(session.metadata, "promo_code", 40);

  const { data: fulfillment, error: fulfillmentError } = await supabase
    .rpc("fulfill_stripe_checkout_order_exact", {
      p_user_id: userId,
      p_email: email,
      p_currency: session.currency ?? "pln",
      p_subtotal: subtotal,
      p_total: total,
      p_stripe_checkout_session_id: session.id,
      p_stripe_payment_intent_id: paymentIntentId,
      p_stripe_customer_id: customerId,
      p_coupon_code: couponCode,
      p_coupon_discount_amount: getSessionMetadataAmount(
        session.metadata,
        "coupon_discount_amount",
      ),
      p_order_bump_product_id: orderBumpProductId || null,
      p_order_bump_discount_amount: getSessionMetadataAmount(
        session.metadata,
        "order_bump_discount_amount",
      ),
      p_utm_source: getSessionMetadataValue(session.metadata, "utm_source", 120),
      p_utm_medium: getSessionMetadataValue(session.metadata, "utm_medium", 120),
      p_utm_campaign: getSessionMetadataValue(
        session.metadata,
        "utm_campaign",
        160,
      ),
      p_utm_content: getSessionMetadataValue(session.metadata, "utm_content", 160),
      p_utm_term: getSessionMetadataValue(session.metadata, "utm_term", 160),
      p_referrer: getSessionMetadataValue(session.metadata, "referrer", 300),
      p_landing_page: getSessionMetadataValue(
        session.metadata,
        "landing_page",
        300,
      ),
      p_digital_delivery_consent_at: normalizedConsentAt,
      p_terms_version: getSessionMetadataValue(
        session.metadata,
        "terms_version",
        40,
      ),
      p_items: items.map((item) => ({
        product_id: item.productId,
        product_name: item.productName,
        quantity: item.quantity,
        unit_price: item.unitPrice,
      })),
      p_event_id: options.eventId ?? null,
      p_event_type: options.eventType ?? "checkout.session.completed",
    } as never)
    .single();

  if (fulfillmentError || !fulfillment) {
    throw new Error(
      fulfillmentError?.message ??
        "Nie udało się atomowo zapisać zamówienia i dostępu do biblioteki.",
    );
  }

  const result = await getExistingFulfillmentResult(supabase, session.id);

  if (!result) {
    throw new Error(
      "Zamówienie zostało zapisane, ale nie udało się odczytać jego szczegółów.",
    );
  }

  if (result.status === "refunded") {
    return result;
  }

  // Attribution enrichment cannot roll back a settled order or library access.
  const fbclid = session.metadata?.fbclid;
  if (fbclid && fbclid.length <= 500 && /^[\w-]+$/.test(fbclid)) {
    try {
      const { error } = await supabase.from("orders")
        .update({ fbclid })
        .eq("id", result.orderId)
        .is("fbclid", null);
      if (error) console.warn("[fulfillment] fbclid update failed", error.code);
    } catch {
      console.warn("[fulfillment] fbclid update failed");
    }
  }

  // The database transaction already grants access. This extra pass provisions
  // the optional per-user storage copy without putting paid access at risk.
  try {
    await ensureLibraryAccess(
      supabase,
      result.userId,
      result.orderId,
      result.items,
    );
  } catch (error) {
    console.warn("[fulfillment] library instance provisioning failed", error);
  }

  // The outbox key makes this safe on every webhook retry. If the original
  // provider call failed, a repeated Stripe event can now recover the e-mail.
  const customerName = await getCustomerName(supabase, userId);
  await sendOrderConfirmationEmail(result, customerName);

  // Webhook retries and a simultaneous success-page fallback must not repeat
  // coupon, gift, or affiliate side effects.
  if (!fulfillment.was_created) return result;

  await recordCouponRedemption({
    code: couponCode,
    orderId: result.orderId,
    userId,
    stripeCheckoutSessionId: session.id,
    discountAmount: getSessionMetadataAmount(
      session.metadata,
      "coupon_discount_amount",
    ),
  });

  // Mark a redeemed voucher: if the buyer applied one, the checkout API
  // attached its id to the session metadata. Done before affiliate logic
  // because it's part of the actual purchase, not analytics.
  const giftCodeId = session.metadata?.gift_code_id;
  if (giftCodeId) {
    try {
      await markGiftCodeRedeemed({
        giftCodeId,
        orderId: result.orderId,
        userId,
      });
    } catch (error) {
      console.warn("[fulfillment] gift code redemption failed", error);
    }
  }

  // Affiliate attribution: if checkout metadata carries a code that
  // matches an active affiliate, log a referral row for admin review.
  // Best-effort — failure here logs but never rolls back the purchase.
  const affiliateRef = session.metadata?.affiliate_ref;
  if (affiliateRef) {
    try {
      const { data: affiliate } = await supabase
        .from("affiliates")
        .select("id, percent_commission, is_active")
        .eq("code", affiliateRef)
        .maybeSingle();
      if (affiliate?.is_active) {
        const commission = Math.round(
          result.total * Number(affiliate.percent_commission),
        ) / 100;
        // Skip if we somehow already logged this order (idempotency).
        const { data: existing } = await supabase
          .from("affiliate_referrals")
          .select("id")
          .eq("order_id", result.orderId)
          .maybeSingle();
        if (!existing) {
          await supabase.from("affiliate_referrals").insert({
            affiliate_id: affiliate.id,
            order_id: result.orderId,
            customer_email: result.email,
            gross_amount: result.total,
            commission,
            original_gross_amount: result.total,
            original_commission: commission,
            status: "pending",
          });
        }
      }
    } catch (error) {
      console.warn("[fulfillment] affiliate referral failed", error);
    }
  }

  return result;
}
