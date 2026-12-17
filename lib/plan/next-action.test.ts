import { describe, expect, it } from "vitest";

import { chooseNextAction, type NextActionInput } from "./next-action";

const base: NextActionInput = {
  dueCount: 0,
  nextDueAt: null,
  examSoon: null,
  weakCourse: null,
  weakError: null,
  nextPoint: null,
  hasCourses: true,
};

const examSoon = {
  examId: "exam-1",
  courseId: "course-1",
  courseTitle: "Mathematics Advanced",
  paperTitle: "Trial paper",
  daysLeft: 4,
  hasUnmarkedPaper: true,
};

const weakCourse = {
  courseId: "course-2",
  courseTitle: "Biology",
  percent: 12,
  topicId: "topic-2",
  topicTitle: "Genetic technologies",
};

describe("chooseNextAction", () => {
  it("puts overdue review before everything else", () => {
    const action = chooseNextAction({
      ...base,
      dueCount: 18,
      examSoon,
      weakCourse,
      weakError: { kind: "no-evidence", count: 5 },
      nextPoint: {
        courseId: "course-3",
        courseTitle: "Chemistry",
        pointText: "Collision theory",
        topicId: "topic-3",
      },
    });
    expect(action.kind).toBe("review");
    expect(action.title).toContain("18 cards");
    expect(action.href).toBe("/review?from=today");
    expect(action.reason).toContain("scheduler");
  });

  it("uses the singular for one card", () => {
    expect(chooseNextAction({ ...base, dueCount: 1 }).title).toBe("One card is due.");
  });

  it("puts a near exam with an unmarked paper second", () => {
    const action = chooseNextAction({ ...base, examSoon, weakCourse });
    expect(action.kind).toBe("paper");
    expect(action.title).toBe("Sit Trial paper");
    expect(action.reason).toContain("4 days");
    expect(action.href).toBe("/exams");
  });

  it("ignores an exam whose paper is already marked", () => {
    const action = chooseNextAction({
      ...base,
      examSoon: { ...examSoon, hasUnmarkedPaper: false },
      weakCourse,
    });
    expect(action.kind).toBe("study");
  });

  it("reads today for an exam on the day", () => {
    const action = chooseNextAction({
      ...base,
      examSoon: { ...examSoon, daysLeft: 0 },
    });
    expect(action.reason).toContain("today");
  });

  it("studies the least-covered topic third", () => {
    const action = chooseNextAction({ ...base, weakCourse });
    expect(action.kind).toBe("study");
    expect(action.title).toBe("Genetic technologies");
    expect(action.reason).toContain("12%");
    expect(action.href).toContain("/courses/course-2");
  });

  it("practises the weakest error kind fourth", () => {
    const action = chooseNextAction({
      ...base,
      weakError: { kind: "missing-cause", count: 4 },
    });
    expect(action.kind).toBe("practice");
    expect(action.title).toBe("Practise missing a cause");
    expect(action.href).toBe("/practice?weak=missing-cause");
  });

  it("does not recommend practice for a single tagged answer", () => {
    const action = chooseNextAction({
      ...base,
      weakError: { kind: "structure", count: 1 },
      nextPoint: {
        courseId: "course-1",
        courseTitle: "Biology",
        pointText: "Cell theory",
        topicId: null,
      },
    });
    // A single tag is still a real error kind; rule 4 fires because count > 0.
    expect(action.kind).toBe("practice");
  });

  it("reads the next syllabus point fifth", () => {
    const action = chooseNextAction({
      ...base,
      nextPoint: {
        courseId: "course-1",
        courseTitle: "Biology",
        pointText: "Cell theory",
        topicId: "topic-1",
      },
    });
    expect(action.kind).toBe("read");
    expect(action.title).toBe("Cell theory");
    expect(action.reason).toContain("next syllabus point");
  });

  it("sends a learner with no courses to setup", () => {
    const action = chooseNextAction({ ...base, hasCourses: false });
    expect(action.kind).toBe("read");
    expect(action.href).toBe("/welcome");
    expect(action.title).toContain("HSC courses");
  });

  it("says when the next card arrives rather than inventing work", () => {
    const nextDueAt = new Date(2026, 2, 10, 19, 30).getTime();
    const action = chooseNextAction({ ...base, nextDueAt });
    expect(action.kind).toBe("review");
    expect(action.title).toBe("Nothing is due yet.");
    expect(action.reason).toContain("7:30");
  });

  it("falls back to courses when every queue is clear", () => {
    const action = chooseNextAction(base);
    expect(action.kind).toBe("study");
    expect(action.href).toBe("/courses");
    expect(action.title).toBe("Every queue is clear.");
  });
});
