/**
 * Durable hosted confirmation-token store (SPEC §14.5, §14.9).
 *
 * Backs one-time high-risk action confirmations with service-role rows in
 * `public.audit_log`:
 *   action = 'ai_tool_confirmation'
 *   entity_type = tool name
 *   metadata = { token_hash, tool, args_hash, expires_at, used_at }
 *
 * The raw token is never persisted — only its SHA-256 hash. Consumption is
 * single-use: the row is updated to set `used_at` only when `used_at` is
 * still null, and a lost race (zero updated rows) returns failure.
 */

import { getSupabaseServiceRoleConfig } from "@/lib/auth/config";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";

import { hashArgs } from "./audit";
import {
  generateConfirmationToken,
  hashConfirmationToken,
  normalizeConfirmationTtl,
  type ConfirmationTokenInput,
  type ConfirmationTokenStore,
  type ConsumeConfirmationInput,
  type ConsumeConfirmationResult,
  type IssuedConfirmationToken,
} from "./confirm";

export const CONFIRMATION_AUDIT_TABLE = "audit_log" as const;
export const CONFIRMATION_AUDIT_ACTION = "ai_tool_confirmation" as const;

type HostedError = { message?: string } | string | null | undefined;

export type HostedQueryResult<T = unknown> = {
  data?: T | null;
  error?: HostedError;
};

/**
 * Minimal Supabase-like query builder surface needed by this module. The real
 * service-role client is structurally compatible via a narrow cast.
 */
export interface HostedConfirmQuery extends PromiseLike<HostedQueryResult> {
  select: (columns?: string) => HostedConfirmQuery;
  eq: (column: string, value: unknown) => HostedConfirmQuery;
  is: (column: string, value: unknown) => HostedConfirmQuery;
  insert: (values: Record<string, unknown>) => HostedConfirmQuery;
  update: (values: Record<string, unknown>) => HostedConfirmQuery;
  maybeSingle: () => PromiseLike<
    HostedQueryResult<Record<string, unknown> | null>
  >;
  single: () => PromiseLike<HostedQueryResult<Record<string, unknown> | null>>;
}

export interface HostedConfirmClient {
  from(table: string): HostedConfirmQuery;
}

export type HostedConfirmOptions = {
  client?: HostedConfirmClient;
};

export class HostedConfirmationError extends Error {
  readonly code = "hosted_confirmation_unavailable" as const;

  constructor(
    message = "Could not persist the confirmation token. Try again.",
  ) {
    super(message);
    this.name = "HostedConfirmationError";
  }
}

/** True when the server has Supabase URL + service-role credentials. */
export function isHostedConfirmationConfigured(): boolean {
  return getSupabaseServiceRoleConfig() !== null;
}

function resolveClient(
  options: HostedConfirmOptions | undefined,
): HostedConfirmClient | null {
  if (options?.client) return options.client;
  return (
    (createSupabaseServiceRoleClient() as unknown as HostedConfirmClient | null) ??
    null
  );
}

type ConfirmationMetadata = {
  token_hash: string;
  tool: string;
  args_hash: string;
  expires_at: number;
  used_at: number | null;
};

function parseMetadata(raw: unknown): ConfirmationMetadata | null {
  let value: unknown = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.token_hash !== "string" ||
    typeof record.tool !== "string" ||
    typeof record.args_hash !== "string" ||
    typeof record.expires_at !== "number" ||
    !Number.isFinite(record.expires_at)
  ) {
    return null;
  }
  const usedAt = record.used_at;
  if (
    usedAt !== null &&
    usedAt !== undefined &&
    (typeof usedAt !== "number" || !Number.isFinite(usedAt))
  ) {
    return null;
  }
  return {
    token_hash: record.token_hash,
    tool: record.tool,
    args_hash: record.args_hash,
    expires_at: record.expires_at,
    used_at: (usedAt as number | null | undefined) ?? null,
  };
}

