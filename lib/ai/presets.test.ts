import { describe, expect, it } from "vitest";

import { PROVIDER_PRESETS, getPreset, providerChatUrl } from "./presets";

describe("provider preset catalogue", () => {
  it("contains 20 unique cloud presets", () => {
    expect(PROVIDER_PRESETS).toHaveLength(20);
    expect(new Set(PROVIDER_PRESETS.map((preset) => preset.id)).size).toBe(20);
  });

  it("only marks CORS-probed providers as direct", () => {
    const direct = PROVIDER_PRESETS.filter((preset) => preset.compatibility === "direct");
    expect(direct).toHaveLength(15);
    for (const preset of direct) {
      expect(preset.modelsPath).toBeTruthy();
      expect(preset.modelsParser).not.toBe("none");
    }
  });

  it("marks connector-only providers and explains why", () => {
    const partial = PROVIDER_PRESETS.filter((preset) => preset.compatibility === "partial");
    expect(partial.map((preset) => preset.id)).toEqual(["fireworks", "novita", "moonshot"]);

    const connector = PROVIDER_PRESETS.filter((preset) => preset.compatibility === "connector");
    expect(connector.map((preset) => preset.id)).toEqual(["anthropic", "opencode-go"]);
    for (const preset of connector) expect(preset.note).toBeTruthy();
  });

  it("uses HTTPS for every cloud endpoint and never puts a key in the URL", () => {
    for (const preset of PROVIDER_PRESETS) {
      expect(providerChatUrl(preset)).toMatch(/^https:\/\//);
      expect(providerChatUrl(preset)).not.toMatch(/key=|api_key=/i);
    }
  });

  it("resolves known ids only", () => {
    expect(getPreset("openrouter")?.name).toBe("OpenRouter");
    expect(getPreset("nope")).toBeNull();
    expect(getPreset(null)).toBeNull();
    expect(getPreset(undefined)).toBeNull();
  });
});
