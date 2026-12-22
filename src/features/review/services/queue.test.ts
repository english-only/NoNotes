import { describe, expect, it } from "vitest";

import type { Card, CardFsrsState } from "@/lib/database/manan/schema";

import { buildReviewQueue, nextDueAt, queueStats, uniqueCardIds } from "./queue";

const NOW = Date.UTC(2026, 5, 15, 9, 0, 0);
const HOUR = 3_600_000;
const DAY = 86_400_000;

function fsrs(overrides: Partial<CardFsrsState> = {}): CardFsrsState {
  return {
    version: 1,
    due: NOW,
    stability: 1,
    difficulty: 5,
    elapsed_days: 0,
    scheduled_days: 0,
    reps: 1,
    lapses: 0,
    learning_steps: 0,
    state: 2,
    last_review: NOW - DAY,
    ...overrides,
  };
}

function card(id: string, overrides: Partial<Card> = {}): Card {
  const state = overrides.fsrs ?? fsrs();
  return {
    id,
    courseId: "course-a",
    topicId: null,
    front: "Front",
    back: "Back",
    sourceChunkIds: [],
    fsrs: state,
    dueAt: state.due,
    suspendedAt: null,
    createdAt: NOW - DAY,
    updatedAt: NOW - DAY,
    deletedAt: null,
    ...overrides,
  };
}

describe("buildReviewQueue", () => {
  it("puts overdue reviews before reviews due today, and new cards last", () => {
    const overdue = card("overdue", { fsrs: fsrs({ due: NOW - 3 * DAY }) });
    const dueToday = card("today", { fsrs: fsrs({ due: NOW - HOUR }) });
    const newOverdue = card("new-overdue", { fsrs: fsrs({ due: NOW - 2 * DAY, reps: 0 }) });
    const newToday = card("new-today", { fsrs: fsrs({ due: NOW - HOUR, reps: 0 }) });

    const queue = buildReviewQueue([newToday, dueToday, newOverdue, overdue], NOW);
    expect(queue.map((item) => item.id)).toEqual([
      "overdue",
      "today",
      "new-overdue",
      "new-today",
    ]);
  });

  it("is deterministic and stable for equal due dates", () => {
    const a = card("a", { courseId: "b" });
    const b = card("b", { courseId: "a" });
    const first = buildReviewQueue([a, b], NOW).map((item) => item.id);
    const second = buildReviewQueue([b, a], NOW).map((item) => item.id);
    expect(first).toEqual(["b", "a"]);
    expect(second).toEqual(first);
  });

  it("drops suspended and deleted cards", () => {
    const queue = buildReviewQueue(
      [
        card("ok"),
        card("suspended", { suspendedAt: NOW }),
        card("deleted", { deletedAt: NOW }),
      ],
      NOW,
    );
    expect(queue.map((item) => item.id)).toEqual(["ok"]);
  });

  it("does not mutate its input", () => {
    const input = [card("b"), card("a")];
    const before = input.map((item) => item.id);
    buildReviewQueue(input, NOW);
    expect(input.map((item) => item.id)).toEqual(before);
  });
});

describe("queueStats", () => {
  it("counts overdue, new and learning cards", () => {
    const stats = queueStats(
      [
        card("overdue", { fsrs: fsrs({ due: NOW - 2 * DAY }) }),
        card("new", { fsrs: fsrs({ reps: 0, state: 0 }) }),
        card("learning", { fsrs: fsrs({ state: 1 }) }),
      ],
      NOW,
    );
    expect(stats).toEqual({ total: 3, overdue: 1, newCards: 1, learning: 1 });
  });

  it("is zero for an empty queue", () => {
    expect(queueStats([], NOW)).toEqual({ total: 0, overdue: 0, newCards: 0, learning: 0 });
  });
});

describe("nextDueAt", () => {
  it("returns the earliest future due instant", () => {
    const soon = card("soon", { dueAt: NOW + HOUR, fsrs: fsrs({ due: NOW + HOUR }) });
    const later = card("later", { dueAt: NOW + DAY, fsrs: fsrs({ due: NOW + DAY }) });
    const past = card("past", { dueAt: NOW - DAY });
    expect(nextDueAt([later, soon, past], NOW)).toBe(NOW + HOUR);
  });

  it("ignores suspended and deleted cards", () => {
    expect(
      nextDueAt(
        [
          card("suspended", { dueAt: NOW + HOUR, suspendedAt: NOW }),
          card("deleted", { dueAt: NOW + HOUR, deletedAt: NOW }),
        ],
        NOW,
      ),
    ).toBeNull();
  });
});

describe("uniqueCardIds", () => {
  it("keeps first appearance order", () => {
    expect(uniqueCardIds(["b", "a", "b", "c"])).toEqual(["b", "a", "c"]);
  });
});
