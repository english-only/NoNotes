import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/auth/http";
import { safeRedirectPath } from "@/lib/auth/validation";
import {
  BillingError,
  createBillingPortalSession,
  isStripeConfigured,
} from "@/lib/billing/stripe";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PortalBodySchema = z
  .object({
    returnPath: z.string().max(512).optional(),
  })
  .strict();

function resolveBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // fall through
    }
  }
  return new URL(request.url).origin;
}

export async function POST(request: Request) {
  if (!isStripeConfigured()) {
    return jsonError(
      503,
      "billing_not_configured",
      "Billing is not configured on this deployment.",
    );
  }

  if (!hasValidCsrfToken(request)) {
    return jsonError(403, "csrf_failed", "The page security token is missing or invalid.");
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to manage your billing.");
  }
  if (user.isDemo) {
    return jsonError(
      403,
      "demo_mode",
      "Hosted sign-in is required before managing billing.",
    );
  }

  let parsedBody: z.infer<typeof PortalBodySchema> = {};
  const raw = await request.text();
  if (raw.trim()) {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return jsonError(400, "invalid_request", "Send a valid JSON body.");
    }
    const parsed = PortalBodySchema.safeParse(json);
    if (!parsed.success) {
      return jsonError(400, "invalid_request", "Check the request and try again.");
    }
    parsedBody = parsed.data;
  }

  const returnPath = safeRedirectPath(parsedBody.returnPath, "/billing");
  const returnUrl = `${resolveBaseUrl(request)}${returnPath}`;

  try {
    const session = await createBillingPortalSession({
      userId: user.id,
      returnUrl,
    });
    return NextResponse.json(
      { url: session.url },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BillingError) {
      if (error.code === "no_billing_account") {
        return jsonError(404, error.code, error.message);
      }
      if (error.code === "billing_not_configured" || error.code === "price_not_configured") {
        return jsonError(503, error.code, error.message);
      }
      return jsonError(502, error.code, "Billing is temporarily unavailable.");
    }
    return jsonError(500, "internal_error", "Could not open the billing portal.");
  }
}
