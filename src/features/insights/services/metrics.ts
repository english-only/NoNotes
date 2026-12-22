/**
 * The thirteen Insights metrics (SPEC [16.1], closed list, A-11).
 *
 * Every function here is pure: it takes a snapshot of the learner's own rows
 * and returns a number with its window and denominator. Nothing writes, and
 * nothing ranks the learner against anyone else. Fewer than five data points
 * means "not enough data yet" instead of a chart ([16.5]).
 */

import type {
  Answer,
  Card,
  ContentPoint,
  Course,
  Note,
  PlanBlock,
  Progress,
  ReviewLog,
  StudySession,
  Topic,
} from "@/lib/database/manan/schema";
import type { ExamRecord } from "@/lib/domain/exams";
import { revisionCoverage, syllabusCompletion } from "@/lib/domain/coverage";
import { dateKey, formatMinutes, startOfDay } from "@/utils/dates";

export type InsightPeriod = 7 | 30 | 90 | "all";
export type InsightGroup = "Study" | "Mastery" | "Assessment" | "Plan";

export type InsightData = {
  now: number;
  courseFilter: string | null;
  courses: Course[];
  topics: Topic[];
  notes: Note[];
  cards: Card[];
  answers: Answer[];
  reviewLogs: ReviewLog[];
  studySessions: StudySession[];
  planBlocks: PlanBlock[];
  exams: ExamRecord[];
  /** Points and progress keyed by course id, for metrics 7 and 8. */
  syllabusByCourse: Record<string, { points: ContentPoint[]; progress: Progress[] }>;
};

export type SeriesPoint = {
  key: string;
  label: string;
  value: number | null;
  detail?: string;
};

export type MetricPart = { label: string; value: string; detail?: string };

export type Metric = {
  id: string;
  number: number;
  label: string;
  group: InsightGroup;
  definition: string;
  window: string;
  denominator: string;
  display: string;
  /** Extra context beside the value, e.g. a trend or a share. */
  note?: string;
  enoughData: boolean;
  empty: string;
  series: SeriesPoint[];
  parts?: MetricPart[];
  /** For diverging values: true when the change is good news. */
  improving?: boolean;
};

