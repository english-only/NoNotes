import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteHostedAccount } from "@/lib/auth/account";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/auth/http";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DeleteBodySchema = z
  .object({
    confirm: z.literal("DELETE").optional(),
  })
  .strict();

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Account deletion is unavailable without a hosted account.",
    );
  }

  if (!hasValidCsrfToken(request)) {
    return jsonError(403, "csrf_failed", "The page security token is missing or invalid.");
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to delete your account.");
  }
  if (user.isDemo) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Account deletion is unavailable without a hosted account.",
    );
  }

  const raw = await request.text();
  if (raw.trim()) {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return jsonError(400, "invalid_request", "Send a valid JSON body.");
    }
    const parsed = DeleteBodySchema.safeParse(json);
    if (!parsed.success) {
      return jsonError(
        400,
        "invalid_request",
        'Send { "confirm": "DELETE" } to confirm permanent account deletion.',
      );
    }
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(
      503,
      "service_role_not_configured",
      "Account deletion requires server credentials that are not configured on this deployment.",
    );
  }

  try {
    await deleteHostedAccount(admin, user.id);
    return NextResponse.json(
      { ok: true, deleted: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError(
      500,
      "internal_error",
      "The account could not be deleted. Try again or contact support.",
    );
  }
}
