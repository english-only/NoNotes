import { describe, expect, it, vi } from "vitest";

import {
  completeChat,
  createGateway,
  createSlidingWindowRateLimiter,
  encodeSseEvent,
  gatewayErrorToEvent,
  GatewayError,
  MAX_OUTPUT_TOKENS,
  parseOpenAiSseStream,
  streamChatCompletion,
  type GatewayStreamEvent,
} from "./gateway";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

function sseResponse(chunks: string[], status = 200, headers: Record<string, string> = {}) {
  return new Response(streamOf(chunks), {
    status,
    headers: { "Content-Type": "text/event-stream", ...headers },
  });
}

const env = {
  DEEPSEEK_API_KEY: "test-deepseek-key",
  DEEPSEEK_BASE_URL: "https://deepseek.test/v1",
  PARTICLE_API_KEY: "test-particle-key",
  PARTICLE_BASE_URL: "https://particle.test/v1",
  PARTICLE_MODEL: "particle-test-model",
} as unknown as NodeJS.ProcessEnv;

async function collect(
  generator: AsyncGenerator<GatewayStreamEvent>,
): Promise<GatewayStreamEvent[]> {
  const events: GatewayStreamEvent[] = [];
  for await (const event of generator) events.push(event);
  return events;
}

describe("gateway streaming", () => {
  it("streams OpenAI-compatible deltas, usage and done through injected fetch", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n',
        ": keep-alive\n\n",
        'data: {"choices":[{"delta":{"content":"lo"}}],"usage":null}\n\n',
        'data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":3}}\n\n',
        "data: [DONE]\n\n",
      ]),
    );
    const gateway = createGateway({ fetch: fetchMock, env, now: () => 1000 });

    const events = await collect(
      gateway.stream({
        model: "agent",
        messages: [{ role: "user", content: "Hi" }],
        maxTokens: 123,
      }),
    );

    expect(events).toEqual([
      { type: "delta", text: "Hel" },
      { type: "delta", text: "lo" },
      { type: "usage", inputTokens: 12, outputTokens: 3 },
      { type: "done" },
    ]);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://particle.test/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-particle-key",
    );
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("particle-test-model");
    expect(body.max_tokens).toBe(123);
    expect(body.stream).toBe(true);
    expect(body.stream_options).toEqual({ include_usage: true });
    expect(body.messages).toEqual([{ role: "user", content: "Hi" }]);
  });

  it("parses split CRLF SSE frames and reports done with finish reason", async () => {
    const events = await collect(
      parseOpenAiSseStream(
        streamOf([
          'data: {"choices":[{"delta":{"content":"A"},"finish_reason":null}]}\r\n\r\n',
          'data: {"choices":[{"delta":{"content":"B"},"finish_reason":"stop"}]}\r\n\r\n',
          "data: [DONE]\r\n\r\n",
        ]),
      ),
    );
    expect(events.filter((e) => e.type === "delta")).toEqual([
      { type: "delta", text: "A" },
      { type: "delta", text: "B" },
    ]);
    expect(events.at(-1)).toEqual({
      type: "done",
      finishReason: "stop",
    });
    const usage = events.find((e) => e.type === "usage");
    expect(usage).toEqual({ type: "usage", inputTokens: 0, outputTokens: 0 });
  });

  it("supports non-streaming completions for structured JSON turns", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok":true}' }, finish_reason: "stop" }],
          usage: { prompt_tokens: 20, completion_tokens: 5 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const result = await completeChat(
      {
        model: "orchestrator",
        messages: [{ role: "user", content: "route this" }],
        jsonMode: true,
      },
      { fetch: fetchMock, env, now: () => 100 },
    );
    expect(result.text).toBe('{"ok":true}');
    expect(result.usage).toEqual({ inputTokens: 20, outputTokens: 5 });
    expect(result.finishReason).toBe("stop");
    expect(result.modelId).toBe("deepseek-v4.1-flash");
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-deepseek-key",
    );
    const body = JSON.parse(String(init.body));
    expect(body.stream).toBe(false);
    expect(body.response_format).toEqual({ type: "json_object" });
  });
});

