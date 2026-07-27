import "server-only";

import type Stripe from "stripe";

import { env } from "@/lib/env";
import { getStripeServerClient } from "@/lib/stripe";
import { getStripeAccountReadiness } from "@/lib/stripe/account-readiness";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const REQUIRED_WEBHOOK_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "refund.created",
  "refund.updated",
  "charge.dispute.created",
  "charge.dispute.closed",
];

const LEGACY_PRODUCT_NAMES = new Map([
  [
    normalizeName("Kompendium Pracownika — UoP vs Umowa Zlecenia"),
    "kompendium-wiedzy-pracownika",
  ],
]);

type CatalogSourceItem = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  stripe_product_id: string | null;
  stripe_price_id: string | null;
  kind: "product" | "bundle";
};

type CatalogSyncItemResult = {
  id: string;
  slug: string;
  kind: CatalogSourceItem["kind"];
  stripeProductId: string;
  stripePriceId: string;
  productAction: "created" | "reused";
  priceAction: "created" | "reused";
};

export type StripeCatalogMappingStatus = {
  ready: boolean;
  products: { total: number; mapped: number };
  bundles: { total: number; mapped: number };
};

export type StripeCatalogSyncResult = {
  account: {
    id: string;
    chargesEnabled: boolean;
    payoutsEnabled: boolean;
    detailsSubmitted: boolean;
    liveMode: boolean;
    disabledReason: string | null;
    currentlyDue: string[];
    pastDue: string[];
    pendingVerification: string[];
  };
  catalog: {
    total: number;
    createdProducts: number;
    createdPrices: number;
    items: CatalogSyncItemResult[];
  };
  webhook: {
    found: boolean;
    id: string | null;
    status: string | null;
    requiredEventsConfigured: boolean;
    created: boolean;
    signingSecret?: string;
  };
};

function normalizeName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pl")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function defaultPriceId(product: Stripe.Product) {
  if (typeof product.default_price === "string") return product.default_price;
  return product.default_price?.id ?? null;
}

