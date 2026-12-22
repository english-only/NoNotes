/**
 * Durable hosted credit ledger adapter (SPEC §14.2, §14.6, §15.1).
 *
 * The local/demo path uses the in-memory `serverLedger` in `lib/billing/ledger.ts`.
 * When Supabase service-role credentials are configured, hosted routes use the
 * append-only `credit_ledger` table through service-role-only RPCs. RPC errors
 * are mapped to typed errors and never surfaced with raw provider details.
 */

import { getSupabaseServiceRoleConfig } from "@/lib/auth/config";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";

import type { HoldResult } from "./ledger";

export type HostedLedgerOperation =
  | "config"
  | "balance"
  | "hold"
  | "settle"
  | "refund"
  | "grant";

export class HostedLedgerError extends Error {
  readonly code = "hosted_ledger_unavailable" as const;
  readonly operation: HostedLedgerOperation;

  constructor(operation: HostedLedgerOperation, message: string) {
    super(message);
    this.name = "HostedLedgerError";
    this.operation = operation;
  }
}

type RpcError = { message?: string } | string | null | undefined;

export type HostedRpcResult = {
  data: unknown;
  error: RpcError;
};

/**
 * Minimal Supabase-like surface needed by this module. The real service-role
 * client is structurally compatible via a narrow cast; tests inject a fake.
 */
export interface HostedLedgerClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<HostedRpcResult>;
}

export type HostedLedgerOptions = {
  client?: HostedLedgerClient;
};

const OPERATION_MESSAGES: Record<HostedLedgerOperation, string> = {
  config: "Hosted billing is not configured on this deployment.",
  balance: "Could not read the hosted credit balance.",
  hold: "Could not reserve credits for this action.",
  settle: "Could not finalize credits for this action.",
  refund: "Could not release held credits.",
  grant: "Could not grant credits.",
};

function ledgerError(operation: HostedLedgerOperation): HostedLedgerError {
  return new HostedLedgerError(operation, OPERATION_MESSAGES[operation]);
}

/** True when the server has Supabase URL + service-role credentials. */
export function isHostedBillingConfigured(): boolean {
  return getSupabaseServiceRoleConfig() !== null;
}

function resolveClient(options: HostedLedgerOptions | undefined): HostedLedgerClient {
  if (options?.client) return options.client;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw ledgerError("config");
  return admin as unknown as HostedLedgerClient;
}

function assertUserId(userId: unknown, operation: HostedLedgerOperation): string {
  if (typeof userId !== "string" || userId.trim() === "") {
    throw ledgerError(operation);
  }
  return userId.trim();
}

function assertCredits(
  credits: unknown,
  operation: HostedLedgerOperation,
  options: { allowZero?: boolean } = {},
): number {
  if (typeof credits !== "number" || !Number.isFinite(credits)) {
    throw ledgerError(operation);
  }
  if (!Number.isInteger(credits)) {
    throw ledgerError(operation);
  }
  if (options.allowZero ? credits < 0 : credits <= 0) {
    throw ledgerError(operation);
  }
  return credits;
}

function assertId(value: unknown, operation: HostedLedgerOperation): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw ledgerError(operation);
  }
  return value.trim();
}

async function callRpc(
  client: HostedLedgerClient,
  operation: HostedLedgerOperation,
  fn: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  let result: HostedRpcResult;
  try {
    result = await client.rpc(fn, args);
  } catch {
    throw ledgerError(operation);
  }
  if (!result || result.error) {
    throw ledgerError(operation);
  }
  return result.data;
}

/** Read the hosted credit balance for a user. */
export async function hostedGetBalance(
  userId: string,
  options?: HostedLedgerOptions,
): Promise<number> {
  const validUserId = assertUserId(userId, "balance");
  const client = resolveClient(options);
  const data = await callRpc(client, "balance", "credit_ledger_balance", {
    p_user_id: validUserId,
  });
  if (typeof data !== "number" || !Number.isFinite(data)) {
    throw ledgerError("balance");
  }
  return data;
}

/** Reserve credits before an AI call. */
export async function hostedHoldCredits(
  input: { userId: string; credits: number; ref?: string },
  options?: HostedLedgerOptions,
): Promise<HoldResult> {
  const userId = assertUserId(input?.userId, "hold");
  const credits = assertCredits(input?.credits, "hold");
  const client = resolveClient(options);
  const data = await callRpc(client, "hold", "credit_ledger_hold", {
    p_user_id: userId,
    p_credits: credits,
    p_ref: typeof input.ref === "string" && input.ref.trim() ? input.ref.trim() : null,
  });

  if (!data || typeof data !== "object") {
    throw ledgerError("hold");
  }
  const record = data as Record<string, unknown>;
  if (typeof record.holdId === "string" && record.holdId.trim()) {
    return { holdId: record.holdId };
  }
  if (record.error === "insufficient" && typeof record.balance === "number") {
    if (!Number.isFinite(record.balance)) throw ledgerError("hold");
    return { error: "insufficient", balance: record.balance };
  }
  throw ledgerError("hold");
}

/** Settle a hold for the actual credits consumed. */
export async function hostedSettleHold(
  input: {
    userId: string;
    holdId: string;
    actualCredits?: number;
  },
  options?: HostedLedgerOptions,
): Promise<void> {
  const userId = assertUserId(input?.userId, "settle");
  const holdId = assertId(input?.holdId, "settle");
  const actualCredits =
    input.actualCredits === undefined
      ? undefined
      : assertCredits(input.actualCredits, "settle", { allowZero: true });
  const client = resolveClient(options);
  await callRpc(client, "settle", "credit_ledger_settle", {
    p_user_id: userId,
    p_hold_id: holdId,
    p_actual_credits: actualCredits ?? null,
  });
}

/** Release an unresolved hold in full. */
export async function hostedRefundHold(
  input: { userId: string; holdId: string },
  options?: HostedLedgerOptions,
): Promise<void> {
  const userId = assertUserId(input?.userId, "refund");
  const holdId = assertId(input?.holdId, "refund");
  const client = resolveClient(options);
  await callRpc(client, "refund", "credit_ledger_refund", {
    p_user_id: userId,
    p_hold_id: holdId,
  });
}

export type HostedGrantInput = {
  userId: string;
  credits: number;
  kind: "grant" | "purchase";
  ref?: string;
  idempotencyKey: string;
};

/**
 * Append a positive credit entry idempotently. Returns true when the entry was
 * inserted and false when `idempotencyKey` was already applied.
 */
export async function hostedGrantCredits(
  input: HostedGrantInput,
  options?: HostedLedgerOptions,
): Promise<boolean> {
  const userId = assertUserId(input?.userId, "grant");
  const credits = assertCredits(input?.credits, "grant");
  const kind = input?.kind;
  if (kind !== "grant" && kind !== "purchase") {
    throw ledgerError("grant");
  }
  const idempotencyKey = assertId(input?.idempotencyKey, "grant");
  const client = resolveClient(options);
  const data = await callRpc(client, "grant", "credit_ledger_grant", {
    p_user_id: userId,
    p_credits: credits,
    p_kind: kind,
    p_ref: typeof input.ref === "string" && input.ref.trim() ? input.ref.trim() : null,
    p_idempotency_key: idempotencyKey,
  });
  if (typeof data !== "boolean") {
    throw ledgerError("grant");
  }
  return data;
}
