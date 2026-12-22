import { NextResponse } from "next/server";

import {
  AccountImportError,
  importHostedAccountData,
  parseHostedImportRequest,
} from "@/lib/auth/account-import";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { jsonError } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Base64 media can be large; 50 MB covers a practical restore payload. */
export const MAX_IMPORT_BODY_BYTES = 50 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Sign in with a hosted account to import data.",
    );
  }

  if (!hasValidCsrfToken(request)) {
    return jsonError(
      403,
      "csrf_failed",
      "The page security token is missing or invalid.",
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to import your data.");
  }
  if (user.isDemo) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Sign in with a hosted account to import data.",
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

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const declared = Number(declaredLength);
    if (Number.isFinite(declared) && declared > MAX_IMPORT_BODY_BYTES) {
      return jsonError(413, "payload_too_large", "The import file is too large.");
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return jsonError(400, "invalid_request", "Send a valid JSON body.");
  }
  if (new TextEncoder().encode(rawText).byteLength > MAX_IMPORT_BODY_BYTES) {
    return jsonError(413, "payload_too_large", "The import file is too large.");
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return jsonError(400, "invalid_request", "Send a valid JSON body.");
  }

  let parsed: ReturnType<typeof parseHostedImportRequest>;
  try {
    parsed = parseHostedImportRequest(rawBody);
  } catch (cause) {
    if (cause instanceof AccountImportError) {
      return jsonError(400, "invalid_request", cause.message);
    }
    return jsonError(400, "invalid_request", "The import file was not valid.");
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(
      503,
      "service_role_not_configured",
      "Hosted import requires server credentials that are not configured on this deployment.",
    );
  }

  try {
    const summary = await importHostedAccountData(
      admin,
      user.id,
      parsed.payload,
      { mode: parsed.mode },
    );
    return NextResponse.json(summary, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (cause) {
    if (cause instanceof AccountImportError) {
      return jsonError(400, "invalid_request", cause.message);
    }
    return jsonError(
      500,
      "internal_error",
      "The import could not be completed. Nothing was partially reported as successful.",
    );
  }
}
