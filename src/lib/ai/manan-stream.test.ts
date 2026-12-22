import { beforeEach, describe, expect, it, vi } from "vitest";

import { chatStream, clearAiKey, DEFAULT_AI_CONFIG, saveAiConfig, setAiKey } from "./manan-ai";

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
  saveAiConfig({ ...DEFAULT_AI_CONFIG });
});

describe("chatStream", () => {
  it("yields OpenAI deltas and ignores keep-alives", async () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    await setAiKey("sk-test", false);
    fetchMock.mockResolvedValue(
      new Response(
        streamOf([
          'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"lo"}}]}\n\n',
          "data: [DONE]\n\n",
        ]),
        { status: 200 },
      ),
    );

    let text = "";
    for await (const delta of chatStream({ system: "s", messages: [{ role: "user", text: "q" }] })) {
      text += delta;
    }
    expect(text).toBe("Hello");
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).stream).toBe(true);
  });

  it("yields Gemini deltas from its SSE stream", async () => {
    saveAiConfig({
      provider: "gemini",
      model: "gemini-2.5-flash",
      baseUrl: "https://gemini.test/v1beta",
    });
    await setAiKey("gm", false);
    fetchMock.mockResolvedValue(
      new Response(
        streamOf([
          'data: {"candidates":[{"content":{"parts":[{"text":"Grounded"}]}}]}\n\n',
          'data: {"candidates":[{"content":{"parts":[{"text":" answer"}]}}]}\n\n',
        ]),
        { status: 200 },
      ),
    );

    let text = "";
    for await (const delta of chatStream({ system: "s", messages: [{ role: "user", text: "q" }] })) {
      text += delta;
    }
    expect(text).toBe("Grounded answer");
    expect(String((fetchMock.mock.calls[0] as [string])[0])).toContain("streamGenerateContent");
  });

  it("refuses without a key and maps a bad response", async () => {
    await expect(
      (async () => {
        for await (const _ of chatStream({ system: "s", messages: [{ role: "user", text: "q" }] })) {
          void _;
        }
      })(),
    ).rejects.toMatchObject({ code: "no-key" });

    await setAiKey("sk", false);
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    fetchMock.mockResolvedValue(new Response("", { status: 401 }));
    await expect(
      (async () => {
        for await (const _ of chatStream({ system: "s", messages: [{ role: "user", text: "q" }] })) {
          void _;
        }
      })(),
    ).rejects.toMatchObject({ code: "auth" });
  });

  it("reports a response with no body instead of hanging", async () => {
    saveAiConfig({ provider: "openai", model: "m", baseUrl: "https://api.test/v1" });
    await setAiKey("sk", false);
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    await expect(
      (async () => {
        for await (const _ of chatStream({ system: "s", messages: [{ role: "user", text: "q" }] })) {
          void _;
        }
      })(),
    ).rejects.toMatchObject({ code: "shape" });
  });
});
