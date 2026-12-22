import { createHash } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/lib/database/hosted/types";
import {
  PAID_MAX_UPLOAD_BYTES,
  UPLOAD_BUCKET,
  verifyUploadPathOwnership,
} from "@/lib/storage/uploads";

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

export type AccountExportMedia = {
  assetId: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sha256: string;
  base64: string;
};

export type AccountExportPayload = {
  format: "manan-export/v2";
  exportedAt: string;
  user: { id: string; email: string | null; name: string | null };
  data: Record<string, Json[]>;
  media: AccountExportMedia[];
};

export type ExportAccountOptions = {
  /**
   * Service-role client used to read private `user-media` bytes. Required
   * whenever the account has media rows; an export is never silently partial.
   */
  admin?: SupabaseClient | null;
  now?: () => Date;
};

async function readDownloadedBytes(data: unknown): Promise<Uint8Array | null> {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  const blobLike = data as { arrayBuffer?: () => Promise<ArrayBuffer> } | null;
  if (blobLike && typeof blobLike.arrayBuffer === "function") {
    return new Uint8Array(await blobLike.arrayBuffer());
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function numericOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Read all user-scoped rows through the authenticated (RLS-enforced) client.
 * Fails loudly if any table query errors so an export is never silently partial.
 * Media bytes are downloaded through the service-role admin client and
 * embedded as base64 when the account has `media_assets` rows.
 */
export async function exportAccountData(
  supabase: SupabaseClient,
  user: { id: string; email: string | null; name: string | null },
  options: ExportAccountOptions = {},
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

  const mediaRows = Array.isArray(data.media_assets) ? data.media_assets : [];
  const media: AccountExportMedia[] = [];
  if (mediaRows.length > 0) {
    const admin = options.admin ?? null;
    if (!admin || typeof admin.storage?.from !== "function") {
      throw new Error(
        "Account export failed: this account has media files, but server storage credentials are not configured. No partial export was produced.",
      );
    }
    const storage = admin.storage.from(UPLOAD_BUCKET);
    if (!storage || typeof storage.download !== "function") {
      throw new Error(
        "Account export failed: media storage is not available. No partial export was produced.",
      );
    }
    for (const rawRow of mediaRows) {
      const row = asRecord(rawRow);
      const assetId = typeof row?.id === "string" ? row.id : null;
      const storagePath =
        typeof row?.storage_path === "string" ? row.storage_path : null;
      const mimeType =
        typeof row?.mime_type === "string" ? row.mime_type : null;
      if (!assetId || !storagePath || !mimeType) {
        throw new Error("Account export found an invalid media row.");
      }
      if (!verifyUploadPathOwnership(user.id, storagePath, assetId)) {
        throw new Error(
          "Account export found a media path outside your storage folder.",
        );
      }
      let downloaded: unknown;
      try {
        const { data: object, error } = await storage.download(storagePath);
        if (error || !object) {
          throw new Error("download failed");
        }
        downloaded = object;
      } catch {
        throw new Error(
          `Account export failed while reading media asset ${assetId}.`,
        );
      }
      const bytes = await readDownloadedBytes(downloaded);
      if (!bytes) {
        throw new Error(
          `Account export failed while reading media asset ${assetId}.`,
        );
      }
      if (bytes.byteLength > PAID_MAX_UPLOAD_BYTES) {
        throw new Error(
          `Account export failed: media asset ${assetId} exceeds the upload limit.`,
        );
      }
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      media.push({
        assetId,
        storagePath,
        mimeType,
        sizeBytes: bytes.byteLength,
        width: numericOrNull(row?.width),
        height: numericOrNull(row?.height),
        sha256,
        base64: Buffer.from(bytes).toString("base64"),
      });
    }
  }

  return {
    format: "manan-export/v2",
    exportedAt: (options.now?.() ?? new Date()).toISOString(),
    user,
    data,
    media,
  };
}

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
