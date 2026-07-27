import { NextResponse } from "next/server";

import { env, getMissingStripeCheckoutEnv } from "@/lib/env";
import { hasCompleteSellerIdentity } from "@/lib/legal-readiness";
import {
  PURCHASES_ENABLED,
  PURCHASES_UNAVAILABLE_MESSAGE,
} from "@/lib/purchase-availability";
import { isCurrentUserAdmin } from "@/lib/session";
import { getStripeAccountReadiness } from "@/lib/stripe/account-readiness";
import { getStripeCatalogMappingStatus } from "@/lib/stripe/catalog-sync";
import { getSiteSettingsSnapshot } from "@/lib/supabase/store";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Diagnostic endpoint for the checkout flow. Public clients get a
 * minimal `{ ready, purchasesEnabled, message? }` payload. Dev builds and admins
 * additionally receive the list of missing env vars so QA can see why
 * the checkout is gated without exposing the list to random visitors.
 */
export async function GET() {
  const missing = getMissingStripeCheckoutEnv();
  const [siteSettings, catalog, account] = await Promise.all([
    getSiteSettingsSnapshot(),
    getStripeCatalogMappingStatus(),
    getStripeAccountReadiness(),
  ]);
  const sellerIdentityConfigured = hasCompleteSellerIdentity(siteSettings);
  const publishable = env.stripePublishableKey ?? "";
  const secret = env.stripeSecretKey ?? "";
  const testMode =
    publishable.startsWith("pk_test_") ||
    secret.startsWith("sk_test_") ||
    secret.startsWith("rk_test_");
  const liveMode =
    publishable.startsWith("pk_live_") &&
    (secret.startsWith("sk_live_") || secret.startsWith("rk_live_"));
  const webhookConfigured = Boolean(env.stripeWebhookSecret);
  const accountPinned = Boolean(env.stripeAccountId);
  const ready =
    PURCHASES_ENABLED &&
    missing.length === 0 &&
    sellerIdentityConfigured &&
    catalog.ready &&
    webhookConfigured &&
    account.ready &&
    (isDev || (liveMode && accountPinned));

  let revealDetails = isDev;

  if (!revealDetails) {
    try {
      revealDetails = await isCurrentUserAdmin();
    } catch {
      revealDetails = false;
    }
  }

  const publicStatus = {
    ready,
    purchasesEnabled: PURCHASES_ENABLED,
    message: ready
      ? undefined
      : !PURCHASES_ENABLED
        ? PURCHASES_UNAVAILABLE_MESSAGE
        : "Płatności są chwilowo niedostępne.",
  };

  if (!revealDetails) {
    return NextResponse.json(publicStatus);
  }

  return NextResponse.json({
    ...publicStatus,
    diagnostics: {
      testMode,
      liveMode,
      siteUrl: env.siteUrl ?? null,
      missing,
      webhookConfigured,
      accountPinned,
      accountReady: account.ready,
      sellerIdentityConfigured,
      catalogReady: catalog.ready,
      catalog,
    },
  });
}
