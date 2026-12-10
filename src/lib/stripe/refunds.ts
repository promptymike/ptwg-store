import "server-only";

import type Stripe from "stripe";

import { sendEmail } from "@/lib/email/client";
import { renderRefundConfirmationEmail } from "@/lib/email/templates";
import { formatOrderNumber } from "@/lib/format";
import { getCanonicalUrl } from "@/lib/seo";
import { getStripeServerClient } from "@/lib/stripe";
import {
  isFullyRefunded,
  toStoredCurrencyAmount,
} from "@/lib/stripe/refund-policy";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

type RefundReconciliationOptions = {
  eventId?: string;
  eventType?: string;
};

export type RefundReconciliationResult = {
  state: "pending" | "unmatched" | "partial" | "full";
  refundId: string;
  orderId: string | null;
  revokedItemCount: number;
};

function expandableId(
  value:
    | string
    | { id: string }
    | null
    | undefined,
) {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

export async function reconcileStripeRefund(
  refund: Stripe.Refund,
  options: RefundReconciliationOptions = {},
): Promise<RefundReconciliationResult> {
  if (refund.status !== "succeeded") {
    return {
      state: "pending",
      refundId: refund.id,
      orderId: null,
      revokedItemCount: 0,
    };
  }

  const stripe = getStripeServerClient();
  const supabase = createSupabaseAdminClient();
  if (!stripe || !supabase) {
    throw new Error("Brakuje konfiguracji Stripe lub Supabase dla refundu.");
  }

  const chargeId = expandableId(refund.charge);
  if (!chargeId) {
    throw new Error(`Refund ${refund.id} nie ma powiązanego obciążenia.`);
  }

  const charge = await stripe.charges.retrieve(chargeId);
  const paymentIntentId =
    expandableId(refund.payment_intent) ??
    expandableId(charge.payment_intent);
  if (!paymentIntentId) {
    throw new Error(`Refund ${refund.id} nie ma PaymentIntent.`);
  }

  const fullyRefunded = isFullyRefunded(
    charge.amount,
    charge.amount_refunded,
  );
  const refundedAt = new Date(refund.created * 1000).toISOString();
  const reason =
    refund.metadata?.admin_note?.trim() ||
    refund.reason ||
    (fullyRefunded ? "full_refund" : "partial_refund");

  const { data, error } = await supabase
    .rpc("apply_stripe_refund_exact", {
      p_payment_intent_id: paymentIntentId,
      p_refund_id: refund.id,
      // This versioned RPC accepts cumulative Stripe cents and converts
      // them to PLN once, retaining grosze during a rolling deployment.
      p_refund_amount: charge.amount_refunded,
      p_refund_reason: reason.slice(0, 500),
      p_refunded_at: refundedAt,
      p_fully_refunded: fullyRefunded,
      p_event_id: options.eventId ?? null,
      p_event_type: options.eventType ?? "refund.created",
    } as never)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    if (fullyRefunded) {
      const { error: giftError } = await supabase
        .from("gift_codes")
        .update({ status: "refunded" })
        .eq("stripe_payment_intent_id", paymentIntentId)
        .neq("status", "redeemed");
      if (giftError) {
        throw new Error(giftError.message);
      }
    }

    return {
      state: "unmatched",
      refundId: refund.id,
      orderId: null,
      revokedItemCount: 0,
    };
  }

  const revokedPaths = data.revoked_instance_paths ?? [];
  if (revokedPaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from("product-files")
      .remove(revokedPaths);
    if (storageError) {
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "stripe_refund_storage_cleanup_failed",
          refundId: refund.id,
          orderId: data.order_id,
          pathCount: revokedPaths.length,
          error: storageError.message,
        }),
      );
    }
  }

  const { data: order } = await supabase
    .from("orders")
    .select("email, user_id, created_at, refund_amount")
    .eq("id", data.order_id)
    .maybeSingle();
  if (order?.email) {
    const message = renderRefundConfirmationEmail({
      orderNumber: formatOrderNumber(data.order_id, order.created_at),
      amount: order.refund_amount ?? toStoredCurrencyAmount(charge.amount_refunded),
      fullyRefunded,
      ordersUrl: getCanonicalUrl(`/konto/zamowienia/${data.order_id}`),
    });
    await sendEmail({
      to: order.email,
      subject: message.subject,
      html: message.html,
      text: message.text,
      tags: [
        { name: "type", value: "refund-confirmation" },
        { name: "order_id", value: data.order_id },
      ],
      messageKey: `refund-confirmation:${refund.id}:${fullyRefunded ? "full" : "partial"}`,
      messageType: "refund-confirmation",
      recipientUserId: order.user_id,
      orderId: data.order_id,
    });
  }

  return {
    state: fullyRefunded ? "full" : "partial",
    refundId: refund.id,
    orderId: data.order_id,
    revokedItemCount: data.revoked_item_count,
  };
}
