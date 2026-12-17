import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, normalizeSettings } from "./settings";

describe("normalizeSettings branches", () => {
  it("keeps a legal goal, rounds it, and rejects one outside 15–480", () => {
    expect(normalizeSettings({ dailyGoal: 15 }).dailyGoal).toBe(15);
    expect(normalizeSettings({ dailyGoal: 480 }).dailyGoal).toBe(480);
    expect(normalizeSettings({ dailyGoal: 92 }).dailyGoal).toBe(90);
    expect(normalizeSettings({ dailyGoal: 7 }).dailyGoal).toBe(90);
    expect(normalizeSettings({ dailyGoal: 999 }).dailyGoal).toBe(90);
    expect(normalizeSettings({ dailyGoal: Number.NaN }).dailyGoal).toBe(90);
  });

  it("keeps a real 24-hour window and rejects impossible clock strings", () => {
    expect(normalizeSettings({ studyWindow: { start: "06:30", end: "22:15" } }).studyWindow).toEqual({
      start: "06:30",
      end: "22:15",
    });
    expect(normalizeSettings({ studyWindow: { start: "99:99", end: "24:00" } }).studyWindow).toEqual(
      DEFAULT_SETTINGS.studyWindow,
    );
  });

  it("accepts only the four reading sizes and two densities", () => {
    expect(normalizeSettings({ textSize: "18" }).textSize).toBe("18");
    expect(normalizeSettings({ textSize: "12" as never }).textSize).toBe("16");
    expect(normalizeSettings({ density: "compact" }).density).toBe("compact");
    expect(normalizeSettings({ density: "dense" as never }).density).toBe("comfortable");
  });

  it("keeps a cohort, a name and the onboarding marker", () => {
    const settings = normalizeSettings({
      cohortYear: 2028,
      learnerName: "Raghav",
      onboardingDone: true,
    });
    expect(settings.cohortYear).toBe(2028);
    expect(settings.learnerName).toBe("Raghav");
    expect(settings.onboardingDone).toBe(true);
    expect(normalizeSettings({ onboardingDone: "yes" as never }).onboardingDone).toBe(false);
  });
});
