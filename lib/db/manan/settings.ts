"use client";

/**
 * Learner settings that are not tables: the daily goal, the study window,
 * text size, the cohort year and the first-run marker. Stored in `meta` so an
 * export carries them, and read through one hook so every screen agrees.
 */

import { useCallback, useEffect, useState } from "react";

import { getMeta, setMeta } from "./repositories";

export type TextSize = "15" | "16" | "17" | "18";
export type Density = "comfortable" | "compact";

export type AppSettings = {
  /** Minutes per day. Default 90, range 15–480 in 15-minute steps (SPEC [7.1]). */
  dailyGoal: number;
  studyWindow: { start: string; end: string };
  textSize: TextSize;
  density: Density;
  /** The HSC year the learner sits. Drives which syllabus document applies. */
  cohortYear: number;
  learnerName: string;
  onboardingDone: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  dailyGoal: 90,
  studyWindow: { start: "16:00", end: "21:00" },
  textSize: "16",
  density: "comfortable",
  cohortYear: 2026,
  learnerName: "",
  onboardingDone: false,
};

const SETTINGS_KEY = "settings";

/** A real 24-hour clock value, `00:00`–`23:59`. */
function isClock(value: unknown): value is string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return false;
  return true;
}

export function normalizeSettings(raw: unknown): AppSettings {
  const input = raw && typeof raw === "object" ? (raw as Partial<AppSettings>) : {};
  const goal = Number(input.dailyGoal);
  const textSize = ["15", "16", "17", "18"].includes(String(input.textSize))
    ? (String(input.textSize) as TextSize)
    : DEFAULT_SETTINGS.textSize;
  const cohort = Number(input.cohortYear);
  return {
    dailyGoal:
      Number.isFinite(goal) && goal >= 15 && goal <= 480
        ? Math.round(goal / 15) * 15
        : DEFAULT_SETTINGS.dailyGoal,
    studyWindow: {
      start: isClock(input.studyWindow?.start) ? input.studyWindow!.start : DEFAULT_SETTINGS.studyWindow.start,
      end: isClock(input.studyWindow?.end) ? input.studyWindow!.end : DEFAULT_SETTINGS.studyWindow.end,
    },
    textSize,
    density: input.density === "compact" ? "compact" : "comfortable",
    cohortYear: Number.isFinite(cohort) ? cohort : DEFAULT_SETTINGS.cohortYear,
    learnerName: typeof input.learnerName === "string" ? input.learnerName : "",
    onboardingDone: input.onboardingDone === true,
  };
}

export async function loadSettings(): Promise<AppSettings> {
  return normalizeSettings(await getMeta(SETTINGS_KEY));
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await loadSettings();
  const next = normalizeSettings({ ...current, ...patch });
  await setMeta(SETTINGS_KEY, next);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("manan:settings-changed", { detail: next }));
  }
  return next;
}

/** Subscribes to settings, including changes made in another tab. */
export function useSettings(): {
  settings: AppSettings;
  loading: boolean;
  update: (patch: Partial<AppSettings>) => Promise<void>;
} {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadSettings().then((value) => {
      if (!cancelled) {
        setSettings(value);
        setLoading(false);
      }
    });

    const reload = () => {
      loadSettings().then((value) => {
        if (!cancelled) setSettings(value);
      });
    };
    window.addEventListener("manan:settings-changed", reload);
    window.addEventListener("storage", reload);
    return () => {
      cancelled = true;
      window.removeEventListener("manan:settings-changed", reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  const update = useCallback(async (patch: Partial<AppSettings>) => {
    const next = await saveSettings(patch);
    setSettings(next);
  }, []);

  return { settings, loading, update };
}
