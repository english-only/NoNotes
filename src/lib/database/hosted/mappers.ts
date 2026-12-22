/**
 * Pure mapping between Manan's domain types (`lib/db/manan/schema.ts`, epoch-ms
 * timestamps, camelCase, JSON text fields) and the hosted Supabase rows
 * (`supabase/migrations/0001_init.sql`, snake_case, timestamptz/date/JSONB).
 *
 * This module is browser-safe: it imports schema *types* only and never opens
 * Dexie or touches the network. It is shared by `lib/db/hosted/repositories.ts`
 * and the offline outbox so both sides agree on timestamps and shapes.
 *
 * Where the hosted schema has no column for a domain field, the value is kept
 * in the closest JSONB column and the gap is commented at the mapping:
 * - `sources.metadata` holds originalName, blobId, text, pageAnchors, pageCount,
 *   contentHash and the original kind (markdown -> hosted "text").
 * - `papers.structure` holds year, pageCount and importedAt.
 * - `cards.content` holds courseId, front, back, sourceChunkIds and suspendedAt
 *   (the hosted `cards` table has no `suspended_at` column).
 * - `answers.criteria_scores` holds the criterionMarks plus courseId/sessionId/
 *   attemptId/seconds/markedBy/wordCount when written by this app; legacy array
 *   values are still read as criterionMarks.
 * - `practice_sessions.state` / `exam_attempts.state` hold the domain-only
 *   filter/questionIds/courseId/duration/marking fields.
 * - `plan_blocks.metadata` holds topicId; `plan_blocks.title` defaults to the
 *   kind label because the domain PlanBlock has no title.
 * - `study_sessions.source` encodes `${kind}:${endedReason}` because the table
 *   has no separate kind/end-reason columns.
 * - `tutor_threads` has no topic_id/mode columns; the mapper defaults topicId to
 *   null and mode to "grounded" (documented limitation until cutover/columns).
 */

import { newId } from "@/utils/ids";
import type {
  Answer,
  AnswerFeedback,
  Card,
  CardFsrsState,
  Chunk,
  ContentPoint,
  Course,
  Criterion,
  CriterionMark,
  ErrorKind,
  ExamAttempt,
  MarkedBy,
  Note,
  NoteBlock,
  PageAnchor,
  Paper,
  PlanBlock,
  PlanBlockKind,
  PlanBlockState,
  PracticeFilter,
  PracticeSession,
  Progress,
  Question,
  QuestionOrigin,
  QuestionType,
  ReviewLog,
  ReviewRating,
  Source,
  SourceKind,
  StudySession,
  StudySessionEndReason,
  StudySessionKind,
  SyllabusModule,
  SyllabusVersion,
  SyllabusStatus,
  Topic,
  TopicState,
  TutorCitation,
  TutorMessage,
  TutorMode,
  TutorThread,
} from "@/lib/database/manan/schema";

import type {
  AnswerRow,
  CardRow,
  CourseRow,
  ErrorOverrideRow,
  Json,
  NoteRow,
  PlanBlockRow,
  ProfileRow,
  QuestionRow,
  SourceRow,
  UserCourseContextRow,
  UserSettingsRow,
} from "./types";

export type { PlanBlockRow, ProfileRow } from "./types";

// ── Error type ───────────────────────────────────────────────────────────

export type HostedRepositoryErrorCode =
  | "invalid_input"
  | "query_failed"
  | "rpc_failed"
  | "malformed_row"
  | "not_found"
  | "forbidden"
  | "network";

export class HostedRepositoryError extends Error {
  readonly code: HostedRepositoryErrorCode;
  readonly table: string | null;

  constructor(
    code: HostedRepositoryErrorCode,
    table: string | null,
    message: string,
  ) {
    super(message);
    this.name = "HostedRepositoryError";
    this.code = code;
    this.table = table;
  }
}

export function malformedRow(table: string, detail: string): HostedRepositoryError {
  return new HostedRepositoryError(
    "malformed_row",
    table,
    `Malformed hosted ${table} row: ${detail}`,
  );
}

export function invalidInput(message: string): HostedRepositoryError {
  return new HostedRepositoryError("invalid_input", null, message);
}

export type HostedErrorLike = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
};

function safeErrorCode(error: HostedErrorLike | null | undefined): string | null {
  const code = error?.code;
  if (typeof code === "string" && /^[A-Za-z0-9_]{1,32}$/.test(code)) return code;
  return null;
}

function looksLikeNetworkError(error: HostedErrorLike | null | undefined): boolean {
  const message = typeof error?.message === "string" ? error.message : "";
  return /fetch|network|offline|timeout|timed out|abort|econn|enotfound/i.test(
    message,
  );
}

/**
 * Convert a Supabase/PostgREST error into a typed error with a safe message.
 * Raw provider/DB messages are never copied into the error because they can
 * contain row data; only a short machine code may be appended.
 */
export function toHostedRepositoryError(
  table: string,
  operation: "select" | "insert" | "upsert" | "update" | "delete" | "rpc",
  error: HostedErrorLike | null | undefined,
): HostedRepositoryError {
  const isRpc = operation === "rpc";
  const code: HostedRepositoryErrorCode =
    looksLikeNetworkError(error) || (isRpc && !safeErrorCode(error))
      ? "network"
      : isRpc
        ? "rpc_failed"
        : "query_failed";
  const suffix = safeErrorCode(error);
  const verb = isRpc ? "RPC" : operation;
  return new HostedRepositoryError(
    code,
    table,
    `Hosted ${verb} failed for ${table}${suffix ? ` (${suffix})` : ""}.`,
  );
}

// ── Primitive readers / writers ──────────────────────────────────────────

export function msToIso(ms: number): string {
  if (typeof ms !== "number" || !Number.isFinite(ms)) {
    throw invalidInput("Timestamp must be a finite epoch-millisecond number.");
  }
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    throw invalidInput("Timestamp is outside the supported date range.");
  }
  return date.toISOString();
}

