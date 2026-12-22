import type { Answer, PracticeFilter, Question } from "@/lib/database/manan/schema";
import { weakestErrorKind } from "./marking";

/**
 * Session building is pure. The same answers, questions and filter always
 * produce the same queue, so a reload can rebuild a session if its id is lost.
 */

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

/**
 * A weak-first queue puts questions carrying the learner's most common error
 * kind at the front. Ties break on marks, then on id, so the order is stable.
 */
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

/** Marks as "7 / 10", or "Not marked" — never a bare number. */
export function formatMark(awarded: number | null, total: number): string {
  return awarded === null ? "Not marked" : `${awarded} / ${total}`;
}

export function nextUnansweredIndex(
  questions: QuestionWithMeta[],
  answers: Answer[],
  from = 0,
): number {
  const answered = answeredIds(answers);
  for (let index = from; index < questions.length; index += 1) {
    if (!answered.has(questions[index].id)) return index;
  }
  return -1;
}
