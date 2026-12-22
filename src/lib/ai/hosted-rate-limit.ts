/**
 * Durable hosted rate limiting adapter (SPEC §14.2, §14.9).
 *
 * Hosted deployments enforce per-user rate limits with the service-role-only
 * `consume_rate_limit` RPC. Local/demo mode keeps the in-memory sliding-window
 * limiter in the route handlers. Errors are mapped to a safe typed error and
 * never include raw Supabase/provider details.
 */

import { z } from "zod";

import { getSupabaseServiceRoleConfig } from "@/lib/auth/config";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";

export type HostedRateLimitInput = {
  userId: string;
  bucket: string;
  windowMs: number;
  max: number;
};

export type HostedRateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
};

export type HostedRateLimitFunction = (
  input: HostedRateLimitInput,
) => Promise<HostedRateLimitResult> | HostedRateLimitResult;

export type HostedRateLimitErrorCode =
  | "config"
  | "invalid_args"
  | "rpc_error"
  | "invalid_response";

export class HostedRateLimitError extends Error {
  readonly code: HostedRateLimitErrorCode;
  readonly operation = "rate_limit" as const;

  constructor(code: HostedRateLimitErrorCode, message: string) {
    super(message);
    this.name = "HostedRateLimitError";
    this.code = code;
  }
}

type RpcError = { message?: string } | string | null | undefined;

export type HostedRateLimitRpcResult = {
  data: unknown;
  error: RpcError;
};

/** Minimal Supabase-like surface needed by this module (injectable in tests). */
export interface HostedRateLimitClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<HostedRateLimitRpcResult>;
}

export type MinimalClient = HostedRateLimitClient;

export type HostedRateLimitOptions = {
  client?: HostedRateLimitClient;
  clock?: () => number;
};

const ERROR_MESSAGES: Record<HostedRateLimitErrorCode, string> = {
  config: "Hosted rate limiting is not configured on this deployment.",
  invalid_args: "The rate limit request was not valid.",
  rpc_error: "Could not check the request rate limit.",
  invalid_response: "The rate limit service returned an unexpected response.",
};

function rateLimitError(
  code: HostedRateLimitErrorCode,
): HostedRateLimitError {
  return new HostedRateLimitError(code, ERROR_MESSAGES[code]);
}

const ResponseSchema = z.object({
  allowed: z.boolean(),
  remaining: z.number().int().min(0),
  retryAfterSeconds: z.number().finite().nonnegative().optional(),
});

/** True when the server has Supabase URL + service-role credentials. */
export function isHostedRateLimitConfigured(): boolean {
  return getSupabaseServiceRoleConfig() !== null;
}

function resolveClient(
  options: HostedRateLimitOptions | undefined,
): HostedRateLimitClient {
  if (options?.client) return options.client;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw rateLimitError("config");
  return admin as unknown as HostedRateLimitClient;
}

function assertPositiveInteger(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw rateLimitError("invalid_args");
  }
  return value;
}

function assertNonEmptyString(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw rateLimitError("invalid_args");
  }
  return value.trim();
}

/**
 * Consume one request from the user's durable rate-limit bucket.
 * Returns the validated decision from the `consume_rate_limit` RPC.
 */
export async function consumeHostedRateLimit(
  input: HostedRateLimitInput,
  options?: HostedRateLimitOptions,
): Promise<HostedRateLimitResult> {
  if (!input || typeof input !== "object") {
    throw rateLimitError("invalid_args");
  }
  const userId = assertNonEmptyString(input.userId);
  const bucket = assertNonEmptyString(input.bucket);
  const windowMs = assertPositiveInteger(input.windowMs);
  const max = assertPositiveInteger(input.max);

  const client = resolveClient(options);

  let result: HostedRateLimitRpcResult;
  try {
    result = await client.rpc("consume_rate_limit", {
      p_user_id: userId,
      p_bucket: bucket,
      p_window_ms: windowMs,
      p_max: max,
    });
  } catch {
    throw rateLimitError("rpc_error");
  }
  if (!result || result.error) {
    throw rateLimitError("rpc_error");
  }

  const parsed = ResponseSchema.safeParse(result.data);
  if (!parsed.success) {
    throw rateLimitError("invalid_response");
  }

  const { allowed, remaining, retryAfterSeconds } = parsed.data;
  return {
    allowed,
    remaining,
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
  };
}
