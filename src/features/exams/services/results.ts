/**
 * Result maths for a marked paper. One place computes totals, section timing,
 * the error mix and the comparison with the previous attempt, so the results
 * screen and Insights cannot disagree.
 */

import type { Answer, ErrorKind, ExamAttempt, Question } from "@/lib/database/manan/schema";
import { ALL_ERROR_KINDS } from "@/features/practice/services/errors";
import { percentage } from "@/features/practice/services/marking";

import { sectionRanges, type PaperStructure } from "./paper";

export type AttemptSummary = {
  awarded: number;
  total: number;
  percentage: number | null;
  answered: number;
  unanswered: number;
  marked: number;
  hasEstimate: boolean;
  questions: Array<{
    question: Question;
    answer: Answer | null;
    awarded: number | null;
  }>;
  sections: Array<{
    title: string;
    marks: number;
    awarded: number;
    seconds: number;
    questionCount: number;
  }>;
  errorMix: Array<{ kind: ErrorKind; count: number; share: number }>;
  taggedAnswers: number;
};

export function summariseAttempt(input: {
  questions: Question[];
  answers: Answer[];
  structure?: PaperStructure | null;
}): AttemptSummary {
  const byQuestion = new Map(input.answers.map((answer) => [answer.questionId, answer]));
  const questions = input.questions.map((question) => {
    const answer = byQuestion.get(question.id) ?? null;
    return { question, answer, awarded: answer?.markAwarded ?? null };
  });

  const total = questions.reduce((sum, row) => sum + row.question.marks, 0);
  const awarded = questions.reduce((sum, row) => sum + (row.awarded ?? 0), 0);
  const answered = questions.filter((row) => (row.answer?.text.trim().length ?? 0) > 0).length;
  const marked = questions.filter((row) => row.awarded !== null).length;

  const ranges = input.structure ? sectionRanges(input.structure) : [];
  const sections =
    ranges.length > 0
      ? ranges.map((range) => {
          const rows = questions.slice(range.start, range.end);
          return {
            title: range.title,
            marks: rows.reduce((sum, row) => sum + row.question.marks, 0),
            awarded: rows.reduce((sum, row) => sum + (row.awarded ?? 0), 0),
            seconds: rows.reduce((sum, row) => sum + (row.answer?.seconds ?? 0), 0),
            questionCount: rows.length,
          };
        })
      : [
          {
            title: "Paper",
            marks: total,
            awarded,
            seconds: questions.reduce((sum, row) => sum + (row.answer?.seconds ?? 0), 0),
            questionCount: questions.length,
          },
        ];

  const counts = new Map<ErrorKind, number>();
  for (const kind of ALL_ERROR_KINDS) counts.set(kind, 0);
  let taggedAnswers = 0;
  for (const row of questions) {
    if (!row.answer) continue;
    if (row.answer.errorKinds.length > 0) taggedAnswers += 1;
    for (const kind of row.answer.errorKinds) {
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
  }
  const taggedTotal = [...counts.values()].reduce((sum, value) => sum + value, 0);
  const errorMix = ALL_ERROR_KINDS.map((kind) => ({
    kind,
    count: counts.get(kind) ?? 0,
    share: taggedTotal ? Math.round(((counts.get(kind) ?? 0) / taggedTotal) * 100) : 0,
  }));

  return {
    awarded: Math.round(awarded * 2) / 2,
    total,
    percentage: marked === 0 ? null : percentage(awarded, total),
    answered,
    unanswered: questions.length - answered,
    marked,
    hasEstimate: questions.some((row) => row.answer?.isEstimate === true),
    questions,
    sections,
    errorMix,
    taggedAnswers,
  };
}

export type AttemptComparison = {
  current: number;
  previous: number;
  delta: number;
  direction: "up" | "down" | "same";
};

/** Percentage comparison against the learner's previous attempt at this paper. */
export function compareAttempt(
  current: AttemptSummary,
  previous: AttemptSummary | null,
): AttemptComparison | null {
  if (!previous || current.percentage === null || previous.percentage === null) return null;
  const delta = current.percentage - previous.percentage;
  return {
    current: current.percentage,
    previous: previous.percentage,
    delta,
    direction: delta > 0 ? "up" : delta < 0 ? "down" : "same",
  };
}

/** The most recent earlier attempt at the same paper, if there is one. */
export function previousAttempt(
  attempts: ExamAttempt[],
  current: ExamAttempt,
): ExamAttempt | null {
  return (
    attempts
      .filter(
        (attempt) =>
          attempt.paperId === current.paperId &&
          attempt.id !== current.id &&
          attempt.submittedAt !== null &&
          attempt.startedAt < current.startedAt,
      )
      .sort((a, b) => b.startedAt - a.startedAt)[0] ?? null
  );
}

export type AttemptPair = {
  best: ExamAttempt | null;
  latest: ExamAttempt | null;
};

export function bestAndLatest(attempts: ExamAttempt[]): AttemptPair {
  const submitted = attempts.filter((attempt) => attempt.submittedAt !== null);
  const withPercent = submitted
    .filter((attempt) => attempt.markAwarded !== null && attempt.markTotal > 0)
    .sort(
      (a, b) =>
        (b.markAwarded ?? 0) / b.markTotal - (a.markAwarded ?? 0) / a.markTotal ||
        b.startedAt - a.startedAt,
    );
  const latest = [...submitted].sort((a, b) => b.startedAt - a.startedAt)[0] ?? null;
  return { best: withPercent[0] ?? null, latest };
}

/** "1 h 12 min" or "8 min" for section timing. */
export function formatDuration(seconds: number): string {
  if (seconds > 0 && seconds < 60) return "under a minute";
  const minutes = Math.max(0, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
