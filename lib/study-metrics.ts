/**
 * Local-only study-loop metrics (PRD §8.1, deliverable 5 of Phase 2).
 *
 * M4 — Session completion: fraction of started study sessions that reach the
 *      end of the due queue.
 * M5 — Interaction feel: rating-tap → next-card-render latency, recorded via
 *      the User Timing API so it can be read from devtools or a future
 *      local-only panel.
 *
 * Constraints this module obeys (PRD §8.1):
 *  - No new dependencies, no network — ever.
 *  - Stored only in this browser (localStorage); clearing the browser makes
 *    the user "new again" — an accepted, documented limitation.
 *  - Any panel that reads this is opt-in and local; nothing here transmits.
 *
 * The events are a ring buffer so the key cannot grow without bound.
 */

/** localStorage key for the M4 session event ring buffer. */
export const SESSION_METRICS_KEY = "nonotes.metrics.sessions.v1";
/** Max retained session events; oldest are dropped first. */
const MAX_SESSION_EVENTS = 200;

export type SessionMetricEvent = {
  type: "session_started" | "session_completed";
  /** Epoch ms when the event fired. */
  at: number;
  /** Cards due when the session started (start events only). */
  dueCount?: number;
};

function storageAvailable(): boolean {
  return typeof window !== "undefined" && !!window.localStorage;
}

/** Read the ring buffer. Returns [] when unavailable (SSR, storage blocked). */
export function readSessionEvents(): SessionMetricEvent[] {
  if (!storageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(SESSION_METRICS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SessionMetricEvent =>
        !!item &&
        typeof item === "object" &&
        ((item as SessionMetricEvent).type === "session_started" ||
          (item as SessionMetricEvent).type === "session_completed") &&
        typeof (item as SessionMetricEvent).at === "number"
    );
  } catch {
    // Corrupt or unreadable storage is not worth breaking the study loop for.
    return [];
  }
}

/** Append one event, trimming to the ring-buffer cap. Silently no-ops offline
 *  of a DOM (SSR) or when storage is unavailable/blocked. */
export function recordSessionEvent(
  event: Omit<SessionMetricEvent, "at"> & { at?: number }
): void {
  if (!storageAvailable()) return;
  try {
    const next = [...readSessionEvents(), { at: Date.now(), ...event }];
    while (next.length > MAX_SESSION_EVENTS) next.shift();
    window.localStorage.setItem(SESSION_METRICS_KEY, JSON.stringify(next));
  } catch {
    // Quota or blocked storage: metrics must never break studying.
  }
}

/**
 * M4 for the retained window: completed / started, or null when no sessions
 * have been started (avoid reporting 0% or 100% off an empty sample).
 *
 * Pairing rule: a "completed" event counts only if a "started" event exists
 * at or before it; the ratio is simply completed count over started count —
 * completed is only ever written from a started session, so no extra
 * correlation is needed.
 */
export function sessionCompletionRate(
  events: SessionMetricEvent[] = readSessionEvents()
): number | null {
  const started = events.filter((e) => e.type === "session_started").length;
  const completed = events.filter((e) => e.type === "session_completed").length;
  if (started === 0) return null;
  return completed / started;
}

// ── M5: interaction feel ─────────────────────────────────────────────────

/** User Timing mark/measure names for the rating interaction. */
export const RATING_MEASURE = "nonotes:rating-to-render";

/**
 * Start the M5 rating latency measure. Called synchronously in the tap
 * handler so the mark sits before any state work.
 */
export function markRatingStart(): void {
  if (typeof performance === "undefined" || !performance.mark) return;
  try {
    performance.mark(`${RATING_MEASURE}:start`);
  } catch {
    // Marking is observational; never let it throw into the interaction.
  }
}

/**
 * Close the M5 measure. Called after the session has advanced and the next
 * card is committed to state; measures start-mark → now in milliseconds and
 * returns the duration, or null when the start mark is missing (e.g. the
 * write failed and no render followed).
 */
export function measureRatingToRender(): number | null {
  if (typeof performance === "undefined" || !performance.measure) return null;
  try {
    const startName = `${RATING_MEASURE}:start`;
    // performance.mark() would CREATE a missing start mark (measuring ~0
    // against itself), so require an existing one first.
    if (!performance.getEntriesByName(startName).length) return null;
    const result = performance.measure(RATING_MEASURE, startName);
    performance.clearMarks(startName);
    return result.duration;
  } catch {
    return null;
  }
}
