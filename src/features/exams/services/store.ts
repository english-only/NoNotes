"use client";

/**
 * Exam-only persistence that the shared repositories do not expose yet:
 * the parsed paper structure (meta), the attempt drafts (meta), one bulk write
 * for the answers at submit, and the marking patch for an existing answer.
 *
 * Local mode uses one Dexie transaction per multi-row write. Hosted mode
 * dispatches through the active hosted repository (batch answer insert,
 * owner-scoped marking update, one-submission attempt update).
 */

import { systemClock, type Clock } from "@/utils/clock";
import { newId } from "@/utils/ids";
import { resolveRepositoryAccess } from "@/lib/database/backend-access";
import { notifyMananDataChanged } from "@/lib/database/events";
import { getMananDatabase } from "@/lib/database/manan/database";
import { countWords, getMeta, setMeta, deleteMeta } from "@/lib/database/manan/repositories";
import type {
  Answer,
  AnswerFeedback,
  CriterionMark,
  ErrorKind,
  MarkedBy,
} from "@/lib/database/manan/schema";

import type { PaperStructure } from "./paper";

export type { PaperStructure } from "./paper";

const STRUCTURE_PREFIX = "exam-structure:";
const DRAFT_PREFIX = "exam-draft:";

export async function savePaperStructure(
  paperId: string,
  structure: PaperStructure,
): Promise<void> {
  await setMeta(`${STRUCTURE_PREFIX}${paperId}`, structure);
}

export async function loadPaperStructure(
  paperId: string,
): Promise<PaperStructure | null> {
  const raw = await getMeta<PaperStructure>(`${STRUCTURE_PREFIX}${paperId}`);
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.sections)) return null;
  return raw;
}

export async function deletePaperStructure(paperId: string): Promise<void> {
  await deleteMeta(`${STRUCTURE_PREFIX}${paperId}`);
}

// ── Drafts ───────────────────────────────────────────────────────────────

export type ExamDraft = {
  answers: Record<string, { text: string; seconds: number }>;
  savedAt: number;
};

export async function saveExamDraft(attemptId: string, draft: ExamDraft): Promise<void> {
  await setMeta(`${DRAFT_PREFIX}${attemptId}`, draft);
}

export async function loadExamDraft(attemptId: string): Promise<ExamDraft | null> {
  const raw = await getMeta<ExamDraft>(`${DRAFT_PREFIX}${attemptId}`);
  if (!raw || typeof raw !== "object" || !raw.answers) return null;
  return raw;
}

export async function clearExamDraft(attemptId: string): Promise<void> {
  await deleteMeta(`${DRAFT_PREFIX}${attemptId}`);
}

// ── Answers ──────────────────────────────────────────────────────────────

export type AttemptAnswerInput = {
  questionId: string;
  courseId: string;
  text: string;
  seconds: number;
  markTotal: number;
  attemptId: string;
};

/** One transaction for every answer of a submitted paper (invariant 1). */
export async function createAttemptAnswers(
  rows: AttemptAnswerInput[],
  now: Clock = systemClock,
): Promise<Answer[]> {
  if (!rows.length) return [];
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    const repository = access.repository;
    const answers =
      typeof repository.createAttemptAnswers === "function"
        ? await repository.createAttemptAnswers(rows, now)
        : await (async () => {
            const out: Answer[] = [];
            for (const row of rows) {
              out.push(
                await repository.recordAnswer(
                  {
                    questionId: row.questionId,
                    courseId: row.courseId,
                    text: row.text,
                    seconds: row.seconds,
                    markTotal: row.markTotal,
                    attemptId: row.attemptId,
                    markedBy: "none",
                    markAwarded: null,
                  },
                  now,
                ),
              );
            }
            return out;
          })();
    notifyMananDataChanged();
    return answers;
  }
  const at = now();
  const database = getMananDatabase();
  const answers: Answer[] = rows.map((row) => ({
    id: newId(() => at),
    questionId: row.questionId,
    courseId: row.courseId,
    sessionId: null,
    attemptId: row.attemptId,
    text: row.text,
    wordCount: countWords(row.text),
    seconds: Math.max(0, Math.round(row.seconds)),
    markedBy: "none",
    markAwarded: null,
    markTotal: row.markTotal,
    criterionMarks: [],
    feedback: null,
    errorKinds: [],
    isEstimate: false,
    rawResponseId: null,
    createdAt: at,
    updatedAt: at,
  }));
  await database.transaction("rw", [database.answers], async () => {
    await database.answers.bulkAdd(answers);
  });
  return answers;
}

export type MarkingPatch = {
  markAwarded: number;
  criterionMarks: CriterionMark[];
  feedback: AnswerFeedback | null;
  errorKinds: ErrorKind[];
  markedBy: MarkedBy;
  isEstimate: boolean;
  rawResponseId: string | null;
};

/** Writes a mark onto the answer that was created at submit. */
export async function writeAnswerMarking(
  answerId: string,
  patch: MarkingPatch,
  now: Clock = systemClock,
): Promise<void> {
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    await access.repository.writeAnswerMarking(answerId, patch, now);
    notifyMananDataChanged();
    return;
  }
  const database = getMananDatabase();
  await database.transaction("rw", [database.answers], async () => {
    await database.answers.update(answerId, {
      markAwarded: patch.markAwarded,
      criterionMarks: patch.criterionMarks,
      feedback: patch.feedback,
      errorKinds: patch.errorKinds,
      markedBy: patch.markedBy,
      isEstimate: patch.isEstimate,
      rawResponseId: patch.rawResponseId,
      updatedAt: now(),
    });
  });
}

/** Marks an attempt as submitted at most once; a second call is a no-op. */
export async function finishAttemptOnce(
  attemptId: string,
  input: { markAwarded: number | null; markedBy: MarkedBy },
  now: Clock = systemClock,
): Promise<boolean> {
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    const repository = access.repository;
    const submitted =
      typeof repository.finishAttemptOnce === "function"
        ? await repository.finishAttemptOnce(attemptId, input, now)
        : (await repository.submitExamAttempt(attemptId, input, now)).submitted;
    if (submitted) notifyMananDataChanged();
    return submitted;
  }
  const database = getMananDatabase();
  return database.transaction("rw", [database.examAttempts], async () => {
    const attempt = await database.examAttempts.get(attemptId);
    if (!attempt || attempt.submittedAt !== null) return false;
    await database.examAttempts.update(attemptId, {
      submittedAt: now(),
      markAwarded: input.markAwarded,
      markedBy: input.markedBy,
      updatedAt: now(),
    });
    return true;
  });
}
