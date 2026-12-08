import { afterEach, describe, expect, it, vi } from "vitest";

import { discoverModels, ModelDiscoveryError, modelsEndpoint, validateCustomBaseUrl } from "./discovery";

const mockFetch = vi.fn();
global.fetch = mockFetch;

function response(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe("browser-direct model discovery", () => {
  afterEach(() => vi.clearAllMocks());

  it("builds the OpenRouter models URL without a server hop", () => {
    expect(modelsEndpoint("openrouter")).toBe("https://openrouter.ai/api/v1/models");
  });

  it("rejects HTTP for public custom URLs", () => {
    expect(() => validateCustomBaseUrl("http://example.com/v1")).toThrow(
      ModelDiscoveryError,
    );
    expect(() => validateCustomBaseUrl("http://localhost:11434/v1")).not.toThrow();
  });

  it("normalizes an OpenAI model list and sends the bearer key directly", async () => {
    mockFetch.mockResolvedValueOnce(
      response({ data: [{ id: "z-model" }, { id: "a-model" }] }),
    );
    const models = await discoverModels("openrouter", "sk-test");
    expect(models.map((model) => model.id)).toEqual(["a-model", "z-model"]);
    expect(mockFetch).toHaveBeenCalledWith(
      "https://openrouter.ai/api/v1/models",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Authorization: "Bearer sk-test" }),
      }),
    );
  });

  it("normalizes Google models and strips the models/ prefix", async () => {
    mockFetch.mockResolvedValueOnce(
      response({
        models: [
          { name: "models/gemini-2.5-flash", displayName: "Gemini 2.5 Flash", supportedGenerationMethods: ["generateContent"] },
          { name: "models/embedding-001", supportedGenerationMethods: ["embedContent"] },
        ],
      }),
    );
    const models = await discoverModels("gemini", "AIza-test");
    expect(models).toEqual([{ id: "gemini-2.5-flash", name: "Gemini 2.5 Flash" }]);
    expect(mockFetch).toHaveBeenCalledWith(
      "https://generativelanguage.googleapis.com/v1beta/models",
      expect.objectContaining({
        headers: expect.objectContaining({ "x-goog-api-key": "AIza-test" }),
      }),
    );
  });

  it("reports auth failures without exposing the key", async () => {
    mockFetch.mockResolvedValueOnce(response({ error: "bad key" }, 401));
    await expect(discoverModels("groq", "gsk-secret")).rejects.toMatchObject({
      code: "auth",
      status: 401,
    });
  });

  it("turns an opaque browser fetch failure into a CORS message", async () => {
    mockFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(discoverModels("groq", "gsk-secret")).rejects.toMatchObject({
      code: "cors",
    });
  });

  it("reports connector-only providers without making a request", async () => {
    await expect(discoverModels("opencode-go", "key")).rejects.toMatchObject({
      code: "unsupported",
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
