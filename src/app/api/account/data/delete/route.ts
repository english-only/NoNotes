import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteHostedUserData } from "@/lib/auth/account-data";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { jsonError } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DeleteDataBodySchema = z
  .object({
    confirm: z.literal("DELETE"),
  })
  .strict();

export async function POST(request: Request): Promise<Response> {
  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Hosted data deletion is unavailable.",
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
    return jsonError(401, "unauthenticated", "Sign in to delete your data.");
  }
  if (user.isDemo) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Hosted data deletion is unavailable.",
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
  const parsed = DeleteDataBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_request",
      'Send { "confirm": "DELETE" } to clear hosted study data.',
    );
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(
      503,
      "service_role_not_configured",
      "Hosted data deletion requires server credentials that are not configured on this deployment.",
    );
  }

  try {
    const result = await deleteHostedUserData(admin, user.id);
    return NextResponse.json(
      {
        ok: true,
        counts: result.counts,
        storageObjectsRemoved: result.storageObjectsRemoved,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError(
      500,
      "internal_error",
      "Your hosted data could not be deleted. Try again or contact support.",
    );
  }
}

export async function DELETE(request: Request): Promise<Response> {
  return POST(request);
}
