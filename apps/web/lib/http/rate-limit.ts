import { headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

type RateBucket = {
  count: number;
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

const globalStore = globalThis as typeof globalThis & {
  __sincRateLimitStore?: Map<string, RateBucket>;
};

function getStore(): Map<string, RateBucket> {
  if (!globalStore.__sincRateLimitStore) {
    globalStore.__sincRateLimitStore = new Map<string, RateBucket>();
  }
  return globalStore.__sincRateLimitStore;
}

export function resetRateLimitStore(): void {
  getStore().clear();
}

function pruneExpired(store: Map<string, RateBucket>, now: number): void {
  if (store.size < 500) return;
  for (const [key, bucket] of store.entries()) {
    if (bucket.resetAt <= now) store.delete(key);
  }
}

async function resolveClientIdentifier(request?: NextRequest): Promise<string> {
  if (request) {
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (forwarded) return forwarded;
    if (realIp) return realIp;
  }
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = hdrs.get("x-real-ip")?.trim();
    if (forwarded) return forwarded;
    if (realIp) return realIp;
  } catch {
    /* Running outside Next.js request context (e.g., unit tests). */
  }
  return "local-runtime";
}

export async function enforceRateLimit(
  policy: RateLimitPolicy,
  options?: { request?: NextRequest; subject?: string }
): Promise<NextResponse | null> {
  const now = Date.now();
  const store = getStore();
  pruneExpired(store, now);

  const clientIp = await resolveClientIdentifier(options?.request);
  const actor = options?.subject ? `${clientIp}:${options.subject}` : clientIp;
  const bucketKey = `${policy.key}:${actor}`;

  let bucket = store.get(bucketKey);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + policy.windowMs };
    store.set(bucketKey, bucket);
  }

  bucket.count += 1;
  const remaining = Math.max(0, policy.limit - bucket.count);
  const resetEpochSeconds = Math.ceil(bucket.resetAt / 1000);

  if (bucket.count > policy.limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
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

  void remaining;
  return null;
}
