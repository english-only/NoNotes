/**
 * Hosted "delete all study data" helper (server-only).
 *
 * Clears the signed-in user's study content, settings and private media while
 * leaving the auth user, profile identity and financial/audit tables intact.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { UPLOAD_BUCKET } from "@/lib/storage/uploads";

/** Child-before-parent order. Profiles, billing and audit tables are kept. */
export const ACCOUNT_DELETE_CONTENT_TABLES = [
  "plan_blocks",
  "tutor_messages",
  "tutor_threads",
  "study_sessions",
  "review_logs",
  "cards",
  "exam_dates",
  "exam_attempts",
  "practice_sessions",
  "error_overrides",
  "answers",
  "questions",
  "papers",
  "chunks",
  "sources",
  "note_revisions",
  "notes",
  "media_assets",
  "progress",
  "user_course_context",
  "user_settings",
] as const;

export type AccountDeleteContentTable =
  (typeof ACCOUNT_DELETE_CONTENT_TABLES)[number];

const STORAGE_BUCKET = UPLOAD_BUCKET;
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

/** List every stored object under `{userId}/` in the private media bucket. */
export async function listUserStoragePaths(
  admin: SupabaseClient,
  userId: string,
): Promise<string[]> {
  if (!userId) throw new Error("A user id is required.");
  const paths: string[] = [];
  await listStoragePaths(admin, userId, 0, paths);
  return paths;
}

/** Remove every stored object under `{userId}/`; returns the count removed. */
export async function removeUserStorageObjects(
  admin: SupabaseClient,
  userId: string,
): Promise<number> {
  const paths = await listUserStoragePaths(admin, userId);
  if (paths.length === 0) return 0;
  const { error } = await admin.storage.from(STORAGE_BUCKET).remove(paths);
  if (error) {
    throw new Error("Could not delete account media.");
  }
  return paths.length;
}

/**
 * Delete all study content rows and media objects for one user. Keeps the
 * auth user, `profiles`, `subscriptions`, `purchases`, `credit_ledger`,
 * `audit_log` and analytics rows untouched.
 */
export async function deleteHostedUserData(
  admin: SupabaseClient,
  userId: string,
): Promise<{
  counts: Record<string, number>;
  storageObjectsRemoved: number;
}> {
  if (!userId) throw new Error("A user id is required.");

  // Remove private objects first so a storage outage aborts before any row is
  // destroyed.
  const storageObjectsRemoved = await removeUserStorageObjects(admin, userId);

  const counts: Record<string, number> = {};
  for (const table of ACCOUNT_DELETE_CONTENT_TABLES) {
    const keyColumn = table === "user_settings" ? "user_id" : "id";
    const { data, error } = await admin
      .from(table)
      .delete()
      .eq("user_id", userId)
      .select(keyColumn);
    if (error) {
      throw new Error(`Could not delete ${table} rows.`);
    }
    counts[table] = Array.isArray(data) ? data.length : 0;
  }
  return { counts, storageObjectsRemoved };
}
