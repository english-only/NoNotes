/**
 * Course-page data assembly.
 *
 * One query per screen, built from repositories so a live query refreshes the
 * whole screen when any table changes. Catalogue lookups provide the syllabus
 * year and the key learning area; stored rows provide every number.
 */

import {
  listCards,
  listCourses,
  listDueCards,
  listNotesForCourse,
  listQuestions,
  listSources,
  listSyllabusForCourse,
  listTopics,
  getCourse as getStoredCourse,
} from "@/lib/database/manan/repositories";
import { loadSettings } from "@/lib/database/manan/settings";
import { dateKey, daysUntil, parseDateKey } from "@/utils/dates";
import type {
  Card,
  Course,
  Note,
  Question,
  Source,
  Topic,
} from "@/lib/database/manan/schema";
import {
  getCourse as getCatalogueCourse,
  currentSyllabusForCourse,
  listSelectableCourses,
  syllabusVersionById,
  topicSeedsForCourse,
} from "@/features/courses/services/curriculum/catalogue";
import type { AddCourseInput } from "@/lib/database/manan/repositories";
import type { CatalogueCourse, CatalogueSyllabusVersion } from "@/features/courses/services/curriculum/types";
import { revisionCoverage, syllabusCompletion, type PercentSummary } from "@/lib/domain/coverage";
import { deriveTopicState, type DerivedTopicState } from "@/lib/domain/topic-state";
import { nextExamForCourse, type ExamRecord, listExams } from "@/lib/domain/exams";

export type Availability =
  | { available: true; version: CatalogueSyllabusVersion }
  | { available: false; reason: string; version: CatalogueSyllabusVersion | null };

/**
 * Whether a catalogue course can be added for a cohort. A future document is
 * offered only from its first HSC year; a course with no NESA number cannot be
 * selected at all (SPEC [19.1d]).
 */
export function availabilityFor(
  course: CatalogueCourse,
  cohortYear: number,
): Availability {
  if (!course.selectable) {
    return {
      available: false,
      reason: "No NESA course number yet, so this course cannot be added in 1.0.",
      version: null,
    };
  }
  const version = currentSyllabusForCourse(course.slug, cohortYear) ?? null;
  // `currentSyllabusForCourse` deliberately returns a future document so the
  // picker can name its start year. A document is only addable once its first
  // HSC year has arrived.
  if (version && version.firstHscYear <= cohortYear) {
    return { available: true, version };
  }
  if (version) {
    return {
      available: false,
      reason: `Available from HSC ${version.firstHscYear}. The ${version.year} document applies.`,
      version,
    };
  }

  const later = course.syllabusVersionIds
    .map((id) => syllabusVersionById(id))
    .filter((row): row is CatalogueSyllabusVersion => Boolean(row))
    .filter((row) => row.firstHscYear > cohortYear)
    .sort((a, b) => a.firstHscYear - b.firstHscYear)[0];
  if (later) {
    return {
      available: false,
      reason: `Available from HSC ${later.firstHscYear}.`,
      version: later,
    };
  }
  return {
    available: false,
    reason: "No recorded syllabus serves this cohort yet.",
    version: null,
  };
}

export function syllabusYearFor(code: string, cohortYear: number): number | null {
  const course = getCatalogueCourse(code);
  if (!course) return null;
  const availability = availabilityFor(course, cohortYear);
  return availability.version?.year ?? null;
}

export function klaFor(code: string): string | null {
  return getCatalogueCourse(code)?.kla ?? null;
}

export function cohortOptions(): number[] {
  return [2026, 2027, 2028, 2029];
}

export type CourseSummary = {
  course: Course;
  kla: string | null;
  syllabusYear: number | null;
  revision: PercentSummary;
  completion: PercentSummary;
  topicCount: number;
  noteCount: number;
  questionCount: number;
  dueCount: number;
  nextExam: ExamRecord | null;
};

export async function loadCourseSummaries(now = Date.now()): Promise<CourseSummary[]> {
  // Reads run one after another, not through Promise.all: Dexie's liveQuery
  // tracks the tables behind each awaited read, and a parallel batch can drop
  // out of the tracked zone. Sequential reads keep every screen live.
  const settings = await loadSettings();
  const courses = await listCourses();
  const exams = await listExams();
  const today = dateKey(new Date(now));
  const summaries: CourseSummary[] = [];

  for (const course of courses) {
    const topics = await listTopics(course.id, { includeArchived: true });
    const notes = await listNotesForCourse(course.id);
    const questions = await listQuestions({ courseId: course.id });
    const syllabus = await listSyllabusForCourse(course.id);
    const dueCards = await listDueCards({ courseId: course.id, now });
    summaries.push({
      course,
      kla: klaFor(course.code),
      syllabusYear: syllabusYearFor(course.code, settings.cohortYear),
      revision: revisionCoverage(topics),
      completion: syllabusCompletion(syllabus.points, syllabus.progress),
      topicCount: topics.filter((topic) => topic.archivedAt === null).length,
      noteCount: notes.length,
      questionCount: questions.length,
      dueCount: dueCards.length,
      nextExam: nextExamForCourse(exams, course.id, today),
    });
  }
  return summaries;
}

