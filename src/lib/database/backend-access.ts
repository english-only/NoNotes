/**
 * Resolve whether a domain store should use the hosted repository or the
 * local Dexie implementation.
 *
 * Uses `getActiveHostedRepository()` so tests can inject a fake repository.
 * A configured-but-signed-out hosted deployment throws
 * `HostedAuthRequiredError` instead of silently touching Dexie.
 */

import { isSupabaseConfigured } from "@/lib/auth/config";
import * as activeBackend from "@/lib/database/active-backend";
import { HostedAuthRequiredError } from "@/lib/database/errors";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";

export type RepositoryAccess =
  | { kind: "local" }
  | { kind: "hosted"; repository: HostedRepositories };

export async function resolveRepositoryAccess(): Promise<RepositoryAccess> {
  const repository = await activeBackend.getActiveHostedRepository();
  if (repository) return { kind: "hosted", repository };

  // `getActiveHostedRepository` returns null for both local mode and a hosted
  // signed-out state. Distinguish them using the synchronous test/env state.
  const peek =
    "peekActiveBackend" in activeBackend
      ? activeBackend.peekActiveBackend()
      : null;
  if (isSupabaseConfigured() || peek?.kind === "unauthenticated") {
    throw new HostedAuthRequiredError();
  }
  return { kind: "local" };
}
