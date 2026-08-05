import {
  hasMarketingConsent,
  readConsentFromStorage,
} from "@/lib/consent";

export type MetaFunnelEventName =
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout";

export type MetaFunnelEvent = {
  eventName: MetaFunnelEventName;
  parameters: Record<string, unknown>;
};

type MetaWindow = Window & {
  fbq?: (...args: unknown[]) => void;
};

type NormalizedItem = {
  id?: string;
  name?: string;
  category?: string;
  quantity: number;
  price?: number;
};

const MAX_QUEUED_EVENTS = 20;
const DEDUPE_WINDOW_MS = 5_000;
const queuedEvents: MetaFunnelEvent[] = [];
const recentEvents = new Map<string, number>();

function getString(
  properties: Record<string, unknown>,
  keys: string[],
) {
  for (const key of keys) {
    const value = properties[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }

  return undefined;
}

function getNumber(
  properties: Record<string, unknown>,
  keys: string[],
) {
  for (const key of keys) {
    const value = properties[key];

    if (typeof value === "number" && Number.isFinite(value)) return value;

    if (typeof value === "string") {
      const parsed = Number(value.replace(/[^\d.,-]/g, "").replace(",", "."));
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  return undefined;
}

function normalizeItem(
  item: Record<string, unknown>,
  fallback: Record<string, unknown>,
): NormalizedItem {
  return {
    id:
      getString(item, ["product_id", "productId", "id", "bundle_id", "bundleId"]) ??
      getString(fallback, ["product_id", "productId", "id", "bundle_id", "bundleId"]),
    name:
      getString(item, ["product_name", "productName", "name", "bundle_name"]) ??
      getString(fallback, ["product_name", "productName", "name", "bundle_name"]),
    category:
      getString(item, ["category", "item_category"]) ??
      getString(fallback, ["category", "item_category"]),
    quantity: getNumber(item, ["quantity"]) ?? 1,
    price:
      getNumber(item, ["price", "item_price", "unit_price", "unitPrice"]) ??
      getNumber(fallback, ["price", "item_price", "unit_price", "unitPrice"]),
  };
}

function compact<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  );
}

export function buildMetaFunnelEvent(
  sourceEventName: string,
  properties: Record<string, unknown>,
): MetaFunnelEvent | null {
  const eventName =
    sourceEventName === "view_product"
      ? "ViewContent"
      : sourceEventName === "add_to_cart"
        ? "AddToCart"
        : sourceEventName === "begin_checkout"
          ? "InitiateCheckout"
          : null;

  if (!eventName) return null;

  const rawItems = Array.isArray(properties.items) ? properties.items : [];
  const items = rawItems
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object"),
    )
    .map((item) => normalizeItem(item, properties));
  const fallbackItem = normalizeItem(properties, properties);

  if (items.length === 0 && (fallbackItem.id || fallbackItem.name)) {
    items.push(fallbackItem);
  }

  const value =
    eventName === "InitiateCheckout"
      ? getNumber(properties, ["order_total", "orderTotal", "subtotal", "value"])
      : getNumber(properties, ["price", "value"]);
  const numItems =
    getNumber(properties, ["itemCount", "item_count"]) ??
    (items.length > 0
      ? items.reduce((total, item) => total + item.quantity, 0)
      : undefined);
  const firstItem = items[0];

  return {
    eventName,
    parameters: compact({
      content_ids:
        items.some((item) => item.id)
          ? items.flatMap((item) => (item.id ? [item.id] : []))
          : undefined,
      content_name: firstItem?.name,
      content_category: firstItem?.category,
      content_type: "product",
      contents:
        items.some((item) => item.id)
          ? items.flatMap((item) =>
              item.id
                ? [
                    compact({
                      id: item.id,
                      quantity: item.quantity,
                      item_price: item.price,
                    }),
                  ]
                : [],
            )
          : undefined,
      currency: getString(properties, ["currency"]) ?? "PLN",
      value,
      num_items: numItems,
    }),
  };
}

function getFingerprint(event: MetaFunnelEvent) {
  return `${event.eventName}:${JSON.stringify(event.parameters)}`;
}

function isRecentDuplicate(event: MetaFunnelEvent, now = Date.now()) {
  if (event.eventName === "AddToCart") return false;

  const fingerprint = getFingerprint(event);
  const previous = recentEvents.get(fingerprint);

  for (const [key, timestamp] of recentEvents) {
    if (now - timestamp > DEDUPE_WINDOW_MS) recentEvents.delete(key);
  }

  if (previous !== undefined && now - previous <= DEDUPE_WINDOW_MS) return true;

  recentEvents.set(fingerprint, now);
  return false;
}

function sendMetaEvent(event: MetaFunnelEvent) {
  if (typeof window === "undefined") return false;

  const fbq = (window as MetaWindow).fbq;
  if (!fbq || !hasMarketingConsent()) return false;
  if (isRecentDuplicate(event)) return true;

  fbq("track", event.eventName, event.parameters);
  return true;
}

export function trackMetaFunnelEvent(
  sourceEventName: string,
  properties: Record<string, unknown>,
) {
  if (typeof window === "undefined") return;

  const event = buildMetaFunnelEvent(sourceEventName, properties);
  if (!event) return;

  const consent = readConsentFromStorage();
  if (consent?.marketing === false) return;
  if (sendMetaEvent(event)) return;

  const fingerprint = getFingerprint(event);
  if (!queuedEvents.some((queued) => getFingerprint(queued) === fingerprint)) {
    queuedEvents.push(event);
  }

  if (queuedEvents.length > MAX_QUEUED_EVENTS) queuedEvents.shift();
}

export function flushMetaEventQueue() {
  if (typeof window === "undefined" || !hasMarketingConsent()) return;

  const pending = queuedEvents.splice(0, queuedEvents.length);
  for (const event of pending) {
    if (!sendMetaEvent(event)) queuedEvents.push(event);
  }
}

export function clearMetaEventQueue() {
  queuedEvents.splice(0, queuedEvents.length);
}
