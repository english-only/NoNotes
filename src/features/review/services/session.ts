/**
 * A review session is a small, serialisable state machine (R5-5).
 *
 * The queue holds only cards still to review, so the current card is always
 * `queue[0]`. Grading removes it and records the grade; undo puts it back and
 * restores the exact scheduler snapshot it had before the grade. The session
 * lives in `meta` under one key, so a reload resumes at the same card.
 */

import type { Card, ReviewRating } from "@/lib/database/manan/schema";

export const REVIEW_SESSION_META_KEY = "review-session";
export const REVIEW_SESSION_VERSION = 1;

export type GradedEntry = {
  cardId: string;
  rating: ReviewRating;
  at: number;
};

export type LastGrade = {
  cardId: string;
  rating: ReviewRating;
  /** The card exactly as it was before the grade. */
  priorCard: Card;
  /** The review log row the grade wrote. */
  logId: string;
  at: number;
};

export type ReviewSessionState = {
  version: typeof REVIEW_SESSION_VERSION;
  /** Where the flow returns when it exits. A path, never a URL. */
  origin: string;
  courseId: string | null;
  topicId: string | null;
  /** Cards still to review, current first. */
  queue: string[];
  graded: GradedEntry[];
  lastGrade: LastGrade | null;
  /** Consecutive Again grades per card inside this session. */
  consecutiveAgain: Record<string, number>;
  revealed: boolean;
  startedAt: number;
  endedAt: number | null;
};

/** Only a same-origin path is a safe place to return to. */
export function normalizeOrigin(origin: unknown): string {
  if (typeof origin !== "string" || !origin.startsWith("/") || origin.startsWith("//")) {
    return "/";
  }
  return origin;
}

export function createReviewSession(input: {
  queue: string[];
  origin: string;
  courseId: string | null;
  topicId: string | null;
  now: number;
}): ReviewSessionState {
  return {
    version: REVIEW_SESSION_VERSION,
    origin: normalizeOrigin(input.origin),
    courseId: input.courseId,
    topicId: input.topicId,
    queue: [...input.queue],
    graded: [],
    lastGrade: null,
    consecutiveAgain: {},
    revealed: false,
    startedAt: input.now,
    endedAt: null,
  };
}

export function currentCardId(session: ReviewSessionState): string | null {
  return session.queue[0] ?? null;
}

export function isFinished(session: ReviewSessionState): boolean {
  return session.queue.length === 0;
}

export function totalCards(session: ReviewSessionState): number {
  return session.queue.length + session.graded.length;
}

export function progressOf(session: ReviewSessionState): {
  done: number;
  total: number;
  percent: number;
} {
  const total = totalCards(session);
  const done = session.graded.length;
  return { done, total, percent: total === 0 ? 0 : done / total };
}

export function revealCard(session: ReviewSessionState): ReviewSessionState {
  return { ...session, revealed: true };
}

/**
 * Applies a successful grade. The card must be the current one; a stale
 * response cannot advance the queue.
 */
export function applyGrade(
  session: ReviewSessionState,
  input: {
    cardId: string;
    rating: ReviewRating;
    priorCard: Card;
    logId: string;
    at: number;
  },
): ReviewSessionState {
  if (session.queue[0] !== input.cardId) return session;
  const consecutive = { ...session.consecutiveAgain };
  consecutive[input.cardId] =
    input.rating === 1 ? (consecutive[input.cardId] ?? 0) + 1 : 0;

  return {
    ...session,
    queue: session.queue.slice(1),
    graded: [...session.graded, { cardId: input.cardId, rating: input.rating, at: input.at }],
    lastGrade: {
      cardId: input.cardId,
      rating: input.rating,
      priorCard: input.priorCard,
      logId: input.logId,
      at: input.at,
    },
    consecutiveAgain: consecutive,
    revealed: false,
    endedAt: session.queue.length - 1 === 0 ? input.at : session.endedAt,
  };
}

/**
 * Undo is allowed only for the most recent grade in this session, which is
 * exactly what `lastGrade` holds. The card returns to the front, unrevealed so
 * the learner can read it again before re-rating.
 */
export function undoLastGrade(
  session: ReviewSessionState,
): { session: ReviewSessionState; lastGrade: LastGrade } | null {
  const last = session.lastGrade;
  if (!last) return null;
  const graded = session.graded.filter(
    (entry) => !(entry.cardId === last.cardId && entry.at === last.at),
  );
  return {
    lastGrade: last,
    session: {
      ...session,
      queue: [last.cardId, ...session.queue],
      graded,
      lastGrade: null,
      consecutiveAgain: Object.fromEntries(
        Object.entries(session.consecutiveAgain).map(([id, count]) => [
          id,
          id === last.cardId ? Math.max(0, count - (last.rating === 1 ? 1 : 0)) : count,
        ]),
      ),
      revealed: false,
      endedAt: null,
    },
  };
}

