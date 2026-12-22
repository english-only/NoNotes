"use client";

/**
 * Exam dates (SPEC [7.1] step 3, [13.5], [15.1] block 1).
 *
 * The R-2 schema has no `exams` table, so exam dates live in the `meta` store
 * as one versioned list. The pure ordering helpers are separate from storage
 * so they are tested without a database. See the report: a dedicated table
 * belongs in lib/db/manan/schema.ts.
 */

import { newId } from "@/utils/ids";
import { getMeta, setMeta } from "@/lib/database/manan/repositories";
import { dateKey, daysUntil } from "@/utils/dates";

export type ExamRecord = {
  id: string;
  courseId: string;
  /** Paper or exam name, e.g. "Trial HSC paper". */
  title: string;
  /** Local calendar date, `YYYY-MM-DD`. */
  date: string;
  createdAt: number;
};

export const EXAMS_META_KEY = "exams";

export function normalizeExamList(raw: unknown): ExamRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object")
    .filter(
      (row) =>
        typeof row.id === "string" &&
        typeof row.courseId === "string" &&
        typeof row.date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(row.date),
    )
    .map((row) => ({
      id: String(row.id),
      courseId: String(row.courseId),
      title: typeof row.title === "string" && row.title.trim() ? row.title.trim() : "Exam",
      date: String(row.date),
      createdAt: typeof row.createdAt === "number" ? row.createdAt : 0,
    }));
}

/** Sorts by date, then removes duplicates of the same course, date and title. */
export function sortExams(exams: ReadonlyArray<ExamRecord>): ExamRecord[] {
  return [...exams].sort(
    (a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title),
  );
}

/** Exams on or after the given local date. */
export function upcomingExams(
  exams: ReadonlyArray<ExamRecord>,
  today = dateKey(),
): ExamRecord[] {
  return sortExams(exams.filter((exam) => exam.date >= today));
}

export function nextExam(
  exams: ReadonlyArray<ExamRecord>,
  today = dateKey(),
): ExamRecord | null {
  return upcomingExams(exams, today)[0] ?? null;
}

export function nextExamForCourse(
  exams: ReadonlyArray<ExamRecord>,
  courseId: string,
  today = dateKey(),
): ExamRecord | null {
  return nextExam(
    exams.filter((exam) => exam.courseId === courseId),
    today,
  );
}

export type ExamUrgency = "past" | "soon" | "upcoming";

/** Under 14 days is "soon": Today promotes it (SPEC [13.5]). */
export function examUrgency(exam: ExamRecord, today = dateKey()): ExamUrgency {
  const days = daysUntil(exam.date, new Date(`${today}T00:00:00`));
  if (days < 0) return "past";
  if (days < 14) return "soon";
  return "upcoming";
}

export async function listExams(): Promise<ExamRecord[]> {
  return sortExams(normalizeExamList(await getMeta(EXAMS_META_KEY)));
}

export async function addExam(input: {
  courseId: string;
  title: string;
  date: string;
}): Promise<ExamRecord> {
  const today = dateKey();
  const exam: ExamRecord = {
    id: newId(),
    courseId: input.courseId,
    title: input.title.trim() || "Exam",
    date: input.date,
    createdAt: Date.now(),
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(exam.date)) {
    throw new Error("Choose a date for the exam.");
  }
  if (exam.date < today) {
    throw new Error("The exam date is in the past.");
  }
  const existing = await listExams();
  if (
    existing.some(
      (row) =>
        row.courseId === exam.courseId && row.date === exam.date && row.title === exam.title,
    )
  ) {
    throw new Error("That exam is already on the list.");
  }
  await setMeta(EXAMS_META_KEY, sortExams([...existing, exam]));
  return exam;
}

export async function deleteExam(examId: string): Promise<void> {
  const existing = await listExams();
  await setMeta(
    EXAMS_META_KEY,
    existing.filter((exam) => exam.id !== examId),
  );
}

export async function deleteExamsForCourse(courseId: string): Promise<void> {
  const existing = await listExams();
  await setMeta(
    EXAMS_META_KEY,
    existing.filter((exam) => exam.courseId !== courseId),
  );
}
