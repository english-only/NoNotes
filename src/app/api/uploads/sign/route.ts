import { NextResponse } from "next/server";

import { createSlidingWindowRateLimiter } from "@/lib/ai/gateway";
import { jsonError } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";
import { hasValidCsrfToken } from "@/lib/security/csrf";
import {
  buildUploadAssetPath,
  PAID_MAX_UPLOAD_BYTES,
  sanitizeUploadFilename,
  UPLOAD_BUCKET,
  UploadSignBodySchema,
} from "@/lib/storage/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const signLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
});

export function __resetUploadSignRouteForTests(): void {
  signLimiter.reset();
}

type SubscriptionLookupRow = {
  plan?: unknown;
  status?: unknown;
};

function isProSubscription(row: SubscriptionLookupRow): boolean {
  const plan = typeof row.plan === "string" ? row.plan.toLowerCase() : "";
  const status = typeof row.status === "string" ? row.status.toLowerCase() : "";
  return plan === "pro" && (status === "active" || status === "trialing");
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
    return jsonError(401, "unauthenticated", "Sign in to upload files.");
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

  const limit = signLimiter.check(`uploads:sign:${user.id}`);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "rate_limit",
          message: "Too many upload requests. Wait a moment, then try again.",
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, "invalid_request", "Send a valid JSON body.");
  }
  const parsed = UploadSignBodySchema.safeParse(rawBody);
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

  let storage: ReturnType<typeof admin.storage.from> | null = null;
  try {
    storage = admin.storage.from(UPLOAD_BUCKET) ?? null;
  } catch {
    storage = null;
  }
  if (!storage || typeof storage.createSignedUploadUrl !== "function") {
    return jsonError(
      503,
      "uploads_not_configured",
      "Cloud uploads are not configured on this deployment.",
    );
  }

  let subscriptions: SubscriptionLookupRow[] = [];
  try {
    const { data, error } = await admin
      .from("subscriptions")
      .select("plan, status")
      .eq("user_id", user.id);
    if (error) {
      return jsonError(
        500,
        "internal_error",
        "Could not check your plan. Try again.",
      );
    }
    if (Array.isArray(data)) {
      subscriptions = data as SubscriptionLookupRow[];
    }
  } catch {
    return jsonError(
      500,
      "internal_error",
      "Could not check your plan. Try again.",
    );
  }

  // Only paid Pro gets cloud storage. Free trial PDF parsing happens on the
  // device: only a short excerpt is stored and the original file is discarded,
  // so there is no cloud upload path to offer here.
  if (!subscriptions.some(isProSubscription)) {
    return jsonError(
      403,
      "upgrade_required",
      "Cloud uploads are available on Pro. Free trial PDF parsing happens on your device and the original file is not stored in the cloud.",
    );
  }

  let assetId: string;
  let path: string;
  try {
    assetId = crypto.randomUUID();
    path = buildUploadAssetPath(
      user.id,
      assetId,
      sanitizeUploadFilename(body.fileName),
    );
  } catch {
    return jsonError(
      500,
      "upload_failed",
      "Could not prepare the upload. Try again.",
    );
  }

  try {
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error || !data?.signedUrl || !data.token) {
      return jsonError(
        500,
        "upload_failed",
        "Could not prepare the upload. Try again.",
      );
    }
    return NextResponse.json(
      {
        assetId,
        path,
        token: data.token,
        signedUrl: data.signedUrl,
        mimeType: body.mimeType,
        maxBytes: PAID_MAX_UPLOAD_BYTES,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError(
      500,
      "upload_failed",
      "Could not prepare the upload. Try again.",
    );
  }
}
