import "server-only";

import { createHash } from "node:crypto";
import { isIP } from "node:net";

import { createSupabaseAdminClient } from "@/lib/supabase/server";

type HeaderReader = Pick<Headers, "get">;

type Bucket = {
  count: number;
  resetAt: number;
};

type RateLimitOptions = {
  limit: number;
  windowMs: number;
};

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;
let lastDistributedFailureLogAt = 0;

export function getClientAddress(headers: HeaderReader) {
  // Vercel overwrites these headers at its trusted ingress. In particular,
  // cf-connecting-ip is supplied by the caller when Cloudflare is not in front.
  // Do not let it override the address used by shared abuse-prevention buckets.
  const candidate =
    process.env.VERCEL === "1"
      ? headers.get("x-vercel-forwarded-for") ?? headers.get("x-forwarded-for")
      : null;
  const address = candidate?.split(",")[0]?.trim() ?? "";
  return isIP(address) ? address : "unknown";
}

function compactExpiredBuckets(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  if (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value as string | undefined;
    if (oldestKey) buckets.delete(oldestKey);
  }
}

function consumeLocalRateLimit(
  scope: string,
  digest: string,
  options: RateLimitOptions,
) {
  const now = Date.now();
  compactExpiredBuckets(now);
  const key = `${scope}:${digest}`;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return { allowed: true, retryAfterSeconds: 0 } as const;
  }

  if (existing.count >= options.limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      ),
    } as const;
  }

  existing.count += 1;
  buckets.set(key, existing);
  return { allowed: true, retryAfterSeconds: 0 } as const;
}

/**
 * A shared database bucket is the production guard. The process-local bucket
 * remains a fail-safe for local development and short database outages.
 */
export async function consumeRateLimit(
  scope: string,
  identifier: string,
  options: RateLimitOptions,
) {
  const digest = createHash("sha256")
    .update(`${scope}:${identifier}`)
    .digest("base64url");
  const localResult = consumeLocalRateLimit(scope, digest, options);

  if (!localResult.allowed) {
    return localResult;
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return localResult;
  }

  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_scope: scope,
    p_key_hash: digest,
    p_limit: options.limit,
    p_window_seconds: Math.max(1, Math.ceil(options.windowMs / 1000)),
  });

  const result = data?.[0];
  if (!error && result) {
    return {
      allowed: result.allowed,
      retryAfterSeconds: result.retry_after_seconds,
    } as const;
  }

  const now = Date.now();
  if (now - lastDistributedFailureLogAt > 60_000) {
    lastDistributedFailureLogAt = now;
    console.error("[rate-limit:distributed-fallback]", {
      message: error?.message ?? "Missing RPC response.",
      scope,
    });
  }

  return localResult;
}
