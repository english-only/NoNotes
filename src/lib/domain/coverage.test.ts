import { describe, expect, it } from "vitest";

import {
  percentOf,
  revisionCoverage,
  syllabusCompletion,
  weakestByCoverage,
} from "./coverage";
import type { Topic } from "@/lib/database/manan/schema";

function topic(state: Topic["state"], overrides: Partial<Topic> = {}): Topic {
  return {
    id: `t-${state}-${Math.random()}`,
    courseId: "c1",
    moduleId: null,
    title: "Topic",
    summary: "",
    order: 0,
    state,
    archivedAt: null,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...overrides,
  };
}

describe("percentOf", () => {
  it("rounds to a whole percent", () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(2, 3)).toBe(67);
  });

  it("is 0 with no denominator and clamps a surplus", () => {
    expect(percentOf(4, 0)).toBe(0);
    expect(percentOf(3, 2)).toBe(100);
    expect(percentOf(-2, 4)).toBe(0);
  });
});

describe("revision coverage", () => {
  it("is 0 for a course with no study, not blank", () => {
    const result = revisionCoverage([topic("untouched"), topic("untouched")]);
    expect(result).toEqual({ percent: 0, covered: 0, total: 2 });
  });

  it("counts studied and revised topics over live topics", () => {
    const result = revisionCoverage([
      topic("untouched"),
      topic("studied"),
      topic("revised"),
      topic("untouched", { archivedAt: 10 }),
    ]);
    expect(result).toEqual({ percent: 67, covered: 2, total: 3 });
  });

  it("is 0 for a course with no topics", () => {
    expect(revisionCoverage([])).toEqual({ percent: 0, covered: 0, total: 0 });
  });
});

describe("syllabus completion", () => {
  it("counts only covered points that belong to the course", () => {
    const result = syllabusCompletion(
      [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
      [
        { contentPointId: "a", coveredAt: 1 },
        { contentPointId: "b", coveredAt: null },
        { contentPointId: "outside", coveredAt: 2 },
      ],
    );
    expect(result).toEqual({ percent: 25, covered: 1, total: 4 });
  });

  it("is 0 with no points", () => {
    expect(syllabusCompletion([], [])).toEqual({ percent: 0, covered: 0, total: 0 });
  });
});

describe("weakestByCoverage", () => {
  it("picks the lowest coverage among courses with topics", () => {
    expect(
      weakestByCoverage([
        { id: "a", percent: 80, total: 10 },
        { id: "b", percent: 20, total: 5 },
        { id: "c", percent: 0, total: 0 },
      ])?.id,
    ).toBe("b");
  });

  it("returns null when no course has topics", () => {
    expect(weakestByCoverage([{ id: "a", percent: 0, total: 0 }])).toBeNull();
  });
});
