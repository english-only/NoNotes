/**
 * Public repository contract.
 *
 * Local/demo mode delegates to the Dexie implementation in
 * `local-repositories.ts`. Hosted mode delegates to the Supabase-backed
 * implementation in `lib/db/hosted/repositories.ts` through the lightweight
 * `lib/db/active-backend.ts` resolver (which dynamically imports hosted code
 * only when Supabase is configured, so local/demo initial JS stays small).
 *
 * When Supabase is configured but nobody is signed in, domain reads/writes
 * throw `HostedAuthRequiredError` instead of silently falling back to Dexie.
 *
 * Local-only exports (documented gaps until hosted equivalents exist):
 * - blobs: `blobFromRow` (addBlob/getBlob dispatch to hosted storage)
 * - export/import/lifecycle: `exportDatabase`, `importDatabase`, `deleteAllData`
 * - storage/diagnostics: `requestPersistentStorage`, `getStorageEstimate`,
 *   `countRows`, `getMetaRows`
 * - pure helpers/constants: `countWords`, `blocksToPlainText`,
 *   `plainTextToBlocks`, `chunkText`, `defaultCriteria`,
 *   `MANAN_EXPORT_VERSION`, `MANAN_APP_VERSION`
 */

import { systemClock, type Clock } from "@/utils/clock";
import {
  HostedAuthRequiredError,
  notifyMananDataChanged,
  peekActiveBackend,
  resolveActiveBackend,
} from "@/lib/database/active-backend";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import type {
  Answer,
  AnswerFeedback,
  BlobRow,
  Card,
  Chunk,
  ContentPoint,
  Course,
  CriterionMark,
  ErrorKind,
  ExamAttempt,
  MarkedBy,
  Note,
  NoteBlock,
  Paper,
  PlanBlock,
  PlanBlockKind,
  PracticeFilter,
  PracticeSession,
  Progress,
  Question,
  QuestionOrigin,
  QuestionType,
  ReviewLog,
  ReviewRating,
  Source,
  StudySession,
  StudySessionEndReason,
  StudySessionKind,
  SyllabusModule,
  SyllabusVersion,
  Topic,
  TopicState,
  TutorCitation,
  TutorMessage,
  TutorMode,
  TutorThread,
} from "@/lib/database/manan/schema";
import type {
  AddCourseInput,
  AddSourceInput,
  ReviewResult,
} from "./local-repositories";
import * as local from "./local-repositories";

export * from "./local-repositories";
export { HostedAuthRequiredError } from "@/lib/database/active-backend";

async function runHosted<T>(
  repository: HostedRepositories,
  hosted: (repository: HostedRepositories) => Promise<T>,
  write: boolean,
): Promise<T> {
  const result = await hosted(repository);
  if (write) notifyMananDataChanged();
  return result;
}

function dispatch<T>(
  hosted: (repository: HostedRepositories) => Promise<T>,
  fallback: () => Promise<T>,
  write = false,
): Promise<T> {
  // Call the local Dexie fallback synchronously so Dexie liveQuery sees the
  // table access inside its tracking zone (an await before it breaks tracking).
  const immediate = peekActiveBackend();
  if (immediate) {
    if (immediate.kind === "local") return fallback();
    if (immediate.kind === "unauthenticated") {
      return Promise.reject(new HostedAuthRequiredError());
    }
    return runHosted(immediate.repository, hosted, write);
  }
  return resolveActiveBackend().then((active) => {
    if (active.kind === "local") return fallback();
    if (active.kind === "unauthenticated") {
      throw new HostedAuthRequiredError();
    }
    return runHosted(active.repository, hosted, write);
  });
}

// ── Meta ─────────────────────────────────────────────────────────────────

export async function getMeta<T = unknown>(key: string): Promise<T | null> {
  return dispatch(
    (repository) => repository.getMeta<T>(key),
    () => local.getMeta<T>(key),
  );
}

