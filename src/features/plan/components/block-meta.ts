/**
 * Display data for one plan block: a title, a one-line detail and the reason
 * the proposal put it there. Blocks store no title or reason, so both are
 * derived from the data already on the device.
 */

import type { PlanBlock, Topic } from "@/lib/database/manan/schema";
import { formatShortDate, parseDateKey } from "@/utils/dates";
import type { ForecastDay } from "@/features/plan/services/forecast";
import { ERROR_KIND_LABEL } from "@/features/plan/services/next-action";

import { blockReason, type ExamView, type PlanScreenData } from "./plan-data";
import { KIND_LABEL } from "./plan-ui";

export type BlockMeta = {
  block: PlanBlock;
  title: string;
  detail: string;
  reason: string;
  courseTitle: string | null;
  topicTitle: string | null;
};

export function buildBlockMetaMap(
  data: PlanScreenData,
  forecast: ReadonlyArray<ForecastDay>,
): Record<string, BlockMeta> {
  const courseById = new Map(data.courses.map((course) => [course.id, course]));
  const topicById = new Map<string, Topic>();
  for (const entry of data.courseTopics) {
    for (const topic of entry.topics) topicById.set(topic.id, topic);
  }
  const dayByDate = new Map(forecast.map((day) => [day.date, day]));
  const nextExamByCourse = new Map<string, ExamView>();
  for (const exam of [...data.exams]
    .filter((row) => row.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)) {
    if (!nextExamByCourse.has(exam.courseId)) nextExamByCourse.set(exam.courseId, exam);
  }

  const map: Record<string, BlockMeta> = {};
  for (const block of data.blocks) {
    const course = block.courseId ? courseById.get(block.courseId) ?? null : null;
    const topic = block.topicId ? topicById.get(block.topicId) ?? null : null;
    const exam = block.courseId ? nextExamByCourse.get(block.courseId) ?? null : null;
    const dueCards = dayByDate.get(block.date)?.dueCards ?? 0;

    const courseTitle = course?.title ?? null;
    const topicTitle = topic?.title ?? null;

    let title = KIND_LABEL[block.kind];
    let detail = `${block.minutes} min`;
    if (block.kind === "review") {
      title = "Review due cards";
      detail =
        dueCards > 0
          ? `${dueCards} ${dueCards === 1 ? "card" : "cards"} due`
          : "Carried from an earlier day";
    } else if (block.kind === "paper") {
      title = courseTitle ? `${courseTitle} paper` : "Timed paper";
      detail = exam
        ? `Exam ${formatShortDate(parseDateKey(exam.date))}`
        : "Under exam conditions";
    } else if (block.kind === "study") {
      title = topicTitle ?? "Study a topic";
      detail = courseTitle ?? "No course";
    } else {
      title = "Practice";
      detail = data.weakError
        ? `Focus: ${ERROR_KIND_LABEL[data.weakError.kind]}`
        : "Written answers";
    }

    map[block.id] = {
      block,
      title,
      detail,
      reason: blockReason(block, {
        dueCards,
        courseTitle,
        topicTitle,
        examDate: exam?.date ?? null,
        weakError: data.weakError?.kind ?? null,
      }),
      courseTitle,
      topicTitle,
    };
  }
  return map;
}
