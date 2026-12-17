/**
 * Hosted OpenAI-compatible AI gateway (SPEC §14.2).
 *
 * - Server-only: reads provider keys from server env via `lib/ai/models.ts`.
 * - Sends OpenAI-compatible `/chat/completions` requests to DeepSeek or
 *   Particle-1, with max-token, timeout and AbortSignal bounds.
 * - Own SSE protocol: `delta`, `usage`, `done`, `error`.
 * - Maps 401/403/429/5xx/network/timeout into typed `GatewayError`s with safe,
 *   user-facing messages. Provider payloads, keys and raw output are never
 *   logged or embedded in errors.
 */

import {
  resolveModel,
  type ModelLogicalId,
  type ModelRole,
  type ModelResolution,
} from "./models";

export const MAX_OUTPUT_TOKENS = 20_000;
export const DEFAULT_MAX_TOKENS = 4_096;
export const DEFAULT_TIMEOUT_MS = 60_000;
export const MAX_TIMEOUT_MS = 120_000;

export type GatewayErrorCode =
  | "not-configured"
  | "auth"
  | "rate-limit"
  | "provider"
  | "network"
  | "timeout"
  | "aborted"
  | "invalid-request"
  | "invalid-response";

export class GatewayError extends Error {
  code: GatewayErrorCode;
  retryable: boolean;
  status?: number;
  retryAfterSeconds?: number;

  constructor(
    code: GatewayErrorCode,
    message: string,
    options: {
      retryable?: boolean;
      status?: number;
      retryAfterSeconds?: number;
      cause?: unknown;
    } = {},
  ) {
    super(message);
    this.name = "GatewayError";
    this.code = code;
    this.status = options.status;
    this.retryable =
      options.retryable ??
      (code === "rate-limit" || code === "network" || code === "timeout");
    if (options.retryAfterSeconds !== undefined) {
      this.retryAfterSeconds = options.retryAfterSeconds;
    }
    if (options.cause !== undefined) {
      // Keep a reference for diagnostics without leaking it through messages.
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}

export function isGatewayError(error: unknown): error is GatewayError {
  return error instanceof GatewayError;
}

/** One user-safe sentence per gateway failure. Never includes a key or raw payload. */
export function describeGatewayError(error: unknown): string {
  if (error instanceof GatewayError) return error.message;
  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return "The request was cancelled.";
  }
  return "The AI provider did not answer. Try again, or use the non-AI path.";
}

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
  tool_call_id?: string;
};

export type GatewayStreamEvent =
  | { type: "delta"; text: string }
  | {
      type: "usage";
      inputTokens: number;
      outputTokens: number;
      credits?: number;
      model?: string;
    }
  | {
      type: "done";
      finishReason?: string;
      credits?: number;
      model?: string;
      status?: string;
    }
  | {
      type: "error";
      code: GatewayErrorCode;
      message: string;
      retryable: boolean;
    };

export type ChatCompletionRequest = {
  model: ModelLogicalId | ModelRole;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Request JSON object output mode (`response_format: {type:"json_object"}`). */
  jsonMode?: boolean;
};

export type GatewayUsage = {
  inputTokens: number;
  outputTokens: number;
};

export type CompletionResult = {
  text: string;
  usage: GatewayUsage;
  finishReason?: string;
  modelId: string;
  latencyMs: number;
};

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type GatewayDeps = {
  fetch?: FetchLike;
  env?: NodeJS.ProcessEnv;
  now?: () => number;
};

export type Gateway = {
  stream: (request: ChatCompletionRequest) => AsyncGenerator<GatewayStreamEvent>;
  complete: (request: ChatCompletionRequest) => Promise<CompletionResult>;
  isConfigured: (modelOrRole: ModelLogicalId | ModelRole) => boolean;
  resolve: (modelOrRole: ModelLogicalId | ModelRole) => ModelResolution;
};

export const SSE_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
});

/** Encode one gateway protocol event as an SSE frame. */
export function encodeSseEvent(event: GatewayStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export function createSseResponse(
  stream: ReadableStream<Uint8Array>,
): Response {
  return new Response(stream, { status: 200, headers: SSE_HEADERS });
}

export function gatewayErrorToEvent(error: unknown): Extract<
  GatewayStreamEvent,
  { type: "error" }
> {
  if (error instanceof GatewayError) {
    return {
      type: "error",
      code: error.code,
      message: error.message,
      retryable: error.retryable,
    };
  }
  return {
    type: "error",
    code: "provider",
    message: describeGatewayError(error),
    retryable: false,
  };
}

function validateRequest(
  request: ChatCompletionRequest,
  env: NodeJS.ProcessEnv = process.env,
): {
  resolution: ModelResolution;
  maxTokens: number;
  timeoutMs: number;
} {
  if (!Array.isArray(request.messages) || request.messages.length === 0) {
    throw new GatewayError("invalid-request", "At least one message is required.");
  }
  const maxTokens = request.maxTokens ?? DEFAULT_MAX_TOKENS;
  if (
    !Number.isInteger(maxTokens) ||
    maxTokens < 1 ||
    maxTokens > MAX_OUTPUT_TOKENS
  ) {
    throw new GatewayError(
      "invalid-request",
      `Max tokens must be between 1 and ${MAX_OUTPUT_TOKENS}.`,
    );
  }
  const requestedTimeout = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(requestedTimeout) || requestedTimeout <= 0) {
    throw new GatewayError("invalid-request", "Timeout must be positive.");
  }
  const timeoutMs = Math.min(Math.floor(requestedTimeout), MAX_TIMEOUT_MS);
  const resolution = resolveModel(request.model, env);
  return { resolution, maxTokens, timeoutMs };
}

