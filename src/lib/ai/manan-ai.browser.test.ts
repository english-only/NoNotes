// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { webcrypto } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_AI_CONFIG,
  VAULT_ENVELOPE_VERSION,
  VAULT_PBKDF2_ITERATIONS,
  clearAiKey,
  describeAiError,
  getAiConfig,
  getAiKey,
  hasAiKeyCached,
  isAiConfigured,
  normalizeAiConfig,
  saveAiConfig,
  setAiKey,
} from "./manan-ai";

const CONFIG_KEY = "manan-ai-config";
const CIPHER_KEY = "manan-ai-key-cipher";
const SESSION_KEY = "manan-ai-key";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

function bytesOf(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

let local: Storage;
let session: Storage;

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  local = memoryStorage();
  session = memoryStorage();
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("sessionStorage", session);
  clearAiKey();
  saveAiConfig({ ...DEFAULT_AI_CONFIG });
});

afterEach(() => {
  clearAiKey();
  vi.unstubAllGlobals();
});

describe("browser key storage", () => {
  it("writes a config without a secret and survives an invalid stored value", async () => {
    saveAiConfig({ provider: "openai", model: " gpt-5 ", baseUrl: "https://api.test/v1/" });
    const stored = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? "{}");
    expect(stored).toMatchObject({
      provider: "openai",
      model: "gpt-5",
      baseUrl: "https://api.test/v1",
    });
    expect(JSON.stringify(stored)).not.toContain("key");

    local.setItem(CONFIG_KEY, "{not json");
    vi.resetModules();
    const fresh = await import("./manan-ai");
    expect(fresh.getAiConfig()).toEqual(DEFAULT_AI_CONFIG);
  });

  it("keeps an unremembered key in session storage only", async () => {
    await setAiKey("sk-session-secret", false);
    expect(session.getItem(SESSION_KEY)).toBe("sk-session-secret");
    expect(local.getItem(CIPHER_KEY)).toBeNull();
    expect(await getAiKey()).toBe("sk-session-secret");
    expect(hasAiKeyCached()).toBe(true);
    expect(await isAiConfigured()).toBe(true);

    clearAiKey();
    expect(session.getItem(SESSION_KEY)).toBeNull();
    expect(await isAiConfigured()).toBe(false);
    expect(hasAiKeyCached()).toBe(false);
  });

  it("encrypts a remembered key with a PBKDF2 envelope and restores it after reload", async () => {
    await setAiKey("sk-remembered-secret", true);
    const envelope = local.getItem(CIPHER_KEY);
    expect(envelope).toBeTruthy();
    expect(envelope).not.toContain("sk-remembered-secret");
    expect(session.getItem(SESSION_KEY)).toBe("sk-remembered-secret");

    const parsed = JSON.parse(envelope ?? "{}") as {
      version: number;
      iterations: number;
      salt: string;
      iv: string;
      data: string;
    };
    expect(parsed.version).toBe(VAULT_ENVELOPE_VERSION);
    expect(parsed.iterations).toBe(VAULT_PBKDF2_ITERATIONS);
    expect(parsed.iterations).toBeGreaterThanOrEqual(210_000);
    expect(typeof parsed.salt).toBe("string");
    expect(typeof parsed.iv).toBe("string");
    expect(typeof parsed.data).toBe("string");
    expect(bytesOf(parsed.salt).length).toBeGreaterThanOrEqual(16);
    expect(bytesOf(parsed.iv)).toHaveLength(12);
    expect(parsed.data).not.toBe("");

    session.clear();
    vi.resetModules();
    const fresh = await import("./manan-ai");
    expect(await fresh.getAiKey()).toBe("sk-remembered-secret");

    fresh.clearAiKey();
    expect(local.getItem(CIPHER_KEY)).toBeNull();
    expect(await fresh.getAiKey()).toBeNull();
  });

  it("uses a fresh salt and IV on each encryption", async () => {
    await setAiKey("sk-remembered-secret", true);
    const first = JSON.parse(local.getItem(CIPHER_KEY) ?? "{}");
    session.clear();
    await setAiKey("sk-remembered-secret", true);
    const second = JSON.parse(local.getItem(CIPHER_KEY) ?? "{}");
    expect(second.salt).not.toBe(first.salt);
    expect(second.iv).not.toBe(first.iv);
    expect(second.data).not.toBe(first.data);
  });

  it("treats broken or weakened ciphertext as no remembered key", async () => {
    local.setItem(CIPHER_KEY, "{broken envelope");
    session.clear();
    vi.resetModules();
    let fresh = await import("./manan-ai");
    expect(await fresh.getAiKey()).toBeNull();

    await fresh.setAiKey("sk-remembered-secret", true);
    const envelope = JSON.parse(local.getItem(CIPHER_KEY) ?? "{}");
    session.clear();

    // Tampered data fails authentication.
    local.setItem(
      CIPHER_KEY,
      JSON.stringify({ ...envelope, data: `${envelope.data.slice(0, -4)}AAAA` }),
    );
    vi.resetModules();
    fresh = await import("./manan-ai");
    expect(await fresh.getAiKey()).toBeNull();

    // Iteration counts below the 210k floor are rejected fail-closed.
    local.setItem(CIPHER_KEY, JSON.stringify({ ...envelope, iterations: 1_000 }));
    vi.resetModules();
    fresh = await import("./manan-ai");
    expect(await fresh.getAiKey()).toBeNull();

    // Unknown envelope versions are rejected fail-closed.
    local.setItem(CIPHER_KEY, JSON.stringify({ ...envelope, version: 99 }));
    vi.resetModules();
    fresh = await import("./manan-ai");
    expect(await fresh.getAiKey()).toBeNull();
  });

  it("keeps the in-memory key when storage rejects the write", async () => {
    const spy = vi.spyOn(local, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    await setAiKey("sk-memory-only", true);
    expect(await getAiKey()).toBe("sk-memory-only");
    expect(getAiConfig().rememberKey).toBe(true);
    spy.mockRestore();
  });

  it("never puts a key in the persisted config", () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://x.test/v1" });
    const raw = local.getItem(CONFIG_KEY) ?? "";
    expect(raw).not.toContain("sk-");
    expect(normalizeAiConfig({ baseUrl: "", model: "  ", displayName: "" })).toEqual(
      DEFAULT_AI_CONFIG,
    );
    expect(normalizeAiConfig({ provider: "other" as never })).toEqual(DEFAULT_AI_CONFIG);
  });

  it("describes aborts and unknown failures in one sentence", () => {
    expect(describeAiError(new DOMException("stop", "AbortError"))).toBe(
      "The request was cancelled.",
    );
    expect(describeAiError(null)).toBe(
      "The provider did not answer. Try again, or use the non-AI path.",
    );
    expect(describeAiError({ code: "unknown" })).toBe(
      "The provider did not answer. Try again, or use the non-AI path.",
    );
  });
});