export async function setMeta(
  key: string,
  value: unknown,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.setMeta(key, value, now),
    () => local.setMeta(key, value, now),
    true,
  );
}

export async function deleteMeta(key: string): Promise<void> {
  return dispatch(
    (repository) => repository.deleteMeta(key),
    () => local.deleteMeta(key),
    true,
  );
}

// ── Courses, syllabus and topics ─────────────────────────────────────────

export async function listCourses(): Promise<Course[]> {
  return dispatch(
    (repository) => repository.listCourses(),
    () => local.listCourses(),
  );
}

export async function getCourse(courseId: string): Promise<Course | null> {
  return dispatch(
    (repository) => repository.getCourse(courseId),
    () => local.getCourse(courseId),
  );
}

export async function findCourseByCode(code: string): Promise<Course | null> {
  return dispatch(
    async (repository) => {
      if (typeof repository.listCourses === "function") {
        const courses = await repository.listCourses();
        return courses.find((course) => course.code === code) ?? null;
      }
      return repository.findCourseByCode(code);
    },
    () => local.findCourseByCode(code),
  );
}

export async function addCourse(
  input: AddCourseInput,
  now: Clock = systemClock,
): Promise<Course> {
  return dispatch(
    (repository) => repository.addCourse(input, undefined, now),
    () => local.addCourse(input, now),
    true,
  );
}

export async function updateCourse(
  courseId: string,
  patch: Partial<Pick<Course, "title" | "color" | "order">>,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.updateCourse(courseId, patch, now),
    () => local.updateCourse(courseId, patch, now),
    true,
  );
}

export async function deleteCourse(
  courseId: string,
  options: { keepLibrary: boolean },
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.deleteCourse(courseId, options, now),
    () => local.deleteCourse(courseId, options, now),
    true,
  );
}

export async function listSyllabusVersions(): Promise<SyllabusVersion[]> {
  return dispatch(
    (repository) => repository.listSyllabusVersions(),
    () => local.listSyllabusVersions(),
  );
}

export async function listSyllabusForCourse(courseId: string): Promise<{
  modules: SyllabusModule[];
  points: ContentPoint[];
  progress: Progress[];
}> {
  return dispatch(
    (repository) => repository.listSyllabusForCourse(courseId),
    () => local.listSyllabusForCourse(courseId),
  );
}

export async function listTopics(
  courseId: string,
  options: { includeArchived?: boolean } = {},
): Promise<Topic[]> {
  return dispatch(
    (repository) => repository.listTopics(courseId, options),
    () => local.listTopics(courseId, options),
  );
}

export async function getTopic(topicId: string): Promise<Topic | null> {
  return dispatch(
    (repository) => repository.getTopic(topicId),
    () => local.getTopic(topicId),
  );
}

export async function createTopic(
  input: {
    courseId: string;
    title: string;
    summary?: string;
    moduleId?: string | null;
  },
  now: Clock = systemClock,
): Promise<Topic> {
  return dispatch(
    (repository) => repository.createTopic(input, now),
    () => local.createTopic(input, now),
    true,
  );
}

export async function updateTopic(
  topicId: string,
  patch: Partial<
    Pick<Topic, "title" | "summary" | "order" | "state" | "archivedAt">
  >,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.updateTopic(topicId, patch, now),
    () => local.updateTopic(topicId, patch, now),
    true,
  );
}

export async function setTopicState(
  topicId: string,
  state: TopicState,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.setTopicState(topicId, state, now),
    () => local.setTopicState(topicId, state, now),
    true,
  );
}

export async function archiveTopic(
  topicId: string,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.archiveTopic(topicId, now),
    () => local.archiveTopic(topicId, now),
    true,
  );
}

export async function restoreTopic(
  topicId: string,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.restoreTopic(topicId, now),
    () => local.restoreTopic(topicId, now),
    true,
  );
}

export async function markContentPointCovered(
  courseId: string,
  contentPointId: string,
  covered: boolean,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) =>
      repository.markContentPointCovered(courseId, contentPointId, covered, now),
    () => local.markContentPointCovered(courseId, contentPointId, covered, now),
    true,
  );
}

