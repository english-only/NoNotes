"use client";

/**
 * Everything Today needs, loaded once through repositories. The page reads
 * only IndexedDB, so it works offline and needs no network for any part of it.
 */

import {
  getMeta,
  listAnswers,
  listExamAttempts,
  listCards,
  listCourses,
  listNotes,
  listPapers,
  listQuestions,
  listReviewLogs,
  listSources,
  listStudySessions,
  listSyllabusForCourse,
  listTopics,
  setMeta,
} from "@/lib/database/manan/repositories";
import { loadSettings, type AppSettings } from "@/lib/database/manan/settings";
import type {
  Answer,
  Card,
  Course,
  ExamAttempt,
  Note,
  Paper,
  Question,
  ReviewLog,
  Source,
  StudySession,
  Topic,
} from "@/lib/database/manan/schema";
import { dateKey, daysUntil, startOfDay } from "@/utils/dates";
import { revisionCoverage, syllabusCompletion } from "@/lib/domain/coverage";
import { examUrgency, listExams, type ExamRecord } from "@/lib/domain/exams";
import { ERROR_KIND_LABELS, chooseNextAction, describeProposal, proposeMinutes } from "./next-action";
import type { NextAction, TodayCourse } from "./next-action";

export type TodayData = {
  settings: AppSettings;
  courses: Course[];
  topicsByCourse: Map<string, Topic[]>;
  dueCards: Card[];
  dueCount: number;
  nextDueAt: number | null;
  notes: Note[];
  sources: Source[];
  questions: Question[];
  papers: Paper[];
  attempts: ExamAttempt[];
  exams: ExamRecord[];
  todaySessions: StudySession[];
  todayReviews: ReviewLog[];
  todayAnswers: Answer[];
  coverage: Map<string, { percent: number; covered: number; total: number }>;
  completion: Map<string, { percent: number; covered: number; total: number }>;
  nextAction: NextAction;
  weakError: { kind: keyof typeof ERROR_KIND_LABELS; count: number } | null;
  proposalMinutes: number;
  proposalSentence: string;
  studiedMinutes: number;
  topicsTouched: number;
  current: {
    course: Course;
    topic: Topic | null;
    note: Note | null;
    sources: Source[];
    questions: Question[];
    modules: MaterialModule[];
  } | null;
};

export const emptyTodayData: TodayData = {
  settings: {
    dailyGoal: 90,
    studyWindow: { start: "16:00", end: "21:00" },
    textSize: "16",
    density: "comfortable",
    cohortYear: 2026,
    learnerName: "",
    onboardingDone: false,
  },
  courses: [],
  topicsByCourse: new Map(),
  dueCards: [],
  dueCount: 0,
  nextDueAt: null,
  notes: [],
  sources: [],
  questions: [],
  papers: [],
  attempts: [],
  exams: [],
  todaySessions: [],
  todayReviews: [],
  todayAnswers: [],
  coverage: new Map(),
  completion: new Map(),
  nextAction: {
    kind: "setup",
    title: "Pick your courses.",
    reason: "Manan needs your subjects before it can propose a day.",
    href: "/welcome",
    cta: "Choose courses",
  },
  weakError: null,
  proposalMinutes: 90,
  proposalSentence: "90 minutes: nothing is due, so this is time for new reading and practice.",
  studiedMinutes: 0,
  topicsTouched: 0,
  current: null,
};

