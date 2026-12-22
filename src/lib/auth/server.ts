/**
 * Server-side auth helpers. Re-exports the cookie-bound Supabase client from
 * `lib/db/hosted/server` and adds auth-specific guards.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/database/hosted/server";

export { createSupabaseServerClient, createSupabaseServiceRoleClient };
export { isSupabaseConfigured } from "@/lib/auth/config";
export { getCurrentUser, getHostedUser, DEMO_USER } from "@/lib/auth/session";
export type { AuthUser } from "@/lib/auth/session";
export { jsonError } from "@/lib/auth/http";
export type { ApiErrorCode } from "@/lib/auth/http";

/** Alias used by auth routes. Returns `null` when Supabase is unconfigured. */
export async function createAuthServerClient(): Promise<SupabaseClient | null> {
  return createSupabaseServerClient();
}
