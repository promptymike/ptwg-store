import { isCheckoutSettled } from "@/lib/checkout-amounts";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { handleProWebhook } from "@/lib/finance-pro/webhook";

import { sendEmail } from "@/lib/email/client";
import { renderPaymentFailedEmail } from "@/lib/email/templates";
import { env, getMissingStripeWebhookEnv } from "@/lib/env";
import { getStripeServerClient } from "@/lib/stripe";
import { fulfillCheckoutSession } from "@/lib/stripe/fulfillment";
import { fulfillGiftPurchase } from "@/lib/stripe/gift-fulfillment";
import { reconcileStripeRefund } from "@/lib/stripe/refunds";
import { getCanonicalUrl } from "@/lib/seo";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const startedAt = Date.now();
  const requestId = request.headers.get("x-vercel-id") ?? "local";
  const missingEnv = getMissingStripeWebhookEnv();

  if (missingEnv.length > 0) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "stripe_webhook_configuration_missing",
        requestId,
        missingCount: missingEnv.length,
      }),
    );
    return NextResponse.json(
      {
        message: "Webhook płatności jest chwilowo niedostępny.",
      },
      { status: 500 },
    );
  }

  const stripe = getStripeServerClient();

  if (!stripe || !env.stripeWebhookSecret) {
    return NextResponse.json(
      { message: "Nie udało się zainicjalizować webhooka Stripe." },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { message: "Brakuje nagłówka stripe-signature." },
      { status: 400 },
    );
  }

  const payload = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      payload,
      signature,
      env.stripeWebhookSecret,
    );
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: "warn",
        message: "stripe_webhook_signature_invalid",
        requestId,
        error: error instanceof Error ? error.name : "SignatureVerificationError",
        durationMs: Date.now() - startedAt,
      }),
    );
    return NextResponse.json(
      {
        message: "Nie udało się zweryfikować podpisu webhooka.",
      },
      { status: 400 },
    );
  }

  try {
    if (await handleProWebhook(event)) return NextResponse.json({received:true,flow:"finance_pro"});
  } catch {
    return NextResponse.json({error:"Nie udało się zaktualizować abonamentu."},{status:500});
  }

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;

    // Delayed methods can emit checkout.session.completed before the money
    // settles. Also accept a completed zero-total Session covered by a voucher.
    if (!isCheckoutSettled(session)) {
      console.info(
        JSON.stringify({
          level: "info",
          message: "stripe_webhook_payment_pending",
          requestId,
          eventId: event.id,
          eventType: event.type,
          sessionId: session.id,
          paymentStatus: session.payment_status,
          durationMs: Date.now() - startedAt,
        }),
      );
      return NextResponse.json({
        received: true,
        fulfillment: "awaiting_payment",
      });
    }

    try {
      // Two product flows live behind the same webhook: regular ebook /
      // bundle purchases and gift voucher purchases. The voucher flow
      // doesn't create an order, so we branch on metadata.kind.
      if (session.metadata?.kind === "gift_voucher") {
        const gift = await fulfillGiftPurchase(session.id);
        console.info(
          JSON.stringify({
            level: "info",
            message: "stripe_webhook_gift_fulfilled",
            requestId,
            eventId: event.id,
            eventType: event.type,
            sessionId: session.id,
            giftCodeId: gift.giftCodeId,
            durationMs: Date.now() - startedAt,
          }),
        );
      } else {
        const order = await fulfillCheckoutSession(session.id, {
          eventId: event.id,
          eventType: event.type,
        });
        console.info(
          JSON.stringify({
            level: "info",
            message: "stripe_webhook_order_fulfilled",
            requestId,
            eventId: event.id,
            eventType: event.type,
            sessionId: session.id,
            orderId: order.orderId,
            userId: order.userId,
            itemCount: order.items.length,
            durationMs: Date.now() - startedAt,
          }),
        );
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          level: "error",
          message: "stripe_webhook_fulfillment_failed",
          requestId,
          eventId: event.id,
          eventType: event.type,
          sessionId: session.id,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          durationMs: Date.now() - startedAt,
        }),
      );
      return NextResponse.json(
        {
          message:
            error instanceof Error
              ? error.message
              : "Nie udało się zrealizować zamówienia.",
        },
        { status: 500 },
      );
    }
  }

  if (event.type === "checkout.session.async_payment_failed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const email =
      session.customer_details?.email ??
      session.customer_email ??
      session.metadata?.user_email;
    if (email) {
      const message = renderPaymentFailedEmail({
        retryUrl: getCanonicalUrl("/koszyk"),
      });
      await sendEmail({
        to: email,
        subject: message.subject,
        html: message.html,
        text: message.text,
        tags: [{ name: "type", value: "payment-failed" }],
        messageKey: `payment-failed:${session.id}`,
        messageType: "payment-failed",
        recipientUserId: session.metadata?.user_id ?? null,
      });
    }
    console.warn(
      JSON.stringify({
        level: "warn",
        message: "stripe_async_payment_failed",
        eventId: event.id,
        sessionId: session.id,
      }),
    );
  }

  if (
    event.type === "charge.dispute.created" ||
    event.type === "charge.dispute.closed"
  ) {
    const dispute = event.data.object as Stripe.Dispute;
    const paymentIntentId =
      typeof dispute.payment_intent === "string"
        ? dispute.payment_intent
        : dispute.payment_intent?.id;
    const supabase = createSupabaseAdminClient();
    if (paymentIntentId && supabase) {
      await supabase
        .from("orders")
        .update({
          stripe_dispute_id: dispute.id,
          dispute_status: dispute.status,
          disputed_at:
            event.type === "charge.dispute.created"
              ? new Date(dispute.created * 1000).toISOString()
              : undefined,
          dispute_resolved_at:
            event.type === "charge.dispute.closed"
              ? new Date().toISOString()
              : undefined,
        })
        .eq("stripe_payment_intent_id", paymentIntentId);
    }
  }

  if (event.type === "refund.created" || event.type === "refund.updated") {
    const refund = event.data.object as Stripe.Refund;

    try {
      const result = await reconcileStripeRefund(refund, {
        eventId: event.id,
        eventType: event.type,
      });
      console.info(
        JSON.stringify({
          level: "info",
          message: "stripe_webhook_refund_reconciled",
          requestId,
          eventId: event.id,
          eventType: event.type,
          refundId: refund.id,
          state: result.state,
          orderId: result.orderId,
          revokedItemCount: result.revokedItemCount,
          durationMs: Date.now() - startedAt,
        }),
      );
    } catch (error) {
      console.error(
        JSON.stringify({
          level: "error",
          message: "stripe_webhook_refund_failed",
          requestId,
          eventId: event.id,
          eventType: event.type,
          refundId: refund.id,
          error: error instanceof Error ? error.message : String(error),
          durationMs: Date.now() - startedAt,
        }),
      );
      return NextResponse.json(
        { message: "Nie udało się zsynchronizować refundu." },
        { status: 500 },
      );
    }
  }

  console.info(
    JSON.stringify({
      level: "info",
      message: "stripe_webhook_acknowledged",
      requestId,
      eventId: event.id,
      eventType: event.type,
      durationMs: Date.now() - startedAt,
    }),
  );
  return NextResponse.json({ received: true });
}
