import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import Stripe from "stripe";

const require = createRequire(import.meta.url);

// Compile the selected application modules and inject only their service
// dependencies. The handler, Stripe signature check and fulfillment run as written.
function loadSource(path, dependencies = {}) {
  const source = readFileSync(new URL("../../" + path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const result = { exports: {} };
  const requireDependency = (name) =>
    Object.hasOwn(dependencies, name) ? dependencies[name] : require(name);
  new Function("require", "module", "exports", outputText)(
    requireDependency, result, result.exports,
  );
  return result.exports;
}

test("Stripe webhook forwards consent-independent UTM and optional click ID to the order write", async () => {
  const stripe = new Stripe("sk_test_webhook_attribution_fixture");
  const secret = "whsec_webhook_attribution_fixture";
  const amounts = loadSource("src/lib/checkout-amounts.ts");
  const now = new Date().toISOString();
  const product = { product_id: "planer-finansow", product_name: "Planer Finansów", quantity: 1, unit_price: 69 };
  const buildLine = { description: product.product_name, quantity: 1, price: {
    unit_amount: 6900, product: { metadata: { product_id: product.product_id } },
  } };

  for (const fbclid of [undefined, "QA_click_ID"]) {
    const metadata = { utm_campaign: "r2_test", utm_content: "test_utm", ...(fbclid && { fbclid }) };
    const session = {
      id: "cs_test_attribution", status: "complete", payment_status: "paid",
      amount_total: 6900, currency: "pln", client_reference_id: "test-buyer",
      customer_email: "buyer@example.test", metadata,
    };
    let row = null;
    let enrichment = 0;
    const db = {
      rpc(name, args) {
        assert.equal(name, "fulfill_stripe_checkout_order_exact");
        assert.equal(args.p_event_id, "evt_attribution_fixture");
        assert.equal(args.p_stripe_checkout_session_id, session.id);
        row = {
          id: "order-fixture", status: "fulfilled", user_id: args.p_user_id, email: args.p_email,
          stripe_checkout_session_id: args.p_stripe_checkout_session_id, created_at: now,
          total: args.p_total, subtotal: args.p_subtotal, order_items: args.p_items,
          utm_campaign: args.p_utm_campaign, utm_content: args.p_utm_content, fbclid: null,
        };
        return { single: async () => ({ data: { was_created: true }, error: null }) };
      },
      from(table) {
        switch (table) {
          case "orders": return {
            select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }),
            update: (values) => ({ eq: (idField, id) => ({ is: async (column, condition) => {
              assert.equal(idField, "id");
              assert.equal(id, row.id);
              assert.equal(column, "fbclid");
              assert.equal(condition, null);
              row.fbclid = values.fbclid;
              enrichment += 1;
              return { error: null };
            } }) }),
          };
          case "library_items": return {
            select: () => ({ eq: () => ({ in: async () => ({ data: [], error: null }) }) }),
            upsert: async () => ({ error: null }),
          };
          case "products": return { select: () => ({ in: async () => ({ data: [] }) }) };
          case "profiles": return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) };
          default: throw Error("Unexpected table " + table);
        }
      },
    };
    const boundaries = {
      "server-only": {},
      "@/lib/checkout-amounts": amounts,
      "@/lib/stripe": { getStripeServerClient: () => ({
        webhooks: stripe.webhooks,
        checkout: { sessions: {
          retrieve: async (id) => { assert.equal(id, session.id); return session; },
          listLineItems: async () => ({ data: [buildLine] }),
        } },
      }) },
      "@/lib/supabase/server": { createSupabaseAdminClient: () => db },
      "@/lib/email/client": { sendEmail: async () => ({ success: true }) },
      "@/lib/email/templates": { renderOrderConfirmationEmail: () => ({}) },
      "@/lib/seo": { getCanonicalUrl: (path) => "https://templify.example" + path },
      "@/lib/coupons": { recordCouponRedemption: async () => {} },
      "@/lib/format": { formatOrderNumber: () => "TEST" },
      "@/lib/gift-codes": {},
      "@/lib/supabase/storage": {},
    };
    const fulfillment = loadSource("src/lib/stripe/fulfillment.ts", boundaries);
    const { POST } = loadSource("src/app/api/stripe/webhook/route.ts", {
      ...boundaries,
      "@/lib/env": { env: { stripeWebhookSecret: secret }, getMissingStripeWebhookEnv: () => [] },
      "@/lib/stripe/fulfillment": fulfillment,
      "@/lib/stripe/gift-fulfillment": {},
      "@/lib/stripe/refunds": {},
      "@/lib/finance-pro/webhook": { handleProWebhook: async () => false },
    });

    const payload = JSON.stringify({
      id: "evt_attribution_fixture",
      type: "checkout.session.completed",
      data: { object: session },
    });
    const response = await POST(new Request("https://templify.example/api/stripe/webhook", {
      method: "POST",
      body: payload,
      headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret }) },
    }));

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { received: true });
    assert.equal(row.utm_campaign, "r2_test");
    assert.equal(row.utm_content, "test_utm");
    assert.equal(row.fbclid, fbclid ?? null);
    assert.equal(enrichment, fbclid ? 1 : 0);
  }
});
