/**
 * Undo support for the review flow (R5-6).
 *
 * A grade writes two rows: the card and a review log. Undo must put both back
 * exactly, in one transaction, and must refuse if the grade is no longer the
 * card's latest — a second grade from another tab means the older one is not
 * safe to reverse. No card is resurrected: if it was deleted, only the log is
 * removed.
 *
 * Hosted mode delegates to the hosted repository. A grade queued offline in
 * the outbox never reached the idempotent RPC, so undo cancels that entry and
 * checks the hosted card instead of looking for a review log.
 */

import { isSupabaseConfigured } from "@/lib/auth/config";
import { getActiveHostedRepository } from "@/lib/database/active-backend";
import { HostedAuthRequiredError } from "@/lib/database/errors";
import { notifyMananDataChanged } from "@/lib/database/events";
import { getMananDatabase } from "@/lib/database/manan/client";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import type { Card } from "@/lib/database/manan/schema";

export type UndoInput = {
  cardId: string;
  logId: string;
  priorCard: Card;
  now?: number;
};

export type UndoResult = "restored" | "log-only" | "refused" | "missing";

async function undoLocalReviewGrade(input: UndoInput): Promise<UndoResult> {
  const db = getMananDatabase();
  const at = input.now ?? Date.now();

  const result = await db.transaction(
    "rw",
    [db.cards, db.reviewLogs],
    async (): Promise<UndoResult> => {
      const log = await db.reviewLogs.get(input.logId);
      if (!log) return "missing";

      const logs = await db.reviewLogs.where("cardId").equals(input.cardId).toArray();
      const latest = logs.reduce<null | { id: string; reviewedAt: number }>(
        (best, row) =>
          best === null || row.reviewedAt > best.reviewedAt ||
          (row.reviewedAt === best.reviewedAt && row.id > best.id)
            ? { id: row.id, reviewedAt: row.reviewedAt }
            : best,
        null,
      );
      if (latest && latest.id !== input.logId) return "refused";

      await db.reviewLogs.delete(input.logId);
      const card = await db.cards.get(input.cardId);
      if (!card) return "log-only";
      if (card.deletedAt !== null) return "log-only";

      await db.cards.put({
        ...card,
        fsrs: input.priorCard.fsrs,
        dueAt: input.priorCard.dueAt,
        suspendedAt: input.priorCard.suspendedAt,
        updatedAt: at,
      });
      return "restored";
    },
  );

  return result;
}

async function undoHostedReviewGrade(
  repository: HostedRepositories,
  input: UndoInput,
): Promise<UndoResult> {
  const at = input.now ?? Date.now();
  const { cancelQueuedReviewGrade } = await import(
    "@/lib/offline/review-outbox"
  );
  const cancelled = await cancelQueuedReviewGrade(input.logId);
  if (cancelled) {
    // The grade never reached the hosted RPC, so the hosted card was not
    // updated by it. Cancel the replay and mirror the local deleted-card rule:
    // a missing/deleted card only loses its queued review.
    const card = await repository.getCard(input.cardId);
    if (!card || card.deletedAt !== null) {
      notifyMananDataChanged();
      return "log-only";
    }
    notifyMananDataChanged();
    return "restored";
  }

  const result = await repository.undoReviewGrade({
    cardId: input.cardId,
    logId: input.logId,
    priorCard: input.priorCard,
    now: at,
  });
  if (result === "restored" || result === "log-only") {
    notifyMananDataChanged();
  }
  return result;
}

export async function undoReviewGrade(input: UndoInput): Promise<UndoResult> {
  const repository = await getActiveHostedRepository();
  if (repository) {
    return undoHostedReviewGrade(repository, input);
  }
  if (isSupabaseConfigured()) {
    throw new HostedAuthRequiredError();
  }
  return undoLocalReviewGrade(input);
}
