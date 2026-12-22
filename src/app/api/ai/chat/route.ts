import { NextResponse } from "next/server";
import { z } from "zod";

import { creditsForAction } from "@/lib/billing/plans";
import {
  getBalance,
  holdCredits,
  refundHold,
  serverLedger,
  settleHold,
} from "@/lib/billing/ledger";
import {
  hostedGetBalance,
  hostedHoldCredits,
  hostedRefundHold,
  hostedSettleHold,
  isHostedBillingConfigured,
} from "@/lib/billing/hosted-ledger";
import {
  createSlidingWindowRateLimiter,
  encodeSseEvent,
  gatewayErrorToEvent,
  GatewayError,
  MAX_OUTPUT_TOKENS,
  SSE_HEADERS,
  streamChatCompletion,
  type ChatMessage,
  type GatewayStreamEvent,
} from "@/lib/ai/gateway";
import {
  consumeHostedRateLimit,
  isHostedRateLimitConfigured,
  type HostedRateLimitFunction,
} from "@/lib/ai/hosted-rate-limit";
import {
  completeHostedAiRun,
  isHostedRunsConfigured,
  reserveHostedAiRun,
  type CompleteHostedAiRunInput,
  type ReserveHostedAiRunInput,
  type ReserveHostedAiRunResult,
} from "@/lib/ai/hosted-runs";
import {
  estimateProviderCostUsdForRole,
  resolveModel,
  type ModelRole,
} from "@/lib/ai/models";
import {
  buildHostedMessages,
  type HostedPromptRole,
  type UntrustedKind,
} from "@/lib/ai/server-prompts";
import { getCurrentUser } from "@/lib/auth/session";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const CHAT_ACTION_NAMES = [
  "tutorHint",
  "explanation",
  "shortMark",
  "extendedMark",
  "sourceGeneration",
  "fullPaper",
  "agentStep",
] as const;

export type ChatAction = (typeof CHAT_ACTION_NAMES)[number];

const CHAT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_TOKENS = 2_048;
const IDEMPOTENCY_TTL_MS = 10 * 60_000;
const MAX_IDEMPOTENCY_ENTRIES = 500;

const MessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(20_000),
  })
  .strict();

