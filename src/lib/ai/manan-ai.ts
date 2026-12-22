"use client";

/**
 * The browser-direct AI client (SPEC §14.7, §18).
 *
 * - The key is held in memory and session storage by default. "Remember"
 *   encrypts it with AES-GCM-256 under a non-extractable key derived with
 *   PBKDF2-SHA-256 (>=210,000 iterations, random salt) from a random
 *   per-vault device secret kept in IndexedDB. This is a device-bound vault,
 *   not passphrase protection: anyone with same-origin script and IndexedDB
 *   access on this browser can decrypt it. Only the envelope is in local
 *   storage.
 * - Every call goes from the browser to the provider. Manan has no relay.
 * - The key travels in the `x-goog-api-key` header for Gemini and the
 *   `Authorization: Bearer` header for OpenAI-compatible endpoints, never in
 *   the request URL.
 * - Every request is preflighted against the BYOK feature policy and daily
 *   caps before a key is read or a network call is made. Denied features
 *   throw `locked`; exhausted daily caps throw `cap`. Usage is recorded only
 *   after a successful response.
 * - Output is plain text; callers validate it with zod.
 */

import {
  checkByokClientRequest,
  recordByokClientUse,
} from "./byok-client";
import type { ByokAllowedFeature, ByokFeature } from "./byok-policy";

export type AiProviderId = "gemini" | "openai";

export type AiConfig = {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  displayName: string;
  rememberKey: boolean;
};

export const DEFAULT_AI_CONFIG: AiConfig = {
  provider: "gemini",
  model: "gemini-2.5-flash",
  baseUrl: "https://generativelanguage.googleapis.com/v1beta",
  displayName: "Google Gemini",
  rememberKey: false,
};

const CONFIG_KEY = "manan-ai-config";
const SESSION_KEY = "manan-ai-key";
const CIPHERTEXT_KEY = "manan-ai-key-cipher";
const VAULT_DB = "manan-ai-vault";
const VAULT_STORE = "keys";
const VAULT_SECRET_KEY = "device-secret";

export const VAULT_ENVELOPE_VERSION = 1;
export const VAULT_PBKDF2_ITERATIONS = 210_000;
const VAULT_MIN_ITERATIONS = 210_000;
const VAULT_MAX_ITERATIONS = 2_000_000;
const VAULT_SECRET_BYTES = 32;
const VAULT_SALT_BYTES = 16;

let memoryKey: string | null = null;
let memoryConfig: AiConfig | null = null;

export class AiError extends Error {
  code:
    | "no-key"
    | "auth"
    | "rate-limit"
    | "locked"
    | "cap"
    | "network"
    | "timeout"
    | "aborted"
    | "provider"
    | "shape";
  retryable: boolean;
  constructor(code: AiError["code"], message: string, retryable = false) {
    super(message);
    this.name = "AiError";
    this.code = code;
    this.retryable = retryable;
  }
}

/** One user-facing sentence per failure. Never includes the key. */
export function describeAiError(error: unknown): string {
  // Policy refusals ("locked", "cap") carry an actionable sentence already.
  if (error instanceof AiError) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  ) {
    return "The request was cancelled.";
  }
  return "The provider did not answer. Try again, or use the non-AI path.";
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function safeSessionStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function normalizeAiConfig(raw: unknown): AiConfig {
  const input = raw && typeof raw === "object" ? (raw as Partial<AiConfig>) : {};
  return {
    provider: input.provider === "openai" ? "openai" : "gemini",
    model: typeof input.model === "string" && input.model.trim() ? input.model.trim() : DEFAULT_AI_CONFIG.model,
    baseUrl:
      typeof input.baseUrl === "string" && input.baseUrl.trim()
        ? input.baseUrl.trim().replace(/\/$/, "")
        : DEFAULT_AI_CONFIG.baseUrl,
    displayName:
      typeof input.displayName === "string" && input.displayName.trim()
        ? input.displayName.trim()
        : DEFAULT_AI_CONFIG.displayName,
    rememberKey: input.rememberKey === true,
  };
}

export function getAiConfig(): AiConfig {
  if (memoryConfig) return { ...memoryConfig };
  const storage = safeLocalStorage();
  if (!storage) return { ...DEFAULT_AI_CONFIG };
  try {
    const raw = storage.getItem(CONFIG_KEY);
    memoryConfig = raw ? normalizeAiConfig(JSON.parse(raw)) : { ...DEFAULT_AI_CONFIG };
  } catch {
    memoryConfig = { ...DEFAULT_AI_CONFIG };
  }
  return { ...memoryConfig };
}