/** Build the row inserted into `audit_log`; exported for tests. */
export function buildConfirmationAuditRow(input: {
  userId: string;
  tool: string;
  tokenHash: string;
  argsHash: string;
  expiresAt: number;
}): Record<string, unknown> {
  return {
    user_id: input.userId,
    action: CONFIRMATION_AUDIT_ACTION,
    entity_type: input.tool,
    metadata: {
      token_hash: input.tokenHash,
      tool: input.tool,
      args_hash: input.argsHash,
      expires_at: input.expiresAt,
      used_at: null,
    },
  };
}

async function hostedIssue(
  input: ConfirmationTokenInput,
  client: HostedConfirmClient,
): Promise<IssuedConfirmationToken> {
  const now = input.now ?? Date.now();
  const ttl = normalizeConfirmationTtl(input.ttlMs);
  const token = generateConfirmationToken();
  const tokenHash = hashConfirmationToken(token);
  const argsHash = hashArgs(input.args);
  const expiresAt = now + ttl;
  const row = buildConfirmationAuditRow({
    userId: input.userId,
    tool: input.tool,
    tokenHash,
    argsHash,
    expiresAt,
  });
  let result: HostedQueryResult;
  try {
    result = await client.from(CONFIRMATION_AUDIT_TABLE).insert(row);
  } catch {
    throw new HostedConfirmationError();
  }
  if (!result || result.error) {
    throw new HostedConfirmationError();
  }
  return { token, expiresAt, expiresInMs: ttl, argsHash };
}

async function hostedConsume(
  input: ConsumeConfirmationInput,
  client: HostedConfirmClient,
): Promise<ConsumeConfirmationResult> {
  const now = input.now ?? Date.now();
  if (!input.token || typeof input.token !== "string") {
    return { ok: false, reason: "invalid" };
  }
  const tokenHash = hashConfirmationToken(input.token);

  let selected: HostedQueryResult<Record<string, unknown> | null>;
  try {
    selected = await client
      .from(CONFIRMATION_AUDIT_TABLE)
      .select("id,user_id,entity_type,metadata")
      .eq("action", CONFIRMATION_AUDIT_ACTION)
      .eq("metadata->>token_hash", tokenHash)
      .maybeSingle();
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (!selected || selected.error) {
    return { ok: false, reason: "invalid" };
  }
  const row = selected.data;
  if (!row || typeof row !== "object") {
    return { ok: false, reason: "invalid" };
  }
  const metadata = parseMetadata(row.metadata);
  if (
    !metadata ||
    metadata.token_hash !== tokenHash ||
    typeof row.id !== "string" ||
    !row.id
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (metadata.used_at !== null) {
    return { ok: false, reason: "used" };
  }
  if (metadata.expires_at <= now) {
    return { ok: false, reason: "expired" };
  }
  const rowTool =
    typeof row.entity_type === "string" ? row.entity_type : metadata.tool;
  const argsHash = hashArgs(input.args);
  if (
    row.user_id !== input.userId ||
    rowTool !== input.tool ||
    metadata.tool !== input.tool ||
    metadata.args_hash !== argsHash
  ) {
    return { ok: false, reason: "mismatch" };
  }

  // Conditional update: only mark used when used_at is still null. If another
  // consumer won the race the filter matches zero rows and we fail closed.
  let updated: HostedQueryResult;
  try {
    updated = await client
      .from(CONFIRMATION_AUDIT_TABLE)
      .update({ metadata: { ...metadata, used_at: now } })
      .eq("id", row.id)
      .is("metadata->>used_at", null)
      .select("id");
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (!updated || updated.error) {
    return { ok: false, reason: "invalid" };
  }
  const data = updated.data;
  const matched = Array.isArray(data)
    ? data.length
    : data && typeof data === "object"
      ? 1
      : 0;
  if (matched === 0) {
    return { ok: false, reason: "used" };
  }
  return { ok: true, argsHash };
}

export function createHostedConfirmationStore(
  options?: HostedConfirmOptions,
): ConfirmationTokenStore {
  return {
    issue: async (input) => {
      const client = resolveClient(options);
      if (!client) throw new HostedConfirmationError();
      return hostedIssue(input, client);
    },
    consume: async (input) => {
      const client = resolveClient(options);
      if (!client) return { ok: false, reason: "invalid" };
      return hostedConsume(input, client);
    },
  };
}
