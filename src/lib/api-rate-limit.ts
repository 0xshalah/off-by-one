/**
 * In-memory sliding window rate limiting for API routes.
 *
 * Each bucket stores the timestamps of the requests it has accepted inside the
 * current window. A bucket is keyed by client IP, route and, when the caller
 * supplies one, session key. This module only reads `request.headers`, so it
 * can run in tests and route handlers without any server-only imports.
 *
 * State is process local. It resets when the process restarts and is not
 * shared between server instances, which is acceptable for throttling abusive
 * clients on a single node.
 */

export interface ApiRateLimitInput {
  request: Request;
  route: string;
  sessionKey?: string | null;
  limit: number;
  windowMs: number;
  now?: number;
}

export interface ApiRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const buckets = new Map<string, number[]>();

/**
 * Soft cap on tracked buckets. When the map grows past this size, buckets
 * whose timestamps have fully expired are dropped before a new one is added.
 */
const MAX_BUCKETS = 10_000;

function headerValue(request: Request, name: string): string | null {
  const value = request.headers.get(name);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolves the caller IP without trusting the whole forwarding chain. The
 * first `x-forwarded-for` entry is the client, the rest are proxies. A
 * missing header falls back to `"local"` so tests and local development still
 * get a stable bucket.
 */
export function getClientIp(request: Request): string {
  const forwarded = headerValue(request, "x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && first.length > 0) return first;
  }

  const realIp = headerValue(request, "x-real-ip");
  if (realIp) return realIp;

  return "local";
}

function normalizeSessionKey(sessionKey: string | null | undefined): string | null {
  if (typeof sessionKey !== "string") return null;
  const trimmed = sessionKey.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function bucketKey(input: ApiRateLimitInput): string {
  const ip = getClientIp(input.request);
  const session = normalizeSessionKey(input.sessionKey);
  return session ? `${ip}:${input.route}:${session}` : `${ip}:${input.route}`;
}

function pruneExpiredBuckets(now: number, windowMs: number): void {
  const cutoff = now - windowMs;
  for (const [key, timestamps] of buckets) {
    const newest = timestamps[timestamps.length - 1];
    if (newest === undefined || newest <= cutoff) {
      buckets.delete(key);
    }
  }
}

/**
 * Records a request against its bucket and reports whether it fit inside the
 * window. Expired timestamps are dropped on every call so a bucket never holds
 * more than `limit` entries.
 */
export function checkApiRateLimit(input: ApiRateLimitInput): ApiRateLimitResult {
  const now = input.now ?? Date.now();
  const windowMs = Math.max(1, input.windowMs);
  const limit = Math.max(1, Math.floor(input.limit));
  const cutoff = now - windowMs;
  const key = bucketKey(input);

  if (buckets.size >= MAX_BUCKETS) {
    pruneExpiredBuckets(now, windowMs);
  }

  const stored = buckets.get(key) ?? [];
  const active = stored.filter((timestamp) => timestamp > cutoff);
  active.sort((left, right) => left - right);

  if (active.length >= limit) {
    const oldest = active[0];
    const retryAfterSeconds =
      oldest === undefined
        ? Math.max(1, Math.ceil(windowMs / 1_000))
        : Math.max(1, Math.ceil((oldest + windowMs - now) / 1_000));
    buckets.set(key, active);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  active.push(now);
  buckets.set(key, active);

  return {
    allowed: true,
    remaining: limit - active.length,
    retryAfterSeconds: 0,
  };
}

/**
 * Returns `null` when the request is allowed, otherwise a ready-to-send 429
 * response. The body never echoes the client IP.
 */
export function enforceRateLimit(
  request: Request,
  route: string,
  sessionKey: string | null,
  limit: number,
  windowMs: number,
): Response | null {
  const result = checkApiRateLimit({
    request,
    route,
    sessionKey,
    limit,
    windowMs,
  });

  if (result.allowed) return null;

  return new Response(
    JSON.stringify({
      error: "RATE_LIMITED",
      retryAfterSeconds: result.retryAfterSeconds,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(result.retryAfterSeconds),
        "Cache-Control": "no-store",
      },
    },
  );
}

/** Clears all buckets. Test helper only. */
export function resetApiRateLimitsForTests(): void {
  buckets.clear();
}
