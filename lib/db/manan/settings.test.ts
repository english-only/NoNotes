import "fake-indexeddb/auto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "./database";
import { deleteAllData, getMeta, setMeta } from "./repositories";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  normalizeSettings,
  saveSettings,
} from "./settings";

const db = getMananDatabase();

beforeEach(async () => {
  await deleteAllData();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe("settings normalization", () => {
  it("returns the defaults for missing or non-object input", () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings("nope")).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps a goal in range and in 15-minute steps", () => {
    expect(normalizeSettings({ dailyGoal: 15 }).dailyGoal).toBe(15);
    expect(normalizeSettings({ dailyGoal: 90 }).dailyGoal).toBe(90);
    expect(normalizeSettings({ dailyGoal: 480 }).dailyGoal).toBe(480);
    expect(normalizeSettings({ dailyGoal: 100 }).dailyGoal).toBe(105);
    expect(normalizeSettings({ dailyGoal: 7 }).dailyGoal).toBe(DEFAULT_SETTINGS.dailyGoal);
    expect(normalizeSettings({ dailyGoal: 481 }).dailyGoal).toBe(DEFAULT_SETTINGS.dailyGoal);
    expect(normalizeSettings({ dailyGoal: Number.NaN }).dailyGoal).toBe(
      DEFAULT_SETTINGS.dailyGoal,
    );
  });

  it("accepts only the four text sizes", () => {
    expect(normalizeSettings({ textSize: "15" }).textSize).toBe("15");
    expect(normalizeSettings({ textSize: "18" }).textSize).toBe("18");
    expect(normalizeSettings({ textSize: "20" }).textSize).toBe(
      DEFAULT_SETTINGS.textSize,
    );
    expect(normalizeSettings({ textSize: "large" }).textSize).toBe(
      DEFAULT_SETTINGS.textSize,
    );
  });

  it("rejects window strings that are not HH:MM", () => {
    const result = normalizeSettings({
      studyWindow: { start: "nine", end: "later" },
    });
    expect(result.studyWindow).toEqual(DEFAULT_SETTINGS.studyWindow);
  });

  it("keeps valid window strings and normalizes the other fields", () => {
    const result = normalizeSettings({
      studyWindow: { start: "07:30", end: "09:45" },
      density: "compact",
      cohortYear: 2027,
      learnerName: "Sam",
      onboardingDone: true,
    });

    expect(result.studyWindow).toEqual({ start: "07:30", end: "09:45" });
    expect(result.density).toBe("compact");
    expect(result.cohortYear).toBe(2027);
    expect(result.learnerName).toBe("Sam");
    expect(result.onboardingDone).toBe(true);
  });

  it("falls back for a bad density and cohort, and coerces onboarding to a boolean", () => {
    const result = normalizeSettings({
      density: "cozy" as never,
      cohortYear: "twenty" as never,
      learnerName: 42 as never,
      onboardingDone: "yes" as never,
    });

    expect(result.density).toBe("comfortable");
    expect(result.cohortYear).toBe(DEFAULT_SETTINGS.cohortYear);
    expect(result.learnerName).toBe("");
    expect(result.onboardingDone).toBe(false);
  });
});

describe("settings persistence", () => {
  it("stores settings in meta and reads normalized values back", async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);

    const saved = await saveSettings({ dailyGoal: 120, learnerName: "  Sam  " });
    expect(saved.dailyGoal).toBe(120);
    expect(saved.learnerName).toBe("  Sam  ");

    expect(await getMeta("settings")).toMatchObject({ dailyGoal: 120 });
    expect((await loadSettings()).dailyGoal).toBe(120);

    await saveSettings({ dailyGoal: 1000 });
    expect((await loadSettings()).dailyGoal).toBe(DEFAULT_SETTINGS.dailyGoal);
  });

  it("normalizes a corrupt row already in the database", async () => {
    await setMeta("settings", {
      dailyGoal: 3,
      textSize: "99",
      studyWindow: { start: "x", end: "y" },
    });

    const settings = await loadSettings();
    expect(settings.dailyGoal).toBe(DEFAULT_SETTINGS.dailyGoal);
    expect(settings.textSize).toBe(DEFAULT_SETTINGS.textSize);
    expect(settings.studyWindow).toEqual(DEFAULT_SETTINGS.studyWindow);
  });
});
