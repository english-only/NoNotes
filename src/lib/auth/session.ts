import { createSupabaseServerClient } from "@/lib/database/hosted/server";
import { DEMO_USER_ID } from "@/lib/billing/ledger";

import { isSupabaseConfigured } from "./config";

export { isSupabaseConfigured };

export type AuthUser = {
  id: string;
  email: string | null;
  name: string | null;
  isDemo: boolean;
};

/** Local/demo identity used while Supabase is not configured. */
export const DEMO_USER: AuthUser = Object.freeze({
  id: DEMO_USER_ID,
  email: "demo@manan.local",
  name: "Demo learner",
  isDemo: true,
});

function metadataName(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const record = metadata as Record<string, unknown>;
  for (const key of ["name", "full_name", "display_name"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/**
 * Resolve the current user from the request.
 *
 * - Unconfigured/demo deployment: returns `DEMO_USER` so the workspace runs.
 * - Configured deployment: verifies the Supabase JWT with `getClaims()` (never
 *   trusts `getSession()` server-side) and returns `null` when signed out or
 *   when verification fails.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  if (!isSupabaseConfigured()) {
    return DEMO_USER;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return DEMO_USER;

  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data) return null;

    const claims = data.claims as Record<string, unknown> | undefined;
    const sub = typeof claims?.sub === "string" ? claims.sub : null;
    if (!sub) return null;

    const email = typeof claims?.email === "string" ? claims.email : null;
    const name = metadataName(claims?.user_metadata);

    return { id: sub, email, name, isDemo: false };
  } catch {
    return null;
  }
}

/** Server-side guard: returns the authenticated (non-demo) hosted user. */
export async function getHostedUser(): Promise<AuthUser | null> {
  const user = await getCurrentUser();
  if (!user || user.isDemo) return null;
  return user;
}
