import { describe, expect, it } from "vitest";

import type { Card } from "@/lib/database/manan/schema";

import {
  REVIEW_SESSION_VERSION,
  applyGrade,
  createReviewSession,
  currentCardId,
  finishSession,
  isFinished,
  isLeech,
  parseReviewSession,
  progressOf,
  pruneQueue,
  revealCard,
  summarizeSession,
  totalCards,
  undoLastGrade,
  type ReviewSessionState,
} from "./session";

const NOW = 1_760_000_000_000;
const HOUR = 3_600_000;

function card(id: string, overrides: Partial<Card> = {}): Card {
  return {
    id,
    courseId: "course-a",
    topicId: null,
    front: `Front ${id}`,
    back: `Back ${id}`,
    sourceChunkIds: [],
    fsrs: {
      version: 1,
      due: NOW,
      stability: 1,
      difficulty: 5,
      elapsed_days: 0,
      scheduled_days: 0,
      reps: 0,
      lapses: 0,
      learning_steps: 0,
      state: 0,
      last_review: null,
    },
    dueAt: NOW,
    suspendedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  };
}

function session(overrides: Partial<ReviewSessionState> = {}): ReviewSessionState {
  return {
    ...createReviewSession({
      queue: ["a", "b", "c"],
      origin: "/",
      courseId: null,
      topicId: null,
      now: NOW,
    }),
    ...overrides,
  };
}

describe("createReviewSession", () => {
  it("starts unrevealed with the whole queue", () => {
    const state = session();
    expect(state.version).toBe(REVIEW_SESSION_VERSION);
    expect(state.queue).toEqual(["a", "b", "c"]);
    expect(state.revealed).toBe(false);
    expect(currentCardId(state)).toBe("a");
    expect(isFinished(state)).toBe(false);
    expect(totalCards(state)).toBe(3);
  });

  it("falls back to Today for an unsafe origin", () => {
    const state = createReviewSession({
      queue: [],
      origin: "https://example.com",
      courseId: null,
      topicId: null,
      now: NOW,
    });
    expect(state.origin).toBe("/");
  });
});

describe("reveal and grade", () => {
  it("reveals the current card", () => {
    expect(revealCard(session()).revealed).toBe(true);
  });

  it("advances only the current card", () => {
    const state = applyGrade(revealCard(session()), {
      cardId: "b",
      rating: 3,
      priorCard: card("b"),
      logId: "log-b",
      at: NOW + 1000,
    });
    expect(state.queue).toEqual(["a", "b", "c"]);
    expect(state.graded).toEqual([]);
  });

  it("records the grade and moves to the next card", () => {
    const state = applyGrade(revealCard(session()), {
      cardId: "a",
      rating: 3,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 1000,
    });
    expect(state.queue).toEqual(["b", "c"]);
    expect(state.graded).toEqual([{ cardId: "a", rating: 3, at: NOW + 1000 }]);
    expect(state.lastGrade?.logId).toBe("log-a");
    expect(state.revealed).toBe(false);
    expect(currentCardId(state)).toBe("b");
  });

  it("marks the session ended when the last card is graded", () => {
    let state = session({ queue: ["a"] });
    state = applyGrade(state, {
      cardId: "a",
      rating: 4,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 2000,
    });
    expect(isFinished(state)).toBe(true);
    expect(state.endedAt).toBe(NOW + 2000);
  });

  it("counts a card's Again grades and resets them on a better grade", () => {
    let state = session({ queue: ["a"] });
    state = applyGrade(state, {
      cardId: "a",
      rating: 1,
      priorCard: card("a"),
      logId: "l1",
      at: NOW + 1,
    });
    expect(state.consecutiveAgain.a).toBe(1);

    const undone = undoLastGrade(state)!.session;
    const better = applyGrade(undone, {
      cardId: "a",
      rating: 3,
      priorCard: card("a"),
      logId: "l2",
      at: NOW + 2,
    });
    expect(better.consecutiveAgain.a).toBe(0);
  });
});

describe("undo", () => {
  it("returns the card to the front and removes the grade", () => {
    const graded = applyGrade(session(), {
      cardId: "a",
      rating: 2,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 100,
    });
    const undone = undoLastGrade(graded);
    expect(undone).not.toBeNull();
    expect(undone!.session.queue).toEqual(["a", "b", "c"]);
    expect(undone!.session.graded).toEqual([]);
    expect(undone!.session.lastGrade).toBeNull();
    expect(undone!.lastGrade.logId).toBe("log-a");
    expect(undone!.session.revealed).toBe(false);
  });

  it("refuses when no grade is recorded", () => {
    expect(undoLastGrade(session())).toBeNull();
  });

  it("restores the consecutive Again count", () => {
    const graded = applyGrade(session(), {
      cardId: "a",
      rating: 1,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 1,
    });
    expect(undoLastGrade(graded)!.session.consecutiveAgain.a).toBe(0);
  });

  it("allows only one undo", () => {
    const graded = applyGrade(session(), {
      cardId: "a",
      rating: 3,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 1,
    });
    const undone = undoLastGrade(graded)!.session;
    expect(undoLastGrade(undone)).toBeNull();
  });
});

