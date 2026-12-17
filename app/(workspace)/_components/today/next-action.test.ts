import { describe, expect, it } from "vitest";

import {
  adjustProposal,
  chooseNextAction,
  describeProposal,
  proposeMinutes,
  type NextActionInput,
  type TodayCourse,
} from "./next-action";

const course = (overrides: Partial<TodayCourse> = {}): TodayCourse => ({
  id: "course-1",
  title: "Mathematics Advanced",
  color: "indigo",
  coveragePercent: 20,
  coverageTotal: 8,
  topics: [
    { id: "t1", title: "Series", state: "studied" },
    { id: "t2", title: "Sequences", state: "untouched" },
  ],
  ...overrides,
});

const base = (overrides: Partial<NextActionInput> = {}): NextActionInput => ({
  dueCount: 0,
  courses: [course()],
  exams: [],
  papers: [],
  submittedPaperIds: [],
  weakError: null,
  noteCount: 3,
  ...overrides,
});

describe("chooseNextAction", () => {
  it("asks for courses before anything else", () => {
    const action = chooseNextAction(base({ courses: [], dueCount: 9 }));
    expect(action.kind).toBe("setup");
    expect(action.href).toBe("/welcome");
  });

  it("puts a due review first", () => {
    const action = chooseNextAction(
      base({ dueCount: 12, weakError: { kind: "structure", count: 4 } }),
    );
    expect(action.kind).toBe("review");
    expect(action.title).toContain("12");
    expect(action.href).toContain("/review");
  });

  it("chooses a paper for an exam inside seven days with no attempt", () => {
    const action = chooseNextAction(
      base({
        exams: [{ id: "e1", courseId: "course-1", title: "Trial HSC", daysLeft: 5 }],
        papers: [{ id: "p1", courseId: "course-1", title: "2024 trial paper" }],
      }),
    );
    expect(action.kind).toBe("paper");
    expect(action.title).toContain("2024 trial paper");
    expect(action.reason).toContain("in 5 days");
  });

  it("does not propose a paper that already has an attempt", () => {
    const action = chooseNextAction(
      base({
        courses: [
          course({ topics: [{ id: "t1", title: "Series", state: "studied" }] }),
        ],
        exams: [{ id: "e1", courseId: "course-1", title: "Trial HSC", daysLeft: 2 }],
        papers: [{ id: "p1", courseId: "course-1", title: "2024 trial paper" }],
        submittedPaperIds: ["p1"],
        weakError: { kind: "no-evidence", count: 3 },
      }),
    );
    expect(action.kind).toBe("practice");
  });

  it("ignores an exam outside the seven-day window", () => {
    const action = chooseNextAction(
      base({
        exams: [{ id: "e1", courseId: "course-1", title: "HSC", daysLeft: 30 }],
        papers: [{ id: "p1", courseId: "course-1", title: "Paper" }],
      }),
    );
    expect(action.kind).toBe("study");
  });

  it("chooses the course with the least coverage and its first untouched topic", () => {
    const action = chooseNextAction(
      base({
        courses: [
          course({ id: "a", title: "Physics", coveragePercent: 60 }),
          course({
            id: "b",
            title: "Biology",
            coveragePercent: 10,
            topics: [
              { id: "t3", title: "Cells", state: "studied" },
              { id: "t4", title: "Genetics", state: "untouched" },
            ],
          }),
        ],
      }),
    );
    expect(action.kind).toBe("study");
    expect(action.title).toContain("Genetics");
    expect(action.reason).toContain("Biology");
  });

  it("falls back to the weakest error kind when every topic has started", () => {
    const action = chooseNextAction(
      base({
        courses: [
          course({ topics: [{ id: "t1", title: "Series", state: "studied" }] }),
        ],
        weakError: { kind: "term-misuse", count: 2 },
      }),
    );
    expect(action.kind).toBe("practice");
    expect(action.href).toBe("/practice?weak=1");
  });

  it("falls back to the next unrevised topic", () => {
    const action = chooseNextAction(
      base({
        courses: [
          course({ topics: [{ id: "t1", title: "Series", state: "studied" }] }),
        ],
      }),
    );
    expect(action.kind).toBe("read");
  });

  it("ends at the Library when there is nothing left to propose", () => {
    const action = chooseNextAction(
      base({
        courses: [course({ topics: [] })],
        noteCount: 0,
      }),
    );
    expect(action.kind).toBe("library");
    expect(action.title).toBe("Add your first source.");
  });
});

describe("proposeMinutes", () => {
  it("uses the remaining goal plus a review block", () => {
    expect(proposeMinutes({ goal: 90, studiedMinutes: 30, dueCount: 40 })).toBe(85);
  });

  it("never drops below fifteen minutes or above eight hours", () => {
    expect(proposeMinutes({ goal: 15, studiedMinutes: 200, dueCount: 0 })).toBe(15);
    expect(proposeMinutes({ goal: 480, studiedMinutes: 0, dueCount: 900 })).toBe(480);
  });

  it("rounds to five minutes", () => {
    const value = proposeMinutes({ goal: 90, studiedMinutes: 7, dueCount: 3 });
    expect(value % 5).toBe(0);
  });

  it("adjusts by fifteen minutes inside the range", () => {
    expect(adjustProposal(60, "longer")).toBe(75);
    expect(adjustProposal(60, "shorter")).toBe(45);
    expect(adjustProposal(15, "shorter")).toBe(15);
    expect(adjustProposal(480, "longer")).toBe(480);
  });
});

describe("describeProposal", () => {
  it("states the queue and the time left", () => {
    const sentence = describeProposal({
      minutes: 85,
      goal: 90,
      studiedMinutes: 30,
      dueCount: 40,
    });
    expect(sentence).toContain("40 cards are due");
    expect(sentence).toContain("60 minutes");
  });

  it("is honest when nothing is due", () => {
    const sentence = describeProposal({
      minutes: 60,
      goal: 90,
      studiedMinutes: 0,
      dueCount: 0,
    });
    expect(sentence).toContain("nothing is due");
  });
});
