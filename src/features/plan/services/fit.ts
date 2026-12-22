/**
 * Fit arithmetic (SPEC [15.1] block 2).
 *
 * Two dates decide whether the rest of the syllabus fits: the exam date and
 * today. The answer is the daily minutes the remaining first-pass topics need,
 * compared with the learner's daily goal. The sentence is the whole answer in
 * one line, so the interface never has to invent its own wording.
 */

import { daysUntil, parseDateKey } from "@/utils/dates";

/** A first pass over one topic, in minutes. Used by Fit and the proposal. */
export const MINUTES_PER_TOPIC = 35;

export type FitInput = {
  /** Local `YYYY-MM-DD`. */
  today: string;
  /** Local `YYYY-MM-DD`. */
  examDate: string;
  /** Live topics that have never been studied. */
  remainingTopics: number;
  minutesPerTopic?: number;
  dailyGoal: number;
  /** Local date of the last study action, or null when none exists. */
  lastStudyDate: string | null;
};

export type FitVerdict = "fits" | "tight" | "over" | "empty" | "past";

export type FitResult = {
  daysLeft: number;
  remainingTopics: number;
  remainingMinutes: number;
  requiredPerDay: number;
  goal: number;
  verdict: FitVerdict;
  fits: boolean;
  sentence: string;
};

function clampGoal(goal: number): number {
  if (!Number.isFinite(goal) || goal <= 0) return 90;
  return Math.round(goal);
}

export function computeFit(input: FitInput): FitResult {
  const goal = clampGoal(input.dailyGoal);
  const perTopic = input.minutesPerTopic ?? MINUTES_PER_TOPIC;
  const remainingTopics = Math.max(0, Math.round(input.remainingTopics));
  const remainingMinutes = remainingTopics * perTopic;
  const daysLeft = daysUntil(input.examDate, parseDateKey(input.today));

  if (remainingTopics === 0) {
    return {
      daysLeft,
      remainingTopics: 0,
      remainingMinutes: 0,
      requiredPerDay: 0,
      goal,
      verdict: "empty",
      fits: true,
      sentence:
        daysLeft > 0
          ? `Every live topic has had a first pass. Use the ${daysLeft} days left for revision and papers.`
          : "Every live topic has had a first pass. Move straight to revision and papers.",
    };
  }

  if (daysLeft <= 0) {
    return {
      daysLeft,
      remainingTopics,
      remainingMinutes,
      requiredPerDay: remainingMinutes,
      goal,
      verdict: "past",
      fits: false,
      sentence:
        daysLeft === 0
          ? `The exam is today. ${remainingTopics} topics have not had a first pass.`
          : `The exam has passed. ${remainingTopics} topics were left without a first pass.`,
    };
  }

  const requiredPerDay = Math.ceil(remainingMinutes / daysLeft);
  const fits = requiredPerDay <= goal;
  const tight = !fits && requiredPerDay <= Math.ceil(goal * 1.25);

  const verdict: FitVerdict = fits ? "fits" : tight ? "tight" : "over";
  const sentence = fits
    ? `${remainingTopics} topics left at ${perTopic} minutes each: ${requiredPerDay} minutes a day fits inside your ${goal}-minute goal.`
    : tight
      ? `${remainingTopics} topics left needs ${requiredPerDay} minutes a day — slightly above your ${goal}-minute goal.`
      : `${remainingTopics} topics left needs ${requiredPerDay} minutes a day, ${requiredPerDay - goal} minutes over your ${goal}-minute goal.`;

  return {
    daysLeft,
    remainingTopics,
    remainingMinutes,
    requiredPerDay,
    goal,
    verdict,
    fits,
    sentence,
  };
}

/** "Today", "Yesterday", "12 Mar" — the last study line on Fit. */
export function describeLastStudy(
  lastStudyDate: string | null,
  today: string,
): string {
  if (!lastStudyDate) return "No study recorded yet";
  // daysUntil is signed: a stored last-study date is in the past, so take the
  // magnitude and describe it from today's side.
  const days = Math.abs(daysUntil(lastStudyDate, parseDateKey(today)));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}
