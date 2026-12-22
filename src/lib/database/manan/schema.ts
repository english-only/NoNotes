/**
 * The Manan database, version 1.
 *
 * Source of truth: docs/plans/manan-v2/DATA_MODEL.md (local/Dexie adapter, §7). Every table, index and stored
 * shape here must match that document; the schema test in ./schema.test.ts
 * compares the two.
 *
 * Rules (DATA_MODEL.md §1): string ids, numeric timestamps, soft deletes on
 * syncable rows, no blobs in queried tables, no derived values stored.
 */

export type Timestamp = number;

export interface Syncable {
  createdAt: Timestamp;
  updatedAt: Timestamp;
  deletedAt: Timestamp | null;
}

export type ErrorKind =
  | "missing-cause"
  | "no-evidence"
  | "term-misuse"
  | "structure"
  | "unsupported-claim"
  | "unfinished";

export type MarkedBy = "ai" | "self" | "none";

export type SyllabusStatus = "current" | "future" | "superseded";

export interface MetaRow {
  key: string;
  value: unknown;
  updatedAt: Timestamp;
}

export interface Course extends Syncable {
  id: string;
  title: string;
  /** Manan's own slug. Never shown as a NESA number. */
  code: string;
  nesaCode: string | null;
  preliminaryCode: string | null;
  color: string;
  order: number;
}