export const METRIC_META = [
  {
    id: "time-studied",
    number: 1,
    label: "Time studied",
    group: "Study" as const,
    definition:
      "Minutes with a study screen open and the tab active. The count ends at 120 seconds idle, navigation away from a study screen, or 3 hours in a row.",
    empty: "No study time yet. Minutes count while a review, practice, exam or note editor is open.",
  },
  {
    id: "cards-reviewed",
    number: 2,
    label: "Cards reviewed",
    group: "Study" as const,
    definition:
      "The number of review ratings you recorded. One card rated once is one review, whatever the grade.",
    empty: "No reviews yet. Cards you create or import appear here after the first review.",
  },
  {
    id: "retention",
    number: 3,
    label: "Retention",
    group: "Assessment" as const,
    definition:
      "The share of reviews rated Good or Easy in the last 30 days. It measures your recall, not the app's accuracy. The target is 90%.",
    empty: "Retention appears after your first five reviews.",
  },
  {
    id: "questions-answered",
    number: 4,
    label: "Questions answered",
    group: "Assessment" as const,
    definition:
      "Answers marked by AI or by you, in practice and in exams. Drafts and abandoned answers do not count.",
    empty: "No marked answers yet. An answer counts once it is marked, or you mark it yourself.",
  },
  {
    id: "mean-mark",
    number: 5,
    label: "Mean mark",
    group: "Assessment" as const,
    definition:
      "The mean percentage across marked answers. AI marks are estimates; your teacher's mark is the official one.",
    empty: "No marks yet. AI marking is an estimate; your teacher's mark is official.",
  },
  {
    id: "mark-trend",
    number: 6,
    label: "Mark trend",
    group: "Assessment" as const,
    definition:
      "The mean mark of your last 10 answers minus the mean of the 10 before them. It is a difference in percentage points, not a percentage change.",
    empty: "A trend needs 20 marked answers in a course.",
  },
  {
    id: "revision-coverage",
    number: 7,
    label: "Revision coverage",
    group: "Mastery" as const,
    definition:
      "The share of a course's live topics you have studied at least once. Archived topics do not lower it.",
    empty: "No topics yet. Topics come from the courses you add.",
  },
  {
    id: "syllabus-completion",
    number: 8,
    label: "Syllabus completion",
    group: "Mastery" as const,
    definition:
      "The share of syllabus content points you have marked as covered, for the syllabus version your course uses.",
    empty: "No syllabus content yet. Open a course's syllabus tab to mark a point covered.",
  },
  {
    id: "error-mix",
    number: 9,
    label: "Error mix",
    group: "Mastery" as const,
    definition:
      "The count for each of the six error kinds, and each kind's share of all tagged answers. Untagged answers are counted separately.",
    empty: "No errors tagged yet. Tag an error when you review a marked answer.",
  },
  {
    id: "error-trend",
    number: 10,
    label: "Error trend",
    group: "Mastery" as const,
    definition:
      "The change in the share of your most common error kind over 30 days, split into the first 15 and the last 15.",
    empty: "An error trend needs at least five tagged answers in 30 days.",
  },
  {
    id: "study-streak",
    number: 11,
    label: "Study streak",
    group: "Study" as const,
    definition:
      "Consecutive days with at least one study action: a minute of study time, a review, a marked answer, or a note edit.",
    empty: "Your streak starts with the first study action of the day.",
  },
  {
    id: "plan-adherence",
    number: 12,
    label: "Plan adherence",
    group: "Plan" as const,
    definition:
      "The share of the last seven days' planned blocks you completed. A skipped block stays in the denominator.",
    empty: "No planned blocks in the last seven days. Open Plan to propose a week.",
  },
  {
    id: "exam-readiness",
    number: 13,
    label: "Exam readiness",
    group: "Plan" as const,
    definition:
      "For each exam: revision coverage, syllabus completion, mean mark and days left. It compares you only with your own earlier work.",
    empty: "No exams yet. Add one in Plan or in the first-run steps.",
  },
] as const;

export const METRIC_IDS = METRIC_META.map((metric) => metric.id);
export const METRIC_GROUPS: InsightGroup[] = ["Study", "Mastery", "Assessment", "Plan"];

export const ERROR_KIND_LABELS = {
  "missing-cause": "Missing cause",
  "no-evidence": "No evidence",
  "term-misuse": "Term misuse",
  structure: "Structure",
  "unsupported-claim": "Unsupported claim",
  unfinished: "Unfinished",
} as const;

// ── Small helpers ────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;

function round(value: number): number {
  return Math.round(value);
}

function percent(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  return Math.min(100, Math.max(0, Math.round((numerator / denominator) * 100)));
}

/** The chart horizon in days; "all" still draws the last 90. */
export function periodDays(period: InsightPeriod): number {
  return period === "all" ? 90 : period;
}

export function periodWindowLabel(period: InsightPeriod): string {
  if (period === "all") return "All time · last 90 days drawn";
  return `Last ${period} days`;
}

/** Local midnight of the first day in the window. */
export function windowStart(period: InsightPeriod, now: number): number {
  if (period === "all") return 0;
  return startOfDay(new Date(now)).getTime() - (period - 1) * DAY_MS;
}

function dayKey(ts: number): string {
  return dateKey(new Date(ts));
}

function daySeries(
  now: number,
  days: number,
  values: Map<string, number>,
): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const today = startOfDay(new Date(now));
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today.getTime() - offset * DAY_MS);
    const key = dateKey(date);
    points.push({
      key,
      label: new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short" }).format(date),
      value: values.get(key) ?? 0,
    });
  }
  return points;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function isMarkedAnswer(answer: Answer): boolean {
  return (
    answer.markedBy !== "none" && answer.markTotal > 0 && answer.markAwarded !== null
  );
}