export function isoToMs(value: unknown, table: string, field: string): number {
  if (typeof value !== "string" || !value.trim()) {
    throw malformedRow(table, `"${field}" must be an ISO timestamp string.`);
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    throw malformedRow(table, `"${field}" is not a valid timestamp.`);
  }
  return parsed;
}

export function nullableIsoToMs(
  value: unknown,
  table: string,
  field: string,
): number | null {
  if (value === null || value === undefined || value === "") return null;
  return isoToMs(value, table, field);
}

export function toJsonValue(value: unknown, field = "value"): Json {
  if (value === undefined) return null;
  try {
    const encoded = JSON.stringify(value);
    if (encoded === undefined) return null;
    return JSON.parse(encoded) as Json;
  } catch {
    throw invalidInput(`${field} is not JSON-serialisable.`);
  }
}

export function asRecord(
  value: unknown,
  table: string,
  field: string,
): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw malformedRow(table, `"${field}" must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

function asRecordOrEmpty(value: unknown, table: string, field: string) {
  if (value === null || value === undefined) return {};
  return asRecord(value, table, field);
}

function recordId(row: unknown, table: string): string {
  if (row === null || typeof row !== "object" || Array.isArray(row)) {
    throw malformedRow(table, "row must be an object.");
  }
  const id = (row as Record<string, unknown>).id;
  if (typeof id !== "string" || !id) {
    throw malformedRow(table, '"id" must be a non-empty string.');
  }
  return id;
}

function reqString(
  row: Record<string, unknown>,
  key: string,
  table: string,
): string {
  const value = row[key];
  if (typeof value !== "string") {
    throw malformedRow(table, `"${key}" must be a string.`);
  }
  return value;
}

function optString(
  row: Record<string, unknown>,
  key: string,
  table: string,
): string | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw malformedRow(table, `"${key}" must be a string or null.`);
  }
  return value;
}

function reqNumber(
  row: Record<string, unknown>,
  key: string,
  table: string,
): number {
  const value = row[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw malformedRow(table, `"${key}" must be a finite number.`);
  }
  return value;
}

function optNumber(
  row: Record<string, unknown>,
  key: string,
  table: string,
): number | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw malformedRow(table, `"${key}" must be a number or null.`);
  }
  return value;
}

function reqBoolean(
  row: Record<string, unknown>,
  key: string,
  table: string,
): boolean {
  const value = row[key];
  if (typeof value !== "boolean") {
    throw malformedRow(table, `"${key}" must be a boolean.`);
  }
  return value;
}

function reqStringArray(
  value: unknown,
  table: string,
  field: string,
): string[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) {
    throw malformedRow(table, `"${field}" must be an array of strings.`);
  }
  return value.map((entry) => {
    if (typeof entry !== "string") {
      throw malformedRow(table, `"${field}" must contain only strings.`);
    }
    return entry;
  });
}

// ── Text helpers (pure copies so mappers never import Dexie repositories) ──

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function blocksToPlainText(blocks: NoteBlock[]): string {
  const line = (block: NoteBlock): string => {
    const value = block.text ?? block.content;
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value.map(String).join(" ");
    return "";
  };
  return blocks
    .map(line)
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

export function plainTextToBlocks(text: string): NoteBlock[] {
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => ({ id: newId(), type: "paragraph", text: part }));
}

export function chunkText(
  text: string,
  anchors: PageAnchor[] = [],
  target = 900,
): Array<{ text: string; page: number | null }> {
  const pageAt = (offset: number): number | null => {
    let page: number | null = null;
    for (const anchor of anchors) {
      if (anchor.start <= offset) page = anchor.page;
      else break;
    }
    return page;
  };

  const parts: Array<{ text: string; page: number | null }> = [];
  const paragraphs = text.split(/\n\s*\n/);
  let buffer = "";
  let bufferStart = 0;
  let offset = 0;

  const flush = () => {
    const trimmed = buffer.trim();
    if (trimmed) parts.push({ text: trimmed, page: pageAt(bufferStart) });
    buffer = "";
  };

  for (const paragraph of paragraphs) {
    const next = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
    if (next.length > target && buffer) {
      flush();
      bufferStart = offset;
      buffer = paragraph;
    } else {
      buffer = next;
    }
    offset += paragraph.length + 2;
  }
  flush();

  if (!parts.length && text.trim()) {
    parts.push({ text: text.trim(), page: pageAt(0) });
  }
  return parts;
}

export function contentHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0") + "-" + text.length.toString(36);
}

// ── Additional hosted row types not in types.ts ──────────────────────────

export interface SyllabusModuleRow {
  id: string;
  syllabus_version_id: string;
  code: string;
  title: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TopicCatalogRow {
  id: string;
  syllabus_module_id: string;
  code: string;
  title: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ContentPointRow {
  id: string;
  topic_id: string;
  code: string;
  statement: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface NoteRevisionRow {
  id: string;
  note_id: string;
  user_id: string;
  title: string;
  blocks: Json;
  created_at: string;
}

export interface ChunkRow {
  id: string;
  user_id: string;
  source_id: string;
  content: string;
  chunk_index: number;
  token_count: number | null;
  metadata: Json;
  created_at: string;
  updated_at: string;
}

export interface PaperRow {
  id: string;
  user_id: string;
  course_id: string | null;
  source_id: string | null;
  kind: string;
  title: string;
  structure: Json;
  duration_minutes: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PracticeSessionRow {
  id: string;
  user_id: string;
  paper_id: string | null;
  mode: string;
  state: Json;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExamAttemptRow {
  id: string;
  user_id: string;
  paper_id: string | null;
  state: Json;
  started_at: string;
  submitted_at: string | null;
  time_spent_seconds: number | null;
  created_at: string;
  updated_at: string;
}

export interface ExamDateRow {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  exam_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ReviewLogRow {
  id: string;
  user_id: string;
  card_id: string;
  rating: number;
  duration_ms: number | null;
  review: Json;
  created_at: string;
}

export interface StudySessionRow {
  id: string;
  user_id: string;
  course_id: string | null;
  source: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  created_at: string;
  updated_at: string;
}

export interface TutorThreadRow {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface TutorMessageRow {
  id: string;
  user_id: string;
  thread_id: string;
  role: string;
  content: string;
  metadata: Json;
  created_at: string;
}

// ── Settings / profile ───────────────────────────────────────────────────

export type HostedProfile = {
  displayName: string | null;
  cohort: string | null;
  guardianConsent: boolean;
  guardianEmail: string | null;
  createdAt: number;
  updatedAt: number;
};

export type HostedProfilePatch = Partial<
  Pick<HostedProfile, "displayName" | "cohort" | "guardianConsent" | "guardianEmail">
>;

export function mapProfileRow(row: ProfileRow | Record<string, unknown>): HostedProfile {
  const record = row as unknown as Record<string, unknown>;
  return {
    displayName: optString(record, "display_name", "profiles"),
    cohort: optString(record, "cohort", "profiles"),
    guardianConsent:
      record.guardian_consent === undefined
        ? false
        : reqBoolean(record, "guardian_consent", "profiles"),
    guardianEmail: optString(record, "guardian_email", "profiles"),
    createdAt: isoToMs(record.created_at, "profiles", "created_at"),
    updatedAt: isoToMs(record.updated_at, "profiles", "updated_at"),
  };
}

export function parseSettingsRecord(
  row: UserSettingsRow | Record<string, unknown> | null | undefined,
): Record<string, Json> {
  if (!row) return {};
  const record = row as unknown as Record<string, unknown>;
  const settings = asRecordOrEmpty(record.settings, "user_settings", "settings");
  return settings as Record<string, Json>;
}

// ── Courses / syllabus ───────────────────────────────────────────────────

function contextOverrides(
  context: UserCourseContextRow | null | undefined,
): Partial<Pick<Course, "title" | "color" | "order">> {
  if (!context) return {};
  const settings = context.settings;
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return {};
  const record = settings as Record<string, unknown>;
  const out: Partial<Pick<Course, "title" | "color" | "order">> = {};
  if (typeof record.title === "string" && record.title.trim()) out.title = record.title;
  if (typeof record.color === "string") out.color = record.color;
  if (typeof record.order === "number" && Number.isFinite(record.order)) {
    out.order = record.order;
  }
  return out;
}

export function mapCourseRow(
  row: CourseRow | Record<string, unknown>,
  context?: UserCourseContextRow | null,
): Course {
  const record = row as unknown as Record<string, unknown>;
  const id = reqString(record, "id", "courses");
  const overrides = contextOverrides(context);
  return {
    id,
    title: overrides.title ?? reqString(record, "title", "courses"),
    code: reqString(record, "slug", "courses"),
    nesaCode: optString(record, "nesa_code", "courses"),
    preliminaryCode: optString(record, "preliminary_code", "courses"),
    color: overrides.color ?? optString(record, "colour", "courses") ?? "",
    order: overrides.order ?? reqNumber(record, "sort_order", "courses"),
    createdAt: isoToMs(record.created_at, "courses", "created_at"),
    updatedAt: isoToMs(record.updated_at, "courses", "updated_at"),
    deletedAt: null,
  };
}

export function mapSyllabusVersionRow(
  row: Record<string, unknown>,
): SyllabusVersion {
  const status = reqString(row, "status", "syllabus_versions");
  if (status !== "current" && status !== "future" && status !== "superseded") {
    throw malformedRow("syllabus_versions", '"status" is not a known status.');
  }
  const id = reqString(row, "id", "syllabus_versions");
  const implementationYear = reqNumber(
    row,
    "implementation_year",
    "syllabus_versions",
  );
  const year = optNumber(row, "year", "syllabus_versions");
  return {
    id,
    title: reqString(row, "title", "syllabus_versions"),
    year: year ?? implementationYear,
    implementationYear,
    implementationNote: optString(row, "implementation_note", "syllabus_versions"),
    firstHscYear: reqNumber(row, "first_hsc_year", "syllabus_versions"),
    lastHscYear: optNumber(row, "last_hsc_year", "syllabus_versions"),
    status: status as SyllabusStatus,
    sourceUrl: reqString(row, "source_url", "syllabus_versions"),
    checkedAt: isoToMs(row.checked_at, "syllabus_versions", "checked_at"),
    isDerived: reqBoolean(row, "is_derived", "syllabus_versions"),
    createdAt: isoToMs(row.created_at, "syllabus_versions", "created_at"),
    updatedAt: isoToMs(row.updated_at, "syllabus_versions", "updated_at"),
  };
}

export function mapSyllabusModuleRow(row: Record<string, unknown>): SyllabusModule {
  return {
    id: reqString(row, "id", "syllabus_modules"),
    syllabusVersionId: reqString(row, "syllabus_version_id", "syllabus_modules"),
    title: reqString(row, "title", "syllabus_modules"),
    order: reqNumber(row, "sort_order", "syllabus_modules"),
    createdAt: isoToMs(row.created_at, "syllabus_modules", "created_at"),
    updatedAt: isoToMs(row.updated_at, "syllabus_modules", "updated_at"),
  };
}

export function mapContentPointRow(
  row: Record<string, unknown>,
  moduleId: string,
): ContentPoint {
  return {
    id: reqString(row, "id", "content_points"),
    moduleId,
    code: reqString(row, "code", "content_points"),
    text: reqString(row, "statement", "content_points"),
    order: reqNumber(row, "sort_order", "content_points"),
    createdAt: isoToMs(row.created_at, "content_points", "created_at"),
    updatedAt: isoToMs(row.updated_at, "content_points", "updated_at"),
  };
}

export function mapTopicCatalogRow(
  row: Record<string, unknown>,
  courseId: string,
  state: TopicState,
): Topic {
  return {
    id: reqString(row, "id", "topics"),
    courseId,
    moduleId: reqString(row, "syllabus_module_id", "topics"),
    title: reqString(row, "title", "topics"),
    summary: "",
    order: reqNumber(row, "sort_order", "topics"),
    state,
    archivedAt: null,
    createdAt: isoToMs(row.created_at, "topics", "created_at"),
    updatedAt: isoToMs(row.updated_at, "topics", "updated_at"),
    deletedAt: null,
  };
}

export function mapProgressRow(row: Record<string, unknown>): Progress {
  const state = typeof row.state === "string" ? row.state : "";
  const lastReviewed = nullableIsoToMs(
    row.last_reviewed_at,
    "progress",
    "last_reviewed_at",
  );
  const covered =
    state !== "" && state !== "not_started" && state !== "uncovered";
  return {
    id: reqString(row, "id", "progress"),
    courseId: reqString(row, "course_id", "progress"),
    contentPointId: reqString(row, "content_point_id", "progress"),
    coveredAt: covered
      ? (lastReviewed ?? isoToMs(row.updated_at, "progress", "updated_at"))
      : null,
    createdAt: isoToMs(row.created_at, "progress", "created_at"),
    updatedAt: isoToMs(row.updated_at, "progress", "updated_at"),
  };
}

// ── Notes ────────────────────────────────────────────────────────────────

function parseBlocks(value: unknown, table: string, field: string): NoteBlock[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) {
    throw malformedRow(table, `"${field}" must be an array of blocks.`);
  }
  return value.map((entry, index) => {
    const record = asRecord(entry, table, `${field}[${index}]`);
    if (typeof record.id !== "string" || typeof record.type !== "string") {
      throw malformedRow(table, `"${field}[${index}]" needs string id and type.`);
    }
    return { ...record, id: record.id, type: record.type } as NoteBlock;
  });
}

export function mapNoteRow(row: NoteRow | Record<string, unknown>): Note {
  const record = row as unknown as Record<string, unknown>;
  const blocks = parseBlocks(record.blocks, "notes", "blocks");
  const plainText = blocksToPlainText(blocks);
  return {
    id: reqString(record, "id", "notes"),
    // Notes can be unfiled in the hosted schema (course_id on delete set null);
    // the local domain uses a string, so null maps to "" and the UI treats it
    // as unfiled. Documented in DATA_MODEL gaps.
    courseId: optString(record, "course_id", "notes") ?? "",
    topicId: optString(record, "topic_id", "notes"),
    title: reqString(record, "title", "notes"),
    blocks,
    plainText,
    wordCount: countWords(plainText),
    createdAt: isoToMs(record.created_at, "notes", "created_at"),
    updatedAt: isoToMs(record.updated_at, "notes", "updated_at"),
    deletedAt: nullableIsoToMs(record.deleted_at, "notes", "deleted_at"),
  };
}

// ── Sources / chunks ─────────────────────────────────────────────────────

function parsePageAnchors(value: unknown): PageAnchor[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) return [];
  const out: PageAnchor[] = [];
  for (const entry of value) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    if (
      typeof record.page === "number" &&
      Number.isFinite(record.page) &&
      typeof record.start === "number" &&
      Number.isFinite(record.start)
    ) {
      out.push({ page: record.page, start: record.start });
    }
  }
  return out;
}

function hostedKindToDomain(
  kind: string,
  metadata: Record<string, unknown>,
): SourceKind {
  if (kind === "pdf" || kind === "url") return kind;
  if (kind === "text") {
    return metadata.originalKind === "markdown" ? "markdown" : "text";
  }
  if (kind === "image") {
    // The local SourceKind has no "image"; keep it readable as text with the
    // original hosted kind preserved in metadata.
    return "text";
  }
  throw malformedRow("sources", '"kind" is not a supported source kind.');
}

export function domainKindToHostedKind(kind: SourceKind): "pdf" | "url" | "text" {
  if (kind === "markdown" || kind === "text") return "text";
  if (kind === "pdf" || kind === "url") return kind;
  throw invalidInput("Unsupported source kind.");
}

export function mapSourceRow(row: SourceRow | Record<string, unknown>): Source {
  const record = row as unknown as Record<string, unknown>;
  const metadata = asRecordOrEmpty(record.metadata, "sources", "metadata");
  const hostedKind = reqString(record, "kind", "sources");
  const kind = hostedKindToDomain(hostedKind, metadata);
  return {
    id: reqString(record, "id", "sources"),
    courseId: optString(record, "course_id", "sources") ?? "",
    topicId: optString(record, "topic_id", "sources"),
    title: reqString(record, "title", "sources"),
    kind,
    originalName:
      typeof metadata.originalName === "string" ? metadata.originalName : null,
    blobId: typeof metadata.blobId === "string" ? metadata.blobId : null,
    text: typeof metadata.text === "string" ? metadata.text : "",
    pageAnchors: parsePageAnchors(metadata.pageAnchors),
    pageCount:
      typeof metadata.pageCount === "number" && Number.isFinite(metadata.pageCount)
        ? metadata.pageCount
        : 0,
    contentHash:
      typeof metadata.contentHash === "string" ? metadata.contentHash : "",
    createdAt: isoToMs(record.created_at, "sources", "created_at"),
    updatedAt: isoToMs(record.updated_at, "sources", "updated_at"),
    deletedAt: nullableIsoToMs(record.deleted_at, "sources", "deleted_at"),
  };
}

export function mapChunkRow(row: ChunkRow | Record<string, unknown>): Chunk {
  const record = row as unknown as Record<string, unknown>;
  const metadata = asRecordOrEmpty(record.metadata, "chunks", "metadata");
  const page =
    typeof metadata.page === "number" && Number.isFinite(metadata.page)
      ? metadata.page
      : null;
  return {
    id: reqString(record, "id", "chunks"),
    sourceId: reqString(record, "source_id", "chunks"),
    ordinal: reqNumber(record, "chunk_index", "chunks"),
    text: reqString(record, "content", "chunks"),
    page,
    createdAt: isoToMs(record.created_at, "chunks", "created_at"),
  };
}

// ── Papers / questions / answers ─────────────────────────────────────────

export function mapPaperRow(row: PaperRow | Record<string, unknown>): Paper {
  const record = row as unknown as Record<string, unknown>;
  const structure = asRecordOrEmpty(record.structure, "papers", "structure");
  const year =
    typeof structure.year === "number" && Number.isFinite(structure.year)
      ? structure.year
      : null;
  const pageCount =
    typeof structure.pageCount === "number" &&
    Number.isFinite(structure.pageCount)
      ? structure.pageCount
      : 0;
  const importedAt =
    typeof structure.importedAt === "number" &&
    Number.isFinite(structure.importedAt)
      ? structure.importedAt
      : isoToMs(record.created_at, "papers", "created_at");
  return {
    id: reqString(record, "id", "papers"),
    courseId: optString(record, "course_id", "papers") ?? "",
    title: reqString(record, "title", "papers"),
    year,
    sourceId: optString(record, "source_id", "papers"),
    pageCount,
    importedAt,
    createdAt: isoToMs(record.created_at, "papers", "created_at"),
    updatedAt: isoToMs(record.updated_at, "papers", "updated_at"),
    deletedAt: nullableIsoToMs(record.deleted_at, "papers", "deleted_at"),
  };
}

function parseCriteria(value: unknown): Criterion[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) {
    throw malformedRow("questions", '"criteria" must be an array.');
  }
  return value.map((entry, index) => {
    const record = asRecord(entry, "questions", `criteria[${index}]`);
    return {
      id: reqString(record, "id", "questions"),
      text: reqString(record, "text", "questions"),
      marks: reqNumber(record, "marks", "questions"),
    };
  });
}

export function mapQuestionRow(
  row: QuestionRow | Record<string, unknown>,
  courseId: string,
): Question {
  const record = row as unknown as Record<string, unknown>;
  const kind = reqString(record, "kind", "questions");
  if (kind !== "mc" && kind !== "short" && kind !== "extended") {
    throw malformedRow("questions", '"kind" is not a question type.');
  }
  const origin = reqString(record, "origin", "questions");
  if (origin !== "generated" && origin !== "imported") {
    throw malformedRow("questions", '"origin" is not a question origin.');
  }
  return {
    id: reqString(record, "id", "questions"),
    courseId,
    topicId: optString(record, "topic_id", "questions"),
    paperId: reqString(record, "paper_id", "questions"),
    prompt: reqString(record, "prompt", "questions"),
    type: kind as QuestionType,
    marks: reqNumber(record, "marks", "questions"),
    criteria: parseCriteria(record.criteria),
    modelAnswer: optString(record, "model_answer", "questions"),
    origin: origin as QuestionOrigin,
    createdAt: isoToMs(record.created_at, "questions", "created_at"),
    updatedAt: isoToMs(record.updated_at, "questions", "updated_at"),
    deletedAt: nullableIsoToMs(record.deleted_at, "questions", "deleted_at"),
  };
}

function parseCriterionMarks(value: unknown): CriterionMark[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) return [];
  const out: CriterionMark[] = [];
  for (const entry of value) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    if (typeof record.criterionId === "string" && typeof record.awarded === "number") {
      out.push({ criterionId: record.criterionId, awarded: record.awarded });
    }
  }
  return out;
}

const ERROR_KINDS: readonly ErrorKind[] = [
  "missing-cause",
  "no-evidence",
  "term-misuse",
  "structure",
  "unsupported-claim",
  "unfinished",
];

function parseErrorKinds(value: unknown): ErrorKind[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) {
    throw malformedRow("answers", '"error_kinds" must be an array.');
  }
  const out: ErrorKind[] = [];
  for (const entry of value) {
    if (typeof entry !== "string" || !ERROR_KINDS.includes(entry as ErrorKind)) {
      throw malformedRow("answers", '"error_kinds" contains an unknown kind.');
    }
    out.push(entry as ErrorKind);
  }
  return out;
}

export function mapAnswerRow(row: AnswerRow | Record<string, unknown>): Answer {
  const record = row as unknown as Record<string, unknown>;
  const rawScores = record.criteria_scores;
  let criterionMarks: CriterionMark[] = [];
  let courseId = "";
  let sessionId: string | null = null;
  let attemptId: string | null = null;
  let seconds = 0;
  let wordCount: number | null = null;
  let markedBy: MarkedBy | null = null;

  if (Array.isArray(rawScores)) {
    criterionMarks = parseCriterionMarks(rawScores);
  } else if (rawScores && typeof rawScores === "object") {
    const scores = rawScores as Record<string, unknown>;
    criterionMarks = parseCriterionMarks(
      scores.criterionMarks ?? scores.criteriaMarks,
    );
    if (typeof scores.courseId === "string") courseId = scores.courseId;
    if (typeof scores.sessionId === "string") sessionId = scores.sessionId;
    if (typeof scores.attemptId === "string") attemptId = scores.attemptId;
    if (typeof scores.seconds === "number" && Number.isFinite(scores.seconds)) {
      seconds = Math.max(0, scores.seconds);
    }
    if (typeof scores.wordCount === "number" && Number.isFinite(scores.wordCount)) {
      wordCount = Math.max(0, scores.wordCount);
    }
    if (
      scores.markedBy === "ai" ||
      scores.markedBy === "self" ||
      scores.markedBy === "none"
    ) {
      markedBy = scores.markedBy;
    }
  } else if (rawScores !== null && rawScores !== undefined) {
    throw malformedRow("answers", '"criteria_scores" must be JSON.');
  }

  const text = reqString(record, "response", "answers");
  const markAwarded = optNumber(record, "marks_awarded", "answers");
  const aiMark = optNumber(record, "ai_mark", "answers");
  const isEstimate =
    record.is_estimate === undefined
      ? false
      : reqBoolean(record, "is_estimate", "answers");
  const resolvedMarkedBy: MarkedBy =
    markedBy ?? (aiMark !== null ? "ai" : markAwarded !== null ? "self" : "none");

  const feedbackText = optString(record, "feedback", "answers");
  const quoted = optString(record, "quoted_answer", "answers");
  const nextStep = optString(record, "next_step", "answers");
  const feedback: AnswerFeedback | null =
    feedbackText !== null || quoted !== null || nextStep !== null
      ? {
          summary: feedbackText ?? "",
          quoted: quoted ?? "",
          nextStep: nextStep ?? "",
        }
      : null;

  return {
    id: reqString(record, "id", "answers"),
    questionId: reqString(record, "question_id", "answers"),
    courseId,
    sessionId,
    attemptId,
    text,
    wordCount: wordCount ?? countWords(text),
    seconds,
    markedBy: resolvedMarkedBy,
    markAwarded,
    markTotal: optNumber(record, "mark_total", "answers") ?? 0,
    criterionMarks,
    feedback,
    errorKinds: parseErrorKinds(record.error_kinds),
    isEstimate,
    rawResponseId: optString(record, "ai_raw_response_id", "answers"),
    createdAt: isoToMs(record.created_at, "answers", "created_at"),
    updatedAt: isoToMs(record.updated_at, "answers", "updated_at"),
  };
}

export function serializeAnswerExtras(answer: Answer): Json {
  return toJsonValue(
    {
      criterionMarks: answer.criterionMarks,
      courseId: answer.courseId,
      sessionId: answer.sessionId,
      attemptId: answer.attemptId,
      seconds: answer.seconds,
      wordCount: answer.wordCount,
      markedBy: answer.markedBy,
    },
    "criteria_scores",
  );
}

// ── Sessions / attempts / exam dates ─────────────────────────────────────

export function mapPracticeSessionRow(
  row: PracticeSessionRow | Record<string, unknown>,
): PracticeSession {
  const record = row as unknown as Record<string, unknown>;
  const state = asRecordOrEmpty(record.state, "practice_sessions", "state");
  const courseId =
    typeof state.courseId === "string"
      ? state.courseId
      : state.courseId === null
        ? null
        : null;
  const rawFilter =
    state.filter && typeof state.filter === "object" && !Array.isArray(state.filter)
      ? (state.filter as Record<string, unknown>)
      : {};
  const filter: PracticeFilter = {};
  if (typeof rawFilter.courseId === "string") filter.courseId = rawFilter.courseId;
  if (typeof rawFilter.topicId === "string") filter.topicId = rawFilter.topicId;
  if (typeof rawFilter.marks === "number") filter.marks = rawFilter.marks;
  if (typeof rawFilter.sourceId === "string") filter.sourceId = rawFilter.sourceId;
  if (typeof rawFilter.weak === "boolean") filter.weak = rawFilter.weak;
  return {
    id: reqString(record, "id", "practice_sessions"),
    courseId,
    filter,
    questionIds: reqStringArray(state.questionIds, "practice_sessions", "questionIds"),
    startedAt: isoToMs(record.started_at, "practice_sessions", "started_at"),
    endedAt: nullableIsoToMs(
      record.completed_at,
      "practice_sessions",
      "completed_at",
    ),
  };
}

export function mapExamAttemptRow(
  row: ExamAttemptRow | Record<string, unknown>,
): ExamAttempt {
  const record = row as unknown as Record<string, unknown>;
  const state = asRecordOrEmpty(record.state, "exam_attempts", "state");
  const markedBy =
    state.markedBy === "ai" || state.markedBy === "self" || state.markedBy === "none"
      ? state.markedBy
      : "none";
  return {
    id: reqString(record, "id", "exam_attempts"),
    paperId: optString(record, "paper_id", "exam_attempts") ?? "",
    courseId: typeof state.courseId === "string" ? state.courseId : "",
    startedAt: isoToMs(record.started_at, "exam_attempts", "started_at"),
    durationMinutes:
      typeof state.durationMinutes === "number" &&
      Number.isFinite(state.durationMinutes)
        ? state.durationMinutes
        : 0,
    submittedAt: nullableIsoToMs(record.submitted_at, "exam_attempts", "submitted_at"),
    markAwarded:
      typeof state.markAwarded === "number" && Number.isFinite(state.markAwarded)
        ? state.markAwarded
        : state.markAwarded === null
          ? null
          : null,
    markTotal:
      typeof state.markTotal === "number" && Number.isFinite(state.markTotal)
        ? state.markTotal
        : 0,
    markedBy,
    createdAt: isoToMs(record.created_at, "exam_attempts", "created_at"),
    updatedAt: isoToMs(record.updated_at, "exam_attempts", "updated_at"),
  };
}

export type HostedExamDate = {
  id: string;
  courseId: string | null;
  title: string;
  examAt: number;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
};

export function mapExamDateRow(row: ExamDateRow | Record<string, unknown>): HostedExamDate {
  const record = row as unknown as Record<string, unknown>;
  return {
    id: reqString(record, "id", "exam_dates"),
    courseId: optString(record, "course_id", "exam_dates"),
    title: reqString(record, "title", "exam_dates"),
    examAt: isoToMs(record.exam_at, "exam_dates", "exam_at"),
    createdAt: isoToMs(record.created_at, "exam_dates", "created_at"),
    updatedAt: isoToMs(record.updated_at, "exam_dates", "updated_at"),
    deletedAt: nullableIsoToMs(record.deleted_at, "exam_dates", "deleted_at"),
  };
}

// ── Cards / review logs ──────────────────────────────────────────────────

function parseFsrs(value: unknown): CardFsrsState {
  const record = asRecord(value, "cards", "fsrs");
  const num = (key: string): number => {
    const entry = record[key];
    if (typeof entry !== "number" || !Number.isFinite(entry)) {
      throw malformedRow("cards", `"fsrs.${key}" must be a finite number.`);
    }
    return entry;
  };
  const lastReview =
    record.last_review === null || record.last_review === undefined
      ? null
      : num("last_review");
  return {
    version: typeof record.version === "number" ? record.version : 1,
    due: num("due"),
    stability: num("stability"),
    difficulty: num("difficulty"),
    elapsed_days: num("elapsed_days"),
    scheduled_days: num("scheduled_days"),
    reps: num("reps"),
    lapses: num("lapses"),
    learning_steps: num("learning_steps"),
    state: num("state"),
    last_review: lastReview,
  };
}

export function mapCardRow(row: CardRow | Record<string, unknown>): Card {
  const record = row as unknown as Record<string, unknown>;
  const content = asRecordOrEmpty(record.content, "cards", "content");
  const front = content.front;
  const back = content.back;
  if (typeof front !== "string" || typeof back !== "string") {
    throw malformedRow("cards", '"content" needs string front and back.');
  }
  const suspendedRaw = content.suspendedAt;
  if (
    suspendedRaw !== null &&
    suspendedRaw !== undefined &&
    (typeof suspendedRaw !== "number" || !Number.isFinite(suspendedRaw))
  ) {
    throw malformedRow("cards", '"content.suspendedAt" must be a number or null.');
  }
  return {
    id: reqString(record, "id", "cards"),
    courseId: typeof content.courseId === "string" ? content.courseId : "",
    topicId: optString(record, "topic_id", "cards"),
    front,
    back,
    sourceChunkIds: reqStringArray(
      content.sourceChunkIds,
      "cards",
      "content.sourceChunkIds",
    ),
    fsrs: parseFsrs(record.fsrs),
    dueAt: isoToMs(record.due, "cards", "due"),
    suspendedAt:
      typeof suspendedRaw === "number" ? suspendedRaw : null,
    createdAt: isoToMs(record.created_at, "cards", "created_at"),
    updatedAt: isoToMs(record.updated_at, "cards", "updated_at"),
    deletedAt: nullableIsoToMs(record.deleted_at, "cards", "deleted_at"),
  };
}

function pickReviewNumber(
  review: Record<string, unknown>,
  keys: string[],
): number | null {
  for (const key of keys) {
    const value = review[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

export function mapReviewLogRow(
  row: ReviewLogRow | Record<string, unknown>,
): ReviewLog {
  const record = row as unknown as Record<string, unknown>;
  const ratingValue = reqNumber(record, "rating", "review_logs");
  if (ratingValue !== 1 && ratingValue !== 2 && ratingValue !== 3 && ratingValue !== 4) {
    throw malformedRow("review_logs", '"rating" must be 1-4.');
  }
  const review = asRecordOrEmpty(record.review, "review_logs", "review");
  const required = (keys: string[], field: string): number => {
    const value = pickReviewNumber(review, keys);
    if (value === null) {
      throw malformedRow("review_logs", `"review.${field}" must be a finite number.`);
    }
    return value;
  };
  const duration = optNumber(record, "duration_ms", "review_logs");
  const elapsed =
    duration ??
    pickReviewNumber(review, ["elapsed_ms", "elapsedMs"]) ??
    0;
  const due = pickReviewNumber(review, ["due"]);
  const dueValue =
    due ??
    (typeof review.due === "string"
      ? isoToMs(review.due, "review_logs", "review.due")
      : (() => {
          throw malformedRow("review_logs", '"review.due" must be a number.');
        })());
  return {
    id: reqString(record, "id", "review_logs"),
    cardId: reqString(record, "card_id", "review_logs"),
    rating: ratingValue as ReviewRating,
    reviewedAt: isoToMs(record.created_at, "review_logs", "created_at"),
    elapsedMs: Math.max(0, elapsed),
    state: required(["state"], "state"),
    stability: required(["stability"], "stability"),
    difficulty: required(["difficulty"], "difficulty"),
    due: dueValue,
    scheduled_days: required(["scheduled_days", "scheduledDays"], "scheduled_days"),
    elapsed_days: required(["elapsed_days", "elapsedDays"], "elapsed_days"),
    last_elapsed_days: required(
      ["last_elapsed_days", "lastElapsedDays"],
      "last_elapsed_days",
    ),
    learning_steps: required(
      ["learning_steps", "learningSteps"],
      "learning_steps",
    ),
  };
}

// ── Study / tutor / plan ─────────────────────────────────────────────────

const STUDY_KINDS: readonly StudySessionKind[] = [
  "review",
  "practice",
  "note",
  "paper",
  "tutor",
];
const STUDY_END_REASONS: readonly StudySessionEndReason[] = [
  "idle",
  "navigate",
  "cap",
  "manual",
];

export function encodeStudySource(
  kind: StudySessionKind,
  endedReason: StudySessionEndReason,
): string {
  return `${kind}:${endedReason}`;
}

export function mapStudySessionRow(
  row: StudySessionRow | Record<string, unknown>,
): StudySession {
  const record = row as unknown as Record<string, unknown>;
  const source = reqString(record, "source", "study_sessions");
  const [rawKind, rawReason] = source.split(":");
  const kind = rawKind as StudySessionKind;
  if (!STUDY_KINDS.includes(kind)) {
    throw malformedRow("study_sessions", '"source" does not name a study kind.');
  }
  const endedReason = STUDY_END_REASONS.includes(rawReason as StudySessionEndReason)
    ? (rawReason as StudySessionEndReason)
    : "manual";
  const seconds = record.duration_seconds;
  const durationSeconds =
    typeof seconds === "number" && Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const startedAt = isoToMs(record.started_at, "study_sessions", "started_at");
  return {
    id: reqString(record, "id", "study_sessions"),
    courseId: optString(record, "course_id", "study_sessions"),
    kind,
    startedAt,
    endedAt:
      nullableIsoToMs(record.ended_at, "study_sessions", "ended_at") ?? startedAt,
    minutes: Math.max(0, Math.round(durationSeconds / 60)),
    endedReason,
  };
}

export function mapTutorThreadRow(
  row: TutorThreadRow | Record<string, unknown>,
): TutorThread {
  const record = row as unknown as Record<string, unknown>;
  return {
    id: reqString(record, "id", "tutor_threads"),
    courseId: optString(record, "course_id", "tutor_threads") ?? "",
    // Hosted tutor_threads has no topic_id/mode columns (documented gap).
    topicId: null,
    title: reqString(record, "title", "tutor_threads"),
    mode: "grounded",
    createdAt: isoToMs(record.created_at, "tutor_threads", "created_at"),
    updatedAt: isoToMs(record.updated_at, "tutor_threads", "updated_at"),
    deletedAt: nullableIsoToMs(record.deleted_at, "tutor_threads", "deleted_at"),
  };
}

function parseCitations(value: unknown): TutorCitation[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) return [];
  const out: TutorCitation[] = [];
  for (const entry of value) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    if (typeof record.title !== "string") continue;
    const citation: TutorCitation = { title: record.title };
    if (typeof record.noteId === "string") citation.noteId = record.noteId;
    if (typeof record.sourceId === "string") citation.sourceId = record.sourceId;
    out.push(citation);
  }
  return out;
}

export function mapTutorMessageRow(
  row: TutorMessageRow | Record<string, unknown>,
): TutorMessage {
  const record = row as unknown as Record<string, unknown>;
  const metadata = asRecordOrEmpty(record.metadata, "tutor_messages", "metadata");
  const hostedRole = reqString(record, "role", "tutor_messages");
  const role =
    hostedRole === "user"
      ? "learner"
      : hostedRole === "assistant"
        ? "tutor"
        : null;
  if (!role) {
    throw malformedRow("tutor_messages", '"role" is not a learner/tutor role.');
  }
  const mode: TutorMode = metadata.mode === "socratic" ? "socratic" : "grounded";
  return {
    id: reqString(record, "id", "tutor_messages"),
    threadId: reqString(record, "thread_id", "tutor_messages"),
    role,
    mode,
    text: reqString(record, "content", "tutor_messages"),
    citations: parseCitations(metadata.citations),
    createdAt: isoToMs(record.created_at, "tutor_messages", "created_at"),
  };
}

const PLAN_KINDS: readonly PlanBlockKind[] = [
  "review",
  "practice",
  "study",
  "paper",
];
const PLAN_STATES: readonly PlanBlockState[] = ["planned", "done", "skipped"];

export function mapPlanBlockRow(
  row: PlanBlockRow | Record<string, unknown>,
): PlanBlock {
  const record = row as unknown as Record<string, unknown>;
  const metadata = asRecordOrEmpty(record.metadata, "plan_blocks", "metadata");
  const kind = reqString(record, "kind", "plan_blocks") as PlanBlockKind;
  if (!PLAN_KINDS.includes(kind)) {
    throw malformedRow("plan_blocks", '"kind" is not a plan block kind.');
  }
  const state = reqString(record, "state", "plan_blocks") as PlanBlockState;
  if (!PLAN_STATES.includes(state)) {
    throw malformedRow("plan_blocks", '"state" is not a plan block state.');
  }
  return {
    id: reqString(record, "id", "plan_blocks"),
    date: reqString(record, "date", "plan_blocks"),
    kind,
    courseId: optString(record, "course_id", "plan_blocks"),
    topicId: typeof metadata.topicId === "string" ? metadata.topicId : null,
    minutes: reqNumber(record, "minutes", "plan_blocks"),
    state,
    movedFrom: optString(record, "moved_from", "plan_blocks"),
    order: reqNumber(record, "order_index", "plan_blocks"),
    createdAt: isoToMs(record.created_at, "plan_blocks", "created_at"),
    updatedAt: isoToMs(record.updated_at, "plan_blocks", "updated_at"),
  };
}

// Keep ErrorOverrideRow referenced for callers/tests that import the table type.
export type { ErrorOverrideRow };

export function mapErrorOverrideRow(
  row: ErrorOverrideRow | Record<string, unknown>,
): {
  id: string;
  answerId: string | null;
  errorKind: ErrorKind;
  action: "add" | "remove";
  createdAt: number;
} {
  const record = row as unknown as Record<string, unknown>;
  const kind = reqString(record, "error_kind", "error_overrides");
  if (!ERROR_KINDS.includes(kind as ErrorKind)) {
    throw malformedRow("error_overrides", '"error_kind" is unknown.');
  }
  const note = optString(record, "note", "error_overrides");
  return {
    id: reqString(record, "id", "error_overrides"),
    answerId: optString(record, "answer_id", "error_overrides"),
    errorKind: kind as ErrorKind,
    action: note === "remove" ? "remove" : "add",
    createdAt: isoToMs(record.created_at, "error_overrides", "created_at"),
  };
}

// Silence unused helper warnings for fields kept for future row validation.
export const __mapperInternals = {
  recordId,
  parseCriterionMarks,
  parseErrorKinds,
};
