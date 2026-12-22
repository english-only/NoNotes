import { NextResponse } from "next/server";
import { z } from "zod";

import { createSlidingWindowRateLimiter } from "@/lib/ai/gateway";
import {
  consumeHostedRateLimit,
  isHostedRateLimitConfigured,
  type HostedRateLimitFunction,
} from "@/lib/ai/hosted-rate-limit";
import {
  executeToolCall,
  type ToolContext,
} from "@/features/agent/services/tools";
import type { AuditSink } from "@/features/agent/services/audit";
import type { ConfirmationTokenStore } from "@/features/agent/services/confirm";
import {
  createHostedAuditSink,
  isHostedAuditConfigured,
} from "@/features/agent/services/hosted-audit";
import {
  createHostedConfirmationStore,
  isHostedConfirmationConfigured,
} from "@/features/agent/services/hosted-confirm";
import {
  hostedGetBalance,
  isHostedBillingConfigured,
} from "@/lib/billing/hosted-ledger";
import { getBalance as getLocalBalance, serverLedger } from "@/lib/billing/ledger";
import { getCurrentUser } from "@/lib/auth/session";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Maximum accepted request body size (UTF-8 bytes). */
export const MAX_TOOLS_BODY_BYTES = 65_536;

const BodySchema = z
  .object({
    tool: z.string().trim().min(1).max(80),
    args: z.unknown().default({}),
    confirmationToken: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export type ToolsRouteDeps = {
  resolveUser?: (request: Request) => Promise<{ id: string } | null>;
  clock?: () => number;
  limiter?: ReturnType<typeof createSlidingWindowRateLimiter>;
  /** Injectable hosted/in-memory limiter used only when no legacy limiter is supplied. */
  rateLimit?: HostedRateLimitFunction;
  context?: Partial<Omit<ToolContext, "userId">>;
  /** Injectable credit balance reader for tests. */
  getBalance?: (userId: string) => number | Promise<number>;
  /** Injectable audit sink (hosted service-role sink by default when configured). */
  auditSink?: AuditSink;
  /** Injectable confirmation token store (hosted store by default when configured). */
  confirmationStore?: ConfirmationTokenStore;
};

const defaultLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});

export function __resetToolsRouteForTests(): void {
  defaultLimiter.reset();
}

function jsonError(
  status: number,
  code: string,
  error: string,
  extra: Record<string, unknown> = {},
): NextResponse {
  return NextResponse.json(
    { error, code, ...extra },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function handleToolsRequest(
  request: Request,
  deps: ToolsRouteDeps = {},
): Promise<Response> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonError(415, "invalid_content_type", "Content-Type must be application/json.");
  }

  if (!hasValidCsrfToken(request)) {
    return jsonError(
      403,
      "csrf_failed",
      "The page security token is missing or invalid. Reload the page and retry.",
    );
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const declared = Number(declaredLength);
    if (Number.isFinite(declared) && declared > MAX_TOOLS_BODY_BYTES) {
      return jsonError(413, "payload_too_large", "Request body is too large.");
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return jsonError(400, "invalid_json", "Invalid JSON body.");
  }
  if (new TextEncoder().encode(rawText).byteLength > MAX_TOOLS_BODY_BYTES) {
    return jsonError(413, "payload_too_large", "Request body is too large.");
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return jsonError(400, "invalid_json", "Invalid JSON body.");
  }
  const parsed = BodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(400, "invalid_request", "Tool name and arguments are required.");
  }

  const user = deps.resolveUser
    ? await deps.resolveUser(request)
    : await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to continue.");
  }

  let rateLimitAllowed = false;
  let retryAfterSeconds = 1;
  try {
    if (deps.limiter) {
      const limit = deps.limiter.check(`tools:${user.id}`);
      rateLimitAllowed = limit.allowed;
      retryAfterSeconds = limit.retryAfterSeconds;
    } else if (deps.rateLimit || isHostedRateLimitConfigured()) {
      const check = deps.rateLimit ?? consumeHostedRateLimit;
      const limit = await check({
        userId: user.id,
        bucket: "tools",
        windowMs: 60_000,
        max: 60,
      });
      rateLimitAllowed = limit.allowed;
      retryAfterSeconds = limit.retryAfterSeconds ?? 1;
    } else {
      const limit = defaultLimiter.check(`tools:${user.id}`);
      rateLimitAllowed = limit.allowed;
      retryAfterSeconds = limit.retryAfterSeconds;
    }
  } catch {
    return jsonError(
      503,
      "rate_limit_unavailable",
      "Could not check the request rate limit. Try again.",
    );
  }
  if (!rateLimitAllowed) {
    return NextResponse.json(
      { error: "Too many tool requests. Try again shortly.", code: "rate_limit" },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))),
        },
      },
    );
  }

  const getBalanceFn =
    deps.getBalance ??
    (async (userId: string) =>
      isHostedBillingConfigured()
        ? hostedGetBalance(userId)
        : getLocalBalance(serverLedger, userId));

  let balance: number;
  try {
    balance = Number(await getBalanceFn(user.id));
  } catch {
    return jsonError(
      500,
      "ledger_unavailable",
      "Could not read your credit balance. Try again.",
    );
  }
  if (!Number.isFinite(balance)) {
    return jsonError(
      500,
      "ledger_unavailable",
      "Could not read your credit balance. Try again.",
    );
  }
  if (balance <= 0) {
    return jsonError(
      402,
      "insufficient_credits",
      "You need credits to use hosted agent actions.",
      { balance },
    );
  }

  const auditSink =
    deps.context?.auditSink ??
    deps.auditSink ??
    (isHostedAuditConfigured() ? createHostedAuditSink() : undefined);
  const confirmationStore =
    deps.context?.confirmationStore ??
    deps.confirmationStore ??
    (isHostedConfirmationConfigured()
      ? createHostedConfirmationStore()
      : undefined);

  const result = await executeToolCall({
    name: parsed.data.tool,
    args: parsed.data.args,
    confirmationToken: parsed.data.confirmationToken,
    context: {
      ...deps.context,
      userId: user.id,
      clock: deps.clock ?? deps.context?.clock,
      signal: deps.context?.signal ?? request.signal,
      ...(auditSink ? { auditSink } : {}),
      ...(confirmationStore ? { confirmationStore } : {}),
    },
  });

  if (result.ok) {
    return NextResponse.json(
      { ok: true, tool: result.tool, result: result.data },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { code, message, issues, requiresConfirmation, reason } = result.error;
  const statusByCode: Record<string, number> = {
    unknown_tool: 400,
    invalid_args: 400,
    confirmation_required: 409,
    invalid_confirmation: 403,
    timeout: 504,
    aborted: 408,
    handler_error: 422,
    audit_failed: 500,
  };
  const status = statusByCode[code] ?? 400;
  return NextResponse.json(
    {
      ok: false,
      error: message,
      code,
      ...(issues ? { issues } : {}),
      ...(requiresConfirmation ? { requiresConfirmation: true } : {}),
      ...(reason ? { reason } : {}),
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request): Promise<Response> {
  return handleToolsRequest(request);
}