function assertConfigured(resolution: ModelResolution): void {
  if (!resolution.configured || !resolution.apiKey) {
    throw new GatewayError(
      "not-configured",
      "Hosted AI is not configured on this deployment yet.",
    );
  }
}

function mapHttpError(response: Response): GatewayError {
  const status = response.status;
  if (status === 401 || status === 403) {
    return new GatewayError(
      "auth",
      "The AI provider rejected the server credentials.",
      { status, retryable: false },
    );
  }
  if (status === 429) {
    const retryAfterHeader = response.headers.get("retry-after");
    const retryAfterSeconds = retryAfterHeader
      ? Math.max(1, Math.min(3600, Math.ceil(Number(retryAfterHeader)) || 1))
      : undefined;
    return new GatewayError(
      "rate-limit",
      "The AI provider is rate limiting requests. Wait a moment, then try again.",
      { status, retryable: true, retryAfterSeconds },
    );
  }
  if (status >= 500) {
    return new GatewayError(
      "provider",
      "The AI provider is temporarily unavailable. Try again shortly.",
      { status, retryable: true },
    );
  }
  return new GatewayError(
    "provider",
    "The AI provider could not complete the request.",
    { status, retryable: false },
  );
}

function mapThrownError(
  error: unknown,
  options: { timedOut: boolean; signal?: AbortSignal },
): GatewayError {
  if (error instanceof GatewayError) return error;
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name?: unknown }).name)
      : "";
  if (options.signal?.aborted) {
    return new GatewayError("aborted", "The request was cancelled.", {
      retryable: false,
      cause: error,
    });
  }
  if (options.timedOut || name === "TimeoutError") {
    return new GatewayError(
      "timeout",
      "The AI provider did not respond in time. Try again.",
      { retryable: true, cause: error },
    );
  }
  if (name === "AbortError") {
    return new GatewayError("aborted", "The request was cancelled.", {
      retryable: false,
      cause: error,
    });
  }
  return new GatewayError(
    "network",
    "Could not reach the AI provider. Check your connection and try again.",
    { retryable: true, cause: error },
  );
}

type RequestScope = {
  controller: AbortController;
  cleanup: () => void;
  isTimedOut: () => boolean;
};

function createRequestScope(
  timeoutMs: number,
  signal?: AbortSignal,
): RequestScope {
  if (signal?.aborted) {
    throw new GatewayError("aborted", "The request was cancelled.", {
      retryable: false,
    });
  }
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => {
    controller.abort(signal?.reason);
  };
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("timeout"));
  }, timeoutMs);
  // Do not let a pending timeout keep the process alive in tests.
  if (typeof timer === "object" && timer !== null && "unref" in timer) {
    (timer as { unref?: () => void }).unref?.();
  }
  return {
    controller,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    },
    isTimedOut: () => timedOut,
  };
}

function buildRequestInit(
  request: ChatCompletionRequest,
  resolution: ModelResolution,
  apiKey: string,
  maxTokens: number,
  stream: boolean,
  signal: AbortSignal,
): RequestInit {
  const body: Record<string, unknown> = {
    model: resolution.modelId,
    messages: request.messages.map((message) => ({
      role: message.role,
      content: message.content,
      ...(message.name ? { name: message.name } : {}),
      ...(message.tool_call_id ? { tool_call_id: message.tool_call_id } : {}),
    })),
    max_tokens: maxTokens,
    stream,
  };
  if (stream) {
    body.stream_options = { include_usage: true };
  }
  if (request.temperature !== undefined) body.temperature = request.temperature;
  if (request.topP !== undefined) body.top_p = request.topP;
  if (request.jsonMode) body.response_format = { type: "json_object" };

  return {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: stream ? "text/event-stream" : "application/json",
    },
    body: JSON.stringify(body),
    signal,
  };
}

function endpointFor(resolution: ModelResolution): string {
  const base = resolution.baseUrl.replace(/\/+$/, "");
  return `${base}/chat/completions`;
}