function answerPercent(answer: Answer): number {
  return ((answer.markAwarded ?? 0) / answer.markTotal) * 100;
}

/**
 * Applies the course filter. Review logs join through cards, because a log
 * carries the card id rather than the course id.
 */
export function scopeData(data: InsightData): InsightData {
  if (!data.courseFilter) return data;
  const courseId = data.courseFilter;
  const cardIds = new Set(
    data.cards.filter((card) => card.courseId === courseId).map((card) => card.id),
  );
  return {
    ...data,
    courses: data.courses.filter((course) => course.id === courseId),
    topics: data.topics.filter((topic) => topic.courseId === courseId),
    notes: data.notes.filter((note) => note.courseId === courseId),
    answers: data.answers.filter((answer) => answer.courseId === courseId),
    reviewLogs: data.reviewLogs.filter((log) => cardIds.has(log.cardId)),
    studySessions: data.studySessions.filter((session) => session.courseId === courseId),
    planBlocks: data.planBlocks.filter((block) => block.courseId === courseId),
    exams: data.exams.filter((exam) => exam.courseId === courseId),
  };
}

export function createEmptyInsightData(now = Date.now()): InsightData {
  return {
    now,
    courseFilter: null,
    courses: [],
    topics: [],
    notes: [],
    cards: [],
    answers: [],
    reviewLogs: [],
    studySessions: [],
    planBlocks: [],
    exams: [],
    syllabusByCourse: {},
  };
}

// ── M1 Time studied ──────────────────────────────────────────────────────

export function timeStudied(data: InsightData, period: InsightPeriod): Metric {
  const scoped = scopeData(data);
  const start = windowStart(period, data.now);
  const sessions = scoped.studySessions.filter(
    (session) => start === 0 || session.startedAt >= start,
  );
  const total = sessions.reduce((sum, session) => sum + session.minutes, 0);
  const byDay = new Map<string, number>();
  for (const session of sessions) {
    const key = dayKey(session.startedAt);
    byDay.set(key, (byDay.get(key) ?? 0) + session.minutes);
  }
  const series = daySeries(data.now, periodDays(period), byDay);
  const byCourse = new Map<string, number>();
  for (const session of sessions) {
    const label =
      scoped.courses.find((course) => course.id === session.courseId)?.title ?? "Unfiled";
    byCourse.set(label, (byCourse.get(label) ?? 0) + session.minutes);
  }
  return {
    id: "time-studied",
    number: 1,
    label: "Time studied",
    group: "Study",
    definition: METRIC_META[0].definition,
    window: periodWindowLabel(period),
    denominator: `${sessions.length} study ${sessions.length === 1 ? "session" : "sessions"}`,
    display: sessions.length ? formatMinutes(total) : "0 min",
    enoughData: sessions.length >= 5,
    empty: METRIC_META[0].empty,
    series,
    parts: [...byCourse.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, minutes]) => ({ label, value: formatMinutes(minutes) })),
  };
}

// ── M2 Cards reviewed ────────────────────────────────────────────────────

