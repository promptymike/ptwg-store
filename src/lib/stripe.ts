import "server-only";

import { randomBytes } from "node:crypto";

import Stripe from "stripe";

import { env } from "@/lib/env";

let stripeClient: Stripe | null | undefined;
const LETTERS = "abcdefghijklmnopqrstuvwxyz";

export function getStripeServerClient() {
  if (!env.stripeSecretKey) {
    return null;
  }

  if (!stripeClient) {
    stripeClient = new Stripe(env.stripeSecretKey, {
      apiVersion: "2026-06-24.dahlia",
      typescript: true,
    });
  }

  return stripeClient;
}

export function createCheckoutIntegrationIdentifier(
  flow: "cart" | "bundle" | "gift",
) {
  const suffix = Array.from(randomBytes(8), (byte) => {
    return LETTERS[byte % LETTERS.length];
  }).join("");

  return `templify_${flow}_${suffix}`;
}