// ── Notes ────────────────────────────────────────────────────────────────

export async function listNotes(): Promise<Note[]> {
  return dispatch(
    (repository) => repository.listNotes(),
    () => local.listNotes(),
  );
}

export async function listNotesForCourse(courseId: string): Promise<Note[]> {
  return dispatch(
    (repository) => repository.listNotesForCourse(courseId),
    () => local.listNotesForCourse(courseId),
  );
}

export async function getNote(noteId: string): Promise<Note | null> {
  return dispatch(
    (repository) => repository.getNote(noteId),
    () => local.getNote(noteId),
  );
}

export async function createNote(
  input: { courseId: string; topicId?: string | null; title?: string; text?: string },
  now: Clock = systemClock,
): Promise<Note> {
  return dispatch(
    (repository) => repository.createNote(input, now),
    () => local.createNote(input, now),
    true,
  );
}

export async function saveNote(
  note: Pick<Note, "id"> & {
    title?: string;
    blocks?: NoteBlock[];
  },
  now: Clock = systemClock,
): Promise<Note | null> {
  return dispatch(
    (repository) => repository.saveNote(note, now),
    () => local.saveNote(note, now),
    true,
  );
}

export async function deleteNote(noteId: string): Promise<void> {
  return dispatch(
    (repository) => repository.deleteNote(noteId),
    () => local.deleteNote(noteId),
    true,
  );
}

// ── Sources and chunks ───────────────────────────────────────────────────

export async function listSources(courseId?: string): Promise<Source[]> {
  return dispatch(
    (repository) => repository.listSources(courseId),
    () => local.listSources(courseId),
  );
}

export async function getSource(sourceId: string): Promise<Source | null> {
  return dispatch(
    (repository) => repository.getSource(sourceId),
    () => local.getSource(sourceId),
  );
}

export async function addSource(
  input: AddSourceInput,
  now: Clock = systemClock,
): Promise<{ source: Source; chunks: Chunk[]; duplicate: boolean }> {
  return dispatch(
    (repository) => repository.addSource(input, now),
    () => local.addSource(input, now),
    true,
  );
}

export async function listChunks(sourceId: string): Promise<Chunk[]> {
  return dispatch(
    (repository) => repository.listChunks(sourceId),
    () => local.listChunks(sourceId),
  );
}

export async function deleteSource(sourceId: string): Promise<void> {
  return dispatch(
    (repository) => repository.deleteSource(sourceId),
    () => local.deleteSource(sourceId),
    true,
  );
}

// ── Papers, questions, answers ───────────────────────────────────────────

export async function addPaper(
  input: {
    courseId: string;
    title: string;
    year?: number | null;
    sourceId?: string | null;
    pageCount?: number;
  },
  now: Clock = systemClock,
): Promise<Paper> {
  return dispatch(
    (repository) => repository.addPaper(input, now),
    () => local.addPaper(input, now),
    true,
  );
}

export async function listPapers(courseId?: string): Promise<Paper[]> {
  return dispatch(
    (repository) => repository.listPapers(courseId),
    () => local.listPapers(courseId),
  );
}

export async function getPaper(paperId: string): Promise<Paper | null> {
  return dispatch(
    (repository) => repository.getPaper(paperId),
    () => local.getPaper(paperId),
  );
}

export async function addQuestions(
  inputs: Array<{
    courseId: string;
    topicId?: string | null;
    paperId?: string | null;
    prompt: string;
    type: QuestionType;
    marks: number;
    criteria?: Question["criteria"];
    modelAnswer?: string | null;
    origin: QuestionOrigin;
  }>,
  now: Clock = systemClock,
): Promise<Question[]> {
  return dispatch(
    (repository) => repository.addQuestions(inputs, now),
    () => local.addQuestions(inputs, now),
    true,
  );
}

