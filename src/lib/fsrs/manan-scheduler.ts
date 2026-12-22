/**
 * The Manan FSRS adapter (D-06).
 *
 * Parameters are fixed and declared once. Fuzz is off, so two runs with the
 * same inputs produce the same state; the clock is passed in, never read here.
 * `ts-fsrs` is pinned to 5.4.1 and its golden outputs are not to be changed.
 */

import { createEmptyCard, fsrs, Rating, type Card, type Grade } from "ts-fsrs";

import type { CardFsrsState, ReviewRating } from "@/lib/database/manan/schema";

export const FSRS_PARAMETERS = {
  request_retention: 0.9,
  maximum_interval: 36500,
  enable_fuzz: false,
  enable_short_term: true,
  learning_steps: ["1m", "10m"] as const,
  relearning_steps: ["10m"] as const,
} as const;

const SCHEDULER = fsrs({
  request_retention: FSRS_PARAMETERS.request_retention,
  maximum_interval: FSRS_PARAMETERS.maximum_interval,
  enable_fuzz: FSRS_PARAMETERS.enable_fuzz,
  enable_short_term: FSRS_PARAMETERS.enable_short_term,
  learning_steps: [...FSRS_PARAMETERS.learning_steps],
  relearning_steps: [...FSRS_PARAMETERS.relearning_steps],
});

const GRADE_BY_RATING = {
  1: Rating.Again,
  2: Rating.Hard,
  3: Rating.Good,
  4: Rating.Easy,
} as const satisfies Record<ReviewRating, Grade>;

export function toTsCard(state: CardFsrsState): Card {
  return {
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    elapsed_days: state.elapsed_days,
    scheduled_days: state.scheduled_days,
    reps: state.reps,
    lapses: state.lapses,
    learning_steps: state.learning_steps,
    state: state.state,
    last_review:
      state.last_review === null ? undefined : new Date(state.last_review),
  };
}

export function fromTsCard(card: Card): CardFsrsState {
  return {
    version: 1,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state,
    last_review: card.last_review ? card.last_review.getTime() : null,
  };
}

/** A brand-new card, due at `now`. */
export function createInitialState(now: number): CardFsrsState {
  return fromTsCard(createEmptyCard(new Date(now)));
}

export type SchedulingLog = {
  state: number;
  stability: number;
  difficulty: number;
  due: number;
  scheduled_days: number;
  elapsed_days: number;
  last_elapsed_days: number;
  learning_steps: number;
};

export type NextReview = {
  nextState: CardFsrsState;
  dueAt: number;
  log: SchedulingLog;
};

export function computeNextReview(
  state: CardFsrsState,
  rating: ReviewRating,
  now: number,
): NextReview {
  const grade = GRADE_BY_RATING[rating];
  if (grade === undefined) throw new Error(`Invalid rating: ${rating}`);
  const { card, log } = SCHEDULER.next(toTsCard(state), new Date(now), grade);
  return {
    nextState: fromTsCard(card),
    dueAt: card.due.getTime(),
    log: {
      state: log.state,
      stability: log.stability,
      difficulty: log.difficulty,
      due: log.due.getTime(),
      scheduled_days: log.scheduled_days,
      elapsed_days: log.elapsed_days,
      last_elapsed_days: log.last_elapsed_days,
      learning_steps: log.learning_steps,
    },
  };
}

/** The four due instants for the rating buttons, in ms after `now`. */
export function previewDueDates(state: CardFsrsState, now: number) {
  const out = {} as Record<ReviewRating, number>;
  for (const rating of [1, 2, 3, 4] as ReviewRating[]) {
    out[rating] = computeNextReview(state, rating, now).dueAt;
  }
  return out;
}

/** Due intervals (in ms from `now`) for each grade, for the rating buttons. */
export function previewIntervals(
  state: CardFsrsState,
  now: number,
): Record<ReviewRating, number> {
  const due = previewDueDates(state, now);
  return {
    1: due[1] - now,
    2: due[2] - now,
    3: due[3] - now,
    4: due[4] - now,
  };
}

/** "10 min", "3 h", "12 d", "8 mo" — compact, for the rating row. */
export function formatInterval(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} d`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} mo`;
  return `${Math.round(months / 12)} y`;
}

export const RATING_LABELS: Record<ReviewRating, string> = {
  1: "Again",
  2: "Hard",
  3: "Good",
  4: "Easy",
};