export type TopicDetail = {
  topic: Topic;
  noteCount: number;
  sourceCount: number;
  questionCount: number;
  cardCount: number;
  dueCount: number;
  derived: DerivedTopicState;
};

export type CourseDetail = {
  course: Course;
  kla: string | null;
  syllabusYear: number | null;
  topics: TopicDetail[];
  notes: Note[];
  sources: Source[];
  questions: Question[];
  cards: Card[];
  revision: PercentSummary;
  completion: PercentSummary;
  syllabus: Awaited<ReturnType<typeof listSyllabusForCourse>>;
  exams: ExamRecord[];
};

export async function loadCourseDetail(
  courseId: string,
  now = Date.now(),
): Promise<CourseDetail | null> {
  const { cohortYear } = await loadSettings();
  const course = await getStoredCourse(courseId);
  if (!course) return null;

  // Sequential, for the liveQuery tracking reason in loadCourseSummaries.
  const topics = await listTopics(courseId, { includeArchived: true });
  const notes = await listNotesForCourse(courseId);
  const sources = await listSources(courseId);
  const questions = await listQuestions({ courseId });
  const cards = await listCards(courseId);
  const syllabus = await listSyllabusForCourse(courseId);
  const allExams = await listExams();

  const topicDetails: TopicDetail[] = topics.map((topic) => {
    const noteCount = notes.filter((note) => note.topicId === topic.id).length;
    const sourceCount = sources.filter((source) => source.topicId === topic.id).length;
    const questionCount = questions.filter((question) => question.topicId === topic.id).length;
    const topicCards = cards.filter((card) => card.topicId === topic.id);
    const dueCount = topicCards.filter(
      (card) => card.dueAt <= now && card.suspendedAt === null && card.deletedAt === null,
    ).length;
    return {
      topic,
      noteCount,
      sourceCount,
      questionCount,
      cardCount: topicCards.length,
      dueCount,
      derived: deriveTopicState(topic.state, {
        noteCount,
        sourceCount,
        questionCount,
        cardCount: topicCards.length,
      }),
    };
  });

  return {
    course,
    kla: klaFor(course.code),
    syllabusYear: syllabusYearFor(course.code, cohortYear),
    topics: topicDetails,
    notes,
    sources,
    questions,
    cards,
    revision: revisionCoverage(topics),
    completion: syllabusCompletion(syllabus.points, syllabus.progress),
    syllabus,
    exams: allExams.filter((exam) => exam.courseId === courseId),
  };
}

/** Courses a learner can still add, keyed for the picker. */
export function addableCourses(existingCodes: Set<string>): CatalogueCourse[] {
  return listSelectableCourses().filter((course) => !existingCodes.has(course.slug));
}

export function examLabel(exam: ExamRecord): string {
  const days = daysUntil(exam.date);
  if (days === 0) return "Exam today";
  if (days === 1) return "Exam tomorrow";
  if (days > 0) return `${days} days to exam`;
  return `Exam ${Math.abs(days)} days ago`;
}

export function examDate(exam: ExamRecord): Date {
  return parseDateKey(exam.date);
}

/**
 * Maps a catalogue course to the one write that seeds it: course row,
 * syllabus link, modules, content points, progress rows and topics.
 */
export function courseToAddInput(
  course: CatalogueCourse,
  cohortYear: number,
): AddCourseInput | null {
  const availability = availabilityFor(course, cohortYear);
  if (!availability.available) return null;
  const topics = topicSeedsForCourse(course.slug);
  return {
    code: course.slug,
    title: course.title,
    nesaCode: course.nesaCode,
    preliminaryCode: course.preliminaryCode,
    color: course.color,
    syllabusVersionId: availability.version.id,
    topics: topics.map((topic) => ({
      title: topic.title,
      summary: topic.summary,
      moduleTitle: topic.module || null,
      contentPoints: topic.points.map((point) => ({
        code: point.code,
        text: point.text,
      })),
    })),
  };
}
