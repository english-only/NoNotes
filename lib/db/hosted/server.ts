import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import {
  getSupabaseEnv,
  getSupabaseServiceRoleConfig,
  isSupabaseConfigured,
} from "@/lib/auth/config";

export { isSupabaseConfigured };

/**
 * Cookie-bound Supabase client for Server Components, Route Handlers and
 * Server Actions. Created per request — never share across requests.
 * Returns `null` when Supabase env vars are absent (demo mode).
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const env = getSupabaseEnv();
  if (!env) return null;

  const cookieStore = await cookies();

  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll().map(({ name, value }) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot mutate cookies. When called from a page,
          // the middleware/proxy refreshes the session; Route Handlers and
          // Server Actions can write cookies and will not throw.
        }
      },
    },
  });
}

/**
 * Service-role client (server-only). Required for account deletion and webhook
 * persistence. Returns `null` when `SUPABASE_SERVICE_ROLE_KEY` is absent so
 * callers can degrade with a clear 503 instead of failing open.
 * Never import this module from a Client Component.
 */
export function createSupabaseServiceRoleClient(): SupabaseClient | null {
  const config = getSupabaseServiceRoleConfig();
  if (!config) return null;
  return createClient(config.url, config.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
