import Stripe from "stripe";

const sk = process.env.STRIPE_SECRET_KEY;
if (!sk) {
  throw new Error(
    "STRIPE_SECRET_KEY is missing. Run with `vercel env run -- node scripts/stripe-webhook-setup.mjs ensure` or Node's `--env-file` flag.",
  );
}

const stripe = new Stripe(sk);
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "https://templify.pl";
const target = `${siteUrl.replace(/\/+$/, "")}/api/stripe/webhook`;
const events = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "refund.created",
  "refund.updated",
  "charge.dispute.created",
  "charge.dispute.closed",
];

const action = process.argv[2] ?? "list";
const account = await stripe.accounts.retrieve();
const expectedAccount = process.env.STRIPE_ACCOUNT_ID;
if (expectedAccount && account.id !== expectedAccount) {
  throw new Error(
    `Stripe account mismatch: key belongs to ${account.id}, expected ${expectedAccount}.`,
  );
}
if (
  target === "https://templify.pl/api/stripe/webhook" &&
  !sk.startsWith("sk_live_")
) {
  throw new Error("Refusing to configure templify.pl with a Stripe test key.");
}

if (action === "list") {
  const list = await stripe.webhookEndpoints.list({ limit: 100 });
  console.log(`Existing endpoints (${list.data.length}):`);
  for (const w of list.data) {
    console.log(
      `- ${w.id} url=${w.url} status=${w.status} events=${(w.enabled_events ?? []).join(",")}`,
    );
  }
} else if (action === "ensure") {
  const list = await stripe.webhookEndpoints.list({ limit: 100 });
  const match = list.data.find((w) => w.url === target);
  if (match) {
    console.log(`Already exists: ${match.id} (status=${match.status})`);
    const configured = new Set(match.enabled_events ?? []);
    const acceptsAll = configured.has("*");
    const missing = events.filter(
      (event) => !acceptsAll && !configured.has(event),
    );
    if (missing.length > 0) {
      const merged = [...configured, ...missing];
      console.log("Adding missing events:", missing);
      const updated = await stripe.webhookEndpoints.update(match.id, {
        enabled_events: merged,
      });
      console.log(`Updated. status=${updated.status}`);
    } else {
      console.log("All required events are already configured.");
    }
    console.log(
      "NOTE: secret cannot be re-read from API — keep your existing STRIPE_WEBHOOK_SECRET.",
    );
  } else {
    const created = await stripe.webhookEndpoints.create({
      url: target,
      enabled_events: events,
      description: "Templify storefront — fulfills paid orders",
    });
    console.log(`Created: ${created.id}`);
    console.log(`SECRET: ${created.secret}`);
  }
} else {
  console.error("Usage: node scripts/stripe-webhook-setup.mjs list|ensure");
  process.exit(1);
}
