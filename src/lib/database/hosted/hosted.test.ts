import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSupabaseBrowserClient, __resetBrowserClientForTests } from "./client";
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from "./server";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

const originalEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
  __resetBrowserClientForTests();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("hosted Supabase clients degrade gracefully without env", () => {
  it("returns null clients when Supabase is not configured", async () => {
    expect(createSupabaseBrowserClient()).toBeNull();
    await expect(createSupabaseServerClient()).resolves.toBeNull();
    expect(createSupabaseServiceRoleClient()).toBeNull();
  });

  it("does not create a browser client outside the browser even with env", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    expect(typeof window).toBe("undefined");
    expect(createSupabaseBrowserClient()).toBeNull();
  });

  it("builds a service-role client only when the service key is configured", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    expect(createSupabaseServiceRoleClient()).toBeNull();

    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-value";
    const client = createSupabaseServiceRoleClient();
    expect(client).not.toBeNull();
    expect(typeof client?.from).toBe("function");
  });
});
