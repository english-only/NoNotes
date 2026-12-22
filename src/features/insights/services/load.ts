"use client";

/**
 * Reads the snapshot the Insights metrics need. Read-only: this module never
 * writes, and it never changes a due date or a plan block (SPEC [16.6]).
 */

import {
  listAnswers,
  listCards,
  listCourses,
  listNotes,
  listPlanBlocks,
  listReviewLogs,
  listStudySessions,
  listSyllabusForCourse,
  listTopics,
} from "@/lib/database/manan/repositories";
import { listExams } from "@/lib/domain/exams";
import { dateKey, addDays } from "@/utils/dates";

import { createEmptyInsightData, type InsightData } from "./metrics";

export async function loadInsightData(options: {
  courseId?: string | null;
  now?: number;
} = {}): Promise<InsightData> {
  const now = options.now ?? Date.now();
  const fromDate = dateKey(addDays(new Date(now), -400));

  const [courses, cards, answers, reviewLogs, studySessions, planBlocks, exams, notes] =
    await Promise.all([
      listCourses(),
      listCards(),
      listAnswers(),
      listReviewLogs(),
      listStudySessions(0),
      listPlanBlocks(fromDate, dateKey(new Date(now))),
      listExams(),
      listNotes(),
    ]);

  const syllabusByCourse: InsightData["syllabusByCourse"] = {};
  await Promise.all(
    courses.map(async (course) => {
      const [topics, syllabus] = await Promise.all([
        listTopics(course.id),
        listSyllabusForCourse(course.id),
      ]);
      syllabusByCourse[course.id] = {
        points: syllabus.points,
        progress: syllabus.progress,
      };
      return topics;
    }),
  );

  const topics = (
    await Promise.all(courses.map((course) => listTopics(course.id)))
  ).flat();

  return {
    ...createEmptyInsightData(now),
    courseFilter: options.courseId ?? null,
    courses,
    topics,
    notes,
    cards,
    answers,
    reviewLogs,
    studySessions,
    planBlocks,
    exams,
    syllabusByCourse,
  };
}
