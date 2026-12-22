/**
 * Manan v2 model registry (SPEC §14.1).
 *
 * Only two models are used in v2:
 * - DeepSeek V4.1 Flash for orchestration, structured JSON, vision and deep marking
 * - Particle-1 for agent tools, bulk generation and tutoring
 *
 * Provider keys and base URLs are env-driven and server-only. Nothing in this
 * module reads `NEXT_PUBLIC_*` variables or contains a live credential.
 */

export type ModelProvider = "deepseek" | "particle";

export type ModelLogicalId = "deepseek-v4.1-flash" | "particle-1";

export type ModelRole =
  | "orchestrator"
  | "structured"
  | "vision"
  | "marking"
  | "agent"
  | "tools"
  | "bulk"
  | "tutor";

export type ModelSpec = {
  /** Stable logical id used by the app and tests. */
  id: ModelLogicalId;
  provider: ModelProvider;
  displayName: string;
  /** Conservative USD per million input tokens (SPEC §14.1). */
  inputUsdPerMillion: number;
  /** Conservative USD per million output tokens (SPEC §14.1). */
  outputUsdPerMillion: number;
  /** Maximum context window advertised in SPEC §14.1. */
  contextTokens: number;
  roles: readonly ModelRole[];
};

/**
 * Only the two approved models. Conservative peak pricing from SPEC §14.1:
 * DeepSeek Flash $0.30/M input and $1.20/M output; Particle-1 budgeted at
 * $0.25/M input and $1.00/M output.
 */
export const MODELS: Readonly<Record<ModelLogicalId, ModelSpec>> = {
  "deepseek-v4.1-flash": {
    id: "deepseek-v4.1-flash",
    provider: "deepseek",
    displayName: "DeepSeek V4.1 Flash",
    inputUsdPerMillion: 0.3,
    outputUsdPerMillion: 1.2,
    contextTokens: 1_000_000,
    roles: ["orchestrator", "structured", "vision", "marking"],
  },
  "particle-1": {
    id: "particle-1",
    provider: "particle",
    displayName: "Particle-1",
    inputUsdPerMillion: 0.25,
    outputUsdPerMillion: 1.0,
    contextTokens: 1_000_000,
    roles: ["agent", "tools", "bulk", "tutor"],
  },
} as const;

export const MODEL_IDS: readonly ModelLogicalId[] = [
  "deepseek-v4.1-flash",
  "particle-1",
];

/** Role → model assignment. Every role resolves to one of the two models. */
export const ROLE_MODELS: Readonly<Record<ModelRole, ModelLogicalId>> = {
  orchestrator: "deepseek-v4.1-flash",
  structured: "deepseek-v4.1-flash",
  vision: "deepseek-v4.1-flash",
  marking: "deepseek-v4.1-flash",
  agent: "particle-1",
  tools: "particle-1",
  bulk: "particle-1",
  tutor: "particle-1",
};

export type ProviderEnvConfig = {
  provider: ModelProvider;
  baseUrl: string;
  modelId: string;
  apiKey: string | undefined;
};

export type ModelResolution = {
  spec: ModelSpec;
  provider: ModelProvider;
  modelId: string;
  baseUrl: string;
  apiKey: string | undefined;
  configured: boolean;
};

export const DEFAULT_DEEPSEEK_BASE_URL = "https://api.deepseek.com/v1";
export const DEFAULT_PARTICLE_BASE_URL = "https://api.particle.ai/v1";
export const DEFAULT_DEEPSEEK_MODEL_ID = "deepseek-v4.1-flash";
export const DEFAULT_PARTICLE_MODEL_ID = "particle-1";

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function envValue(env: NodeJS.ProcessEnv, key: string): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

/**
 * Read provider connection settings from server env. Model IDs and base URLs
 * are env-driven; defaults only name the documented models/endpoints. The
 * returned key must never be logged or returned to a client.
 */
export function getProviderEnvConfig(
  provider: ModelProvider,
  env: NodeJS.ProcessEnv = process.env,
): ProviderEnvConfig {
  if (provider === "deepseek") {
    return {
      provider,
      baseUrl: trimTrailingSlash(
        envValue(env, "DEEPSEEK_BASE_URL") ?? DEFAULT_DEEPSEEK_BASE_URL,
      ),
      modelId:
        envValue(env, "DEEPSEEK_MODEL") ?? DEFAULT_DEEPSEEK_MODEL_ID,
      apiKey: envValue(env, "DEEPSEEK_API_KEY"),
    };
  }

  return {
    provider,
    baseUrl: trimTrailingSlash(
      envValue(env, "PARTICLE_BASE_URL") ?? DEFAULT_PARTICLE_BASE_URL,
    ),
    modelId: envValue(env, "PARTICLE_MODEL") ?? DEFAULT_PARTICLE_MODEL_ID,
    apiKey: envValue(env, "PARTICLE_API_KEY"),
  };
}

export function modelForRole(role: ModelRole): ModelSpec {
  return MODELS[ROLE_MODELS[role]];
}

export function getModelSpec(id: ModelLogicalId): ModelSpec {
  return MODELS[id];
}

/**
 * Resolve a logical model (or role) to concrete provider settings.
 * `configured` is true only when a server provider key is present.
 */
export function resolveModel(
  modelOrRole: ModelLogicalId | ModelRole,
  env: NodeJS.ProcessEnv = process.env,
): ModelResolution {
  const spec = Object.prototype.hasOwnProperty.call(MODELS, modelOrRole)
    ? MODELS[modelOrRole as ModelLogicalId]
    : modelForRole(modelOrRole as ModelRole);
  const config = getProviderEnvConfig(spec.provider, env);
  return {
    spec,
    provider: config.provider,
    modelId: config.modelId,
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    configured: Boolean(config.apiKey),
  };
}

export function isRoleConfigured(
  role: ModelRole,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return resolveModel(role, env).configured;
}

/** Conservative provider cost in USD for a token count pair. */
export function estimateProviderCostUsd(
  model: ModelLogicalId,
  inputTokens: number,
  outputTokens: number,
): number {
  const spec = MODELS[model];
  const safeInput = Number.isFinite(inputTokens) && inputTokens > 0 ? inputTokens : 0;
  const safeOutput =
    Number.isFinite(outputTokens) && outputTokens > 0 ? outputTokens : 0;
  return (
    (safeInput / 1_000_000) * spec.inputUsdPerMillion +
    (safeOutput / 1_000_000) * spec.outputUsdPerMillion
  );
}

export function estimateProviderCostUsdForRole(
  role: ModelRole,
  inputTokens: number,
  outputTokens: number,
): number {
  return estimateProviderCostUsd(ROLE_MODELS[role], inputTokens, outputTokens);
}
