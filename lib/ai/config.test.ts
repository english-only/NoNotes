import { beforeEach, describe, expect, it } from "vitest";

import {
  __resetProviderConfigForTests,
  getActiveProviderLabel,
  getApiKey,
  getDefaultProviderConfig,
  getEffectiveOpenAiConfig,
  getProviderConfig,
  hasApiKey,
  isProviderConfigConfigured,
  loadProviderConfig,
  saveProviderConfig,
  setApiKey,
  setProviderConfig,
} from "./config";
import { clearVault } from "./vault";

const storage = new Map<string, string>();
const CONFIG_KEY = "nonotes:ai-provider-config";
const LEGACY_KEY = "nonotes:ai-api-key";

function installWindow() {
  Object.defineProperty(globalThis, "window", {
    value: {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    },
    configurable: true,
    writable: true,
  });
}

function oac(overrides: Partial<ReturnType<typeof getDefaultProviderConfig>["openAiCompatible"]> = {}) {
  return {
    presetId: null,
    displayName: "",
    baseUrl: "",
    model: "",
    apiKey: "",
    ...overrides,
  };
}

describe("encrypted provider config persistence", () => {
  beforeEach(async () => {
    storage.clear();
    installWindow();
    __resetProviderConfigForTests();
    await clearVault();
  });

  it("returns defaults when no vault or legacy config exists", async () => {
    const config = await loadProviderConfig();
    expect(config.activeProviderId).toBe("gemini");
    expect(config.gemini.apiKeys).toEqual([]);
    expect(config.gemini.model).toBe("gemini-2.0-flash");
  });

  it("encrypts and round-trips provider keys without plaintext localStorage", async () => {
    await saveProviderConfig({
      activeProviderId: "openai-compatible",
      gemini: { apiKeys: ["gem-key"], model: "gemini-2.5-flash" },
      openAiCompatible: oac({
        displayName: "Groq",
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.3-70b",
        apiKey: "gsk-secret",
      }),
    });

    expect(storage.size).toBe(0);
    expect([...storage.values()].join("")).not.toContain("gsk-secret");

    __resetProviderConfigForTests();
    const loaded = await loadProviderConfig();
    expect(loaded.gemini.apiKeys).toEqual(["gem-key"]);
    expect(loaded.openAiCompatible.apiKey).toBe("gsk-secret");
  });

  it("migrates legacy plaintext config and the legacy key, then deletes both", async () => {
    storage.set(
      CONFIG_KEY,
      JSON.stringify({
        activeProviderId: "gemini",
        gemini: { apiKeys: [], model: "gemini-2.0-flash" },
        openAiCompatible: {
          displayName: "Old",
          baseUrl: "https://example.com/v1",
          model: "old-model",
          apiKey: "old-oac-key",
        },
      }),
    );
    storage.set(LEGACY_KEY, "legacy-gemini-key");

    const migrated = await loadProviderConfig();
    expect(migrated.gemini.apiKeys).toEqual(["legacy-gemini-key"]);
    expect(migrated.openAiCompatible.apiKey).toBe("old-oac-key");
    expect(storage.has(CONFIG_KEY)).toBe(false);
    expect(storage.has(LEGACY_KEY)).toBe(false);

    expect([...storage.values()].join("")).not.toContain("legacy-gemini-key");
  });

  it("keeps per-preset keys when switching providers", async () => {
    await saveProviderConfig({
      activeProviderId: "openai-compatible",
      gemini: { apiKeys: [], model: "gemini-2.0-flash" },
      openAiCompatible: oac({
        presetId: "groq",
        displayName: "Groq",
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama",
        apiKey: "groq-key",
      }),
      presetCredentials: {
        groq: { apiKey: "groq-key", model: "llama" },
        openrouter: { apiKey: "or-key", model: "openrouter/model" },
      },
    });
    __resetProviderConfigForTests();
    const loaded = await loadProviderConfig();
    expect(loaded.presetCredentials?.openrouter?.apiKey).toBe("or-key");
    expect(loaded.presetCredentials?.groq?.apiKey).toBe("groq-key");
  });

  it("uses the preset base URL and credential for the effective config", () => {
    const config = getDefaultProviderConfig();
    config.openAiCompatible = oac({
      presetId: "openrouter",
      displayName: "wrong",
      baseUrl: "https://wrong.example",
      apiKey: "",
      model: "",
    });
    config.presetCredentials = {
      openrouter: { apiKey: "or-key", model: "anthropic/claude" },
    };
    const effective = getEffectiveOpenAiConfig(config);
    expect(effective.baseUrl).toBe("https://openrouter.ai/api/v1");
    expect(effective.apiKey).toBe("or-key");
    expect(effective.model).toBe("anthropic/claude");
  });

  it("supports keyless localhost endpoints", () => {
    const config = getDefaultProviderConfig();
    config.activeProviderId = "openai-compatible";
    config.openAiCompatible = oac({
      displayName: "Ollama",
      baseUrl: "http://localhost:11434/v1",
      model: "llama3.2",
      apiKey: "",
    });
    expect(isProviderConfigConfigured(config)).toBe(true);
    expect(isProviderConfigConfigured({ ...config, openAiCompatible: oac({ baseUrl: "https://api.example.com/v1", model: "m", apiKey: "" }) })).toBe(false);
  });

  it("preserves legacy getApiKey/hasApiKey behavior through the vault", async () => {
    setApiKey("legacy-key");
    expect(getApiKey()).toBe("legacy-key");
    expect(hasApiKey()).toBe(true);
    expect(getProviderConfig().gemini.apiKeys).toEqual(["legacy-key"]);
  });

  it("reports the active provider label", () => {
    setProviderConfig({
      activeProviderId: "openai-compatible",
      gemini: { apiKeys: [], model: "gemini-2.0-flash" },
      openAiCompatible: oac({ displayName: "Groq", baseUrl: "https://api.groq.com/openai/v1", apiKey: "k", model: "m" }),
    });
    expect(getActiveProviderLabel()).toBe("Groq");
  });
});
