import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSlidingWindowRateLimiter } from "@/lib/ai/gateway";
import {
  __resetAuditForTests,
  getDefaultAuditSink,
  hashArgs,
} from "@/features/agent/services/audit";
import { __resetConfirmationStoreForTests } from "@/features/agent/services/confirm";
import { __resetDemoStoreForTests, demoStore } from "@/features/agent/services/tools";
import { handleConfirmRequest } from "../confirm/route";
import {
  handleToolsRequest,
  __resetToolsRouteForTests,
  MAX_TOOLS_BODY_BYTES,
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
  return new Request("http://localhost/api/ai/tools", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function deps(overrides: Record<string, unknown> = {}) {
  return {
    resolveUser: async () => ({ id: "user-1" }),
    getBalance: async () => 1000,
    limiter: createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 100,
    }),
    ...overrides,
  };
}

beforeEach(() => {
  __resetToolsRouteForTests();
  __resetAuditForTests();
  __resetDemoStoreForTests();
  __resetConfirmationStoreForTests();
});

describe("POST /api/ai/tools", () => {
  it("rejects missing or invalid CSRF tokens", async () => {
    const missing = await handleToolsRequest(
      makeRequest({ tool: "get_user_profile", args: {} }, { csrf: false }),
      deps(),
    );
    expect(missing.status).toBe(403);
    expect(await missing.json()).toMatchObject({ code: "csrf_failed" });

    const wrong = await handleToolsRequest(
      makeRequest(
        { tool: "get_user_profile", args: {} },
        { csrf: false, headers: { Cookie: `manan-csrf=${CSRF}`, "x-manan-csrf": "wrong" } },
      ),
      deps(),
    );
    expect(wrong.status).toBe(403);
    expect(await wrong.json()).toMatchObject({ code: "csrf_failed" });
    expect(getDefaultAuditSink().records).toHaveLength(0);
  });

  it("enforces declared and actual body size caps", async () => {
    const declared = await handleToolsRequest(
      makeRequest(
        { tool: "get_user_profile", args: {} },
        { headers: { "Content-Length": String(MAX_TOOLS_BODY_BYTES + 1) } },
      ),
      deps(),
    );
    expect(declared.status).toBe(413);
    expect(await declared.json()).toMatchObject({ code: "payload_too_large" });

    const bigBody = JSON.stringify({
      tool: "create_note",
      args: {
        title: "big",
        blocks: [{ type: "paragraph", text: "x".repeat(MAX_TOOLS_BODY_BYTES + 100) }],
      },
    });
    const actual = await handleToolsRequest(
      new Request("http://localhost/api/ai/tools", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `manan-csrf=${CSRF}`,
          "x-manan-csrf": CSRF,
        },
        body: bigBody,
      }),
      deps(),
    );
    expect(actual.status).toBe(413);
    expect(await actual.json()).toMatchObject({ code: "payload_too_large" });
    expect(getDefaultAuditSink().records).toHaveLength(0);
  });

  it("rejects requests with zero available credits before executing the tool", async () => {
    const response = await handleToolsRequest(
      makeRequest({
        tool: "create_course",
        args: { code: "BIO12", title: "Biology" },
      }),
      deps({ getBalance: async () => 0 }),
    );
    expect(response.status).toBe(402);
    expect(await response.json()).toMatchObject({
      code: "insufficient_credits",
      error: "You need credits to use hosted agent actions.",
      balance: 0,
    });
    expect(demoStore.get("user-1").courses).toHaveLength(0);
    expect(getDefaultAuditSink().records).toHaveLength(0);
  });

  it("rejects unauthenticated requests", async () => {
    const response = await handleToolsRequest(
      makeRequest({ tool: "get_user_profile", args: {} }),
      deps({ resolveUser: async () => null }),
    );
    expect(response.status).toBe(401);
  });

  it("validates tool allowlist and zod args without executing", async () => {
    const unknown = await handleToolsRequest(
      makeRequest({ tool: "fetch_url", args: { url: "https://example.com" } }),
      deps(),
    );
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toMatchObject({ code: "unknown_tool" });

    const invalid = await handleToolsRequest(
      makeRequest({ tool: "create_note", args: { title: "x", blocks: [] } }),
      deps(),
    );
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ code: "invalid_args" });

    const records = getDefaultAuditSink().records;
    expect(records.map((r) => r.status)).toEqual(["denied", "invalid_args"]);
  });

  it("executes an allowed tool and returns its result", async () => {
    const response = await handleToolsRequest(
      makeRequest({
        tool: "create_course",
        args: { code: "BIO12", title: "Biology" },
      }),
      deps(),
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.ok).toBe(true);
    expect(data.tool).toBe("create_course");
    expect(data.result.course.code).toBe("BIO12");
    expect(demoStore.get("user-1").courses).toHaveLength(1);
    expect(getDefaultAuditSink().records[0]).toMatchObject({
      tool: "create_course",
      status: "executed",
      risk: "medium",
      argsHash: hashArgs({ code: "BIO12", title: "Biology" }),
    });
  });

  it("requires a one-time confirmation token for high-risk tools", async () => {
    const args = { courseId: "c1", durationMinutes: 45 };
    const withoutToken = await handleToolsRequest(
      makeRequest({ tool: "start_exam", args }),
      deps(),
    );
    expect(withoutToken.status).toBe(409);
    expect(await withoutToken.json()).toMatchObject({
      code: "confirmation_required",
      requiresConfirmation: true,
    });
    expect(demoStore.get("user-1").examAttempts).toHaveLength(0);

    const confirmResponse = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args }),
      deps(),
    );
    expect(confirmResponse.status).toBe(200);
    const { token } = (await confirmResponse.json()) as { token: string };

    const confirmed = await handleToolsRequest(
      makeRequest({ tool: "start_exam", args, confirmationToken: token }),
      deps(),
    );
    expect(confirmed.status).toBe(200);
    expect((await confirmed.json()).ok).toBe(true);
    expect(demoStore.get("user-1").examAttempts).toHaveLength(1);

    const replay = await handleToolsRequest(
      makeRequest({ tool: "start_exam", args, confirmationToken: token }),
      deps(),
    );
    expect(replay.status).toBe(403);
    expect(await replay.json()).toMatchObject({
      code: "invalid_confirmation",
      reason: "used",
    });
    expect(demoStore.get("user-1").examAttempts).toHaveLength(1);
  });

  it("rejects mismatched and expired confirmation tokens", async () => {
    const planArgs = { blockId: "b1", day: "2026-12-20" };
    const confirmResponse = await handleConfirmRequest(
      makeRequest({ tool: "update_plan_block", args: planArgs }),
      deps({ clock: () => 1000 }),
    );
    expect(confirmResponse.status).toBe(200);
    const { token } = (await confirmResponse.json()) as { token: string };

    const mismatch = await handleToolsRequest(
      makeRequest({
        tool: "update_plan_block",
        args: { blockId: "b2", day: "2026-12-20" },
        confirmationToken: token,
      }),
      deps({ clock: () => 2000 }),
    );
    expect(mismatch.status).toBe(403);
    expect(await mismatch.json()).toMatchObject({ reason: "mismatch" });

    const examArgs = { courseId: "c1", durationMinutes: 45 };
    const examConfirm = await handleConfirmRequest(
      makeRequest({ tool: "start_exam", args: examArgs }),
      deps({ clock: () => 1000 }),
    );
    expect(examConfirm.status).toBe(200);
    const examToken = ((await examConfirm.json()) as { token: string }).token;
    const expired = await handleToolsRequest(
      makeRequest({
        tool: "start_exam",
        args: examArgs,
        confirmationToken: examToken,
      }),
      deps({ clock: () => 1000 + 300_000 + 1 }),
    );
    expect(expired.status).toBe(403);
    expect(await expired.json()).toMatchObject({ reason: "expired" });
  });

  it("audits with args hashes and never stores raw args", async () => {
    const secret = "do-not-log-this-note-title";
    const response = await handleToolsRequest(
      makeRequest({
        tool: "create_note",
        args: {
          title: secret,
          blocks: [{ type: "paragraph", text: "private content" }],
        },
      }),
      deps(),
    );
    expect(response.status).toBe(200);
    const record = getDefaultAuditSink().records[0];
    expect(record.argsHash).toBe(
      hashArgs({
        title: secret,
        blocks: [{ type: "paragraph", text: "private content" }],
      }),
    );
    expect(JSON.stringify(record)).not.toContain(secret);
    expect(JSON.stringify(record)).not.toContain("private content");
  });

  it("maps async audit sink failures to 500 and blocks side effects before execution", async () => {
    const response = await handleToolsRequest(
      makeRequest({
        tool: "create_course",
        args: { code: "BIO12", title: "Biology" },
      }),
      deps({
        auditSink: {
          append: async () => {
            throw new Error("db unavailable: secret detail");
          },
        },
      }),
    );
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data).toMatchObject({ ok: false, code: "audit_failed" });
    expect(JSON.stringify(data)).not.toContain("secret detail");
    // The handler ran, but its audit failed; the response is an explicit failure.
    expect(demoStore.get("user-1").courses).toHaveLength(1);
  });

  it("rate-limits burst requests", async () => {
    const limiter = createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
    });
    const routeDeps = deps({ limiter });
    const first = await handleToolsRequest(
      makeRequest({ tool: "get_user_profile", args: {} }),
      routeDeps,
    );
    expect(first.status).toBe(200);
    const second = await handleToolsRequest(
      makeRequest({ tool: "get_user_profile", args: {} }),
      routeDeps,
    );
    expect(second.status).toBe(429);
    expect(second.headers.get("retry-after")).toBe("60");
  });

  it("maps handler failures to safe errors", async () => {
    const response = await handleToolsRequest(
      makeRequest({
        tool: "extract_url",
        args: { url: "file:///etc/passwd" },
      }),
      deps(),
    );
    expect(response.status).toBe(422);
    const data = await response.json();
    expect(data).toMatchObject({ ok: false, code: "handler_error" });
    expect(JSON.stringify(data)).not.toContain("file:///etc/passwd");
  });

  it("uses an injected hosted rate limiter when no legacy limiter is supplied", async () => {
    const rateLimit = vi.fn().mockResolvedValue({
      allowed: true,
      remaining: 59,
    });
    const allowed = await handleToolsRequest(
      makeRequest({ tool: "get_user_profile", args: {} }),
      deps({ limiter: undefined, rateLimit }),
    );
    expect(allowed.status).toBe(200);
    expect(rateLimit).toHaveBeenCalledWith({
      userId: "user-1",
      bucket: "tools",
      windowMs: 60_000,
      max: 60,
    });

    const recordsBeforeDenied = getDefaultAuditSink().records.length;
    const deniedRateLimit = vi.fn().mockResolvedValue({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 12,
    });
    const denied = await handleToolsRequest(
      makeRequest({ tool: "get_user_profile", args: {} }),
      deps({ limiter: undefined, rateLimit: deniedRateLimit }),
    );
    expect(denied.status).toBe(429);
    expect(denied.headers.get("retry-after")).toBe("12");
    expect(await denied.json()).toMatchObject({ code: "rate_limit" });
    expect(getDefaultAuditSink().records.length).toBe(recordsBeforeDenied);
  });

  it("maps hosted rate limiter failures to a safe 503", async () => {
    const response = await handleToolsRequest(
      makeRequest({ tool: "get_user_profile", args: {} }),
      deps({
        limiter: undefined,
        rateLimit: vi.fn().mockRejectedValue(new Error("secret backend detail")),
      }),
    );
    expect(response.status).toBe(503);
    const data = await response.json();
    expect(data).toMatchObject({ code: "rate_limit_unavailable" });
    expect(JSON.stringify(data)).not.toContain("secret backend detail");
  });
});