const UntrustedSchema = z
  .object({
    kind: z.enum([
      "source",
      "note",
      "question",
      "answer",
      "tool_result",
      "model_output",
      "web_page",
    ]),
    content: z.string().max(100_000),
    label: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export const ChatBodySchema = z
  .object({
    action: z.enum(CHAT_ACTION_NAMES).default("tutorHint"),
    messages: z.array(MessageSchema).min(1).max(30),
    untrusted: z.array(UntrustedSchema).max(10).optional(),
    maxTokens: z.number().int().min(1).max(MAX_OUTPUT_TOKENS).optional(),
    jsonMode: z.boolean().optional(),
  })
  .strict();

export type ChatBody = z.infer<typeof ChatBodySchema>;

const PROMPT_TO_MODEL_ROLE: Readonly<Record<HostedPromptRole, ModelRole>> = {
  orchestrator: "orchestrator",
  agent: "agent",
  marking: "marking",
  notes: "bulk",
  syllabus: "structured",
  tutor: "tutor",
  socratic: "tutor",
};

const DEFAULT_PROMPT_ROLE: Readonly<Record<ChatAction, HostedPromptRole>> = {
  tutorHint: "tutor",
  explanation: "tutor",
  shortMark: "marking",
  extendedMark: "marking",
  sourceGeneration: "notes",
  fullPaper: "notes",
  agentStep: "agent",
};

/** Server-enforced per-action output ceilings (SPEC §14.5/§14.6). */
export const ACTION_MAX_TOKENS: Readonly<Record<ChatAction, number>> = {
  tutorHint: 512,
  explanation: 1024,
  shortMark: 1024,
  extendedMark: 2048,
  sourceGeneration: 4096,
  fullPaper: 8192,
  agentStep: 2048,
};

export type ChatStreamRequest = {
  model: ModelRole;
  messages: ChatMessage[];
  maxTokens: number;
  timeoutMs: number;
  signal: AbortSignal;
  jsonMode?: boolean;
};

export type ChatStreamFn = (
  request: ChatStreamRequest,
) => AsyncGenerator<GatewayStreamEvent>;

type LedgerLike = typeof serverLedger;

type IdempotencyEntry =
  | { state: "in_flight"; createdAt: number }
  | {
      state: "done";
      createdAt: number;
      text: string;
      usage: { inputTokens: number; outputTokens: number };
      credits: number;
      model: string;
      finishReason?: string;
    };

export type ChatRunStore = {
  reserve: (
    input: ReserveHostedAiRunInput,
  ) => Promise<ReserveHostedAiRunResult> | ReserveHostedAiRunResult;
  complete: (
    input: CompleteHostedAiRunInput,
  ) => Promise<void> | void;
};

type ReplayPayload = {
  text: string;
  usage: { inputTokens: number; outputTokens: number };
  credits: number;
  model: string;
  finishReason?: string;
};

export type ChatRouteDeps = {
  resolveUser?: (
    request: Request,
  ) => Promise<{ id: string; name?: string | null } | null>;
  ledger?: LedgerLike;
  getBalance?: (ledger: LedgerLike, userId: string) => number | Promise<number>;
  holdCredits?: (
    ledger: LedgerLike,
    input: { userId: string; credits: number; ref?: string },
  ) =>
    | Promise<{ holdId: string } | { error: "insufficient"; balance: number }>
    | { holdId: string }
    | { error: "insufficient"; balance: number };
  settleHold?: (
    ledger: LedgerLike,
    input: { holdId: string; actualCredits?: number; userId?: string },
  ) => unknown;
  refundHold?: (
    ledger: LedgerLike,
    input: { holdId: string; userId?: string },
  ) => unknown;
  creditsForAction?: (action: ChatAction) => number | Promise<number>;
  streamChat?: ChatStreamFn;
  isProviderConfigured?: (role: ModelRole) => boolean;
  clock?: () => number;
  limiter?: ReturnType<typeof createSlidingWindowRateLimiter>;
  /** Injectable hosted/in-memory limiter used only when no legacy limiter is supplied. */
  rateLimit?: HostedRateLimitFunction;
  /** Injectable durable run store; defaults to the hosted RPC adapter when configured. */
  runStore?: ChatRunStore;
};

const defaultLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

const defaultRunStore: ChatRunStore = {
  reserve: (input) => reserveHostedAiRun(input),
  complete: (input) => completeHostedAiRun(input),
};

const idempotencyStore = new Map<string, IdempotencyEntry>();

export function __resetChatRouteForTests(): void {
  defaultLimiter.reset();
  idempotencyStore.clear();
}

function pruneIdempotency(now: number): void {
  for (const [key, entry] of idempotencyStore) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) {
      idempotencyStore.delete(key);
    }
  }
  while (idempotencyStore.size > MAX_IDEMPOTENCY_ENTRIES) {
    const oldestKey = idempotencyStore.keys().next().value;
    if (oldestKey === undefined) break;
    idempotencyStore.delete(oldestKey);
  }
}

function jsonError(
  status: number,
  code: string,
  error: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
): NextResponse {
  return NextResponse.json(
    { error, code, ...extra },
    { status, headers: { "Cache-Control": "no-store", ...headers } },
  );
}

function replaySseResponse(entry: ReplayPayload): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode(encodeSseEvent({ type: "delta", text: entry.text })),
      );
      controller.enqueue(
        encoder.encode(
          encodeSseEvent({
            type: "usage",
            inputTokens: entry.usage.inputTokens,
            outputTokens: entry.usage.outputTokens,
            credits: entry.credits,
            model: entry.model,
          }),
        ),
      );
      controller.enqueue(
        encoder.encode(
          encodeSseEvent({
            type: "done",
            ...(entry.finishReason ? { finishReason: entry.finishReason } : {}),
            credits: entry.credits,
            model: entry.model,
            status: "completed",
          }),
        ),
      );
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { ...SSE_HEADERS, "Idempotency-Replayed": "true" },
  });
}

function resolvePromptRole(body: ChatBody): HostedPromptRole {
  return DEFAULT_PROMPT_ROLE[body.action];
}

