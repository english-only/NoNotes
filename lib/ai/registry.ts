import { GeminiProvider } from "./gemini";
import {
  getEffectiveOpenAiConfig,
  getProviderConfig,
  isProviderConfigConfigured,
  loadProviderConfig,
  type ProviderId,
} from "./config";
import { getPreset } from "./presets";
import { classifyProviderError, ProviderError } from "./errors";
import { OpenAICompatibleProvider } from "./openai-compatible";
import type { AIProvider, FeynmanEvaluationOutput, FlashcardGenerationOutput } from "./provider";

/** The ordered set of providers that may run for the active configuration. */
export type FallbackPlan = {
  activeProviderId: ProviderId;
  providers: AIProvider[];
};

/**
 * Build providers for the ACTIVE provider only.
 *
 * Cross-provider fallback is deliberately absent: silently sending a user's
 * study content to a second provider is a privacy decision the user did not
 * make. Gemini keys may still rotate among themselves.
 */
export function buildProviderInstances(): AIProvider[] {
  const config = getProviderConfig();
  if (!isProviderConfigConfigured(config)) return [];

  if (config.activeProviderId === "gemini") {
    return config.gemini.apiKeys
      .filter((key) => key.trim().length > 0)
      .map((key) => new GeminiProvider(key.trim(), config.gemini.model));
  }

  const oac = getEffectiveOpenAiConfig(config);
  const preset = getPreset(oac.presetId);
  if (preset?.compatibility === "connector") {
    throw new ProviderError(
      "not-configured",
      preset.name,
      `${preset.name} cannot be called directly from a browser. Use the optional local connector or another provider.`,
    );
  }
  if (!oac.baseUrl || !oac.model || !oac.apiKey) return [];
  return [
    new OpenAICompatibleProvider({
      baseUrl: oac.baseUrl,
      apiKey: oac.apiKey,
      model: oac.model,
      displayName: oac.displayName,
    }),
  ];
}

export async function hasConfiguredProvider(): Promise<boolean> {
  const config = await loadProviderConfig();
  return isProviderConfigConfigured(config);
}

async function runActive<T>(
  run: (provider: AIProvider) => Promise<T>,
): Promise<{ value: T; providerLabel: string }> {
  await loadProviderConfig();
  if (!isProviderConfigConfigured(getProviderConfig())) {
    throw new ProviderError("not-configured", "AI");
  }

  const providers = buildProviderInstances();
  if (providers.length === 0) {
    throw new ProviderError("not-configured", "AI");
  }

  let lastError: ProviderError | null = null;
  for (const provider of providers) {
    try {
      const value = await run(provider);
      return { value, providerLabel: providerLabel(provider) };
    } catch (error) {
      const classified =
        error instanceof ProviderError
          ? error
          : classifyProviderError(error, providerLabel(provider));
      lastError = classified;
      // Rotate Gemini keys only for transient/auth failures. Never move to a
      // different provider behind the user's back.
      if (!isSameProviderKeyRotationEligible(classified.type)) throw classified;
    }
  }

  throw lastError ?? new ProviderError("unknown", "AI");
}

function isSameProviderKeyRotationEligible(type: ProviderError["type"]): boolean {
  return (
    type === "authentication" ||
    type === "quota" ||
    type === "rate-limit" ||
    type === "unavailable" ||
    type === "network" ||
    type === "timeout"
  );
}

function providerLabel(provider: AIProvider): string {
  if (provider instanceof OpenAICompatibleProvider) return provider.label;
  return provider.name;
}

export function generateFlashcards(
  input: Parameters<AIProvider["generateFlashcards"]>[0],
): Promise<FlashcardGenerationOutput> {
  return runActive((provider) => provider.generateFlashcards(input)).then(
    (result) => result.value,
  );
}

export function evaluateExplanation(
  input: Parameters<AIProvider["evaluateExplanation"]>[0],
): Promise<FeynmanEvaluationOutput> {
  return runActive((provider) => provider.evaluateExplanation(input)).then(
    (result) => result.value,
  );
}

/** Visibility for tests: the active plan, never a cross-provider chain. */
export function getFallbackPlan(): FallbackPlan {
  const config = getProviderConfig();
  return {
    activeProviderId: config.activeProviderId,
    providers: buildProviderInstances(),
  };
}