describe("gateway errors and bounds", () => {
  it("returns a typed not-configured error without fabricating output or calling fetch", async () => {
    const fetchMock = vi.fn();
    const gateway = createGateway({
      fetch: fetchMock,
      env: {} as NodeJS.ProcessEnv,
    });
    await expect(
      collect(
        gateway.stream({
          model: "tutor",
          messages: [{ role: "user", content: "hi" }],
        }),
      ),
    ).rejects.toMatchObject({
      name: "GatewayError",
      code: "not-configured",
    });
    await expect(
      completeChat(
        { model: "orchestrator", messages: [{ role: "user", content: "hi" }] },
        { fetch: fetchMock, env: {} as NodeJS.ProcessEnv },
      ),
    ).rejects.toMatchObject({ code: "not-configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, "auth", false],
    [403, "auth", false],
    [429, "rate-limit", true],
    [500, "provider", true],
    [503, "provider", true],
    [400, "provider", false],
  ] as const)("maps HTTP %i to %s", async (status, code, retryable) => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "provider secret payload" } }), {
        status,
        headers: status === 429 ? { "retry-after": "7" } : {},
      }),
    );
    let caught: unknown;
    try {
      await collect(
        streamChatCompletion(
          {
            model: "tutor",
            messages: [{ role: "user", content: "hi" }],
          },
          { fetch: fetchMock, env },
        ),
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(GatewayError);
    const gatewayError = caught as GatewayError;
    expect(gatewayError.code).toBe(code);
    expect(gatewayError.retryable).toBe(retryable);
    expect(gatewayError.status).toBe(status);
    if (status === 429) expect(gatewayError.retryAfterSeconds).toBe(7);
    expect(gatewayError.message).not.toContain("provider secret payload");
    expect(gatewayError.message).not.toContain("test-particle-key");
  });

  it("maps network failures and provider error payloads safely", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(
      collect(
        streamChatCompletion(
          { model: "tutor", messages: [{ role: "user", content: "hi" }] },
          { fetch: fetchMock, env },
        ),
      ),
    ).rejects.toMatchObject({ code: "network", retryable: true });

    const errorStream = vi.fn().mockResolvedValue(
      sseResponse(['data: {"error":{"message":"raw upstream detail"}}\n\n']),
    );
    let caught: unknown;
    try {
      await collect(
        streamChatCompletion(
          { model: "tutor", messages: [{ role: "user", content: "hi" }] },
          { fetch: errorStream, env },
        ),
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ code: "provider" });
    expect((caught as Error).message).not.toContain("raw upstream detail");
  });

  it("maps timeout and caller abort to distinct errors", async () => {
    const hangingFetch = vi.fn(
      (_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          const fail = () =>
            reject(new DOMException("Aborted", "AbortError"));
          if (signal?.aborted) fail();
          else signal?.addEventListener("abort", fail, { once: true });
        }),
    );

    await expect(
      collect(
        streamChatCompletion(
          {
            model: "tutor",
            messages: [{ role: "user", content: "hi" }],
            timeoutMs: 15,
          },
          { fetch: hangingFetch, env },
        ),
      ),
    ).rejects.toMatchObject({ code: "timeout", retryable: true });

    const controller = new AbortController();
    const abortedFetch = vi.fn(
      (_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          const fail = () =>
            reject(new DOMException("Aborted", "AbortError"));
          if (signal?.aborted) fail();
          else signal?.addEventListener("abort", fail, { once: true });
        }),
    );
    const promise = collect(
      streamChatCompletion(
        {
          model: "tutor",
          messages: [{ role: "user", content: "hi" }],
          timeoutMs: 500,
          signal: controller.signal,
        },
        { fetch: abortedFetch, env },
      ),
    );
    setTimeout(() => controller.abort(), 5);
    await expect(promise).rejects.toMatchObject({ code: "aborted" });

    const preAborted = new AbortController();
    preAborted.abort();
    await expect(
      collect(
        streamChatCompletion(
          {
            model: "tutor",
            messages: [{ role: "user", content: "hi" }],
            signal: preAborted.signal,
          },
          { fetch: abortedFetch, env },
        ),
      ),
    ).rejects.toMatchObject({ code: "aborted" });
  });

  it("rejects max tokens above the 20k output limit before calling fetch", async () => {
    const fetchMock = vi.fn();
    await expect(
      collect(
        streamChatCompletion(
          {
            model: "tutor",
            messages: [{ role: "user", content: "hi" }],
            maxTokens: MAX_OUTPUT_TOKENS + 1,
          },
          { fetch: fetchMock, env },
        ),
      ),
    ).rejects.toMatchObject({ code: "invalid-request" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("encodes protocol events and converts errors into error events", () => {
    const frame = encodeSseEvent({ type: "delta", text: "hello\nworld" });
    expect(frame).toContain("event: delta\n");
    expect(frame).toContain('"type":"delta"');
    expect(frame.endsWith("\n\n")).toBe(true);
    const event = gatewayErrorToEvent(new GatewayError("rate-limit", "Slow down."));
    expect(event).toEqual({
      type: "error",
      code: "rate-limit",
      message: "Slow down.",
      retryable: true,
    });
    expect(gatewayErrorToEvent(new Error("secret")).message).not.toContain("secret");
  });
});

describe("rate limiter helper", () => {
  it("allows up to the cap then rejects until the window slides", () => {
    const limiter = createSlidingWindowRateLimiter({
      windowMs: 1000,
      maxRequests: 2,
    });
    expect(limiter.check("u", 0).allowed).toBe(true);
    expect(limiter.check("u", 10).allowed).toBe(true);
    const blocked = limiter.check("u", 20);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
    expect(limiter.check("u", 1001).allowed).toBe(true);
    limiter.reset();
    expect(limiter.check("u", 1002).allowed).toBe(true);
  });
});
