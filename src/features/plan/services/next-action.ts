/**
 * Next-action ranking (SPEC [8.4], R8-2).
 *
 * One action, chosen by six ordered rules. Each rule returns a sentence that
 * says why it won, so the learner never sees a command without a reason.
 * Pure: the caller supplies the facts.
 */

import type { ErrorKind } from "@/lib/database/manan/schema";

export type NextActionKind = "review" | "paper" | "study" | "practice" | "read";

export type ExamSoonInput = {
  examId: string;
  courseId: string;
  courseTitle: string;
  paperTitle: string | null;
  daysLeft: number;
  hasUnmarkedPaper: boolean;
};

export type WeakCourseInput = {
  courseId: string;
  courseTitle: string;
  percent: number;
  topicId: string | null;
  topicTitle: string | null;
};

export type WeakErrorInput = {
  kind: ErrorKind;
  count: number;
};

export type SyllabusPointInput = {
  courseId: string;
  courseTitle: string;
  pointText: string;
  topicId: string | null;
};

export type NextActionInput = {
  dueCount: number;
  /** Epoch ms of the next card due in the future, or null. */
  nextDueAt: number | null;
  /** The nearest exam within seven days that has an unmarked paper. */
  examSoon: ExamSoonInput | null;
  /** The course with the lowest revision coverage that still has an untouched topic. */
  weakCourse: WeakCourseInput | null;
  /** The most common error kind, when at least one answer is tagged. */
  weakError: WeakErrorInput | null;
  /** The next unread syllabus point, when one exists. */
  nextPoint: SyllabusPointInput | null;
  /** True when at least one course exists. */
  hasCourses: boolean;
};

export type NextAction = {
  kind: NextActionKind;
  /** Short button label. */
  label: string;
  title: string;
  reason: string;
  href: string;
  courseId: string | null;
  topicId: string | null;
};

export const ERROR_KIND_LABEL: Record<ErrorKind, string> = {
  "missing-cause": "missing a cause",
  "no-evidence": "no evidence",
  "term-misuse": "misused a term",
  structure: "structure",
  "unsupported-claim": "unsupported claim",
  unfinished: "unfinished answer",
};

/**
 * The six rules, in order:
 * 1. Overdue review.
 * 2. Exam within seven days with an unmarked paper.
 * 3. New topic in the course with the least revision coverage.
 * 4. Practice on the weakest error kind.
 * 5. Read the next syllabus point.
 * 6. Fall back honestly: next due time, or the first unfinished course.
 */
export function chooseNextAction(input: NextActionInput): NextAction {
  if (input.dueCount > 0) {
    return {
      kind: "review",
      label: "Start review",
      title:
        input.dueCount === 1
          ? "One card is due."
          : `${input.dueCount} cards are due.`,
      reason: "Review comes first: these cards are already due and the scheduler is waiting.",
      href: "/review?from=today",
      courseId: null,
      topicId: null,
    };
  }

  if (input.examSoon && input.examSoon.hasUnmarkedPaper) {
    const { daysLeft, courseTitle, paperTitle } = input.examSoon;
    return {
      kind: "paper",
      label: "Sit the paper",
      title: paperTitle
        ? `Sit ${paperTitle}`
        : `Sit a ${courseTitle} paper`,
      reason: `Your ${courseTitle} exam is in ${daysLeft === 0 ? "today" : `${daysLeft} ${daysLeft === 1 ? "day" : "days"}`} and you have not marked a paper yet.`,
      href: "/exams",
      courseId: input.examSoon.courseId,
      topicId: null,
    };
  }

  if (input.weakCourse && input.weakCourse.topicTitle) {
    return {
      kind: "study",
      label: "Study the topic",
      title: input.weakCourse.topicTitle,
      reason: `${input.weakCourse.courseTitle} has the lowest revision coverage at ${input.weakCourse.percent}%.`,
      href: input.weakCourse.topicId
        ? `/courses/${input.weakCourse.courseId}?topic=${input.weakCourse.topicId}`
        : `/courses/${input.weakCourse.courseId}`,
      courseId: input.weakCourse.courseId,
      topicId: input.weakCourse.topicId,
    };
  }

  if (input.weakError && input.weakError.count > 0) {
    return {
      kind: "practice",
      label: "Practise",
      title: `Practise ${ERROR_KIND_LABEL[input.weakError.kind]}`,
      reason: `${input.weakError.count} marked ${input.weakError.count === 1 ? "answer" : "answers"} share the same error: ${ERROR_KIND_LABEL[input.weakError.kind]}.`,
      href: `/practice?weak=${input.weakError.kind}`,
      courseId: null,
      topicId: null,
    };
  }

  if (input.nextPoint) {
    return {
      kind: "read",
      label: "Read the point",
      title: input.nextPoint.pointText,
      reason: `This is the next syllabus point in ${input.nextPoint.courseTitle} that you have not covered.`,
      href: `/courses/${input.nextPoint.courseId}`,
      courseId: input.nextPoint.courseId,
      topicId: input.nextPoint.topicId,
    };
  }

  if (!input.hasCourses) {
    return {
      kind: "read",
      label: "Set up courses",
      title: "Choose your HSC courses.",
      reason: "Nothing can be planned until a course exists.",
      href: "/welcome",
      courseId: null,
      topicId: null,
    };
  }

  if (input.nextDueAt !== null) {
    return {
      kind: "review",
      label: "See the queue",
      title: "Nothing is due yet.",
      reason: `The next card becomes due at ${new Date(input.nextDueAt).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" })}.`,
      href: "/review?from=today",
      courseId: null,
      topicId: null,
    };
  }

  return {
    kind: "study",
    label: "Open courses",
    title: "Every queue is clear.",
    reason: "No cards are due, no paper is waiting and every syllabus point has been covered.",
    href: "/courses",
    courseId: null,
    topicId: null,
  };
}
