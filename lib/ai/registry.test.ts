import { beforeEach, describe, expect, it, vi } from "vitest";

const behaviors = vi.hoisted(() => ({
  gem: {} as Record<string, { gen?: Behavior; evalFn?: Behavior }>,
  oac: {
    gen: vi.fn(),
    evalFn: vi.fn(),
  },
}));

type Behavior = ReturnType<typeof vi.fn>;

vi.mock("./gemini", () => ({
  GeminiProvider: class {
    apiKey: string;
    name = "gemini";
    generateFlashcards = vi.fn((input) => {
      const b = behaviors.gem[this.apiKey];
      if (b?.gen) return (b.gen as (i: unknown) => unknown)(input);
      throw new Error("no behavior configured for generateFlashcards");
    });
    evaluateExplanation = vi.fn((input) => {
      const b = behaviors.gem[this.apiKey];
      if (b?.evalFn) return (b.evalFn as (i: unknown) => unknown)(input);
      throw new Error("no behavior configured for evaluateExplanation");
    });
    constructor(apiKey: string) {
      this.apiKey = apiKey;
    }
  },
}));

vi.mock("./openai-compatible", () => ({
  OpenAICompatibleProvider: class {
    label: string;
    name = "openai-compatible";
    generateFlashcards = vi.fn((input) =>
      (behaviors.oac.gen as (i: unknown) => unknown)(input),
    );
    evaluateExplanation = vi.fn((input) =>
      (behaviors.oac.evalFn as (i: unknown) => unknown)(input),
    );
    constructor(opts: Record<string, string>) {
      this.label = opts.displayName || "OpenAI-compatible";
    }
  },
}));

import { ProviderError } from "./errors";
import { setProviderConfig, __resetProviderConfigForTests } from "./config";
import { evaluateExplanation, generateFlashcards, getFallbackPlan } from "./registry";

const storage = new Map<string, string>();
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

