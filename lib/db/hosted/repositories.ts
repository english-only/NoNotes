/**
 * Hosted Supabase repositories (browser-safe).
 *
 * This is the domain repository for hosted mode. It accepts a minimal
 * Supabase-compatible client (`from().select/insert/upsert/update/delete` plus
 * `rpc`) and a verified `userId`, and never imports server-only modules.
 *
 * Security posture (defense in depth on top of RLS):
 * - Every row this module writes carries `user_id: userId`.
 * - Every user-scoped read/update/delete filters `.eq("user_id", userId)`.
 * - Caller-supplied payloads never get to choose a different `user_id`.
 *
 * `ai_raw_responses` is service-role write only in `0001_init.sql`; this module
 * refuses to write it unless explicitly constructed with
 * `{ allowServiceRoleWrites: true }` (server-only callers).
 *
 * Multi-row writes use one `.insert(array)` / `.upsert(array)` call. Supabase
 * over HTTP has no client-side transaction, so multi-step flows (note revision
 * snapshot + prune, course delete fan-out) are sequential calls; the gaps are
 * documented at each method and in DATA_MODEL.md.
 */

import { systemClock, type Clock } from "@/lib/clock";
import {
  computeNextReview,
  createInitialState,
} from "@/lib/fsrs/manan-scheduler";
import { newId } from "@/lib/ids";
import { MINUTES_PER_SESSION_CAP } from "@/lib/study/time-rules";
import type {
  Answer,
  AnswerFeedback,
  Card,
  CardFsrsState,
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
} from "@/lib/db/manan/schema";

import {
  asRecord,
  blocksToPlainText,
  chunkText,
  contentHash,
  countWords,
  domainKindToHostedKind,
  encodeStudySource,
  HostedRepositoryError,
  invalidInput,
  isoToMs,
  malformedRow,
  mapAnswerRow,
  mapCardRow,
  mapChunkRow,
  mapContentPointRow,
  mapCourseRow,
  mapExamAttemptRow,
  mapExamDateRow,
  mapNoteRow,
  mapPaperRow,
  mapPlanBlockRow,
  mapPracticeSessionRow,
  mapProfileRow,
  mapProgressRow,
  mapQuestionRow,
  mapReviewLogRow,
  mapSourceRow,
  mapStudySessionRow,
  mapSyllabusModuleRow,
  mapSyllabusVersionRow,
  mapTopicCatalogRow,
  mapTutorMessageRow,
  mapTutorThreadRow,
  msToIso,
  parseSettingsRecord,
  plainTextToBlocks,
  serializeAnswerExtras,
  toHostedRepositoryError,
  toJsonValue,
  type ChunkRow,
  type ExamAttemptRow,
  type HostedExamDate,
  type HostedProfile,
  type HostedProfilePatch,
  type NoteRevisionRow,
  type PaperRow,
  type PlanBlockRow,
  type PracticeSessionRow,
  type ProfileRow,
  type ReviewLogRow,
  type StudySessionRow,
  type TutorMessageRow,
  type TutorThreadRow,
} from "./mappers";
import type {
  AnswerRow,
  CardRow,
  CourseRow,
  CourseSyllabusRow,
  ErrorOverrideRow,
  Json,
  NoteRow,
  ProgressRow,
  QuestionRow,
  SourceRow,
  UserCourseContextRow,
  UserSettingsRow,
} from "./types";

export { HostedRepositoryError } from "./mappers";
export type {
  HostedExamDate,
  HostedProfile,
  HostedProfilePatch,
  HostedRepositoryErrorCode,
} from "./mappers";

// ── Minimal Supabase-compatible client contract ──────────────────────────

export type HostedQueryError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
};

export type HostedQueryResult<T = unknown> = {
  data?: T | null;
  error?: HostedQueryError | null;
  count?: number | null;
};

export interface HostedQueryBuilder extends PromiseLike<HostedQueryResult> {
  select(
    columns?: string,
    options?: { count?: "exact" | "planned" | "estimated"; head?: boolean },
  ): HostedQueryBuilder;
  insert(values: unknown): HostedQueryBuilder;
  upsert(
    values: unknown,
    options?: { onConflict?: string; ignoreDuplicates?: boolean },
  ): HostedQueryBuilder;
  update(values: unknown): HostedQueryBuilder;
  delete(): HostedQueryBuilder;
  eq(column: string, value: unknown): HostedQueryBuilder;
  is(column: string, value: unknown): HostedQueryBuilder;
  in(column: string, values: readonly unknown[]): HostedQueryBuilder;
  order(
    column: string,
    options?: { ascending?: boolean; nullsFirst?: boolean },
  ): HostedQueryBuilder;
  limit(count: number): HostedQueryBuilder;
  gte(column: string, value: unknown): HostedQueryBuilder;
  lte(column: string, value: unknown): HostedQueryBuilder;
  maybeSingle(): HostedQueryBuilder;
  single(): HostedQueryBuilder;
}

export interface SupabaseLike {
  from(table: string): HostedQueryBuilder;
  rpc(
    fn: string,
    args?: Record<string, unknown>,
  ): PromiseLike<HostedQueryResult>;
}

export type HostedRepositoryOptions = {
  /**
   * Server-only escape hatch for tables that RLS restricts to service-role
   * writes (`ai_raw_responses`). Browser code must never set this.
   */
  allowServiceRoleWrites?: boolean;
};

type HostedOperation = "select" | "insert" | "upsert" | "update" | "delete";

// ── Shared review scheduling types ───────────────────────────────────────

export type ReviewResult = {
  card: Card;
  log: ReviewLog;
  intervalPreview: Record<ReviewRating, number>;
};

export type HostedReviewSnapshot = {
  state: number;
  stability: number;
  difficulty: number;
  due: number;
  scheduled_days: number;
  elapsed_days: number;
  last_elapsed_days: number;
  learning_steps: number;
};

export type QueuedReviewReplay = {
  logId: string;
  cardId: string;
  rating: ReviewRating;
  elapsedMs: number;
  reviewedAt: number;
  review: HostedReviewSnapshot;
  fsrs: CardFsrsState;
  dueAt: number;
};

export type AppliedQueuedReview = {
  applied: boolean;
  duplicate: boolean;
  logId: string;
  cardId: string;
};

export function toHostedReviewSnapshot(log: ReviewLog): HostedReviewSnapshot {
  return {
    state: log.state,
    stability: log.stability,
    difficulty: log.difficulty,
    due: log.due,
    scheduled_days: log.scheduled_days,
    elapsed_days: log.elapsed_days,
    last_elapsed_days: log.last_elapsed_days,
    learning_steps: log.learning_steps,
  };
}

/**
 * Pure scheduling helper shared by online/offline hosted review and the
 * outbox enqueue path. Reuses the pinned `ts-fsrs` adapter; does not touch
 * Dexie or the network.
 */
export function scheduleHostedReview(
  card: Card,
  rating: ReviewRating,
  now: number,
  elapsedMs: number,
  logId: string = newId(() => now),
): ReviewResult {
  if (rating !== 1 && rating !== 2 && rating !== 3 && rating !== 4) {
    throw invalidInput("Review rating must be 1, 2, 3 or 4.");
  }
  const { nextState, dueAt, log } = computeNextReview(card.fsrs, rating, now);
  const nextCard: Card = {
    ...card,
    fsrs: nextState,
    dueAt,
    updatedAt: now,
  };
  const reviewLog: ReviewLog = {
    id: logId,
    cardId: card.id,
    rating,
    reviewedAt: now,
    elapsedMs: Math.max(0, Math.round(elapsedMs)),
    ...log,
  };
  const intervalPreview = {} as Record<ReviewRating, number>;
  for (const previewRating of [1, 2, 3, 4] as ReviewRating[]) {
    intervalPreview[previewRating] =
      computeNextReview(card.fsrs, previewRating, now).dueAt - now;
  }
  return { card: nextCard, log: reviewLog, intervalPreview };
}

// ── Repository interface ─────────────────────────────────────────────────

export type HostedAddCourseInput = {
  id?: string;
  code: string;
  slug?: string;
  title?: string;
  nesaCode?: string | null;
  preliminaryCode?: string | null;
  color?: string;
  syllabusVersionId?: string | null;
  topics?: Array<{
    title: string;
    summary: string;
    moduleTitle?: string | null;
    contentPoints?: Array<{ code: string; text: string }>;
  }>;
};

export type HostedAddCourseOptions = {
  cohortYear?: number | string | null;
  cohort?: string | null;
  syllabusVersionId?: string | null;
};

export type HostedAddSourceInput = {
  courseId: string;
  topicId?: string | null;
  title: string;
  kind: Source["kind"];
  text: string;
  url?: string | null;
  originalName?: string | null;
  pageAnchors?: Source["pageAnchors"];
  pageCount?: number;
  blobId?: string | null;
  chunks?: Array<{ text: string; page: number | null }>;
};

export type HostedAddQuestionInput = {
  courseId: string;
  topicId?: string | null;
  paperId?: string | null;
  prompt: string;
  type: QuestionType;
  marks: number;
  criteria?: Question["criteria"];
  modelAnswer?: string | null;
  origin: QuestionOrigin;
};

export type HostedRecordAnswerInput = {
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
  feedback?: Answer["feedback"];
  errorKinds?: ErrorKind[];
  isEstimate?: boolean;
  rawResponseId?: string | null;
};

export type HostedAttemptAnswerInput = {
  questionId: string;
  courseId: string;
  text: string;
  seconds: number;
  markTotal: number;
  attemptId: string;
};

export type HostedMarkingPatch = {
  markAwarded: number;
  criterionMarks: CriterionMark[];
  feedback: AnswerFeedback | null;
  errorKinds: ErrorKind[];
  markedBy: MarkedBy;
  isEstimate: boolean;
  rawResponseId: string | null;
};

export type HostedSubmitAttemptResult = {
  submitted: boolean;
  attempt: ExamAttempt | null;
};

export interface HostedRepositories {
  // Settings / profile
  getMeta<T = unknown>(key: string): Promise<T | null>;
  setMeta(key: string, value: unknown, now?: Clock): Promise<void>;
  deleteMeta(key: string, now?: Clock): Promise<void>;
  getProfile(): Promise<HostedProfile | null>;
  saveProfile(patch: HostedProfilePatch, now?: Clock): Promise<HostedProfile>;

  // Courses / syllabus
  listCourses(): Promise<Course[]>;
  getCourse(courseId: string): Promise<Course | null>;
  findCourseByCode(code: string): Promise<Course | null>;
  addCourse(
    input: HostedAddCourseInput,
    options?: HostedAddCourseOptions,
    now?: Clock,
  ): Promise<Course>;
  updateCourse(
    courseId: string,
    patch: Partial<Pick<Course, "title" | "color" | "order">>,
    now?: Clock,
  ): Promise<void>;
  deleteCourse(
    courseId: string,
    options?: { keepLibrary?: boolean },
    now?: Clock,
  ): Promise<void>;
  listSyllabusForCourse(
    courseId: string,
    cohortYear?: number | string | null,
  ): Promise<{ modules: SyllabusModule[]; points: ContentPoint[]; progress: Progress[] }>;
  listTopics(
    courseId: string,
    options?: { includeArchived?: boolean },
  ): Promise<Topic[]>;
  getTopic(topicId: string): Promise<Topic | null>;
  createTopic(
    input: {
      courseId: string;
      title: string;
      summary?: string;
      moduleId?: string | null;
    },
    now?: Clock,
  ): Promise<Topic>;
  updateTopic(
    topicId: string,
    patch: Partial<
      Pick<Topic, "title" | "summary" | "order" | "state" | "archivedAt">
    >,
    now?: Clock,
  ): Promise<void>;
  archiveTopic(topicId: string, now?: Clock): Promise<void>;
  restoreTopic(topicId: string, now?: Clock): Promise<void>;
  setTopicState(topicId: string, state: TopicState, now?: Clock): Promise<void>;
  markContentPointCovered(
    courseId: string,
    contentPointId: string,
    covered: boolean,
    now?: Clock,
  ): Promise<void>;
  listSyllabusVersions(): Promise<SyllabusVersion[]>;

  // Notes
  listNotes(): Promise<Note[]>;
  listNotesForCourse(courseId: string): Promise<Note[]>;
  getNote(noteId: string): Promise<Note | null>;
  createNote(
    input: { courseId: string; topicId?: string | null; title?: string; text?: string },
    now?: Clock,
  ): Promise<Note>;
  saveNote(
    note: Pick<Note, "id"> & { title?: string; blocks?: NoteBlock[] },
    now?: Clock,
  ): Promise<Note | null>;
  deleteNote(noteId: string, now?: Clock): Promise<void>;

  // Sources / chunks
  listSources(courseId?: string): Promise<Source[]>;
  getSource(sourceId: string): Promise<Source | null>;
  getChunk(chunkId: string): Promise<Chunk | null>;
  addSource(
    input: HostedAddSourceInput,
    now?: Clock,
  ): Promise<{ source: Source; chunks: Chunk[]; duplicate: boolean }>;
  listChunks(sourceId: string): Promise<Chunk[]>;
  deleteSource(sourceId: string, now?: Clock): Promise<void>;

