import { NextResponse } from "next/server";

import { env } from "@/lib/env";
import { getStripeServerClient } from "@/lib/stripe";
import { fulfillCheckoutSession } from "@/lib/stripe/fulfillment";
import { fulfillGiftPurchase } from "@/lib/stripe/gift-fulfillment";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const LOOKBACK_SECONDS = 7 * 24 * 60 * 60;
const MAX_SESSIONS_PER_RUN = 500;

function unauthorized() {
  return NextResponse.json(
    { ok: false, error: "unauthorized" },
    { status: 401 },
  );
}

async function handleCron(request: Request) {
  const startedAt = Date.now();
  const expected = env.cronSecret;
  if (!expected) {
    return NextResponse.json(
      { ok: false, error: "cron_secret_missing" },
      { status: 503 },
    );
  }

  if ((request.headers.get("authorization") ?? "") !== `Bearer ${expected}`) {
    return unauthorized();
  }

  const stripe = getStripeServerClient();
  const supabase = createSupabaseAdminClient();
  if (!stripe || !supabase) {
    return NextResponse.json(
      { ok: false, error: "fulfillment_configuration_missing" },
      { status: 503 },
    );
  }

  const paidSessions = [];
  const createdAfter = Math.floor(Date.now() / 1000) - LOOKBACK_SECONDS;

  for await (const session of stripe.checkout.sessions.list({
    status: "complete",
    created: { gte: createdAfter },
    limit: 100,
  })) {
    if (session.payment_status === "paid") {
      paidSessions.push(session);
    }
    if (paidSessions.length >= MAX_SESSIONS_PER_RUN) break;
  }

  if (paidSessions.length === 0) {
    return NextResponse.json({
      ok: true,
      checked: 0,
      repaired: 0,
      failed: 0,
      durationMs: Date.now() - startedAt,
    });
  }

  const sessionIds = paidSessions.map((session) => session.id);
  const [{ data: orders }, { data: giftCodes }] = await Promise.all([
    supabase
      .from("orders")
      .select("stripe_checkout_session_id")
      .in("stripe_checkout_session_id", sessionIds),
    supabase
      .from("gift_codes")
      .select("stripe_checkout_session_id")
      .in("stripe_checkout_session_id", sessionIds),
  ]);
  const fulfilledIds = new Set(
    [...(orders ?? []), ...(giftCodes ?? [])]
      .map((row) => row.stripe_checkout_session_id)
      .filter((value): value is string => Boolean(value)),
  );
  const missingSessions = paidSessions.filter(
    (session) => !fulfilledIds.has(session.id),
  );

  let repaired = 0;
  const failures: Array<{ sessionId: string; message: string }> = [];

  for (const session of missingSessions) {
    try {
      if (session.metadata?.kind === "gift_voucher") {
        await fulfillGiftPurchase(session.id);
      } else {
        await fulfillCheckoutSession(session.id, {
          eventType: "reconciliation.paid_checkout",
        });
      }
      repaired += 1;
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "stripe_reconciliation_repaired",
          sessionId: session.id,
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ sessionId: session.id, message });
      console.error(
        JSON.stringify({
          level: "error",
          message: "stripe_reconciliation_failed",
          sessionId: session.id,
          error: message,
        }),
      );
    }
  }

  const payload = {
    ok: failures.length === 0,
    checked: paidSessions.length,
    missing: missingSessions.length,
    repaired,
    failed: failures.length,
    failures: failures.slice(0, 20),
    durationMs: Date.now() - startedAt,
  };

  return NextResponse.json(payload, {
    status: failures.length > 0 ? 500 : 200,
  });
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
