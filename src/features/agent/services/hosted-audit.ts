/**
 * Durable hosted tool-call audit adapter (SPEC §14.5, §14.9).
 *
 * Persists content-free audit rows to `public.ai_tool_calls` through the
 * service-role Supabase client. Only `user_id`, `ai_run_id` (null),
 * `tool_name`, `args_hash` and the safe enum `status` are written — never raw
 * arguments, results, error text or user content.
 */

import { getSupabaseServiceRoleConfig } from "@/lib/auth/config";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";

import {
  AI_TOOL_CALLS_TABLE,
  type AuditSink,
  type ToolAuditRecord,
} from "./audit";

type HostedError = { message?: string } | string | null | undefined;

export type HostedInsertResult = {
  error?: HostedError;
};

/**
 * Minimal Supabase-like surface for the hosted audit sink. The real
 * service-role client is structurally compatible via a narrow cast.
 */
export interface HostedAuditClient {
  from(table: string): {
    insert: (row: Record<string, unknown>) => PromiseLike<HostedInsertResult>;
  };
}

export type HostedAuditOptions = {
  client?: HostedAuditClient;
};

export class HostedAuditError extends Error {
  readonly code = "hosted_audit_unavailable" as const;

  constructor(message = "Could not record the tool call audit event.") {
    super(message);
    this.name = "HostedAuditError";
  }
}

/** True when the server has Supabase URL + service-role credentials. */
export function isHostedAuditConfigured(): boolean {
  return getSupabaseServiceRoleConfig() !== null;
}

/** The exact row persisted to `ai_tool_calls`. Contains no raw args/results. */
export function buildHostedToolAuditPayload(
  record: ToolAuditRecord,
): Record<string, unknown> {
  return {
    user_id: record.userId,
    ai_run_id: null,
    tool_name: record.tool,
    args_hash: record.argsHash,
    status: record.status,
  };
}

function resolveClient(
  options: HostedAuditOptions | undefined,
): HostedAuditClient | null {
  if (options?.client) return options.client;
  return (
    (createSupabaseServiceRoleClient() as unknown as HostedAuditClient | null) ??
    null
  );
}

export function createHostedAuditSink(options?: HostedAuditOptions): AuditSink {
  return {
    append: async (record: ToolAuditRecord): Promise<void> => {
      const client = resolveClient(options);
      if (!client) throw new HostedAuditError();
      let result: HostedInsertResult;
      try {
        result = await client
          .from(AI_TOOL_CALLS_TABLE)
          .insert(buildHostedToolAuditPayload(record));
      } catch {
        throw new HostedAuditError();
      }
      if (!result || result.error) {
        throw new HostedAuditError();
      }
    },
  };
}
