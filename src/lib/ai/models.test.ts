import { describe, expect, it } from "vitest";

import {
  DEFAULT_DEEPSEEK_BASE_URL,
  DEFAULT_PARTICLE_BASE_URL,
  estimateProviderCostUsd,
  getProviderEnvConfig,
  isRoleConfigured,
  MODEL_IDS,
  MODELS,
  modelForRole,
  resolveModel,
  ROLE_MODELS,
  type ModelRole,
} from "./models";

describe("Manan v2 model registry", () => {
  it("contains only DeepSeek V4.1 Flash and Particle-1", () => {
    expect([...MODEL_IDS].sort()).toEqual(["deepseek-v4.1-flash", "particle-1"]);
    expect(Object.keys(MODELS).sort()).toEqual([
      "deepseek-v4.1-flash",
      "particle-1",
    ]);
    expect(JSON.stringify(MODELS).toLowerCase()).not.toMatch(
      /opus|glm|kimi|claude/,
    );
  });

  it("routes orchestrator/structured/vision/marking to DeepSeek and agent/tools/bulk/tutor to Particle-1", () => {
    expect(modelForRole("orchestrator").id).toBe("deepseek-v4.1-flash");
    expect(modelForRole("structured").id).toBe("deepseek-v4.1-flash");
    expect(modelForRole("vision").id).toBe("deepseek-v4.1-flash");
    expect(modelForRole("marking").id).toBe("deepseek-v4.1-flash");
    expect(modelForRole("agent").id).toBe("particle-1");
    expect(modelForRole("tools").id).toBe("particle-1");
    expect(modelForRole("bulk").id).toBe("particle-1");
    expect(modelForRole("tutor").id).toBe("particle-1");
  });

  it("maps every declared role to one of the two approved models", () => {
    const roles = Object.keys(ROLE_MODELS) as ModelRole[];
    for (const role of roles) {
      expect(MODEL_IDS).toContain(ROLE_MODELS[role]);
      expect(modelForRole(role).roles).toContain(role);
    }
  });

  it("uses conservative SPEC cost constants", () => {
    expect(MODELS["deepseek-v4.1-flash"].inputUsdPerMillion).toBe(0.3);
    expect(MODELS["deepseek-v4.1-flash"].outputUsdPerMillion).toBe(1.2);
    expect(MODELS["particle-1"].inputUsdPerMillion).toBe(0.25);
    expect(MODELS["particle-1"].outputUsdPerMillion).toBe(1.0);
    expect(estimateProviderCostUsd("deepseek-v4.1-flash", 1_000_000, 1_000_000)).toBeCloseTo(
      1.5,
      6,
    );
    expect(estimateProviderCostUsd("particle-1", 1_000_000, 1_000_000)).toBeCloseTo(
      1.25,
      6,
    );
    expect(estimateProviderCostUsd("particle-1", -5, Number.NaN)).toBe(0);
  });

  it("reads base URLs, model IDs and keys from env without hardcoded credentials", () => {
    const empty = getProviderEnvConfig("deepseek", {} as unknown as NodeJS.ProcessEnv);
    expect(empty.baseUrl).toBe(DEFAULT_DEEPSEEK_BASE_URL);
    expect(empty.modelId).toBe("deepseek-v4.1-flash");
    expect(empty.apiKey).toBeUndefined();

    const particle = getProviderEnvConfig("particle", {} as unknown as NodeJS.ProcessEnv);
    expect(particle.baseUrl).toBe(DEFAULT_PARTICLE_BASE_URL);
    expect(particle.modelId).toBe("particle-1");
    expect(particle.apiKey).toBeUndefined();

    const env = {
      DEEPSEEK_API_KEY: "test-deepseek-key",
      DEEPSEEK_BASE_URL: "https://deepseek.example/v1/",
      DEEPSEEK_MODEL: "deepseek-custom",
      PARTICLE_API_KEY: "test-particle-key",
      PARTICLE_BASE_URL: "https://particle.example/v1/",
      PARTICLE_MODEL: "particle-custom",
    } as unknown as NodeJS.ProcessEnv;
    const resolvedDeepseek = resolveModel("orchestrator", env);
    expect(resolvedDeepseek.configured).toBe(true);
    expect(resolvedDeepseek.baseUrl).toBe("https://deepseek.example/v1");
    expect(resolvedDeepseek.modelId).toBe("deepseek-custom");
    expect(resolvedDeepseek.spec.id).toBe("deepseek-v4.1-flash");
    expect(isRoleConfigured("tutor", env)).toBe(true);

    const resolvedParticle = resolveModel("particle-1", env);
    expect(resolvedParticle.baseUrl).toBe("https://particle.example/v1");
    expect(resolvedParticle.modelId).toBe("particle-custom");
    expect(resolvedParticle.apiKey).toBe("test-particle-key");
    expect(isRoleConfigured("tutor", {} as NodeJS.ProcessEnv)).toBe(false);
  });
});
