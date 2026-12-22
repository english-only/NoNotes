import type { ImportPreviewData } from "./data-import-preview";
import type { MananExport } from "@/lib/database/manan/repositories";

const TABLE_LABELS: Record<string, string> = {
  courses: "Courses",
  topics: "Topics",
  notes: "Notes",
  noteRevisions: "Note revisions",
  sources: "Sources",
  chunks: "Passages",
  papers: "Papers",
  questions: "Questions",
  answers: "Answers",
  cards: "Cards",
  reviewLogs: "Reviews",
  studySessions: "Study sessions",
  planBlocks: "Plan blocks",
  tutorThreads: "Tutor threads",
  tutorMessages: "Tutor messages",
  practiceSessions: "Practice sessions",
  examAttempts: "Exam attempts",
  progress: "Syllabus progress",
  syllabusVersions: "Syllabus documents",
  meta: "Settings and exams",
  profiles: "Profile",
  user_settings: "Settings",
  user_course_context: "Course context",
  note_revisions: "Note revisions",
  media_assets: "Media assets",
  error_overrides: "Error overrides",
  practice_sessions: "Practice sessions",
  exam_attempts: "Exam attempts",
  exam_dates: "Exam dates",
  review_logs: "Reviews",
  study_sessions: "Study sessions",
  tutor_threads: "Tutor threads",
  tutor_messages: "Tutor messages",
  plan_blocks: "Plan blocks",
};

function summarizeTables(
  tables: Record<string, unknown>,
): Array<[string, number]> {
  return Object.entries(tables)
    .map(
      ([name, rows]) =>
        [TABLE_LABELS[name] ?? name, Array.isArray(rows) ? rows.length : 0] as [
          string,
          number,
        ],
    )
    .filter(([, count]) => count > 0);
}

export function parseExport(text: string, fileName: string): ImportPreviewData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  const candidate = parsed as Record<string, unknown> | null;
  if (!candidate || typeof candidate !== "object") {
    throw new Error("That file is not a Manan export.");
  }
  if (candidate.format === "manan-export") {
    if (
      typeof candidate.schemaVersion !== "number" ||
      !candidate.tables ||
      typeof candidate.tables !== "object"
    ) {
      throw new Error("That export is missing its table data.");
    }
    const local = candidate as unknown as MananExport;
    return {
      format: "manan-export",
      fileName,
      data: local,
      summary: summarizeTables(local.tables as Record<string, unknown>),
    };
  }
  if (candidate.format === "manan-export/v2") {
    if (
      !candidate.data ||
      typeof candidate.data !== "object" ||
      Array.isArray(candidate.data)
    ) {
      throw new Error("That export is missing its table data.");
    }
    const tables = candidate.data as Record<string, unknown>;
    const media = Array.isArray(candidate.media) ? candidate.media : [];
    const summary = summarizeTables(tables);
    if (media.length > 0) summary.push(["Media files", media.length]);
    return {
      format: "manan-export/v2",
      fileName,
      raw: candidate,
      summary,
      mediaCount: media.length,
    };
  }
  throw new Error("That file is not a Manan export.");
}
