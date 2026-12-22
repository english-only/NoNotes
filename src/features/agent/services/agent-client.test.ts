import { describe, expect, it, vi } from "vitest";

import {
  AgentStreamError,
  parseAgentSse,
  streamAgentChat,
  type AgentStreamEvent,
} from "./agent-client";

const encoder = new TextEncoder();

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

function sse(frames: string[]): Response {
  return new Response(streamOf(frames), {
    status: 200,
    headers: { "content-type": "text/event-stream; charset=utf-8" },
  });
}

async function collect(stream: AsyncGenerator<AgentStreamEvent>) {
  const events: AgentStreamEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

describe("parseAgentSse", () => {
  it("parses delta, usage, done across arbitrary chunk boundaries", async () => {
    const body = streamOf([
      ": keep-alive\n\n",
      'event: delta\ndata: {"type":"delta","te',
      'xt":"Hel"}\n\n',
      'event: delta\ndata: {"type":"delta","text":"lo"}\n\n',
      'event: usage\ndata: {"type":"usage","credits":10,"model":"deepseek-v4.1-flash","inputTokens":12,"outputTokens":4}\n\n',
      'event: done\ndata: {"type":"done","status":"completed"}\n\n',
    ]);
    const events = await collect(parseAgentSse(body));
    expect(events).toEqual([
      { type: "delta", text: "Hel" },
      { type: "delta", text: "lo" },
      {
        type: "usage",
        credits: 10,
        balance: undefined,
        model: "deepseek-v4.1-flash",
        inputTokens: 12,
        outputTokens: 4,
      },
      { type: "done" },
    ]);
  });

  it("parses an error frame without exposing raw provider payloads", async () => {
    const body = streamOf([
      'event: error\ndata: {"type":"error","code":"provider_not_configured","message":"secret raw payload"}\n\n',
    ]);
    const events = await collect(parseAgentSse(body));
    expect(events).toEqual([
      {
        type: "error",
        code: "provider_not_configured",
        message: "secret raw payload",
        balance: undefined,
      },
    ]);
  });
});

describe("streamAgentChat", () => {
  it("POSTs only the strict gateway body and yields parsed events", async () => {
    const fetchMock = vi.fn(async () =>
      sse([
        'event: delta\ndata: {"type":"delta","text":"Hi"}\n\n',
        'event: done\ndata: {"type":"done"}\n\n',
      ]),
    );
    const events = await collect(
      streamAgentChat({
        messages: [{ role: "user", content: "Explain cells" }],
        context: { course: "Biology" },
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    );
    expect(events).toEqual([{ type: "delta", text: "Hi" }, { type: "done" }]);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/ai/chat");
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body));
    expect(body).toEqual({
      action: "agentStep",
      messages: [{ role: "user", content: "Explain cells" }],
    });
  });

  it("normalises HTTP failures to typed codes and reports credit balance", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: "Not enough credits for this action.",
          code: "insufficient_credits",
          balance: 0,
        }),
        { status: 402, headers: { "content-type": "application/json" } },
      ),
    );

    await expect(
      collect(
        streamAgentChat({
          messages: [{ role: "user", content: "Explain cells" }],
          fetchImpl: fetchMock as unknown as typeof fetch,
        }),
      ),
    ).rejects.toMatchObject({
      code: "insufficient_credits",
      status: 402,
      balance: 0,
    });
  });

  it("throws a typed error when the SSE stream reports an error", async () => {
    const fetchMock = vi.fn(async () =>
      sse([
        'event: error\ndata: {"type":"error","code":"rate-limit","message":"Slow down","retryable":true}\n\n',
      ]),
    );

    await expect(
      collect(
        streamAgentChat({
          messages: [{ role: "user", content: "Explain cells" }],
          fetchImpl: fetchMock as unknown as typeof fetch,
        }),
      ),
    ).rejects.toBeInstanceOf(AgentStreamError);
  });

  it("reports a network failure as a typed code", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(
      collect(
        streamAgentChat({
          messages: [{ role: "user", content: "Explain cells" }],
          fetchImpl: fetchMock as unknown as typeof fetch,
        }),
      ),
    ).rejects.toMatchObject({ code: "network" });
  });
});
