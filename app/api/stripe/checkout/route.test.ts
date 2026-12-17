import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createCheckoutSession: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/billing/stripe", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/stripe")>();
  return { ...actual, createCheckoutSession: mocks.createCheckoutSession };
});

import { BillingError } from "@/lib/billing/stripe";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

import { POST } from "./route";

const CSRF = "test-csrf-token";

function makeRequest(body: unknown, options: { csrf?: boolean } = {}): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.csrf !== false) {
    headers.Cookie = `${CSRF_COOKIE}=${CSRF}`;
    headers[CSRF_HEADER] = CSRF;
  }
  return new Request("http://localhost/api/stripe/checkout", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.STRIPE_SECRET_KEY;
});

afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
});

describe("POST /api/stripe/checkout", () => {
  it("returns 503 with a typed error when Stripe is not configured", async () => {
    const response = await POST(makeRequest({ kind: "topup", amountAud: 5 }));
    expect(response.status).toBe(503);
    const data = await response.json();
    expect(data.error.code).toBe("billing_not_configured");
  });

  it("rejects missing CSRF token when billing is configured", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    const response = await POST(
      makeRequest({ kind: "topup", amountAud: 5 }, { csrf: false }),
    );
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("csrf_failed");
  });

  it("requires a signed-in hosted user", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    const unauth = await POST(makeRequest({ kind: "topup", amountAud: 5 }));
    expect(unauth.status).toBe(401);

    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "demo-user",
      email: null,
      name: "Demo",
      isDemo: true,
    });
    const demo = await POST(makeRequest({ kind: "topup", amountAud: 5 }));
    expect(demo.status).toBe(403);
    expect((await demo.json()).error.code).toBe("demo_mode");
  });

  it("validates the purchase body with zod", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });

    for (const body of [
      { kind: "plan", plan: "pro", interval: "week" },
      { kind: "topup", amountAud: 2 },
      { kind: "plan", plan: "free", interval: "month" },
      "not-json",
    ]) {
      const response = await POST(makeRequest(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("invalid_request");
    }
    expect(mocks.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("creates a checkout session for a valid purchase and forwards idempotency", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    mocks.createCheckoutSession.mockResolvedValue({
      id: "cs_1",
      url: "https://checkout.stripe.test/cs_1",
    });

    const request = new Request("http://localhost/api/stripe/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `${CSRF_COOKIE}=${CSRF}`,
        [CSRF_HEADER]: CSRF,
        "Idempotency-Key": "idem-abc",
      },
      body: JSON.stringify({ kind: "plan", plan: "pro", interval: "year" }),
    });
    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      url: "https://checkout.stripe.test/cs_1",
      id: "cs_1",
    });
    expect(mocks.createCheckoutSession).toHaveBeenCalledWith({
      userId: "user-1",
      email: "u@example.com",
      purchase: { kind: "plan", plan: "pro", interval: "year" },
      baseUrl: "http://localhost",
      idempotencyKey: "idem-abc",
    });
  });

  it("maps Stripe configuration errors to 503", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    mocks.createCheckoutSession.mockRejectedValue(
      new BillingError("price_not_configured", "price missing"),
    );
    const response = await POST(makeRequest({ kind: "topup", amountAud: 5 }));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("price_not_configured");
  });
});