  // Papers / questions / answers
  listPapers(courseId?: string): Promise<Paper[]>;
  getPaper(paperId: string): Promise<Paper | null>;
  addPaper(
    input: {
      courseId: string;
      title: string;
      year?: number | null;
      sourceId?: string | null;
      pageCount?: number;
    },
    now?: Clock,
  ): Promise<Paper>;
  deletePaper(paperId: string, now?: Clock): Promise<void>;
  listQuestions(
    filter?: {
      courseId?: string | null;
      topicId?: string | null;
      paperId?: string | null;
    },
  ): Promise<Question[]>;
  getQuestion(questionId: string): Promise<Question | null>;
  addQuestions(
    inputs: HostedAddQuestionInput[],
    now?: Clock,
  ): Promise<Question[]>;
  updateQuestion(
    questionId: string,
    patch: Partial<
      Pick<
        Question,
        "prompt" | "type" | "marks" | "criteria" | "modelAnswer" | "topicId"
      >
    >,
    now?: Clock,
  ): Promise<void>;
  deleteQuestion(questionId: string, now?: Clock): Promise<void>;
  recordAnswer(input: HostedRecordAnswerInput, now?: Clock): Promise<Answer>;
  createAttemptAnswers(
    inputs: HostedAttemptAnswerInput[],
    now?: Clock,
  ): Promise<Answer[]>;
  writeAnswerMarking(
    answerId: string,
    patch: HostedMarkingPatch,
    now?: Clock,
  ): Promise<void>;
  getAnswer(answerId: string): Promise<Answer | null>;
  listAnswers(
    filter?: {
      courseId?: string | null;
      sessionId?: string | null;
      attemptId?: string | null;
      questionId?: string | null;
    },
  ): Promise<Answer[]>;
  overrideAnswer(
    answerId: string,
    patch: {
      markAwarded?: number | null;
      errorKinds?: ErrorKind[];
      addErrorKind?: ErrorKind;
      removeErrorKind?: ErrorKind;
    },
    now?: Clock,
  ): Promise<void>;
  saveAiRawResponse(
    input: { kind: "marking" | "generation" | "tutor"; model: string; text: string },
    now?: Clock,
  ): Promise<string>;

  // Practice sessions / exam attempts / exam dates
  createPracticeSession(
    input: { courseId: string | null; filter: PracticeFilter; questionIds: string[] },
    now?: Clock,
  ): Promise<PracticeSession>;
  getPracticeSession(sessionId: string): Promise<PracticeSession | null>;
  endPracticeSession(sessionId: string, now?: Clock): Promise<void>;
  listPracticeSessions(): Promise<PracticeSession[]>;
  startExamAttempt(
    input: {
      paperId: string;
      courseId: string;
      durationMinutes: number;
      markTotal: number;
    },
    now?: Clock,
  ): Promise<ExamAttempt>;
  getExamAttempt(attemptId: string): Promise<ExamAttempt | null>;
  listExamAttempts(filter?: {
    paperId?: string;
    courseId?: string;
  }): Promise<ExamAttempt[]>;
  submitExamAttempt(
    attemptId: string,
    input: { markAwarded: number | null; markedBy: MarkedBy },
    now?: Clock,
  ): Promise<HostedSubmitAttemptResult>;
  finishAttemptOnce(
    attemptId: string,
    input: { markAwarded: number | null; markedBy: MarkedBy },
    now?: Clock,
  ): Promise<boolean>;
  listExamDates(): Promise<HostedExamDate[]>;
  addExamDate(
    input: { courseId?: string | null; title: string; examAt: number },
    now?: Clock,
  ): Promise<HostedExamDate>;
  deleteExamDate(examDateId: string, now?: Clock): Promise<void>;

  // Cards / review
  listCards(courseId?: string): Promise<Card[]>;
  getCard(cardId: string): Promise<Card | null>;
  addCards(
    inputs: Array<{
      courseId: string;
      topicId?: string | null;
      front: string;
      back: string;
      sourceChunkIds?: string[];
    }>,
    now?: Clock,
  ): Promise<Card[]>;
  listDueCards(options?: {
    courseId?: string | null;
    limit?: number;
    now?: number;
  }): Promise<Card[]>;
  countDue(now?: number): Promise<number>;
  reviewCard(
    cardId: string,
    rating: ReviewRating,
    options?: { elapsedMs?: number; now?: number },
  ): Promise<ReviewResult | null>;
  applyQueuedReview(payload: QueuedReviewReplay): Promise<AppliedQueuedReview>;
  suspendCard(cardId: string, suspended: boolean, now?: Clock): Promise<void>;
  deleteCard(cardId: string, now?: Clock): Promise<void>;
  listReviewLogs(options?: { since?: number; courseId?: string }): Promise<ReviewLog[]>;
  undoReviewGrade(input: {
    cardId: string;
    logId: string;
    priorCard: Card;
    now?: number;
  }): Promise<"restored" | "log-only" | "refused" | "missing">;

  // Study / tutor / plan
  recordStudySession(
    input: {
      courseId: string | null;
      kind: StudySessionKind;
      startedAt: number;
      endedAt: number;
      minutes: number;
      endedReason: StudySessionEndReason;
    },
    now?: Clock,
  ): Promise<void>;
  listStudySessions(since?: number): Promise<StudySession[]>;
  listTutorThreads(): Promise<TutorThread[]>;
  getTutorThread(threadId: string): Promise<TutorThread | null>;
  createTutorThread(
    input: { courseId: string; topicId?: string | null; title: string; mode: TutorMode },
    now?: Clock,
  ): Promise<TutorThread>;
  updateTutorThread(
    threadId: string,
    patch: Partial<Pick<TutorThread, "title" | "mode" | "topicId">>,
    now?: Clock,
  ): Promise<void>;
  deleteTutorThread(threadId: string, now?: Clock): Promise<void>;
  listTutorMessages(threadId: string): Promise<TutorMessage[]>;
  addTutorMessage(
    input: {
      threadId: string;
      role: "learner" | "tutor";
      mode: TutorMode;
      text: string;
      citations?: TutorCitation[];
    },
    now?: Clock,
  ): Promise<TutorMessage>;
  listPlanBlocks(fromDate?: string, toDate?: string): Promise<PlanBlock[]>;
  addPlanBlocks(
    inputs: Array<{
      date: string;
      kind: PlanBlockKind;
      courseId?: string | null;
      topicId?: string | null;
      minutes: number;
      movedFrom?: string | null;
      order?: number;
      title?: string;
      reason?: string | null;
    }>,
    now?: Clock,
  ): Promise<PlanBlock[]>;
  updatePlanBlock(
    blockId: string,
    patch: Partial<
      Pick<
        PlanBlock,
        "date" | "minutes" | "state" | "order" | "movedFrom" | "topicId" | "courseId"
      >
    >,
    now?: Clock,
  ): Promise<void>;
  deletePlanBlock(blockId: string, now?: Clock): Promise<void>;
}

// ── Implementation ───────────────────────────────────────────────────────

