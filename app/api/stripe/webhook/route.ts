import { NextResponse } from "next/server";

import { jsonError } from "@/lib/auth/http";
import {
  BillingError,
  isStripeWebhookConfigured,
  verifyStripeWebhookEvent,
} from "@/lib/billing/stripe";
import { applyStripeEvent } from "@/lib/billing/stripe-events";
import {
  handleHostedStripeEvent,
  isHostedWebhookStoreConfigured,
} from "@/lib/billing/hosted-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook. Verifies the signature against the raw request body, then
 * applies idempotent credit grants from verified events only. No client-minted
 * credits and no raw event/payload logging.
 */
export async function POST(request: Request) {
  if (!isStripeWebhookConfigured()) {
    return jsonError(
      503,
      "billing_not_configured",
      "Stripe webhooks are not configured on this deployment.",
    );
  }

  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");

  let event;
  try {
    event = await verifyStripeWebhookEvent(payload, signature);
  } catch (error) {
    if (error instanceof BillingError) {
      if (error.code === "billing_not_configured") {
        return jsonError(503, error.code, error.message);
      }
      return jsonError(400, "invalid_signature", "Webhook signature verification failed.");
    }
    return jsonError(400, "invalid_signature", "Webhook signature verification failed.");
  }

  try {
    const result = isHostedWebhookStoreConfigured()
      ? await handleHostedStripeEvent(event)
      : applyStripeEvent(event);
    if (result.status === "processed") {
      return NextResponse.json(
        { received: true, status: "processed", type: result.type },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { received: true, status: result.status, reason: result.reason },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError(500, "internal_error", "Could not process the webhook event.");
  }
}
