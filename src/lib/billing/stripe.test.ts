import { createHmac } from "node:crypto";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TOP_UP_PACKS } from "./plans";
import {
  BillingError,
  createBillingPortalSession,
  createCheckoutSession,
  isStripeConfigured,
  isStripeWebhookConfigured,
  resolveCheckoutPrice,
  verifyStripeWebhookEvent,
} from "./stripe";

const ENV_KEYS = [
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_PRO_MONTHLY",
  "STRIPE_PRICE_PRO_ANNUAL",
  "STRIPE_PRICE_TOPUP_1",
  "STRIPE_PRICE_TOPUP_5",
] as const;

const originalEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

function signPayload(payload: string, secret: string, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

describe("Stripe configuration", () => {
  it("is lazy and returns typed not-configured state without keys", () => {
    expect(isStripeConfigured()).toBe(false);
    expect(isStripeWebhookConfigured()).toBe(false);
    expect(() => resolveCheckoutPrice({ kind: "plan", plan: "pro", interval: "month" })).toThrow(
      BillingError,
    );
  });

  it("resolves plan prices and validates top-up packs against canonical values", () => {
    const env = {
      STRIPE_PRICE_PRO_MONTHLY: "price_month",
      STRIPE_PRICE_PRO_ANNUAL: "price_year",
      STRIPE_PRICE_TOPUP_5: "price_topup_5",
    };

    expect(resolveCheckoutPrice({ kind: "plan", plan: "pro", interval: "month" }, env)).toMatchObject({
      mode: "subscription",
      priceId: "price_month",
      metadata: { plan: "pro", interval: "month" },
    });
    expect(resolveCheckoutPrice({ kind: "plan", plan: "pro", interval: "year" }, env).priceId).toBe(
      "price_year",
    );
    expect(resolveCheckoutPrice({ kind: "topup", amountAud: 5 }, env)).toMatchObject({
      mode: "payment",
      priceId: "price_topup_5",
      metadata: { amount_aud: "5", credits: "500" },
    });

    expect(() => resolveCheckoutPrice({ kind: "topup", amountAud: 2 as never }, env)).toThrow(
      BillingError,
    );
    expect(() => resolveCheckoutPrice({ kind: "topup", amountAud: 1 }, env)).toThrow(/not configured/i);
  });
});

describe("Stripe webhook verification", () => {
  it("accepts a correctly signed raw payload", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
    const payload = JSON.stringify({
      id: "evt_ok_1",
      object: "event",
      type: "invoice.paid",
      data: { object: {} },
    });
    const signature = signPayload(payload, "whsec_test_secret");

    const event = await verifyStripeWebhookEvent(payload, signature);
    expect(event.id).toBe("evt_ok_1");
    expect(event.type).toBe("invoice.paid");
  });

  it("rejects missing, malformed, and wrongly signed headers", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
    const payload = JSON.stringify({ id: "evt_bad", object: "event", type: "x" });

    await expect(verifyStripeWebhookEvent(payload, null)).rejects.toMatchObject({
      code: "invalid_signature",
    });
    await expect(verifyStripeWebhookEvent(payload, "t=1,v1=deadbeef")).rejects.toMatchObject({
      code: "invalid_signature",
    });
    const wrong = signPayload(payload, "whsec_wrong_secret");
    await expect(verifyStripeWebhookEvent(payload, wrong)).rejects.toMatchObject({
      code: "invalid_signature",
    });
  });

  it("throws billing_not_configured when the webhook secret is absent", async () => {
    await expect(verifyStripeWebhookEvent("{}", "t=1,v1=x")).rejects.toMatchObject({
      code: "billing_not_configured",
    });
  });
});