async function listAllStripeProducts(stripe: Stripe) {
  const products: Stripe.Product[] = [];
  let startingAfter: string | undefined;

  do {
    const page = await stripe.products.list({
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    products.push(...page.data);
    startingAfter = page.has_more ? page.data.at(-1)?.id : undefined;
  } while (startingAfter);

  return products;
}

function findStripeProduct(
  item: CatalogSourceItem,
  products: Stripe.Product[],
  usedProductIds: Set<string>,
) {
  const byStoredId = item.stripe_product_id
    ? products.find((product) => product.id === item.stripe_product_id)
    : null;
  if (byStoredId && !usedProductIds.has(byStoredId.id)) return byStoredId;

  const idMetadataKey = item.kind === "product" ? "product_id" : "bundle_id";
  const slugMetadataKey =
    item.kind === "product" ? "product_slug" : "bundle_slug";
  const byMetadata = products.find(
    (product) =>
      !usedProductIds.has(product.id) &&
      (product.metadata[idMetadataKey] === item.id ||
        product.metadata[`templify_${idMetadataKey}`] === item.id ||
        product.metadata[slugMetadataKey] === item.slug),
  );
  if (byMetadata) return byMetadata;

  const expectedName = normalizeName(item.name);
  return products.find((product) => {
    if (usedProductIds.has(product.id)) return false;
    const normalized = normalizeName(product.name);
    if (normalized === expectedName) return true;
    return (
      item.kind === "product" &&
      LEGACY_PRODUCT_NAMES.get(normalized) === item.slug
    );
  });
}

async function ensureStripePrice(
  stripe: Stripe,
  item: CatalogSourceItem,
  product: Stripe.Product,
) {
  const amount = item.price * 100;
  const prices = await stripe.prices.list({
    product: product.id,
    active: true,
    limit: 100,
  });
  const matchingPrice = prices.data.find(
    (price) =>
      price.type === "one_time" &&
      price.currency === "pln" &&
      price.unit_amount === amount,
  );

  if (matchingPrice) {
    if (defaultPriceId(product) !== matchingPrice.id) {
      await stripe.products.update(product.id, {
        default_price: matchingPrice.id,
      });
    }
    return { price: matchingPrice, action: "reused" as const };
  }

  const price = await stripe.prices.create(
    {
      product: product.id,
      currency: "pln",
      unit_amount: amount,
      metadata: {
        templify_managed: "true",
        templify_kind: item.kind,
        [`${item.kind}_id`]: item.id,
        [`${item.kind}_slug`]: item.slug,
      },
    },
    {
      idempotencyKey: `templify-${item.kind}-price-${item.id}-${amount}`,
    },
  );

  await stripe.products.update(product.id, { default_price: price.id });
  return { price, action: "created" as const };
}

async function mapCatalogItem(
  stripe: Stripe,
  item: CatalogSourceItem,
  products: Stripe.Product[],
  usedProductIds: Set<string>,
) {
  const idMetadataKey = item.kind === "product" ? "product_id" : "bundle_id";
  const slugMetadataKey =
    item.kind === "product" ? "product_slug" : "bundle_slug";
  let product = findStripeProduct(item, products, usedProductIds);
  let productAction: CatalogSyncItemResult["productAction"] = "reused";

  const productPayload: Stripe.ProductUpdateParams = {
    active: true,
    name: item.name.slice(0, 250),
    description: item.description.trim().slice(0, 500) || undefined,
    metadata: {
      templify_managed: "true",
      templify_kind: item.kind,
      [idMetadataKey]: item.id,
      [slugMetadataKey]: item.slug,
    },
  };

  if (product) {
    product = await stripe.products.update(product.id, productPayload);
  } else {
    productAction = "created";
    product = await stripe.products.create(
      productPayload as Stripe.ProductCreateParams,
      { idempotencyKey: `templify-${item.kind}-${item.id}` },
    );
    products.push(product);
  }
  usedProductIds.add(product.id);

  const { price, action: priceAction } = await ensureStripePrice(
    stripe,
    item,
    product,
  );

  const supabase = createSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase admin client is not configured.");
  const table = item.kind === "product" ? "products" : "bundles";
  const { error } = await supabase
    .from(table)
    .update({
      stripe_product_id: product.id,
      stripe_price_id: price.id,
    })
    .eq("id", item.id);
  if (error) {
    throw new Error(`Could not persist Stripe mapping for ${item.slug}.`);
  }

  return {
    id: item.id,
    slug: item.slug,
    kind: item.kind,
    stripeProductId: product.id,
    stripePriceId: price.id,
    productAction,
    priceAction,
  } satisfies CatalogSyncItemResult;
}

async function loadCatalogSourceItems() {
  const supabase = createSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase admin client is not configured.");

  const [productsResult, bundlesResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, slug, name, short_description, price, stripe_product_id, stripe_price_id",
      )
      .eq("status", "published")
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("bundles")
      .select(
        "id, slug, name, description, price, stripe_product_id, stripe_price_id",
      )
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  if (productsResult.error || bundlesResult.error) {
    throw new Error("Could not load the live Templify catalog.");
  }

  return [
    ...(productsResult.data ?? []).map(
      (product): CatalogSourceItem => ({
        id: product.id,
        slug: product.slug,
        name: product.name,
        description: product.short_description,
        price: product.price,
        stripe_product_id: product.stripe_product_id,
        stripe_price_id: product.stripe_price_id,
        kind: "product",
      }),
    ),
    ...(bundlesResult.data ?? []).map(
      (bundle): CatalogSourceItem => ({
        id: bundle.id,
        slug: bundle.slug,
        name: bundle.name,
        description: bundle.description,
        price: bundle.price,
        stripe_product_id: bundle.stripe_product_id,
        stripe_price_id: bundle.stripe_price_id,
        kind: "bundle",
      }),
    ),
  ];
}

async function ensureWebhook(stripe: Stripe, createIfMissing: boolean) {
  const targetUrl = `${env.siteUrl.replace(/\/+$/, "")}/api/stripe/webhook`;
  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
  let endpoint = endpoints.data.find(
    (candidate) => candidate.url.replace(/\/+$/, "") === targetUrl,
  );
  let created = false;
  let signingSecret: string | undefined;

  if (!endpoint && createIfMissing) {
    endpoint = await stripe.webhookEndpoints.create({
      url: targetUrl,
      description: "Templify production order fulfillment",
      enabled_events: REQUIRED_WEBHOOK_EVENTS,
    });
    created = true;
    signingSecret = endpoint.secret;
  } else if (endpoint) {
    const configured = new Set(endpoint.enabled_events);
    const acceptsAll = configured.has("*");
    const missingEvents = REQUIRED_WEBHOOK_EVENTS.filter(
      (event) => !acceptsAll && !configured.has(event),
    );
    if (missingEvents.length > 0) {
      endpoint = await stripe.webhookEndpoints.update(endpoint.id, {
        enabled_events: acceptsAll
          ? (["*"] as Stripe.WebhookEndpointCreateParams.EnabledEvent[])
          : ([...configured, ...missingEvents] as Stripe.WebhookEndpointCreateParams.EnabledEvent[]),
      });
    }
  }

  const configured = new Set(endpoint?.enabled_events ?? []);
  const acceptsAll = configured.has("*");
  return {
    found: Boolean(endpoint),
    id: endpoint?.id ?? null,
    status: endpoint?.status ?? null,
    requiredEventsConfigured:
      endpoint?.status === "enabled" &&
      REQUIRED_WEBHOOK_EVENTS.every(
        (event) => acceptsAll || configured.has(event),
      ),
    created,
    ...(signingSecret ? { signingSecret } : {}),
  };
}

export async function getStripeCatalogMappingStatus(): Promise<StripeCatalogMappingStatus> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return {
      ready: false,
      products: { total: 0, mapped: 0 },
      bundles: { total: 0, mapped: 0 },
    };
  }

  const [products, bundles] = await Promise.all([
    supabase
      .from("products")
      .select("stripe_product_id, stripe_price_id")
      .eq("status", "published")
      .eq("is_active", true),
    supabase
      .from("bundles")
      .select("stripe_product_id, stripe_price_id")
      .eq("is_active", true),
  ]);

  if (products.error || bundles.error) {
    return {
      ready: false,
      products: { total: 0, mapped: 0 },
      bundles: { total: 0, mapped: 0 },
    };
  }

  const productRows = products.data ?? [];
  const bundleRows = bundles.data ?? [];
  const mappedProducts = productRows.filter(
    (row) => row.stripe_product_id && row.stripe_price_id,
  ).length;
  const mappedBundles = bundleRows.filter(
    (row) => row.stripe_product_id && row.stripe_price_id,
  ).length;

  return {
    ready:
      productRows.length > 0 &&
      mappedProducts === productRows.length &&
      mappedBundles === bundleRows.length,
    products: { total: productRows.length, mapped: mappedProducts },
    bundles: { total: bundleRows.length, mapped: mappedBundles },
  };
}