export async function listQuestions(
  filter: { courseId?: string | null; topicId?: string | null; paperId?: string | null } = {},
): Promise<Question[]> {
  return dispatch(
    (repository) => repository.listQuestions(filter),
    () => local.listQuestions(filter),
  );
}

export async function getQuestion(questionId: string): Promise<Question | null> {
  return dispatch(
    (repository) => repository.getQuestion(questionId),
    () => local.getQuestion(questionId),
  );
}

export async function updateQuestion(
  questionId: string,
  patch: Partial<
    Pick<Question, "prompt" | "type" | "marks" | "criteria" | "modelAnswer" | "topicId">
  >,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.updateQuestion(questionId, patch, now),
    () => local.updateQuestion(questionId, patch, now),
    true,
  );
}

export async function deleteQuestion(
  questionId: string,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.deleteQuestion(questionId, now),
    () => local.deleteQuestion(questionId, now),
    true,
  );
}

export async function recordAnswer(
  input: {
    questionId: string;
    courseId: string;
    text: string;
    seconds?: number;
    sessionId?: string | null;
    attemptId?: string | null;
    markedBy: MarkedBy;
    markAwarded: number | null;
    markTotal: number;
    criterionMarks?: CriterionMark[];
    feedback?: AnswerFeedback | null;
    errorKinds?: ErrorKind[];
    isEstimate?: boolean;
    rawResponseId?: string | null;
  },
  now: Clock = systemClock,
): Promise<Answer> {
  return dispatch(
    (repository) => repository.recordAnswer(input, now),
    () => local.recordAnswer(input, now),
    true,
  );
}

export async function getAnswer(answerId: string): Promise<Answer | null> {
  return dispatch(
    (repository) => repository.getAnswer(answerId),
    () => local.getAnswer(answerId),
  );
}

export async function listAnswers(
  filter: {
    courseId?: string | null;
    sessionId?: string | null;
    attemptId?: string | null;
    questionId?: string | null;
  } = {},
): Promise<Answer[]> {
  return dispatch(
    (repository) => repository.listAnswers(filter),
    () => local.listAnswers(filter),
  );
}

export async function overrideAnswer(
  answerId: string,
  patch: {
    markAwarded?: number | null;
    errorKinds?: ErrorKind[];
    addErrorKind?: ErrorKind;
    removeErrorKind?: ErrorKind;
  },
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.overrideAnswer(answerId, patch, now),
    () => local.overrideAnswer(answerId, patch, now),
    true,
  );
}

export async function saveAiRawResponse(
  input: { kind: "marking" | "generation" | "tutor"; model: string; text: string },
  now: Clock = systemClock,
): Promise<string> {
  // Hosted writes go through the service-role route (`/api/ai/raw`); the
  // hosted repository refuses direct browser writes to ai_raw_responses.
  return dispatch(
    async () => {
      const { saveHostedAiRawResponse } = await import(
        "@/lib/database/hosted/ai-raw"
      );
      return saveHostedAiRawResponse(input);
    },
    () => local.saveAiRawResponse(input, now),
    true,
  );
}

// ── Image blobs (hosted storage or local Dexie) ──────────────────────────

export async function addBlob(
  input: {
    blob: Blob;
    mime: string;
    width?: number | null;
    height?: number | null;
  },
  now: Clock = systemClock,
): Promise<BlobRow> {
  return dispatch(
    async () => {
      const { addHostedBlob } = await import("@/lib/database/hosted/blobs");
      return addHostedBlob(input, now);
    },
    () => local.addBlob(input, now),
    true,
  );
}

export async function getBlob(blobId: string): Promise<BlobRow | null> {
  return dispatch(
    async () => {
      const { getHostedBlob } = await import("@/lib/database/hosted/blobs");
      return getHostedBlob(blobId);
    },
    () => local.getBlob(blobId),
  );
}

// ── Practice sessions ────────────────────────────────────────────────────

