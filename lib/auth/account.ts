import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/lib/db/hosted/types";

/** User-scoped tables exported for a data portability request. */
export const ACCOUNT_EXPORT_TABLES = [
  "profiles",
  "user_settings",
  "user_course_context",
  "progress",
  "notes",
  "note_revisions",
  "media_assets",
  "sources",
  "chunks",
  "papers",
  "questions",
  "answers",
  "error_overrides",
  "practice_sessions",
  "exam_attempts",
  "exam_dates",
  "cards",
  "review_logs",
  "study_sessions",
  "tutor_threads",
  "tutor_messages",
  "plan_blocks",
  "ai_runs",
  "ai_tool_calls",
  "ai_raw_responses",
  "credit_ledger",
  "subscriptions",
  "purchases",
  "subscriptions_events",
  "audit_log",
  "analytics_events",
] as const;

export type AccountExportPayload = {
  format: "manan-export/v2";
  exportedAt: string;
  user: { id: string; email: string | null; name: string | null };
  data: Record<string, Json[]>;
};

/**
 * Read all user-scoped rows through the authenticated (RLS-enforced) client.
 * Fails loudly if any table query errors so an export is never silently partial.
 */
export async function exportAccountData(
  supabase: SupabaseClient,
  user: { id: string; email: string | null; name: string | null },
): Promise<AccountExportPayload> {
  const data: Record<string, Json[]> = {};
  for (const table of ACCOUNT_EXPORT_TABLES) {
    const { data: rows, error } = await supabase
      .from(table)
      .select("*")
      .eq("user_id", user.id);
    if (error) {
      throw new Error(`Account export failed while reading ${table}.`);
    }
    data[table] = (rows ?? []) as Json[];
  }
  return {
    format: "manan-export/v2",
    exportedAt: new Date().toISOString(),
    user,
    data,
  };
}

const STORAGE_BUCKET = "user-media";
const MAX_STORAGE_DEPTH = 4;

async function listStoragePaths(
  admin: SupabaseClient,
  prefix: string,
  depth: number,
  out: string[],
): Promise<void> {
  if (depth > MAX_STORAGE_DEPTH) return;
  const { data, error } = await admin.storage.from(STORAGE_BUCKET).list(prefix, {
    limit: 1000,
  });
  if (error) {
    throw new Error("Could not list account media for deletion.");
  }
  for (const item of data ?? []) {
    const path = `${prefix}/${item.name}`;
    if (item.id) {
      out.push(path);
    } else {
      await listStoragePaths(admin, path, depth + 1, out);
    }
  }
}

/**
 * Delete every object under `{user_id}/` in the private media bucket, then
 * delete the auth user (which cascades all user-scoped rows via FK).
 * Requires the service-role client; never call with a user-scoped client.
 */
export async function deleteHostedAccount(
  admin: SupabaseClient,
  userId: string,
): Promise<void> {
  if (!userId) throw new Error("A user id is required.");

  const paths: string[] = [];
  await listStoragePaths(admin, userId, 0, paths);
  if (paths.length > 0) {
    const { error } = await admin.storage.from(STORAGE_BUCKET).remove(paths);
    if (error) {
      throw new Error("Could not delete account media.");
    }
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    throw new Error("Could not delete the account.");
  }
}