export function finishSession(
  session: ReviewSessionState,
  now: number,
): ReviewSessionState {
  return { ...session, endedAt: now };
}

/** Leech rule for this build: four lapses, or three Again grades in a row. */
export function isLeech(card: Card, consecutiveAgain: number): boolean {
  return card.fsrs.lapses >= 4 || consecutiveAgain >= 3;
}

export type SessionSummary = {
  reviewed: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  retention: number;
  remaining: number;
  minutes: number;
};

export function summarizeSession(
  session: ReviewSessionState,
  now = Date.now(),
): SessionSummary {
  const counts: Pick<SessionSummary, "again" | "hard" | "good" | "easy"> = {
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  };
  for (const entry of session.graded) {
    if (entry.rating === 1) counts.again += 1;
    else if (entry.rating === 2) counts.hard += 1;
    else if (entry.rating === 3) counts.good += 1;
    else counts.easy += 1;
  }
  const reviewed = session.graded.length;
  const kept = counts.good + counts.easy;
  return {
    reviewed,
    ...counts,
    retention: reviewed === 0 ? 0 : kept / reviewed,
    remaining: session.queue.length,
    minutes: Math.max(0, Math.round((now - session.startedAt) / 60_000)),
  };
}

// ── Serialisation ────────────────────────────────────────────────────────

function isRating(value: unknown): value is ReviewRating {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

function isCardShape(value: unknown): value is Card {
  if (!value || typeof value !== "object") return false;
  const card = value as Record<string, unknown>;
  return (
    typeof card.id === "string" &&
    typeof card.front === "string" &&
    typeof card.back === "string" &&
    typeof card.dueAt === "number" &&
    typeof card.courseId === "string" &&
    typeof card.fsrs === "object" &&
    card.fsrs !== null
  );
}

/** Rejects a corrupt or older payload rather than resuming into a bad state. */
export function parseReviewSession(value: unknown): ReviewSessionState | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if (input.version !== REVIEW_SESSION_VERSION) return null;
  if (!Array.isArray(input.queue) || input.queue.some((id) => typeof id !== "string")) {
    return null;
  }
  if (!Array.isArray(input.graded)) return null;
  const graded = input.graded.filter((entry): entry is GradedEntry => {
    if (!entry || typeof entry !== "object") return false;
    const row = entry as Record<string, unknown>;
    return typeof row.cardId === "string" && isRating(row.rating) && typeof row.at === "number";
  });
  if (graded.length !== input.graded.length) return null;

  let lastGrade: LastGrade | null = null;
  if (input.lastGrade && typeof input.lastGrade === "object") {
    const row = input.lastGrade as Record<string, unknown>;
    if (
      typeof row.cardId === "string" &&
      isRating(row.rating) &&
      typeof row.logId === "string" &&
      typeof row.at === "number" &&
      isCardShape(row.priorCard)
    ) {
      lastGrade = {
        cardId: row.cardId,
        rating: row.rating,
        priorCard: row.priorCard,
        logId: row.logId,
        at: row.at,
      };
    }
  }

  const consecutiveAgain: Record<string, number> = {};
  if (input.consecutiveAgain && typeof input.consecutiveAgain === "object") {
    for (const [id, count] of Object.entries(input.consecutiveAgain)) {
      if (typeof count === "number" && Number.isFinite(count)) {
        consecutiveAgain[id] = Math.max(0, Math.floor(count));
      }
    }
  }

  return {
    version: REVIEW_SESSION_VERSION,
    origin: normalizeOrigin(input.origin),
    courseId: typeof input.courseId === "string" ? input.courseId : null,
    topicId: typeof input.topicId === "string" ? input.topicId : null,
    queue: [...input.queue],
    graded,
    lastGrade,
    consecutiveAgain,
    revealed: input.revealed === true,
    startedAt: typeof input.startedAt === "number" ? input.startedAt : Date.now(),
    endedAt: typeof input.endedAt === "number" ? input.endedAt : null,
  };
}

/**
 * Drops cards that no longer exist, were deleted, or are suspended. The
 * current card survives only if it is still reviewable.
 */
export function pruneQueue(
  session: ReviewSessionState,
  isReviewable: (id: string) => boolean,
): ReviewSessionState {
  const queue = session.queue.filter(isReviewable);
  const lastGrade =
    session.lastGrade && isReviewable(session.lastGrade.cardId)
      ? session.lastGrade
      : null;
  if (queue.length === session.queue.length && lastGrade === session.lastGrade) {
    return session;
  }
  return {
    ...session,
    queue,
    revealed: queue[0] === session.queue[0] ? session.revealed : false,
    lastGrade,
  };
}