function parseUsage(value: unknown): GatewayUsage | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const input = record.prompt_tokens ?? record.input_tokens;
  const output = record.completion_tokens ?? record.output_tokens;
  if (typeof input !== "number" && typeof output !== "number") return undefined;
  return {
    inputTokens: typeof input === "number" && input > 0 ? Math.floor(input) : 0,
    outputTokens:
      typeof output === "number" && output > 0 ? Math.floor(output) : 0,
  };
}

function extractDeltaContent(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return "";
  const choice = choices[0] as Record<string, unknown> | undefined;
  if (!choice) return "";
  const delta = choice.delta as Record<string, unknown> | undefined;
  const message = choice.message as Record<string, unknown> | undefined;
  const content = delta?.content ?? message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string"
          ? (part as { text: string }).text
          : "",
      )
      .join("");
  }
  return "";
}

function extractFinishReason(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return undefined;
  const finish = (choices[0] as { finish_reason?: unknown } | undefined)
    ?.finish_reason;
  return typeof finish === "string" ? finish : undefined;
}

function hasProviderError(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  return "error" in payload && Boolean((payload as { error?: unknown }).error);
}

/**
 * Parse an OpenAI-compatible SSE response body into gateway protocol events.
 * Exported for direct testing.
 */
export async function* parseOpenAiSseStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<GatewayStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let dataLines: string[] = [];
  let sawDone = false;
  let emittedDone = false;
  let latestUsage: GatewayUsage | undefined;
  let finishReason: string | undefined;

  const handlePayload = (payload: string): GatewayStreamEvent[] => {
    const trimmed = payload.trim();
    if (!trimmed) return [];
    if (trimmed === "[DONE]") {
      sawDone = true;
      return [];
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new GatewayError(
        "invalid-response",
        "The AI provider returned an unreadable response.",
      );
    }
    if (hasProviderError(parsed)) {
      throw new GatewayError(
        "provider",
        "The AI provider returned an error while streaming.",
        { retryable: false },
      );
    }
    const events: GatewayStreamEvent[] = [];
    const delta = extractDeltaContent(parsed);
    if (delta) events.push({ type: "delta", text: delta });
    const usage = parseUsage((parsed as { usage?: unknown } | null)?.usage);
    if (usage) latestUsage = usage;
    const finish = extractFinishReason(parsed);
    if (finish) finishReason = finish;
    return events;
  };

  const dispatch = (payload: string): GatewayStreamEvent[] => {
    return handlePayload(payload);
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newlineIndex = buffer.indexOf("\n");
      while (newlineIndex !== -1) {
        let line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        if (line.endsWith("\r")) line = line.slice(0, -1);
        if (line === "") {
          if (dataLines.length > 0) {
            const payload = dataLines.join("\n");
            dataLines = [];
            for (const event of dispatch(payload)) yield event;
          }
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).replace(/^ /, ""));
        }
        // Ignore comments, event:, id:, retry: lines.
        newlineIndex = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.length > 0) {
      let line = buffer;
      if (line.endsWith("\r")) line = line.slice(0, -1);
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).replace(/^ /, ""));
      }
    }
    if (dataLines.length > 0) {
      for (const event of dispatch(dataLines.join("\n"))) yield event;
      dataLines = [];
    }
    if (!sawDone && !finishReason) {
      // Accept providers that close the connection without a [DONE] marker.
    }
    yield {
      type: "usage",
      inputTokens: latestUsage?.inputTokens ?? 0,
      outputTokens: latestUsage?.outputTokens ?? 0,
    };
    if (!emittedDone) {
      emittedDone = true;
      yield {
        type: "done",
        ...(finishReason ? { finishReason } : {}),
      };
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore release errors on already-closed streams.
    }
  }
}

/** Stream a chat completion as gateway protocol events. */
export async function* streamChatCompletion(
  request: ChatCompletionRequest,
  deps: GatewayDeps = {},
): AsyncGenerator<GatewayStreamEvent> {
  const { resolution, maxTokens, timeoutMs } = validateRequest(request, deps.env);
  assertConfigured(resolution);

  const fetchImpl = deps.fetch ?? (fetch as FetchLike);
  const scope = createRequestScope(timeoutMs, request.signal);
  const startedAt = (deps.now ?? Date.now)();

  let response: Response;
  try {
    response = await fetchImpl(
      endpointFor(resolution),
      buildRequestInit(
        request,
        resolution,
        resolution.apiKey as string,
        maxTokens,
        true,
        scope.controller.signal,
      ),
    );
  } catch (error) {
    scope.cleanup();
    throw mapThrownError(error, {
      timedOut: scope.isTimedOut(),
      signal: request.signal,
    });
  }

  if (!response.ok) {
    scope.cleanup();
    throw mapHttpError(response);
  }
  if (!response.body) {
    scope.cleanup();
    throw new GatewayError(
      "invalid-response",
      "The AI provider returned an empty stream.",
    );
  }

  try {
    for await (const event of parseOpenAiSseStream(response.body)) {
      yield event;
    }
  } catch (error) {
    throw mapThrownError(error, {
      timedOut: scope.isTimedOut(),
      signal: request.signal,
    });
  } finally {
    scope.cleanup();
    void startedAt;
  }
}

