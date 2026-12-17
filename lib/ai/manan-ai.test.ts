import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AiError,
  DEFAULT_AI_CONFIG,
  chat,
  chatStream,
  clearAiKey,
  describeAiError,
  getAiConfig,
  getAiKey,
  normalizeAiConfig,
  saveAiConfig,
  setAiKey,
} from "./manan-ai";
import { BYOK_DAILY_CHAT_LIMIT } from "./byok-policy";
import { loadByokUsage, recordByokClientUse, resetByokClientUsage } from "./byok-client";

const fetchMock = vi.fn();

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  clearAiKey();
  resetByokClientUsage();
  saveAiConfig({ ...DEFAULT_AI_CONFIG });
});

afterEach(() => {
  clearAiKey();
  resetByokClientUsage();
  vi.unstubAllGlobals();
});

describe("AI configuration", () => {
  it("normalizes a partial config to safe defaults", () => {
    expect(normalizeAiConfig(null)).toEqual(DEFAULT_AI_CONFIG);
    expect(
      normalizeAiConfig({
        provider: "openai",
        model: "  gpt-test ",
        baseUrl: "https://api.example.com/v1/",
        rememberKey: true,
      }),
    ).toEqual({
      provider: "openai",
      model: "gpt-test",
      baseUrl: "https://api.example.com/v1",
      displayName: "Google Gemini",
      rememberKey: true,
    });
  });

  it("remembers the config without the key", () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://x.test/v1" });
    const config = getAiConfig();
    expect(config.provider).toBe("openai");
    expect(JSON.stringify(config)).not.toContain("apiKey");
  });

  it("keeps the key in memory for the session and can forget it", async () => {
    await setAiKey("sk-test-123", false);
    expect(await getAiKey()).toBe("sk-test-123");
    clearAiKey();
    expect(await getAiKey()).toBeNull();
  });
});

describe("chat", () => {
  it("refuses without a key, with actionable copy", async () => {
    await expect(
      chat({
        feature: "basic_chat",
        system: "s",
        messages: [{ role: "user", text: "q" }],
      }),
    ).rejects.toMatchObject({ code: "no-key" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls an OpenAI-compatible endpoint with the key in a header", async () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    await setAiKey("sk-test", false);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: "  answer  " } }] }), {
        status: 200,
      }),
    );

    const text = await chat({
      feature: "basic_chat",
      system: "You are a tutor.",
      messages: [{ role: "user", text: "Explain cells." }],
      json: true,
    });
    expect(text).toBe("answer");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.test/v1/chat/completions");
    expect(url).not.toContain("sk-test");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBeUndefined();
    const body = JSON.parse(String(init.body));
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0]).toEqual({ role: "system", content: "You are a tutor." });
  });

  it("calls Gemini with the key in x-goog-api-key and never in the URL", async () => {
    saveAiConfig({
      provider: "gemini",
      model: "gemini-2.5-flash",
      baseUrl: "https://generativelanguage.test/v1beta",
    });
    await setAiKey("gm-key", false);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: "grounded answer" }] } }] }),
        { status: 200 },
      ),
    );

    const text = await chat({
      feature: "basic_chat",
      system: "Use only the material.",
      messages: [{ role: "user", text: "What is a series?" }],
      json: true,
    });
    expect(text).toBe("grounded answer");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.test/v1beta/models/gemini-2.5-flash:generateContent",
    );
    expect(url).not.toContain("key=");
    expect(url).not.toContain("gm-key");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("gm-key");
    expect(headers.Authorization).toBeUndefined();
    const body = JSON.parse(String(init.body));
    expect(body.systemInstruction.parts[0].text).toContain("material");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
  });

  it("streams Gemini with the key in a header and never in the URL", async () => {
    saveAiConfig({
      provider: "gemini",
      model: "gemini-2.5-flash",
      baseUrl: "https://generativelanguage.test/v1beta",
    });
    await setAiKey("gm-stream-key", false);
    fetchMock.mockResolvedValue(
      new Response(
        streamOf([
          'data: {"candidates":[{"content":{"parts":[{"text":"Hello"}]}}]}\n\n',
          "data: [DONE]\n\n",
        ]),
        { status: 200 },
      ),
    );

    let text = "";
    for await (const delta of chatStream({
      feature: "basic_chat",
      system: "s",
      messages: [{ role: "user", text: "q" }],
    })) {
      text += delta;
    }
    expect(text).toBe("Hello");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.test/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse",
    );
    expect(url).not.toContain("key=");
    expect(url).not.toContain("gm-stream-key");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("gm-stream-key");
    expect(headers.Authorization).toBeUndefined();
  });

  it("maps a rejected key to one sentence, never the response body", async () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    await setAiKey("sk-bad", false);
    fetchMock.mockResolvedValue(new Response("secret upstream detail", { status: 401 }));

    await expect(
      chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] }),
    ).rejects.toMatchObject({ code: "auth" });
    try {
      await chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] });
    } catch (error) {
      expect((error as AiError).message).toContain("rejected the key");
      expect((error as Error).message).not.toContain("secret upstream detail");
    }
  });

  it("maps 429 and 500 to retryable errors", async () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    await setAiKey("sk-test", false);

    fetchMock.mockResolvedValue(new Response("", { status: 429 }));
    await expect(
      chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] }),
    ).rejects.toMatchObject({ code: "rate-limit", retryable: true });

    fetchMock.mockResolvedValue(new Response("", { status: 503 }));
    await expect(
      chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] }),
    ).rejects.toMatchObject({ code: "provider", retryable: true });
  });

  it("reports a network failure as one action", async () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    await setAiKey("sk-test", false);
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(
      chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] }),
    ).rejects.toMatchObject({ code: "network", retryable: true });
  });

  it("describes an unknown failure without leaking internals", () => {
    expect(describeAiError(new AiError("auth", "Check the key."))).toBe("Check the key.");
    expect(describeAiError(new AiError("locked", "Needs hosted credits."))).toBe(
      "Needs hosted credits.",
    );
    expect(describeAiError(new AiError("cap", "Daily limit reached."))).toBe(
      "Daily limit reached.",
    );
    expect(describeAiError(new Error("stack trace"))).toContain("did not answer");
  });
});

