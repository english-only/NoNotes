/**
 * Active persistence backend resolution.
 *
 * Local/demo mode (no Supabase env) is the fast path: no hosted repository or
 * Supabase module is imported. Hosted mode dynamically imports the browser
 * Supabase client and hosted repositories only when configured, caches the
 * signed-in repository and invalidates the cache on auth state changes.
 *
 * A hosted deployment never silently falls back to local Dexie data. When
 * Supabase is configured but no browser user is signed in the caller receives
 * `{ kind: "unauthenticated" }` and the repository facade throws
 * `HostedAuthRequiredError`.
 */

import { isSupabaseConfigured } from "@/lib/auth/config";
import type {
  HostedRepositories,
  SupabaseLike,
} from "./hosted/repositories";

export { HostedAuthRequiredError } from "./errors";
export {
  MANAN_DATA_CHANGED_EVENT,
  notifyMananDataChanged,
} from "./events";

export type ActiveBackend =
  | { kind: "local" }
  | { kind: "hosted"; repository: HostedRepositories }
  | { kind: "unauthenticated" };

type AuthUserClient = {
  auth?: {
    getUser?: () => Promise<{
      data?: { user?: { id?: string } | null } | null;
      error?: unknown;
    }>;
    onAuthStateChange?: (
      callback: (...args: unknown[]) => void,
    ) =>
      | { data?: { subscription?: { unsubscribe?: () => void } } }
      | void;
  };
};

let testBackend: ActiveBackend | undefined;
let cachedRepository: HostedRepositories | null = null;
let inflight: Promise<ActiveBackend> | null = null;
let authListenerAttached = false;
let unsubscribeAuth: (() => void) | null = null;

function invalidateHostedCache(): void {
  cachedRepository = null;
  inflight = null;
}

function attachAuthListener(client: AuthUserClient): void {
  if (authListenerAttached) return;
  const auth = client.auth;
  if (!auth || typeof auth.onAuthStateChange !== "function") return;
  try {
    const result = auth.onAuthStateChange(() => {
      invalidateHostedCache();
    });
    const subscription =
      result && typeof result === "object"
        ? result.data?.subscription
        : undefined;
    if (subscription && typeof subscription.unsubscribe === "function") {
      unsubscribeAuth = () => {
        try {
          subscription.unsubscribe?.();
        } catch {
          // Unsubscribing a closed client is a no-op.
        }
      };
    }
    authListenerAttached = true;
  } catch {
    // A client without auth listeners still works; the cache simply lives
    // until the next explicit reset/reload.
  }
}

async function resolveHostedBackend(): Promise<ActiveBackend> {
  const [{ createSupabaseBrowserClient }, { createHostedRepositories }] =
    await Promise.all([
      import("./hosted/client"),
      import("./hosted/repositories"),
    ]);
  const client = createSupabaseBrowserClient();
  if (!client) return { kind: "unauthenticated" };

  const authClient = client as unknown as AuthUserClient;
  attachAuthListener(authClient);

  const auth = authClient.auth;
  if (!auth || typeof auth.getUser !== "function") {
    return { kind: "unauthenticated" };
  }
  try {
    const { data, error } = await auth.getUser();
    if (error) return { kind: "unauthenticated" };
    const userId = data?.user?.id;
    if (typeof userId !== "string" || !userId) {
      return { kind: "unauthenticated" };
    }
    const repository = createHostedRepositories(
      client as unknown as SupabaseLike,
      userId,
    );
    cachedRepository = repository;
    return { kind: "hosted", repository };
  } catch {
    return { kind: "unauthenticated" };
  }
}

/**
 * Synchronous fast path: local/demo or an already-resolved backend. Returns
 * null only when Supabase is configured and the signed-in user/repository has
 * not been resolved yet (the caller must await `resolveActiveBackend`).
 */
export function peekActiveBackend(): ActiveBackend | null {
  if (testBackend !== undefined) return testBackend;
  // Synchronous check before any dynamic import keeps local/demo mode light.
  if (!isSupabaseConfigured()) return { kind: "local" };
  if (cachedRepository) {
    return { kind: "hosted", repository: cachedRepository };
  }
  return null;
}

export async function resolveActiveBackend(): Promise<ActiveBackend> {
  const immediate = peekActiveBackend();
  if (immediate) return immediate;
  if (!inflight) {
    inflight = resolveHostedBackend().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

export async function getActiveHostedRepository(): Promise<HostedRepositories | null> {
  const active = await resolveActiveBackend();
  return active.kind === "hosted" ? active.repository : null;
}

function detachAuthListener(): void {
  if (unsubscribeAuth) {
    try {
      unsubscribeAuth();
    } catch {
      // Ignore a listener that was already torn down.
    }
    unsubscribeAuth = null;
  }
  authListenerAttached = false;
}

function resetBackendState(): void {
  testBackend = undefined;
  invalidateHostedCache();
  detachAuthListener();
}

/** Test helper: inject a hosted repository (or `null` to clear injection). */
export function setHostedRepositoryForTests(
  repository: HostedRepositories | null,
): void {
  if (repository) {
    testBackend = { kind: "hosted", repository };
  } else {
    resetBackendState();
  }
}

/** Test helper: force a backend state without touching env or the network. */
export function setActiveBackendForTests(backend: ActiveBackend | null): void {
  if (backend) {
    testBackend = backend;
  } else {
    resetBackendState();
  }
}

/** Test helper: restore module singletons and detach any auth listener. */
export function __resetActiveBackendForTests(): void {
  resetBackendState();
}
