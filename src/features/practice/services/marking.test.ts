import { describe, expect, it } from "vitest";

import type { Answer, Question } from "@/lib/database/manan/schema";
import {
  ESTIMATE_LABEL,
  extractJson,
  meanMark,
  parseMarking,
  percentage,
  summariseErrorMix,
  weakestErrorKind,
} from "./marking";
import { ALL_ERROR_KINDS } from "./errors";

const question: Pick<Question, "criteria" | "marks"> = {
  marks: 10,
  criteria: [
    { id: "c1", text: "Names the cause", marks: 4 },
    { id: "c2", text: "Uses evidence", marks: 4 },
    { id: "c3", text: "Reaches a judgement", marks: 2 },
  ],
};

const answer = "The treaty failed because the Senate refused to ratify it. This shows the split.";

function makeAnswer(overrides: Partial<Answer> = {}): Answer {
  return {
    id: crypto.randomUUID(),
    questionId: "q1",
    courseId: "course1",
    sessionId: null,
    attemptId: null,
    text: answer,
    wordCount: 10,
    seconds: 30,
    markedBy: "ai",
    markAwarded: 6,
    markTotal: 10,
    criterionMarks: [],
    feedback: null,
    errorKinds: [],
    isEstimate: true,
    rawResponseId: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

describe("parseMarking", () => {
  it("accepts the contract and recomputes the total", () => {
    const result = parseMarking(
      JSON.stringify({
        criteria: [
          { criterionId: "c1", awarded: 4 },
          { criterionId: "c2", awarded: 3 },
          { criterionId: "c3", awarded: 2 },
        ],
        quoted: "The treaty failed because the Senate refused to ratify it.",
        nextStep: "Add one more piece of evidence about the Senate.",
        summary: "Clear cause, thin evidence.",
        errorKinds: ["no-evidence"],
      }),
      question,
      answer,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.marking.total).toBe(9);
    expect(result.marking.errorKinds).toEqual(["no-evidence"]);
    expect(result.marking.quoted).toContain("Senate");
  });

  it("strips a fenced reply with prose around it", () => {
    const result = parseMarking(
      'Here is the mark:\n```json\n{"criteria":[{"criterionId":"c1","awarded":4},{"criterionId":"c2","awarded":4},{"criterionId":"c3","awarded":2}],"quoted":"quoted text","nextStep":"Next step","errorKinds":[]}\n```\nDone.',
      question,
      answer,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.marking.total).toBe(10);
  });

  it("clamps a mark above the criterion and zero-fills a missing criterion", () => {
    const result = parseMarking(
      JSON.stringify({
        criteria: [{ criterionId: "c1", awarded: 99 }],
        quoted: "x",
        nextStep: "y",
        errorKinds: ["not-a-kind"],
      }),
      question,
      answer,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.marking.criterionMarks.map((mark) => mark.awarded)).toEqual([4, 0, 0]);
    expect(result.marking.total).toBe(4);
    expect(result.marking.errorKinds).toEqual([]);
  });

  it("derives a quote when the model omits one", () => {
    const result = parseMarking(
      JSON.stringify({
        criteria: [{ criterionId: "c1", awarded: 2 }],
        nextStep: "Say why, then show it.",
        errorKinds: ["missing-cause"],
      }),
      question,
      answer,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.marking.quoted).toBe("The treaty failed because the Senate refused to ratify it.");
  });

  it("refuses malformed JSON and a broken contract", () => {
    expect(parseMarking("not json", question, answer)).toEqual({
      ok: false,
      reason: "The reply did not contain JSON.",
    });
    expect(
      parseMarking('{"criteria":[],"nextStep":"x"}', question, answer).ok,
    ).toBe(false);
    expect(parseMarking('{"criteria":[{"criterionId":"c1","awarded":2}]}', question, answer).ok).toBe(
      false,
    );
  });
});

describe("extractJson", () => {
  it("returns null when no object exists", () => {
    expect(extractJson("no object here")).toBeNull();
  });
});

describe("marks", () => {
  it("rounds percentages and refuses a zero total", () => {
    expect(percentage(7, 10)).toBe(70);
    expect(percentage(null, 10)).toBeNull();
    expect(percentage(1, 0)).toBeNull();
  });

  it("means only marked answers", () => {
    expect(meanMark([])).toBeNull();
    expect(
      meanMark([
        makeAnswer({ markAwarded: 8, markTotal: 10 }),
        makeAnswer({ markAwarded: 4, markTotal: 10 }),
        makeAnswer({ markAwarded: null, markTotal: 10 }),
      ]),
    ).toBe(60);
  });

  it("keeps the estimate label exact", () => {
    expect(ESTIMATE_LABEL).toBe("Estimated mark — not an official HSC mark");
  });
});

describe("error mix", () => {
  const answers = [
    makeAnswer({ errorKinds: ["no-evidence"] }),
    makeAnswer({ errorKinds: ["no-evidence", "structure"] }),
    makeAnswer({ errorKinds: [] }),
    makeAnswer({ errorKinds: ["structure"] }),
    makeAnswer({ errorKinds: ["missing-cause"] }),
    makeAnswer({ errorKinds: ["unfinished"] }),
  ];

  it("counts every kind and shares that total 100", () => {
    const mix = summariseErrorMix(answers);
    expect(mix.total).toBe(6);
    expect(mix.enoughData).toBe(true);
    expect(mix.entries.reduce((sum, entry) => sum + entry.share, 0)).toBe(100);
    expect(mix.entries.find((entry) => entry.kind === "no-evidence")?.count).toBe(2);
    expect(mix.entries).toHaveLength(ALL_ERROR_KINDS.length);
  });

  it("needs five tagged answers before it claims a signal", () => {
    expect(summariseErrorMix([makeAnswer({ errorKinds: ["structure"] })]).enoughData).toBe(false);
  });

  it("names the weakest error kind or null", () => {
    expect(weakestErrorKind(answers)).toBe("no-evidence");
    expect(weakestErrorKind([makeAnswer({ errorKinds: [] })])).toBeNull();
  });
});