describe("provider registry — active provider only", () => {
  beforeEach(() => {
    storage.clear();
    behaviors.gem = {};
    behaviors.oac.gen.mockReset();
    behaviors.oac.evalFn.mockReset();
    installWindow();
    __resetProviderConfigForTests();
  });

  const baseG = {
    chunks: [{ ordinal: 0, content: "X" }],
    deckTitle: "D",
    courseTitle: "C",
    cardCount: 2,
  };
  const baseE = {
    chunks: [{ ordinal: 0, content: "X" }],
    concept: "c",
    explanation: "e",
    courseTitle: "C",
  };

  it("throws not-configured when nothing is set", async () => {
    await expect(generateFlashcards(baseG)).rejects.toMatchObject({
      type: "not-configured",
    });
  });

  it("uses the first Gemini key when it succeeds", async () => {
    setProviderConfig({
      activeProviderId: "gemini",
      gemini: { apiKeys: ["key-1", "key-2"], model: "gemini-2.0-flash" },
      openAiCompatible: { displayName: "", baseUrl: "", model: "", apiKey: "" },
    });
    const gen = vi.fn().mockResolvedValue({ flashcards: [{ prompt: "Q", answer: "A" }] });
    behaviors.gem["key-1"] = { gen };
    behaviors.gem["key-2"] = { gen: vi.fn() };

    const out = await generateFlashcards(baseG);
    expect(out.flashcards[0].prompt).toBe("Q");
    expect(gen).toHaveBeenCalledTimes(1);
  });

  it("rotates Gemini keys on auth failure", async () => {
    setProviderConfig({
      activeProviderId: "gemini",
      gemini: { apiKeys: ["key-1", "key-2"], model: "gemini-2.0-flash" },
      openAiCompatible: { displayName: "", baseUrl: "", model: "", apiKey: "" },
    });
    behaviors.gem["key-1"] = {
      gen: vi.fn().mockRejectedValue(new ProviderError("authentication", "Gemini")),
    };
    const gen2 = vi.fn().mockResolvedValue({ flashcards: [{ prompt: "Q", answer: "A" }] });
    behaviors.gem["key-2"] = { gen: gen2 };

    const out = await generateFlashcards(baseG);
    expect(out.flashcards[0].prompt).toBe("Q");
    expect(gen2).toHaveBeenCalledTimes(1);
  });

  it("does not send to a second provider when the active provider fails", async () => {
    setProviderConfig({
      activeProviderId: "gemini",
      gemini: { apiKeys: ["key-1"], model: "gemini-2.0-flash" },
      openAiCompatible: {
        displayName: "Custom",
        baseUrl: "https://example.com/v1",
        model: "m",
        apiKey: "sk-test",
      },
    });
    behaviors.gem["key-1"] = {
      gen: vi.fn().mockRejectedValue(new ProviderError("quota", "Gemini")),
    };
    behaviors.oac.gen.mockResolvedValue({ flashcards: [] });

    await expect(generateFlashcards(baseG)).rejects.toMatchObject({ type: "quota" });
    expect(behaviors.oac.gen).not.toHaveBeenCalled();
  });

  it("uses only the active OpenAI-compatible provider", async () => {
    setProviderConfig({
      activeProviderId: "openai-compatible",
      gemini: { apiKeys: ["key-1"], model: "gemini-2.0-flash" },
      openAiCompatible: {
        displayName: "Custom",
        baseUrl: "https://example.com/v1",
        model: "m",
        apiKey: "sk-test",
      },
    });
    const gemGen = vi.fn();
    behaviors.gem["key-1"] = { gen: gemGen };
    behaviors.oac.gen.mockResolvedValue({ flashcards: [{ prompt: "Q", answer: "A" }] });

    const out = await generateFlashcards(baseG);
    expect(out.flashcards[0].prompt).toBe("Q");
    expect(gemGen).not.toHaveBeenCalled();
    expect(getFallbackPlan().providers).toHaveLength(1);
  });

  it("does not fall back to Gemini when the active OpenAI-compatible provider fails", async () => {
    setProviderConfig({
      activeProviderId: "openai-compatible",
      gemini: { apiKeys: ["key-1"], model: "gemini-2.0-flash" },
      openAiCompatible: {
        displayName: "Custom",
        baseUrl: "https://example.com/v1",
        model: "m",
        apiKey: "sk-test",
      },
    });
    behaviors.oac.gen.mockRejectedValue(new ProviderError("authentication", "Custom"));
    behaviors.gem["key-1"] = { gen: vi.fn() };

    await expect(generateFlashcards(baseG)).rejects.toMatchObject({
      type: "authentication",
    });
    expect(behaviors.gem["key-1"].gen).not.toHaveBeenCalled();
  });

  it("does not rotate keys for malformed output", async () => {
    setProviderConfig({
      activeProviderId: "gemini",
      gemini: { apiKeys: ["key-1", "key-2"], model: "gemini-2.0-flash" },
      openAiCompatible: { displayName: "", baseUrl: "", model: "", apiKey: "" },
    });
    behaviors.gem["key-1"] = {
      gen: vi.fn().mockRejectedValue(new ProviderError("malformed", "Gemini")),
    };
    behaviors.gem["key-2"] = { gen: vi.fn() };

    await expect(generateFlashcards(baseG)).rejects.toMatchObject({ type: "malformed" });
    expect(behaviors.gem["key-2"].gen).not.toHaveBeenCalled();
  });

  it("uses the active provider for Feynman evaluation", async () => {
    setProviderConfig({
      activeProviderId: "openai-compatible",
      gemini: { apiKeys: ["key-1"], model: "gemini-2.0-flash" },
      openAiCompatible: {
        displayName: "Custom",
        baseUrl: "https://example.com/v1",
        model: "m",
        apiKey: "sk-test",
      },
    });
    behaviors.oac.evalFn.mockResolvedValue({ correctness: 0.8 });

    const result = await evaluateExplanation(baseE);
    expect(result.correctness).toBe(0.8);
    expect(behaviors.gem["key-1"]?.evalFn).toBeUndefined();
  });
});
