/**
 * Hosted account import (server-only).
 *
 * Accepts the `manan-export/v2` envelope produced by `/api/account/export`,
 * rejects financial/audit/analytics tables, forces every inserted row's
 * `user_id` to the authenticated account, validates the main foreign keys and
 * uploads embedded media to the user's own private storage folder.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import {
  ALLOWED_UPLOAD_MIME_TYPES,
  buildUploadAssetPath,
  detectMagicMime,
  PAID_MAX_UPLOAD_BYTES,
  sanitizeUploadFilename,
  UPLOAD_BUCKET,
} from "@/lib/storage/uploads";

import { removeUserStorageObjects } from "./account-data";

export const HOSTED_IMPORT_FORMAT = "manan-export/v2" as const;

export const ACCOUNT_IMPORT_SAFE_TABLES = [
  "profiles",
  "user_settings",
  "user_course_context",
  "progress",
  "notes",
  "note_revisions",
  "media_assets",
  "sources",
  "chunks",
  "papers",
  "questions",
  "answers",
  "error_overrides",
  "practice_sessions",
  "exam_attempts",
  "exam_dates",
  "cards",
  "review_logs",
  "study_sessions",
  "tutor_threads",
  "tutor_messages",
  "plan_blocks",
] as const;

export type AccountImportSafeTable = (typeof ACCOUNT_IMPORT_SAFE_TABLES)[number];

export const ACCOUNT_IMPORT_FORBIDDEN_TABLES = [
  "ai_runs",
  "ai_tool_calls",
  "ai_raw_responses",
  "credit_ledger",
  "subscriptions",
  "purchases",
  "subscriptions_events",
  "audit_log",
  "analytics_events",
] as const;

const SAFE_TABLE_SET = new Set<string>(ACCOUNT_IMPORT_SAFE_TABLES);
const FORBIDDEN_TABLE_SET = new Set<string>(ACCOUNT_IMPORT_FORBIDDEN_TABLES);

export type HostedImportMode = "merge" | "replace";

export type HostedImportMedia = {
  assetId: string;
  storagePath: string;
  mimeType: (typeof ALLOWED_UPLOAD_MIME_TYPES)[number];
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  sha256?: string | null;
  base64: string;
};

export type HostedImportPayload = {
  format: typeof HOSTED_IMPORT_FORMAT;
  exportedAt?: string | number;
  data: Partial<Record<AccountImportSafeTable, Array<Record<string, unknown>>>>;
  media: HostedImportMedia[];
};

export type HostedImportSummary = {
  imported: Record<string, number>;
  skippedConflicts: number;
  mediaImported: number;
  mode: HostedImportMode;
};

export type AccountImportErrorCode =
  | "invalid_request"
  | "forbidden_table"
  | "referential_integrity";

export class AccountImportError extends Error {
  readonly code: AccountImportErrorCode;

  constructor(code: AccountImportErrorCode, message: string) {
    super(message);
    this.name = "AccountImportError";
    this.code = code;
  }
}

/** Columns accepted per table. `user_id` is never accepted from the payload. */
const TABLE_COLUMNS: Record<AccountImportSafeTable, readonly string[]> = {
  profiles: [
    "display_name",
    "cohort",
    "guardian_consent",
    "guardian_email",
    "created_at",
    "updated_at",
  ],
  user_settings: ["settings", "created_at", "updated_at"],
  user_course_context: [
    "id",
    "course_id",
    "syllabus_version_id",
    "cohort",
    "settings",
    "created_at",
    "updated_at",
  ],
  progress: [
    "id",
    "course_id",
    "content_point_id",
    "state",
    "mastery",
    "last_reviewed_at",
    "created_at",
    "updated_at",
  ],
  notes: [
    "id",
    "course_id",
    "topic_id",
    "title",
    "blocks",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  note_revisions: [
    "id",
    "note_id",
    "title",
    "blocks",
    "created_at",
  ],
  media_assets: [
    "id",
    "storage_path",
    "mime_type",
    "size_bytes",
    "width",
    "height",
    "sha256",
    "metadata",
    "created_at",
    "deleted_at",
  ],
  sources: [
    "id",
    "course_id",
    "topic_id",
    "kind",
    "title",
    "url",
    "storage_path",
    "metadata",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  chunks: [
    "id",
    "source_id",
    "content",
    "chunk_index",
    "token_count",
    "metadata",
    "created_at",
    "updated_at",
  ],
  papers: [
    "id",
    "course_id",
    "source_id",
    "kind",
    "title",
    "structure",
    "duration_minutes",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  questions: [
    "id",
    "paper_id",
    "topic_id",
    "kind",
    "origin",
    "prompt",
    "model_answer",
    "criteria",
    "marks",
    "sort_order",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  answers: [
    "id",
    "question_id",
    "response",
    "marks_awarded",
    "mark_total",
    "ai_mark",
    "is_estimate",
    "criteria_scores",
    "error_kinds",
    "quoted_answer",
    "next_step",
    "feedback",
    "ai_raw_response_id",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  error_overrides: [
    "id",
    "answer_id",
    "error_kind",
    "note",
    "created_at",
    "updated_at",
  ],
  practice_sessions: [
    "id",
    "paper_id",
    "mode",
    "state",
    "started_at",
    "completed_at",
    "created_at",
    "updated_at",
  ],
  exam_attempts: [
    "id",
    "paper_id",
    "state",
    "started_at",
    "submitted_at",
    "time_spent_seconds",
    "created_at",
    "updated_at",
  ],
  exam_dates: [
    "id",
    "course_id",
    "title",
    "exam_at",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  cards: [
    "id",
    "note_id",
    "topic_id",
    "content",
    "fsrs",
    "due",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  review_logs: [
    "id",
    "card_id",
    "rating",
    "duration_ms",
    "review",
    "created_at",
  ],
  study_sessions: [
    "id",
    "course_id",
    "source",
    "started_at",
    "ended_at",
    "duration_seconds",
    "created_at",
    "updated_at",
  ],
  tutor_threads: [
    "id",
    "course_id",
    "title",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
  tutor_messages: [
    "id",
    "thread_id",
    "role",
    "content",
    "metadata",
    "created_at",
  ],
  plan_blocks: [
    "id",
    "course_id",
    "title",
    "date",
    "kind",
    "minutes",
    "state",
    "moved_from",
    "order_index",
    "reason",
    "metadata",
    "created_at",
    "updated_at",
    "deleted_at",
  ],
};

const TABLES_WITHOUT_ID = new Set<AccountImportSafeTable>([
  "profiles",
  "user_settings",
]);

/** Parent-before-child order for writes (media_assets is handled separately). */
export const ACCOUNT_IMPORT_INSERT_ORDER: readonly AccountImportSafeTable[] = [
  "profiles",
  "user_settings",
  "user_course_context",
  "progress",
  "notes",
  "note_revisions",
  "sources",
  "chunks",
  "papers",
  "questions",
  "answers",
  "error_overrides",
  "practice_sessions",
  "exam_attempts",
  "exam_dates",
  "cards",
  "review_logs",
  "study_sessions",
  "tutor_threads",
  "tutor_messages",
  "plan_blocks",
];

/** Child-before-parent order for replace deletions. */
export const ACCOUNT_IMPORT_REPLACE_DELETE_ORDER: readonly AccountImportSafeTable[] =
  [
    "plan_blocks",
    "tutor_messages",
    "tutor_threads",
    "study_sessions",
    "review_logs",
    "cards",
    "exam_dates",
    "exam_attempts",
    "practice_sessions",
    "error_overrides",
    "answers",
    "questions",
    "papers",
    "chunks",
    "sources",
    "note_revisions",
    "notes",
    "media_assets",
    "progress",
    "user_course_context",
    "user_settings",
    "profiles",
  ];

type ForeignKeySpec = {
  table: AccountImportSafeTable;
  field: string;
  parent: AccountImportSafeTable;
  required: boolean;
};

const IMPORT_FOREIGN_KEYS: readonly ForeignKeySpec[] = [
  { table: "note_revisions", field: "note_id", parent: "notes", required: true },
  { table: "chunks", field: "source_id", parent: "sources", required: true },
  { table: "papers", field: "source_id", parent: "sources", required: false },
  { table: "questions", field: "paper_id", parent: "papers", required: true },
  { table: "answers", field: "question_id", parent: "questions", required: true },
  {
    table: "error_overrides",
    field: "answer_id",
    parent: "answers",
    required: false,
  },
  { table: "cards", field: "note_id", parent: "notes", required: false },
  { table: "review_logs", field: "card_id", parent: "cards", required: true },
  {
    table: "tutor_messages",
    field: "thread_id",
    parent: "tutor_threads",
    required: true,
  },
  {
    table: "practice_sessions",
    field: "paper_id",
    parent: "papers",
    required: false,
  },
  {
    table: "exam_attempts",
    field: "paper_id",
    parent: "papers",
    required: false,
  },
];

const SAFE_SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

const SafeAssetIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine(
    (value) => SAFE_SEGMENT_PATTERN.test(value) && !value.includes(".."),
    "Media asset id is not a safe path segment.",
  );

const HostedImportMediaSchema = z
  .object({
    assetId: SafeAssetIdSchema,
    storagePath: z.string().trim().min(1).max(512),
    mimeType: z.enum(ALLOWED_UPLOAD_MIME_TYPES),
    sizeBytes: z.number().int().positive().max(PAID_MAX_UPLOAD_BYTES),
    width: z.number().int().positive().max(20_000).nullable().optional(),
    height: z.number().int().positive().max(20_000).nullable().optional(),
    sha256: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{64}$/, "Media sha256 must be 64 hex characters.")
      .nullable()
      .optional(),
    base64: z
      .string()
      .min(1)
      .max(Math.ceil((PAID_MAX_UPLOAD_BYTES * 4) / 3) + 4),
  })
  .strict();

const EnvelopeFields = {
  format: z.string(),
  exportedAt: z.unknown().optional(),
  user: z.unknown().optional(),
  data: z.unknown(),
  media: z.unknown().optional(),
};

const HostedImportEnvelopeSchema = z.object(EnvelopeFields).strict();
const HostedImportRequestSchema = z
  .object({
    ...EnvelopeFields,
    mode: z.enum(["merge", "replace"]).optional(),
  })
  .strict();
const HostedImportWrapperSchema = z
  .object({
    payload: z.unknown(),
    mode: z.enum(["merge", "replace"]).optional(),
  })
  .strict();

function zodMessage(error: z.ZodError, fallback: string): string {
  const issue = error.issues[0];
  if (!issue) return fallback;
  const path = issue.path.length
    ? `${issue.path.map(String).join(".")}: `
    : "";
  return `${path}${issue.message}`;
}

function parseMediaFilename(storagePath: string, assetId: string): string {
  const parts = storagePath.split("/");
  if (parts.length !== 3) {
    throw new AccountImportError(
      "invalid_request",
      `Media asset ${assetId} has an invalid storage path.`,
    );
  }
  const [folder, assetSegment, filename] = parts;
  if (
    !SAFE_SEGMENT_PATTERN.test(folder) ||
    folder.includes("..") ||
    assetSegment !== assetId
  ) {
    throw new AccountImportError(
      "invalid_request",
      `Media asset ${assetId} has an invalid storage path.`,
    );
  }
  if (!filename || sanitizeUploadFilename(filename) !== filename) {
    throw new AccountImportError(
      "invalid_request",
      `Media asset ${assetId} has an unsafe file name.`,
    );
  }
  return filename;
}

function parseRows(
  table: AccountImportSafeTable,
  raw: unknown,
): Array<Record<string, unknown>> {
  if (!Array.isArray(raw)) {
    throw new AccountImportError(
      "invalid_request",
      `Table "${table}" must be an array of rows.`,
    );
  }
  const rows: Array<Record<string, unknown>> = [];
  for (let index = 0; index < raw.length; index += 1) {
    const value = raw[index];
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new AccountImportError(
        "invalid_request",
        `Row ${index + 1} in "${table}" must be an object.`,
      );
    }
    const record = value as Record<string, unknown>;
    const requiresId = !TABLES_WITHOUT_ID.has(table);
    if (requiresId) {
      const id = record.id;
      if (typeof id !== "string" || !id.trim() || id.length > 128) {
        throw new AccountImportError(
          "invalid_request",
          `Row ${index + 1} in "${table}" is missing a valid id.`,
        );
      }
    }
    const picked: Record<string, unknown> = {};
    for (const column of TABLE_COLUMNS[table]) {
      if (
        Object.prototype.hasOwnProperty.call(record, column) &&
        record[column] !== undefined
      ) {
        picked[column] = record[column];
      }
    }
    if (requiresId) picked.id = record.id as string;
    rows.push(picked);
  }
  return rows;
}

function parseEnvelope(envelope: {
  format: string;
  exportedAt?: unknown;
  data: unknown;
  media?: unknown;
}): HostedImportPayload {
  if (envelope.format !== HOSTED_IMPORT_FORMAT) {
    throw new AccountImportError(
      "invalid_request",
      `This file is not a Manan hosted export (expected format "${HOSTED_IMPORT_FORMAT}").`,
    );
  }
  if (
    !envelope.data ||
    typeof envelope.data !== "object" ||
    Array.isArray(envelope.data)
  ) {
    throw new AccountImportError(
      "invalid_request",
      "The export is missing its table data.",
    );
  }
  const rawData = envelope.data as Record<string, unknown>;
  const keys = Object.keys(rawData);
  const forbidden = keys.filter((key) => FORBIDDEN_TABLE_SET.has(key));
  const unexpected = keys.filter(
    (key) => !SAFE_TABLE_SET.has(key) && !FORBIDDEN_TABLE_SET.has(key),
  );
  if (forbidden.length > 0 || unexpected.length > 0) {
    const parts: string[] = [];
    if (forbidden.length > 0) {
      parts.push(`forbidden tables: ${forbidden.join(", ")}`);
    }
    if (unexpected.length > 0) {
      parts.push(`unexpected tables: ${unexpected.join(", ")}`);
    }
    throw new AccountImportError(
      forbidden.length > 0 ? "forbidden_table" : "invalid_request",
      `This export cannot be imported because it contains ${parts.join("; ")}. Credits, subscriptions, AI runs, audit and analytics data are never imported.`,
    );
  }

  const data: HostedImportPayload["data"] = {};
  for (const table of ACCOUNT_IMPORT_SAFE_TABLES) {
    if (!Object.prototype.hasOwnProperty.call(rawData, table)) continue;
    data[table] = parseRows(table, rawData[table]);
  }

  let media: HostedImportMedia[] = [];
  if (envelope.media !== undefined) {
    if (!Array.isArray(envelope.media)) {
      throw new AccountImportError(
        "invalid_request",
        "The export media list must be an array.",
      );
    }
    const seen = new Set<string>();
    media = envelope.media.map((entry, index) => {
      const parsed = HostedImportMediaSchema.safeParse(entry);
      if (!parsed.success) {
        throw new AccountImportError(
          "invalid_request",
          `Media entry ${index + 1}: ${zodMessage(parsed.error, "invalid media entry")}`,
        );
      }
      const item = parsed.data;
      if (seen.has(item.assetId)) {
        throw new AccountImportError(
          "invalid_request",
          `Media asset ${item.assetId} appears more than once.`,
        );
      }
      parseMediaFilename(item.storagePath, item.assetId);
      seen.add(item.assetId);
      return item;
    });
  }

  const payload: HostedImportPayload = {
    format: HOSTED_IMPORT_FORMAT,
    data,
    media,
  };
  if (
    typeof envelope.exportedAt === "string" ||
    typeof envelope.exportedAt === "number"
  ) {
    payload.exportedAt = envelope.exportedAt;
  }
  return payload;
}

/** Validate a hosted export file (without its `mode` field). */
export function parseHostedImportPayload(raw: unknown): HostedImportPayload {
  const parsed = HostedImportEnvelopeSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AccountImportError(
      "invalid_request",
      zodMessage(parsed.error, "The import file was not valid."),
    );
  }
  return parseEnvelope({
    format: parsed.data.format,
    exportedAt: parsed.data.exportedAt,
    data: parsed.data.data,
    media: parsed.data.media,
  });
}

/** Validate the route body: a hosted export with an optional `mode`. */
export function parseHostedImportRequest(raw: unknown): {
  payload: HostedImportPayload;
  mode: HostedImportMode;
} {
  if (
    raw &&
    typeof raw === "object" &&
    !Array.isArray(raw) &&
    Object.prototype.hasOwnProperty.call(raw, "payload") &&
    !Object.prototype.hasOwnProperty.call(raw, "format")
  ) {
    const wrapped = HostedImportWrapperSchema.safeParse(raw);
    if (!wrapped.success) {
      throw new AccountImportError(
        "invalid_request",
        zodMessage(wrapped.error, "The import request was not valid."),
      );
    }
    return {
      payload: parseHostedImportPayload(wrapped.data.payload),
      mode: wrapped.data.mode ?? "merge",
    };
  }
  const parsed = HostedImportRequestSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AccountImportError(
      "invalid_request",
      zodMessage(parsed.error, "The import request was not valid."),
    );
  }
  const payload = parseEnvelope({
    format: parsed.data.format,
    exportedAt: parsed.data.exportedAt,
    data: parsed.data.data,
    media: parsed.data.media,
  });
  return { payload, mode: parsed.data.mode ?? "merge" };
}

function decodeBase64(value: string): Uint8Array {
  const normalized = value.trim();
  if (
    !normalized ||
    normalized.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)
  ) {
    throw new AccountImportError(
      "invalid_request",
      "Media data is not valid base64.",
    );
  }
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Decode and verify one media entry before any destructive work begins. */
export function decodeImportMedia(entry: HostedImportMedia): {
  bytes: Uint8Array;
  filename: string;
} {
  const bytes = decodeBase64(entry.base64);
  if (bytes.byteLength === 0 || bytes.byteLength > PAID_MAX_UPLOAD_BYTES) {
    throw new AccountImportError(
      "invalid_request",
      `Media asset ${entry.assetId} is empty or exceeds the 25 MB limit.`,
    );
  }
  if (detectMagicMime(bytes) !== entry.mimeType) {
    throw new AccountImportError(
      "invalid_request",
      `Media asset ${entry.assetId} does not match its declared MIME type.`,
    );
  }
  return {
    bytes,
    filename: parseMediaFilename(entry.storagePath, entry.assetId),
  };
}

type ExistingRow = { id?: unknown; user_id?: unknown };

async function fetchExistingRowsByIds(
  admin: SupabaseClient,
  table: string,
  ids: string[],
): Promise<ExistingRow[]> {
  const unique = Array.from(new Set(ids));
  if (unique.length === 0) return [];
  const { data, error } = await admin
    .from(table)
    .select("id, user_id")
    .in("id", unique);
  if (error) {
    throw new Error(`Could not check existing ${table} rows.`);
  }
  return Array.isArray(data) ? (data as ExistingRow[]) : [];
}

async function assertReferentialIntegrity(
  admin: SupabaseClient,
  userId: string,
  mode: HostedImportMode,
  rowsByTable: Partial<
    Record<AccountImportSafeTable, Array<Record<string, unknown>>>
  >,
): Promise<void> {
  const payloadIds = new Map<AccountImportSafeTable, Set<string>>();
  for (const table of ACCOUNT_IMPORT_INSERT_ORDER) {
    if (TABLES_WITHOUT_ID.has(table)) continue;
    payloadIds.set(
      table,
      new Set((rowsByTable[table] ?? []).map((row) => String(row.id))),
    );
  }

  const neededExisting = new Map<
    AccountImportSafeTable,
    Map<string, { table: AccountImportSafeTable; field: string }>
  >();

  for (const table of ACCOUNT_IMPORT_INSERT_ORDER) {
    const specs = IMPORT_FOREIGN_KEYS.filter((spec) => spec.table === table);
    if (specs.length === 0) continue;
    for (const row of rowsByTable[table] ?? []) {
      for (const spec of specs) {
        const ref = row[spec.field];
        if (ref === null || ref === undefined) {
          if (spec.required) {
            throw new AccountImportError(
              "referential_integrity",
              `A "${table}" row is missing its required ${spec.field} reference.`,
            );
          }
          continue;
        }
        if (typeof ref !== "string" || !ref) {
          throw new AccountImportError(
            "referential_integrity",
            `A "${table}" row has an invalid ${spec.field} reference.`,
          );
        }
        if (payloadIds.get(spec.parent)?.has(ref)) continue;
        if (mode === "replace") {
          throw new AccountImportError(
            "referential_integrity",
            `A "${table}" row references a ${spec.parent} id that is not in the import file.`,
          );
        }
        let refs = neededExisting.get(spec.parent);
        if (!refs) {
          refs = new Map();
          neededExisting.set(spec.parent, refs);
        }
        if (!refs.has(ref)) {
          refs.set(ref, { table, field: spec.field });
        }
      }
    }
  }

  for (const [parent, refs] of neededExisting) {
    const ids = Array.from(refs.keys());
    const { data, error } = await admin
      .from(parent)
      .select("id")
      .eq("user_id", userId)
      .in("id", ids);
    if (error) {
      throw new Error(`Could not validate existing ${parent} rows.`);
    }
    const found = new Set(
      (Array.isArray(data) ? data : [])
        .map((row) => (row as { id?: unknown }).id)
        .filter((id): id is string => typeof id === "string"),
    );
    for (const [ref, source] of refs) {
      if (!found.has(ref)) {
        throw new AccountImportError(
          "referential_integrity",
          `A "${source.table}" row references a missing ${parent} id in ${source.field}.`,
        );
      }
    }
  }
}

function rowUserConflictIds(
  existing: ExistingRow[],
  userId: string,
): Set<string> {
  const ids = new Set<string>();
  for (const row of existing) {
    if (
      typeof row.id === "string" &&
      typeof row.user_id === "string" &&
      row.user_id !== userId
    ) {
      ids.add(row.id);
    }
  }
  return ids;
}

const COMPOSITE_UNIQUE_KEYS: Partial<
  Record<AccountImportSafeTable, readonly string[]>
> = {
  user_course_context: ["course_id"],
  progress: ["course_id", "content_point_id"],
};

function compositeKey(
  row: Record<string, unknown>,
  columns: readonly string[],
): string {
  return columns.map((column) => JSON.stringify(row[column] ?? null)).join("|");
}

async function filterCompositeConflicts(
  admin: SupabaseClient,
  userId: string,
  mode: HostedImportMode,
  table: AccountImportSafeTable,
  rows: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  const columns = COMPOSITE_UNIQUE_KEYS[table];
  if (!columns || rows.length === 0) return rows;
  const existingKeys = new Set<string>();
  if (mode === "merge") {
    const selectColumns = ["id", ...columns].join(", ");
    const { data, error } = await admin
      .from(table)
      .select(selectColumns)
      .eq("user_id", userId);
    if (error) {
      throw new Error(`Could not check existing ${table} rows.`);
    }
    for (const row of Array.isArray(data) ? data : []) {
      existingKeys.add(
        compositeKey(row as unknown as Record<string, unknown>, columns),
      );
    }
  }
  const seen = new Set<string>();
  const result: Array<Record<string, unknown>> = [];
  for (const row of rows) {
    const key = compositeKey(row, columns);
    if (seen.has(key) || existingKeys.has(key)) continue;
    seen.add(key);
    result.push(row);
  }
  return result;
}

function cleanupStorageBestEffort(
  storage: unknown,
  paths: string[],
): Promise<void> {
  if (paths.length === 0) return Promise.resolve();
  const remove = (storage as { remove?: (paths: string[]) => Promise<unknown> })
    ?.remove;
  if (typeof remove !== "function") return Promise.resolve();
  return Promise.resolve()
    .then(() => remove.call(storage, paths))
    .then(
      () => undefined,
      () => undefined,
    );
}

/**
 * Import a hosted export for `userId` using the service-role client.
 *
 * - `merge`: upserts with `ignoreDuplicates`, so existing rows (including
 *   another account's row with a colliding id) are never overwritten.
 * - `replace`: deletes only this user's safe content rows and media first,
 *   then writes the payload in dependency order.
 */
export async function importHostedAccountData(
  admin: SupabaseClient,
  userId: string,
  payloadInput: HostedImportPayload | unknown,
  options: { mode?: HostedImportMode; now?: () => number } = {},
): Promise<HostedImportSummary> {
  if (!userId) throw new Error("A user id is required.");
  const payload = parseHostedImportPayload(payloadInput);
  const mode: HostedImportMode = options.mode === "replace" ? "replace" : "merge";
  const now = options.now ?? Date.now;

  // Decode and verify every media entry before touching existing data.
  const decodedMedia = new Map<string, { bytes: Uint8Array; filename: string }>();
  for (const entry of payload.media) {
    decodedMedia.set(entry.assetId, decodeImportMedia(entry));
  }

  // Protect against colliding ids owned by other accounts and child rows that
  // would reference a skipped foreign-owned parent.
  const otherUserIds = new Map<AccountImportSafeTable, Set<string>>();
  for (const table of ACCOUNT_IMPORT_INSERT_ORDER) {
    if (TABLES_WITHOUT_ID.has(table)) continue;
    const rows = payload.data[table];
    if (!rows || rows.length === 0) continue;
    const existing = await fetchExistingRowsByIds(
      admin,
      table,
      rows.map((row) => String(row.id)),
    );
    const conflicts = rowUserConflictIds(existing, userId);
    if (conflicts.size > 0) otherUserIds.set(table, conflicts);
  }
  const foreignMediaConflicts = new Set<string>();
  const sameUserMediaExisting = new Set<string>();
  if (payload.media.length > 0) {
    const existingMedia = await fetchExistingRowsByIds(
      admin,
      "media_assets",
      payload.media.map((entry) => entry.assetId),
    );
    for (const row of existingMedia) {
      if (typeof row.id !== "string") continue;
      if (row.user_id === userId) sameUserMediaExisting.add(row.id);
      else foreignMediaConflicts.add(row.id);
    }
  }

  let skippedConflicts = 0;
  const insertRows: Partial<
    Record<AccountImportSafeTable, Array<Record<string, unknown>>>
  > = {};
  for (const table of ACCOUNT_IMPORT_INSERT_ORDER) {
    if (!Object.prototype.hasOwnProperty.call(payload.data, table)) continue;
    const rows = payload.data[table] ?? [];
    const specs = IMPORT_FOREIGN_KEYS.filter((spec) => spec.table === table);
    const filtered: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const id = String(row.id ?? "");
      if (!TABLES_WITHOUT_ID.has(table) && otherUserIds.get(table)?.has(id)) {
        skippedConflicts += 1;
        continue;
      }
      let blocked = false;
      for (const spec of specs) {
        const ref = row[spec.field];
        if (
          typeof ref === "string" &&
          otherUserIds.get(spec.parent)?.has(ref)
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        skippedConflicts += 1;
        continue;
      }
      filtered.push(row);
    }
    insertRows[table] = filtered;
  }

  await assertReferentialIntegrity(admin, userId, mode, insertRows);

  if (mode === "replace") {
    for (const table of ACCOUNT_IMPORT_REPLACE_DELETE_ORDER) {
      const { error } = await admin
        .from(table)
        .delete()
        .eq("user_id", userId);
      if (error) {
        throw new Error(`Could not clear existing ${table} rows.`);
      }
    }
    await removeUserStorageObjects(admin, userId);
  }

  const imported: Record<string, number> = {};
  for (const table of ACCOUNT_IMPORT_INSERT_ORDER) {
    const rows = insertRows[table];
    if (rows === undefined) continue;
    const conflictFiltered = await filterCompositeConflicts(
      admin,
      userId,
      mode,
      table,
      rows,
    );
    skippedConflicts += rows.length - conflictFiltered.length;
    const prepared = conflictFiltered.map((row) => {
      const next: Record<string, unknown> = { ...row, user_id: userId };
      if (table === "answers") next.ai_raw_response_id = null;
      return next;
    });
    const conflictColumn =
      table === "profiles" || table === "user_settings" ? "user_id" : "id";
    let inserted = 0;
    for (let index = 0; index < prepared.length; index += 500) {
      const chunk = prepared.slice(index, index + 500);
      const { data, error } = await admin
        .from(table)
        .upsert(chunk, { onConflict: conflictColumn, ignoreDuplicates: true })
        .select(conflictColumn);
      if (error) {
        throw new Error(`Could not import ${table} rows.`);
      }
      const count = Array.isArray(data) ? data.length : chunk.length;
      inserted += count;
      skippedConflicts += chunk.length - count;
    }
    imported[table] = inserted;
  }

  let mediaImported = 0;
  if (payload.media.length > 0) {
    const metadataById = new Map<string, Record<string, unknown>>();
    for (const row of payload.data.media_assets ?? []) {
      metadataById.set(String(row.id), row);
    }
    const eligible = payload.media.filter((entry) => {
      if (foreignMediaConflicts.has(entry.assetId)) {
        skippedConflicts += 1;
        return false;
      }
      if (mode === "merge" && sameUserMediaExisting.has(entry.assetId)) {
        skippedConflicts += 1;
        return false;
      }
      return true;
    });

    if (eligible.length > 0) {
      const storage = admin.storage?.from(UPLOAD_BUCKET);
      if (!storage || typeof storage.upload !== "function") {
        throw new Error("Media storage is not configured for this import.");
      }
      const uploadedPaths: string[] = [];
      const mediaRows: Array<Record<string, unknown>> = [];
      const pathByAssetId = new Map<string, string>();
      try {
        for (const entry of eligible) {
          const decoded = decodedMedia.get(entry.assetId);
          if (!decoded) throw new Error("Missing decoded media.");
          const newPath = buildUploadAssetPath(
            userId,
            entry.assetId,
            decoded.filename,
          );
          const { error: uploadError } = await storage.upload(
            newPath,
            decoded.bytes,
            { upsert: false },
          );
          if (uploadError) throw new Error("upload failed");
          uploadedPaths.push(newPath);
          pathByAssetId.set(entry.assetId, newPath);
          const metadata = metadataById.get(entry.assetId);
          const nowIso = new Date(now()).toISOString();
          mediaRows.push({
            id: entry.assetId,
            user_id: userId,
            storage_path: newPath,
            mime_type: entry.mimeType,
            size_bytes: decoded.bytes.byteLength,
            width: entry.width ?? null,
            height: entry.height ?? null,
            sha256:
              typeof entry.sha256 === "string"
                ? entry.sha256.toLowerCase()
                : null,
            metadata: metadata?.metadata ?? {},
            created_at:
              typeof metadata?.created_at === "string"
                ? metadata.created_at
                : nowIso,
            deleted_at:
              typeof metadata?.deleted_at === "string"
                ? metadata.deleted_at
                : null,
          });
        }
      } catch {
        await cleanupStorageBestEffort(storage, uploadedPaths);
        throw new Error(
          "Could not import media files into storage. Newly uploaded files were cleaned up.",
        );
      }

      let result: { data?: unknown; error?: unknown };
      try {
        result = await admin
          .from("media_assets")
          .upsert(mediaRows, { onConflict: "id", ignoreDuplicates: true })
          .select("id");
      } catch {
        await cleanupStorageBestEffort(storage, uploadedPaths);
        throw new Error("Could not record imported media assets.");
      }
      if (result.error) {
        await cleanupStorageBestEffort(storage, uploadedPaths);
        throw new Error("Could not record imported media assets.");
      }
      if (Array.isArray(result.data)) {
        const insertedIds = new Set(
          (result.data as Array<{ id?: unknown }>)
            .map((row) => row?.id)
            .filter((id): id is string => typeof id === "string"),
        );
        const unusedPaths: string[] = [];
        for (const entry of eligible) {
          if (insertedIds.has(entry.assetId)) continue;
          const path = pathByAssetId.get(entry.assetId);
          if (path) unusedPaths.push(path);
        }
        await cleanupStorageBestEffort(storage, unusedPaths);
        mediaImported = insertedIds.size;
      } else {
        mediaImported = mediaRows.length;
      }
      skippedConflicts += eligible.length - mediaImported;
    }
  }

  return { imported, skippedConflicts, mediaImported, mode };
}
