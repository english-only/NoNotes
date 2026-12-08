/**
 * Provider configuration persistence.
 *
 * Keys live in the AES-GCM vault (`vault.ts`), not plaintext localStorage.
 * The synchronous getters read a memory cache populated by
 * `loadProviderConfig()`; the app bootstraps that promise before AI work.
 */

import { PROVIDER_PRESETS, getPreset } from "./presets";
import { readVault, writeVault, VaultError } from "./vault";

export type ProviderId = "gemini" | "openai-compatible";

export type GeminiConfig = {
  /** One or more Gemini API keys, tried in order on eligible failures. */
  apiKeys: string[];
  /** Gemini model id. Defaults to gemini-2.0-flash for parity. */
  model: string;
};

export type OpenAiCompatibleConfig = {
  /** Curated preset id, or null for a custom endpoint. */
  presetId?: string | null;
  displayName: string;
  baseUrl: string;
  model: string;
  apiKey: string;
};

export type PresetCredential = {
  apiKey: string;
  model: string;
};

export type ProviderConfig = {
  version?: 2;
  activeProviderId: ProviderId;
  gemini: GeminiConfig;
  openAiCompatible: OpenAiCompatibleConfig;
  /** Per-provider credentials so switching presets preserves every key. */
  presetCredentials?: Record<string, PresetCredential>;
};

const CONFIG_KEY = "nonotes:ai-provider-config";
const LEGACY_KEY = "nonotes:ai-api-key";
export const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";

const DEFAULT_CONFIG: ProviderConfig = {
  version: 2,
  activeProviderId: "gemini",
  gemini: {
    apiKeys: [],
    model: DEFAULT_GEMINI_MODEL,
  },
  openAiCompatible: {
    presetId: null,
    displayName: "OpenAI-compatible",
    baseUrl: "",
    model: "",
    apiKey: "",
  },
  presetCredentials: {},
};

let memoryConfig: ProviderConfig = structuredClone(DEFAULT_CONFIG);
let loaded = false;
let loadPromise: Promise<ProviderConfig> | null = null;
let lastVaultError: VaultError | null = null;

function hasLocalStorage(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.localStorage !== "undefined";
}

function safeString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function normalizeConfig(raw: unknown): ProviderConfig {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const gemini = input.gemini && typeof input.gemini === "object"
    ? (input.gemini as Record<string, unknown>)
    : {};
  const oac = input.openAiCompatible && typeof input.openAiCompatible === "object"
    ? (input.openAiCompatible as Record<string, unknown>)
    : {};
  const credsInput = input.presetCredentials && typeof input.presetCredentials === "object"
    ? (input.presetCredentials as Record<string, unknown>)
    : {};

  const presetCredentials: Record<string, PresetCredential> = {};
  for (const preset of PROVIDER_PRESETS) {
    const entry = credsInput[preset.id];
    if (!entry || typeof entry !== "object") continue;
    const value = entry as Record<string, unknown>;
    const apiKey = safeString(value.apiKey);
    if (!apiKey) continue;
    presetCredentials[preset.id] = {
      apiKey,
      model: safeString(value.model),
    };
  }

  const presetId = typeof oac.presetId === "string" && getPreset(oac.presetId)
    ? oac.presetId
    : null;
  const preset = getPreset(presetId);
  const credential = presetId ? presetCredentials[presetId] : undefined;

  return {
    version: 2,
    activeProviderId:
      input.activeProviderId === "openai-compatible" ? "openai-compatible" : "gemini",
    gemini: {
      apiKeys: Array.isArray(gemini.apiKeys)
        ? gemini.apiKeys.filter((key): key is string => typeof key === "string" && key.length > 0)
        : [],
      model: safeString(gemini.model) || DEFAULT_GEMINI_MODEL,
    },
    openAiCompatible: {
      presetId,
      displayName: preset?.name ?? safeString(oac.displayName, "OpenAI-compatible"),
      baseUrl: preset?.baseUrl ?? safeString(oac.baseUrl),
      model: credential?.model || safeString(oac.model),
      apiKey: credential?.apiKey || safeString(oac.apiKey),
    },
    presetCredentials,
  };
}

function readLegacyLocalStorage(): { config: unknown; key: string | null } | null {
  if (!hasLocalStorage()) return null;
  const raw = window.localStorage.getItem(CONFIG_KEY);
  const key = window.localStorage.getItem(LEGACY_KEY);
  if (!raw && !key) return null;
  let config: unknown = null;
  if (raw) {
    try {
      config = JSON.parse(raw);
    } catch {
      config = null;
    }
  }
  return { config, key };
}

function clearLegacyLocalStorage(): void {
  if (!hasLocalStorage()) return;
  window.localStorage.removeItem(CONFIG_KEY);
  window.localStorage.removeItem(LEGACY_KEY);
}

