/**
 * Review outbox (SPEC §16.6, REVIEW-10).
 *
 * Hosted review grades are queued with a client-generated `logId` and replayed
 * through the idempotent `apply_review_log_idempotent` RPC. The outbox entry is
 * only removed after the RPC succeeds or reports the log as a duplicate, so a
 * network failure can be retried with the exact same `logId` without double
 * updating the card or writing a second review log.
 *
 * Wiring rule: Dexie remains the local/demo backend until full cutover. When
 * Supabase is configured and a browser auth user exists, `gradeCardWithOutbox`
 * uses hosted repositories; when offline (or on a transient network failure)
 * it schedules locally with the same pinned FSRS helper and enqueues the grade
 * for replay. Otherwise it delegates to the existing Dexie `reviewCard`.
 */

"use client";

import { isSupabaseConfigured } from "@/lib/auth/config";
import { getActiveHostedRepository } from "@/lib/database/active-backend";
import { HostedAuthRequiredError } from "@/lib/database/errors";
import {
  HostedRepositoryError,
  scheduleHostedReview,
  toHostedReviewSnapshot,
  type HostedRepositories,
  type HostedReviewSnapshot,
  type ReviewResult,
} from "@/lib/database/hosted/repositories";
import { reviewCard as reviewCardLocal } from "@/lib/database/manan/repositories";
import { systemClock } from "@/utils/clock";
import type { CardFsrsState, ReviewRating } from "@/lib/database/manan/schema";
import { newId } from "@/utils/ids";

import {
  enqueueOutboxEntry,
  flushOutbox,
  listOutboxEntries,
  removeOutboxEntry,
  type TimeInput,
} from "./outbox";

export const REVIEW_OUTBOX_KIND = "manan.review.grade" as const;

export type QueuedReviewGrade = {
  /** Generated once at enqueue time and reused on every replay. */
  logId: string;
  cardId: string;
  rating: ReviewRating;
  elapsedMs: number;
  reviewedAt: number;
  review: HostedReviewSnapshot;
  fsrs: CardFsrsState;
  dueAt: number;
};

export type QueuedReviewGradeInput = Omit<QueuedReviewGrade, "logId">;

function isQueuedReviewGrade(value: unknown): value is QueuedReviewGrade {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.logId === "string" &&
    record.logId.length > 0 &&
    typeof record.cardId === "string" &&
    record.cardId.length > 0 &&
    (record.rating === 1 ||
      record.rating === 2 ||
      record.rating === 3 ||
      record.rating === 4) &&
    typeof record.elapsedMs === "number" &&
    Number.isFinite(record.elapsedMs) &&
    typeof record.reviewedAt === "number" &&
    Number.isFinite(record.reviewedAt) &&
    typeof record.dueAt === "number" &&
    Number.isFinite(record.dueAt) &&
    record.review !== null &&
    typeof record.review === "object" &&
    record.fsrs !== null &&
    typeof record.fsrs === "object"
  );
}

/**
 * Queue one hosted review grade. The log id is generated here once (never by
 * the RPC) so retries are byte-for-byte idempotent.
 */
export async function enqueueReviewGrade(
  input: QueuedReviewGradeInput,
  now?: TimeInput,
): Promise<QueuedReviewGrade> {
  const logId = newId(() => input.reviewedAt);
  const payload: QueuedReviewGrade = { ...input, logId };
  await enqueueOutboxEntry(REVIEW_OUTBOX_KIND, payload, now);
  return payload;
}

/**
 * Remove a queued review grade by its client-generated logId. Used when the
 * learner undoes a grade that was only queued offline and never reached the
 * idempotent RPC. Returns true when at least one entry was removed.
 */
export async function cancelQueuedReviewGrade(logId: string): Promise<boolean> {
  if (!logId) return false;
  const entries = await listOutboxEntries(REVIEW_OUTBOX_KIND);
  let removed = false;
  for (const entry of entries) {
    const payload = entry.payload;
    if (
      payload &&
      typeof payload === "object" &&
      !Array.isArray(payload) &&
      (payload as { logId?: unknown }).logId === logId
    ) {
      await removeOutboxEntry(entry.id);
      removed = true;
    }
  }
  return removed;
}

