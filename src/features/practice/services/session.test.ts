import { describe, expect, it } from "vitest";

import type { Answer, Question } from "@/lib/database/manan/schema";
import {
  buildPracticeQueue,
  formatMark,
  nextUnansweredIndex,
  summariseSession,
} from "./session";

function makeQuestion(id: string, overrides: Partial<Question> = {}): Question {
  return {
    id,
    courseId: "c1",
    topicId: "t1",
    paperId: null,
    prompt: `Question ${id}`,
    type: "short",
    marks: 4,
    criteria: [{ id: `${id}-c`, text: "Answer", marks: 4 }],
    modelAnswer: null,
    origin: "imported",
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...overrides,
  };
}

function makeAnswer(
  questionId: string,
  errorKinds: Answer["errorKinds"] = [],
  mark: number | null = 2,
): Answer {
  return {
    id: crypto.randomUUID(),
    questionId,
    courseId: "c1",
    sessionId: "s1",
    attemptId: null,
    text: "answer",
    wordCount: 1,
    seconds: 1,
    markedBy: "self",
    markAwarded: mark,
    markTotal: 4,
    criterionMarks: [],
    feedback: null,
    errorKinds,
    isEstimate: false,
    rawResponseId: null,
    createdAt: 0,
    updatedAt: 0,
  };
}

const questions = [
  makeQuestion("a"),
  makeQuestion("b", { courseId: "c2" }),
  makeQuestion("c", { topicId: "t2", marks: 6 }),
  makeQuestion("d", { deletedAt: 1 }),
];

describe("buildPracticeQueue", () => {
  it("filters by course, topic and marks and drops deleted rows", () => {
    expect(buildPracticeQueue(questions, [], {}).questions.map((q) => q.id)).toEqual(["a", "b", "c"]);
    expect(buildPracticeQueue(questions, [], { courseId: "c2" }).questions.map((q) => q.id)).toEqual(["b"]);
    expect(buildPracticeQueue(questions, [], { topicId: "t2" }).questions.map((q) => q.id)).toEqual(["c"]);
    expect(buildPracticeQueue(questions, [], { marks: 6 }).questions.map((q) => q.id)).toEqual(["c"]);
  });

  it("filters by source", () => {
    const withSources = questions.map((question, index) => ({
      ...question,
      sourceId: index === 0 ? "s1" : "s2",
    }));
    expect(
      buildPracticeQueue(withSources, [], { sourceId: "s1" }).questions.map((q) => q.id),
    ).toEqual(["a"]);
  });

  it("puts the weakest-error question first and is deterministic", () => {
    const answers = [
      makeAnswer("c", ["no-evidence"]),
      makeAnswer("b", ["no-evidence"]),
      makeAnswer("a", ["structure"]),
    ];
    const queue = buildPracticeQueue(questions, answers, { weak: true });
    expect(queue.questions.map((q) => q.id)).toEqual(["b", "c"]);
    expect(buildPracticeQueue(questions, answers, { weak: true }).questions.map((q) => q.id)).toEqual(
      ["b", "c"],
    );
  });

  it("counts marks and types", () => {
    const queue = buildPracticeQueue(questions, [], {});
    expect(queue.totalMarks).toBe(14);
    expect(queue.byKind.short).toBe(3);
  });
});

describe("summariseSession", () => {
  it("adds only marked answers and computes a percentage", () => {
    const summary = summariseSession(
      [makeQuestion("a"), makeQuestion("b")],
      [makeAnswer("a", [], 3), makeAnswer("b", [], null)],
    );
    expect(summary).toMatchObject({
      answered: 2,
      total: 2,
      marked: 1,
      awarded: 3,
      available: 4,
      percent: 75,
    });
  });

  it("returns a null percentage when nothing is marked", () => {
    expect(summariseSession([], []).percent).toBeNull();
  });

  it("formats a mark with its denominator", () => {
    expect(formatMark(7, 10)).toBe("7 / 10");
    expect(formatMark(null, 10)).toBe("Not marked");
  });

  it("finds the next unanswered question", () => {
    expect(nextUnansweredIndex([makeQuestion("a"), makeQuestion("b")], [makeAnswer("a")], 0)).toBe(1);
    expect(nextUnansweredIndex([makeQuestion("a")], [makeAnswer("a")], 0)).toBe(-1);
  });
});
