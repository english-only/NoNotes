import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  let authListener: ((...args: unknown[]) => void) | null = null;
  const unsubscribe = vi.fn();
  const getUser = vi.fn(async () => ({
    data: { user: { id: "user-1" } },
    error: null,
  }));
  const onAuthStateChange = vi.fn((callback: (...args: unknown[]) => void) => {
    authListener = callback;
    return { data: { subscription: { unsubscribe } } };
  });
  const client = {
    auth: { getUser, onAuthStateChange },
    from: vi.fn(),
    rpc: vi.fn(),
  };
  const createHostedRepositories = vi.fn(
    (_client: unknown, userId: string) => ({ __userId: userId }) as never,
  );
  return {
    client,
    createHostedRepositories,
    getUser,
    onAuthStateChange,
    unsubscribe,
    emitAuthChange: (event = "SIGNED_OUT") => authListener?.(event, null),
  };
});

vi.mock("@/lib/database/hosted/client", () => ({
  createSupabaseBrowserClient: () => mocks.client,
}));
vi.mock("@/lib/database/hosted/repositories", () => ({
  createHostedRepositories: mocks.createHostedRepositories,
}));

import {
  __resetActiveBackendForTests,
  getActiveHostedRepository,
  resolveActiveBackend,
} from "./active-backend";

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
  __resetActiveBackendForTests();
  mocks.createHostedRepositories.mockClear();
  mocks.getUser.mockClear();
  mocks.onAuthStateChange.mockClear();
  mocks.unsubscribe.mockClear();
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
});

afterEach(() => {
  __resetActiveBackendForTests();
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("active backend cache", () => {
  it("caches the signed-in repository and invalidates on auth state change", async () => {
    const first = await resolveActiveBackend();
    expect(first.kind).toBe("hosted");
    if (first.kind !== "hosted") throw new Error("expected hosted");
    expect(first.repository).toMatchObject({ __userId: "user-1" });
    expect(mocks.getUser).toHaveBeenCalledTimes(1);
    expect(mocks.createHostedRepositories).toHaveBeenCalledTimes(1);
    expect(mocks.onAuthStateChange).toHaveBeenCalledTimes(1);

    expect(await getActiveHostedRepository()).toBe(first.repository);
    expect(mocks.getUser).toHaveBeenCalledTimes(1);
    expect(mocks.createHostedRepositories).toHaveBeenCalledTimes(1);

    mocks.emitAuthChange("SIGNED_OUT");
    const second = await resolveActiveBackend();
    expect(second.kind).toBe("hosted");
    if (second.kind !== "hosted") throw new Error("expected hosted");
    expect(second.repository).not.toBe(first.repository);
    expect(mocks.getUser).toHaveBeenCalledTimes(2);
    expect(mocks.createHostedRepositories).toHaveBeenCalledTimes(2);
    // The auth subscription is installed once and is torn down on reset.
    expect(mocks.onAuthStateChange).toHaveBeenCalledTimes(1);
    expect(mocks.unsubscribe).not.toHaveBeenCalled();
    __resetActiveBackendForTests();
    expect(mocks.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
