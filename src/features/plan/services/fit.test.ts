import { describe, expect, it } from "vitest";

import { computeFit, describeLastStudy, MINUTES_PER_TOPIC } from "./fit";

describe("computeFit", () => {
  it("says the syllabus fits when the required minutes are inside the goal", () => {
    const fit = computeFit({
      today: "2026-03-01",
      examDate: "2026-03-11",
      remainingTopics: 10,
      dailyGoal: 90,
      lastStudyDate: "2026-02-28",
    });
    expect(fit.daysLeft).toBe(10);
    expect(fit.remainingMinutes).toBe(10 * MINUTES_PER_TOPIC);
    expect(fit.requiredPerDay).toBe(35);
    expect(fit.verdict).toBe("fits");
    expect(fit.fits).toBe(true);
    expect(fit.sentence).toContain("fits inside your 90-minute goal");
  });

  it("calls a small overshoot tight rather than over", () => {
    const fit = computeFit({
      today: "2026-03-01",
      examDate: "2026-03-11",
      remainingTopics: 30,
      dailyGoal: 90,
      lastStudyDate: null,
    });
    // 30 * 35 = 1050 over 10 days = 105 a day, inside 1.25 * 90.
    expect(fit.requiredPerDay).toBe(105);
    expect(fit.verdict).toBe("tight");
    expect(fit.fits).toBe(false);
    expect(fit.sentence).toContain("slightly above");
  });

  it("calls a large overshoot over and states the gap", () => {
    const fit = computeFit({
      today: "2026-03-01",
      examDate: "2026-03-04",
      remainingTopics: 20,
      dailyGoal: 60,
      lastStudyDate: null,
    });
    // 700 minutes over 3 days = 234 a day.
    expect(fit.requiredPerDay).toBe(234);
    expect(fit.verdict).toBe("over");
    expect(fit.sentence).toContain("174 minutes over your 60-minute goal");
  });

  it("treats every studied topic as empty, not over", () => {
    const fit = computeFit({
      today: "2026-03-01",
      examDate: "2026-03-11",
      remainingTopics: 0,
      dailyGoal: 90,
      lastStudyDate: "2026-03-01",
    });
    expect(fit.verdict).toBe("empty");
    expect(fit.requiredPerDay).toBe(0);
    expect(fit.fits).toBe(true);
    expect(fit.sentence).toContain("revision and papers");
  });

  it("handles an exam today or in the past without dividing by zero", () => {
    const today = computeFit({
      today: "2026-03-01",
      examDate: "2026-03-01",
      remainingTopics: 4,
      dailyGoal: 90,
      lastStudyDate: null,
    });
    expect(today.daysLeft).toBe(0);
    expect(today.requiredPerDay).toBe(4 * MINUTES_PER_TOPIC);
    expect(today.verdict).toBe("past");
    expect(today.sentence).toContain("today");

    const past = computeFit({
      today: "2026-03-05",
      examDate: "2026-03-01",
      remainingTopics: 4,
      dailyGoal: 90,
      lastStudyDate: null,
    });
    expect(past.daysLeft).toBe(-4);
    expect(past.verdict).toBe("past");
    expect(past.sentence).toContain("has passed");
  });

  it("accepts a custom minutes-per-topic value", () => {
    const fit = computeFit({
      today: "2026-03-01",
      examDate: "2026-03-11",
      remainingTopics: 10,
      minutesPerTopic: 20,
      dailyGoal: 90,
      lastStudyDate: null,
    });
    expect(fit.requiredPerDay).toBe(20);
  });

  it("falls back to a real goal when the stored one is nonsense", () => {
    const fit = computeFit({
      today: "2026-03-01",
      examDate: "2026-03-11",
      remainingTopics: 1,
      dailyGoal: 0,
      lastStudyDate: null,
    });
    expect(fit.goal).toBe(90);
  });
});

describe("describeLastStudy", () => {
  it("names today, yesterday and a distance in days", () => {
    expect(describeLastStudy(null, "2026-03-10")).toBe("No study recorded yet");
    expect(describeLastStudy("2026-03-10", "2026-03-10")).toBe("Today");
    expect(describeLastStudy("2026-03-09", "2026-03-10")).toBe("Yesterday");
    expect(describeLastStudy("2026-03-05", "2026-03-10")).toBe("5 days ago");
  });
});