export function createHostedRepositories(
  client: SupabaseLike,
  userId: string,
  options: HostedRepositoryOptions = {},
): HostedRepositories {
  if (!client || typeof client.from !== "function") {
    throw invalidInput("A Supabase-compatible client is required.");
  }
  if (typeof userId !== "string" || !userId.trim()) {
    throw invalidInput("A verified user id is required.");
  }

  const uid = userId.trim();

  async function run(
    builder: HostedQueryBuilder,
    table: string,
    operation: HostedOperation,
  ): Promise<unknown> {
    let result: HostedQueryResult;
    try {
      result = await builder;
    } catch (cause) {
      throw toHostedRepositoryError(table, operation, {
        message: cause instanceof Error ? cause.message : "network error",
      });
    }
    if (result?.error) {
      throw toHostedRepositoryError(table, operation, result.error);
    }
    return result?.data ?? null;
  }

  async function runArray<T>(
    builder: HostedQueryBuilder,
    table: string,
    operation: HostedOperation,
  ): Promise<T[]> {
    const data = await run(builder, table, operation);
    if (data === null) return [];
    if (!Array.isArray(data)) {
      throw malformedRow(table, "expected an array response.");
    }
    return data as T[];
  }

  async function runMaybe<T>(
    builder: HostedQueryBuilder,
    table: string,
    operation: HostedOperation,
  ): Promise<T | null> {
    const data = await run(builder, table, operation);
    if (data === null || data === undefined) return null;
    if (typeof data !== "object" || Array.isArray(data)) {
      throw malformedRow(table, "expected a single row response.");
    }
    return data as T;
  }

  async function runRpc(
    fn: string,
    args: Record<string, unknown>,
    table = "review_logs",
  ): Promise<unknown> {
    if (typeof client.rpc !== "function") {
      throw new HostedRepositoryError(
        "rpc_failed",
        table,
        "This Supabase client does not expose rpc().",
      );
    }
    let result: HostedQueryResult;
    try {
      result = await client.rpc(fn, args);
    } catch (cause) {
      throw toHostedRepositoryError(table, "rpc", {
        message: cause instanceof Error ? cause.message : "network error",
      });
    }
    if (result?.error) {
      throw toHostedRepositoryError(table, "rpc", result.error);
    }
    if (result?.data === null || result?.data === undefined) {
      throw malformedRow(table, "RPC returned no data.");
    }
    return result.data;
  }

  function rowId(row: unknown, table: string): string {
    const record = asRecord(row, table, "row");
    const id = record.id;
    if (typeof id !== "string" || !id) {
      throw malformedRow(table, '"id" must be a non-empty string.');
    }
    return id;
  }

  // ── Settings / profile ────────────────────────────────────────────────

  async function readSettingsRow(): Promise<UserSettingsRow | null> {
    return runMaybe<UserSettingsRow>(
      client.from("user_settings").select("*").eq("user_id", uid).maybeSingle(),
      "user_settings",
      "select",
    );
  }

  async function writeSettings(
    settings: Record<string, Json>,
    existing: UserSettingsRow | null,
    at: number,
  ): Promise<void> {
    const created =
      existing && typeof existing.created_at === "string" && existing.created_at
        ? existing.created_at
        : msToIso(at);
    await run(
      client.from("user_settings").upsert(
        {
          user_id: uid,
          settings: toJsonValue(settings, "settings"),
          created_at: created,
          updated_at: msToIso(at),
        },
        { onConflict: "user_id" },
      ),
      "user_settings",
      "upsert",
    );
  }

  async function getMeta<T = unknown>(key: string): Promise<T | null> {
    if (!key) throw invalidInput("Metadata key is required.");
    const row = await readSettingsRow();
    if (!row) return null;
    const settings = parseSettingsRecord(row);
    return Object.prototype.hasOwnProperty.call(settings, key)
      ? (settings[key] as T)
      : null;
  }

  async function setMeta(
    key: string,
    value: unknown,
    now: Clock = systemClock,
  ): Promise<void> {
    if (!key) throw invalidInput("Metadata key is required.");
    const existing = await readSettingsRow();
    const settings = parseSettingsRecord(existing);
    const next = { ...settings, [key]: toJsonValue(value, key) };
    await writeSettings(next, existing, now());
  }

  async function deleteMeta(key: string, now: Clock = systemClock): Promise<void> {
    if (!key) throw invalidInput("Metadata key is required.");
    const existing = await readSettingsRow();
    if (!existing) return;
    const settings = parseSettingsRecord(existing);
    if (!Object.prototype.hasOwnProperty.call(settings, key)) return;
    const next = { ...settings };
    delete next[key];
    await run(
      client
        .from("user_settings")
        .update({ settings: toJsonValue(next, "settings"), updated_at: msToIso(now()) })
        .eq("user_id", uid),
      "user_settings",
      "update",
    );
  }

  async function getProfile(): Promise<HostedProfile | null> {
    const row = await runMaybe<ProfileRow>(
      client.from("profiles").select("*").eq("user_id", uid).maybeSingle(),
      "profiles",
      "select",
    );
    return row ? mapProfileRow(row) : null;
  }

  async function saveProfile(
    patch: HostedProfilePatch,
    now: Clock = systemClock,
  ): Promise<HostedProfile> {
    const existing = await runMaybe<ProfileRow>(
      client.from("profiles").select("*").eq("user_id", uid).maybeSingle(),
      "profiles",
      "select",
    );
    const at = now();
    const base = existing ? mapProfileRow(existing) : null;
    const row = {
      user_id: uid,
      display_name:
        patch.displayName !== undefined
          ? patch.displayName
          : (base?.displayName ?? null),
      cohort: patch.cohort !== undefined ? patch.cohort : (base?.cohort ?? null),
      guardian_consent:
        patch.guardianConsent !== undefined
          ? patch.guardianConsent
          : (base?.guardianConsent ?? false),
      guardian_email:
        patch.guardianEmail !== undefined
          ? patch.guardianEmail
          : (base?.guardianEmail ?? null),
      created_at: existing ? existing.created_at : msToIso(at),
      updated_at: msToIso(at),
    };
    await run(
      client.from("profiles").upsert(row, { onConflict: "user_id" }),
      "profiles",
      "upsert",
    );
    return mapProfileRow(row);
  }

  // ── Courses / syllabus ────────────────────────────────────────────────

  async function listCourseContexts(): Promise<UserCourseContextRow[]> {
    return runArray<UserCourseContextRow>(
      client
        .from("user_course_context")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", { ascending: true }),
      "user_course_context",
      "select",
    );
  }

  async function listCourses(): Promise<Course[]> {
    const contexts = await listCourseContexts();
    if (!contexts.length) return [];
    const contextsByCourse = new Map<string, UserCourseContextRow>();
    for (const context of contexts) {
      if (typeof context.course_id !== "string" || !context.course_id) {
        throw malformedRow("user_course_context", '"course_id" is required.');
      }
      contextsByCourse.set(context.course_id, context);
    }
    const courseIds = [...contextsByCourse.keys()];
    const rows = await runArray<CourseRow>(
      client.from("courses").select("*").in("id", courseIds),
      "courses",
      "select",
    );
    return rows
      .map((row) => mapCourseRow(row, contextsByCourse.get(row.id) ?? null))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  }

  async function getCourse(courseId: string): Promise<Course | null> {
    if (!courseId) return null;
    const row = await runMaybe<CourseRow>(
      client.from("courses").select("*").eq("id", courseId).maybeSingle(),
      "courses",
      "select",
    );
    return row ? mapCourseRow(row) : null;
  }

  async function findCourseByCode(code: string): Promise<Course | null> {
    if (!code) return null;
    const courses = await listCourses();
    return courses.find((course) => course.code === code) ?? null;
  }

  async function addCourse(
    input: HostedAddCourseInput,
    optionsIn: HostedAddCourseOptions = {},
    now: Clock = systemClock,
  ): Promise<Course> {
    const slug = (input.slug ?? input.code ?? "").trim();
    if (!slug && !input.id) {
      throw invalidInput("A catalogue course slug or id is required.");
    }
    let catalogRow: CourseRow | null = null;
    if (input.id) {
      catalogRow = await runMaybe<CourseRow>(
        client.from("courses").select("*").eq("id", input.id).maybeSingle(),
        "courses",
        "select",
      );
    } else {
      catalogRow = await runMaybe<CourseRow>(
        client.from("courses").select("*").eq("slug", slug).maybeSingle(),
        "courses",
        "select",
      );
    }
    if (!catalogRow) {
      throw new HostedRepositoryError(
        "not_found",
        "courses",
        "That course is not in the hosted catalogue.",
      );
    }
    const catalog = mapCourseRow(catalogRow);
    const at = now();
    const cohort =
      optionsIn.cohort !== undefined
        ? optionsIn.cohort
        : optionsIn.cohortYear === undefined || optionsIn.cohortYear === null
          ? null
          : String(optionsIn.cohortYear);
    const context: UserCourseContextRow = {
      id: newId(() => at),
      user_id: uid,
      course_id: catalog.id,
      syllabus_version_id:
        optionsIn.syllabusVersionId ?? input.syllabusVersionId ?? null,
      cohort,
      settings: {},
      created_at: msToIso(at),
      updated_at: msToIso(at),
    };
    await run(
      client
        .from("user_course_context")
        .upsert(context, { onConflict: "user_id,course_id" }),
      "user_course_context",
      "upsert",
    );
    return mapCourseRow(catalogRow, context);
  }

  async function updateCourse(
    courseId: string,
    patch: Partial<Pick<Course, "title" | "color" | "order">>,
    now: Clock = systemClock,
  ): Promise<void> {
    const context = await runMaybe<UserCourseContextRow>(
      client
        .from("user_course_context")
        .select("*")
        .eq("user_id", uid)
        .eq("course_id", courseId)
        .maybeSingle(),
      "user_course_context",
      "select",
    );
    if (!context) return;
    const current = asRecord(
      context.settings ?? {},
      "user_course_context",
      "settings",
    );
    const next = { ...current } as Record<string, Json>;
    if (patch.title !== undefined) next.title = patch.title;
    if (patch.color !== undefined) next.color = patch.color;
    if (patch.order !== undefined) next.order = patch.order;
    await run(
      client
        .from("user_course_context")
        .update({
          settings: toJsonValue(next, "settings"),
          updated_at: msToIso(now()),
        })
        .eq("user_id", uid)
        .eq("course_id", courseId),
      "user_course_context",
      "update",
    );
  }

  async function deleteCourse(
    courseId: string,
    optionsIn: { keepLibrary?: boolean } = {},
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    const timestamp = msToIso(at);
    await run(
      client
        .from("user_course_context")
        .delete()
        .eq("user_id", uid)
        .eq("course_id", courseId),
      "user_course_context",
      "delete",
    );
    if (optionsIn.keepLibrary) return;

    // Soft-delete the learner's rows tied to the course. There is no client
    // transaction over HTTP: each statement is user-scoped, and a partial
    // failure is visible to the caller (retry is safe because deleted_at is
    // set with `.is("deleted_at", null)`).
    for (const table of ["notes", "sources", "papers"] as const) {
      await run(
        client
          .from(table)
          .update({ deleted_at: timestamp, updated_at: timestamp })
          .eq("user_id", uid)
          .eq("course_id", courseId)
          .is("deleted_at", null),
        table,
        "update",
      );
    }

    // questions have no course_id column; reach them through papers.
    const papers = await runArray<PaperRow>(
      client
        .from("papers")
        .select("id")
        .eq("user_id", uid)
        .eq("course_id", courseId),
      "papers",
      "select",
    );
    const paperIds = papers.map((row) => rowId(row, "papers"));
    if (paperIds.length) {
      await run(
        client
          .from("questions")
          .update({ deleted_at: timestamp, updated_at: timestamp })
          .eq("user_id", uid)
          .in("paper_id", paperIds)
          .is("deleted_at", null),
        "questions",
        "update",
      );
    }

    // cards store courseId in content JSONB, so filter then update by id.
    const cardRows = await runArray<Record<string, unknown>>(
      client
        .from("cards")
        .select("id, content")
        .eq("user_id", uid)
        .is("deleted_at", null),
      "cards",
      "select",
    );
    const cardIds = cardRows
      .filter((row) => {
        const content = asRecord(row.content, "cards", "content");
        return content.courseId === courseId;
      })
      .map((row) => rowId(row, "cards"));
    if (cardIds.length) {
      await run(
        client
          .from("cards")
          .update({ deleted_at: timestamp, updated_at: timestamp })
          .eq("user_id", uid)
          .in("id", cardIds),
        "cards",
        "update",
      );
    }
  }

  async function linkedVersionIds(courseId: string): Promise<string[]> {
    const rows = await runArray<CourseSyllabusRow>(
      client
        .from("course_syllabus")
        .select("syllabus_version_id")
        .eq("course_id", courseId),
      "course_syllabus",
      "select",
    );
    return rows.map((row) => {
      const record = asRecord(row, "course_syllabus", "row");
      const id = record.syllabus_version_id;
      if (typeof id !== "string" || !id) {
        throw malformedRow("course_syllabus", '"syllabus_version_id" is required.');
      }
      return id;
    });
  }

  async function listSyllabusForCourse(
    courseId: string,
    cohortYear?: number | string | null,
  ): Promise<{
    modules: SyllabusModule[];
    points: ContentPoint[];
    progress: Progress[];
  }> {
    const versionIds = await linkedVersionIds(courseId);
    if (!versionIds.length) return { modules: [], points: [], progress: [] };

    let selectedVersionIds = versionIds;
    if (cohortYear !== undefined && cohortYear !== null && cohortYear !== "") {
      const cohort = Number(cohortYear);
      if (Number.isFinite(cohort)) {
        const versions = await runArray<Record<string, unknown>>(
          client
            .from("syllabus_versions")
            .select("id, first_hsc_year, last_hsc_year")
            .in("id", versionIds),
          "syllabus_versions",
          "select",
        );
        const matching = versions.filter((row) => {
          const first = row.first_hsc_year;
          const last = row.last_hsc_year;
          if (typeof first !== "number") return false;
          if (cohort < first) return false;
          if (typeof last === "number" && cohort > last) return false;
          return true;
        });
        if (matching.length) {
          selectedVersionIds = matching.map((row) => rowId(row, "syllabus_versions"));
        }
      }
    }

    const moduleRows = await runArray<Record<string, unknown>>(
      client
        .from("syllabus_modules")
        .select("*")
        .in("syllabus_version_id", selectedVersionIds)
        .order("sort_order", { ascending: true }),
      "syllabus_modules",
      "select",
    );
    const modules = moduleRows
      .map((row) => mapSyllabusModuleRow(row))
      .sort((a, b) => a.order - b.order);

    const progressRows = await runArray<ProgressRow>(
      client
        .from("progress")
        .select("*")
        .eq("user_id", uid)
        .eq("course_id", courseId),
      "progress",
      "select",
    );
    const progress = progressRows.map((row) =>
      mapProgressRow(row as unknown as Record<string, unknown>),
    );

    if (!modules.length) return { modules: [], points: [], progress };

    const moduleIds = modules.map((moduleEntry) => moduleEntry.id);
    const catalogTopics = await runArray<Record<string, unknown>>(
      client
        .from("topics")
        .select("*")
        .in("syllabus_module_id", moduleIds)
        .order("sort_order", { ascending: true }),
      "topics",
      "select",
    );
    if (!catalogTopics.length) return { modules, points: [], progress };

    const topicModule = new Map<string, string>();
    for (const topic of catalogTopics) {
      const topicId = rowId(topic, "topics");
      const moduleId = topic.syllabus_module_id;
      if (typeof moduleId !== "string") {
        throw malformedRow("topics", '"syllabus_module_id" is required.');
      }
      topicModule.set(topicId, moduleId);
    }
    const pointRows = await runArray<Record<string, unknown>>(
      client
        .from("content_points")
        .select("*")
        .in("topic_id", [...topicModule.keys()])
        .order("sort_order", { ascending: true }),
      "content_points",
      "select",
    );
    const points = pointRows
      .map((row) => {
        const topicId = row.topic_id;
        if (typeof topicId !== "string") {
          throw malformedRow("content_points", '"topic_id" is required.');
        }
        return mapContentPointRow(row, topicModule.get(topicId) ?? topicId);
      })
      .sort((a, b) => a.order - b.order);

    return { modules, points, progress };
  }

  function isTopicStateValue(value: unknown): value is TopicState {
    return (
      value === "untouched" || value === "studied" || value === "revised"
    );
  }

  function asSettingsObject(value: Json | undefined): Record<string, Json> {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return value as Record<string, Json>;
  }

  function parseStoredTopic(
    value: unknown,
    fallbackCourseId?: string,
  ): Topic | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const record = value as Record<string, unknown>;
    if (typeof record.id !== "string" || !record.id) return null;
    if (typeof record.title !== "string") return null;
    const courseId =
      typeof record.courseId === "string" && record.courseId
        ? record.courseId
        : fallbackCourseId;
    if (!courseId) return null;
    const createdAt =
      typeof record.createdAt === "number" && Number.isFinite(record.createdAt)
        ? record.createdAt
        : 0;
    const updatedAt =
      typeof record.updatedAt === "number" && Number.isFinite(record.updatedAt)
        ? record.updatedAt
        : createdAt;
    return {
      id: record.id,
      courseId,
      moduleId: typeof record.moduleId === "string" ? record.moduleId : null,
      title: record.title,
      summary: typeof record.summary === "string" ? record.summary : "",
      order:
        typeof record.order === "number" && Number.isFinite(record.order)
          ? record.order
          : 0,
      state: isTopicStateValue(record.state) ? record.state : "untouched",
      archivedAt:
        typeof record.archivedAt === "number" &&
        Number.isFinite(record.archivedAt)
          ? record.archivedAt
          : null,
      createdAt,
      updatedAt,
      deletedAt:
        typeof record.deletedAt === "number" &&
        Number.isFinite(record.deletedAt)
          ? record.deletedAt
          : null,
    };
  }

  function parseCustomTopics(
    settings: Record<string, Json>,
  ): Record<string, Topic[]> {
    const raw = asSettingsObject(settings.customTopicsByCourse);
    const out: Record<string, Topic[]> = {};
    for (const [courseId, value] of Object.entries(raw)) {
      if (!Array.isArray(value)) continue;
      const topics: Topic[] = [];
      for (const entry of value) {
        const topic = parseStoredTopic(entry, courseId);
        if (topic) topics.push(topic);
      }
      out[courseId] = topics;
    }
    return out;
  }

  type TopicOverride = {
    title?: string;
    summary?: string;
    order?: number;
    state?: TopicState;
    archivedAt?: number | null;
  };

  function parseTopicOverride(value: unknown): TopicOverride | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const record = value as Record<string, unknown>;
    const out: TopicOverride = {};
    if (typeof record.title === "string") out.title = record.title;
    if (typeof record.summary === "string") out.summary = record.summary;
    if (typeof record.order === "number" && Number.isFinite(record.order)) {
      out.order = record.order;
    }
    if (isTopicStateValue(record.state)) out.state = record.state;
    if (record.archivedAt === null) {
      out.archivedAt = null;
    } else if (
      typeof record.archivedAt === "number" &&
      Number.isFinite(record.archivedAt)
    ) {
      out.archivedAt = record.archivedAt;
    }
    return out;
  }

  function parseTopicOverrides(
    settings: Record<string, Json>,
  ): Record<string, TopicOverride> {
    const raw = asSettingsObject(settings.topicOverrides);
    const out: Record<string, TopicOverride> = {};
    for (const [topicId, value] of Object.entries(raw)) {
      const override = parseTopicOverride(value);
      if (override) out[topicId] = override;
    }
    return out;
  }

  async function listTopics(
    courseId: string,
    optionsIn: { includeArchived?: boolean } = {},
  ): Promise<Topic[]> {
    const versionIds = await linkedVersionIds(courseId);
    const moduleRows = versionIds.length
      ? await runArray<Record<string, unknown>>(
          client
            .from("syllabus_modules")
            .select("id")
            .in("syllabus_version_id", versionIds),
          "syllabus_modules",
          "select",
        )
      : [];
    const moduleIds = moduleRows.map((row) => rowId(row, "syllabus_modules"));
    const catalogTopics = moduleIds.length
      ? await runArray<Record<string, unknown>>(
          client
            .from("topics")
            .select("*")
            .in("syllabus_module_id", moduleIds)
            .order("sort_order", { ascending: true }),
          "topics",
          "select",
        )
      : [];
    const topicIds = catalogTopics.map((row) => rowId(row, "topics"));

    const [pointRows, progressRows, settingsRow] = await Promise.all([
      topicIds.length
        ? runArray<Record<string, unknown>>(
            client
              .from("content_points")
              .select("id, topic_id")
              .in("topic_id", topicIds),
            "content_points",
            "select",
          )
        : Promise.resolve([] as Record<string, unknown>[]),
      runArray<ProgressRow>(
        client
          .from("progress")
          .select("*")
          .eq("user_id", uid)
          .eq("course_id", courseId),
        "progress",
        "select",
      ),
      readSettingsRow(),
    ]);

    const coveredPoints = new Set<string>();
    for (const row of progressRows) {
      const mapped = mapProgressRow(row as unknown as Record<string, unknown>);
      if (mapped.coveredAt !== null) coveredPoints.add(mapped.contentPointId);
    }
    const pointsByTopic = new Map<string, string[]>();
    for (const row of pointRows) {
      const id = rowId(row, "content_points");
      const topicId = row.topic_id;
      if (typeof topicId !== "string") continue;
      const list = pointsByTopic.get(topicId) ?? [];
      list.push(id);
      pointsByTopic.set(topicId, list);
    }
    const settings = parseSettingsRecord(settingsRow);
    const topicStates = asSettingsObject(settings.topicStates);
    const topicOverrides = parseTopicOverrides(settings);
    const customTopics = (parseCustomTopics(settings)[courseId] ?? []).filter(
      (topic) => topic.deletedAt === null,
    );

    const catalogMapped = catalogTopics.map((row) => {
      const id = rowId(row, "topics");
      const points = pointsByTopic.get(id) ?? [];
      const covered = points.some((pointId) => coveredPoints.has(pointId));
      const override = topicOverrides[id];
      const overrideState = topicStates[id] ?? override?.state;
      const state: TopicState = isTopicStateValue(overrideState)
        ? overrideState
        : covered
          ? "studied"
          : "untouched";
      const base = mapTopicCatalogRow(row, courseId, state);
      if (!override) return base;
      return {
        ...base,
        title: override.title !== undefined ? override.title : base.title,
        summary:
          override.summary !== undefined ? override.summary : base.summary,
        order: override.order !== undefined ? override.order : base.order,
        archivedAt:
          override.archivedAt !== undefined
            ? override.archivedAt
            : base.archivedAt,
      };
    });

    return [...catalogMapped, ...customTopics]
      .filter(
        (topic) => optionsIn.includeArchived || topic.archivedAt === null,
      )
      .sort(
        (a, b) => a.order - b.order || a.title.localeCompare(b.title),
      );
  }

  async function getTopic(topicId: string): Promise<Topic | null> {
    if (!topicId) return null;
    const settingsRow = await readSettingsRow();
    const settings = parseSettingsRecord(settingsRow);
    const custom = parseCustomTopics(settings);
    for (const topics of Object.values(custom)) {
      const match = topics.find((topic) => topic.id === topicId);
      if (match) return match.deletedAt === null ? match : null;
    }

    const topicRow = await runMaybe<Record<string, unknown>>(
      client.from("topics").select("*").eq("id", topicId).maybeSingle(),
      "topics",
      "select",
    );
    if (!topicRow) return null;
    const record = asRecord(topicRow, "topics", "row");
    const moduleId = record.syllabus_module_id;
    if (typeof moduleId !== "string" || !moduleId) return null;
    const moduleRow = await runMaybe<Record<string, unknown>>(
      client
        .from("syllabus_modules")
        .select("*")
        .eq("id", moduleId)
        .maybeSingle(),
      "syllabus_modules",
      "select",
    );
    if (!moduleRow) return null;
    const moduleRecord = asRecord(moduleRow, "syllabus_modules", "row");
    const versionId = moduleRecord.syllabus_version_id;
    if (typeof versionId !== "string" || !versionId) return null;
    const links = await runArray<CourseSyllabusRow>(
      client
        .from("course_syllabus")
        .select("course_id")
        .eq("syllabus_version_id", versionId)
        .limit(1),
      "course_syllabus",
      "select",
    );
    const firstLink = links[0] as unknown as Record<string, unknown> | undefined;
    const courseId = firstLink?.course_id;
    if (typeof courseId !== "string" || !courseId) return null;
    const topics = await listTopics(courseId, { includeArchived: true });
    return topics.find((topic) => topic.id === topicId) ?? null;
  }

  async function createTopic(
    input: {
      courseId: string;
      title: string;
      summary?: string;
      moduleId?: string | null;
    },
    now: Clock = systemClock,
  ): Promise<Topic> {
    if (!input.courseId) throw invalidInput("A course is required for a topic.");
    const at = now();
    const siblings = await listTopics(input.courseId, { includeArchived: true });
    const topic: Topic = {
      id: newId(() => at),
      courseId: input.courseId,
      moduleId: input.moduleId ?? null,
      title: input.title,
      summary: input.summary ?? "",
      order: siblings.length,
      state: "untouched",
      archivedAt: null,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    };
    const existing = await readSettingsRow();
    const settings = parseSettingsRecord(existing);
    const custom = parseCustomTopics(settings);
    const next = {
      ...custom,
      [input.courseId]: [...(custom[input.courseId] ?? []), topic],
    };
    await writeSettings(
      {
        ...settings,
        customTopicsByCourse: toJsonValue(next, "customTopicsByCourse"),
      },
      existing,
      at,
    );
    return topic;
  }

  async function updateTopic(
    topicId: string,
    patch: Partial<
      Pick<Topic, "title" | "summary" | "order" | "state" | "archivedAt">
    >,
    now: Clock = systemClock,
  ): Promise<void> {
    if (!topicId) throw invalidInput("Topic id is required.");
    if (patch.state !== undefined && !isTopicStateValue(patch.state)) {
      throw invalidInput("Unknown topic state.");
    }
    const at = now();
    const existing = await readSettingsRow();
    const settings = parseSettingsRecord(existing);
    const custom = parseCustomTopics(settings);
    for (const [courseId, topics] of Object.entries(custom)) {
      const index = topics.findIndex((topic) => topic.id === topicId);
      if (index < 0) continue;
      const current = topics[index]!;
      const updated: Topic = {
        ...current,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.summary !== undefined ? { summary: patch.summary } : {}),
        ...(patch.order !== undefined ? { order: patch.order } : {}),
        ...(patch.state !== undefined ? { state: patch.state } : {}),
        ...(patch.archivedAt !== undefined
          ? { archivedAt: patch.archivedAt }
          : {}),
        updatedAt: at,
      };
      const nextTopics = [...topics];
      nextTopics[index] = updated;
      const nextCustom = { ...custom, [courseId]: nextTopics };
      await writeSettings(
        {
          ...settings,
          customTopicsByCourse: toJsonValue(nextCustom, "customTopicsByCourse"),
        },
        existing,
        at,
      );
      return;
    }

    const overrides = parseTopicOverrides(settings);
    const currentOverride = overrides[topicId] ?? {};
    const nextOverride: TopicOverride = { ...currentOverride };
    if (patch.title !== undefined) nextOverride.title = patch.title;
    if (patch.summary !== undefined) nextOverride.summary = patch.summary;
    if (patch.order !== undefined) nextOverride.order = patch.order;
    if (patch.archivedAt !== undefined) {
      nextOverride.archivedAt = patch.archivedAt;
    }
    overrides[topicId] = nextOverride;

    const topicStates = asSettingsObject(settings.topicStates);
    if (patch.state !== undefined) topicStates[topicId] = patch.state;

    const nextSettings: Record<string, Json> = {
      ...settings,
      topicOverrides: toJsonValue(overrides, "topicOverrides"),
    };
    if (patch.state !== undefined) {
      nextSettings.topicStates = toJsonValue(topicStates, "topicStates");
    }
    await writeSettings(nextSettings, existing, at);
  }

  async function archiveTopic(
    topicId: string,
    now: Clock = systemClock,
  ): Promise<void> {
    await updateTopic(topicId, { archivedAt: now() }, now);
  }

  async function restoreTopic(
    topicId: string,
    now: Clock = systemClock,
  ): Promise<void> {
    await updateTopic(topicId, { archivedAt: null }, now);
  }

  async function setTopicState(
    topicId: string,
    state: TopicState,
    now: Clock = systemClock,
  ): Promise<void> {
    if (!topicId) throw invalidInput("Topic id is required.");
    if (!isTopicStateValue(state)) {
      throw invalidInput("Unknown topic state.");
    }
    const existing = await readSettingsRow();
    const settings = parseSettingsRecord(existing);
    const custom = parseCustomTopics(settings);
    const at = now();
    for (const [courseId, topics] of Object.entries(custom)) {
      const index = topics.findIndex((topic) => topic.id === topicId);
      if (index < 0) continue;
      const nextTopics = [...topics];
      nextTopics[index] = { ...topics[index]!, state, updatedAt: at };
      await writeSettings(
        {
          ...settings,
          customTopicsByCourse: toJsonValue(
            { ...custom, [courseId]: nextTopics },
            "customTopicsByCourse",
          ),
        },
        existing,
        at,
      );
      return;
    }
    const current = asSettingsObject(settings.topicStates);
    const next = {
      ...settings,
      topicStates: { ...current, [topicId]: state },
    };
    await writeSettings(next, existing, at);
  }

  async function markContentPointCovered(
    courseId: string,
    contentPointId: string,
    covered: boolean,
    now: Clock = systemClock,
  ): Promise<void> {
    if (!courseId || !contentPointId) {
      throw invalidInput("Course and content point ids are required.");
    }
    const at = now();
    const existing = await runMaybe<ProgressRow>(
      client
        .from("progress")
        .select("*")
        .eq("user_id", uid)
        .eq("course_id", courseId)
        .eq("content_point_id", contentPointId)
        .maybeSingle(),
      "progress",
      "select",
    );
    const state = covered ? "covered" : "not_started";
    const mastery = covered ? 1 : 0;
    const lastReviewed = covered ? msToIso(at) : null;
    if (existing) {
      await run(
        client
          .from("progress")
          .update({
            state,
            mastery,
            last_reviewed_at: lastReviewed,
            updated_at: msToIso(at),
          })
          .eq("user_id", uid)
          .eq("id", rowId(existing, "progress")),
        "progress",
        "update",
      );
      return;
    }
    await run(
      client.from("progress").insert({
        id: newId(() => at),
        user_id: uid,
        course_id: courseId,
        content_point_id: contentPointId,
        state,
        mastery,
        last_reviewed_at: lastReviewed,
        created_at: msToIso(at),
        updated_at: msToIso(at),
      }),
      "progress",
      "insert",
    );
  }

  async function listSyllabusVersions(): Promise<SyllabusVersion[]> {
    const rows = await runArray<Record<string, unknown>>(
      client
        .from("syllabus_versions")
        .select("*")
        .order("year", { ascending: true }),
      "syllabus_versions",
      "select",
    );
    return rows.map((row) => mapSyllabusVersionRow(row));
  }

  // ── Notes ─────────────────────────────────────────────────────────────

  async function listNotes(): Promise<Note[]> {
    const rows = await runArray<NoteRow>(
      client
        .from("notes")
        .select("*")
        .eq("user_id", uid)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false }),
      "notes",
      "select",
    );
    return rows
      .map((row) => mapNoteRow(row))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async function listNotesForCourse(courseId: string): Promise<Note[]> {
    const rows = await runArray<NoteRow>(
      client
        .from("notes")
        .select("*")
        .eq("user_id", uid)
        .eq("course_id", courseId)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false }),
      "notes",
      "select",
    );
    return rows
      .map((row) => mapNoteRow(row))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async function getNote(noteId: string): Promise<Note | null> {
    const row = await runMaybe<NoteRow>(
      client
        .from("notes")
        .select("*")
        .eq("user_id", uid)
        .eq("id", noteId)
        .is("deleted_at", null)
        .maybeSingle(),
      "notes",
      "select",
    );
    return row ? mapNoteRow(row) : null;
  }

  async function createNote(
    input: { courseId: string; topicId?: string | null; title?: string; text?: string },
    now: Clock = systemClock,
  ): Promise<Note> {
    if (!input.courseId) throw invalidInput("A course is required for a note.");
    const at = now();
    const blocks = plainTextToBlocks(input.text ?? "");
    const row: NoteRow = {
      id: newId(() => at),
      user_id: uid,
      course_id: input.courseId,
      topic_id: input.topicId ?? null,
      title: input.title?.trim() || "Untitled note",
      blocks: toJsonValue(blocks, "blocks"),
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    };
    await run(client.from("notes").insert(row), "notes", "insert");
    return mapNoteRow(row);
  }

  async function saveNote(
    note: Pick<Note, "id"> & { title?: string; blocks?: NoteBlock[] },
    now: Clock = systemClock,
  ): Promise<Note | null> {
    const existing = await getNote(note.id);
    if (!existing) return null;
    const blocks = note.blocks ?? existing.blocks;
    const plainText = blocksToPlainText(blocks);
    const title = note.title?.trim() || existing.title;
    const at = now();
    const updated: Note = {
      ...existing,
      title,
      blocks,
      plainText,
      wordCount: countWords(plainText),
      updatedAt: at,
    };
    if (
      updated.title === existing.title &&
      updated.plainText === existing.plainText &&
      JSON.stringify(updated.blocks) === JSON.stringify(existing.blocks)
    ) {
      return existing;
    }

    await run(
      client
        .from("notes")
        .update({
          title,
          blocks: toJsonValue(blocks, "blocks"),
          updated_at: msToIso(at),
        })
        .eq("user_id", uid)
        .eq("id", existing.id),
      "notes",
      "update",
    );

    // Snapshot the prior content, then prune to the 20 newest revisions. These
    // are separate HTTP calls (no client transaction); pruning is user-scoped
    // and idempotent, and a failed prune keeps extra revisions rather than
    // losing data.
    const revision: NoteRevisionRow = {
      id: newId(() => at),
      note_id: existing.id,
      user_id: uid,
      title: existing.title,
      blocks: toJsonValue(existing.blocks, "blocks"),
      created_at: msToIso(existing.updatedAt),
    };
    await run(
      client.from("note_revisions").insert(revision),
      "note_revisions",
      "insert",
    );
    const revisions = await runArray<Record<string, unknown>>(
      client
        .from("note_revisions")
        .select("id, created_at")
        .eq("user_id", uid)
        .eq("note_id", existing.id)
        .order("created_at", { ascending: false }),
      "note_revisions",
      "select",
    );
    const stale = revisions.slice(20).map((row) => rowId(row, "note_revisions"));
    if (stale.length) {
      await run(
        client
          .from("note_revisions")
          .delete()
          .eq("user_id", uid)
          .in("id", stale),
        "note_revisions",
        "delete",
      );
    }
    return updated;
  }

  async function deleteNote(noteId: string, now: Clock = systemClock): Promise<void> {
    const at = now();
    await run(
      client
        .from("notes")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", noteId),
      "notes",
      "update",
    );
  }

  // ── Sources / chunks ──────────────────────────────────────────────────

  async function listSources(courseId?: string): Promise<Source[]> {
    const builder = client
      .from("sources")
      .select("*")
      .eq("user_id", uid)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    const rows = await runArray<SourceRow>(
      courseId ? builder.eq("course_id", courseId) : builder,
      "sources",
      "select",
    );
    return rows
      .map((row) => mapSourceRow(row))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async function getSource(sourceId: string): Promise<Source | null> {
    const row = await runMaybe<SourceRow>(
      client
        .from("sources")
        .select("*")
        .eq("user_id", uid)
        .eq("id", sourceId)
        .is("deleted_at", null)
        .maybeSingle(),
      "sources",
      "select",
    );
    return row ? mapSourceRow(row) : null;
  }

  async function getChunk(chunkId: string): Promise<Chunk | null> {
    if (!chunkId) return null;
    const row = await runMaybe<ChunkRow>(
      client
        .from("chunks")
        .select("*")
        .eq("user_id", uid)
        .eq("id", chunkId)
        .maybeSingle(),
      "chunks",
      "select",
    );
    return row ? mapChunkRow(row) : null;
  }

  async function addSource(
    input: HostedAddSourceInput,
    now: Clock = systemClock,
  ): Promise<{ source: Source; chunks: Chunk[]; duplicate: boolean }> {
    if (!input.courseId) throw invalidInput("A course is required for a source.");
    const at = now();
    const hostedKind = domainKindToHostedKind(input.kind);
    const hash = contentHash(input.text);
    const sourceId = newId(() => at);
    const metadata = {
      originalName: input.originalName ?? null,
      blobId: input.blobId ?? null,
      text: input.text,
      pageAnchors: input.pageAnchors ?? [],
      pageCount: input.pageCount ?? 0,
      contentHash: hash,
      originalKind: input.kind,
    };
    const sourceRow: SourceRow = {
      id: sourceId,
      user_id: uid,
      course_id: input.courseId,
      topic_id: input.topicId ?? null,
      kind: hostedKind,
      title: input.title.trim() || "Untitled source",
      url: input.url ?? null,
      storage_path: null,
      metadata: toJsonValue(metadata, "metadata"),
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    };
    const chunkInputs =
      input.chunks && input.chunks.length
        ? input.chunks
        : chunkText(input.text, input.pageAnchors ?? []);
    const chunks: Chunk[] = chunkInputs.map((chunk, ordinal) => ({
      id: newId(() => at),
      sourceId,
      ordinal,
      text: chunk.text,
      page: chunk.page,
      createdAt: at,
    }));
    const chunkRows: ChunkRow[] = chunks.map((chunk) => ({
      id: chunk.id,
      user_id: uid,
      source_id: sourceId,
      content: chunk.text,
      chunk_index: chunk.ordinal,
      token_count: countWords(chunk.text),
      metadata: toJsonValue({ page: chunk.page }, "metadata"),
      created_at: msToIso(at),
      updated_at: msToIso(at),
    }));

    await run(client.from("sources").insert(sourceRow), "sources", "insert");
    // Chunks are inserted in one bulk call. Without a server RPC the source
    // insert and chunk insert are two HTTP requests; a chunk failure is
    // surfaced to the caller rather than silently swallowed.
    if (chunkRows.length) {
      await run(client.from("chunks").insert(chunkRows), "chunks", "insert");
    }
    return { source: mapSourceRow(sourceRow), chunks, duplicate: false };
  }

  async function listChunks(sourceId: string): Promise<Chunk[]> {
    const rows = await runArray<ChunkRow>(
      client
        .from("chunks")
        .select("*")
        .eq("user_id", uid)
        .eq("source_id", sourceId)
        .order("chunk_index", { ascending: true }),
      "chunks",
      "select",
    );
    return rows.map((row) => mapChunkRow(row));
  }

  async function deleteSource(sourceId: string, now: Clock = systemClock): Promise<void> {
    const at = now();
    await run(
      client
        .from("sources")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", sourceId),
      "sources",
      "update",
    );
  }

  // ── Papers / questions / answers ──────────────────────────────────────

  async function listPapers(courseId?: string): Promise<Paper[]> {
    const builder = client
      .from("papers")
      .select("*")
      .eq("user_id", uid)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    const rows = await runArray<PaperRow>(
      courseId ? builder.eq("course_id", courseId) : builder,
      "papers",
      "select",
    );
    return rows
      .map((row) => mapPaperRow(row))
      .sort((a, b) => b.importedAt - a.importedAt);
  }

  async function getPaper(paperId: string): Promise<Paper | null> {
    const row = await runMaybe<PaperRow>(
      client
        .from("papers")
        .select("*")
        .eq("user_id", uid)
        .eq("id", paperId)
        .is("deleted_at", null)
        .maybeSingle(),
      "papers",
      "select",
    );
    return row ? mapPaperRow(row) : null;
  }

  async function addPaper(
    input: {
      courseId: string;
      title: string;
      year?: number | null;
      sourceId?: string | null;
      pageCount?: number;
    },
    now: Clock = systemClock,
  ): Promise<Paper> {
    if (!input.courseId) throw invalidInput("A course is required for a paper.");
    const at = now();
    const row: PaperRow = {
      id: newId(() => at),
      user_id: uid,
      course_id: input.courseId,
      source_id: input.sourceId ?? null,
      kind: "paper",
      title: input.title.trim() || "Untitled paper",
      structure: toJsonValue(
        {
          year: input.year ?? null,
          pageCount: input.pageCount ?? 0,
          importedAt: at,
        },
        "structure",
      ),
      duration_minutes: null,
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    };
    await run(client.from("papers").insert(row), "papers", "insert");
    return mapPaperRow(row);
  }

  async function deletePaper(paperId: string, now: Clock = systemClock): Promise<void> {
    const at = now();
    await run(
      client
        .from("papers")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", paperId),
      "papers",
      "update",
    );
  }

  async function questionCourseMap(paperIds: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(paperIds)];
    const map = new Map<string, string>();
    if (!unique.length) return map;
    const rows = await runArray<Record<string, unknown>>(
      client
        .from("papers")
        .select("id, course_id")
        .eq("user_id", uid)
        .in("id", unique),
      "papers",
      "select",
    );
    for (const row of rows) {
      const id = rowId(row, "papers");
      const courseId = row.course_id;
      map.set(id, typeof courseId === "string" ? courseId : "");
    }
    return map;
  }

  async function listQuestions(
    filter: {
      courseId?: string | null;
      topicId?: string | null;
      paperId?: string | null;
    } = {},
  ): Promise<Question[]> {
    let builder = client
      .from("questions")
      .select("*")
      .eq("user_id", uid)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (filter.paperId) builder = builder.eq("paper_id", filter.paperId);
    if (filter.topicId) builder = builder.eq("topic_id", filter.topicId);
    const rows = await runArray<QuestionRow>(builder, "questions", "select");
    if (!rows.length) return [];
    const paperIds = rows
      .map((row) => asRecord(row, "questions", "row").paper_id)
      .filter((value): value is string => typeof value === "string");
    const courseByPaper = await questionCourseMap(paperIds);
    let questions = rows.map((row) => {
      const record = asRecord(row, "questions", "row");
      const paperId = typeof record.paper_id === "string" ? record.paper_id : "";
      return mapQuestionRow(row, courseByPaper.get(paperId) ?? "");
    });
    if (filter.courseId) {
      questions = questions.filter((question) => question.courseId === filter.courseId);
    }
    return questions.sort((a, b) => b.createdAt - a.createdAt);
  }

  async function getQuestion(questionId: string): Promise<Question | null> {
    const row = await runMaybe<QuestionRow>(
      client
        .from("questions")
        .select("*")
        .eq("user_id", uid)
        .eq("id", questionId)
        .is("deleted_at", null)
        .maybeSingle(),
      "questions",
      "select",
    );
    if (!row) return null;
    const record = asRecord(row, "questions", "row");
    const paperId = typeof record.paper_id === "string" ? record.paper_id : "";
    let courseId = "";
    if (paperId) {
      const paper = await runMaybe<PaperRow>(
        client
          .from("papers")
          .select("id, course_id")
          .eq("user_id", uid)
          .eq("id", paperId)
          .maybeSingle(),
        "papers",
        "select",
      );
      if (paper) {
        const paperRecord = asRecord(paper, "papers", "row");
        if (typeof paperRecord.course_id === "string") {
          courseId = paperRecord.course_id;
        }
      }
    }
    return mapQuestionRow(row, courseId);
  }

  async function addQuestions(
    inputs: HostedAddQuestionInput[],
    now: Clock = systemClock,
  ): Promise<Question[]> {
    if (!inputs.length) return [];
    const at = now();
    const questions: Question[] = inputs.map((input, index) => {
      if (!input.paperId) {
        throw invalidInput(
          "Hosted questions require a paperId (questions.paper_id is not nullable).",
        );
      }
      const criteria =
        input.criteria ??
        [{ id: newId(() => at), text: "Answers the question", marks: input.marks }];
      const question: Question = {
        id: newId(() => at + index),
        courseId: input.courseId,
        topicId: input.topicId ?? null,
        paperId: input.paperId,
        prompt: input.prompt,
        type: input.type,
        marks: input.marks,
        criteria,
        modelAnswer: input.modelAnswer ?? null,
        origin: input.origin,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      };
      return question;
    });
    const rows = questions.map((question, index) => ({
      id: question.id,
      user_id: uid,
      paper_id: question.paperId,
      topic_id: question.topicId,
      kind: question.type,
      origin: question.origin,
      prompt: question.prompt,
      model_answer: question.modelAnswer,
      criteria: toJsonValue(question.criteria, "criteria"),
      marks: question.marks,
      sort_order: index,
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    }));
    await run(client.from("questions").insert(rows), "questions", "insert");
    return questions;
  }

  async function updateQuestion(
    questionId: string,
    patch: Partial<
      Pick<
        Question,
        "prompt" | "type" | "marks" | "criteria" | "modelAnswer" | "topicId"
      >
    >,
    now: Clock = systemClock,
  ): Promise<void> {
    const update: Record<string, unknown> = { updated_at: msToIso(now()) };
    if (patch.prompt !== undefined) update.prompt = patch.prompt;
    if (patch.type !== undefined) update.kind = patch.type;
    if (patch.marks !== undefined) update.marks = patch.marks;
    if (patch.criteria !== undefined) {
      update.criteria = toJsonValue(patch.criteria, "criteria");
    }
    if (patch.modelAnswer !== undefined) update.model_answer = patch.modelAnswer;
    if (patch.topicId !== undefined) update.topic_id = patch.topicId;
    await run(
      client
        .from("questions")
        .update(update)
        .eq("user_id", uid)
        .eq("id", questionId),
      "questions",
      "update",
    );
  }

  async function deleteQuestion(
    questionId: string,
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    await run(
      client
        .from("questions")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", questionId),
      "questions",
      "update",
    );
  }

  async function recordAnswer(
    input: HostedRecordAnswerInput,
    now: Clock = systemClock,
  ): Promise<Answer> {
    if (!input.questionId) throw invalidInput("A question is required.");
    const at = now();
    const answer: Answer = {
      id: newId(() => at),
      questionId: input.questionId,
      courseId: input.courseId,
      sessionId: input.sessionId ?? null,
      attemptId: input.attemptId ?? null,
      text: input.text,
      wordCount: countWords(input.text),
      seconds: input.seconds ?? 0,
      markedBy: input.markedBy,
      markAwarded: input.markAwarded,
      markTotal: input.markTotal,
      criterionMarks: input.criterionMarks ?? [],
      feedback: input.feedback ?? null,
      errorKinds: input.errorKinds ?? [],
      isEstimate: input.isEstimate ?? false,
      rawResponseId: input.rawResponseId ?? null,
      createdAt: at,
      updatedAt: at,
    };
    const row: AnswerRow = {
      id: answer.id,
      user_id: uid,
      question_id: answer.questionId,
      response: answer.text,
      marks_awarded: answer.markAwarded,
      mark_total: answer.markTotal,
      ai_mark: answer.markedBy === "ai" ? answer.markAwarded : null,
      is_estimate: answer.isEstimate,
      criteria_scores: serializeAnswerExtras(answer),
      error_kinds: answer.errorKinds,
      quoted_answer: answer.feedback?.quoted ?? null,
      next_step: answer.feedback?.nextStep ?? null,
      feedback: answer.feedback?.summary ?? null,
      ai_raw_response_id: answer.rawResponseId,
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    };
    await run(client.from("answers").insert(row), "answers", "insert");
    return mapAnswerRow(row);
  }

  async function createAttemptAnswers(
    inputs: HostedAttemptAnswerInput[],
    now: Clock = systemClock,
  ): Promise<Answer[]> {
    if (!inputs.length) return [];
    for (const input of inputs) {
      if (!input.questionId) throw invalidInput("A question is required.");
    }
    const at = now();
    const answers: Answer[] = inputs.map((input) => ({
      id: newId(() => at),
      questionId: input.questionId,
      courseId: input.courseId,
      sessionId: null,
      attemptId: input.attemptId,
      text: input.text,
      wordCount: countWords(input.text),
      seconds: Math.max(0, Math.round(input.seconds)),
      markedBy: "none",
      markAwarded: null,
      markTotal: input.markTotal,
      criterionMarks: [],
      feedback: null,
      errorKinds: [],
      isEstimate: false,
      rawResponseId: null,
      createdAt: at,
      updatedAt: at,
    }));
    const rows: AnswerRow[] = answers.map((answer) => ({
      id: answer.id,
      user_id: uid,
      question_id: answer.questionId,
      response: answer.text,
      marks_awarded: answer.markAwarded,
      mark_total: answer.markTotal,
      ai_mark: null,
      is_estimate: answer.isEstimate,
      criteria_scores: serializeAnswerExtras(answer),
      error_kinds: answer.errorKinds,
      quoted_answer: null,
      next_step: null,
      feedback: null,
      ai_raw_response_id: null,
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    }));
    await run(client.from("answers").insert(rows), "answers", "insert");
    return rows.map((row) => mapAnswerRow(row));
  }

  async function writeAnswerMarking(
    answerId: string,
    patch: HostedMarkingPatch,
    now: Clock = systemClock,
  ): Promise<void> {
    const existing = await getAnswer(answerId);
    if (!existing) return;
    const at = now();
    const updated: Answer = {
      ...existing,
      markAwarded: patch.markAwarded,
      criterionMarks: patch.criterionMarks,
      feedback: patch.feedback,
      errorKinds: patch.errorKinds,
      markedBy: patch.markedBy,
      isEstimate: patch.isEstimate,
      rawResponseId: patch.rawResponseId,
      updatedAt: at,
    };
    const update: Record<string, unknown> = {
      marks_awarded: updated.markAwarded,
      ai_mark: updated.markedBy === "ai" ? updated.markAwarded : null,
      is_estimate: updated.isEstimate,
      criteria_scores: serializeAnswerExtras(updated),
      error_kinds: updated.errorKinds,
      quoted_answer: updated.feedback?.quoted ?? null,
      next_step: updated.feedback?.nextStep ?? null,
      feedback: updated.feedback?.summary ?? null,
      ai_raw_response_id: updated.rawResponseId,
      updated_at: msToIso(at),
    };
    await run(
      client
        .from("answers")
        .update(update)
        .eq("user_id", uid)
        .eq("id", answerId),
      "answers",
      "update",
    );
  }

  async function getAnswer(answerId: string): Promise<Answer | null> {
    const row = await runMaybe<AnswerRow>(
      client
        .from("answers")
        .select("*")
        .eq("user_id", uid)
        .eq("id", answerId)
        .is("deleted_at", null)
        .maybeSingle(),
      "answers",
      "select",
    );
    return row ? mapAnswerRow(row) : null;
  }

  async function listAnswers(
    filter: {
      courseId?: string | null;
      sessionId?: string | null;
      attemptId?: string | null;
      questionId?: string | null;
    } = {},
  ): Promise<Answer[]> {
    let builder = client
      .from("answers")
      .select("*")
      .eq("user_id", uid)
      .is("deleted_at", null)
      .order("created_at", { ascending: true });
    if (filter.questionId) builder = builder.eq("question_id", filter.questionId);
    const rows = await runArray<AnswerRow>(builder, "answers", "select");
    let answers = rows.map((row) => mapAnswerRow(row));
    if (filter.courseId) {
      answers = answers.filter((answer) => answer.courseId === filter.courseId);
    }
    if (filter.sessionId) {
      answers = answers.filter((answer) => answer.sessionId === filter.sessionId);
    }
    if (filter.attemptId) {
      answers = answers.filter((answer) => answer.attemptId === filter.attemptId);
    }
    if (filter.questionId) {
      answers = answers.filter((answer) => answer.questionId === filter.questionId);
    }
    return answers.sort((a, b) => a.createdAt - b.createdAt);
  }

  async function overrideAnswer(
    answerId: string,
    patch: {
      markAwarded?: number | null;
      errorKinds?: ErrorKind[];
      addErrorKind?: ErrorKind;
      removeErrorKind?: ErrorKind;
    },
    now: Clock = systemClock,
  ): Promise<void> {
    const existing = await getAnswer(answerId);
    if (!existing) return;
    const at = now();
    const kinds = new Set(existing.errorKinds);
    if (patch.errorKinds) {
      kinds.clear();
      patch.errorKinds.forEach((kind) => kinds.add(kind));
    }
    if (patch.addErrorKind) kinds.add(patch.addErrorKind);
    if (patch.removeErrorKind) kinds.delete(patch.removeErrorKind);
    const updated: Answer = {
      ...existing,
      markAwarded:
        patch.markAwarded === undefined ? existing.markAwarded : patch.markAwarded,
      errorKinds: [...kinds],
      updatedAt: at,
    };
    const update: Record<string, unknown> = {
      marks_awarded: updated.markAwarded,
      error_kinds: updated.errorKinds,
      criteria_scores: serializeAnswerExtras(updated),
      updated_at: msToIso(at),
    };
    if (updated.markedBy === "ai") update.ai_mark = updated.markAwarded;
    await run(
      client
        .from("answers")
        .update(update)
        .eq("user_id", uid)
        .eq("id", answerId),
      "answers",
      "update",
    );

    const overrideRows: ErrorOverrideRow[] = [];
    if (patch.addErrorKind) {
      overrideRows.push({
        id: newId(() => at),
        user_id: uid,
        answer_id: answerId,
        error_kind: patch.addErrorKind,
        note: "add",
        created_at: msToIso(at),
        updated_at: msToIso(at),
      });
    }
    if (patch.removeErrorKind) {
      overrideRows.push({
        id: newId(() => at),
        user_id: uid,
        answer_id: answerId,
        error_kind: patch.removeErrorKind,
        note: "remove",
        created_at: msToIso(at),
        updated_at: msToIso(at),
      });
    }
    if (overrideRows.length) {
      await run(
        client.from("error_overrides").insert(overrideRows),
        "error_overrides",
        "insert",
      );
    }
  }

  async function saveAiRawResponse(
    input: { kind: "marking" | "generation" | "tutor"; model: string; text: string },
    now: Clock = systemClock,
  ): Promise<string> {
    if (!options.allowServiceRoleWrites) {
      throw new HostedRepositoryError(
        "forbidden",
        "ai_raw_responses",
        "ai_raw_responses writes require a server-side service-role client; browser clients may only read/delete their own rows.",
      );
    }
    const at = now();
    const id = newId(() => at);
    const row = {
      id,
      user_id: uid,
      ai_run_id: null,
      kind: input.kind,
      raw_output: input.text,
      created_at: msToIso(at),
    };
    await run(
      client.from("ai_raw_responses").insert(row),
      "ai_raw_responses",
      "insert",
    );
    return id;
  }

  // ── Practice / exam / exam dates ──────────────────────────────────────

  async function createPracticeSession(
    input: { courseId: string | null; filter: PracticeFilter; questionIds: string[] },
    now: Clock = systemClock,
  ): Promise<PracticeSession> {
    const at = now();
    const row: PracticeSessionRow = {
      id: newId(() => at),
      user_id: uid,
      paper_id: null,
      mode: "practice",
      state: toJsonValue(
        {
          courseId: input.courseId,
          filter: input.filter,
          questionIds: input.questionIds,
        },
        "state",
      ),
      started_at: msToIso(at),
      completed_at: null,
      created_at: msToIso(at),
      updated_at: msToIso(at),
    };
    await run(
      client.from("practice_sessions").insert(row),
      "practice_sessions",
      "insert",
    );
    return mapPracticeSessionRow(row);
  }

  async function getPracticeSession(sessionId: string): Promise<PracticeSession | null> {
    const row = await runMaybe<PracticeSessionRow>(
      client
        .from("practice_sessions")
        .select("*")
        .eq("user_id", uid)
        .eq("id", sessionId)
        .maybeSingle(),
      "practice_sessions",
      "select",
    );
    return row ? mapPracticeSessionRow(row) : null;
  }

  async function endPracticeSession(
    sessionId: string,
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    await run(
      client
        .from("practice_sessions")
        .update({ completed_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", sessionId),
      "practice_sessions",
      "update",
    );
  }

  async function listPracticeSessions(): Promise<PracticeSession[]> {
    const rows = await runArray<PracticeSessionRow>(
      client
        .from("practice_sessions")
        .select("*")
        .eq("user_id", uid)
        .order("started_at", { ascending: false }),
      "practice_sessions",
      "select",
    );
    return rows
      .map((row) => mapPracticeSessionRow(row))
      .sort((a, b) => b.startedAt - a.startedAt);
  }

  async function startExamAttempt(
    input: {
      paperId: string;
      courseId: string;
      durationMinutes: number;
      markTotal: number;
    },
    now: Clock = systemClock,
  ): Promise<ExamAttempt> {
    if (!input.paperId) throw invalidInput("A paper is required for an exam attempt.");
    const at = now();
    const row: ExamAttemptRow = {
      id: newId(() => at),
      user_id: uid,
      paper_id: input.paperId,
      state: toJsonValue(
        {
          courseId: input.courseId,
          durationMinutes: input.durationMinutes,
          markTotal: input.markTotal,
          markAwarded: null,
          markedBy: "none",
        },
        "state",
      ),
      started_at: msToIso(at),
      submitted_at: null,
      time_spent_seconds: null,
      created_at: msToIso(at),
      updated_at: msToIso(at),
    };
    await run(client.from("exam_attempts").insert(row), "exam_attempts", "insert");
    return mapExamAttemptRow(row);
  }

  async function getExamAttempt(attemptId: string): Promise<ExamAttempt | null> {
    const row = await runMaybe<ExamAttemptRow>(
      client
        .from("exam_attempts")
        .select("*")
        .eq("user_id", uid)
        .eq("id", attemptId)
        .maybeSingle(),
      "exam_attempts",
      "select",
    );
    return row ? mapExamAttemptRow(row) : null;
  }

  async function listExamAttempts(
    filter: { paperId?: string; courseId?: string } = {},
  ): Promise<ExamAttempt[]> {
    let builder = client
      .from("exam_attempts")
      .select("*")
      .eq("user_id", uid)
      .order("started_at", { ascending: false });
    if (filter.paperId) builder = builder.eq("paper_id", filter.paperId);
    const rows = await runArray<ExamAttemptRow>(builder, "exam_attempts", "select");
    let attempts = rows.map((row) => mapExamAttemptRow(row));
    if (filter.courseId) {
      attempts = attempts.filter((attempt) => attempt.courseId === filter.courseId);
    }
    return attempts.sort((a, b) => b.startedAt - a.startedAt);
  }

  async function submitExamAttempt(
    attemptId: string,
    input: { markAwarded: number | null; markedBy: MarkedBy },
    now: Clock = systemClock,
  ): Promise<HostedSubmitAttemptResult> {
    const existing = await runMaybe<ExamAttemptRow>(
      client
        .from("exam_attempts")
        .select("*")
        .eq("user_id", uid)
        .eq("id", attemptId)
        .maybeSingle(),
      "exam_attempts",
      "select",
    );
    if (!existing) return { submitted: false, attempt: null };
    const existingRecord = asRecord(existing, "exam_attempts", "row");
    if (existingRecord.submitted_at !== null && existingRecord.submitted_at !== undefined) {
      return { submitted: false, attempt: mapExamAttemptRow(existing) };
    }
    const at = now();
    const state = asRecord(
      existingRecord.state ?? {},
      "exam_attempts",
      "state",
    );
    const nextState = {
      ...state,
      markAwarded: input.markAwarded,
      markedBy: input.markedBy,
    };
    const startedAt = isoToMs(
      existingRecord.started_at,
      "exam_attempts",
      "started_at",
    );
    const timeSpentSeconds = Math.max(0, Math.round((at - startedAt) / 1000));
    const updated = await runMaybe<ExamAttemptRow>(
      client
        .from("exam_attempts")
        .update({
          submitted_at: msToIso(at),
          state: toJsonValue(nextState, "state"),
          time_spent_seconds: timeSpentSeconds,
          updated_at: msToIso(at),
        })
        .eq("user_id", uid)
        .eq("id", attemptId)
        .is("submitted_at", null)
        .select("*")
        .maybeSingle(),
      "exam_attempts",
      "update",
    );
    if (updated) {
      return { submitted: true, attempt: mapExamAttemptRow(updated) };
    }
    const current = await runMaybe<ExamAttemptRow>(
      client
        .from("exam_attempts")
        .select("*")
        .eq("user_id", uid)
        .eq("id", attemptId)
        .maybeSingle(),
      "exam_attempts",
      "select",
    );
    return {
      submitted: false,
      attempt: current ? mapExamAttemptRow(current) : null,
    };
  }

  async function finishAttemptOnce(
    attemptId: string,
    input: { markAwarded: number | null; markedBy: MarkedBy },
    now: Clock = systemClock,
  ): Promise<boolean> {
    const result = await submitExamAttempt(attemptId, input, now);
    return result.submitted;
  }

  async function listExamDates(): Promise<HostedExamDate[]> {
    const rows = await runArray<Record<string, unknown>>(
      client
        .from("exam_dates")
        .select("*")
        .eq("user_id", uid)
        .is("deleted_at", null)
        .order("exam_at", { ascending: true }),
      "exam_dates",
      "select",
    );
    return rows.map((row) => mapExamDateRow(row));
  }

  async function addExamDate(
    input: { courseId?: string | null; title: string; examAt: number },
    now: Clock = systemClock,
  ): Promise<HostedExamDate> {
    const at = now();
    const row = {
      id: newId(() => at),
      user_id: uid,
      course_id: input.courseId ?? null,
      title: input.title.trim() || "Exam",
      exam_at: msToIso(input.examAt),
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    };
    await run(client.from("exam_dates").insert(row), "exam_dates", "insert");
    return mapExamDateRow(row);
  }

  async function deleteExamDate(
    examDateId: string,
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    await run(
      client
        .from("exam_dates")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", examDateId),
      "exam_dates",
      "update",
    );
  }

  // ── Cards / review ────────────────────────────────────────────────────

  function buildCardRow(card: Card): CardRow {
    const content = {
      courseId: card.courseId,
      front: card.front,
      back: card.back,
      sourceChunkIds: card.sourceChunkIds,
      suspendedAt: card.suspendedAt,
    };
    return {
      id: card.id,
      user_id: uid,
      note_id: null,
      topic_id: card.topicId,
      content: toJsonValue(content, "content"),
      fsrs: toJsonValue(card.fsrs, "fsrs"),
      due: msToIso(card.dueAt),
      created_at: msToIso(card.createdAt),
      updated_at: msToIso(card.updatedAt),
      deleted_at: card.deletedAt === null ? null : msToIso(card.deletedAt),
    };
  }

  async function listCards(courseId?: string): Promise<Card[]> {
    const rows = await runArray<CardRow>(
      client
        .from("cards")
        .select("*")
        .eq("user_id", uid)
        .is("deleted_at", null)
        .order("created_at", { ascending: true }),
      "cards",
      "select",
    );
    const cards = rows.map((row) => mapCardRow(row));
    return courseId
      ? cards.filter((card) => card.courseId === courseId)
      : cards;
  }

  async function getCard(cardId: string): Promise<Card | null> {
    const row = await runMaybe<CardRow>(
      client
        .from("cards")
        .select("*")
        .eq("user_id", uid)
        .eq("id", cardId)
        .maybeSingle(),
      "cards",
      "select",
    );
    if (!row) return null;
    const card = mapCardRow(row);
    return card.deletedAt === null ? card : null;
  }

  async function addCards(
    inputs: Array<{
      courseId: string;
      topicId?: string | null;
      front: string;
      back: string;
      sourceChunkIds?: string[];
    }>,
    now: Clock = systemClock,
  ): Promise<Card[]> {
    if (!inputs.length) return [];
    const at = now();
    const cards: Card[] = inputs.map((input, index) => ({
      id: newId(() => at + index),
      courseId: input.courseId,
      topicId: input.topicId ?? null,
      front: input.front,
      back: input.back,
      sourceChunkIds: input.sourceChunkIds ?? [],
      fsrs: createInitialState(at),
      dueAt: at,
      suspendedAt: null,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    }));
    const rows = cards.map((card) => buildCardRow(card));
    await run(client.from("cards").insert(rows), "cards", "insert");
    return rows.map((row) => mapCardRow(row));
  }

  async function listDueCards(
    optionsIn: { courseId?: string | null; limit?: number; now?: number } = {},
  ): Promise<Card[]> {
    const at = optionsIn.now ?? systemClock();
    const rows = await runArray<CardRow>(
      client
        .from("cards")
        .select("*")
        .eq("user_id", uid)
        .is("deleted_at", null)
        .lte("due", msToIso(at))
        .order("due", { ascending: true }),
      "cards",
      "select",
    );
    const due = rows
      .map((row) => mapCardRow(row))
      .filter((card) => card.deletedAt === null && card.suspendedAt === null)
      .filter((card) => !optionsIn.courseId || card.courseId === optionsIn.courseId)
      .sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id));
    return optionsIn.limit ? due.slice(0, optionsIn.limit) : due;
  }

  async function countDue(now: number = systemClock()): Promise<number> {
    // `suspendedAt` lives in content JSONB because cards has no suspended_at
    // column, so the exact count is computed from the due rows after mapping.
    const rows = await runArray<Record<string, unknown>>(
      client
        .from("cards")
        .select("id, content", { count: "exact" })
        .eq("user_id", uid)
        .is("deleted_at", null)
        .lte("due", msToIso(now)),
      "cards",
      "select",
    );
    let count = 0;
    for (const row of rows) {
      const content = asRecord(row.content, "cards", "content");
      const suspended = content.suspendedAt;
      if (suspended === null || suspended === undefined) count += 1;
      else if (typeof suspended !== "number" || !Number.isFinite(suspended)) {
        throw malformedRow("cards", '"content.suspendedAt" must be a number or null.');
      }
    }
    return count;
  }

  async function reviewCard(
    cardId: string,
    rating: ReviewRating,
    optionsIn: { elapsedMs?: number; now?: number } = {},
  ): Promise<ReviewResult | null> {
    if (rating !== 1 && rating !== 2 && rating !== 3 && rating !== 4) {
      throw invalidInput("Review rating must be 1, 2, 3 or 4.");
    }
    const at = optionsIn.now ?? systemClock();
    const elapsedMs = Math.max(0, Math.round(optionsIn.elapsedMs ?? 0));
    const row = await runMaybe<CardRow>(
      client
        .from("cards")
        .select("*")
        .eq("user_id", uid)
        .eq("id", cardId)
        .is("deleted_at", null)
        .maybeSingle(),
      "cards",
      "select",
    );
    if (!row) return null;
    const card = mapCardRow(row);
    const logId = newId(() => at);
    const scheduled = scheduleHostedReview(card, rating, at, elapsedMs, logId);
    const snapshot = toHostedReviewSnapshot(scheduled.log);
    const resultData = await runRpc("apply_review_log_idempotent", {
      p_user_id: uid,
      p_card_id: cardId,
      p_log_id: logId,
      p_rating: rating,
      p_duration_ms: elapsedMs,
      p_review: {
        ...snapshot,
        reviewed_at: msToIso(at),
        elapsed_ms: elapsedMs,
      },
      p_fsrs: scheduled.card.fsrs,
      p_due: msToIso(scheduled.card.dueAt),
    });
    const result = asRecord(resultData, "review_logs", "rpc result");
    if (
      typeof result.applied !== "boolean" ||
      typeof result.duplicate !== "boolean"
    ) {
      throw malformedRow(
        "review_logs",
        "RPC result must include boolean applied and duplicate.",
      );
    }
    if (result.duplicate || !result.applied) {
      // Idempotent replay: the RPC already applied this log id, so read the
      // authoritative card/log rows instead of writing again.
      const currentRow = await runMaybe<CardRow>(
        client
          .from("cards")
          .select("*")
          .eq("user_id", uid)
          .eq("id", cardId)
          .maybeSingle(),
        "cards",
        "select",
      );
      if (!currentRow) return null;
      const currentCard = mapCardRow(currentRow);
      if (currentCard.deletedAt !== null) return null;
      const logRow = await runMaybe<ReviewLogRow>(
        client
          .from("review_logs")
          .select("*")
          .eq("user_id", uid)
          .eq("id", logId)
          .maybeSingle(),
        "review_logs",
        "select",
      );
      const log = logRow ? mapReviewLogRow(logRow) : scheduled.log;
      return { card: currentCard, log, intervalPreview: scheduled.intervalPreview };
    }
    return scheduled;
  }

  async function applyQueuedReview(
    payload: QueuedReviewReplay,
  ): Promise<AppliedQueuedReview> {
    if (!payload || typeof payload !== "object") {
      throw invalidInput("A queued review payload is required.");
    }
    if (!payload.logId || !payload.cardId) {
      throw invalidInput("Queued review needs a logId and cardId.");
    }
    if (
      payload.rating !== 1 &&
      payload.rating !== 2 &&
      payload.rating !== 3 &&
      payload.rating !== 4
    ) {
      throw invalidInput("Review rating must be 1, 2, 3 or 4.");
    }
    const elapsedMs = Math.max(0, Math.round(payload.elapsedMs ?? 0));
    const resultData = await runRpc("apply_review_log_idempotent", {
      p_user_id: uid,
      p_card_id: payload.cardId,
      p_log_id: payload.logId,
      p_rating: payload.rating,
      p_duration_ms: elapsedMs,
      p_review: {
        ...payload.review,
        reviewed_at: msToIso(payload.reviewedAt),
        elapsed_ms: elapsedMs,
      },
      p_fsrs: payload.fsrs,
      p_due: msToIso(payload.dueAt),
    });
    const result = asRecord(resultData, "review_logs", "rpc result");
    if (
      typeof result.applied !== "boolean" ||
      typeof result.duplicate !== "boolean"
    ) {
      throw malformedRow(
        "review_logs",
        "RPC result must include boolean applied and duplicate.",
      );
    }
    return {
      applied: result.applied,
      duplicate: result.duplicate,
      logId: typeof result.log_id === "string" ? result.log_id : payload.logId,
      cardId: typeof result.card_id === "string" ? result.card_id : payload.cardId,
    };
  }

  async function suspendCard(
    cardId: string,
    suspended: boolean,
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    const row = await runMaybe<CardRow>(
      client
        .from("cards")
        .select("*")
        .eq("user_id", uid)
        .eq("id", cardId)
        .maybeSingle(),
      "cards",
      "select",
    );
    if (!row) return;
    const record = asRecord(row, "cards", "row");
    const content = asRecord(record.content ?? {}, "cards", "content");
    const nextContent = {
      ...content,
      suspendedAt: suspended ? at : null,
    };
    await run(
      client
        .from("cards")
        .update({
          content: toJsonValue(nextContent, "content"),
          updated_at: msToIso(at),
        })
        .eq("user_id", uid)
        .eq("id", cardId),
      "cards",
      "update",
    );
  }

  async function deleteCard(cardId: string, now: Clock = systemClock): Promise<void> {
    const at = now();
    await run(
      client
        .from("cards")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", cardId),
      "cards",
      "update",
    );
  }

  async function listReviewLogs(
    optionsIn: { since?: number; courseId?: string } = {},
  ): Promise<ReviewLog[]> {
    let cardIds: string[] | null = null;
    if (optionsIn.courseId) {
      const cardRows = await runArray<Record<string, unknown>>(
        client.from("cards").select("id, content").eq("user_id", uid),
        "cards",
        "select",
      );
      cardIds = cardRows
        .filter((row) => {
          const content = asRecord(row.content, "cards", "content");
          return content.courseId === optionsIn.courseId;
        })
        .map((row) => rowId(row, "cards"));
      if (!cardIds.length) return [];
    }
    let builder = client
      .from("review_logs")
      .select("*")
      .eq("user_id", uid)
      .order("created_at", { ascending: true });
    if (optionsIn.since !== undefined) {
      builder = builder.gte("created_at", msToIso(optionsIn.since));
    }
    if (cardIds) {
      builder = builder.in("card_id", cardIds);
    }
    const rows = await runArray<ReviewLogRow>(builder, "review_logs", "select");
    return rows.map((row) => mapReviewLogRow(row));
  }

  async function undoReviewGrade(input: {
    cardId: string;
    logId: string;
    priorCard: Card;
    now?: number;
  }): Promise<"restored" | "log-only" | "refused" | "missing"> {
    if (!input.cardId) throw invalidInput("A card id is required.");
    if (!input.logId) throw invalidInput("A review log id is required.");
    const logRow = await runMaybe<ReviewLogRow>(
      client
        .from("review_logs")
        .select("*")
        .eq("user_id", uid)
        .eq("id", input.logId)
        .maybeSingle(),
      "review_logs",
      "select",
    );
    if (!logRow) return "missing";
    const logRecord = asRecord(logRow, "review_logs", "row");
    if (logRecord.card_id !== input.cardId) return "refused";

    const cardLogs = await runArray<Record<string, unknown>>(
      client
        .from("review_logs")
        .select("id, created_at")
        .eq("user_id", uid)
        .eq("card_id", input.cardId)
        .order("created_at", { ascending: false }),
      "review_logs",
      "select",
    );
    let latest: { id: string; reviewedAt: number } | null = null;
    for (const row of cardLogs) {
      const id = rowId(row, "review_logs");
      const reviewedAt = isoToMs(row.created_at, "review_logs", "created_at");
      if (
        latest === null ||
        reviewedAt > latest.reviewedAt ||
        (reviewedAt === latest.reviewedAt && id > latest.id)
      ) {
        latest = { id, reviewedAt };
      }
    }
    if (!latest || latest.id !== input.logId) return "refused";

    await run(
      client
        .from("review_logs")
        .delete()
        .eq("user_id", uid)
        .eq("id", input.logId),
      "review_logs",
      "delete",
    );

    const cardRow = await runMaybe<CardRow>(
      client
        .from("cards")
        .select("*")
        .eq("user_id", uid)
        .eq("id", input.cardId)
        .maybeSingle(),
      "cards",
      "select",
    );
    if (!cardRow) return "log-only";
    const cardRecord = asRecord(cardRow, "cards", "row");
    if (cardRecord.deleted_at !== null && cardRecord.deleted_at !== undefined) {
      return "log-only";
    }

    const existingContent = asRecord(cardRecord.content ?? {}, "cards", "content");
    const content = {
      ...existingContent,
      courseId: input.priorCard.courseId,
      front: input.priorCard.front,
      back: input.priorCard.back,
      sourceChunkIds: input.priorCard.sourceChunkIds,
      suspendedAt: input.priorCard.suspendedAt,
    };
    const at = input.now ?? systemClock();
    await run(
      client
        .from("cards")
        .update({
          content: toJsonValue(content, "content"),
          fsrs: toJsonValue(input.priorCard.fsrs, "fsrs"),
          due: msToIso(input.priorCard.dueAt),
          updated_at: msToIso(at),
        })
        .eq("user_id", uid)
        .eq("id", input.cardId),
      "cards",
      "update",
    );
    return "restored";
  }

  // ── Study / tutor / plan ──────────────────────────────────────────────

  async function recordStudySession(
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
    const minutes = Math.min(
      MINUTES_PER_SESSION_CAP,
      Math.max(0, Math.round(input.minutes)),
    );
    if (minutes <= 0) return;
    const at = now();
    const row: StudySessionRow = {
      id: newId(() => at),
      user_id: uid,
      course_id: input.courseId,
      source: encodeStudySource(input.kind, input.endedReason),
      started_at: msToIso(input.startedAt),
      ended_at: msToIso(input.endedAt),
      duration_seconds: minutes * 60,
      created_at: msToIso(at),
      updated_at: msToIso(at),
    };
    await run(client.from("study_sessions").insert(row), "study_sessions", "insert");
  }

  async function listStudySessions(since = 0): Promise<StudySession[]> {
    const rows = await runArray<StudySessionRow>(
      client
        .from("study_sessions")
        .select("*")
        .eq("user_id", uid)
        .gte("started_at", msToIso(since))
        .order("started_at", { ascending: true }),
      "study_sessions",
      "select",
    );
    return rows.map((row) => mapStudySessionRow(row));
  }

  async function listTutorThreads(): Promise<TutorThread[]> {
    const rows = await runArray<TutorThreadRow>(
      client
        .from("tutor_threads")
        .select("*")
        .eq("user_id", uid)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false }),
      "tutor_threads",
      "select",
    );
    return rows
      .map((row) => mapTutorThreadRow(row))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async function getTutorThread(threadId: string): Promise<TutorThread | null> {
    const row = await runMaybe<TutorThreadRow>(
      client
        .from("tutor_threads")
        .select("*")
        .eq("user_id", uid)
        .eq("id", threadId)
        .is("deleted_at", null)
        .maybeSingle(),
      "tutor_threads",
      "select",
    );
    return row ? mapTutorThreadRow(row) : null;
  }

  async function createTutorThread(
    input: { courseId: string; topicId?: string | null; title: string; mode: TutorMode },
    now: Clock = systemClock,
  ): Promise<TutorThread> {
    const at = now();
    const row: TutorThreadRow = {
      id: newId(() => at),
      user_id: uid,
      course_id: input.courseId,
      title: input.title.trim() || "New thread",
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    };
    await run(client.from("tutor_threads").insert(row), "tutor_threads", "insert");
    return mapTutorThreadRow(row);
  }

  async function updateTutorThread(
    threadId: string,
    patch: Partial<Pick<TutorThread, "title" | "mode" | "topicId">>,
    now: Clock = systemClock,
  ): Promise<void> {
    // Hosted tutor_threads only has title/updated_at among the patchable
    // domain fields; topicId/mode are not columns (documented gap).
    const update: Record<string, unknown> = { updated_at: msToIso(now()) };
    if (patch.title !== undefined) update.title = patch.title;
    await run(
      client
        .from("tutor_threads")
        .update(update)
        .eq("user_id", uid)
        .eq("id", threadId),
      "tutor_threads",
      "update",
    );
  }

  async function deleteTutorThread(
    threadId: string,
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    await run(
      client
        .from("tutor_messages")
        .delete()
        .eq("user_id", uid)
        .eq("thread_id", threadId),
      "tutor_messages",
      "delete",
    );
    await run(
      client
        .from("tutor_threads")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", threadId),
      "tutor_threads",
      "update",
    );
  }

  async function listTutorMessages(threadId: string): Promise<TutorMessage[]> {
    const rows = await runArray<TutorMessageRow>(
      client
        .from("tutor_messages")
        .select("*")
        .eq("user_id", uid)
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true }),
      "tutor_messages",
      "select",
    );
    return rows.map((row) => mapTutorMessageRow(row));
  }

  async function addTutorMessage(
    input: {
      threadId: string;
      role: "learner" | "tutor";
      mode: TutorMode;
      text: string;
      citations?: TutorCitation[];
    },
    now: Clock = systemClock,
  ): Promise<TutorMessage> {
    const at = now();
    const message: TutorMessage = {
      id: newId(() => at),
      threadId: input.threadId,
      role: input.role,
      mode: input.mode,
      text: input.text,
      citations: input.citations ?? [],
      createdAt: at,
    };
    const row: TutorMessageRow = {
      id: message.id,
      user_id: uid,
      thread_id: message.threadId,
      role: message.role === "learner" ? "user" : "assistant",
      content: message.text,
      metadata: toJsonValue(
        { mode: message.mode, citations: message.citations },
        "metadata",
      ),
      created_at: msToIso(at),
    };
    await run(client.from("tutor_messages").insert(row), "tutor_messages", "insert");
    await run(
      client
        .from("tutor_threads")
        .update({ updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", input.threadId),
      "tutor_threads",
      "update",
    );
    return mapTutorMessageRow(row);
  }

  async function listPlanBlocks(
    fromDate?: string,
    toDate?: string,
  ): Promise<PlanBlock[]> {
    let builder = client
      .from("plan_blocks")
      .select("*")
      .eq("user_id", uid)
      .is("deleted_at", null)
      .order("date", { ascending: true })
      .order("order_index", { ascending: true });
    if (fromDate) builder = builder.gte("date", fromDate);
    if (toDate) builder = builder.lte("date", toDate);
    const rows = await runArray<PlanBlockRow>(builder, "plan_blocks", "select");
    return rows
      .map((row) => mapPlanBlockRow(row))
      .sort(
        (a, b) => a.date.localeCompare(b.date) || a.order - b.order,
      );
  }

  async function addPlanBlocks(
    inputs: Array<{
      date: string;
      kind: PlanBlockKind;
      courseId?: string | null;
      topicId?: string | null;
      minutes: number;
      movedFrom?: string | null;
      order?: number;
      title?: string;
      reason?: string | null;
    }>,
    now: Clock = systemClock,
  ): Promise<PlanBlock[]> {
    if (!inputs.length) return [];
    const at = now();
    const blocks: PlanBlock[] = inputs.map((input, index) => ({
      id: newId(() => at + index),
      date: input.date,
      kind: input.kind,
      courseId: input.courseId ?? null,
      topicId: input.topicId ?? null,
      minutes: input.minutes,
      state: "planned",
      movedFrom: input.movedFrom ?? null,
      order: input.order ?? index,
      createdAt: at,
      updatedAt: at,
    }));
    const rows: PlanBlockRow[] = blocks.map((block, index) => ({
      id: block.id,
      user_id: uid,
      course_id: block.courseId,
      title: inputs[index]?.title?.trim() || block.kind,
      date: block.date,
      kind: block.kind,
      minutes: block.minutes,
      state: "planned",
      moved_from: block.movedFrom,
      order_index: block.order,
      reason: inputs[index]?.reason ?? null,
      metadata: toJsonValue({ topicId: block.topicId }, "metadata"),
      created_at: msToIso(at),
      updated_at: msToIso(at),
      deleted_at: null,
    }));
    await run(client.from("plan_blocks").insert(rows), "plan_blocks", "insert");
    return rows.map((row) => mapPlanBlockRow(row));
  }

  async function updatePlanBlock(
    blockId: string,
    patch: Partial<
      Pick<
        PlanBlock,
        "date" | "minutes" | "state" | "order" | "movedFrom" | "topicId" | "courseId"
      >
    >,
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    const update: Record<string, unknown> = { updated_at: msToIso(at) };
    if (patch.date !== undefined) update.date = patch.date;
    if (patch.minutes !== undefined) update.minutes = patch.minutes;
    if (patch.state !== undefined) update.state = patch.state;
    if (patch.order !== undefined) update.order_index = patch.order;
    if (patch.movedFrom !== undefined) update.moved_from = patch.movedFrom;
    if (patch.courseId !== undefined) update.course_id = patch.courseId;
    if (patch.topicId !== undefined) {
      const existing = await runMaybe<PlanBlockRow>(
        client
          .from("plan_blocks")
          .select("id, metadata")
          .eq("user_id", uid)
          .eq("id", blockId)
          .maybeSingle(),
        "plan_blocks",
        "select",
      );
      if (!existing) return;
      const record = asRecord(existing, "plan_blocks", "row");
      const metadata = asRecord(record.metadata ?? {}, "plan_blocks", "metadata");
      update.metadata = toJsonValue(
        { ...metadata, topicId: patch.topicId },
        "metadata",
      );
    }
    // Plan block updates touch only plan_blocks (never cards/review_logs/answers).
    await run(
      client
        .from("plan_blocks")
        .update(update)
        .eq("user_id", uid)
        .eq("id", blockId),
      "plan_blocks",
      "update",
    );
  }

  async function deletePlanBlock(
    blockId: string,
    now: Clock = systemClock,
  ): Promise<void> {
    const at = now();
    await run(
      client
        .from("plan_blocks")
        .update({ deleted_at: msToIso(at), updated_at: msToIso(at) })
        .eq("user_id", uid)
        .eq("id", blockId),
      "plan_blocks",
      "update",
    );
  }

  return {
    getMeta,
    setMeta,
    deleteMeta,
    getProfile,
    saveProfile,
    listCourses,
    getCourse,
    addCourse,
    updateCourse,
    deleteCourse,
    findCourseByCode,
    listSyllabusForCourse,
    listTopics,
    getTopic,
    createTopic,
    updateTopic,
    archiveTopic,
    restoreTopic,
    setTopicState,
    markContentPointCovered,
    listSyllabusVersions,
    listNotes,
    listNotesForCourse,
    getNote,
    createNote,
    saveNote,
    deleteNote,
    listSources,
    getSource,
    getChunk,
    addSource,
    listChunks,
    deleteSource,
    listPapers,
    getPaper,
    addPaper,
    deletePaper,
    listQuestions,
    getQuestion,
    addQuestions,
    updateQuestion,
    deleteQuestion,
    recordAnswer,
    createAttemptAnswers,
    writeAnswerMarking,
    getAnswer,
    listAnswers,
    overrideAnswer,
    saveAiRawResponse,
    createPracticeSession,
    getPracticeSession,
    endPracticeSession,
    listPracticeSessions,
    startExamAttempt,
    getExamAttempt,
    listExamAttempts,
    submitExamAttempt,
    finishAttemptOnce,
    listExamDates,
    addExamDate,
    deleteExamDate,
    listCards,
    getCard,
    addCards,
    listDueCards,
    countDue,
    reviewCard,
    applyQueuedReview,
    suspendCard,
    deleteCard,
    listReviewLogs,
    undoReviewGrade,
    recordStudySession,
    listStudySessions,
    listTutorThreads,
    getTutorThread,
    createTutorThread,
    updateTutorThread,
    deleteTutorThread,
    listTutorMessages,
    addTutorMessage,
    listPlanBlocks,
    addPlanBlocks,
    updatePlanBlock,
    deletePlanBlock,
  };
}