export function saveAiConfig(patch: Partial<AiConfig>): AiConfig {
  const next = normalizeAiConfig({ ...getAiConfig(), ...patch });
  memoryConfig = next;
  const storage = safeLocalStorage();
  try {
    storage?.setItem(CONFIG_KEY, JSON.stringify({ ...next, rememberKey: next.rememberKey }));
  } catch {
    // The session still works; the choice just will not survive a reload.
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("manan:ai-config-changed", { detail: next }));
  }
  return next;
}

// ── Remembered-key vault ─────────────────────────────────────────────────
//
// Envelope: { version, iterations, salt, iv, data }.
// The PBKDF2 passphrase is a random per-vault device secret stored beside the
// non-extractable derivation source in IndexedDB. This keeps the no-passphrase
// UX while making the stored envelope depend on PBKDF2-SHA-256 (>=210,000
// iterations) + AES-GCM-256 with a random 12-byte IV. It is device-bound, not
// passphrase-protected.

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VAULT_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(VAULT_STORE)) {
        request.result.createObjectStore(VAULT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("The key vault is unavailable."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("The key vault is unavailable."));
  });
}

async function deviceSecret(db: IDBDatabase): Promise<Uint8Array> {
  const found = await requestResult<unknown>(
    db.transaction(VAULT_STORE, "readonly").objectStore(VAULT_STORE).get(VAULT_SECRET_KEY),
  );
  if (typeof found === "string") {
    try {
      const decoded = unbase64(found);
      if (decoded.length >= VAULT_SECRET_BYTES) return decoded;
    } catch {
      // A corrupt secret is replaced below.
    }
  }
  const secret = crypto.getRandomValues(new Uint8Array(VAULT_SECRET_BYTES));
  await requestResult(
    db
      .transaction(VAULT_STORE, "readwrite")
      .objectStore(VAULT_STORE)
      .put(base64(secret), VAULT_SECRET_KEY),
  );
  return secret;
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function unbase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function deriveVaultKey(
  secret: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  usage: "encrypt" | "decrypt",
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    secret as BufferSource,
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

type VaultEnvelope = {
  version: number;
  iterations: number;
  salt: string;
  iv: string;
  data: string;
};

function parseVaultEnvelope(raw: string): VaultEnvelope | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const envelope = parsed as Partial<VaultEnvelope>;
  if (envelope.version !== VAULT_ENVELOPE_VERSION) return null;
  if (
    typeof envelope.iterations !== "number" ||
    !Number.isInteger(envelope.iterations) ||
    envelope.iterations < VAULT_MIN_ITERATIONS ||
    envelope.iterations > VAULT_MAX_ITERATIONS
  ) {
    return null;
  }
  if (
    typeof envelope.salt !== "string" ||
    typeof envelope.iv !== "string" ||
    typeof envelope.data !== "string"
  ) {
    return null;
  }
  return envelope as VaultEnvelope;
}

async function encryptKey(key: string): Promise<string> {
  const db = await openVault();
  try {
    const secret = await deviceSecret(db);
    const salt = crypto.getRandomValues(new Uint8Array(VAULT_SALT_BYTES));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cryptoKey = await deriveVaultKey(
      secret,
      salt,
      VAULT_PBKDF2_ITERATIONS,
      "encrypt",
    );
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      cryptoKey,
      new TextEncoder().encode(key),
    );
    const envelope: VaultEnvelope = {
      version: VAULT_ENVELOPE_VERSION,
      iterations: VAULT_PBKDF2_ITERATIONS,
      salt: base64(salt),
      iv: base64(iv),
      data: base64(new Uint8Array(ciphertext)),
    };
    return JSON.stringify(envelope);
  } finally {
    db.close();
  }
}

