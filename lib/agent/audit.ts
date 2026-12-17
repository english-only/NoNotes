/**
 * Tool-call audit trail (SPEC §14.5, §14.9, §20.5).
 *
 * Every agent tool call is recorded with a stable SHA-256 hash of its
 * canonicalised arguments — never the raw arguments, raw results, user PII or
 * provider output. The hosted deployment persists these records to the
 * `ai_tool_calls` table through its server adapter; this module provides the
 * shared record shape plus a bounded in-memory sink for local/demo mode and
 * tests.
 */

import { createHash, randomUUID } from "node:crypto";

export const AI_TOOL_CALLS_TABLE = "ai_tool_calls" as const;

export type ToolAuditStatus =
  | "executed"
  | "denied"
  | "confirmation_required"
  | "invalid_args"
  | "handler_error"
  | "timeout"
  | "aborted";

export type ToolAuditRecord = {
  id: string;
  table: typeof AI_TOOL_CALLS_TABLE;
  userId: string;
  tool: string;
  /** SHA-256 hex of the canonicalised tool arguments. Never the raw args. */
  argsHash: string;
  risk: "low" | "medium" | "high" | "unknown";
  status: ToolAuditStatus;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  errorCode?: string;
  /** Safe, content-free result summary such as "ok" or an error code. */
  resultSummary?: string;
};

export type ToolAuditInput = {
  userId: string;
  tool: string;
  args: unknown;
  risk?: ToolAuditRecord["risk"];
  status: ToolAuditStatus;
  startedAt?: number;
  finishedAt?: number;
  now?: number;
  errorCode?: string;
  resultSummary?: string;
};

export type AuditSink = {
  append: (record: ToolAuditRecord) => void | Promise<void>;
};

export type MemoryAuditSink = AuditSink & {
  records: ToolAuditRecord[];
  clear: () => void;
};

function canonicalize(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null) return null;
  const type = typeof value;
  if (type === "string" || type === "boolean") return value;
  if (type === "number") {
    return Number.isFinite(value as number) ? value : String(value);
  }
  if (type === "bigint") return `${String(value)}n`;
  if (type === "undefined") return null;
  if (type === "function" || type === "symbol") return `[${type}]`;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item, seen));
  }
  if (typeof value === "object") {
    if (seen.has(value as object)) return "[Circular]";
    seen.add(value as object);
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const entry = record[key];
      if (entry === undefined) continue;
      out[key] = canonicalize(entry, seen);
    }
    seen.delete(value as object);
    return out;
  }
  return String(value);
}

/** Stable JSON representation: object keys sorted recursively. */
export function canonicalizeArgs(args: unknown): string {
  return JSON.stringify(canonicalize(args, new WeakSet<object>()));
}

/** SHA-256 hex digest of the canonicalised arguments. */
export function hashArgs(args: unknown): string {
  return createHash("sha256").update(canonicalizeArgs(args)).digest("hex");
}

export function createMemoryAuditSink(maxRecords = 5_000): MemoryAuditSink {
  const records: ToolAuditRecord[] = [];
  const limit = Math.max(1, maxRecords);
  return {
    records,
    append: (record) => {
      records.push(record);
      if (records.length > limit) records.splice(0, records.length - limit);
    },
    clear: () => {
      records.length = 0;
    },
  };
}

const defaultAuditSink = createMemoryAuditSink();

export function getDefaultAuditSink(): MemoryAuditSink {
  return defaultAuditSink;
}

function iso(timestamp: number): string {
  return new Date(timestamp).toISOString();
}

/** Build a content-free audit record from a tool call. */
export function buildToolAuditRecord(input: ToolAuditInput): ToolAuditRecord {
  const finished = input.finishedAt ?? input.now ?? Date.now();
  const started = input.startedAt ?? finished;
  const userId = input.userId.slice(0, 120);
  const tool = input.tool.slice(0, 120);
  return {
    id: randomUUID(),
    table: AI_TOOL_CALLS_TABLE,
    userId,
    tool,
    argsHash: hashArgs(input.args),
    risk: input.risk ?? "unknown",
    status: input.status,
    startedAt: iso(started),
    finishedAt: iso(finished),
    durationMs: Math.max(0, finished - started),
    ...(input.errorCode ? { errorCode: input.errorCode.slice(0, 80) } : {}),
    ...(input.resultSummary
      ? { resultSummary: input.resultSummary.slice(0, 120) }
      : {}),
  };
}

/**
 * Append one audit record to the given sink (default: process-local memory)
 * and return the record synchronously. Async sink rejections are attached to
 * a no-op handler here for backward compatibility; callers that need explicit
 * failure handling (tool execution, hosted persistence) must await
 * `appendToolAudit` instead.
 */
export function recordToolCall(
  input: ToolAuditInput,
  sink: AuditSink = defaultAuditSink,
): ToolAuditRecord {
  const record = buildToolAuditRecord(input);
  const appended = sink.append(record);
  if (
    appended &&
    typeof (appended as PromiseLike<void>).then === "function"
  ) {
    void Promise.resolve(appended).catch(() => undefined);
  }
  return record;
}

/**
 * Await persistence of one audit record. Propagates sink failures so callers
 * can fail closed before side effects (or report failure after them).
 */
export async function appendToolAudit(
  input: ToolAuditInput,
  sink: AuditSink = defaultAuditSink,
): Promise<ToolAuditRecord> {
  const record = buildToolAuditRecord(input);
  await sink.append(record);
  return record;
}

/** Test-only: clear the default in-memory audit trail. */
export function __resetAuditForTests(): void {
  defaultAuditSink.clear();
}