export async function createPracticeSession(
  input: { courseId: string | null; filter: PracticeFilter; questionIds: string[] },
  now: Clock = systemClock,
): Promise<PracticeSession> {
  return dispatch(
    (repository) => repository.createPracticeSession(input, now),
    () => local.createPracticeSession(input, now),
    true,
  );
}

export async function getPracticeSession(
  sessionId: string,
): Promise<PracticeSession | null> {
  return dispatch(
    (repository) => repository.getPracticeSession(sessionId),
    () => local.getPracticeSession(sessionId),
  );
}

export async function endPracticeSession(
  sessionId: string,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.endPracticeSession(sessionId, now),
    () => local.endPracticeSession(sessionId, now),
    true,
  );
}

export async function listPracticeSessions(): Promise<PracticeSession[]> {
  return dispatch(
    (repository) => repository.listPracticeSessions(),
    () => local.listPracticeSessions(),
  );
}

// ── Exam attempts ────────────────────────────────────────────────────────

export async function startExamAttempt(
  input: { paperId: string; courseId: string; durationMinutes: number; markTotal: number },
  now: Clock = systemClock,
): Promise<ExamAttempt> {
  return dispatch(
    (repository) => repository.startExamAttempt(input, now),
    () => local.startExamAttempt(input, now),
    true,
  );
}

export async function getExamAttempt(attemptId: string): Promise<ExamAttempt | null> {
  return dispatch(
    (repository) => repository.getExamAttempt(attemptId),
    () => local.getExamAttempt(attemptId),
  );
}

export async function listExamAttempts(
  filter: { paperId?: string; courseId?: string } = {},
): Promise<ExamAttempt[]> {
  return dispatch(
    (repository) => repository.listExamAttempts(filter),
    () => local.listExamAttempts(filter),
  );
}

export async function submitExamAttempt(
  attemptId: string,
  input: { markAwarded: number | null; markedBy: MarkedBy },
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    async (repository) => {
      await repository.submitExamAttempt(attemptId, input, now);
    },
    () => local.submitExamAttempt(attemptId, input, now),
    true,
  );
}

// ── Cards and review ─────────────────────────────────────────────────────

export async function addCards(
  inputs: Array<{
    courseId: string;
    topicId?: string | null;
    front: string;
    back: string;
    sourceChunkIds?: string[];
  }>,
  now: Clock = systemClock,
): Promise<Card[]> {
  return dispatch(
    (repository) => repository.addCards(inputs, now),
    () => local.addCards(inputs, now),
    true,
  );
}

export async function listCards(courseId?: string): Promise<Card[]> {
  return dispatch(
    (repository) => repository.listCards(courseId),
    () => local.listCards(courseId),
  );
}

export async function listDueCards(
  options: { courseId?: string | null; limit?: number; now?: number } = {},
): Promise<Card[]> {
  return dispatch(
    (repository) => repository.listDueCards(options),
    () => local.listDueCards(options),
  );
}

export async function countDue(now = systemClock()): Promise<number> {
  return dispatch(
    (repository) => repository.countDue(now),
    () => local.countDue(now),
  );
}

export async function reviewCard(
  cardId: string,
  rating: ReviewRating,
  options: { elapsedMs?: number; now?: number } = {},
): Promise<ReviewResult | null> {
  return dispatch(
    (repository) => repository.reviewCard(cardId, rating, options),
    () => local.reviewCard(cardId, rating, options),
    true,
  );
}

export async function suspendCard(
  cardId: string,
  suspended: boolean,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.suspendCard(cardId, suspended, now),
    () => local.suspendCard(cardId, suspended, now),
    true,
  );
}

export async function deleteCard(
  cardId: string,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.deleteCard(cardId, now),
    () => local.deleteCard(cardId, now),
    true,
  );
}

export async function countCards(courseId?: string): Promise<number> {
  return dispatch(
    async (repository) => (await repository.listCards(courseId)).length,
    () => local.countCards(courseId),
  );
}

export async function listReviewLogs(
  options: { since?: number; courseId?: string } = {},
): Promise<ReviewLog[]> {
  return dispatch(
    (repository) => repository.listReviewLogs(options),
    () => local.listReviewLogs(options),
  );
}

