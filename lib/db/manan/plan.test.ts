import "fake-indexeddb/auto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "./database";
import {
  addCards,
  addCourse,
  addPlanBlocks,
  deleteAllData,
  deletePlanBlock,
  listPlanBlocks,
  reviewCard,
  updatePlanBlock,
} from "./repositories";

const T0 = Date.UTC(2026, 0, 10, 8, 0, 0);
const T1 = T0 + 86_400_000;
const clockAt = (at: number) => () => at;
const db = getMananDatabase();

beforeEach(async () => {
  await deleteAllData();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe("plan blocks", () => {
  it("stores blocks by local date and reads an inclusive range in order", async () => {
    const rows = await addPlanBlocks(
      [
        { date: "2026-01-10", kind: "review", minutes: 20, order: 1 },
        { date: "2026-01-10", kind: "study", minutes: 40, order: 0 },
        { date: "2026-01-12", kind: "practice", minutes: 30 },
        { date: "2026-02-01", kind: "paper", minutes: 60 },
      ],
      clockAt(T0),
    );

    expect(rows).toHaveLength(4);
    expect(rows.every((row) => row.state === "planned")).toBe(true);
    expect(new Set(rows.map((row) => row.id)).size).toBe(4);

    const range = await listPlanBlocks("2026-01-10", "2026-01-12");
    expect(range.map((row) => `${row.date}:${row.kind}`)).toEqual([
      "2026-01-10:study",
      "2026-01-10:review",
      "2026-01-12:practice",
    ]);

    expect(await listPlanBlocks()).toHaveLength(4);
  });

  it("moves a block and records where it came from", async () => {
    const [block] = await addPlanBlocks(
      [{ date: "2026-01-10", kind: "study", minutes: 30 }],
      clockAt(T0),
    );

    await updatePlanBlock(
      block.id,
      { date: "2026-01-11", movedFrom: block.date, minutes: 45 },
      clockAt(T1),
    );

    const [stored] = await listPlanBlocks();
    expect(stored.date).toBe("2026-01-11");
    expect(stored.movedFrom).toBe("2026-01-10");
    expect(stored.minutes).toBe(45);
    expect(stored.updatedAt).toBe(T1);
  });

  it("never changes a card's due date when the plan moves", async () => {
    const course = await addCourse(
      {
        code: "plan-course",
        title: "Plan Course",
        nesaCode: null,
        preliminaryCode: null,
        color: "indigo",
        syllabusVersionId: null,
        topics: [],
      },
      clockAt(T0),
    );
    const [card] = await addCards(
      [{ courseId: course.id, front: "Q", back: "A" }],
      clockAt(T0),
    );

    // Grade once so the card has a real scheduled interval.
    const graded = await reviewCard(card.id, 3, { now: T0 });
    const dueAt = graded?.card.dueAt;
    expect(dueAt).toBeDefined();

    const [block] = await addPlanBlocks(
      [{ date: "2026-01-10", kind: "review", courseId: course.id, minutes: 20 }],
      clockAt(T0),
    );
    await updatePlanBlock(block.id, { date: "2026-01-14" }, clockAt(T1));
    await updatePlanBlock(block.id, { state: "skipped" }, clockAt(T1));

    const stored = await db.cards.get(card.id);
    expect(stored?.dueAt).toBe(dueAt);
    expect(stored?.fsrs.due).toBe(dueAt);
  });

  it("deletes one block and leaves the rest", async () => {
    const [first, second] = await addPlanBlocks(
      [
        { date: "2026-01-10", kind: "review", minutes: 20 },
        { date: "2026-01-10", kind: "study", minutes: 30, order: 1 },
      ],
      clockAt(T0),
    );

    await deletePlanBlock(first.id);

    const rows = await listPlanBlocks();
    expect(rows.map((row) => row.id)).toEqual([second.id]);
  });
});
