/**
 * Coverage arithmetic (SPEC [9.1], [16.1] metrics 7 and 8, R3-4).
 *
 * Revision coverage: share of a course's live topics studied at least once.
 * Syllabus completion: share of content points marked covered.
 * Both round to a whole percent, and both are 0 when there is no denominator.
 * The raw counts travel with the percent so the interface can state them.
 */

import type { ContentPoint, Progress, Topic } from "@/lib/database/manan/schema";
import { countsAsStudied } from "./topic-state";

export type PercentSummary = {
  percent: number;
  covered: number;
  total: number;
};

export function percentOf(covered: number, total: number): number {
  if (!Number.isFinite(covered) || !Number.isFinite(total) || total <= 0) return 0;
  const value = Math.round((covered / total) * 100);
  return Math.min(100, Math.max(0, value));
}

/** Archived and deleted topics do not lower coverage. */
export function revisionCoverage(
  topics: ReadonlyArray<Pick<Topic, "state" | "archivedAt" | "deletedAt">>,
): PercentSummary {
  const live = topics.filter(
    (topic) => topic.archivedAt === null && topic.deletedAt === null,
  );
  const studied = live.filter((topic) => countsAsStudied(topic.state)).length;
  return {
    percent: percentOf(studied, live.length),
    covered: studied,
    total: live.length,
  };
}

/**
 * A point is covered when its progress row has a `coveredAt` timestamp. Rows
 * are keyed by `${courseId}:${contentPointId}`, so the caller passes only that
 * course's rows.
 */
export function syllabusCompletion(
  points: ReadonlyArray<Pick<ContentPoint, "id">>,
  progress: ReadonlyArray<Pick<Progress, "contentPointId" | "coveredAt">>,
): PercentSummary {
  const pointIds = new Set(points.map((point) => point.id));
  const covered = progress.filter(
    (row) => row.coveredAt !== null && pointIds.has(row.contentPointId),
  ).length;
  return {
    percent: percentOf(covered, points.length),
    covered,
    total: points.length,
  };
}

/** The course that needs revision attention first: lowest coverage with topics. */
export function weakestByCoverage<T extends { percent: number; total: number }>(
  courses: ReadonlyArray<T>,
): T | null {
  const withTopics = courses.filter((course) => course.total > 0);
  if (!withTopics.length) return null;
  return withTopics.reduce((weakest, course) =>
    course.percent < weakest.percent ? course : weakest,
  );
}
