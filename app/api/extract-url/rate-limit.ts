/**
 * In-memory sliding-window rate limiter for the extract-url proxy.
 *
 * NoNotes is local-first with no server state, so an in-memory window is the
 * right scope: it protects the single Node process from request-flood abuse
 * without adding Redis or any external dependency.
 */

/** Window length in milliseconds. */
export const RATE_LIMIT_WINDOW_MS = 60_000;

/** Maximum requests per IP per window. */
export const RATE_LIMIT_MAX_REQUESTS = 30;

/** Process-wide cap, independent of how many spoofed client keys arrive. */
export const GLOBAL_RATE_LIMIT_MAX_REQUESTS = 300;

/** Hard bound on distinct keys retained, even inside one window. */
const MAX_RATE_LIMIT_ENTRIES = 10_000;

/**
 * Client IP → timestamps of requests inside the current window.
 * Entries are pruned lazily on access so the map cannot grow unboundedly.
 */
const requestLog = new Map<string, number[]>();
let globalLog: number[] = [];

export type RateLimitResult = {
  allowed: boolean;
  /** Seconds until the oldest in-window request exits the window (429 Retry-After). */
  retryAfterSeconds: number;
};

/**
 * Record a request for `ip` and decide whether it is within the limit.
 * Sliding window: a request is counted when it happens, and old timestamps
 * expire continuously rather than in fixed buckets.
 */
export function checkRateLimit(
  ip: string,
  now: number = Date.now()
): RateLimitResult {
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  globalLog = globalLog.filter((t) => t > windowStart);

  if (globalLog.length >= GLOBAL_RATE_LIMIT_MAX_REQUESTS) {
    const oldest = globalLog[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
      ),
    };
  }

  const timestamps = (requestLog.get(ip) ?? []).filter(
    (t) => t > windowStart
  );

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    // Oldest still-in-window request determines when capacity frees up.
    const oldest = timestamps[0];
    requestLog.set(ip, timestamps);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
      ),
    };
  }

  timestamps.push(now);
  globalLog.push(now);
  requestLog.set(ip, timestamps);

  // Bound memory even if an attacker rotates client keys. Delete expired
  // entries first; if all are live, evict the oldest key.
  if (requestLog.size > MAX_RATE_LIMIT_ENTRIES) {
    for (const [key, stamps] of requestLog) {
      if (stamps.every((t) => t <= windowStart)) requestLog.delete(key);
    }
    while (requestLog.size > MAX_RATE_LIMIT_ENTRIES) {
      const oldestKey = requestLog.keys().next().value;
      if (oldestKey === undefined) break;
      requestLog.delete(oldestKey);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/** Test-only: clear all client state. */
export function __resetRateLimiterForTests(): void {
  requestLog.clear();
  globalLog = [];
}
