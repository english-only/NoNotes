import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isHostedBillingConfigured: vi.fn(),
  hostedGetBalance: vi.fn(),
  hostedHoldCredits: vi.fn(),
  hostedSettleHold: vi.fn(),
  hostedRefundHold: vi.fn(),
}));

vi.mock("@/lib/billing/hosted-ledger", () => mocks);

import { createSlidingWindowRateLimiter, GatewayError } from "@/lib/ai/gateway";
import {
  createLedger,
  getBalance,
  grantCredits,
  serverLedger,
  type CreditLedger,
} from "@/lib/billing/ledger";
import { ACTION_CREDITS, type CreditAction } from "@/lib/billing/plans";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

import {
  __resetChatRouteForTests,
  handleChatRequest,
  type ChatRouteDeps,
  type ChatStreamFn,
} from "./route";

const HOSTED_USER = "hosted-user-1";
const CSRF = "test-csrf-token";

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost/api/ai/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `${CSRF_COOKIE}=${CSRF}`,
      [CSRF_HEADER]: CSRF,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function parseSse(text: string): Array<Record<string, unknown>> {
  return text
    .split("\n\n")
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const dataLine = block
        .split("\n")
        .find((line) => line.startsWith("data:"));
      return dataLine ? (JSON.parse(dataLine.slice(5).trim()) as Record<string, unknown>) : {};
    });
}

async function* okStream(): AsyncGenerator<
  | { type: "delta"; text: string }
  | { type: "usage"; inputTokens: number; outputTokens: number }
  | { type: "done"; finishReason: string }
> {
  yield { type: "delta", text: "hi" };
  yield { type: "usage", inputTokens: 2, outputTokens: 1 };
  yield { type: "done", finishReason: "stop" };
}

function hostedDeps(overrides: Partial<ChatRouteDeps> = {}): ChatRouteDeps {
  return {
    resolveUser: async () => ({ id: HOSTED_USER, name: "Hosted" }),
    creditsForAction: (action) => ACTION_CREDITS[action as CreditAction],
    streamChat: () => okStream(),
    isProviderConfigured: () => true,
    limiter: createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 100,
    }),
    ...overrides,
  };
}

const basicBody = {
  action: "tutorHint",
  messages: [{ role: "user", content: "Explain cells." }],
};

beforeEach(() => {
  vi.clearAllMocks();
  __resetChatRouteForTests();
  mocks.isHostedBillingConfigured.mockReturnValue(true);
  mocks.hostedGetBalance.mockResolvedValue(10);
  mocks.hostedHoldCredits.mockResolvedValue({ holdId: "hold-hosted-1" });
  mocks.hostedSettleHold.mockResolvedValue(undefined);
  mocks.hostedRefundHold.mockResolvedValue(undefined);
});

describe("POST /api/ai/chat hosted ledger wiring", () => {
  it("uses durable hosted ledger functions when configured", async () => {
    const localBefore = getBalance(serverLedger, HOSTED_USER);
    const response = await handleChatRequest(makeRequest(basicBody), hostedDeps());
    expect(response.status).toBe(200);
    const events = parseSse(await response.text());
    expect(events.find((e) => e.type === "done")).toMatchObject({
      type: "done",
      status: "completed",
      credits: 1,
    });

    expect(mocks.hostedGetBalance).toHaveBeenCalledWith(HOSTED_USER);
    expect(mocks.hostedHoldCredits).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      credits: 1,
    });
    expect(mocks.hostedSettleHold).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      holdId: "hold-hosted-1",
      actualCredits: 1,
    });
    expect(mocks.hostedRefundHold).not.toHaveBeenCalled();
    expect(getBalance(serverLedger, HOSTED_USER)).toBe(localBefore);
  });

  it("forwards the idempotency reference to the hosted hold", async () => {
    const response = await handleChatRequest(
      makeRequest(basicBody, { "Idempotency-Key": "chat-key-1" }),
      hostedDeps(),
    );
    expect(response.status).toBe(200);
    await response.text();
    expect(mocks.hostedHoldCredits).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      credits: 1,
      ref: `chat:${HOSTED_USER}:chat-key-1`,
    });
  });

  it("maps an insufficient hosted hold to 402 without calling the provider", async () => {
    mocks.hostedGetBalance.mockResolvedValue(5);
    mocks.hostedHoldCredits.mockResolvedValue({
      error: "insufficient",
      balance: 0,
    });
    const streamChat = vi.fn();
    const response = await handleChatRequest(
      makeRequest({
        action: "explanation",
        messages: [{ role: "user", content: "Explain." }],
      }),
      hostedDeps({ streamChat: streamChat as unknown as ChatStreamFn }),
    );
    expect(response.status).toBe(402);
    expect(await response.json()).toMatchObject({
      code: "insufficient_credits",
      balance: 0,
      requiredCredits: 2,
    });
    expect(streamChat).not.toHaveBeenCalled();
    expect(mocks.hostedSettleHold).not.toHaveBeenCalled();
  });

  it("maps hosted ledger failures to a safe 500", async () => {
    mocks.hostedGetBalance.mockRejectedValue(
      new Error("provider secret detail"),
    );
    const response = await handleChatRequest(makeRequest(basicBody), hostedDeps());
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.code).toBe("ledger_unavailable");
    expect(JSON.stringify(data)).not.toContain("provider secret detail");
  });

  it("refunds the hosted hold when the provider stream fails", async () => {
    const streamChat: ChatStreamFn = async function* () {
      throw new GatewayError("provider", "Safe error.", { retryable: true });
    };
    const response = await handleChatRequest(
      makeRequest(basicBody),
      hostedDeps({ streamChat }),
    );
    const events = parseSse(await response.text());
    expect(events.find((e) => e.type === "error")).toMatchObject({
      code: "provider",
    });
    expect(mocks.hostedRefundHold).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      holdId: "hold-hosted-1",
    });
    expect(mocks.hostedSettleHold).not.toHaveBeenCalled();
  });

  it("keeps explicit injected dependencies ahead of hosted defaults", async () => {
    const ledger: CreditLedger = createLedger();
    grantCredits(ledger, { userId: HOSTED_USER, credits: 10, kind: "grant" });
    const response = await handleChatRequest(
      makeRequest(basicBody),
      hostedDeps({ ledger }),
    );
    expect(response.status).toBe(200);
    await response.text();
    expect(mocks.hostedGetBalance).not.toHaveBeenCalled();
    expect(getBalance(ledger, HOSTED_USER)).toBe(9);
  });
});

