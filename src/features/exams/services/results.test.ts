import { describe, expect, it } from "vitest";

import type { Answer, ExamAttempt, Question } from "@/lib/database/manan/schema";

import { emptyStructure } from "./paper";
import {
  bestAndLatest,
  compareAttempt,
  formatDuration,
  previousAttempt,
  summariseAttempt,
} from "./results";

const NOW = Date.parse("2026-10-01T09:00:00Z");

function question(id: string, marks: number): Question {
  return {
    id,
    courseId: "course",
    topicId: null,
    paperId: "paper",
    prompt: `Question ${id}`,
    type: "short",
    marks,
    criteria: [{ id: `${id}-c`, text: "Criterion", marks }],
    modelAnswer: null,
    origin: "imported",
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
  };
}

function answer(
  id: string,
  questionId: string,
  patch: Partial<Answer> = {},
): Answer {
  return {
    id,
    questionId,
    courseId: "course",
    sessionId: null,
    attemptId: "attempt",
    text: "An answer.",
    wordCount: 2,
    seconds: 120,
    markedBy: "ai",
    markAwarded: null,
    markTotal: 10,
    criterionMarks: [],
    feedback: null,
    errorKinds: [],
    isEstimate: false,
    rawResponseId: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...patch,
  };
}

function attempt(id: string, patch: Partial<ExamAttempt> = {}): ExamAttempt {
  return {
    id,
    paperId: "paper",
    courseId: "course",
    startedAt: NOW,
    durationMinutes: 120,
    submittedAt: NOW + 60_000,
    markAwarded: 10,
    markTotal: 20,
    markedBy: "ai",
    createdAt: NOW,
    updatedAt: NOW,
    ...patch,
  };
}

describe("summariseAttempt", () => {
  const structure = emptyStructure("Paper");
  structure.sections = [
    {
      ...structure.sections[0],
      id: "s1",
      title: "Section I",
      questions: [
        { ...structure.sections[0].questions[0], id: "q1", number: "1", marks: 10, sectionTitle: "Section I" },
      ],
    },
    {
      ...structure.sections[0],
      id: "s2",
      title: "Section II",
      questions: [
        { ...structure.sections[0].questions[0], id: "q2", number: "2", marks: 10, sectionTitle: "Section II" },
      ],
    },
  ];

  it("totals marks, counts answers and flags estimates", () => {
    const summary = summariseAttempt({
      questions: [question("q1", 10), question("q2", 10)],
      answers: [
        answer("a1", "q1", { markAwarded: 7, seconds: 600, isEstimate: true, errorKinds: ["structure"] }),
        answer("a2", "q2", { markAwarded: 4, seconds: 300, markedBy: "self", text: "" }),
      ],
      structure,
    });
    expect(summary.total).toBe(20);
    expect(summary.awarded).toBe(11);
    expect(summary.percentage).toBe(55);
    expect(summary.answered).toBe(1);
    expect(summary.unanswered).toBe(1);
    expect(summary.marked).toBe(2);
    expect(summary.hasEstimate).toBe(true);
    expect(summary.sections.map((section) => section.title)).toEqual([
      "Section I",
      "Section II",
    ]);
    expect(summary.sections.map((section) => section.seconds)).toEqual([600, 300]);
  });

  it("computes the error mix over tagged answers", () => {
    const summary = summariseAttempt({
      questions: [question("q1", 10), question("q2", 10)],
      answers: [
        answer("a1", "q1", { markAwarded: 5, errorKinds: ["structure", "no-evidence"] }),
        answer("a2", "q2", { markAwarded: 6, errorKinds: ["structure"] }),
      ],
      structure: null,
    });
    const structureEntry = summary.errorMix.find((entry) => entry.kind === "structure");
    expect(structureEntry?.count).toBe(2);
    expect(structureEntry?.share).toBe(67);
    expect(summary.taggedAnswers).toBe(2);
    expect(summary.sections[0].title).toBe("Paper");
  });

  it("returns null percentage when nothing is marked", () => {
    const summary = summariseAttempt({ questions: [question("q1", 10)], answers: [] });
    expect(summary.percentage).toBeNull();
    expect(summary.awarded).toBe(0);
    expect(summary.marked).toBe(0);
  });
});

describe("comparison", () => {
  it("compares with the previous attempt", () => {
    const first = summariseAttempt({
      questions: [question("q1", 10)],
      answers: [answer("a1", "q1", { markAwarded: 5 })],
    });
    const second = summariseAttempt({
      questions: [question("q1", 10)],
      answers: [answer("a2", "q1", { markAwarded: 8 })],
    });
    expect(compareAttempt(second, first)).toEqual({
      current: 80,
      previous: 50,
      delta: 30,
      direction: "up",
    });
    expect(compareAttempt(second, null)).toBeNull();
  });

  it("picks the most recent earlier submitted attempt", () => {
    const current = attempt("3", { startedAt: NOW + 2000 });
    const older = attempt("1", { startedAt: NOW });
    const newer = attempt("2", { startedAt: NOW + 1000 });
    const draft = attempt("4", { startedAt: NOW + 500, submittedAt: null });
    expect(previousAttempt([older, newer, draft, current], current)?.id).toBe("2");
  });

  it("picks best and latest", () => {
    const attempts = [
      attempt("a", { markAwarded: 10, startedAt: NOW }),
      attempt("b", { markAwarded: 17, startedAt: NOW + 1000 }),
      attempt("c", { markAwarded: 15, startedAt: NOW + 2000 }),
      attempt("d", { submittedAt: null, startedAt: NOW + 3000 }),
    ];
    const pair = bestAndLatest(attempts);
    expect(pair.best?.id).toBe("b");
    expect(pair.latest?.id).toBe("c");
  });

  it("formats section durations", () => {
    expect(formatDuration(0)).toBe("0 min");
    expect(formatDuration(30)).toBe("under a minute");
    expect(formatDuration(1800)).toBe("30 min");
    expect(formatDuration(4500)).toBe("1 h 15 min");
    expect(formatDuration(7200)).toBe("2 h");
  });
});