describe("progress and summary", () => {
  it("reports done over total", () => {
    const graded = applyGrade(session(), {
      cardId: "a",
      rating: 3,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 1,
    });
    expect(progressOf(graded)).toEqual({ done: 1, total: 3, percent: 1 / 3 });
  });

  it("summarises a distribution and retention", () => {
    let state = session({ queue: ["a", "b", "c", "d"] });
    const grades = [1, 2, 3, 4] as const;
    grades.forEach((rating, index) => {
      state = applyGrade(state, {
        cardId: String.fromCharCode(97 + index),
        rating,
        priorCard: card(String.fromCharCode(97 + index)),
        logId: `log-${index}`,
        at: NOW + index,
      });
    });
    const summary = summarizeSession(state, NOW + HOUR);
    expect(summary.reviewed).toBe(4);
    expect(summary.again).toBe(1);
    expect(summary.hard).toBe(1);
    expect(summary.good).toBe(1);
    expect(summary.easy).toBe(1);
    expect(summary.retention).toBe(0.5);
    expect(summary.remaining).toBe(0);
    expect(summary.minutes).toBe(60);
  });

  it("is zero-safe on an empty session", () => {
    const summary = summarizeSession(finishSession(session({ queue: [] }), NOW), NOW);
    expect(summary.reviewed).toBe(0);
    expect(summary.retention).toBe(0);
  });
});

describe("leech rule", () => {
  it("flags four lapses", () => {
    expect(isLeech(card("a", { fsrs: { ...card("a").fsrs, lapses: 4 } }), 0)).toBe(true);
  });

  it("flags three Again grades in a row", () => {
    expect(isLeech(card("a"), 3)).toBe(true);
    expect(isLeech(card("a"), 2)).toBe(false);
  });
});

describe("parseReviewSession", () => {
  it("round-trips a valid session", () => {
    const state = applyGrade(session(), {
      cardId: "a",
      rating: 3,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 1,
    });
    const parsed = parseReviewSession(JSON.parse(JSON.stringify(state)));
    expect(parsed).not.toBeNull();
    expect(parsed!.queue).toEqual(["b", "c"]);
    expect(parsed!.lastGrade?.priorCard.id).toBe("a");
  });

  it("rejects an unknown version, a bad queue and bad grades", () => {
    expect(parseReviewSession({ ...session(), version: 2 })).toBeNull();
    expect(parseReviewSession({ ...session(), queue: [1, 2] })).toBeNull();
    expect(
      parseReviewSession({
        ...session(),
        graded: [{ cardId: "a", rating: 9, at: NOW }],
      }),
    ).toBeNull();
    expect(parseReviewSession(null)).toBeNull();
    expect(parseReviewSession("nope")).toBeNull();
  });

  it("drops an invalid lastGrade but keeps the session", () => {
    const parsed = parseReviewSession({ ...session(), lastGrade: { cardId: "a" } });
    expect(parsed).not.toBeNull();
    expect(parsed!.lastGrade).toBeNull();
  });

  it("restores an absolute origin only", () => {
    expect(parseReviewSession({ ...session(), origin: "https://evil.test" })!.origin).toBe("/");
    expect(
      parseReviewSession({ ...session(), origin: "/courses?courseId=x" })!.origin,
    ).toBe("/courses?courseId=x");
  });
});

describe("pruneQueue", () => {
  it("keeps the current card and its revealed state when it survives", () => {
    const state = pruneQueue(revealCard(session()), (id) => id !== "c");
    expect(state.queue).toEqual(["a", "b"]);
    expect(state.revealed).toBe(true);
  });

  it("hides the answer when the current card is removed", () => {
    const state = pruneQueue(revealCard(session()), (id) => id !== "a");
    expect(state.queue).toEqual(["b", "c"]);
    expect(state.revealed).toBe(false);
  });

  it("drops a lastGrade whose card is gone", () => {
    const graded = applyGrade(session(), {
      cardId: "a",
      rating: 3,
      priorCard: card("a"),
      logId: "log-a",
      at: NOW + 1,
    });
    expect(pruneQueue(graded, (id) => id !== "a").lastGrade).toBeNull();
  });
});
