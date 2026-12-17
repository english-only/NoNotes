/**
 * Supabase configuration resolution (client- and server-safe).
 *
 * The URL and anon/publishable key are public by design (they ship in the
 * browser bundle). This module never reads, logs or returns a service-role
 * key. `isSupabaseConfigured()` is the single switch between the hosted
 * Supabase mode and the local/demo fallback described in the build contract.
 */

export type SupabaseEnv = {
  url: string;
  key: string;
};

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Read the public Supabase URL + anon/publishable key.
 * Direct `process.env.NEXT_PUBLIC_*` property access is intentional so Next can
 * inline these public values into the browser bundle.
 */
export function getSupabaseEnv(): SupabaseEnv | null {
  const url =
    clean(process.env.NEXT_PUBLIC_SUPABASE_URL) ?? clean(process.env.SUPABASE_URL);
  const key =
    clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ??
    clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ??
    clean(process.env.SUPABASE_ANON_KEY) ??
    clean(process.env.SUPABASE_PUBLISHABLE_KEY);

  if (!url || !key) return null;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
  } catch {
    return null;
  }

  return { url, key };
}

/** True when hosted Supabase auth is configured. Never prints env values. */
export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

/**
 * Server-only service-role configuration. Callers must never send this key to
 * a client, log it, or return it from a route.
 */
export function getSupabaseServiceRoleConfig(): { url: string; key: string } | null {
  const publicEnv = getSupabaseEnv();
  const url =
    publicEnv?.url ??
    clean(process.env.NEXT_PUBLIC_SUPABASE_URL) ??
    clean(process.env.SUPABASE_URL);
  const key = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !key) return null;
  return { url, key };
}
