/**
 * The 14-day forecast (SPEC [15.1] block 4).
 *
 * Pure and deterministic: due cards are bucketed by local calendar day,
 * overdue cards count on the first day, and planned minutes come from plan
 * blocks. Suggested topics rotate through untouched topics, starting with the
 * course that has the lowest revision coverage. Nothing here writes.
 */

import type { Card, Course, PlanBlock, Topic } from "@/lib/database/manan/schema";
import { addDays, dateKey, daysUntil, formatShortDate, parseDateKey } from "@/utils/dates";

export type CourseWithTopics = {
  course: Course;
  topics: Topic[];
};

export type TopicSuggestion = {
  courseId: string;
  courseTitle: string;
  topicId: string;
  topicTitle: string;
  coveragePercent: number;
};

export type ForecastDay = {
  /** Local `YYYY-MM-DD`. */
  date: string;
  label: string;
  isToday: boolean;
  dueCards: number;
  /** Minutes of review due, at 30 seconds a card. */
  reviewMinutes: number;
  plannedMinutes: number;
  doneMinutes: number;
  blocks: PlanBlock[];
  suggested: TopicSuggestion | null;
};

/** Live topics only: archived and deleted topics are not work. */
export function liveTopics(topics: ReadonlyArray<Topic>): Topic[] {
  return topics.filter((topic) => topic.archivedAt === null && topic.deletedAt === null);
}

export function coveragePercent(topics: ReadonlyArray<Topic>): number {
  const live = liveTopics(topics);
  if (!live.length) return 0;
  const studied = live.filter((topic) => topic.state !== "untouched").length;
  return Math.round((studied / live.length) * 100);
}

/** 30 seconds per card, rounded up; zero cards is zero minutes. */
export function reviewMinutesFor(dueCards: number): number {
  if (!Number.isFinite(dueCards) || dueCards <= 0) return 0;
  return Math.max(1, Math.ceil(dueCards * 0.5));
}

/**
 * Picks the next topic to study: lowest-coverage course first, then untouched
 * topics in syllabus order, skipping topics already suggested. Returns null
 * once every live topic has been suggested.
 */
export function suggestTopic(
  courses: ReadonlyArray<CourseWithTopics>,
  usedTopicIds: ReadonlySet<string>,
): TopicSuggestion | null {
  const ranked = courses
    .map((entry) => {
      const live = liveTopics(entry.topics);
      const available = live.filter((topic) => !usedTopicIds.has(topic.id));
      return {
        entry,
        coverage: coveragePercent(entry.topics),
        available,
      };
    })
    .filter((row) => row.available.length > 0)
    .sort(
      (a, b) =>
        a.coverage - b.coverage ||
        a.entry.course.order - b.entry.course.order ||
        a.entry.course.title.localeCompare(b.entry.course.title),
    );

  for (const row of ranked) {
    const untouched = row.available
      .filter((topic) => topic.state === "untouched")
      .sort((a, b) => a.order - b.order);
    const revised = row.available
      .filter((topic) => topic.state !== "untouched")
      .sort((a, b) => a.order - b.order);
    const topic = untouched[0] ?? revised[0];
    if (!topic) continue;
    return {
      courseId: row.entry.course.id,
      courseTitle: row.entry.course.title,
      topicId: topic.id,
      topicTitle: topic.title,
      coveragePercent: row.coverage,
    };
  }
  return null;
}

export type ForecastInput = {
  start: string;
  days: number;
  cards: ReadonlyArray<Card>;
  blocks: ReadonlyArray<PlanBlock>;
  courses: ReadonlyArray<CourseWithTopics>;
};

export function buildForecast(input: ForecastInput): ForecastDay[] {
  const days = Math.max(1, Math.round(input.days));
  const startDate = parseDateKey(input.start);
  const dueByDate = new Map<string, number>();

  for (const card of input.cards) {
    if (card.deletedAt !== null || card.suspendedAt !== null) continue;
    const due = dateKey(new Date(card.dueAt));
    const offset = daysUntil(due, startDate);
    // Overdue work belongs to the first day of the forecast.
    const index = offset <= 0 ? 0 : offset;
    if (index >= days) continue;
    const key = dateKey(addDays(startDate, index));
    dueByDate.set(key, (dueByDate.get(key) ?? 0) + 1);
  }

  const blocksByDate = new Map<string, PlanBlock[]>();
  for (const block of input.blocks) {
    const list = blocksByDate.get(block.date) ?? [];
    list.push(block);
    blocksByDate.set(block.date, list);
  }

  const used = new Set<string>();
  const forecast: ForecastDay[] = [];

  for (let index = 0; index < days; index += 1) {
    const date = dateKey(addDays(startDate, index));
    const dayBlocks = (blocksByDate.get(date) ?? []).sort(
      (a, b) => a.order - b.order || a.id.localeCompare(b.id),
    );
    const dueCards = dueByDate.get(date) ?? 0;
    const suggested = suggestTopic(input.courses, used);
    if (suggested) used.add(suggested.topicId);

    forecast.push({
      date,
      label: formatShortDate(addDays(startDate, index)),
      isToday: index === 0,
      dueCards,
      reviewMinutes: reviewMinutesFor(dueCards),
      plannedMinutes: dayBlocks
        .filter((block) => block.state !== "skipped")
        .reduce((total, block) => total + block.minutes, 0),
      doneMinutes: dayBlocks
        .filter((block) => block.state === "done")
        .reduce((total, block) => total + block.minutes, 0),
      blocks: dayBlocks,
      suggested,
    });
  }

  return forecast;
}

/** Total review minutes across a forecast, for the summary line. */
export function totalReviewMinutes(forecast: ReadonlyArray<ForecastDay>): number {
  return forecast.reduce((total, day) => total + day.reviewMinutes, 0);
}

/** Minutes planned across a forecast; skipped blocks are excluded. */
export function totalPlannedMinutes(forecast: ReadonlyArray<ForecastDay>): number {
  return forecast.reduce((total, day) => total + day.plannedMinutes, 0);
}