describe("POST /api/ai/chat hosted runs and rate limit", () => {
  function makeRunStore() {
    const reserve = vi.fn();
    const complete = vi.fn().mockResolvedValue(undefined);
    return { reserve, complete };
  }

  it("reserves, settles and completes the run with raw output and usage", async () => {
    const runStore = makeRunStore();
    runStore.reserve.mockResolvedValue({
      state: "reserved",
      runId: "run-1",
      status: "pending",
    });
    const response = await handleChatRequest(
      makeRequest(basicBody, { "Idempotency-Key": "  trimmed-key  " }),
      hostedDeps({ runStore }),
    );
    expect(response.status).toBe(200);
    await response.text();

    expect(runStore.reserve).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      kind: "tutorHint",
      model: "particle-1",
      idempotencyKey: "trimmed-key",
    });
    expect(mocks.hostedSettleHold).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      holdId: "hold-hosted-1",
      actualCredits: 1,
    });
    expect(runStore.complete).toHaveBeenCalledTimes(1);
    expect(runStore.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: "run-1",
        userId: HOSTED_USER,
        status: "completed",
        credits: 1,
        inputTokens: 2,
        outputTokens: 1,
        providerCostAud: expect.any(Number),
        latencyMs: expect.any(Number),
        errorCode: null,
        rawOutput: "hi",
        rawKind: "tutor",
      }),
    );
    expect(
      mocks.hostedSettleHold.mock.invocationCallOrder[0],
    ).toBeLessThan(runStore.complete.mock.invocationCallOrder[0]);
  });

  it("replays a completed run without touching the ledger", async () => {
    const runStore = makeRunStore();
    runStore.reserve.mockResolvedValue({
      state: "completed",
      runId: "run-2",
      status: "completed",
      text: "stored answer",
      model: "particle-1",
      credits: 3,
      inputTokens: 9,
      outputTokens: 4,
      rawKind: "tutor",
    });
    const response = await handleChatRequest(
      makeRequest(basicBody, { "Idempotency-Key": "retry-key" }),
      hostedDeps({ runStore }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("idempotency-replayed")).toBe("true");
    const events = parseSse(await response.text());
    expect(events.find((e) => e.type === "delta")).toEqual({
      type: "delta",
      text: "stored answer",
    });
    expect(events.find((e) => e.type === "usage")).toMatchObject({
      type: "usage",
      inputTokens: 9,
      outputTokens: 4,
      credits: 3,
      model: "particle-1",
    });
    expect(events.find((e) => e.type === "done")).toMatchObject({
      type: "done",
      credits: 3,
      model: "particle-1",
      status: "completed",
    });
    expect(mocks.hostedGetBalance).not.toHaveBeenCalled();
    expect(mocks.hostedHoldCredits).not.toHaveBeenCalled();
    expect(mocks.hostedSettleHold).not.toHaveBeenCalled();
    expect(runStore.complete).not.toHaveBeenCalled();
  });

  it("returns 409 when the idempotency key run is still in progress", async () => {
    const runStore = makeRunStore();
    runStore.reserve.mockResolvedValue({
      state: "in_progress",
      runId: "run-3",
      status: "streaming",
    });
    const streamChat = vi.fn();
    const response = await handleChatRequest(
      makeRequest(basicBody, { "Idempotency-Key": "busy-key" }),
      hostedDeps({
        runStore,
        streamChat: streamChat as unknown as ChatStreamFn,
      }),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: "idempotency_in_progress",
    });
    expect(mocks.hostedGetBalance).not.toHaveBeenCalled();
    expect(mocks.hostedHoldCredits).not.toHaveBeenCalled();
    expect(streamChat).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After at least 1 when hosted rate limit denies", async () => {
    const rateLimit = vi.fn().mockResolvedValue({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 0,
    });
    const response = await handleChatRequest(
      makeRequest(basicBody),
      hostedDeps({ limiter: undefined, rateLimit }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("1");
    expect(await response.json()).toMatchObject({ code: "rate_limit" });
    expect(rateLimit).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      bucket: "chat",
      windowMs: 60_000,
      max: 30,
    });
    expect(mocks.hostedGetBalance).not.toHaveBeenCalled();
  });

  it("completes the run as cancelled when aborted mid-stream", async () => {
    const runStore = makeRunStore();
    runStore.reserve.mockResolvedValue({
      state: "reserved",
      runId: "run-4",
      status: "pending",
    });
    const controller = new AbortController();
    const streamChat: ChatStreamFn = async function* (request) {
      yield { type: "delta", text: "partial" };
      await new Promise<never>((_resolve, reject) => {
        const fail = () =>
          reject(new GatewayError("aborted", "The request was cancelled."));
        if (request.signal.aborted) fail();
        else request.signal.addEventListener("abort", fail, { once: true });
      });
    };
    const abortRequest = new Request("http://localhost/api/ai/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `${CSRF_COOKIE}=${CSRF}`,
        [CSRF_HEADER]: CSRF,
      },
      body: JSON.stringify(basicBody),
      signal: controller.signal,
    });
    const response = await handleChatRequest(
      abortRequest,
      hostedDeps({ runStore, streamChat }),
    );
    const textPromise = response.text();
    setTimeout(() => controller.abort(), 5);
    const events = parseSse(await textPromise);
    expect(events.find((e) => e.type === "error")).toMatchObject({
      code: "aborted",
    });
    expect(mocks.hostedRefundHold).toHaveBeenCalledWith({
      userId: HOSTED_USER,
      holdId: "hold-hosted-1",
    });
    expect(runStore.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: "run-4",
        userId: HOSTED_USER,
        status: "cancelled",
        credits: 0,
        errorCode: "aborted",
        rawOutput: null,
        rawKind: null,
      }),
    );
  });

  it("completes the run as failed when the provider errors", async () => {
    const runStore = makeRunStore();
    runStore.reserve.mockResolvedValue({
      state: "reserved",
      runId: "run-5",
      status: "pending",
    });
    const streamChat: ChatStreamFn = async function* () {
      throw new GatewayError("provider", "Safe error.", { retryable: true });
    };
    const response = await handleChatRequest(
      makeRequest(basicBody),
      hostedDeps({ runStore, streamChat }),
    );
    const events = parseSse(await response.text());
    expect(events.find((e) => e.type === "error")).toMatchObject({
      code: "provider",
    });
    expect(mocks.hostedRefundHold).toHaveBeenCalled();
    expect(runStore.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: "run-5",
        userId: HOSTED_USER,
        status: "failed",
        credits: 0,
        errorCode: "provider_error",
        rawOutput: null,
        rawKind: null,
      }),
    );
  });

  it("completes the run as failed on an insufficient-credit early return", async () => {
    const runStore = makeRunStore();
    runStore.reserve.mockResolvedValue({
      state: "reserved",
      runId: "run-6",
      status: "pending",
    });
    mocks.hostedGetBalance.mockResolvedValue(0);
    const response = await handleChatRequest(
      makeRequest(basicBody),
      hostedDeps({ runStore }),
    );
    expect(response.status).toBe(402);
    expect(mocks.hostedHoldCredits).not.toHaveBeenCalled();
    expect(runStore.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: "run-6",
        status: "failed",
        credits: 0,
        inputTokens: 0,
        outputTokens: 0,
        errorCode: "insufficient_credits",
      }),
    );
  });

  it("does not break the streamed response when run completion fails", async () => {
    const runStore = makeRunStore();
    runStore.reserve.mockResolvedValue({
      state: "reserved",
      runId: "run-7",
      status: "pending",
    });
    runStore.complete.mockRejectedValue(new Error("raw db detail"));
    const response = await handleChatRequest(
      makeRequest(basicBody),
      hostedDeps({ runStore }),
    );
    expect(response.status).toBe(200);
    const events = parseSse(await response.text());
    expect(events.find((e) => e.type === "done")).toMatchObject({
      status: "completed",
    });
    expect(events.find((e) => e.type === "error")).toBeUndefined();
  });
});