export async function loadTodayData(): Promise<TodayData> {
  const todayStart = startOfDay().getTime();
  const now = Date.now();

  const [settings, courses, notes, sources, questions, papers, attempts, exams, sessions, reviews, answers, allCards, proposalOverride] =
    await Promise.all([
      loadSettings(),
      listCourses(),
      listNotes(),
      listSources(),
      listQuestions(),
      listPapers(),
      listExamAttempts(),
      listExams(),
      listStudySessions(todayStart),
      listReviewLogs({ since: todayStart }),
      listAnswers(),
      listCards(),
      getMeta<number>(`today-proposal:${dateKey()}`),
    ]);

  // One scan of the cards table answers the due list, the count and the next
  // due time, instead of three separate full scans on every Today load.
  const activeCards = allCards.filter((card) => card.deletedAt === null && card.suspendedAt === null);
  const due = activeCards
    .filter((card) => card.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id));
  const dueCards = due.slice(0, 200);
  const dueCount = due.length;

  const topicsByCourse = new Map<string, Topic[]>();
  const coverage = new Map<string, { percent: number; covered: number; total: number }>();
  const completion = new Map<string, { percent: number; covered: number; total: number }>();
  const syllabusByCourse = new Map<string, Awaited<ReturnType<typeof listSyllabusForCourse>>>();

  for (const course of courses) {
    const [topics, syllabus] = await Promise.all([
      listTopics(course.id),
      listSyllabusForCourse(course.id),
    ]);
    topicsByCourse.set(course.id, topics);
    syllabusByCourse.set(course.id, syllabus);
    coverage.set(course.id, revisionCoverage(topics));
    completion.set(course.id, syllabusCompletion(syllabus.points, syllabus.progress));
  }

  const todayAnswers = answers.filter((answer) => answer.createdAt >= todayStart);
  const studiedMinutes = sessions.reduce((sum, session) => sum + session.minutes, 0);

  const weakCounts = new Map<string, number>();
  for (const answer of answers) {
    for (const kind of answer.errorKinds) {
      weakCounts.set(kind, (weakCounts.get(kind) ?? 0) + 1);
    }
  }
  const weakEntry = [...weakCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const weakError = weakEntry
    ? { kind: weakEntry[0] as keyof typeof ERROR_KIND_LABELS, count: weakEntry[1] }
    : null;

  const submittedPaperIds = attempts
    .filter((attempt) => attempt.submittedAt !== null)
    .map((attempt) => attempt.paperId);

  const todayCourses: TodayCourse[] = courses.map((course) => ({
    id: course.id,
    title: course.title,
    color: course.color,
    coveragePercent: coverage.get(course.id)?.percent ?? 0,
    coverageTotal: coverage.get(course.id)?.total ?? 0,
    topics: (topicsByCourse.get(course.id) ?? []).map((topic) => ({
      id: topic.id,
      title: topic.title,
      state: topic.state,
    })),
  }));

  const nextAction = chooseNextAction({
    dueCount,
    courses: todayCourses,
    exams: exams
      .filter((exam) => examUrgency(exam) !== "past")
      .map((exam) => ({
        id: exam.id,
        courseId: exam.courseId,
        title: exam.title,
        daysLeft: daysUntil(exam.date),
      })),
    papers: papers.map((paper) => ({
      id: paper.id,
      courseId: paper.courseId,
      title: paper.title,
    })),
    submittedPaperIds,
    weakError,
    noteCount: notes.length,
  });

  const proposalMinutes =
    typeof proposalOverride === "number" && Number.isFinite(proposalOverride)
      ? proposalOverride
      : proposeMinutes({
          goal: settings.dailyGoal,
          studiedMinutes,
          dueCount,
        });

  const nextDueAt =
    activeCards
      .filter((card) => card.dueAt > now)
      .sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id))[0]?.dueAt ?? null;

  // The material pane: the most recent note's topic, else the first topic of
  // the most recently written-in course, else the first course.
  const latestNote = notes[0] ?? null;
  const currentCourse =
    (latestNote && courses.find((course) => course.id === latestNote.courseId)) ??
    courses[0] ??
    null;
  let currentTopic: Topic | null = null;
  if (latestNote?.topicId) {
    currentTopic =
      (topicsByCourse.get(latestNote.courseId) ?? []).find(
        (topic) => topic.id === latestNote.topicId,
      ) ?? null;
  }
  if (!currentTopic && currentCourse) {
    currentTopic = (topicsByCourse.get(currentCourse.id) ?? [])[0] ?? null;
  }

  let currentNote: Note | null = null;
  if (currentTopic) {
    currentNote =
      notes.find(
        (note) => note.topicId === currentTopic?.id && note.courseId === currentCourse?.id,
      ) ?? null;
  }
  if (!currentNote) currentNote = latestNote;

  const current = currentCourse
    ? {
        course: currentCourse,
        topic: currentTopic,
        note: currentNote,
        sources: sources.filter(
          (source) =>
            source.courseId === currentCourse?.id &&
            (!currentTopic || source.topicId === null || source.topicId === currentTopic.id),
        ),
        questions: questions.filter(
          (question) =>
            question.courseId === currentCourse?.id &&
            (!currentTopic || question.topicId === null || question.topicId === currentTopic.id),
        ),
        modules: buildModules(syllabusByCourse.get(currentCourse.id)),
      }
    : null;

  const touched = new Set<string>();
  for (const note of notes) {
    if (note.updatedAt >= todayStart && note.topicId) touched.add(note.topicId);
  }
  const cardTopic = new Map(allCards.map((card) => [card.id, card.topicId]));
  for (const review of reviews) {
    const topicId = cardTopic.get(review.cardId);
    if (topicId) touched.add(topicId);
  }

  return {
    settings,
    courses,
    topicsByCourse,
    dueCards,
    dueCount,
    nextDueAt,
    notes,
    sources,
    questions,
    papers,
    attempts,
    exams,
    todaySessions: sessions,
    todayReviews: reviews,
    todayAnswers,
    coverage,
    completion,
    nextAction,
    weakError,
    proposalMinutes,
    proposalSentence: describeProposal({
      minutes: proposalMinutes,
      goal: settings.dailyGoal,
      studiedMinutes,
      dueCount,
    }),
    studiedMinutes,
    topicsTouched: touched.size,
    current,
  };
}

export type MaterialModule = {
  id: string;
  title: string;
  points: Array<{ id: string; code: string; text: string; covered: boolean }>;
};

function buildModules(
  syllabus: Awaited<ReturnType<typeof listSyllabusForCourse>> | undefined,
): MaterialModule[] {
  if (!syllabus) return [];
  const covered = new Set(
    syllabus.progress.filter((row) => row.coveredAt !== null).map((row) => row.contentPointId),
  );
  return syllabus.modules.map((module) => ({
    id: module.id,
    title: module.title,
    points: syllabus.points
      .filter((point) => point.moduleId === module.id)
      .map((point) => ({
        id: point.id,
        code: point.code,
        text: point.text,
        covered: covered.has(point.id),
      })),
  }));
}

export async function saveProposalMinutes(minutes: number): Promise<void> {
  await setMeta(`today-proposal:${dateKey()}`, minutes);
}
