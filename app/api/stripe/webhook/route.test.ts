import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getBalance, serverLedger } from "@/lib/billing/ledger";
import { __resetStripeEventStateForTests } from "@/lib/billing/stripe-events";

import { POST } from "./route";

const SECRET = "whsec_test_secret";

function sign(payload: string, secret = SECRET): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

function webhookRequest(payload: string, signature?: string | null): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (signature !== null) headers["Stripe-Signature"] = signature ?? sign(payload);
  return new Request("http://localhost/api/stripe/webhook", {
    method: "POST",
    headers,
    body: payload,
  });
}

beforeEach(() => {
  __resetStripeEventStateForTests();
  delete process.env.STRIPE_WEBHOOK_SECRET;
});

afterEach(() => {
  delete process.env.STRIPE_WEBHOOK_SECRET;
});

describe("POST /api/stripe/webhook", () => {
  it("returns 503 when the webhook secret is not configured", async () => {
    const response = await POST(webhookRequest("{}", null));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("billing_not_configured");
  });

  it("rejects missing and invalid signatures", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const payload = JSON.stringify({ id: "evt_1", type: "charge.refunded", data: {} });

    const missing = await POST(webhookRequest(payload, null));
    expect(missing.status).toBe(400);
    expect((await missing.json()).error.code).toBe("invalid_signature");

    const badSig = await POST(webhookRequest(payload, sign(payload, "whsec_other")));
    expect(badSig.status).toBe(400);
    expect((await badSig.json()).error.code).toBe("invalid_signature");
  });

  it("verifies signature over the raw body and grants canonical top-up credits idempotently", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const userId = "stripe-webhook-test-user";
    const before = getBalance(serverLedger, userId);
    const payload = JSON.stringify({
      id: "evt_topup_route_1",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_route_1",
          mode: "payment",
          payment_status: "paid",
          currency: "aud",
          amount_total: 1000,
          metadata: {
            user_id: userId,
            amount_aud: "10",
            credits: "9999999",
          },
        },
      },
    });

    const response = await POST(webhookRequest(payload));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toEqual({ received: true, status: "processed", type: "checkout.session.completed" });
    expect(getBalance(serverLedger, userId)).toBe(before + 1000);

    const duplicate = await POST(webhookRequest(payload));
    expect(duplicate.status).toBe(200);
    expect((await duplicate.json()).status).toBe("duplicate");
    expect(getBalance(serverLedger, userId)).toBe(before + 1000);
  });

  it("acknowledges subscription state changes without minting credits", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const userId = "stripe-webhook-sub-user";
    const before = getBalance(serverLedger, userId);
    const payload = JSON.stringify({
      id: "evt_sub_updated_1",
      object: "event",
      type: "customer.subscription.updated",
      data: { object: { id: "sub_1", metadata: { user_id: userId } } },
    });

    const response = await POST(webhookRequest(payload));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      received: true,
      status: "ignored",
      reason: "subscription_state_change_no_credit_change",
    });
    expect(getBalance(serverLedger, userId)).toBe(before);
  });

  it("rejects payloads signed with a different body", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const payload = JSON.stringify({ id: "evt_a", type: "x", data: {} });
    const other = JSON.stringify({ id: "evt_b", type: "x", data: {} });
    const response = await POST(webhookRequest(payload, sign(other)));
    expect(response.status).toBe(400);
  });
});
