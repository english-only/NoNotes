/**
 * Hosted browser-direct write for `ai_raw_responses` through the server route.
 * The service-role key never leaves the server; errors never include raw
 * provider output or response bodies.
 */

import { CSRF_HEADER } from "@/lib/security/constants";
import { readCsrfCookie } from "@/lib/storage/browser";

export type HostedAiRawInput = {
  kind: "marking" | "generation" | "tutor";
  model: string;
  text: string;
};

export type HostedAiRawErrorCode =
  | "csrf"
  | "auth"
  | "rate_limit"
  | "too_large"
  | "invalid_request"
  | "save_failed";

export class HostedAiRawError extends Error {
  readonly code: HostedAiRawErrorCode;
  readonly status?: number;

  constructor(code: HostedAiRawErrorCode, message: string, status?: number) {
    super(message);
    this.name = "HostedAiRawError";
    this.code = code;
    this.status = status;
  }
}

export type HostedAiRawDeps = {
  fetch?: typeof fetch;
  document?: Pick<Document, "cookie"> | null;
};

type ErrorEnvelope = { error?: { code?: unknown; message?: unknown } };

const FALLBACK_MESSAGES: Record<HostedAiRawErrorCode, string> = {
  csrf: "The page security token is missing or invalid. Reload the page and try again.",
  auth: "Sign in to save the AI audit response.",
  rate_limit: "Too many AI audit saves. Wait a moment, then try again.",
  too_large: "The AI response is too large to save for audit.",
  invalid_request: "The AI audit response was not valid.",
  save_failed: "The AI audit response could not be saved.",
};

export async function saveHostedAiRawResponse(
  input: HostedAiRawInput,
  deps: HostedAiRawDeps = {},
): Promise<string> {
  const csrf = readCsrfCookie(deps.document);
  if (!csrf) {
    throw new HostedAiRawError("csrf", FALLBACK_MESSAGES.csrf);
  }
  const fetchImpl =
    deps.fetch ??
    (typeof globalThis.fetch === "function"
      ? globalThis.fetch.bind(globalThis)
      : null);
  if (!fetchImpl) {
    throw new HostedAiRawError("save_failed", FALLBACK_MESSAGES.save_failed);
  }

  let response: Response;
  try {
    response = await fetchImpl("/api/ai/raw", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        [CSRF_HEADER]: csrf,
      },
      credentials: "same-origin",
      body: JSON.stringify({
        kind: input.kind,
        model: input.model,
        text: input.text,
      }),
    });
  } catch {
    throw new HostedAiRawError(
      "save_failed",
      "Could not reach Manan to save the AI audit response. Check the connection and try again.",
    );
  }

  if (!response.ok) {
    let envelope: ErrorEnvelope | null = null;
    try {
      const payload: unknown = await response.json();
      envelope =
        payload && typeof payload === "object"
          ? (payload as ErrorEnvelope)
          : null;
    } catch {
      envelope = null;
    }
    const rawCode =
      typeof envelope?.error?.code === "string" ? envelope.error.code : "";
    let code: HostedAiRawErrorCode = "save_failed";
    if (rawCode === "csrf_failed") code = "csrf";
    else if (
      rawCode === "unauthenticated" ||
      rawCode === "demo_mode" ||
      response.status === 401
    ) {
      code = "auth";
    } else if (rawCode === "rate_limit" || response.status === 429) {
      code = "rate_limit";
    } else if (rawCode === "payload_too_large" || response.status === 413) {
      code = "too_large";
    } else if (rawCode === "invalid_request" || response.status === 400) {
      code = "invalid_request";
    }
    const message =
      typeof envelope?.error?.message === "string" &&
      envelope.error.message.trim()
        ? envelope.error.message.trim()
        : FALLBACK_MESSAGES[code];
    throw new HostedAiRawError(code, message, response.status);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const id =
    payload && typeof payload === "object"
      ? (payload as { id?: unknown }).id
      : null;
  if (typeof id !== "string" || !id) {
    throw new HostedAiRawError("save_failed", FALLBACK_MESSAGES.save_failed);
  }
  return id;
}
