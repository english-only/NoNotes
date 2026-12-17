import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/auth/config";

let browserClient: SupabaseClient | null = null;

export { isSupabaseConfigured };

/**
 * Browser Supabase client. Returns `null` when Supabase env vars are absent or
 * when called outside the browser, so the app can fall back to demo mode
 * without throwing.
 */
export function createSupabaseBrowserClient(): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env || typeof window === "undefined") return null;
  if (!browserClient) {
    browserClient = createBrowserClient(env.url, env.key);
  }
  return browserClient;
}

/** Test helper: drop the memoised browser client. */
export function __resetBrowserClientForTests(): void {
  browserClient = null;
}