export function cardsReviewed(data: InsightData, period: InsightPeriod): Metric {
  const scoped = scopeData(data);
  const start = windowStart(period, data.now);
  const logs = scoped.reviewLogs.filter((log) => start === 0 || log.reviewedAt >= start);
  const byDay = new Map<string, number>();
  for (const log of logs) {
    const key = dayKey(log.reviewedAt);
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  return {
    id: "cards-reviewed",
    number: 2,
    label: "Cards reviewed",
    group: "Study",
    definition: METRIC_META[1].definition,
    window: periodWindowLabel(period),
    denominator: `${logs.length} ${logs.length === 1 ? "rating" : "ratings"}`,
    display: String(logs.length),
    enoughData: logs.length >= 5,
    empty: METRIC_META[1].empty,
    series: daySeries(data.now, periodDays(period), byDay),
  };
}

// ── M3 Retention ─────────────────────────────────────────────────────────

export function retention(data: InsightData): Metric {
  const scoped = scopeData(data);
  const start = startOfDay(new Date(data.now)).getTime() - 29 * DAY_MS;
  const logs = scoped.reviewLogs.filter((log) => log.reviewedAt >= start);
  const good = logs.filter((log) => log.rating >= 3).length;
  const value = percent(good, logs.length);

  const weeks: SeriesPoint[] = [];
  for (let week = 3; week >= 0; week -= 1) {
    const from = startOfDay(new Date(data.now)).getTime() - (week * 7 + 6) * DAY_MS;
    const to = from + 7 * DAY_MS - 1;
    const bucket = logs.filter((log) => log.reviewedAt >= from && log.reviewedAt <= to);
    const bucketGood = bucket.filter((log) => log.rating >= 3).length;
    weeks.push({
      key: String(from),
      label: week === 0 ? "This week" : new Intl.DateTimeFormat("en-AU", {
        day: "numeric",
        month: "short",
      }).format(new Date(from)),
      value: bucket.length ? percent(bucketGood, bucket.length) : null,
      detail: `${bucket.length} ${bucket.length === 1 ? "review" : "reviews"}`,
    });
  }

  return {
    id: "retention",
    number: 3,
    label: "Retention",
    group: "Assessment",
    definition: METRIC_META[2].definition,
    window: "Last 30 days",
    denominator: `${logs.length} ${logs.length === 1 ? "review" : "reviews"} · ${good} Good or Easy`,
    display: value === null ? "—" : `${value}%`,
    note: "Target 90%",
    enoughData: logs.length >= 5,
    empty: METRIC_META[2].empty,
    series: weeks,
  };
}

// ── M4 Questions answered ────────────────────────────────────────────────

export function questionsAnswered(data: InsightData, period: InsightPeriod): Metric {
  const scoped = scopeData(data);
  const start = windowStart(period, data.now);
  const answers = scoped.answers.filter(
    (answer) => answer.markedBy !== "none" && (start === 0 || answer.createdAt >= start),
  );
  const byDay = new Map<string, number>();
  for (const answer of answers) {
    const key = dayKey(answer.createdAt);
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  return {
    id: "questions-answered",
    number: 4,
    label: "Questions answered",
    group: "Assessment",
    definition: METRIC_META[3].definition,
    window: periodWindowLabel(period),
    denominator: `${answers.length} marked ${answers.length === 1 ? "answer" : "answers"}`,
    display: String(answers.length),
    enoughData: answers.length >= 5,
    empty: METRIC_META[3].empty,
    series: daySeries(data.now, periodDays(period), byDay),
  };
}

// ── M5 Mean mark ─────────────────────────────────────────────────────────

export function meanMark(data: InsightData, period: InsightPeriod): Metric {
  const scoped = scopeData(data);
  const start = windowStart(period, data.now);
  const marked = scoped.answers.filter(
    (answer) => isMarkedAnswer(answer) && (start === 0 || answer.createdAt >= start),
  );
  const values = marked.map(answerPercent);
  const average = mean(values);
  const byDay = new Map<string, number[]>();
  for (const answer of marked) {
    const key = dayKey(answer.createdAt);
    byDay.set(key, [...(byDay.get(key) ?? []), answerPercent(answer)]);
  }
  const series: SeriesPoint[] = [];
  for (let offset = periodDays(period) - 1; offset >= 0; offset -= 1) {
    const date = new Date(startOfDay(new Date(data.now)).getTime() - offset * DAY_MS);
    const key = dateKey(date);
    const dayValues = byDay.get(key);
    series.push({
      key,
      label: new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short" }).format(date),
      value: dayValues?.length ? roundOne(mean(dayValues) ?? 0) : null,
      detail: dayValues ? `${dayValues.length} answers` : undefined,
    });
  }
  return {
    id: "mean-mark",
    number: 5,
    label: "Mean mark",
    group: "Assessment",
    definition: METRIC_META[4].definition,
    window: periodWindowLabel(period),
    denominator: `${marked.length} marked ${marked.length === 1 ? "answer" : "answers"}`,
    display: average === null ? "—" : `${roundOne(average)}%`,
    enoughData: marked.length >= 5,
    empty: METRIC_META[4].empty,
    series,
  };
}

// ── M6 Mark trend ────────────────────────────────────────────────────────

export function markTrend(data: InsightData): Metric {
  const scoped = scopeData(data);
  const marked = scoped.answers
    .filter(isMarkedAnswer)
    .sort((a, b) => a.createdAt - b.createdAt);
  const recent = marked.slice(-10);
  const previous = marked.slice(-20, -10);
  const recentMean = mean(recent.map(answerPercent));
  const previousMean = mean(previous.map(answerPercent));
  const delta =
    recentMean === null || previousMean === null ? null : roundOne(recentMean - previousMean);
  const enoughData = marked.length >= 20;
  return {
    id: "mark-trend",
    number: 6,
    label: "Mark trend",
    group: "Assessment",
    definition: METRIC_META[5].definition,
    window: "Last 20 marked answers",
    denominator: enoughData
      ? `Last 10: ${roundOne(recentMean ?? 0)}% · previous 10: ${roundOne(previousMean ?? 0)}%`
      : `${marked.length} of 20 marked answers`,
    display: !enoughData || delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta}`,
    note: !enoughData || delta === null ? undefined : "percentage points",
    enoughData,
    empty: METRIC_META[5].empty,
    series: [
      { key: "previous", label: "Previous 10", value: previousMean === null ? null : roundOne(previousMean) },
      { key: "recent", label: "Last 10", value: recentMean === null ? null : roundOne(recentMean) },
    ],
    improving: delta === null ? undefined : delta >= 0,
  };
}

// ── M7 Revision coverage ─────────────────────────────────────────────────

export function revisionCoverageMetric(data: InsightData): Metric {
  const scoped = scopeData(data);
  const overall = revisionCoverage(scoped.topics);
  const series: SeriesPoint[] = scoped.courses.map((course) => {
    const summary = revisionCoverage(
      scoped.topics.filter((topic) => topic.courseId === course.id),
    );
    return {
      key: course.id,
      label: course.title,
      value: summary.total ? summary.percent : null,
      detail: `${summary.covered} of ${summary.total} topics`,
    };
  });
  return {
    id: "revision-coverage",
    number: 7,
    label: "Revision coverage",
    group: "Mastery",
    definition: METRIC_META[6].definition,
    window: "Current",
    denominator: `${overall.covered} of ${overall.total} topics studied`,
    display: overall.total ? `${overall.percent}%` : "—",
    enoughData: overall.total >= 5,
    empty: METRIC_META[6].empty,
    series,
    parts: series.slice(0, 6).map((point) => ({
      label: point.label,
      value: point.value === null ? "—" : `${point.value}%`,
      detail: point.detail,
    })),
  };
}

// ── M8 Syllabus completion ───────────────────────────────────────────────

export function syllabusCompletionMetric(data: InsightData): Metric {
  const scoped = scopeData(data);
  let covered = 0;
  let total = 0;
  const series: SeriesPoint[] = [];
  for (const course of scoped.courses) {
    const syllabus = scoped.syllabusByCourse[course.id];
    if (!syllabus) continue;
    const summary = syllabusCompletion(syllabus.points, syllabus.progress);
    covered += summary.covered;
    total += summary.total;
    series.push({
      key: course.id,
      label: course.title,
      value: summary.total ? summary.percent : null,
      detail: `${summary.covered} of ${summary.total} points`,
    });
  }
  const value = percent(covered, total);
  return {
    id: "syllabus-completion",
    number: 8,
    label: "Syllabus completion",
    group: "Mastery",
    definition: METRIC_META[7].definition,
    window: "Current",
    denominator: total ? `${covered} of ${total} content points covered` : "No content points",
    display: total ? `${value}%` : "—",
    enoughData: total >= 5,
    empty: METRIC_META[7].empty,
    series,
  };
}

// ── M9 Error mix ─────────────────────────────────────────────────────────

export function errorMix(data: InsightData, period: InsightPeriod): Metric {
  const scoped = scopeData(data);
  const start = windowStart(period, data.now);
  const answers = scoped.answers.filter((answer) => start === 0 || answer.createdAt >= start);
  const tagged = answers.flatMap((answer) => answer.errorKinds);
  const counts = new Map<string, number>();
  for (const kind of tagged) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const totalTagged = tagged.length;
  const series: SeriesPoint[] = Object.entries(ERROR_KIND_LABELS).map(([kind, label]) => {
    const count = counts.get(kind) ?? 0;
    return {
      key: kind,
      label,
      value: count,
      detail: totalTagged ? `${Math.round((count / totalTagged) * 100)}% of tagged answers` : "no tags",
    };
  });
  const untagged = answers.filter((answer) => answer.errorKinds.length === 0).length;
  const top = [...series].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
  return {
    id: "error-mix",
    number: 9,
    label: "Error mix",
    group: "Mastery",
    definition: METRIC_META[8].definition,
    window: periodWindowLabel(period),
    denominator: `${totalTagged} ${totalTagged === 1 ? "tag" : "tags"} across ${answers.length} answers`,
    display: top && (top.value ?? 0) > 0 ? String(top.value) : "—",
    note: top && (top.value ?? 0) > 0 ? `most often: ${top.label}` : undefined,
    enoughData: totalTagged >= 5,
    empty: METRIC_META[8].empty,
    series,
    parts: untagged
      ? [{ label: "Untagged answers", value: String(untagged), detail: "not folded into a kind" }]
      : undefined,
  };
}

// ── M10 Error trend ──────────────────────────────────────────────────────

export function errorTrend(data: InsightData): Metric {
  const scoped = scopeData(data);
  const today = startOfDay(new Date(data.now)).getTime();
  const start = today - 29 * DAY_MS;
  const answers = scoped.answers.filter((answer) => answer.createdAt >= start);
  const tagged = answers.flatMap((answer) => answer.errorKinds);
  const counts = new Map<string, number>();
  for (const kind of tagged) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const topKind = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const half = today - 14 * DAY_MS;
  const firstAnswers = answers.filter((answer) => answer.createdAt < half);
  const lastAnswers = answers.filter((answer) => answer.createdAt >= half);
  const firstTags = firstAnswers.flatMap((answer) => answer.errorKinds);
  const lastTags = lastAnswers.flatMap((answer) => answer.errorKinds);
  const firstShare = topKind
    ? percent(firstTags.filter((kind) => kind === topKind).length, firstTags.length)
    : null;
  const lastShare = topKind
    ? percent(lastTags.filter((kind) => kind === topKind).length, lastTags.length)
    : null;
  const change =
    firstShare === null || lastShare === null ? null : lastShare - firstShare;
  const label = topKind
    ? ERROR_KIND_LABELS[topKind as keyof typeof ERROR_KIND_LABELS]
    : null;

  return {
    id: "error-trend",
    number: 10,
    label: "Error trend",
    group: "Mastery",
    definition: METRIC_META[9].definition,
    window: "Last 30 days · 15 and 15",
    denominator: label
      ? `${label}: ${firstShare ?? 0}% → ${lastShare ?? 0}%`
      : "No tagged answers",
    display: change === null ? "—" : `${change > 0 ? "+" : ""}${change} pts`,
    note:
      change === null
        ? undefined
        : change < 0
          ? "the top error shrank"
          : change > 0
            ? "the top error grew"
            : "no change",
    enoughData: tagged.length >= 5 && firstTags.length > 0 && lastTags.length > 0,
    empty: METRIC_META[9].empty,
    series: [
      { key: "first", label: "First 15 days", value: firstShare },
      { key: "last", label: "Last 15 days", value: lastShare },
    ],
    improving: change === null ? undefined : change < 0,
  };
}

// ── M11 Study streak ─────────────────────────────────────────────────────

function activeDays(data: InsightData): Set<string> {
  const days = new Set<string>();
  for (const session of data.studySessions) days.add(dayKey(session.startedAt));
  for (const log of data.reviewLogs) days.add(dayKey(log.reviewedAt));
  for (const answer of data.answers) {
    if (answer.markedBy !== "none") days.add(dayKey(answer.createdAt));
  }
  for (const note of data.notes) days.add(dayKey(note.updatedAt));
  return days;
}

export function studyStreak(data: InsightData): Metric {
  const scoped = scopeData(data);
  const days = activeDays(scoped);
  const today = startOfDay(new Date(data.now));
  const key = (date: Date) => dateKey(date);
  const has = (date: Date) => days.has(key(date));

  let current = 0;
  let cursor = new Date(today);
  if (!has(cursor)) cursor = new Date(today.getTime() - DAY_MS);
  while (has(cursor)) {
    current += 1;
    cursor = new Date(cursor.getTime() - DAY_MS);
  }

  const sorted = [...days].sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of sorted) {
    if (previous) {
      const gap =
        (new Date(`${day}T00:00:00`).getTime() - new Date(`${previous}T00:00:00`).getTime()) /
        DAY_MS;
      run = gap === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
    previous = day;
  }

  const series: SeriesPoint[] = [];
  for (let offset = 83; offset >= 0; offset -= 1) {
    const date = new Date(today.getTime() - offset * DAY_MS);
    series.push({
      key: key(date),
      label: new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short" }).format(date),
      value: has(date) ? 1 : 0,
    });
  }

  return {
    id: "study-streak",
    number: 11,
    label: "Study streak",
    group: "Study",
    definition: METRIC_META[10].definition,
    window: "Current and longest",
    denominator: `${days.size} active ${days.size === 1 ? "day" : "days"} recorded`,
    display: `${current} ${current === 1 ? "day" : "days"}`,
    note: `longest ${longest}`,
    enoughData: days.size >= 5,
    empty: METRIC_META[10].empty,
    series,
  };
}

// ── M12 Plan adherence ───────────────────────────────────────────────────

export function planAdherence(data: InsightData): Metric {
  const scoped = scopeData(data);
  const today = startOfDay(new Date(data.now));
  const from = dateKey(new Date(today.getTime() - 6 * DAY_MS));
  const to = dateKey(today);
  const blocks = scoped.planBlocks.filter((block) => block.date >= from && block.date <= to);
  const done = blocks.filter((block) => block.state === "done").length;
  const value = percent(done, blocks.length);
  const byDay = new Map<string, { done: number; total: number }>();
  for (const block of blocks) {
    const entry = byDay.get(block.date) ?? { done: 0, total: 0 };
    entry.total += 1;
    if (block.state === "done") entry.done += 1;
    byDay.set(block.date, entry);
  }
  const series: SeriesPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today.getTime() - offset * DAY_MS);
    const key = dateKey(date);
    const entry = byDay.get(key);
    series.push({
      key,
      label: new Intl.DateTimeFormat("en-AU", { weekday: "short" }).format(date),
      value: entry && entry.total ? round((entry.done / entry.total) * 100) : null,
      detail: entry ? `${entry.done} of ${entry.total} blocks` : "no blocks",
    });
  }
  return {
    id: "plan-adherence",
    number: 12,
    label: "Plan adherence",
    group: "Plan",
    definition: METRIC_META[11].definition,
    window: "Last 7 days",
    denominator: `${done} of ${blocks.length} planned blocks done`,
    display: value === null ? "—" : `${value}%`,
    enoughData: blocks.length >= 5,
    empty: METRIC_META[11].empty,
    series,
  };
}

// ── M13 Exam readiness ───────────────────────────────────────────────────

export function examReadiness(data: InsightData): Metric {
  const scoped = scopeData(data);
  const today = dateKey(new Date(data.now));
  const exams = scoped.exams.filter((exam) => exam.date >= today);
  const rows: MetricPart[] = exams.map((exam) => {
    const course = scoped.courses.find((row) => row.id === exam.courseId);
    const topics = scoped.topics.filter((topic) => topic.courseId === exam.courseId);
    const coverage = revisionCoverage(topics);
    const syllabus = scoped.syllabusByCourse[exam.courseId];
    const completion = syllabus ? syllabusCompletion(syllabus.points, syllabus.progress) : null;
    const marks = scoped.answers
      .filter((answer) => answer.courseId === exam.courseId && isMarkedAnswer(answer))
      .map(answerPercent);
    const average = mean(marks);
    const days = Math.round(
      (new Date(`${exam.date}T00:00:00`).getTime() -
        new Date(`${today}T00:00:00`).getTime()) /
        DAY_MS,
    );
    return {
      label: course?.title ?? exam.title,
      value: `${days} ${days === 1 ? "day" : "days"} left`,
      detail: [
        `${coverage.percent}% covered`,
        completion ? `${completion.percent}% syllabus` : "no syllabus",
        average === null ? "no marks" : `${roundOne(average)}% mean`,
      ].join(" · "),
    };
  });

  return {
    id: "exam-readiness",
    number: 13,
    label: "Exam readiness",
    group: "Plan",
    definition: METRIC_META[12].definition,
    window: "Current",
    denominator: `${exams.length} upcoming ${exams.length === 1 ? "exam" : "exams"}`,
    display: exams.length ? String(exams.length) : "—",
    note: exams.length ? "upcoming" : undefined,
    enoughData: exams.length >= 1,
    empty: METRIC_META[12].empty,
    series: [],
    parts: rows,
  };
}

// ── The whole summary ────────────────────────────────────────────────────

export function buildMetrics(data: InsightData, period: InsightPeriod): Metric[] {
  return [
    timeStudied(data, period),
    cardsReviewed(data, period),
    retention(data),
    questionsAnswered(data, period),
    meanMark(data, period),
    markTrend(data),
    revisionCoverageMetric(data),
    syllabusCompletionMetric(data),
    errorMix(data, period),
    errorTrend(data),
    studyStreak(data),
    planAdherence(data),
    examReadiness(data),
  ];
}

export type InsightSummary = {
  minutes: number;
  minutesDisplay: string;
  reviews: number;
  retention: number | null;
  retentionDisplay: string;
  streak: number;
  marks: number | null;
  marksDisplay: string;
};

export function buildSummary(data: InsightData): InsightSummary {
  const scoped = scopeData(data);
  const start = startOfDay(new Date(data.now)).getTime() - 6 * DAY_MS;
  const minutes = scoped.studySessions
    .filter((session) => session.startedAt >= start)
    .reduce((sum, session) => sum + session.minutes, 0);
  const recentLogs = scoped.reviewLogs.filter(
    (log) => log.reviewedAt >= startOfDay(new Date(data.now)).getTime() - 29 * DAY_MS,
  );
  const good = recentLogs.filter((log) => log.rating >= 3).length;
  const retentionValue = percent(good, recentLogs.length);
  const streak = studyStreak(data);
  const marks = scoped.answers
    .filter((answer) => isMarkedAnswer(answer))
    .slice(-10)
    .map(answerPercent);
  const average = mean(marks);
  return {
    minutes,
    minutesDisplay: formatMinutes(minutes),
    reviews: scoped.reviewLogs.length,
    retention: retentionValue,
    retentionDisplay: retentionValue === null ? "—" : `${retentionValue}%`,
    streak: Number.parseInt(streak.display, 10) || 0,
    marks: average,
    marksDisplay: average === null ? "—" : `${roundOne(average)}%`,
  };
}
