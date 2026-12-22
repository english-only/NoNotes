import { NextResponse } from "next/server";

import { exportAccountData } from "@/lib/auth/account";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/auth/http";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/database/hosted/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Sign in with a hosted account to export your data.",
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to export your data.");
  }
  if (user.isDemo) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment (demo mode). Sign in with a hosted account to export your data.",
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return jsonError(
      503,
      "auth_not_configured",
      "Hosted accounts are not configured on this deployment.",
    );
  }

  let admin: ReturnType<typeof createSupabaseServiceRoleClient> = null;
  try {
    admin =
      typeof createSupabaseServiceRoleClient === "function"
        ? createSupabaseServiceRoleClient()
        : null;
  } catch {
    admin = null;
  }

  try {
    const payload = await exportAccountData(
      supabase,
      {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      { admin },
    );
    const date = payload.exportedAt.slice(0, 10);
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="manan-export-${date}.json"`,
      },
    });
  } catch {
    return jsonError(
      500,
      "internal_error",
      "The export could not be completed. Try again shortly.",
    );
  }
}
