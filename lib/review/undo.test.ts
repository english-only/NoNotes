import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "@/lib/db/manan/client";
import { addCards, listReviewLogs, reviewCard } from "@/lib/db/manan/repositories";

import { undoReviewGrade } from "./undo";

const T0 = 1_760_000_000_000;
const MINUTE = 60_000;

async function resetDatabase() {
  const db = getMananDatabase();
  await db.open();
  for (const table of db.tables) await table.clear();
}

beforeEach(async () => {
  await resetDatabase();
});

afterAll(() => {
  getMananDatabase().close();
});

async function seededCard() {
  const [card] = await addCards(
    [{ courseId: "course-1", front: "What is a derivative?", back: "A rate of change." }],
    () => T0,
  );
  return card;
}

describe("undoReviewGrade", () => {
  it("restores the exact pre-review scheduler state and removes the log", async () => {
    const card = await seededCard();
    const before = await getMananDatabase().cards.get(card.id);
    expect(before).toBeTruthy();

    const review = await reviewCard(card.id, 3, { now: T0 + 5 * MINUTE });
    expect(review).not.toBeNull();

    const result = await undoReviewGrade({
      cardId: card.id,
      logId: review!.log.id,
      priorCard: before!,
      now: T0 + 6 * MINUTE,
    });
    expect(result).toBe("restored");

    const restored = await getMananDatabase().cards.get(card.id);
    expect(restored!.fsrs).toEqual(before!.fsrs);
    expect(restored!.dueAt).toBe(before!.dueAt);
    expect(restored!.suspendedAt).toBe(before!.suspendedAt);
    expect(await listReviewLogs()).toHaveLength(0);
  });

  it("refuses to undo a grade that is not the latest for the card", async () => {
    const card = await seededCard();
    const before = await getMananDatabase().cards.get(card.id);
    const first = await reviewCard(card.id, 3, { now: T0 + MINUTE });
    const second = await reviewCard(card.id, 4, { now: T0 + 2 * MINUTE });
    expect(first && second).toBeTruthy();

    const result = await undoReviewGrade({
      cardId: card.id,
      logId: first!.log.id,
      priorCard: before!,
      now: T0 + 3 * MINUTE,
    });
    expect(result).toBe("refused");
    expect(await listReviewLogs()).toHaveLength(2);
  });

  it("removes only the log when the card was soft-deleted", async () => {
    const card = await seededCard();
    const before = await getMananDatabase().cards.get(card.id);
    const review = await reviewCard(card.id, 2, { now: T0 + MINUTE });
    await getMananDatabase().cards.update(card.id, { deletedAt: T0 + 2 * MINUTE });

    const result = await undoReviewGrade({
      cardId: card.id,
      logId: review!.log.id,
      priorCard: before!,
      now: T0 + 3 * MINUTE,
    });
    expect(result).toBe("log-only");

    const stored = await getMananDatabase().cards.get(card.id);
    expect(stored!.deletedAt).not.toBeNull();
    expect(stored!.fsrs).toEqual(review!.card.fsrs);
  });

  it("reports a missing log", async () => {
    const card = await seededCard();
    const result = await undoReviewGrade({
      cardId: card.id,
      logId: "00000000-0000-7000-8000-000000000000",
      priorCard: card,
      now: T0 + MINUTE,
    });
    expect(result).toBe("missing");
  });
});