/** Non-streaming chat completion used for structured JSON and short turns. */
export async function completeChat(
  request: ChatCompletionRequest,
  deps: GatewayDeps = {},
): Promise<CompletionResult> {
  const { resolution, maxTokens, timeoutMs } = validateRequest(request, deps.env);
  assertConfigured(resolution);
  const fetchImpl = deps.fetch ?? (fetch as FetchLike);
  const now = deps.now ?? Date.now;
  const startedAt = now();
  const scope = createRequestScope(timeoutMs, request.signal);

  let response: Response;
  try {
    response = await fetchImpl(
      endpointFor(resolution),
      buildRequestInit(
        request,
        resolution,
        resolution.apiKey as string,
        maxTokens,
        false,
        scope.controller.signal,
      ),
    );
  } catch (error) {
    scope.cleanup();
    throw mapThrownError(error, {
      timedOut: scope.isTimedOut(),
      signal: request.signal,
    });
  }

  if (!response.ok) {
    scope.cleanup();
    throw mapHttpError(response);
  }

  try {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      const name =
        typeof error === "object" && error !== null && "name" in error
          ? String((error as { name?: unknown }).name)
          : "";
      if (name === "AbortError" || name === "TimeoutError") {
        throw mapThrownError(error, {
          timedOut: scope.isTimedOut(),
          signal: request.signal,
        });
      }
      throw new GatewayError(
        "invalid-response",
        "The AI provider returned an unreadable response.",
      );
    }
    if (hasProviderError(payload)) {
      throw new GatewayError(
        "provider",
        "The AI provider returned an error while completing the request.",
      );
    }
    const text = extractDeltaContent(payload);
    if (!text) {
      throw new GatewayError(
        "invalid-response",
        "The AI provider returned an empty response.",
      );
    }
    return {
      text,
      usage: parseUsage((payload as { usage?: unknown } | null)?.usage) ?? {
        inputTokens: 0,
        outputTokens: 0,
      },
      finishReason: extractFinishReason(payload),
      modelId: resolution.modelId,
      latencyMs: Math.max(0, now() - startedAt),
    };
  } finally {
    scope.cleanup();
  }
}

export function createGateway(deps: GatewayDeps = {}): Gateway {
  return {
    stream: (request) => streamChatCompletion(request, deps),
    complete: (request) => completeChat(request, deps),
    isConfigured: (modelOrRole) =>
      resolveModel(modelOrRole, deps.env).configured,
    resolve: (modelOrRole) => resolveModel(modelOrRole, deps.env),
  };
}

export type SlidingWindowRateLimiter = {
  check: (key: string, now?: number) => {
    allowed: boolean;
    retryAfterSeconds: number;
    remaining: number;
  };
  reset: () => void;
};

/**
 * Small in-memory sliding-window limiter for route handlers. Hosted
 * deployments can replace this with a shared store; it is sufficient for one
 * Node process and keeps no user content.
 */
export function createSlidingWindowRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  maxEntries?: number;
}): SlidingWindowRateLimiter {
  const windowMs = Math.max(1, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const maxEntries = Math.max(1, options.maxEntries ?? 10_000);
  const buckets = new Map<string, number[]>();

  const prune = (key: string, now: number): number[] => {
    const cutoff = now - windowMs;
    const timestamps = (buckets.get(key) ?? []).filter((t) => t > cutoff);
    if (timestamps.length === 0) buckets.delete(key);
    else buckets.set(key, timestamps);
    return timestamps;
  };

  return {
    check: (key, now = Date.now()) => {
      const timestamps = prune(key, now);
      if (timestamps.length >= maxRequests) {
        const oldest = timestamps[0];
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((oldest + windowMs - now) / 1000),
          ),
          remaining: 0,
        };
      }
      timestamps.push(now);
      buckets.set(key, timestamps);
      if (buckets.size > maxEntries) {
        for (const existingKey of buckets.keys()) {
          prune(existingKey, now);
          if (buckets.size <= maxEntries) break;
        }
        while (buckets.size > maxEntries) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey === undefined) break;
          buckets.delete(oldestKey);
        }
      }
      return {
        allowed: true,
        retryAfterSeconds: 0,
        remaining: Math.max(0, maxRequests - timestamps.length),
      };
    },
    reset: () => buckets.clear(),
  };
}