function migrateLegacy(): ProviderConfig {
  const legacy = readLegacyLocalStorage();
  if (!legacy) return normalizeConfig(DEFAULT_CONFIG);
  const migrated = normalizeConfig(legacy.config);
  if (migrated.gemini.apiKeys.length === 0 && legacy.key) {
    migrated.gemini.apiKeys = [legacy.key];
  }
  return migrated;
}

/**
 * Load and decrypt the vault once. On first run, migrate the old plaintext
 * localStorage config (including the legacy single Gemini key), re-encrypt it,
 * then delete the plaintext copies.
 */
export async function loadProviderConfig(): Promise<ProviderConfig> {
  if (loaded) return structuredClone(memoryConfig);
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const document = await readVault();
      if (document) {
        memoryConfig = normalizeConfig(document.data);
      } else {
        const migrated = migrateLegacy();
        memoryConfig = migrated;
        await writeVault({ version: 2, data: migrated });
        clearLegacyLocalStorage();
      }
      lastVaultError = null;
    } catch (error) {
      lastVaultError = error instanceof VaultError ? error : new VaultError("unavailable", "Provider vault unavailable.");
      // Never fall back to plaintext storage in production. The session can
      // still use defaults; the user is told persistence is unavailable.
      memoryConfig = normalizeConfig(DEFAULT_CONFIG);
    }
    loaded = true;
    loadPromise = null;
    return structuredClone(memoryConfig);
  })();

  return loadPromise;
}

export function getVaultError(): VaultError | null {
  return lastVaultError;
}

export function getDefaultProviderConfig(): ProviderConfig {
  return structuredClone(DEFAULT_CONFIG);
}

/** Synchronous memory view. Call `loadProviderConfig()` before relying on it. */
export function getProviderConfig(): ProviderConfig {
  return structuredClone(memoryConfig);
}

export async function saveProviderConfig(config: ProviderConfig): Promise<void> {
  memoryConfig = normalizeConfig(config);
  loaded = true;
  try {
    await writeVault({ version: 2, data: memoryConfig });
    lastVaultError = null;
  } catch (error) {
    lastVaultError = error instanceof VaultError ? error : new VaultError("unavailable", "Provider vault write failed.");
    throw lastVaultError;
  }
}

export function setProviderConfig(config: ProviderConfig): void {
  void saveProviderConfig(config).catch(() => {
    // lastVaultError is surfaced by Settings.
  });
}

export function getPresetCredential(config: ProviderConfig, presetId: string | null): PresetCredential | null {
  if (!presetId) return null;
  return config.presetCredentials?.[presetId] ?? null;
}

export function getEffectiveOpenAiConfig(config: ProviderConfig): OpenAiCompatibleConfig {
  const preset = getPreset(config.openAiCompatible.presetId);
  if (!preset) return { ...config.openAiCompatible };
  const credential = getPresetCredential(config, preset.id);
  return {
    ...config.openAiCompatible,
    presetId: preset.id,
    displayName: preset.name,
    baseUrl: preset.baseUrl,
    apiKey: credential?.apiKey ?? config.openAiCompatible.apiKey,
    model: credential?.model || config.openAiCompatible.model,
  };
}

export function isProviderConfigConfigured(config: ProviderConfig): boolean {
  if (config.activeProviderId === "gemini") {
    return config.gemini.apiKeys.some((key) => key.length > 0);
  }
  const effective = getEffectiveOpenAiConfig(config);
  const localEndpoint = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(
    effective.baseUrl.trim(),
  );
  return (
    effective.baseUrl.trim().length > 0 &&
    effective.model.trim().length > 0 &&
    (effective.apiKey.trim().length > 0 || localEndpoint)
  );
}

export async function isProviderConfigured(): Promise<boolean> {
  const config = await loadProviderConfig();
  return isProviderConfigConfigured(config);
}

export function getActiveProviderLabel(): string {
  const config = memoryConfig;
  if (config.activeProviderId === "openai-compatible") {
    const effective = getEffectiveOpenAiConfig(config);
    return effective.displayName || "OpenAI-compatible";
  }
  return "Gemini";
}

export function getApiKey(): string | null {
  return memoryConfig.gemini.apiKeys[0] ?? null;
}

export function setApiKey(key: string): void {
  const config = getProviderConfig();
  if (key) config.gemini.apiKeys = [key];
  setProviderConfig(config);
}

export function clearApiKey(): void {
  const config = getProviderConfig();
  config.gemini.apiKeys = [];
  setProviderConfig(config);
}

export function hasApiKey(): boolean {
  return memoryConfig.gemini.apiKeys.some((key) => key.length > 0);
}

/** Test-only: reset the in-memory cache. */
export function __resetProviderConfigForTests(): void {
  memoryConfig = structuredClone(DEFAULT_CONFIG);
  loaded = false;
  loadPromise = null;
  lastVaultError = null;
}
