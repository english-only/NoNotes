import { NextResponse } from "next/server";

import { jsonError } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";
import { hasValidCsrfToken } from "@/lib/security/csrf";
import {
  buildUploadAssetPath,
  detectMagicMime,
  isAllowedUploadMimeType,
  PAID_MAX_UPLOAD_BYTES,
  UPLOAD_BUCKET,
  UploadCompleteBodySchema,
  verifyUploadPathOwnership,
} from "@/lib/storage/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isStorageNotFound(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === "string") return /not.?found/i.test(error);
  const record = error as {
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
  };
  const status =
    typeof record.status === "number"
      ? record.status
      : typeof record.statusCode === "number"
        ? record.statusCode
        : Number(record.statusCode);
  if (status === 404) return true;
  return typeof record.message === "string" && /not.?found/i.test(record.message);
}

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

async function removeObjectBestEffort(
  storage: { remove?: (paths: string[]) => Promise<unknown> },
  path: string,
): Promise<void> {
  if (typeof storage.remove !== "function") return;
  try {
    await storage.remove([path]);
  } catch {
    // Best-effort cleanup; the rejected upload is never recorded either way.
  }
}

export async function POST(request: Request) {
  if (!hasValidCsrfToken(request)) {
    return jsonError(
      403,
      "csrf_failed",
      "The page security token is missing or invalid.",
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to complete this upload.");
  }
  if (user.isDemo) {
    return jsonError(
      403,
      "demo_mode",
      "Hosted sign-in is required before uploading files.",
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonError(
      415,
      "invalid_content_type",
      "Content-Type must be application/json.",
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, "invalid_request", "Send a valid JSON body.");
  }
  const parsed = UploadCompleteBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_request",
      parsed.error.issues[0]?.message ?? "The upload request was not valid.",
    );
  }
  const body = parsed.data;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(
      503,
      "uploads_not_configured",
      "Cloud uploads are not configured on this deployment.",
    );
  }

  let expectedPath: string;
  try {
    expectedPath = buildUploadAssetPath(user.id, body.assetId, body.fileName);
  } catch {
    return jsonError(
      403,
      "forbidden",
      "You can only complete uploads in your own storage folder.",
    );
  }
  if (
    body.path !== expectedPath ||
    !verifyUploadPathOwnership(user.id, body.path, body.assetId)
  ) {
    return jsonError(
      403,
      "forbidden",
      "You can only complete uploads in your own storage folder.",
    );
  }

  let storage: ReturnType<typeof admin.storage.from> | null = null;
  try {
    storage = admin.storage.from(UPLOAD_BUCKET) ?? null;
  } catch {
    storage = null;
  }
  if (!storage || typeof storage.download !== "function") {
    return jsonError(
      503,
      "uploads_not_configured",
      "Cloud uploads are not configured on this deployment.",
    );
  }

  let bytes: Uint8Array;
  try {
    const { data, error } = await storage.download(body.path);
    if (error) {
      if (isStorageNotFound(error)) {
        return jsonError(
          404,
          "upload_not_found",
          "The uploaded file could not be found in storage.",
        );
      }
      return jsonError(
        500,
        "internal_error",
        "Could not verify the uploaded file. Try again.",
      );
    }
    if (!data) {
      return jsonError(
        404,
        "upload_not_found",
        "The uploaded file could not be found in storage.",
      );
    }
    if (
      typeof (data as { size?: unknown }).size === "number" &&
      (data as { size: number }).size > PAID_MAX_UPLOAD_BYTES
    ) {
      await removeObjectBestEffort(storage, body.path);
      return jsonError(
        400,
        "file_too_large",
        "The uploaded file exceeds the 25 MB limit.",
      );
    }
    const downloaded = await readDownloadedBytes(data);
    if (!downloaded) {
      return jsonError(
        500,
        "internal_error",
        "Could not verify the uploaded file. Try again.",
      );
    }
    bytes = downloaded;
  } catch {
    return jsonError(
      500,
      "internal_error",
      "Could not verify the uploaded file. Try again.",
    );
  }

  if (bytes.byteLength > PAID_MAX_UPLOAD_BYTES) {
    await removeObjectBestEffort(storage, body.path);
    return jsonError(
      400,
      "file_too_large",
      "The uploaded file exceeds the 25 MB limit.",
    );
  }
  if (
    bytes.byteLength === 0 ||
    !isAllowedUploadMimeType(body.mimeType) ||
    detectMagicMime(bytes) !== body.mimeType
  ) {
    await removeObjectBestEffort(storage, body.path);
    return jsonError(
      400,
      "mime_mismatch",
      "The file contents do not match the declared MIME type.",
    );
  }

  const actualSizeBytes = bytes.byteLength;
  try {
    const row: Record<string, unknown> = {
      id: body.assetId,
      user_id: user.id,
      storage_path: body.path,
      mime_type: body.mimeType,
      size_bytes: actualSizeBytes,
      metadata: { original_name: body.fileName },
    };
    if (body.width !== undefined) row.width = body.width;
    if (body.height !== undefined) row.height = body.height;
    if (body.sha256 !== undefined) row.sha256 = body.sha256.toLowerCase();

    const { error } = await admin.from("media_assets").insert(row);
    if (error) {
      return jsonError(
        500,
        "internal_error",
        "Could not record the uploaded file. Try again.",
      );
    }
  } catch {
    return jsonError(
      500,
      "internal_error",
      "Could not record the uploaded file. Try again.",
    );
  }

  return NextResponse.json(
    {
      asset: {
        id: body.assetId,
        storagePath: body.path,
        mimeType: body.mimeType,
        sizeBytes: actualSizeBytes,
      },
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
