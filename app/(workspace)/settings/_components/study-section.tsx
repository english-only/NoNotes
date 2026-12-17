"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import {
  InlineNote,
  Panel,
  Row,
  SettingsSection,
} from "@/app/(workspace)/settings/_components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/manan/toast";
import { useSettings } from "@/lib/db/manan/settings";

const COHORTS = [2026, 2027, 2028, 2029] as const;

const COHORT_NOTES: Record<number, string> = {
  2026: "English and Mathematics sit the 2017 documents, whose final HSC is 2026.",
  2027: "The 2024 English and Mathematics documents apply. Most other courses use their 2024–2025 documents.",
  2028: "Biology and Physics begin with this cohort. Engineering Studies still uses the 2011 document.",
  2029: "Chemistry, Business Studies and Engineering Studies (2026 document) begin with this cohort.",
};

/** 15–480, in 15-minute steps. Never sends an invalid value to storage. */
export function clampGoal(value: number): number {
  if (!Number.isFinite(value)) return 90;
  return Math.min(480, Math.max(15, Math.round(value / 15) * 15));
}

type Draft = { goal: number; start: string; end: string; cohort: number };

export function StudySection() {
  const { settings, update } = useSettings();
  const toast = useToast();
  /** Only the learner's edits live here; the stored settings are the default. */
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const goal = draft?.goal ?? settings.dailyGoal;
  const start = draft?.start ?? settings.studyWindow.start;
  const end = draft?.end ?? settings.studyWindow.end;
  const cohort = draft?.cohort ?? settings.cohortYear;

  function edit(patch: Partial<Draft>) {
    setDraft({
      goal: clampGoal(goal),
      start,
      end,
      cohort,
      ...patch,
    });
  }

  const dirty =
    clampGoal(goal) !== settings.dailyGoal ||
    start !== settings.studyWindow.start ||
    end !== settings.studyWindow.end ||
    cohort !== settings.cohortYear;

  async function handleSave() {
    setSaving(true);
    try {
      await update({
        dailyGoal: clampGoal(goal),
        studyWindow: { start, end },
        cohortYear: cohort,
      });
      setDraft(null);
      toast.push({ title: "Study settings saved", tone: "success" });
    } catch {
      toast.push({
        title: "Could not save your study settings",
        description: "Try again. Your current values are still on screen.",
        tone: "warning",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection
      description="The goal sets the length of a proposed day. Time studied is counted only while a study screen is open and the tab is active."
      id="study"
      index="03"
      title="Study"
    >
      <Panel>
        <Row
          hint="Minutes per day. The planner proposes a day from this number and what is due."
          label="Daily goal"
        >
          <div className="flex items-center gap-2">
            <Button
              aria-label="Decrease daily goal"
              onClick={() => edit({ goal: clampGoal(goal - 15) })}
              size="icon-sm"
              type="button"
              variant="outline"
            >
              <Minus aria-hidden="true" />
            </Button>
            <div className="flex items-baseline gap-1">
              <Input
                aria-label="Daily goal in minutes"
                className="h-8 w-20 text-center font-mono tabular-nums"
                id="daily-goal"
                max={480}
                min={15}
                onChange={(event) => edit({ goal: Number(event.target.value) })}
                onBlur={() => edit({ goal: clampGoal(goal) })}
                step={15}
                type="number"
                value={Number.isFinite(goal) ? goal : ""}
              />
              <span className="text-xs text-muted-foreground">min</span>
            </div>
            <Button
              aria-label="Increase daily goal"
              onClick={() => edit({ goal: clampGoal(goal + 15) })}
              size="icon-sm"
              type="button"
              variant="outline"
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
        </Row>

        <Row
          hint="When you usually study. The planner keeps proposed blocks inside this window."
          label="Study window"
        >
          <div className="flex items-center gap-2">
            <Input
              aria-label="Study window starts"
              className="h-8 w-28 font-mono tabular-nums"
              onChange={(event) => edit({ start: event.target.value })}
              type="time"
              value={start}
            />
            <span aria-hidden="true" className="text-xs text-muted-foreground">
              to
            </span>
            <Input
              aria-label="Study window ends"
              className="h-8 w-28 font-mono tabular-nums"
              onChange={(event) => edit({ end: event.target.value })}
              type="time"
              value={end}
            />
          </div>
        </Row>

        <div className="flex flex-col gap-2 border-b border-border/50 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="max-w-sm">
            <label className="text-sm font-medium" htmlFor="cohort-year">
              HSC cohort
            </label>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Decides which syllabus document a course uses.
            </p>
          </div>
          <select
            aria-describedby="cohort-note"
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            id="cohort-year"
            onChange={(event) => edit({ cohort: Number(event.target.value) })}
            value={cohort}
          >
            {COHORTS.map((year) => (
              <option key={year} value={year}>
                HSC {year}
              </option>
            ))}
          </select>
        </div>
        <p
          className="pt-3 text-xs leading-5 text-muted-foreground"
          id="cohort-note"
        >
          {COHORT_NOTES[cohort] ?? COHORT_NOTES[2026]}
        </p>
      </Panel>

      <InlineNote>
        Time studied counts minutes with a study screen open and the tab active.
        It stops after 120 seconds idle, on navigation, or at three hours. It
        never runs on Settings, Insights or the Library list.
      </InlineNote>

      <div className="flex items-center justify-end gap-2">
        <span aria-live="polite" className="text-xs text-muted-foreground">
          {dirty ? "Unsaved changes" : "Saved"}
        </span>
        <Button disabled={!dirty} loading={saving} onClick={handleSave} type="button">
          Save study settings
        </Button>
      </div>
    </SettingsSection>
  );
}
