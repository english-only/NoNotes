import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/auth/http";
import { isTopUpAmount } from "@/lib/billing/plans";
import {
  BillingError,
  createCheckoutSession,
  isStripeConfigured,
} from "@/lib/billing/stripe";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PurchaseSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("plan"),
    plan: z.literal("pro"),
    interval: z.enum(["month", "year"]),
  }),
  z.object({
    kind: z.literal("topup"),
    amountAud: z
      .number()
      .int()
      .refine((value) => isTopUpAmount(value), "Unknown top-up amount."),
  }),
]);

const MAX_IDEMPOTENCY_KEY_LENGTH = 255;

function resolveBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // fall through to request origin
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
    return jsonError(401, "unauthenticated", "Sign in to start a purchase.");
  }
  if (user.isDemo) {
    return jsonError(
      403,
      "demo_mode",
      "Hosted sign-in is required before purchasing credits or a plan.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid_request", "Send a valid JSON body.");
  }

  const parsed = PurchaseSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_request",
      parsed.error.issues[0]?.message ?? "Choose a plan or top-up pack.",
    );
  }

  const headerKey = request.headers.get("idempotency-key")?.trim();
  if (headerKey && headerKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    return jsonError(400, "invalid_request", "The idempotency key is too long.");
  }
  const idempotencyKey =
    headerKey ||
    `checkout:${user.id}:${JSON.stringify(parsed.data)}:${Math.floor(Date.now() / 60_000)}`;

  try {
    const session = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      purchase: parsed.data,
      baseUrl: resolveBaseUrl(request),
      idempotencyKey,
    });
    return NextResponse.json(
      { url: session.url, id: session.id },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BillingError) {
      if (error.code === "billing_not_configured" || error.code === "price_not_configured") {
        return jsonError(503, error.code, error.message);
      }
      if (error.code === "invalid_purchase") {
        return jsonError(400, error.code, error.message);
      }
      return jsonError(502, error.code, "Billing is temporarily unavailable.");
    }
    return jsonError(500, "internal_error", "Could not start checkout.");
  }
}
