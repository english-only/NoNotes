/**
 * Durable hosted AI run reservation/completion adapter (SPEC §14.2, §14.6, §14.8).
 *
 * `ai_runs` and `ai_raw_responses` are service-role-only tables. Hosted route
 * handlers use the `reserve_ai_run` and `complete_ai_run` RPCs to claim an
 * idempotency key, replay completed output, and record terminal usage/audit
 * state. Raw provider output and internal provider cost are written for audit
 * only and are never logged or returned to the client as cost.
 */

import { z } from "zod";

import { getSupabaseServiceRoleConfig } from "@/lib/auth/config";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";

export type HostedRunStatus =
  | "pending"
  | "streaming"
  | "completed"
  | "failed"
  | "cancelled";

export type CompleteHostedAiRunStatus = "completed" | "failed" | "cancelled";

export type ReserveHostedAiRunInput = {
  userId: string;
  kind: string;
  model: string;
  idempotencyKey?: string | null;
};

export type ReserveHostedAiRunResult =
  | {
      state: "reserved";
      runId: string;
      status: HostedRunStatus;
      retried?: boolean;
    }
  | {
      state: "in_progress";
      runId: string;
      status: HostedRunStatus;
    }
  | {
      state: "completed";
      runId: string;
      status: HostedRunStatus;
      text: string;
      model: string;
      credits: number;
      inputTokens: number;
      outputTokens: number;
      rawKind: string | null;
    };

export type CompleteHostedAiRunInput = {
  runId: string;
  userId: string;
  status: CompleteHostedAiRunStatus;
  credits: number;
  inputTokens: number;
  outputTokens: number;
  providerCostAud?: number | null;
  latencyMs: number;
  errorCode?: string | null;
  rawOutput?: string | null;
  rawKind?: string | null;
};

export type HostedRunsErrorCode =
  | "config"
  | "invalid_args"
  | "rpc_error"
  | "invalid_response";

export type HostedRunsOperation = "reserve" | "complete";

export class HostedRunsError extends Error {
  readonly code: HostedRunsErrorCode;
  readonly operation: HostedRunsOperation;

  constructor(
    code: HostedRunsErrorCode,
    operation: HostedRunsOperation,
    message: string,
  ) {
    super(message);
    this.name = "HostedRunsError";
    this.code = code;
    this.operation = operation;
  }
}

type RpcError = { message?: string } | string | null | undefined;

export type HostedRunsRpcResult = {
  data: unknown;
  error: RpcError;
};

/** Minimal Supabase-like surface needed by this module (injectable in tests). */
export interface HostedRunsClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<HostedRunsRpcResult>;
}

export type HostedRunsOptions = {
  client?: HostedRunsClient;
  clock?: () => number;
};

const STATUS_VALUES = [
  "pending",
  "streaming",
  "completed",
  "failed",
  "cancelled",
] as const;

const COMPLETE_STATUSES = ["completed", "failed", "cancelled"] as const;

const ERROR_MESSAGES: Record<HostedRunsErrorCode, string> = {
  config: "Hosted AI runs are not configured on this deployment.",
  invalid_args: "The hosted AI run request was not valid.",
  rpc_error: "Could not record the hosted AI run.",
  invalid_response: "The hosted AI run service returned an unexpected response.",
};

function runsError(
  code: HostedRunsErrorCode,
  operation: HostedRunsOperation,
): HostedRunsError {
  return new HostedRunsError(code, operation, ERROR_MESSAGES[code]);
}

const RunId = z.string().trim().min(1);
const RunStatus = z.enum(STATUS_VALUES);

const ReserveResponseSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("reserved"),
    run_id: RunId,
    status: RunStatus,
    retried: z.boolean().optional(),
  }),
  z.object({
    state: z.literal("in_progress"),
    run_id: RunId,
    status: RunStatus,
  }),
  z.object({
    state: z.literal("completed"),
    run_id: RunId,
    status: RunStatus,
    model: z.string().trim().min(1),
    credits: z.number().int().min(0),
    input_tokens: z.number().int().min(0),
    output_tokens: z.number().int().min(0),
    raw_output: z.string(),
    raw_kind: z.string().nullable().optional(),
  }),
]);

/** True when the server has Supabase URL + service-role credentials. */
export function isHostedRunsConfigured(): boolean {
  return getSupabaseServiceRoleConfig() !== null;
}

function resolveClient(options: HostedRunsOptions | undefined): HostedRunsClient {
  if (options?.client) return options.client;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw runsError("config", "reserve");
  return admin as unknown as HostedRunsClient;
}

function assertId(
  value: unknown,
  operation: HostedRunsOperation,
): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw runsError("invalid_args", operation);
  }
  return value.trim();
}

function assertNonNegativeInteger(
  value: unknown,
  operation: HostedRunsOperation,
): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw runsError("invalid_args", operation);
  }
  return value;
}

function assertNonNegativeNumber(
  value: unknown,
  operation: HostedRunsOperation,
): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw runsError("invalid_args", operation);
  }
  return value;
}