/**
 * Replay queued review grades through the idempotent RPC. Success and
 * duplicates both remove the entry; network errors leave it for the next
 * flush. Returns the number of entries processed this run.
 */
export async function flushReviewOutbox(
  repo: Pick<HostedRepositories, "applyQueuedReview">,
): Promise<number> {
  const summary = await flushOutbox({
    kinds: [REVIEW_OUTBOX_KIND],
    handler: async (entry) => {
      if (!isQueuedReviewGrade(entry.payload)) {
        throw new Error("Queued review payload is malformed.");
      }
      const result = await repo.applyQueuedReview(entry.payload);
      if (!result.applied && !result.duplicate) {
        throw new Error("Queued review replay was not applied.");
      }
      // Success or duplicate: the handler resolves so the outbox removes the
      // entry once. No second card update happens client-side.
    },
  });
  return summary.processed;
}

function isTransientHostedError(cause: unknown): boolean {
  if (cause instanceof HostedRepositoryError) {
    return (
      cause.code === "network" ||
      cause.code === "query_failed" ||
      cause.code === "rpc_failed"
    );
  }
  if (cause instanceof Error) {
    return /fetch|network|offline|timeout|timed out|abort|econn|enotfound/i.test(
      cause.message,
    );
  }
  return false;
}

/**
 * Resolve the hosted repository for the signed-in browser user. Returns null
 * when Supabase is not configured, outside the browser, or signed out, so the
 * caller can fall back to the local/demo Dexie path.
 */
export async function resolveHostedRepository(): Promise<HostedRepositories | null> {
  return getActiveHostedRepository();
}

export type GradeCardWithOutboxInput = {
  cardId: string;
  rating: ReviewRating;
  elapsedMs?: number;
  now?: number;
  /** Injectable hosted repository (tests, or callers that already resolved one). */
  repo?: HostedRepositories;
  /** Override navigator.onLine for tests; defaults to the browser state. */
  online?: boolean;
};

function browserOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

/**
 * Grade a card through the right backend:
 * - hosted online: flush pending grades, then call the idempotent RPC;
 * - hosted offline / transient failure: compute FSRS locally and enqueue;
 * - local/demo: the existing Dexie `reviewCard`.
 */
export async function gradeCardWithOutbox(
  input: GradeCardWithOutboxInput,
): Promise<ReviewResult | null> {
  let repo = input.repo;
  if (!repo) {
    const hosted = await resolveHostedRepository();
    if (!hosted) {
      if (isSupabaseConfigured()) {
        throw new HostedAuthRequiredError();
      }
      return reviewCardLocal(input.cardId, input.rating, {
        elapsedMs: input.elapsedMs,
        now: input.now,
      });
    }
    repo = hosted;
  }

  const at = input.now ?? systemClock();
  const elapsedMs = Math.max(0, Math.round(input.elapsedMs ?? 0));
  const online = input.online ?? browserOnline();

  if (online) {
    try {
      await flushReviewOutbox(repo);
    } catch {
      // Pending entries stay queued; a flush failure must not block grading.
    }
    try {
      return await repo.reviewCard(input.cardId, input.rating, {
        elapsedMs,
        now: at,
      });
    } catch (cause) {
      if (!isTransientHostedError(cause)) throw cause;
      // Transient/network failure: fall through and queue locally.
    }
  }

  const card = await repo.getCard(input.cardId);
  if (!card) return null;
  const scheduled = scheduleHostedReview(card, input.rating, at, elapsedMs);
  const queued = await enqueueReviewGrade({
    cardId: card.id,
    rating: input.rating,
    elapsedMs,
    reviewedAt: at,
    review: toHostedReviewSnapshot(scheduled.log),
    fsrs: scheduled.card.fsrs,
    dueAt: scheduled.card.dueAt,
  });
  return {
    card: scheduled.card,
    log: { ...scheduled.log, id: queued.logId },
    intervalPreview: scheduled.intervalPreview,
  };
}
