/**
 * Upload validation helpers (SPEC §7.7, §15.8, §16.5).
 *
 * Cloud storage is only for paid Pro uploads in the private `user-media`
 * bucket at `{user_id}/{asset_id}/{filename}`. HTML/SVG are never allowed
 * (MIME allowlist excludes them) so user files can never be served inline.
 */

import { z } from "zod";

export const UPLOAD_BUCKET = "user-media";

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;

export type AllowedUploadMimeType = (typeof ALLOWED_UPLOAD_MIME_TYPES)[number];

export const PAID_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const FREE_TRIAL_MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const MAX_FILENAME_LENGTH = 128;
const SAFE_SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const ALLOWED_MIME_SET = new Set<string>(ALLOWED_UPLOAD_MIME_TYPES);

/**
 * Turn an arbitrary client filename into a single safe path segment.
 * Strips directory components, control characters, and anything outside
 * `[A-Za-z0-9._-]`, collapses dot runs, and preserves a short extension.
 */
export function sanitizeUploadFilename(name: string): string {
  const raw = typeof name === "string" ? name : "";
  const base = raw.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? "";
  const normalized = base.normalize("NFKC");
  let safe = normalized
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/-{2,}/g, "-")
    .replace(/-+\./g, ".")
    .replace(/^[.\-]+/, "")
    .replace(/[.\-]+$/, "");

  if (!safe) return "file";

  if (safe.length > MAX_FILENAME_LENGTH) {
    const dot = safe.lastIndexOf(".");
    const extension =
      dot > 0 && safe.length - dot <= 16 ? safe.slice(dot) : "";
    const stem = extension ? safe.slice(0, dot) : safe;
    const trimmedStem = stem
      .slice(0, Math.max(1, MAX_FILENAME_LENGTH - extension.length))
      .replace(/[.\-]+$/, "");
    safe = `${trimmedStem || "file"}${extension}`;
  }

  return safe || "file";
}

function assertSafeSegment(value: string, label: string): string {
  if (
    typeof value !== "string" ||
    !SAFE_SEGMENT_PATTERN.test(value) ||
    value.includes("..")
  ) {
    throw new Error(`Invalid upload ${label}.`);
  }
  return value;
}

/** Build the private bucket path `{user_id}/{asset_id}/{safeName}`. */
export function buildUploadAssetPath(
  userId: string,
  assetId: string,
  safeName: string,
): string {
  const safeUser = assertSafeSegment(userId, "user id");
  const safeAsset = assertSafeSegment(assetId, "asset id");
  const safeFile = sanitizeUploadFilename(safeName);
  return `${safeUser}/${safeAsset}/${safeFile}`;
}

/**
 * Verify a path belongs to exactly this user and asset and has a single safe
 * filename segment. Returns false for foreign users, mismatched assets,
 * traversal attempts or extra path segments.
 */
export function verifyUploadPathOwnership(
  userId: string,
  path: string,
  assetId: string,
): boolean {
  if (typeof userId !== "string" || typeof path !== "string" || typeof assetId !== "string") {
    return false;
  }
  try {
    const safeUser = assertSafeSegment(userId, "user id");
    const safeAsset = assertSafeSegment(assetId, "asset id");
    const parts = path.split("/");
    if (parts.length !== 3) return false;
    if (parts[0] !== safeUser || parts[1] !== safeAsset) return false;
    const filename = parts[2];
    if (!filename) return false;
    return sanitizeUploadFilename(filename) === filename;
  } catch {
    return false;
  }
}

export const UploadMimeTypeSchema = z.enum(ALLOWED_UPLOAD_MIME_TYPES);

export const UploadSignBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    mimeType: UploadMimeTypeSchema,
    sizeBytes: z.number().int().positive().max(PAID_MAX_UPLOAD_BYTES),
  })
  .strict();

export type UploadSignBody = z.infer<typeof UploadSignBodySchema>;

export const UploadCompleteBodySchema = z
  .object({
    assetId: z.string().trim().min(1).max(128),
    path: z.string().trim().min(1).max(512),
    fileName: z.string().trim().min(1).max(255),
    mimeType: UploadMimeTypeSchema,
    sizeBytes: z.number().int().positive().max(PAID_MAX_UPLOAD_BYTES),
    width: z.number().int().positive().max(20_000).optional(),
    height: z.number().int().positive().max(20_000).optional(),
    sha256: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{64}$/, "Send a hex SHA-256 digest.")
      .optional(),
  })
  .strict();

export type UploadCompleteBody = z.infer<typeof UploadCompleteBodySchema>;

export function isAllowedUploadMimeType(
  value: string,
): value is AllowedUploadMimeType {
  return ALLOWED_MIME_SET.has(value);
}

/**
 * Detect the real file type from magic bytes. Returns null for anything not
 * in the upload allowlist (including HTML, SVG and empty buffers).
 */
export function detectMagicMime(
  bytes: Uint8Array,
): "application/pdf" | "image/png" | "image/jpeg" | null {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return null;
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  return null;
}
