import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createBillingPortalSession: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/billing/stripe", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/stripe")>();
  return { ...actual, createBillingPortalSession: mocks.createBillingPortalSession };
});

import { BillingError } from "@/lib/billing/stripe";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

import { POST } from "./route";

const CSRF = "test-csrf-token";

function makeRequest(body?: unknown, csrf = true): Request {
  const headers: Record<string, string> = {};
  if (csrf) {
    headers.Cookie = `${CSRF_COOKIE}=${CSRF}`;
    headers[CSRF_HEADER] = CSRF;
  }
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return new Request("http://localhost/api/stripe/portal", {
    method: "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.STRIPE_SECRET_KEY;
});

afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
});

describe("POST /api/stripe/portal", () => {
  it("returns 503 when Stripe is not configured", async () => {
    const response = await POST(makeRequest());
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("billing_not_configured");
  });

  it("rejects CSRF failures and unauthenticated users", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    const csrf = await POST(makeRequest(undefined, false));
    expect(csrf.status).toBe(403);

    mocks.getCurrentUser.mockResolvedValueOnce(null);
    expect((await POST(makeRequest())).status).toBe(401);

    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "demo-user",
      email: null,
      name: "Demo",
      isDemo: true,
    });
    expect((await POST(makeRequest())).status).toBe(403);
  });

  it("opens a portal session with a same-origin return path", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    mocks.createBillingPortalSession.mockResolvedValue({
      url: "https://billing.stripe.test/session",
    });

    const response = await POST(makeRequest({ returnPath: "/settings" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://billing.stripe.test/session" });
    expect(mocks.createBillingPortalSession).toHaveBeenCalledWith({
      userId: "user-1",
      returnUrl: "http://localhost/settings",
    });
  });

  it("drops unsafe return paths and rejects malformed bodies", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: null,
      name: null,
      isDemo: false,
    });
    mocks.createBillingPortalSession.mockResolvedValue({
      url: "https://billing.stripe.test/session",
    });

    const unsafe = await POST(makeRequest({ returnPath: "https://evil.example" }));
    expect(unsafe.status).toBe(200);
    expect(mocks.createBillingPortalSession).toHaveBeenCalledWith({
      userId: "user-1",
      returnUrl: "http://localhost/billing",
    });

    const malformed = await POST(makeRequest("not-json"));
    expect(malformed.status).toBe(400);

    const unknownField = await POST(makeRequest({ customerId: "cus_other" }));
    expect(unknownField.status).toBe(400);
  });

  it("maps no_billing_account to 404", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: null,
      name: null,
      isDemo: false,
    });
    mocks.createBillingPortalSession.mockRejectedValue(
      new BillingError("no_billing_account", "No billing account exists yet."),
    );
    const response = await POST(makeRequest());
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("no_billing_account");
  });
});