describe("BYOK feature gating and daily caps", () => {
  beforeEach(async () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    await setAiKey("sk-secret", false);
  });

  it("refuses hosted-only features before reading the key or calling fetch", async () => {
    for (const feature of [
      "bulk_generation",
      "full_paper_generation",
      "cross_feature_actions",
      "agent_tools",
      "hosted_tutor_prompt",
    ] as const) {
      await expect(
        chat({ feature, system: "s", messages: [{ role: "user", text: "q" }] }),
      ).rejects.toMatchObject({ code: "locked" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(loadByokUsage().chatCount).toBe(0);
    expect(loadByokUsage().markingCount).toBe(0);

    try {
      await chat({
        feature: "bulk_generation",
        system: "s",
        messages: [{ role: "user", text: "q" }],
      });
    } catch (error) {
      expect(describeAiError(error)).toMatch(/hosted credits/i);
    }
  });

  it("refuses multi-item marking before any network call", async () => {
    await expect(
      chat({
        feature: "basic_marking",
        itemCount: 2,
        system: "s",
        messages: [{ role: "user", text: "q" }],
      }),
    ).rejects.toMatchObject({ code: "locked" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses when the daily chat cap is reached", async () => {
    for (let i = 0; i < BYOK_DAILY_CHAT_LIMIT; i += 1) {
      recordByokClientUse("basic_chat");
    }
    await expect(
      chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] }),
    ).rejects.toMatchObject({ code: "cap" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("records usage only after a successful response and never on failure", async () => {
    fetchMock.mockResolvedValueOnce(new Response("", { status: 401 }));
    await expect(
      chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] }),
    ).rejects.toMatchObject({ code: "auth" });
    expect(loadByokUsage().chatCount).toBe(0);

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), {
        status: 200,
      }),
    );
    await chat({ feature: "basic_chat", system: "s", messages: [{ role: "user", text: "q" }] });
    expect(loadByokUsage().chatCount).toBe(1);
    expect(loadByokUsage().markingCount).toBe(0);

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: "4/4" } }] }), {
        status: 200,
      }),
    );
    await chat({
      feature: "basic_marking",
      itemCount: 1,
      system: "s",
      messages: [{ role: "user", text: "q" }],
    });
    expect(loadByokUsage().chatCount).toBe(1);
    expect(loadByokUsage().markingCount).toBe(1);
  });

  it("does not record a stream that is aborted mid-flight", async () => {
    const controller = new AbortController();
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(streamController) {
        streamController.enqueue(
          encoder.encode('data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n'),
        );
        controller.abort();
        streamController.error(new DOMException("aborted", "AbortError"));
      },
    });
    fetchMock.mockResolvedValue(new Response(body, { status: 200 }));

    await expect(
      (async () => {
        for await (const delta of chatStream({
          feature: "basic_chat",
          system: "s",
          messages: [{ role: "user", text: "q" }],
          signal: controller.signal,
        })) {
          void delta;
        }
      })(),
    ).rejects.toMatchObject({ code: "aborted" });
    expect(loadByokUsage().chatCount).toBe(0);
  });
});
