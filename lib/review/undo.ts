/**
 * Undo support for the review flow (R5-6).
 *
 * A grade writes two rows: the card and a review log. Undo must put both back
 * exactly, in one transaction, and must refuse if the grade is no longer the
 * card's latest — a second grade from another tab means the older one is not
 * safe to reverse. No card is resurrected: if it was deleted, only the log is
 * removed.
 */

import { getMananDatabase } from "@/lib/db/manan/client";
import type { Card } from "@/lib/db/manan/schema";

export type UndoInput = {
  cardId: string;
  logId: string;
  priorCard: Card;
  now?: number;
};

export type UndoResult = "restored" | "log-only" | "refused" | "missing";

export async function undoReviewGrade(input: UndoInput): Promise<UndoResult> {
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