export interface SyllabusVersion {
  id: string;
  title: string;
  year: number;
  implementationYear: number;
  implementationNote: string | null;
  firstHscYear: number;
  lastHscYear: number | null;
  status: SyllabusStatus;
  sourceUrl: string;
  checkedAt: Timestamp;
  isDerived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CourseSyllabus {
  id: string;
  courseId: string;
  syllabusVersionId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SyllabusModule {
  id: string;
  syllabusVersionId: string;
  title: string;
  order: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ContentPoint {
  id: string;
  moduleId: string;
  code: string;
  text: string;
  order: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type TopicState = "untouched" | "studied" | "revised";

export interface Topic extends Syncable {
  id: string;
  courseId: string;
  moduleId: string | null;
  title: string;
  summary: string;
  order: number;
  state: TopicState;
  archivedAt: Timestamp | null;
}

export interface Progress {
  /** `${courseId}:${contentPointId}` */
  id: string;
  courseId: string;
  contentPointId: string;
  coveredAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface NoteBlock {
  id: string;
  type: string;
  [key: string]: unknown;
}

export interface Note extends Syncable {
  id: string;
  courseId: string;
  topicId: string | null;
  title: string;
  blocks: NoteBlock[];
  plainText: string;
  wordCount: number;
}

export interface NoteRevision {
  id: string;
  noteId: string;
  blocks: NoteBlock[];
  plainText: string;
  savedAt: Timestamp;
}

/**
 * Binary rows store bytes, not a Blob. WebKit's IndexedDB refuses Blob/File
 * values in a private or ephemeral context (the error is "Error preparing
 * Blob/File data to be stored in object store"), which includes Playwright's
 * WebKit. An ArrayBuffer stores in every engine; `blobFromRow` rebuilds the
 * Blob for display and export. Rows written before this fix carry `blob`
 * instead, and readers accept both shapes.
 */
export type BlobRow = {
  id: string;
  mime: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  createdAt: Timestamp;
} & ({ data: ArrayBuffer; blob?: never } | { blob: Blob; data?: never });

export type SourceKind = "text" | "markdown" | "pdf" | "url";

export interface PageAnchor {
  page: number;
  start: number;
}

export interface Source extends Syncable {
  id: string;
  courseId: string;
  topicId: string | null;
  title: string;
  kind: SourceKind;
  originalName: string | null;
  blobId: string | null;
  text: string;
  pageAnchors: PageAnchor[];
  pageCount: number;
  contentHash: string;
}

export interface Chunk {
  id: string;
  sourceId: string;
  ordinal: number;
  text: string;
  page: number | null;
  createdAt: Timestamp;
}

export interface Paper extends Syncable {
  id: string;
  courseId: string;
  title: string;
  year: number | null;
  sourceId: string | null;
  pageCount: number;
  importedAt: Timestamp;
}

export type QuestionType = "mc" | "short" | "extended";
export type QuestionOrigin = "imported" | "generated";

export interface Criterion {
  id: string;
  text: string;
  marks: number;
}

export interface Question extends Syncable {
  id: string;
  courseId: string;
  topicId: string | null;
  paperId: string | null;
  prompt: string;
  type: QuestionType;
  marks: number;
  criteria: Criterion[];
  modelAnswer: string | null;
  origin: QuestionOrigin;
}

export interface CriterionMark {
  criterionId: string;
  awarded: number;
}

export interface AnswerFeedback {
  summary: string;
  quoted: string;
  nextStep: string;
}

export interface Answer {
  id: string;
  questionId: string;
  courseId: string;
  sessionId: string | null;
  attemptId: string | null;
  text: string;
  wordCount: number;
  seconds: number;
  markedBy: MarkedBy;
  markAwarded: number | null;
  markTotal: number;
  criterionMarks: CriterionMark[];
  feedback: AnswerFeedback | null;
  errorKinds: ErrorKind[];
  isEstimate: boolean;
  rawResponseId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type AiResponseKind = "marking" | "generation" | "tutor";

export interface AiRawResponse {
  id: string;
  kind: AiResponseKind;
  model: string;
  text: string;
  createdAt: Timestamp;
}

export interface ErrorOverride {
  id: string;
  answerId: string;
  kind: ErrorKind;
  action: "add" | "remove";
  createdAt: Timestamp;
}

export interface PracticeFilter {
  courseId?: string | null;
  topicId?: string | null;
  marks?: number | null;
  sourceId?: string | null;
  weak?: boolean;
}

export interface PracticeSession {
  id: string;
  courseId: string | null;
  filter: PracticeFilter;
  questionIds: string[];
  startedAt: Timestamp;
  endedAt: Timestamp | null;
}

export interface ExamAttempt {
  id: string;
  paperId: string;
  courseId: string;
  startedAt: Timestamp;
  durationMinutes: number;
  submittedAt: Timestamp | null;
  markAwarded: number | null;
  markTotal: number;
  markedBy: MarkedBy;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** The `ts-fsrs` state as stored. Dates are numbers, not Date objects. */
export interface CardFsrsState {
  version: number;
  due: Timestamp;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: number;
  last_review: Timestamp | null;
}

export interface Card extends Syncable {
  id: string;
  courseId: string;
  topicId: string | null;
  front: string;
  back: string;
  sourceChunkIds: string[];
  fsrs: CardFsrsState;
  dueAt: Timestamp;
  suspendedAt: Timestamp | null;
}

export type ReviewRating = 1 | 2 | 3 | 4;

export interface ReviewLog {
  id: string;
  cardId: string;
  rating: ReviewRating;
  reviewedAt: Timestamp;
  elapsedMs: number;
  /** Snapshot of the card state before the review. */
  state: number;
  stability: number;
  difficulty: number;
  due: Timestamp;
  scheduled_days: number;
  elapsed_days: number;
  last_elapsed_days: number;
  learning_steps: number;
}

export type StudySessionKind = "review" | "practice" | "note" | "paper" | "tutor";
export type StudySessionEndReason = "idle" | "navigate" | "cap" | "manual";

export interface StudySession {
  id: string;
  courseId: string | null;
  kind: StudySessionKind;
  startedAt: Timestamp;
  endedAt: Timestamp;
  minutes: number;
  endedReason: StudySessionEndReason;
}

export type TutorMode = "grounded" | "socratic";

export interface TutorThread extends Syncable {
  id: string;
  courseId: string;
  topicId: string | null;
  title: string;
  mode: TutorMode;
}

export interface TutorCitation {
  noteId?: string;
  sourceId?: string;
  title: string;
}

export interface TutorMessage {
  id: string;
  threadId: string;
  role: "learner" | "tutor";
  mode: TutorMode;
  text: string;
  citations: TutorCitation[];
  createdAt: Timestamp;
}

export type PlanBlockKind = "review" | "practice" | "study" | "paper";
export type PlanBlockState = "planned" | "done" | "skipped";

export interface PlanBlock {
  id: string;
  /** Local calendar date, `YYYY-MM-DD`. Never a timestamp. */
  date: string;
  kind: PlanBlockKind;
  courseId: string | null;
  topicId: string | null;
  minutes: number;
  state: PlanBlockState;
  movedFrom: string | null;
  order: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Dexie store strings for `version(1).stores(...)`, in DATA_MODEL.md order. */
export const MANAN_STORES = {
  meta: "key, updatedAt",
  courses: "id, &code, nesaCode, order, updatedAt, deletedAt",
  syllabusVersions:
    "id, year, implementationYear, firstHscYear, status, updatedAt",
  courseSyllabus:
    "id, courseId, syllabusVersionId, &[courseId+syllabusVersionId], updatedAt",
  syllabusModules: "id, syllabusVersionId, [syllabusVersionId+order], updatedAt",
  contentPoints: "id, moduleId, [moduleId+order], updatedAt",
  topics:
    "id, courseId, moduleId, [courseId+order], [courseId+state], archivedAt, updatedAt, deletedAt",
  progress: "id, courseId, contentPointId, [courseId+updatedAt]",
  notes: "id, courseId, topicId, [courseId+updatedAt], updatedAt, deletedAt",
  noteRevisions: "id, noteId, [noteId+savedAt]",
  blobs: "id, byteSize, createdAt",
  sources:
    "id, courseId, topicId, [courseId+kind], contentHash, [courseId+createdAt], updatedAt, deletedAt",
  chunks: "id, sourceId, [sourceId+ordinal]",
  papers: "id, courseId, sourceId, [courseId+year], updatedAt, deletedAt",
  questions:
    "id, courseId, topicId, paperId, [courseId+type], [courseId+marks], updatedAt, deletedAt",
  answers:
    "id, questionId, courseId, sessionId, attemptId, *errorKinds, [courseId+createdAt], createdAt, updatedAt",
  aiRawResponses: "id, kind, createdAt",
  errorOverrides: "id, answerId, [answerId+createdAt]",
  practiceSessions: "id, courseId, startedAt",
  examAttempts: "id, paperId, courseId, [courseId+startedAt], updatedAt",
  cards:
    "id, courseId, topicId, *sourceChunkIds, dueAt, [courseId+dueAt], updatedAt, deletedAt",
  reviewLogs: "id, cardId, rating, [cardId+reviewedAt], reviewedAt",
  studySessions:
    "id, courseId, kind, [kind+startedAt], [courseId+startedAt], startedAt",
  tutorThreads: "id, courseId, updatedAt, deletedAt",
  tutorMessages: "id, threadId, [threadId+createdAt]",
  planBlocks: "id, date, kind, [date+order], updatedAt",
} as const;

export type MananTableName = keyof typeof MANAN_STORES;

export const MANAN_TABLE_NAMES = Object.keys(MANAN_STORES) as MananTableName[];

/** Tables whose rows carry `createdAt` / `updatedAt` / `deletedAt`. */
export const SYNCABLE_TABLES: readonly MananTableName[] = [
  "courses",
  "topics",
  "notes",
  "sources",
  "papers",
  "questions",
  "cards",
  "tutorThreads",
];
