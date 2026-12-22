/**
 * Client-side BYOK daily usage and preflight (SPEC §14.5, §14.7).
 *
 * Stores only a UTC-day counter in localStorage (`manan-byok-usage`): never a
 * key, provider reply or learner content. Storage failures fall back to an
 * in-memory counter so the daily cap still holds for the session. The store
 * resets when the UTC day rolls over.
 */

import {
  checkByokRequest,
  normalizeByokUsage,
  recordByokUse,
  type ByokAllowedFeature,
  type ByokCheckInput,
  type ByokCheckResult,
  type ByokUsage,
} from "./byok-policy";

export const BYOK_USAGE_STORAGE_KEY = "manan-byok-usage";

let memoryUsage: ByokUsage | null = null;

function safeLocalStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Current UTC day's usage, resetting stale or corrupt records. */
export function loadByokUsage(now: number = Date.now()): ByokUsage {
  const storage = safeLocalStorage();
  if (storage) {
    try {
      const raw = storage.getItem(BYOK_USAGE_STORAGE_KEY);
      if (raw) {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
        const record =
          parsed && typeof parsed === "object" ? (parsed as Partial<ByokUsage>) : null;
        const usage = normalizeByokUsage(record, now);
        memoryUsage = usage;
        return usage;
      }
    } catch {
      // A blocked read behaves like an empty store; fall through to memory.
    }
  }
  const usage = normalizeByokUsage(memoryUsage, now);
  memoryUsage = usage;
  return usage;
}

function saveByokUsage(usage: ByokUsage): void {
  memoryUsage = usage;
  const storage = safeLocalStorage();
  if (!storage) return;
  try {
    // Only the day counters are persisted: no key, model or prompt data.
    storage.setItem(
      BYOK_USAGE_STORAGE_KEY,
      JSON.stringify({
        day: usage.day,
        chatCount: usage.chatCount,
        markingCount: usage.markingCount,
      }),
    );
  } catch {
    // In-memory usage still enforces the cap for this session.
  }
}

export type ByokClientCheckInput = Omit<ByokCheckInput, "usage"> & { now?: number };

/**
 * Preflight check against the stored daily usage. Does not consume anything;
 * callers record the use only after a successful provider response.
 */
export function checkByokClientRequest(input: ByokClientCheckInput): ByokCheckResult {
  const now = input.now ?? Date.now();
  return checkByokRequest({ ...input, usage: loadByokUsage(now), now });
}

/** Records one successful BYOK use and persists the new counter. */
export function recordByokClientUse(
  feature: ByokAllowedFeature,
  now: number = Date.now(),
): ByokUsage {
  const next = recordByokUse(loadByokUsage(now), feature, now);
  saveByokUsage(next);
  return next;
}

/**
 * Convenience for one-shot calls that have already succeeded elsewhere:
 * checks the cap and records immediately when allowed.
 */
export function checkAndConsumeByokRequest(input: ByokClientCheckInput): ByokCheckResult {
  const result = checkByokClientRequest(input);
  if (result.allowed) recordByokClientUse(result.feature, input.now);
  return result;
}

/** Clears stored usage. Used by tests and an explicit local reset. */
export function resetByokClientUsage(): void {
  memoryUsage = null;
  const storage = safeLocalStorage();
  try {
    storage?.removeItem(BYOK_USAGE_STORAGE_KEY);
  } catch {
    // Nothing else to clear.
  }
}
