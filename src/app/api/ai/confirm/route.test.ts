import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSlidingWindowRateLimiter } from "@/lib/ai/gateway";
import { hashArgs } from "@/features/agent/services/audit";
import { CONFIRMATION_TOKEN_TTL_MS } from "@/features/agent/services/confirm";
import {
  handleConfirmRequest,
  __resetConfirmRouteForTests,
  MAX_CONFIRM_BODY_BYTES,
} from "./route";

const CSRF = "test-csrf-token";

function makeRequest(
  body: unknown,
  options: { csrf?: boolean; headers?: Record<string, string> } = {},
): Request {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...options.headers,
  };
  if (options.csrf !== false) {
    headers.Cookie = `manan-csrf=${CSRF}`;
    headers["x-manan-csrf"] = CSRF;
  }
  return new Request("http://localhost/api/ai/confirm", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function baseDeps(overrides: Record<string, unknown> = {}) {
  return {
    resolveUser: async () => ({ id: "user-1" }),
    getBalance: async () => 1000,
    limiter: createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 10,
    }),
    ...overrides,
  };
}

beforeEach(() => {
  __resetConfirmRouteForTests();
});

describe("POST /api/ai/confirm", () => {
  it("rejects missing or invalid CSRF tokens", async () => {
    const response = await handleConfirmRequest(
      makeRequest(
        { tool: "start_exam", args: { courseId: "c1", durationMinutes: 45 } },
        { csrf: false },
      ),
      baseDeps(),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "csrf_failed" });
  });

  it("enforces declared and actual body size caps", async () => {
    const declared = await handleConfirmRequest(
      makeRequest(
        { tool: "start_exam", args: { durationMinutes: 45 } },
        { headers: { "Content-Length": String(MAX_CONFIRM_BODY_BYTES + 1) } },
      ),
      baseDeps(),
    );
    expect(declared.status).toBe(413);
    expect(await declared.json()).toMatchObject({ code: "payload_too_large" });

    const bigBody = JSON.stringify({
      tool: "start_exam",
      args: {
        courseId: "c1",
        durationMinutes: 45,
        title: "x".repeat(MAX_CONFIRM_BODY_BYTES + 100),
      },
    });
    const actual = await handleConfirmRequest(
      new Request("http://localhost/api/ai/confirm", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `manan-csrf=${CSRF}`,
          "x-manan-csrf": CSRF,
        },
        body: bigBody,
      }),
      baseDeps(),
    );
    expect(actual.status).toBe(413);
    expect(await actual.json()).toMatchObject({ code: "payload_too_large" });
  });

  it("requires available credits before issuing a confirmation token", async () => {
    const issue = vi.fn();
    const response = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: { durationMinutes: 45 } }),
      baseDeps({
        getBalance: async () => 0,
        confirmationStore: { issue, consume: vi.fn() },
      }),
    );
    expect(response.status).toBe(402);
    expect(await response.json()).toMatchObject({
      code: "insufficient_credits",
      error: "You need credits to use hosted agent actions.",
      balance: 0,
    });
    expect(issue).not.toHaveBeenCalled();
  });

  it("issues a one-time token bound to the user, tool and args hash", async () => {
    const response = await handleConfirmRequest(
      makeRequest({
        tool: "start_exam",
        args: { courseId: "c1", durationMinutes: 45 },
      }),
      {
        resolveUser: async () => ({ id: "user-1" }),
        getBalance: async () => 1000,
        clock: () => 1000,
        limiter: createSlidingWindowRateLimiter({
          windowMs: 60_000,
          maxRequests: 10,
        }),
      },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.token).toEqual(expect.any(String));
    expect(data.token.length).toBeGreaterThan(20);
    expect(data.expiresAt).toBe(1000 + CONFIRMATION_TOKEN_TTL_MS);
    expect(data.tool).toBe("start_exam");
    expect(data.argsHash).toBe(
      hashArgs({ courseId: "c1", durationMinutes: 45 }),
    );
  });

  it("refuses tools that do not require confirmation or are unknown/invalid", async () => {
    const deps = baseDeps();
    const lowRisk = await handleConfirmRequest(
      makeRequest({ tool: "create_note", args: { title: "x", blocks: [{ type: "paragraph", text: "y" }] } }),
      deps,
    );
    expect(lowRisk.status).toBe(400);
    expect(await lowRisk.json()).toMatchObject({
      code: "confirmation_not_required",
    });

    const unknown = await handleConfirmRequest(
      makeRequest({ tool: "fetch_url", args: {} }),
      deps,
    );
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toMatchObject({ code: "unknown_tool" });

    const invalidArgs = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: { durationMinutes: 1 } }),
      deps,
    );
    expect(invalidArgs.status).toBe(400);
    expect(await invalidArgs.json()).toMatchObject({ code: "invalid_args" });
  });

  it("rejects unauthenticated requests and rates limits", async () => {
    const unauth = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: {} }),
      { resolveUser: async () => null },
    );
    expect(unauth.status).toBe(401);

    const limiter = createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
    });
    const deps = baseDeps({ limiter });
    const first = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: { durationMinutes: 45 } }),
      deps,
    );
    expect(first.status).toBe(200);
    const second = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: { durationMinutes: 45 } }),
      deps,
    );
    expect(second.status).toBe(429);
    expect(second.headers.get("retry-after")).toBe("60");
  });

  it("uses an injected hosted rate limiter when no legacy limiter is supplied", async () => {
    const rateLimit = vi.fn().mockResolvedValue({
      allowed: true,
      remaining: 29,
    });
    const allowed = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: { durationMinutes: 45 } }),
      baseDeps({ limiter: undefined, rateLimit }),
    );
    expect(allowed.status).toBe(200);
    expect(rateLimit).toHaveBeenCalledWith({
      userId: "user-1",
      bucket: "confirm",
      windowMs: 60_000,
      max: 30,
    });

    const deniedRateLimit = vi.fn().mockResolvedValue({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 0,
    });
    const denied = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: { durationMinutes: 45 } }),
      baseDeps({ limiter: undefined, rateLimit: deniedRateLimit }),
    );
    expect(denied.status).toBe(429);
    expect(denied.headers.get("retry-after")).toBe("1");
    expect(await denied.json()).toMatchObject({ code: "rate_limit" });
  });
});
