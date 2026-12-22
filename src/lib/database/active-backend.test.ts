import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import {
  HostedAuthRequiredError,
  MANAN_DATA_CHANGED_EVENT,
  __resetActiveBackendForTests,
  getActiveHostedRepository,
  notifyMananDataChanged,
  peekActiveBackend,
  resolveActiveBackend,
  setActiveBackendForTests,
  setHostedRepositoryForTests,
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

function clearEnv() {
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
}

function restoreEnv() {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
}

beforeEach(() => {
  __resetActiveBackendForTests();
  clearEnv();
});

afterEach(() => {
  __resetActiveBackendForTests();
  restoreEnv();
});

describe("active backend resolution", () => {
  it("short-circuits to local when Supabase is not configured", async () => {
    expect(peekActiveBackend()).toEqual({ kind: "local" });
    expect(await resolveActiveBackend()).toEqual({ kind: "local" });
    expect(await getActiveHostedRepository()).toBeNull();
  });

  it("returns an injected hosted repository consistently", async () => {
    const repository = { listCourses: async () => [] } as unknown as HostedRepositories;
    setHostedRepositoryForTests(repository);

    expect(peekActiveBackend()).toEqual({ kind: "hosted", repository });
    expect(await getActiveHostedRepository()).toBe(repository);
    expect(await getActiveHostedRepository()).toBe(repository);
    expect(await resolveActiveBackend()).toEqual({ kind: "hosted", repository });
  });

  it("exposes an injected unauthenticated backend without touching env", async () => {
    setActiveBackendForTests({ kind: "unauthenticated" });
    expect(peekActiveBackend()).toEqual({ kind: "unauthenticated" });
    expect(await resolveActiveBackend()).toEqual({ kind: "unauthenticated" });
    expect(await getActiveHostedRepository()).toBeNull();
  });

  it("returns unauthenticated when configured but no browser client/user exists", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    // Node has no window: the browser client factory returns null without a
    // network request, so configured mode resolves as signed out.
    expect(peekActiveBackend()).toBeNull();
    expect(await resolveActiveBackend()).toEqual({ kind: "unauthenticated" });
    expect(await getActiveHostedRepository()).toBeNull();
  });

  it("clears injected state on reset and exposes a typed auth error", () => {
    const repository = { listCourses: async () => [] } as unknown as HostedRepositories;
    setHostedRepositoryForTests(repository);
    setHostedRepositoryForTests(null);
    expect(peekActiveBackend()).toEqual({ kind: "local" });

    const error = new HostedAuthRequiredError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("HostedAuthRequiredError");
    expect(error.code).toBe("auth_required");
  });

  it("notifies data changes only when a window exists", () => {
    const dispatched: string[] = [];
    const originalWindow = (globalThis as { window?: unknown }).window;
    try {
      (globalThis as { window?: unknown }).window = {
        dispatchEvent: (event: Event) => {
          dispatched.push(event.type);
          return true;
        },
      };
      notifyMananDataChanged();
      expect(dispatched).toEqual([MANAN_DATA_CHANGED_EVENT]);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });
});