async function decryptKey(envelope: string): Promise<string | null> {
  try {
    const parsed = parseVaultEnvelope(envelope);
    if (!parsed) return null;
    const salt = unbase64(parsed.salt);
    const iv = unbase64(parsed.iv);
    const data = unbase64(parsed.data);
    if (salt.length < VAULT_SALT_BYTES || iv.length !== 12 || data.length === 0) return null;
    const db = await openVault();
    try {
      const secret = await deviceSecret(db);
      const cryptoKey = await deriveVaultKey(secret, salt, parsed.iterations, "decrypt");
      const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: iv as BufferSource },
        cryptoKey,
        data as BufferSource,
      );
      const decoded = new TextDecoder().decode(plaintext);
      return decoded || null;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

/** The key for this session, remembered value, or null. */
export async function getAiKey(): Promise<string | null> {
  if (memoryKey) return memoryKey;
  const session = safeSessionStorage();
  const stored = session?.getItem(SESSION_KEY);
  if (stored) {
    memoryKey = stored;
    return stored;
  }
  const local = safeLocalStorage();
  const envelope = local?.getItem(CIPHERTEXT_KEY);
  if (envelope) {
    const decrypted = await decryptKey(envelope);
    if (decrypted) {
      memoryKey = decrypted;
      return decrypted;
    }
  }
  return null;
}

export function getCachedAiKey(): string | null {
  return memoryKey ?? safeSessionStorage()?.getItem(SESSION_KEY) ?? null;
}

export async function setAiKey(key: string, remember = getAiConfig().rememberKey): Promise<void> {
  const trimmed = key.trim();
  memoryKey = trimmed;
  memoryConfig = { ...getAiConfig(), rememberKey: remember };
  const session = safeSessionStorage();
  const local = safeLocalStorage();
  try {
    session?.setItem(SESSION_KEY, trimmed);
    if (remember) {
      local?.setItem(CIPHERTEXT_KEY, await encryptKey(trimmed));
    } else {
      local?.removeItem(CIPHERTEXT_KEY);
    }
  } catch {
    // A blocked storage API does not stop the in-memory key.
  }
  saveAiConfig({ rememberKey: remember });
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("manan:ai-key-changed"));
}

export function clearAiKey(): void {
  memoryKey = null;
  try {
    safeSessionStorage()?.removeItem(SESSION_KEY);
    safeLocalStorage()?.removeItem(CIPHERTEXT_KEY);
  } catch {
    // Nothing else to clear.
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("manan:ai-key-changed"));
}

export async function isAiConfigured(): Promise<boolean> {
  return Boolean(await getAiKey());
}

export function hasAiKeyCached(): boolean {
  return Boolean(getCachedAiKey());
}

// ── Transport ────────────────────────────────────────────────────────────

export type ChatMessage = { role: "user" | "assistant"; text: string };

export type ChatRequest = {
  /**
   * Which product feature this call serves. Strongly typed; defaults to
   * `basic_chat`. Hosted-only features (bulk generation, full papers, agent
   * and cross-feature actions) are refused before any network call.
   */
  feature?: ByokFeature;
  /** Marking is single-item only; any other count is refused. */
  itemCount?: number;
  system: string;
  messages: ChatMessage[];
  json?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
};

/**
 * Applies the BYOK feature allowlist and daily cap before a key is read or a
 * request leaves the browser. Returns the allowed feature for later recording.
 */
function assertByokAllowed(request: ChatRequest): ByokAllowedFeature {
  const result = checkByokClientRequest({
    feature: request.feature ?? "basic_chat",
    itemCount: request.itemCount ?? 1,
  });
  if (result.allowed) return result.feature;
  if (result.reason === "daily_cap_reached") {
    throw new AiError("cap", result.message);
  }
  if (result.reason === "feature_locked" || result.reason === "single_item_only") {
    throw new AiError("locked", result.message);
  }
  throw new AiError("shape", result.message);
}

type OpenAiResponse = {
  choices?: Array<{ message?: { content?: string }; delta?: { content?: string } }>;
  error?: { message?: string };
};

type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message?: string };
};

function mapHttpError(status: number, detail?: string): AiError {
  if (status === 401 || status === 403) {
    return new AiError("auth", "The provider rejected the key. Check it in Settings, then try again.");
  }
  if (status === 429) {
    return new AiError("rate-limit", "The provider is rate limiting. Wait a moment, then try again.", true);
  }
  if (status >= 500) {
    return new AiError("provider", "The provider had a problem. Try again.", true);
  }
  return new AiError(
    "provider",
    detail ? `The provider refused the request: ${detail}` : "The provider refused the request.",
  );
}

function combinedSignal(signal: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), timeoutMs);
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    },
  };
}

function providerHeaders(provider: AiProviderId, key: string): Record<string, string> {
  // Gemini's native API accepts x-goog-api-key; keeping the key out of the URL
  // stops it landing in browser history, proxy logs or diagnostics.
  return {
    "Content-Type": "application/json",
    ...(provider === "gemini"
      ? { "x-goog-api-key": key }
      : { Authorization: `Bearer ${key}` }),
  };
}

function buildOpenAiBody(request: ChatRequest, config: AiConfig, stream: boolean) {
  return {
    model: config.model,
    stream,
    temperature: request.temperature ?? 0.3,
    max_tokens: request.maxOutputTokens ?? 1600,
    ...(request.json && !stream ? { response_format: { type: "json_object" } } : {}),
    messages: [
      { role: "system", content: request.system },
      ...request.messages.map((message) => ({
        role: message.role,
        content: message.text,
      })),
    ],
  };
}

