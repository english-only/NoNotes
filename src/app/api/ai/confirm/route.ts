import { NextResponse } from "next/server";
import { z } from "zod";

import { createSlidingWindowRateLimiter } from "@/lib/ai/gateway";
import {
  consumeHostedRateLimit,
  isHostedRateLimitConfigured,
  type HostedRateLimitFunction,
} from "@/lib/ai/hosted-rate-limit";
import {
  memoryConfirmationStore,
  type ConfirmationTokenStore,
} from "@/features/agent/services/confirm";
import {
  createHostedConfirmationStore,
  isHostedConfirmationConfigured,
} from "@/features/agent/services/hosted-confirm";
import {
  getToolDefinition,
  validateToolInput,
} from "@/features/agent/services/tools";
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
export const MAX_CONFIRM_BODY_BYTES = 65_536;

const BodySchema = z
  .object({
    tool: z.string().trim().min(1).max(80),
    args: z.unknown().default({}),
  })
  .strict();

export type ConfirmRouteDeps = {
  resolveUser?: (request: Request) => Promise<{ id: string } | null>;
  clock?: () => number;
  limiter?: ReturnType<typeof createSlidingWindowRateLimiter>;
  /** Injectable hosted/in-memory limiter used only when no legacy limiter is supplied. */
  rateLimit?: HostedRateLimitFunction;
  /** Injectable credit balance reader for tests. */
  getBalance?: (userId: string) => number | Promise<number>;
  /** Injectable confirmation token store (hosted store by default when configured). */
  confirmationStore?: ConfirmationTokenStore;
};

const defaultLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

export function __resetConfirmRouteForTests(): void {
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

export async function handleConfirmRequest(
  request: Request,
  deps: ConfirmRouteDeps = {},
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
    if (Number.isFinite(declared) && declared > MAX_CONFIRM_BODY_BYTES) {
      return jsonError(413, "payload_too_large", "Request body is too large.");
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return jsonError(400, "invalid_json", "Invalid JSON body.");
  }
  if (new TextEncoder().encode(rawText).byteLength > MAX_CONFIRM_BODY_BYTES) {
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
      const limit = deps.limiter.check(`confirm:${user.id}`);
      rateLimitAllowed = limit.allowed;
      retryAfterSeconds = limit.retryAfterSeconds;
    } else if (deps.rateLimit || isHostedRateLimitConfigured()) {
      const check = deps.rateLimit ?? consumeHostedRateLimit;
      const limit = await check({
        userId: user.id,
        bucket: "confirm",
        windowMs: 60_000,
        max: 30,
      });
      rateLimitAllowed = limit.allowed;
      retryAfterSeconds = limit.retryAfterSeconds ?? 1;
    } else {
      const limit = defaultLimiter.check(`confirm:${user.id}`);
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
      {
        error: "Too many confirmation requests. Try again shortly.",
        code: "rate_limit",
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))),
        },
      },
    );
  }

  const tool = getToolDefinition(parsed.data.tool);
  if (!tool) {
    return jsonError(400, "unknown_tool", "That tool is not available.");
  }

  const validation = validateToolInput(tool.name, parsed.data.args);
  if (!validation.ok) {
    return jsonError(400, "invalid_args", "The tool arguments were not valid.", {
      issues: validation.issues,
    });
  }

  if (!tool.requiresConfirmation) {
    return jsonError(
      400,
      "confirmation_not_required",
      "This tool does not require confirmation.",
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

  const now = deps.clock ? deps.clock() : Date.now();
  const store =
    deps.confirmationStore ??
    (isHostedConfirmationConfigured()
      ? createHostedConfirmationStore()
      : memoryConfirmationStore);
  let issued;
  try {
    issued = await store.issue({
      userId: user.id,
      tool: tool.name,
      args: validation.data,
      now,
    });
  } catch {
    return jsonError(
      500,
      "confirmation_unavailable",
      "Could not create a confirmation token. Try again.",
    );
  }

  return NextResponse.json(
    {
      token: issued.token,
      expiresAt: issued.expiresAt,
      expiresInMs: issued.expiresInMs,
      tool: tool.name,
      argsHash: issued.argsHash,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request): Promise<Response> {
  return handleConfirmRequest(request);
}
