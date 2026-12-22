import { NextResponse } from "next/server";

import { createSlidingWindowRateLimiter } from "@/lib/ai/gateway";
import { jsonError } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";
import {
  isAllowedUploadMimeType,
  PAID_MAX_UPLOAD_BYTES,
  UPLOAD_BUCKET,
  verifyUploadPathOwnership,
} from "@/lib/storage/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const downloadLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});

export function __resetUploadDownloadRouteForTests(): void {
  downloadLimiter.reset();
}

type MediaAssetRow = {
  id?: unknown;
  user_id?: unknown;
  storage_path?: unknown;
  mime_type?: unknown;
  width?: unknown;
  height?: unknown;
  created_at?: unknown;
};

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
  return (
    typeof record.message === "string" && /not.?found/i.test(record.message)
  );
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

function createdMs(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

export async function GET(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to view uploaded files.");
  }
  if (user.isDemo) {
    return jsonError(
      403,
      "demo_mode",
      "Hosted sign-in is required before viewing uploaded files.",
    );
  }

  const limit = downloadLimiter.check(`uploads:download:${user.id}`);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "rate_limit",
          message: "Too many file requests. Wait a moment, then try again.",
        },
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limit.retryAfterSeconds),
        },
      },
    );
  }

  let assetId: string | null = null;
  try {
    assetId = new URL(request.url).searchParams.get("assetId");
  } catch {
    assetId = null;
  }
  const trimmedAssetId = assetId?.trim() ?? "";
  if (!trimmedAssetId || trimmedAssetId.length > 128) {
    return jsonError(
      400,
      "invalid_request",
      "A valid assetId query parameter is required.",
    );
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(
      503,
      "uploads_not_configured",
      "Cloud uploads are not configured on this deployment.",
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

  let row: MediaAssetRow | null = null;
  try {
    const { data, error } = await admin
      .from("media_assets")
      .select(
        "id, user_id, storage_path, mime_type, width, height, created_at",
      )
      .eq("id", trimmedAssetId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) {
      return jsonError(
        500,
        "internal_error",
        "Could not look up the file. Try again.",
      );
    }
    row = (data as MediaAssetRow | null) ?? null;
  } catch {
    return jsonError(
      500,
      "internal_error",
      "Could not look up the file. Try again.",
    );
  }

  if (!row) {
    return jsonError(404, "not_found", "That file could not be found.");
  }
  const storagePath =
    typeof row.storage_path === "string" ? row.storage_path : "";
  const mimeType = typeof row.mime_type === "string" ? row.mime_type : "";
  if (
    !isAllowedUploadMimeType(mimeType) ||
    !storagePath ||
    !verifyUploadPathOwnership(user.id, storagePath, trimmedAssetId)
  ) {
    return jsonError(404, "not_found", "That file could not be found.");
  }

  let bytes: Uint8Array;
  try {
    const { data, error } = await storage.download(storagePath);
    if (error) {
      if (isStorageNotFound(error)) {
        return jsonError(404, "not_found", "That file could not be found.");
      }
      return jsonError(
        500,
        "internal_error",
        "Could not read the stored file. Try again.",
      );
    }
    if (!data) {
      return jsonError(404, "not_found", "That file could not be found.");
    }
    const downloaded = await readDownloadedBytes(data);
    if (!downloaded) {
      return jsonError(
        500,
        "internal_error",
        "Could not read the stored file. Try again.",
      );
    }
    if (downloaded.byteLength > PAID_MAX_UPLOAD_BYTES) {
      return jsonError(
        500,
        "internal_error",
        "The stored file is larger than expected.",
      );
    }
    bytes = downloaded;
  } catch {
    return jsonError(
      500,
      "internal_error",
      "Could not read the stored file. Try again.",
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": mimeType,
    "Content-Length": String(bytes.byteLength),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": mimeType === "application/pdf" ? "attachment" : "inline",
    "X-Manan-Created-At": String(createdMs(row.created_at)),
  };
  if (typeof row.width === "number" && Number.isFinite(row.width)) {
    headers["X-Manan-Width"] = String(row.width);
  }
  if (typeof row.height === "number" && Number.isFinite(row.height)) {
    headers["X-Manan-Height"] = String(row.height);
  }

  return new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers,
  });
}