describe("Stripe checkout and portal helpers with injected client", () => {
  function mockStripe() {
    return {
      customers: {
        search: vi.fn().mockResolvedValue({ data: [] }),
        create: vi.fn().mockResolvedValue({ id: "cus_new" }),
      },
      checkout: {
        sessions: {
          create: vi.fn().mockResolvedValue({
            id: "cs_123",
            url: "https://checkout.stripe.test/cs_123",
          }),
        },
      },
      billingPortal: {
        sessions: {
          create: vi.fn().mockResolvedValue({ url: "https://billing.stripe.test/portal" }),
        },
      },
    };
  }

  it("creates a subscription checkout with canonical metadata and idempotency", async () => {
    process.env.STRIPE_PRICE_PRO_MONTHLY = "price_month";
    const stripe = mockStripe();

    const session = await createCheckoutSession({
      userId: "user_1",
      email: "student@example.com",
      purchase: { kind: "plan", plan: "pro", interval: "month" },
      baseUrl: "https://manan.example",
      idempotencyKey: "idem-1",
      stripe: stripe as unknown as Stripe,
    });

    expect(session).toEqual({
      id: "cs_123",
      url: "https://checkout.stripe.test/cs_123",
    });
    expect(stripe.customers.search).toHaveBeenCalledWith({
      query: "metadata['user_id']:'user_1'",
      limit: 1,
    });
    expect(stripe.customers.create).toHaveBeenCalledWith({
      metadata: { user_id: "user_1" },
      email: "student@example.com",
    });
    const [params, options] = stripe.checkout.sessions.create.mock.calls[0] as [
      Stripe.Checkout.SessionCreateParams,
      { idempotencyKey: string },
    ];
    expect(params.mode).toBe("subscription");
    expect(params.customer).toBe("cus_new");
    expect(params.line_items).toEqual([{ price: "price_month", quantity: 1 }]);
    expect(params.metadata).toMatchObject({
      user_id: "user_1",
      plan: "pro",
      interval: "month",
      purchase_kind: "plan",
    });
    expect(params.subscription_data?.metadata).toMatchObject({ user_id: "user_1" });
    expect(params.success_url).toContain("https://manan.example/billing");
    expect(options.idempotencyKey).toBe("idem-1");
  });

  it("creates a top-up checkout with canonical pack credits", async () => {
    process.env.STRIPE_PRICE_TOPUP_5 = "price_topup_5";
    const stripe = mockStripe();
    stripe.customers.search.mockResolvedValue({ data: [{ id: "cus_existing" }] });

    await createCheckoutSession({
      userId: "user_1",
      purchase: { kind: "topup", amountAud: 5 },
      baseUrl: "https://manan.example",
      stripe: stripe as unknown as Stripe,
    });

    expect(stripe.customers.create).not.toHaveBeenCalled();
    const [params] = stripe.checkout.sessions.create.mock.calls[0] as [
      Stripe.Checkout.SessionCreateParams,
    ];
    expect(params.mode).toBe("payment");
    expect(params.customer).toBe("cus_existing");
    expect(params.metadata).toMatchObject({
      purchase_kind: "topup",
      amount_aud: "5",
      credits: String(TOP_UP_PACKS[1]?.credits),
    });
  });

  it("opens a billing portal for the customer found by user metadata", async () => {
    const stripe = mockStripe();
    stripe.customers.search.mockResolvedValue({ data: [{ id: "cus_existing" }] });

    const result = await createBillingPortalSession({
      userId: "user_1",
      returnUrl: "https://manan.example/billing",
      stripe: stripe as unknown as Stripe,
    });

    expect(result.url).toBe("https://billing.stripe.test/portal");
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
      customer: "cus_existing",
      return_url: "https://manan.example/billing",
    });
  });

  it("returns a typed no_billing_account error when no customer exists", async () => {
    const stripe = mockStripe();
    await expect(
      createBillingPortalSession({
        userId: "user_1",
        returnUrl: "https://manan.example/billing",
        stripe: stripe as unknown as Stripe,
      }),
    ).rejects.toMatchObject({ code: "no_billing_account" });
    expect(stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
  });
});