async function callRpc(
  client: HostedRunsClient,
  operation: HostedRunsOperation,
  fn: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  let result: HostedRunsRpcResult;
  try {
    result = await client.rpc(fn, args);
  } catch {
    throw runsError("rpc_error", operation);
  }
  if (!result || result.error) {
    throw runsError("rpc_error", operation);
  }
  return result.data;
}

/**
 * Reserve a hosted AI run. Returns `reserved` with a run id to continue,
 * `in_progress` when another request holds the idempotency key, or
 * `completed` with the stored replay output.
 */
export async function reserveHostedAiRun(
  input: ReserveHostedAiRunInput,
  options?: HostedRunsOptions,
): Promise<ReserveHostedAiRunResult> {
  if (!input || typeof input !== "object") {
    throw runsError("invalid_args", "reserve");
  }
  const userId = assertId(input.userId, "reserve");
  const kind = assertId(input.kind, "reserve");
  const model = assertId(input.model, "reserve");
  let idempotencyKey: string | null = null;
  if (input.idempotencyKey !== undefined && input.idempotencyKey !== null) {
    if (typeof input.idempotencyKey !== "string") {
      throw runsError("invalid_args", "reserve");
    }
    const trimmed = input.idempotencyKey.trim();
    if (!trimmed || trimmed.length > 128) {
      throw runsError("invalid_args", "reserve");
    }
    idempotencyKey = trimmed;
  }

  const client = resolveClient(options);
  const data = await callRpc(client, "reserve", "reserve_ai_run", {
    p_user_id: userId,
    p_kind: kind,
    p_model: model,
    p_idempotency_key: idempotencyKey,
  });

  const parsed = ReserveResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw runsError("invalid_response", "reserve");
  }
  const record = parsed.data;
  if (record.state === "reserved") {
    return {
      state: "reserved",
      runId: record.run_id,
      status: record.status,
      ...(record.retried !== undefined ? { retried: record.retried } : {}),
    };
  }
  if (record.state === "in_progress") {
    return {
      state: "in_progress",
      runId: record.run_id,
      status: record.status,
    };
  }
  return {
    state: "completed",
    runId: record.run_id,
    status: record.status,
    text: record.raw_output,
    model: record.model,
    credits: record.credits,
    inputTokens: record.input_tokens,
    outputTokens: record.output_tokens,
    rawKind: record.raw_kind ?? null,
  };
}

/**
 * Record the terminal state of a hosted AI run. Provider cost and raw output
 * are internal audit fields only; they are never logged or returned to clients.
 */
export async function completeHostedAiRun(
  input: CompleteHostedAiRunInput,
  options?: HostedRunsOptions,
): Promise<void> {
  if (!input || typeof input !== "object") {
    throw runsError("invalid_args", "complete");
  }
  const runId = assertId(input.runId, "complete");
  const userId = assertId(input.userId, "complete");
  if (
    typeof input.status !== "string" ||
    !(COMPLETE_STATUSES as readonly string[]).includes(input.status)
  ) {
    throw runsError("invalid_args", "complete");
  }
  const status = input.status as CompleteHostedAiRunStatus;
  const credits = assertNonNegativeInteger(input.credits, "complete");
  const inputTokens = assertNonNegativeInteger(input.inputTokens, "complete");
  const outputTokens = assertNonNegativeInteger(input.outputTokens, "complete");
  let providerCostAud: number | null = null;
  if (input.providerCostAud !== undefined && input.providerCostAud !== null) {
    providerCostAud = assertNonNegativeNumber(input.providerCostAud, "complete");
  }
  const latencyMs = Math.round(assertNonNegativeNumber(input.latencyMs, "complete"));

  let errorCode: string | null = null;
  if (input.errorCode !== undefined && input.errorCode !== null) {
    if (typeof input.errorCode !== "string") {
      throw runsError("invalid_args", "complete");
    }
    const trimmed = input.errorCode.trim();
    errorCode = trimmed ? trimmed.slice(0, 80) : null;
  }

  let rawOutput: string | null = null;
  if (input.rawOutput !== undefined && input.rawOutput !== null) {
    if (typeof input.rawOutput !== "string") {
      throw runsError("invalid_args", "complete");
    }
    rawOutput = input.rawOutput;
  }

  let rawKind: string | null = null;
  if (input.rawKind !== undefined && input.rawKind !== null) {
    if (typeof input.rawKind !== "string") {
      throw runsError("invalid_args", "complete");
    }
    const trimmed = input.rawKind.trim();
    rawKind = trimmed ? trimmed.slice(0, 80) : null;
  }

  const client = resolveClient(options);
  await callRpc(client, "complete", "complete_ai_run", {
    p_run_id: runId,
    p_user_id: userId,
    p_status: status,
    p_credits: credits,
    p_input_tokens: inputTokens,
    p_output_tokens: outputTokens,
    p_provider_cost_aud: providerCostAud,
    p_latency_ms: latencyMs,
    p_error_code: errorCode,
    p_raw_output: rawOutput,
    p_raw_kind: rawKind,
  });
}
