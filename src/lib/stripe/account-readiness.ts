import "server-only";

import type Stripe from "stripe";

import { env } from "@/lib/env";
import { getStripeServerClient } from "@/lib/stripe";

export type StripeAccountReadiness = {
  checked: boolean;
  ready: boolean;
  accountId: string | null;
  accountIdMatches: boolean;
  liveMode: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  disabledReason: string | null;
  currentlyDue: string[];
  pastDue: string[];
  pendingVerification: string[];
};

let cached:
  | {
      expiresAt: number;
      value: StripeAccountReadiness;
    }
  | undefined;
let pending: Promise<StripeAccountReadiness> | undefined;

function unavailableReadiness(): StripeAccountReadiness {
  return {
    checked: false,
    ready: false,
    accountId: null,
    accountIdMatches: false,
    liveMode: false,
    chargesEnabled: false,
    payoutsEnabled: false,
    detailsSubmitted: false,
    disabledReason: "account_check_failed",
    currentlyDue: [],
    pastDue: [],
    pendingVerification: [],
  };
}

async function retrieveReadiness(): Promise<StripeAccountReadiness> {
  const stripe = getStripeServerClient();
  if (!stripe || !env.stripeSecretKey) return unavailableReadiness();

  try {
    const retrieveCurrentAccount = stripe.accounts.retrieve.bind(
      stripe.accounts,
    ) as unknown as () => Promise<Stripe.Response<Stripe.Account>>;
    const account = await retrieveCurrentAccount();
    const liveMode =
      env.stripeSecretKey.startsWith("sk_live_") ||
      env.stripeSecretKey.startsWith("rk_live_");
    const accountIdMatches =
      !env.stripeAccountId || account.id === env.stripeAccountId;
    const productionReady =
      process.env.VERCEL_ENV !== "production" ||
      (liveMode && Boolean(env.stripeAccountId));

    return {
      checked: true,
      ready:
        productionReady &&
        accountIdMatches &&
        account.charges_enabled &&
        account.details_submitted,
      accountId: account.id,
      accountIdMatches,
      liveMode,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
      disabledReason: account.requirements?.disabled_reason ?? null,
      currentlyDue: account.requirements?.currently_due ?? [],
      pastDue: account.requirements?.past_due ?? [],
      pendingVerification: account.requirements?.pending_verification ?? [],
    };
  } catch {
    return unavailableReadiness();
  }
}

export async function getStripeAccountReadiness(options?: {
  forceRefresh?: boolean;
}) {
  const now = Date.now();
  if (!options?.forceRefresh && cached && cached.expiresAt > now) {
    return cached.value;
  }
  if (!options?.forceRefresh && pending) return pending;

  pending = retrieveReadiness();
  const value = await pending;
  pending = undefined;
  cached = {
    value,
    expiresAt: now + (value.checked ? 5 * 60_000 : 60_000),
  };
  return value;
}
