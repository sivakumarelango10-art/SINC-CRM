import { headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

type RateBucket = {
  count: number;
  limit: number;
  resetAt: number;
};

export type RateLimitPolicy = {
  key: string;
  limit: number;
  windowMs: number;
};

export const RATE_LIMIT_POLICIES = {
  read: { limit: 120, windowMs: 60_000 },
  write: { limit: 60, windowMs: 60_000 },
  workspaceSwitch: { limit: 20, windowMs: 60_000 },
  authAction: { limit: 30, windowMs: 60_000 },
} as const;

const MAX_BUCKETS = 5000;
const MAX_IDENTIFIER_LENGTH = 128;

const globalStore = globalThis as typeof globalThis & {
  __sincRateLimitUserStore?: Map<string, RateBucket>;
  __sincRateLimitIpStore?: Map<string, RateBucket>;
};

function getUserStore(): Map<string, RateBucket> {
  if (!globalStore.__sincRateLimitUserStore) {
    globalStore.__sincRateLimitUserStore = new Map<string, RateBucket>();
  }
  return globalStore.__sincRateLimitUserStore;
}

function getIpStore(): Map<string, RateBucket> {
  if (!globalStore.__sincRateLimitIpStore) {
    globalStore.__sincRateLimitIpStore = new Map<string, RateBucket>();
  }
  return globalStore.__sincRateLimitIpStore;
}

export function resetRateLimitStore(): void {
  getUserStore().clear();
  getIpStore().clear();
}

function pruneExpired(store: Map<string, RateBucket>, now: number): void {
  if (store.size < 500) return;
  for (const [key, bucket] of store.entries()) {
    if (bucket.resetAt <= now) store.delete(key);
  }
  if (store.size < MAX_BUCKETS) return;
  // Evict only non-blocked oldest entries using each bucket's own limit so high-limit routes cannot evict stricter blocks.
  for (const [key, bucket] of store.entries()) {
    if (store.size < MAX_BUCKETS) break;
    if (bucket.count <= bucket.limit) {
      store.delete(key);
    }
  }
}

function extractIpFromHeaders(getter: (name: string) => string | null): string | null {
  const isVercel = process.env.VERCEL === "1" || process.env.VERCEL === "true";
  const trustedProxy = process.env.TRUSTED_PROXY?.trim().toLowerCase();

  if (isVercel) {
    const vercelIp =
      getter("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      getter("x-real-ip")?.trim();
    if (vercelIp) return vercelIp.slice(0, MAX_IDENTIFIER_LENGTH);
  }

  if (trustedProxy === "cloudflare") {
    const cfIp = getter("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp.slice(0, MAX_IDENTIFIER_LENGTH);
  }

  // Outside explicit edge environments, do not accept Vercel/Cloudflare spoofing headers.
  const realIp = getter("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, MAX_IDENTIFIER_LENGTH);

  const forwarded = getter("x-forwarded-for");
  if (!forwarded) return null;
  const hops = forwarded
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const rightmostHop = hops.at(-1);
  return rightmostHop ? rightmostHop.slice(0, MAX_IDENTIFIER_LENGTH) : null;
}

async function resolveClientIdentifier(request?: NextRequest): Promise<string> {
  if (request) {
    const ip = extractIpFromHeaders((name) => request.headers.get(name));
    if (ip) return ip;
  }
  try {
    const hdrs = await headers();
    const ip = extractIpFromHeaders((name) => hdrs.get(name));
    if (ip) return ip;
  } catch {
    /* Running outside Next.js request context (e.g., unit tests). */
  }
  return "local-runtime";
}

function rateLimitExceededResponse(policy: RateLimitPolicy, retryAfterSeconds: number, resetEpochSeconds: number) {
  return NextResponse.json(
    { error: "Too many requests. Please try again shortly." },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "X-RateLimit-Limit": String(policy.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(resetEpochSeconds),
      },
    }
  );
}

export async function enforceRateLimit(
  policy: RateLimitPolicy,
  options?: { request?: NextRequest; subject?: string }
): Promise<NextResponse | null> {
  const now = Date.now();
  const isAuthenticated = Boolean(options?.subject);
  const store = isAuthenticated ? getUserStore() : getIpStore();
  pruneExpired(store, now);

  // Authenticated rate limits use an isolated store keyed by verified user subject.
  const actor = isAuthenticated
    ? `user:${options?.subject}`
    : `ip:${await resolveClientIdentifier(options?.request)}`;
  const bucketKey = `${policy.key}:${actor}`;

  let bucket = store.get(bucketKey);
  if (!bucket && store.size >= MAX_BUCKETS) {
    // Fail closed if store remains saturated by active/blocked entries inside the window.
    const retryAfterSeconds = Math.max(1, Math.ceil(policy.windowMs / 1000));
    const resetEpochSeconds = Math.ceil((now + policy.windowMs) / 1000);
    return rateLimitExceededResponse(policy, retryAfterSeconds, resetEpochSeconds);
  }
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, limit: policy.limit, resetAt: now + policy.windowMs };
    store.set(bucketKey, bucket);
  } else if (policy.limit < bucket.limit) {
    bucket.limit = policy.limit;
  }

  bucket.count += 1;
  const remaining = Math.max(0, policy.limit - bucket.count);
  const resetEpochSeconds = Math.ceil(bucket.resetAt / 1000);

  if (bucket.count > policy.limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    return rateLimitExceededResponse(policy, retryAfterSeconds, resetEpochSeconds);
  }

  void remaining;
  return null;
}