function safeRunErrorCode(error: unknown): string {
  if (error instanceof GatewayError) {
    switch (error.code) {
      case "not-configured":
        return "provider_not_configured";
      case "auth":
        return "provider_auth";
      case "rate-limit":
        return "provider_rate_limit";
      case "network":
        return "provider_network";
      case "timeout":
        return "provider_timeout";
      case "invalid-request":
        return "invalid_request";
      case "invalid-response":
        return "provider_invalid_response";
      case "aborted":
        return "aborted";
      default:
        return "provider_error";
    }
  }
  return "provider_error";
}

async function* defaultStreamChat(
  request: ChatStreamRequest,
): AsyncGenerator<GatewayStreamEvent> {
  yield* streamChatCompletion({
    model: request.model,
    messages: request.messages,
    maxTokens: request.maxTokens,
    timeoutMs: request.timeoutMs,
    signal: request.signal,
    ...(request.jsonMode ? { jsonMode: true } : {}),
  });
}

export async function handleChatRequest(
  request: Request,
  deps: ChatRouteDeps = {},
): Promise<Response> {
  if (!hasValidCsrfToken(request)) {
    return jsonError(
      403,
      "csrf_failed",
      "The page security token is missing or invalid.",
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonError(415, "invalid_content_type", "Content-Type must be application/json.");
  }
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > 1_000_000) {
    return jsonError(413, "payload_too_large", "Request body is too large.");
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return jsonError(400, "invalid_json", "Invalid JSON body.");
  }
  const actualLength = new TextEncoder().encode(rawText).byteLength;
  if (actualLength > 1_000_000) {
    return jsonError(413, "payload_too_large", "Request body is too large.");
  }
  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return jsonError(400, "invalid_json", "Invalid JSON body.");
  }
  const parsed = ChatBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(400, "invalid_request", "The chat request was not valid.", {
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  const body = parsed.data;
  const action = parseAction(body.action);
  const maxTokensCeiling = ACTION_MAX_TOKENS[action];
  if (body.maxTokens !== undefined && body.maxTokens > maxTokensCeiling) {
    return jsonError(
      400,
      "max_tokens_exceeded",
      `maxTokens for this action is limited to ${maxTokensCeiling}.`,
    );
  }
  if (body.messages[body.messages.length - 1]?.role !== "user") {
    return jsonError(
      400,
      "invalid_request",
      "The last message must be from the user.",
    );
  }

  const user = deps.resolveUser
    ? await deps.resolveUser(request)
    : await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to continue.");
  }

  const now = (deps.clock ?? Date.now)();
  let rateLimitAllowed = false;
  let retryAfterSeconds = 1;
  try {
    if (deps.limiter) {
      const limit = deps.limiter.check(`chat:${user.id}`, now);
      rateLimitAllowed = limit.allowed;
      retryAfterSeconds = limit.retryAfterSeconds;
    } else if (deps.rateLimit || isHostedRateLimitConfigured()) {
      const check = deps.rateLimit ?? consumeHostedRateLimit;
      const limit = await check({
        userId: user.id,
        bucket: "chat",
        windowMs: 60_000,
        max: 30,
      });
      rateLimitAllowed = limit.allowed;
      retryAfterSeconds = limit.retryAfterSeconds ?? 1;
    } else {
      const limit = defaultLimiter.check(`chat:${user.id}`, now);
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
    return jsonError(
      429,
      "rate_limit",
      "Too many AI requests. Wait a moment, then try again.",
      {},
      { "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))) },
    );
  }

  if (request.signal.aborted) {
    return jsonError(408, "aborted", "The request was cancelled.");
  }

  const runStore: ChatRunStore | null =
    deps.runStore ?? (isHostedRunsConfigured() ? defaultRunStore : null);
  const rawIdemKey = request.headers.get("idempotency-key");
  let trimmedIdemKey: string | null = null;
  let idempotencyKey: string | null = null;
  if (rawIdemKey !== null) {
    const trimmed = rawIdemKey.trim();
    if (
      !trimmed ||
      trimmed.length > 128 ||
      !/^[A-Za-z0-9._:-]+$/.test(trimmed)
    ) {
      return jsonError(
        400,
        "invalid_idempotency_key",
        "The idempotency key is not valid.",
      );
    }
    trimmedIdemKey = trimmed;
    idempotencyKey = `${user.id}:${trimmed}`;
    if (!runStore) {
      pruneIdempotency(now);
      const existing = idempotencyStore.get(idempotencyKey);
      if (existing?.state === "in_flight") {
        return jsonError(
          409,
          "idempotency_in_progress",
          "A request with this idempotency key is still in progress.",
        );
      }
      if (existing?.state === "done") {
        return replaySseResponse(existing);
      }
    }
  }

  const promptRole = resolvePromptRole(body);
  const modelRole = PROMPT_TO_MODEL_ROLE[promptRole];
  const configured = deps.isProviderConfigured
    ? deps.isProviderConfigured(modelRole)
    : resolveModel(modelRole).configured;
  if (!configured) {
    return jsonError(
      503,
      "provider_not_configured",
      "Hosted AI is not configured on this deployment yet.",
    );
  }
  const modelLabel = resolveModel(modelRole).modelId;

  const creditsFor =
    deps.creditsForAction ??
    ((action: ChatAction) =>
      creditsForAction(action as Parameters<typeof creditsForAction>[0]));
  let estimatedCredits: number;
  try {
    estimatedCredits = Number(await creditsFor(action));
  } catch {
    return jsonError(500, "credit_estimate_failed", "Could not price this request.");
  }
  if (!Number.isFinite(estimatedCredits) || estimatedCredits <= 0) {
    return jsonError(500, "credit_estimate_failed", "Could not price this request.");
  }
  estimatedCredits = Math.ceil(estimatedCredits);

  if (idempotencyKey && !runStore) {
    idempotencyStore.set(idempotencyKey, { state: "in_flight", createdAt: now });
  }
  const clearInFlight = () => {
    if (!idempotencyKey || runStore) return;
    const current = idempotencyStore.get(idempotencyKey);
    if (current?.state === "in_flight") idempotencyStore.delete(idempotencyKey);
  };

  const startedAt = now;
  let runId: string | null = null;
  let runCompleted = false;
  const elapsedMs = (): number =>
    Math.max(0, (deps.clock ?? Date.now)() - startedAt);
  /**
   * Record terminal run state exactly once. Completion/audit failures are
   * swallowed on purpose: they must never break an already-streamed response,
   * and raw output/cost are never logged here.
   */
  const completeRun = async (
    input: Omit<CompleteHostedAiRunInput, "runId" | "userId">,
  ): Promise<void> => {
    if (!runStore || !runId || runCompleted) return;
    runCompleted = true;
    try {
      await runStore.complete({ runId, userId: user.id, ...input });
    } catch {
      // Run audit persistence is best-effort after the response is decided.
    }
  };

  if (runStore) {
    try {
      const reservation = await runStore.reserve({
        userId: user.id,
        kind: action,
        model: modelLabel,
        idempotencyKey: trimmedIdemKey,
      });
      if (reservation.state === "completed") {
        clearInFlight();
        return replaySseResponse({
          text: reservation.text,
          usage: {
            inputTokens: reservation.inputTokens,
            outputTokens: reservation.outputTokens,
          },
          credits: reservation.credits,
          model: reservation.model,
        });
      }
      if (reservation.state === "in_progress") {
        clearInFlight();
        return jsonError(
          409,
          "idempotency_in_progress",
          "A request with this idempotency key is still in progress.",
        );
      }
      runId = reservation.runId;
    } catch {
      clearInFlight();
      return jsonError(
        500,
        "run_unavailable",
        "Could not start this request. Try again.",
      );
    }
  }

  const ledger = (deps.ledger ?? serverLedger) as LedgerLike;
  // Hosted deployments use the durable credit_ledger RPCs. Demo/local mode
  // keeps the seeded in-memory serverLedger. Explicitly injected deps always win.
  const useHostedLedger =
    deps.ledger === undefined && isHostedBillingConfigured();
  const getBalanceFn =
    deps.getBalance ??
    (useHostedLedger
      ? (_l: LedgerLike, u: string) => hostedGetBalance(u)
      : (l: LedgerLike, u: string) => getBalance(l, u));
  const holdCreditsFn =
    deps.holdCredits ??
    (useHostedLedger
      ? (_l: LedgerLike, input: { userId: string; credits: number; ref?: string }) =>
          hostedHoldCredits(input)
      : (l: LedgerLike, input: { userId: string; credits: number; ref?: string }) =>
          holdCredits(l, input));
  const settleHoldFn =
    deps.settleHold ??
    (useHostedLedger
      ? (
          _l: LedgerLike,
          input: { holdId: string; actualCredits?: number; userId?: string },
        ) =>
          hostedSettleHold({
            userId: input.userId ?? user.id,
            holdId: input.holdId,
            ...(input.actualCredits !== undefined
              ? { actualCredits: input.actualCredits }
              : {}),
          })
      : (
          l: LedgerLike,
          input: { holdId: string; actualCredits?: number; userId?: string },
        ) => settleHold(l, input));
  const refundHoldFn =
    deps.refundHold ??
    (useHostedLedger
      ? (_l: LedgerLike, input: { holdId: string; userId?: string }) =>
          hostedRefundHold({
            userId: input.userId ?? user.id,
            holdId: input.holdId,
          })
      : (l: LedgerLike, input: { holdId: string; userId?: string }) =>
          refundHold(l, input));

  let balance: number;
  try {
    balance = Number(await getBalanceFn(ledger, user.id));
  } catch {
    clearInFlight();
    await completeRun({
      status: "failed",
      credits: 0,
      inputTokens: 0,
      outputTokens: 0,
      providerCostAud: null,
      latencyMs: elapsedMs(),
      errorCode: "ledger_unavailable",
      rawOutput: null,
      rawKind: null,
    });
    return jsonError(
      500,
      "ledger_unavailable",
      "Could not read your credit balance. Try again.",
    );
  }
  if (!Number.isFinite(balance)) {
    clearInFlight();
    await completeRun({
      status: "failed",
      credits: 0,
      inputTokens: 0,
      outputTokens: 0,
      providerCostAud: null,
      latencyMs: elapsedMs(),
      errorCode: "ledger_unavailable",
      rawOutput: null,
      rawKind: null,
    });
    return jsonError(
      500,
      "ledger_unavailable",
      "Could not read your credit balance. Try again.",
    );
  }
  if (balance < estimatedCredits) {
    clearInFlight();
    await completeRun({
      status: "failed",
      credits: 0,
      inputTokens: 0,
      outputTokens: 0,
      providerCostAud: null,
      latencyMs: elapsedMs(),
      errorCode: "insufficient_credits",
      rawOutput: null,
      rawKind: null,
    });
    return jsonError(
      402,
      "insufficient_credits",
      "Not enough credits for this action.",
      { balance, requiredCredits: estimatedCredits },
    );
  }

  let hold: { holdId: string } | { error: "insufficient"; balance: number };
  try {
    hold = (await holdCreditsFn(ledger, {
      userId: user.id,
      credits: estimatedCredits,
      ...(idempotencyKey ? { ref: `chat:${idempotencyKey}` } : {}),
    })) as { holdId: string } | { error: "insufficient"; balance: number };
  } catch {
    clearInFlight();
    await completeRun({
      status: "failed",
      credits: 0,
      inputTokens: 0,
      outputTokens: 0,
      providerCostAud: null,
      latencyMs: elapsedMs(),
      errorCode: "hold_failed",
      rawOutput: null,
      rawKind: null,
    });
    return jsonError(
      500,
      "ledger_unavailable",
      "Could not reserve credits for this action. Try again.",
    );
  }
  if (!hold || !("holdId" in hold) || typeof hold.holdId !== "string") {
    clearInFlight();
    await completeRun({
      status: "failed",
      credits: 0,
      inputTokens: 0,
      outputTokens: 0,
      providerCostAud: null,
      latencyMs: elapsedMs(),
      errorCode: "insufficient_credits",
      rawOutput: null,
      rawKind: null,
    });
    const latestBalance =
      hold && "balance" in hold && typeof hold.balance === "number"
        ? hold.balance
        : balance;
    return jsonError(
      402,
      "insufficient_credits",
      "Not enough credits for this action.",
      { balance: latestBalance, requiredCredits: estimatedCredits },
    );
  }
  const holdId = hold.holdId;

  if (request.signal.aborted) {
    try {
      await refundHoldFn(ledger, { holdId, userId: user.id });
    } catch {
      // Refund failure must not crash the abort path.
    }
    clearInFlight();
    await completeRun({
      status: "cancelled",
      credits: 0,
      inputTokens: 0,
      outputTokens: 0,
      providerCostAud: null,
      latencyMs: elapsedMs(),
      errorCode: "aborted",
      rawOutput: null,
      rawKind: null,
    });
    return jsonError(408, "aborted", "The request was cancelled.");
  }

  const lastUserIndex = body.messages.length - 1;
  let providerMessages: ChatMessage[];
  try {
    const lastUser = body.messages[lastUserIndex];
    const built = buildHostedMessages({
      role: promptRole,
      userRequest: lastUser.content,
      untrusted: (body.untrusted ?? []).map((item) => ({
        kind: item.kind as UntrustedKind,
        content: item.content,
        label: item.label,
      })),
    });
    const systemMessage = built[0];
    const finalUserMessage = built[1];
    providerMessages = [
      { role: "system", content: systemMessage.content },
      ...body.messages.slice(0, lastUserIndex).map((message) => ({
        role: message.role as "user" | "assistant",
        content: message.content,
      })),
      { role: "user", content: finalUserMessage.content },
    ];
  } catch {
    try {
      await refundHoldFn(ledger, { holdId, userId: user.id });
    } catch {
      // Refund failure must not crash the error path.
    }
    clearInFlight();
    await completeRun({
      status: "failed",
      credits: 0,
      inputTokens: 0,
      outputTokens: 0,
      providerCostAud: null,
      latencyMs: elapsedMs(),
      errorCode: "provider_error",
      rawOutput: null,
      rawKind: null,
    });
    return jsonError(
      500,
      "provider_error",
      "Could not prepare this request. Try again.",
    );
  }

  const streamFn: ChatStreamFn = deps.streamChat ?? defaultStreamChat;
  const maxTokens =
    body.maxTokens ?? Math.min(DEFAULT_MAX_TOKENS, maxTokensCeiling);
  const encoder = new TextEncoder();
  const providerController = new AbortController();
  let finalized = false;
  let finalizing = false;
  let activeController: ReadableStreamDefaultController<Uint8Array> | null = null;
  let streamClosed = false;

  const finalizeRefund = async (): Promise<void> => {
    if (finalized || finalizing) return;
    finalizing = true;
    try {
      await refundHoldFn(ledger, { holdId, userId: user.id });
    } catch {
      // Refund failure must not crash the stream; the hold remains recorded.
    }
    finalized = true;
    finalizing = false;
    clearInFlight();
  };
  const finalizeSettle = async (): Promise<boolean> => {
    if (finalized || finalizing) return false;
    finalizing = true;
    try {
      await settleHoldFn(ledger, {
        holdId,
        actualCredits: estimatedCredits,
        userId: user.id,
      });
      finalized = true;
      finalizing = false;
      return true;
    } catch {
      finalizing = false;
      return false;
    }
  };

  const onRequestAbort = () => providerController.abort();
  if (request.signal.aborted) providerController.abort();
  else request.signal.addEventListener("abort", onRequestAbort, { once: true });

  const send = (event: GatewayStreamEvent): void => {
    if (!activeController || streamClosed) return;
    try {
      activeController.enqueue(encoder.encode(encodeSseEvent(event)));
    } catch {
      streamClosed = true;
      throw new GatewayError("aborted", "The request was cancelled.", {
        retryable: false,
      });
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      activeController = controller;
      let text = "";
      let usage = { inputTokens: 0, outputTokens: 0 };
      let sentUsage = false;
      let finishReason: string | undefined;
      try {
        const iterator = streamFn({
          model: modelRole,
          messages: providerMessages,
          maxTokens,
          timeoutMs: CHAT_TIMEOUT_MS,
          signal: providerController.signal,
          ...(body.jsonMode ? { jsonMode: true } : {}),
        });
        for await (const event of iterator) {
          if (providerController.signal.aborted) {
            throw new GatewayError("aborted", "The request was cancelled.", {
              retryable: false,
            });
          }
          if (event.type === "delta") {
            text += event.text;
            send(event);
          } else if (event.type === "usage") {
            usage = {
              inputTokens: event.inputTokens,
              outputTokens: event.outputTokens,
            };
            sentUsage = true;
            send({
              type: "usage",
              inputTokens: usage.inputTokens,
              outputTokens: usage.outputTokens,
              credits: estimatedCredits,
              model: modelLabel,
            });
          } else if (event.type === "error") {
            throw new GatewayError(event.code, event.message, {
              retryable: event.retryable,
            });
          } else if (event.type === "done") {
            finishReason = event.finishReason;
          }
        }
        if (providerController.signal.aborted) {
          throw new GatewayError("aborted", "The request was cancelled.", {
            retryable: false,
          });
        }
        const settled = await finalizeSettle();
        if (!settled) {
          throw new GatewayError(
            "provider",
            "Could not finalize credits for this request.",
          );
        }
        const hasUsage =
          usage.inputTokens > 0 || usage.outputTokens > 0;
        await completeRun({
          status: "completed",
          credits: estimatedCredits,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          providerCostAud: hasUsage
            ? estimateProviderCostUsdForRole(
                modelRole,
                usage.inputTokens,
                usage.outputTokens,
              )
            : null,
          latencyMs: elapsedMs(),
          errorCode: null,
          rawOutput: text,
          rawKind: promptRole,
        });
        if (!sentUsage) {
          send({
            type: "usage",
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            credits: estimatedCredits,
            model: modelLabel,
          });
        }
        send({
          type: "done",
          ...(finishReason ? { finishReason } : {}),
          credits: estimatedCredits,
          model: modelLabel,
          status: "completed",
        });
        if (idempotencyKey && !runStore) {
          idempotencyStore.set(idempotencyKey, {
            state: "done",
            createdAt: (deps.clock ?? Date.now)(),
            text,
            usage,
            credits: estimatedCredits,
            model: modelLabel,
            finishReason,
          });
          pruneIdempotency((deps.clock ?? Date.now)());
        }
      } catch (error) {
        await finalizeRefund();
        const aborted =
          providerController.signal.aborted ||
          request.signal.aborted ||
          (error instanceof GatewayError && error.code === "aborted");
        const hasUsage =
          usage.inputTokens > 0 || usage.outputTokens > 0;
        await completeRun({
          status: aborted ? "cancelled" : "failed",
          credits: 0,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          providerCostAud: hasUsage
            ? estimateProviderCostUsdForRole(
                modelRole,
                usage.inputTokens,
                usage.outputTokens,
              )
            : null,
          latencyMs: elapsedMs(),
          errorCode: aborted ? "aborted" : safeRunErrorCode(error),
          rawOutput: null,
          rawKind: null,
        });
        const errorEvent = gatewayErrorToEvent(error);
        try {
          if (!streamClosed && activeController) {
            activeController.enqueue(encoder.encode(encodeSseEvent(errorEvent)));
          }
        } catch {
          // The client already disconnected.
        }
      } finally {
        request.signal.removeEventListener("abort", onRequestAbort);
        try {
          controller.close();
        } catch {
          // Already closed/cancelled.
        }
        activeController = null;
      }
    },
    async cancel() {
      providerController.abort();
      await finalizeRefund();
      await completeRun({
        status: "cancelled",
        credits: 0,
        inputTokens: 0,
        outputTokens: 0,
        providerCostAud: null,
        latencyMs: elapsedMs(),
        errorCode: "aborted",
        rawOutput: null,
        rawKind: null,
      });
    },
  });

  return new Response(stream, { status: 200, headers: SSE_HEADERS });
}

function parseAction(action: string): ChatAction {
  if ((CHAT_ACTION_NAMES as readonly string[]).includes(action)) {
    return action as ChatAction;
  }
  return "tutorHint";
}

export async function POST(request: Request): Promise<Response> {
  return handleChatRequest(request);
}
