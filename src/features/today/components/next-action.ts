/**
 * Today's next-action ranking and session proposal (SPEC [8.3], [8.4]).
 *
 * Pure functions so the order is testable: overdue review, then an exam inside
 * seven days with an unmarked paper, then the course with the least revision
 * coverage, then the weakest error kind, then the next syllabus point.
 */

import type { ErrorKind } from "@/lib/database/manan/schema";

export type TodayCourse = {
  id: string;
  title: string;
  color: string;
  coveragePercent: number;
  coverageTotal: number;
  topics: Array<{ id: string; title: string; state: "untouched" | "studied" | "revised" }>;
};

export type NextActionInput = {
  dueCount: number;
  courses: TodayCourse[];
  exams: Array<{ id: string; courseId: string; title: string; daysLeft: number }>;
  papers: Array<{ id: string; courseId: string; title: string }>;
  submittedPaperIds: string[];
  weakError: { kind: ErrorKind; count: number } | null;
  noteCount: number;
};

export type NextActionKind =
  | "review"
  | "paper"
  | "study"
  | "practice"
  | "read"
  | "setup"
  | "library";

export type NextAction = {
  kind: NextActionKind;
  title: string;
  reason: string;
  href: string;
  cta: string;
};

export const ERROR_KIND_LABELS: Record<ErrorKind, string> = {
  "missing-cause": "Missing cause",
  "no-evidence": "No evidence",
  "term-misuse": "Term misuse",
  structure: "Structure",
  "unsupported-claim": "Unsupported claim",
  unfinished: "Unfinished",
};

export function chooseNextAction(input: NextActionInput): NextAction {
  if (input.courses.length === 0) {
    return {
      kind: "setup",
      title: "Pick your courses.",
      reason: "Manan needs your subjects before it can propose a day.",
      href: "/welcome",
      cta: "Choose courses",
    };
  }

  if (input.dueCount > 0) {
    return {
      kind: "review",
      title: `Review ${input.dueCount} ${input.dueCount === 1 ? "card" : "cards"}.`,
      reason: "This is the oldest work in the queue, so it comes first.",
      href: "/review?from=today",
      cta: "Start review",
    };
  }

  const soon = [...input.exams]
    .filter((exam) => exam.daysLeft >= 0 && exam.daysLeft <= 7)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];
  if (soon) {
    const unmarked = input.papers.find(
      (paper) =>
        paper.courseId === soon.courseId && !input.submittedPaperIds.includes(paper.id),
    );
    if (unmarked) {
      return {
        kind: "paper",
        title: `Sit ${unmarked.title}.`,
        reason: `${soon.title} is ${soon.daysLeft === 0 ? "today" : `in ${soon.daysLeft} ${soon.daysLeft === 1 ? "day" : "days"}`} and this paper has no attempt yet.`,
        href: "/exams",
        cta: "Open Exams",
      };
    }
  }

  const weakest = [...input.courses]
    .filter((course) => course.coverageTotal > 0)
    .sort((a, b) => a.coveragePercent - b.coveragePercent)[0];
  const untouched = weakest?.topics.find((topic) => topic.state === "untouched");
  if (weakest && untouched) {
    return {
      kind: "study",
      title: `Study ${untouched.title}.`,
      reason: `${weakest.title} has the lowest revision coverage at ${weakest.coveragePercent}%.`,
      href: `/courses/${weakest.id}`,
      cta: "Open the topic",
    };
  }

  if (input.weakError) {
    return {
      kind: "practice",
      title: `Practise ${ERROR_KIND_LABELS[input.weakError.kind].toLowerCase()}.`,
      reason: `It is your most common error kind, on ${input.weakError.count} marked ${input.weakError.count === 1 ? "answer" : "answers"}.`,
      href: "/practice?weak=1",
      cta: "Start practice",
    };
  }

  const nextReading = input.courses
    .flatMap((course) => course.topics.map((topic) => ({ course, topic })))
    .find((entry) => entry.topic.state !== "revised");
  if (nextReading) {
    return {
      kind: "read",
      title: `Read the next point in ${nextReading.course.title}.`,
      reason: `${nextReading.topic.title} is the next topic you have not revised.`,
      href: `/courses/${nextReading.course.id}`,
      cta: "Open the course",
    };
  }

  return {
    kind: "library",
    title: input.noteCount > 0 ? "Read your latest note." : "Add your first source.",
    reason:
      input.noteCount > 0
        ? "Every topic is revised, so the useful next step is to reread and test yourself."
        : "Nothing is due and no topic has material yet.",
    href: "/library",
    cta: "Open Library",
  };
}

// ── Session proposal ─────────────────────────────────────────────────────

const round5 = (value: number) => Math.round(value / 5) * 5;
const clamp = (value: number) => Math.min(480, Math.max(15, value));

/**
 * The proposed length of today: the goal that is left, plus a review block
 * sized from the queue. A proposal never replaces the learner's goal; it is a
 * sentence they can shorten or lengthen.
 */
export function proposeMinutes(input: {
  goal: number;
  studiedMinutes: number;
  dueCount: number;
}): number {
  const reviewBlock = input.dueCount > 0 ? Math.min(60, Math.max(10, Math.ceil(input.dueCount / 8) * 5)) : 0;
  const remaining = Math.max(15, input.goal - input.studiedMinutes);
  return clamp(round5(remaining + reviewBlock));
}

export function adjustProposal(current: number, direction: "shorter" | "longer"): number {
  return clamp(current + (direction === "longer" ? 15 : -15));
}

/** The sentence above the proposal. Plain, specific, no encouragement. */
export function describeProposal(input: {
  minutes: number;
  goal: number;
  studiedMinutes: number;
  dueCount: number;
}): string {
  const left = Math.max(0, input.goal - input.studiedMinutes);
  if (input.dueCount > 0) {
    return `${input.minutes} minutes: ${input.dueCount} ${
      input.dueCount === 1 ? "card is" : "cards are"
    } due, and ${left} minutes of your ${input.goal}-minute goal are left.`;
  }
  return `${input.minutes} minutes: nothing is due, so this is time for new reading and practice.`;
}