function buildGeminiBody(request: ChatRequest) {
  return {
    systemInstruction: { parts: [{ text: request.system }] },
    contents: request.messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.text }],
    })),
    generationConfig: {
      temperature: request.temperature ?? 0.3,
      maxOutputTokens: request.maxOutputTokens ?? 1600,
      ...(request.json ? { responseMimeType: "application/json" } : {}),
    },
  };
}

/** Raw text, untrimmed: a stream delta may begin with the space before a word. */
function geminiText(payload: GeminiResponse): string {
  return (
    payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("") ?? ""
  );
}

function openAiText(payload: OpenAiResponse): string {
  return (payload.choices?.[0]?.message?.content ?? "").trim();
}

export async function chat(request: ChatRequest): Promise<string> {
  const feature = assertByokAllowed(request);
  const key = await getAiKey();
  if (!key) {
    throw new AiError("no-key", "Add a provider key in Settings to use AI. The non-AI path still works.");
  }
  const config = getAiConfig();
  const { signal, cleanup } = combinedSignal(request.signal, request.timeoutMs ?? 45_000);

  try {
    const url =
      config.provider === "gemini"
        ? `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`
        : `${config.baseUrl}/chat/completions`;
    const response = await fetch(url, {
      method: "POST",
      headers: providerHeaders(config.provider, key),
      body: JSON.stringify(
        config.provider === "gemini"
          ? buildGeminiBody(request)
          : buildOpenAiBody(request, config, false),
      ),
      signal: signal,
    });

    if (!response.ok) throw mapHttpError(response.status);
    const payload = (await response.json()) as GeminiResponse & OpenAiResponse;
    const text = (
      config.provider === "gemini" ? geminiText(payload) : openAiText(payload)
    ).trim();
    if (!text) {
      throw new AiError("shape", "The provider returned no text. Try again.", true);
    }
    // Count only a successful provider response, never a failure or abort.
    recordByokClientUse(feature);
    return text;
  } catch (error) {
    if (signal.aborted) {
      const reason = signal.reason as { name?: string } | undefined;
      if (reason?.name === "TimeoutError") {
        throw new AiError("timeout", "The provider did not answer in time. Try again.", true);
      }
      throw new AiError("aborted", "The request was cancelled.");
    }
    if (error instanceof AiError) throw error;
    throw new AiError("network", "Could not reach the provider. Check the connection and the base URL.", true);
  } finally {
    cleanup();
  }
}

/** Streams text deltas. Cancel by aborting the signal; it stops the spend. */
export async function* chatStream(request: ChatRequest): AsyncGenerator<string> {
  const feature = assertByokAllowed(request);
  const key = await getAiKey();
  if (!key) {
    throw new AiError("no-key", "Add a provider key in Settings to use AI. The non-AI path still works.");
  }
  const config = getAiConfig();
  const { signal, cleanup } = combinedSignal(request.signal, request.timeoutMs ?? 60_000);

  try {
    const url =
      config.provider === "gemini"
        ? `${config.baseUrl}/models/${encodeURIComponent(config.model)}:streamGenerateContent?alt=sse`
        : `${config.baseUrl}/chat/completions`;
    const response = await fetch(url, {
      method: "POST",
      headers: providerHeaders(config.provider, key),
      body: JSON.stringify(
        config.provider === "gemini"
          ? buildGeminiBody(request)
          : buildOpenAiBody(request, config, true),
      ),
      signal: signal,
    });
    if (!response.ok) throw mapHttpError(response.status);
    if (!response.body) throw new AiError("shape", "The provider returned no stream.", true);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const payload = JSON.parse(data) as OpenAiResponse & GeminiResponse;
          const delta =
            config.provider === "gemini"
              ? geminiText(payload)
              : (payload.choices?.[0]?.delta?.content ?? "");
          if (delta) yield delta;
        } catch {
          // A keep-alive or a partial frame; the next read completes it.
        }
      }
    }
    // Count only a stream that completed without error or abort.
    recordByokClientUse(feature);
  } catch (error) {
    if (signal.aborted) {
      const reason = signal.reason as { name?: string } | undefined;
      if (reason?.name === "TimeoutError") {
        throw new AiError("timeout", "The provider did not answer in time. Try again.", true);
      }
      throw new AiError("aborted", "The request was cancelled.");
    }
    if (error instanceof AiError) throw error;
    throw new AiError("network", "Could not reach the provider. Check the connection and the base URL.", true);
  } finally {
    cleanup();
  }
}