export async function syncStripeCatalog(options?: {
  createWebhookIfMissing?: boolean;
}): Promise<StripeCatalogSyncResult> {
  const stripe = getStripeServerClient();
  if (!stripe || !env.stripeSecretKey) {
    throw new Error("Stripe is not configured.");
  }

  const account = await getStripeAccountReadiness({ forceRefresh: true });
  if (!account.checked) {
    throw new Error("Could not verify the Stripe account.");
  }
  if (process.env.VERCEL_ENV === "production" && !account.liveMode) {
    throw new Error("Production catalog sync requires a live Stripe key.");
  }
  if (!account.accountIdMatches) {
    throw new Error("Stripe key belongs to a different account.");
  }

  const [sourceItems, stripeProducts] = await Promise.all([
    loadCatalogSourceItems(),
    listAllStripeProducts(stripe),
  ]);
  const usedProductIds = new Set<string>();
  const items: CatalogSyncItemResult[] = [];
  const concurrency = 4;

  for (let index = 0; index < sourceItems.length; index += concurrency) {
    const batch = sourceItems.slice(index, index + concurrency);
    items.push(
      ...(await Promise.all(
        batch.map((item) =>
          mapCatalogItem(stripe, item, stripeProducts, usedProductIds),
        ),
      )),
    );
  }

  const webhook = await ensureWebhook(
    stripe,
    options?.createWebhookIfMissing === true,
  );

  return {
    account: {
      id: account.accountId!,
      chargesEnabled: account.chargesEnabled,
      payoutsEnabled: account.payoutsEnabled,
      detailsSubmitted: account.detailsSubmitted,
      liveMode: account.liveMode,
      disabledReason: account.disabledReason,
      currentlyDue: account.currentlyDue,
      pastDue: account.pastDue,
      pendingVerification: account.pendingVerification,
    },
    catalog: {
      total: items.length,
      createdProducts: items.filter(
        (item) => item.productAction === "created",
      ).length,
      createdPrices: items.filter((item) => item.priceAction === "created")
        .length,
      items,
    },
    webhook,
  };
}
