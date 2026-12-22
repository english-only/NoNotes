import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));

import { DEMO_USER_ID } from "@/lib/billing/ledger";

import { isSupabaseConfigured } from "./config";
import { DEMO_USER, getCurrentUser, getHostedUser } from "./session";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
] as const;

const originalEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
  for (const key of ENV_KEYS) delete process.env[key];
  mocks.createSupabaseServerClient.mockReset();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("Supabase configuration detection", () => {
  it("is unconfigured with no env vars", () => {
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("is configured with URL + anon key (and publishable key)", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    expect(isSupabaseConfigured()).toBe(true);

    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    expect(isSupabaseConfigured()).toBe(true);
  });

  it("rejects malformed URLs and partial configuration", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-url";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "key";
    expect(isSupabaseConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "ftp://project.supabase.co";
    expect(isSupabaseConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(isSupabaseConfigured()).toBe(false);
  });
});

describe("getCurrentUser", () => {
  it("returns DEMO_USER when Supabase is unconfigured", async () => {
    const user = await getCurrentUser();
    expect(user).toEqual(DEMO_USER);
    expect(user?.isDemo).toBe(true);
    expect(DEMO_USER.id).toBe(DEMO_USER_ID);
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("verifies claims via getClaims when configured", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    const getClaims = vi.fn().mockResolvedValue({
      data: {
        claims: {
          sub: "user-123",
          email: "student@example.com",
          user_metadata: { name: "Sam Student" },
        },
      },
      error: null,
    });
    mocks.createSupabaseServerClient.mockResolvedValue({ auth: { getClaims } });

    const user = await getCurrentUser();
    expect(getClaims).toHaveBeenCalledTimes(1);
    expect(user).toEqual({
      id: "user-123",
      email: "student@example.com",
      name: "Sam Student",
      isDemo: false,
    });
    expect(await getHostedUser()).toEqual(user);
  });

  it("returns null when configured and there is no valid session", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    mocks.createSupabaseServerClient.mockResolvedValue({
      auth: {
        getClaims: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      },
    });
    expect(await getCurrentUser()).toBeNull();

    mocks.createSupabaseServerClient.mockResolvedValue({
      auth: {
        getClaims: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "invalid JWT" },
        }),
      },
    });
    expect(await getCurrentUser()).toBeNull();

    mocks.createSupabaseServerClient.mockResolvedValue({
      auth: {
        getClaims: vi.fn().mockRejectedValue(new Error("network")),
      },
    });
    expect(await getCurrentUser()).toBeNull();
  });
});
