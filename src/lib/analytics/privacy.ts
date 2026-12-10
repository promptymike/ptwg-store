const SENSITIVE_KEY_PARTS = [
  "email",
  "phone",
  "telephone",
  "fullname",
  "customername",
  "firstname",
  "lastname",
  "postalcode",
  "zipcode",
  "ipaddress",
] as const;

const SENSITIVE_EXACT_KEYS = new Set([
  "address",
  "billingaddress",
  "shippingaddress",
  "street",
  "ip",
  "password",
  "authorization",
  "accesstoken",
  "refreshtoken",
  "token",
  "tokenhash",
  "confirmationtoken",
  "code",
]);

const EMAIL_VALUE_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

const SEARCH_EMAIL_PATTERN = /[^\s@]+@[^\s@]+\.[^\s@]+/gi;
const SEARCH_PHONE_PATTERN = /(?:\+?\d[\d\s().-]{6,}\d)/g;

function normalizedKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isSensitiveKey(key: string) {
  const normalized = normalizedKey(key);
  return (
    SENSITIVE_EXACT_KEYS.has(normalized) ||
    SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part))
  );
}

function sanitizeValue(value: unknown): unknown {
  if (typeof value === "string") {
    return EMAIL_VALUE_PATTERN.test(value.trim()) ? undefined : value;
  }

  if (Array.isArray(value)) {
    return value
      .map(sanitizeValue)
      .filter((item) => typeof item !== "undefined");
  }

  if (value && typeof value === "object") {
    const sanitized: Record<string, unknown> = {};

    for (const [key, nestedValue] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (isSensitiveKey(key)) continue;

      const nextValue = /(?:url|href|referrer|landingpage)$/i.test(normalizedKey(key)) && typeof nestedValue === "string"
        ? nestedValue.split(/[?#]/, 1)[0]
        : sanitizeValue(nestedValue);
      if (typeof nextValue !== "undefined") {
        sanitized[key] = nextValue;
      }
    }

    return sanitized;
  }

  return value;
}

/**
 * Analytics must contain behavioral and commerce data, never direct customer
 * identifiers. This final boundary protects every analytics destination:
 * internal events, dataLayer and Vercel Analytics.
 */
export function sanitizeAnalyticsProperties(
  properties: Record<string, unknown>,
): Record<string, unknown> {
  return sanitizeValue(properties) as Record<string, unknown>;
}

/** Redact contact details that may be pasted into the site's search field. */
export function sanitizeSearchQuery(query: string): string {
  return query
    .replace(SEARCH_EMAIL_PATTERN, "[redacted-email]")
    .replace(SEARCH_PHONE_PATTERN, "[redacted-phone]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
