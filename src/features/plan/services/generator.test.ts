import { describe, expect, it } from "vitest";

import { describeProposal, proposeWeek, type ProposalInput } from "./generator";
import type { ForecastDay } from "./forecast";

const day = (date: string, over: Partial<ForecastDay> = {}): ForecastDay => ({
  date,
  label: date,
  isToday: false,
  dueCards: 0,
  reviewMinutes: 0,
  plannedMinutes: 0,
  doneMinutes: 0,
  blocks: [],
  suggested: null,
  ...over,
});

const base = (over: Partial<ProposalInput> = {}): ProposalInput => ({
  start: "2026-03-10",
  days: 2,
  dailyGoal: 90,
  spread: 1,
  forecast: [day("2026-03-10"), day("2026-03-11")],
  exams: [],
  hasQuestions: false,
  weakError: null,
  questionCount: 0,
  ...over,
});

describe("proposeWeek", () => {
  it("puts review first and caps it at 45 minutes", () => {
    const blocks = proposeWeek(
      base({
        spread: 2,
        forecast: [day("2026-03-10", { dueCards: 400, reviewMinutes: 200 }), day("2026-03-11")],
      }),
    );
    const review = blocks.filter((block) => block.kind === "review");
    expect(review).toHaveLength(2);
    expect(review[0].minutes).toBe(45);
    expect(review[0].order).toBe(0);
    expect(review[0].reason).toContain("400 cards");
    // The overflow carries one day, and no further than the spread allows.
    expect(review[1].minutes).toBe(45);
  });

  it("adds a paper for an exam inside fourteen days when one is unmarked", () => {
    const blocks = proposeWeek(
      base({
        exams: [
          {
            examId: "e1",
            courseId: "c1",
            courseTitle: "Biology",
            paperTitle: "2024 paper",
            date: "2026-03-14",
            daysLeft: 4,
            hasUnmarkedPaper: true,
          },
        ],
      }),
    );
    const paper = blocks.find((block) => block.kind === "paper");
    expect(paper).toBeDefined();
    expect(paper?.courseId).toBe("c1");
    expect(paper?.minutes).toBe(45);
    expect(paper?.reason).toContain("2026-03-14");
  });

  it("does not repeat a paper for the same course", () => {
    const forecast = [
      day("2026-03-10"),
      day("2026-03-11"),
      day("2026-03-12"),
    ];
    const blocks = proposeWeek(
      base({
        days: 3,
        forecast,
        exams: [
          {
            examId: "e1",
            courseId: "c1",
            courseTitle: "Biology",
            paperTitle: null,
            date: "2026-03-12",
            daysLeft: 2,
            hasUnmarkedPaper: true,
          },
        ],
      }),
    );
    expect(blocks.filter((block) => block.kind === "paper")).toHaveLength(1);
  });

  it("studies the suggested topic and practises only with questions", () => {
    const suggestion = {
      courseId: "c1",
      courseTitle: "Biology",
      topicId: "t1",
      topicTitle: "Cells",
      coveragePercent: 10,
    };
    const withQuestions = proposeWeek(
      base({
        forecast: [day("2026-03-10", { suggested: suggestion }), day("2026-03-11")],
        hasQuestions: true,
        questionCount: 4,
        weakError: "structure",
      }),
    );
    expect(withQuestions.find((block) => block.kind === "study")?.reason).toContain("10%");
    expect(withQuestions.find((block) => block.kind === "practice")?.reason).toContain("structure");

    const withoutQuestions = proposeWeek(
      base({ forecast: [day("2026-03-10", { suggested: suggestion }), day("2026-03-11")] }),
    );
    expect(withoutQuestions.some((block) => block.kind === "practice")).toBe(false);
  });

  it("is deterministic for the same inputs", () => {
    const input = base({ forecast: [day("2026-03-10", { dueCards: 30 }), day("2026-03-11")] });
    expect(proposeWeek(input)).toEqual(proposeWeek(input));
  });

  it("describes the proposal in one sentence", () => {
    const blocks = proposeWeek(
      base({ forecast: [day("2026-03-10", { dueCards: 20, reviewMinutes: 10 }), day("2026-03-11")] }),
    );
    expect(describeProposal(blocks)).toMatch(/\d+ blocks across \d+ days?, \d+ minutes/);
    expect(describeProposal([])).toContain("Nothing to propose");
  });
});
