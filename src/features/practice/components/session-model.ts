/**
 * Route-local copies of the pure queue and error-mix helpers from
 * `lib/practice/session.ts` and `lib/practice/marking.ts`.
 *
 * Those lib modules import zod at module load. Keeping the Practice hub's
 * initial render free of them saves the zod bundle (~30 KiB gzip) until a
 * marking or generation surface actually loads. Keep in sync with the
 * source functions.
 */

import type { Answer, ErrorKind, PracticeFilter, Question } from "@/lib/database/manan/schema";
import { ALL_ERROR_KINDS } from "@/features/practice/services/errors";

export type QuestionWithMeta = Question & {
  /** Source id behind the question's paper, when it came from one. */
  sourceId?: string | null;
};

export type SessionQueue = {
  questions: QuestionWithMeta[];
  totalMarks: number;
  byKind: Record<string, number>;
};

function answeredIds(answers: Answer[]): Set<string> {
  return new Set(answers.map((answer) => answer.questionId));
}

/** Mirrors `ESTIMATE_LABEL` in lib/practice/marking.ts without importing zod. */
export const ESTIMATE_LABEL = "Estimated mark — not an official HSC mark";

export type ErrorMixEntry = {
  kind: ErrorKind;
  count: number;
  share: number;
};

/** Error mix over tagged answers. Total is 100% or the function says so. */
export function summariseErrorMix(answers: Answer[]): {
  total: number;
  entries: ErrorMixEntry[];
  enoughData: boolean;
} {
  const counted = new Map<ErrorKind, number>();
  for (const kind of ALL_ERROR_KINDS) counted.set(kind, 0);
  for (const answer of answers) {
    for (const kind of answer.errorKinds) {
      if (counted.has(kind)) counted.set(kind, (counted.get(kind) ?? 0) + 1);
    }
  }
  const total = [...counted.values()].reduce((sum, value) => sum + value, 0);
  return {
    total,
    enoughData: answers.filter((answer) => answer.errorKinds.length > 0).length >= 5,
    entries: ALL_ERROR_KINDS.map((kind) => ({
      kind,
      count: counted.get(kind) ?? 0,
      share: total > 0 ? Math.round(((counted.get(kind) ?? 0) / total) * 100) : 0,
    })),
  };
}

/** The error kind tagged most often, or null when there is no signal yet. */
export function weakestErrorKind(answers: Answer[]): ErrorKind | null {
  const mix = summariseErrorMix(answers);
  const top = mix.entries.reduce<ErrorMixEntry | null>(
    (best, entry) => (entry.count > (best?.count ?? 0) ? entry : best),
    null,
  );
  return top && top.count > 0 ? top.kind : null;
}

export function buildPracticeQueue(
  questions: QuestionWithMeta[],
  answers: Answer[],
  filter: PracticeFilter,
): SessionQueue {
  const answered = answeredIds(answers);
  const top = filter.weak ? weakestErrorKind(answers) : null;
  const weakQuestionIds = new Set(
    top
      ? answers
          .filter((answer) => answer.errorKinds.includes(top))
          .map((answer) => answer.questionId)
      : [],
  );

  const filtered = questions.filter((question) => {
    if (question.deletedAt !== null) return false;
    if (filter.courseId && question.courseId !== filter.courseId) return false;
    if (filter.topicId && question.topicId !== filter.topicId) return false;
    if (filter.marks && question.marks !== filter.marks) return false;
    if (filter.sourceId && question.sourceId !== filter.sourceId) return false;
    if (filter.weak && !weakQuestionIds.has(question.id)) return false;
    return true;
  });

  const score = (question: QuestionWithMeta): number => {
    let value = 0;
    if (weakQuestionIds.has(question.id)) value -= 100;
    if (answered.has(question.id)) value += 20;
    value += question.marks / 10;
    return value;
  };

  const sorted = [...filtered].sort(
    (a, b) => score(a) - score(b) || a.id.localeCompare(b.id),
  );

  return {
    questions: sorted,
    totalMarks: sorted.reduce((sum, question) => sum + question.marks, 0),
    byKind: sorted.reduce<Record<string, number>>((counts, question) => {
      counts[question.type] = (counts[question.type] ?? 0) + 1;
      return counts;
    }, {}),
  };
}

export type SessionSummary = {
  answered: number;
  total: number;
  marked: number;
  awarded: number;
  available: number;
  percent: number | null;
};

export function summariseSession(
  questions: QuestionWithMeta[],
  answers: Answer[],
): SessionSummary {
  const byQuestion = new Map<string, Answer>();
  for (const answer of answers) byQuestion.set(answer.questionId, answer);
  let awarded = 0;
  let available = 0;
  let marked = 0;
  let answered = 0;

  for (const question of questions) {
    const answer = byQuestion.get(question.id);
    if (!answer) continue;
    answered += 1;
    if (answer.markAwarded !== null) {
      marked += 1;
      awarded += answer.markAwarded;
      available += answer.markTotal;
    }
  }

  return {
    answered,
    total: questions.length,
    marked,
    awarded,
    available,
    percent: available > 0 ? Math.round((awarded / available) * 100) : null,
  };
}
