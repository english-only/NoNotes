/**
 * Browser client for the hosted agent gateway (`POST /api/ai/chat`).
 *
 * The gateway streams our own SSE protocol: `delta`, `usage`, `done`, `error`.
 * This module only parses and transports; user-facing error copy lives in
 * `agent-provider.tsx` so raw provider payloads are never shown.
 */

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

export type AgentWireMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AgentWireContext = {
  course?: string;
  module?: string;
  card?: string;
  label?: string;
};

export type AgentUsage = {
  credits?: number;
  balance?: number;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
};

export type AgentStreamEvent =
  | { type: "delta"; text: string }
  | ({ type: "usage" } & AgentUsage)
  | { type: "done" }
  | { type: "error"; code?: string; message?: string; balance?: number };

export class AgentStreamError extends Error {
  code: string;
  status?: number;
  balance?: number;

  constructor(
    code: string,
    options: { status?: number; balance?: number; message?: string } = {},
  ) {
    super(options.message ?? "The agent request failed.");
    this.name = "AgentStreamError";
    this.code = code;
    this.status = options.status;
    this.balance = options.balance;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      (error as { name?: unknown }).name === "AbortError") ||
    (typeof DOMException !== "undefined" && error instanceof DOMException && error.name === "AbortError")
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string") return value;
  }
  return undefined;
}

function firstNumber(...values: unknown[]): number | undefined {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return undefined;
}

function parseFrame(frame: string): AgentStreamEvent[] {
  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of frame.split("\n")) {
    if (!line || line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") eventName = value.trim();
    else if (field === "data") dataLines.push(value);
  }

  if (dataLines.length === 0) return [];
  const raw = dataLines.join("\n").trim();
  if (!raw) return [];
  if (raw === "[DONE]") return [{ type: "done" }];

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    // Ignore malformed frames; the stream ends without content and the
    // provider shows an honest "no answer" state rather than guessing.
    return [];
  }

  const record = asRecord(payload);
  const explicitType = typeof record.type === "string" ? record.type : undefined;
  const type = eventName !== "message" ? eventName : (explicitType ?? "message");

  if (type === "delta" || type === "message") {
    const text =
      typeof payload === "string"
        ? payload
        : firstString(record.text, record.delta, record.content, record.value);
    return text ? [{ type: "delta", text }] : [];
  }

  if (type === "usage") {
    const usage = asRecord(record.usage);
    const credits = firstNumber(
      record.credits,
      record.creditsSpent,
      record.credits_spent,
      record.creditsUsed,
      record.credits_used,
      usage.credits,
    );
    const balance = firstNumber(
      record.balance,
      record.remaining,
      record.creditsRemaining,
      record.credits_remaining,
      usage.balance,
    );
    const model = firstString(record.model, usage.model);
    const inputTokens = firstNumber(record.inputTokens, record.input_tokens, usage.inputTokens);
    const outputTokens = firstNumber(record.outputTokens, record.output_tokens, usage.outputTokens);
    return [{ type: "usage", credits, balance, model, inputTokens, outputTokens }];
  }

  if (type === "done") {
    return [{ type: "done" }];
  }

  if (type === "error") {
    const nested = asRecord(record.error);
    const code = firstString(record.code, nested.code);
    const message = firstString(record.message, nested.message);
    const balance = firstNumber(record.balance, record.remaining, nested.balance);
    return [{ type: "error", code, message, balance }];
  }

  return [];
}

/**
 * Incrementally parses an SSE body into our four event types. The parser is
 * intentionally tolerant of chunk boundaries and keep-alive comments.
 */
export async function* parseAgentSse(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<AgentStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const onAbort = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    while (true) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const { done, value } = await reader.read();
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      if (value) buffer += decoder.decode(value, { stream: true });
      if (done) buffer += decoder.decode();

      buffer = buffer.replace(/\r\n/g, "\n");
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        for (const event of parseFrame(frame)) yield event;
        boundary = buffer.indexOf("\n\n");
      }

      if (done) {
        if (buffer.trim()) {
          for (const event of parseFrame(buffer.trim())) yield event;
        }
        break;
      }
    }
  } finally {
    signal?.removeEventListener("abort", onAbort);
    try {
      reader.releaseLock();
    } catch {
      // Already released or cancelled.
    }
  }
}

function readCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${CSRF_COOKIE}=`)) {
      return decodeURIComponent(trimmed.slice(CSRF_COOKIE.length + 1));
    }
  }
  return null;
}

function errorCodeFromPayload(payload: unknown): { code?: string; message?: string; balance?: number } {
  const record = asRecord(payload);
  const nested = asRecord(record.error);
  return {
    code: firstString(record.code, nested.code),
    message: firstString(record.message, nested.message, typeof record.error === "string" ? record.error : undefined),
    balance: firstNumber(record.balance, record.remaining, nested.balance),
  };
}

/** Billable action sent to the gateway (SPEC §14.6: agent step = 10 credits). */
export const AGENT_CHAT_ACTION = "agentStep" as const;

export type StreamAgentChatArgs = {
  messages: AgentWireMessage[];
  context?: AgentWireContext;
  signal?: AbortSignal;
  fetchImpl?: typeof globalThis.fetch;
};

/**
 * POSTs the conversation to the gateway and yields parsed stream events.
 * HTTP failures are normalised to `AgentStreamError` with a safe code.
 */
export async function* streamAgentChat({
  messages,
  context,
  signal,
  fetchImpl,
}: StreamAgentChatArgs): AsyncGenerator<AgentStreamEvent> {
  const fetcher = fetchImpl ?? globalThis.fetch;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "text/event-stream",
  };
  const csrf = readCsrfToken();
  if (csrf) headers[CSRF_HEADER] = csrf;

  let response: Response;
  try {
    // The gateway validates its body strictly: only `messages` and the
    // billable action are accepted. Context is already reflected in the
    // conversation; raw material arrives through the gateway's own tools.
    void context;
    response = await fetcher("/api/ai/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ action: AGENT_CHAT_ACTION, messages }),
      signal,
    });
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw new DOMException("Aborted", "AbortError");
    }
    throw new AgentStreamError("network");
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      const text = await response.text();
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    const parsed = errorCodeFromPayload(payload);
    throw new AgentStreamError(parsed.code ?? `http_${response.status}`, {
      status: response.status,
      balance: parsed.balance,
    });
  }

  if (!response.body) {
    throw new AgentStreamError("empty", { status: response.status });
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    // Tolerate a non-streaming JSON fallback from the gateway.
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      throw new AgentStreamError("empty", { status: response.status });
    }
    const record = asRecord(payload);
    const text =
      typeof payload === "string"
        ? payload
        : firstString(record.content, record.text, record.message, record.reply);
    if (text) yield { type: "delta", text };
    const usage = asRecord(record.usage);
    if (Object.keys(usage).length > 0 || record.model || record.credits) {
      yield {
        type: "usage",
        credits: firstNumber(record.credits, usage.credits),
        balance: firstNumber(record.balance, record.remaining, usage.balance),
        model: firstString(record.model, usage.model),
      };
    }
    yield { type: "done" };
    return;
  }

  for await (const event of parseAgentSse(response.body, signal)) {
    if (event.type === "error") {
      throw new AgentStreamError(event.code ?? "stream_error", { balance: event.balance });
    }
    yield event;
  }
}
