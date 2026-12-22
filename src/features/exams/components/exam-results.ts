/**
 * Route-local copies of the pure attempt-selection helpers from
 * `lib/exams/results.ts`. Importing that module pulls `lib/practice/marking`
 * (and zod) into the initial /exams bundle, so the hub keeps its own copies.
 * Keep these in sync with the source functions.
 */

import type { ExamAttempt } from "@/lib/database/manan/schema";

export type AttemptPair = {
  best: ExamAttempt | null;
  latest: ExamAttempt | null;
};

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
