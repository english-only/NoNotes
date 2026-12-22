/**
 * The week proposal (SPEC [8.3], [15.1]–[15.2], R8-1).
 *
 * Builds up to four blocks a day — review, paper, study, practice — inside the
 * learner's goal. Review comes first, then a paper when an exam is close, then
 * the least-covered topic, then practice. Review overflow may carry into the
 * next day only as far as the spread allows. Nothing here touches a due date.
 */

import type { ErrorKind, PlanBlockKind } from "@/lib/database/manan/schema";

import type { ForecastDay } from "./forecast";

export type ProposalExam = {
  examId: string;
  courseId: string;
  courseTitle: string;
  paperTitle: string | null;
  date: string;
  daysLeft: number;
  hasUnmarkedPaper: boolean;
};

export type ProposalInput = {
  /** Local `YYYY-MM-DD`. */
  start: string;
  days: number;
  dailyGoal: number;
  /** How many days work may move (1–7). */
  spread: number;
  forecast: ReadonlyArray<ForecastDay>;
  exams: ReadonlyArray<ProposalExam>;
  hasQuestions: boolean;
  weakError: ErrorKind | null;
  /** A practice session needs at least one question. */
  questionCount: number;
};

export type ProposedBlock = {
  date: string;
  kind: PlanBlockKind;
  courseId: string | null;
  topicId: string | null;
  minutes: number;
  reason: string;
  /** 0–3, the display order inside the day. */
  order: number;
};

const REVIEW_CAP = 45;
const PAPER_MINUTES = 45;
const STUDY_MINUTES = 30;
const PRACTICE_MINUTES = 20;

function clampSpread(spread: number): number {
  if (!Number.isFinite(spread)) return 1;
  return Math.min(7, Math.max(0, Math.round(spread)));
}

/**
 * Deterministic: the same inputs always produce the same blocks. Each block
 * carries its reason, so the interface never has to guess why it is there.
 */
export function proposeWeek(input: ProposalInput): ProposedBlock[] {
  const goal = Math.max(15, Math.round(input.dailyGoal));
  const days = Math.max(1, Math.min(input.days, input.forecast.length));
  const spread = clampSpread(input.spread);
  const blocks: ProposedBlock[] = [];

  const paperCandidates = input.exams
    .filter(
      (exam) =>
        exam.hasUnmarkedPaper && exam.daysLeft >= 0 && exam.daysLeft <= 14,
    )
    .sort((a, b) => a.daysLeft - b.daysLeft || a.courseTitle.localeCompare(b.courseTitle));

  const usedPaperCourses = new Set<string>();
  let carryMinutes = 0;
  let carryDaysLeft = 0;

  for (let index = 0; index < days; index += 1) {
    const day = input.forecast[index];
    let budget = goal;
    let order = 0;
    let todayReview = 0;

    if (carryDaysLeft > 0) {
      todayReview += carryMinutes;
    }

    const reviewTotal = day.reviewMinutes + todayReview;
    // Any due work earns a review block, even a tiny queue: an empty Review
    // slot next to a due count is the one thing the plan must not do. The floor
    // matches the plan store's five-minute minimum, so stored minutes equal
    // the proposal.
    const reviewMinutes =
      reviewTotal > 0 ? Math.min(REVIEW_CAP, budget, Math.max(5, reviewTotal)) : 0;
    if (reviewMinutes >= 5) {
      blocks.push({
        date: day.date,
        kind: "review",
        courseId: null,
        topicId: null,
        minutes: reviewMinutes,
        order: order++,
        reason:
          day.dueCards > 0
            ? `${day.dueCards} ${day.dueCards === 1 ? "card is" : "cards are"} due on this day.`
            : "Catch up on overdue review first.",
      });
      budget -= reviewMinutes;
    }

    const overflow = Math.max(0, reviewTotal - reviewMinutes);
    if (overflow > 0 && spread > 0) {
      carryMinutes = overflow;
      carryDaysLeft = spread;
    } else {
      carryMinutes = 0;
      carryDaysLeft = 0;
    }
    if (carryDaysLeft > 0) carryDaysLeft -= 1;

    const paper = paperCandidates.find((exam) => !usedPaperCourses.has(exam.courseId));
    const paperFits = paper && budget >= PAPER_MINUTES && (index === 0 || paper.daysLeft <= 7);
    if (paper && paperFits) {
      usedPaperCourses.add(paper.courseId);
      blocks.push({
        date: day.date,
        kind: "paper",
        courseId: paper.courseId,
        topicId: null,
        minutes: PAPER_MINUTES,
        order: order++,
        reason: `A timed paper before the ${paper.courseTitle} exam on ${paper.date}.`,
      });
      budget -= PAPER_MINUTES;
    }

    if (day.suggested && budget >= 15) {
      const minutes = Math.min(STUDY_MINUTES, budget);
      blocks.push({
        date: day.date,
        kind: "study",
        courseId: day.suggested.courseId,
        topicId: day.suggested.topicId,
        minutes,
        order: order++,
        reason: `Lowest revision coverage: ${day.suggested.courseTitle} at ${day.suggested.coveragePercent}%.`,
      });
      budget -= minutes;
    }

    const canPractise =
      input.hasQuestions &&
      input.questionCount > 0 &&
      budget >= PRACTICE_MINUTES &&
      index % 2 === 0;
    if (canPractise) {
      blocks.push({
        date: day.date,
        kind: "practice",
        courseId: null,
        topicId: null,
        minutes: PRACTICE_MINUTES,
        order: order++,
        reason: input.weakError
          ? `Practice targets your most common error: ${input.weakError.replace("-", " ")}.`
          : "Practice keeps your written answers in shape before the paper.",
      });
    }
  }

  return blocks;
}

/** The plan's own report: what the proposal did, in one sentence. */
export function describeProposal(blocks: ReadonlyArray<ProposedBlock>): string {
  if (!blocks.length) {
    return "Nothing to propose yet. Add a course and a topic, or a paper, then propose again.";
  }
  const days = new Set(blocks.map((block) => block.date)).size;
  const minutes = blocks.reduce((total, block) => total + block.minutes, 0);
  return `${blocks.length} blocks across ${days} ${days === 1 ? "day" : "days"}, ${minutes} minutes in total.`;
}
