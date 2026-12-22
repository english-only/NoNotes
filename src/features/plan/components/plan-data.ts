/**
 * One read for the Plan screen.
 *
 * Sequential, not parallel: Dexie's liveQuery tracks the tables behind each
 * awaited read, and a parallel batch can step outside the tracked zone. The
 * screen reloads explicitly after its own writes as a second guarantee.
 */

import {
  listAnswers,
  listCards,
  listCourses,
  listExamAttempts,
  listPapers,
  listPlanBlocks,
  listQuestions,
  listReviewLogs,
  listStudySessions,
  listTopics,
  getMeta,
  setMeta,
} from "@/lib/database/manan/repositories";
import { DEFAULT_SETTINGS, loadSettings, type AppSettings } from "@/lib/database/manan/settings";
import type {
  Answer,
  Card,
  Course,
  ErrorKind,
  ExamAttempt,
  Paper,
  PlanBlock,
} from "@/lib/database/manan/schema";
import { addDays, dateKey, daysUntil, formatShortDate, parseDateKey } from "@/utils/dates";
import { listExams, sortExams, type ExamRecord } from "@/lib/domain/exams";

import type { CourseWithTopics } from "@/features/plan/services/forecast";

export type ExamView = ExamRecord & {
  courseTitle: string;
  daysLeft: number;
  paperCount: number;
  markedAttempts: number;
};

export type PlanScreenData = {
  settings: AppSettings;
  now: number;
  today: string;
  courses: Course[];
  courseTopics: CourseWithTopics[];
  cards: Card[];
  blocks: PlanBlock[];
  exams: ExamView[];
  papers: Paper[];
  attempts: ExamAttempt[];
  lastStudyDate: string | null;
  weakError: { kind: ErrorKind; count: number } | null;
  questionCount: number;
  dueCount: number;
  spread: number;
};

export const EMPTY_PLAN_DATA: PlanScreenData = {
  settings: DEFAULT_SETTINGS,
  now: 0,
  today: "",
  courses: [],
  courseTopics: [],
  cards: [],
  blocks: [],
  exams: [],
  papers: [],
  attempts: [],
  lastStudyDate: null,
  weakError: null,
  questionCount: 0,
  dueCount: 0,
  spread: 1,
};

/** The closed list, in its canonical order (SPEC [11.8]). */
const KINDS: readonly ErrorKind[] = [
  "missing-cause",
  "no-evidence",
  "term-misuse",
  "structure",
  "unsupported-claim",
  "unfinished",
];

export function pickWeakError(
  answers: ReadonlyArray<Pick<Answer, "errorKinds">>,
): { kind: ErrorKind; count: number } | null {
  const counts = new Map<ErrorKind, number>();
  for (const answer of answers) {
    for (const kind of answer.errorKinds) {
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
  }
  let best: { kind: ErrorKind; count: number } | null = null;
  for (const kind of KINDS) {
    const count = counts.get(kind) ?? 0;
    if (count > 0 && (!best || count > best.count)) best = { kind, count };
  }
  return best;
}

const PLAN_SPREAD_KEY = "plan-spread";

export function normalizeSpread(raw: unknown): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) return 1;
  return Math.min(7, Math.max(1, Math.round(value)));
}

export async function loadPlanData(now = Date.now()): Promise<PlanScreenData> {
  const settings = await loadSettings();
  const todayDate = new Date(now);
  const today = dateKey(todayDate);
  const rangeStart = dateKey(addDays(todayDate, -21));
  const rangeEnd = dateKey(addDays(todayDate, 28));

  const courses = await listCourses();
  const examRows = await listExams();
  const blocks = await listPlanBlocks(rangeStart, rangeEnd);
  const cards = await listCards();
  const papers = await listPapers();
  const attempts = await listExamAttempts();
  const questions = await listQuestions();
  const answers = await listAnswers();

  const courseTopics: CourseWithTopics[] = [];
  for (const course of courses) {
    const topics = await listTopics(course.id);
    courseTopics.push({ course, topics });
  }

  const sessions = await listStudySessions(now - 365 * 86_400_000);
  const logs = await listReviewLogs({ since: now - 365 * 86_400_000 });
  let lastAt = 0;
  for (const session of sessions) lastAt = Math.max(lastAt, session.endedAt);
  for (const log of logs) lastAt = Math.max(lastAt, log.reviewedAt);

  const courseById = new Map(courses.map((course) => [course.id, course]));
  const papersByCourse = new Map<string, Paper[]>();
  for (const paper of papers) {
    const list = papersByCourse.get(paper.courseId) ?? [];
    list.push(paper);
    papersByCourse.set(paper.courseId, list);
  }
  const attemptsByPaper = new Map<string, ExamAttempt[]>();
  for (const attempt of attempts) {
    const list = attemptsByPaper.get(attempt.paperId) ?? [];
    list.push(attempt);
    attemptsByPaper.set(attempt.paperId, list);
  }

  const exams: ExamView[] = sortExams(examRows).map((exam) => {
    const coursePapers = papersByCourse.get(exam.courseId) ?? [];
    const markedAttempts = coursePapers.reduce(
      (total, paper) =>
        total +
        (attemptsByPaper.get(paper.id) ?? []).filter(
          (attempt) => attempt.submittedAt !== null,
        ).length,
      0,
    );
    return {
      ...exam,
      courseTitle: courseById.get(exam.courseId)?.title ?? "Course removed",
      daysLeft: daysUntil(exam.date, todayDate),
      paperCount: coursePapers.length,
      markedAttempts,
    };
  });

  const dueCount = cards.filter(
    (card) =>
      card.deletedAt === null &&
      card.suspendedAt === null &&
      card.dueAt <= now,
  ).length;

  const rawSpread = await getMeta<number>(PLAN_SPREAD_KEY);

  return {
    settings,
    now,
    today,
    courses,
    courseTopics,
    cards,
    blocks,
    exams,
    papers,
    attempts,
    lastStudyDate: lastAt > 0 ? dateKey(new Date(lastAt)) : null,
    weakError: pickWeakError(answers),
    questionCount: questions.length,
    dueCount,
    spread: normalizeSpread(rawSpread),
  };
}

export async function saveSpread(spread: number): Promise<void> {
  await setMeta(PLAN_SPREAD_KEY, normalizeSpread(spread));
}

/** Why a block is on the plan, in one sentence. */
export function blockReason(
  block: PlanBlock,
  context: {
    dueCards: number;
    courseTitle: string | null;
    topicTitle: string | null;
    examDate: string | null;
    weakError: ErrorKind | null;
  },
): string {
  if (block.kind === "review") {
    return context.dueCards > 0
      ? `${context.dueCards} ${context.dueCards === 1 ? "card was" : "cards were"} due on this day.`
      : "Review work carried over from an earlier day.";
  }
  if (block.kind === "paper") {
    return context.examDate
      ? `A timed paper before the ${context.courseTitle ?? "course"} exam on ${formatShortDate(parseDateKey(context.examDate))}.`
      : "A timed paper under exam conditions.";
  }
  if (block.kind === "study") {
    return context.courseTitle
      ? `The least-covered course on that day: ${context.courseTitle}.`
      : "A first pass over the next topic.";
  }
  return context.weakError
    ? `Practice that keeps your weakest error kind visible.`
    : "Practice keeps your written answers in shape.";
}

/** `YYYY-MM-DD` keys for the next `count` days, starting today. */
export function nextDays(today: string, count: number): string[] {
  const start = parseDateKey(today);
  return Array.from({ length: count }, (_, index) => dateKey(addDays(start, index)));
}