// ── Study time ───────────────────────────────────────────────────────────

export async function recordStudySession(
  input: {
    courseId: string | null;
    kind: StudySessionKind;
    startedAt: number;
    endedAt: number;
    minutes: number;
    endedReason: StudySessionEndReason;
  },
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.recordStudySession(input, now),
    () => local.recordStudySession(input, now),
    true,
  );
}

export async function listStudySessions(since = 0): Promise<StudySession[]> {
  return dispatch(
    (repository) => repository.listStudySessions(since),
    () => local.listStudySessions(since),
  );
}

// ── Tutor ────────────────────────────────────────────────────────────────

export async function listTutorThreads(): Promise<TutorThread[]> {
  return dispatch(
    (repository) => repository.listTutorThreads(),
    () => local.listTutorThreads(),
  );
}

export async function getTutorThread(threadId: string): Promise<TutorThread | null> {
  return dispatch(
    (repository) => repository.getTutorThread(threadId),
    () => local.getTutorThread(threadId),
  );
}

export async function createTutorThread(
  input: { courseId: string; topicId?: string | null; title: string; mode: TutorMode },
  now: Clock = systemClock,
): Promise<TutorThread> {
  return dispatch(
    (repository) => repository.createTutorThread(input, now),
    () => local.createTutorThread(input, now),
    true,
  );
}

export async function updateTutorThread(
  threadId: string,
  patch: Partial<Pick<TutorThread, "title" | "mode" | "topicId">>,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.updateTutorThread(threadId, patch, now),
    () => local.updateTutorThread(threadId, patch, now),
    true,
  );
}

export async function deleteTutorThread(
  threadId: string,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.deleteTutorThread(threadId, now),
    () => local.deleteTutorThread(threadId, now),
    true,
  );
}

export async function listTutorMessages(threadId: string): Promise<TutorMessage[]> {
  return dispatch(
    (repository) => repository.listTutorMessages(threadId),
    () => local.listTutorMessages(threadId),
  );
}

export async function addTutorMessage(
  input: {
    threadId: string;
    role: "learner" | "tutor";
    mode: TutorMode;
    text: string;
    citations?: TutorCitation[];
  },
  now: Clock = systemClock,
): Promise<TutorMessage> {
  return dispatch(
    (repository) => repository.addTutorMessage(input, now),
    () => local.addTutorMessage(input, now),
    true,
  );
}

// ── Plan ─────────────────────────────────────────────────────────────────

export async function listPlanBlocks(
  fromDate?: string,
  toDate?: string,
): Promise<PlanBlock[]> {
  return dispatch(
    (repository) => repository.listPlanBlocks(fromDate, toDate),
    () => local.listPlanBlocks(fromDate, toDate),
  );
}

export async function addPlanBlocks(
  inputs: Array<{
    date: string;
    kind: PlanBlockKind;
    courseId?: string | null;
    topicId?: string | null;
    minutes: number;
    movedFrom?: string | null;
    order?: number;
  }>,
  now: Clock = systemClock,
): Promise<PlanBlock[]> {
  return dispatch(
    (repository) => repository.addPlanBlocks(inputs, now),
    () => local.addPlanBlocks(inputs, now),
    true,
  );
}

export async function updatePlanBlock(
  blockId: string,
  patch: Partial<
    Pick<PlanBlock, "date" | "minutes" | "state" | "order" | "movedFrom" | "topicId" | "courseId">
  >,
  now: Clock = systemClock,
): Promise<void> {
  return dispatch(
    (repository) => repository.updatePlanBlock(blockId, patch, now),
    () => local.updatePlanBlock(blockId, patch, now),
    true,
  );
}

export async function deletePlanBlock(blockId: string): Promise<void> {
  return dispatch(
    (repository) => repository.deletePlanBlock(blockId),
    () => local.deletePlanBlock(blockId),
    true,
  );
}
