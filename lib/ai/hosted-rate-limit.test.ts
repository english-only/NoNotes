import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  consumeHostedRateLimit,
  HostedRateLimitError,
  isHostedRateLimitConfigured,
  type HostedRateLimitClient,
} from "./hosted-rate-limit";

type FakeResult = {
  data: unknown;
  error: { message?: string } | string | null | undefined;
};

function fakeClient(result: FakeResult) {
  const rpc = vi.fn(async () => result);
  const client: HostedRateLimitClient = { rpc };
  return { client, rpc };
}

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;
const originalEnv: Record<string, string | undefined> = {};
let envSaved = false;

beforeEach(() => {
  if (!envSaved) {
    for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
    envSaved = true;
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("isHostedRateLimitConfigured", () => {
  it("is true only when service-role credentials are present", () => {
    for (const key of ENV_KEYS) delete process.env[key];
    expect(isHostedRateLimitConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    expect(isHostedRateLimitConfigured()).toBe(false);

    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-value";
    expect(isHostedRateLimitConfigured()).toBe(true);
  });
});

describe("consumeHostedRateLimit", () => {
  it("calls consume_rate_limit with validated args and returns allow decision", async () => {
    const { client, rpc } = fakeClient({
      data: { allowed: true, remaining: 29 },
      error: null,
    });

    const result = await consumeHostedRateLimit(
      { userId: " user-1 ", bucket: "chat", windowMs: 60_000, max: 30 },
      { client, clock: () => 1234 },
    );

    expect(result).toEqual({ allowed: true, remaining: 29 });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("consume_rate_limit", {
      p_user_id: "user-1",
      p_bucket: "chat",
      p_window_ms: 60_000,
      p_max: 30,
    });
  });

  it("returns deny decisions including retryAfterSeconds", async () => {
    const { client } = fakeClient({
      data: { allowed: false, remaining: 0, retryAfterSeconds: 42 },
      error: null,
    });

    await expect(
      consumeHostedRateLimit(
        { userId: "user-1", bucket: "tools", windowMs: 60_000, max: 60 },
        { client },
      ),
    ).resolves.toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 42,
    });
  });

  it("maps malformed responses to a safe typed error", async () => {
    const { client } = fakeClient({
      data: { allowed: "yes", remaining: "lots" },
      error: null,
    });

    await expect(
      consumeHostedRateLimit(
        { userId: "user-1", bucket: "chat", windowMs: 60_000, max: 30 },
        { client },
      ),
    ).rejects.toMatchObject({
      name: "HostedRateLimitError",
      code: "invalid_response",
    });
  });

  it("maps RPC errors to a typed error without leaking raw details", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "permission denied for secret_internal_table" },
    });

    let caught: unknown;
    try {
      await consumeHostedRateLimit(
        { userId: "user-1", bucket: "chat", windowMs: 60_000, max: 30 },
        { client },
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HostedRateLimitError);
    expect(caught).toMatchObject({ code: "rpc_error" });
    expect((caught as Error).message).not.toContain("secret_internal_table");
  });

  it("maps thrown RPC failures to a typed error", async () => {
    const client: HostedRateLimitClient = {
      rpc: vi.fn(async () => {
        throw new Error("raw network detail with token");
      }),
    };
    await expect(
      consumeHostedRateLimit(
        { userId: "user-1", bucket: "chat", windowMs: 60_000, max: 30 },
        { client },
      ),
    ).rejects.toMatchObject({ code: "rpc_error" });
  });

  it("validates arguments locally before calling the RPC", async () => {
    const { client, rpc } = fakeClient({
      data: { allowed: true, remaining: 1 },
      error: null,
    });

    await expect(
      consumeHostedRateLimit(
        { userId: "  ", bucket: "chat", windowMs: 60_000, max: 30 },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_args" });
    await expect(
      consumeHostedRateLimit(
        { userId: "user-1", bucket: "", windowMs: 60_000, max: 30 },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_args" });
    await expect(
      consumeHostedRateLimit(
        { userId: "user-1", bucket: "chat", windowMs: 0, max: 30 },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_args" });
    await expect(
      consumeHostedRateLimit(
        { userId: "user-1", bucket: "chat", windowMs: 60_000, max: 1.5 },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_args" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("throws a config error when the service role client is unavailable", async () => {
    for (const key of ENV_KEYS) delete process.env[key];
    await expect(
      consumeHostedRateLimit({
        userId: "user-1",
        bucket: "chat",
        windowMs: 60_000,
        max: 30,
      }),
    ).rejects.toMatchObject({ code: "config" });
  });
});
