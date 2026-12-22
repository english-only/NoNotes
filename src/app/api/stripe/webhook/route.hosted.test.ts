import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { getBalance, serverLedger } from "@/lib/billing/ledger";
import { __resetStripeEventStateForTests } from "@/lib/billing/stripe-events";

import { POST } from "./route";

const SECRET = "whsec_test_secret";
const ENV_KEYS = [
  "STRIPE_WEBHOOK_SECRET",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;
const originalEnv: Record<string, string | undefined> = {};

type Row = Record<string, unknown>;

function makeAdmin(options: { failEventCheck?: boolean } = {}) {
  const state = {
    events: new Map<string, Row>(),
    purchases: [] as Row[],
    subscriptions: [] as Row[],
    grants: [] as Row[],
    grantKeys: new Set<string>(),
    eventInserts: 0,
  };

  const table = (name: string) => ({
    select() {
      return {
        eq(_column: string, value: string) {
          return {
            async maybeSingle() {
              if (options.failEventCheck) {
                return { data: null, error: { message: "raw secret database detail" } };
              }
              return {
                data: state.events.has(value) ? { id: "existing" } : null,
                error: null,
              };
            },
          };
        },
      };
    },
    async insert(row: Row) {
      if (name === "subscriptions_events") {
        const id = String(row.stripe_event_id);
        if (state.events.has(id)) return { error: { code: "23505" } };
        state.events.set(id, row);
        state.eventInserts += 1;
      }
      return { error: null };
    },
    async upsert(row: Row) {
      if (name === "purchases") state.purchases.push(row);
      if (name === "subscriptions") state.subscriptions.push(row);
      return { error: null };
    },
  });

  const admin = {
    async rpc(fn: string, args: Row) {
      if (fn !== "credit_ledger_grant") {
        return { data: null, error: { message: "unexpected rpc" } };
      }
      const key = String(args.p_idempotency_key);
      if (state.grantKeys.has(key)) return { data: false, error: null };
      state.grantKeys.add(key);
      state.grants.push(args);
      return { data: true, error: null };
    },
    from(name: string) {
      return table(name);
    },
  };

  return { admin, state };
}

function sign(payload: string, secret = SECRET): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

function webhookRequest(payload: string): Request {
  return new Request("http://localhost/api/stripe/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Stripe-Signature": sign(payload),
    },
    body: payload,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  __resetStripeEventStateForTests();
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-value";
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("POST /api/stripe/webhook hosted persistence", () => {
  it("persists and grants once, records the purchase, and reports replay as duplicate", async () => {
    const { admin, state } = makeAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const payload = JSON.stringify({
      id: "evt_hosted_topup_1",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_hosted_1",
          mode: "payment",
          amount_total: 1000,
          payment_status: "paid",
          currency: "aud",
          customer: "cus_hosted_1",
          payment_intent: "pi_hosted_1",
          metadata: {
            user_id: "hosted-webhook-user",
            amount_aud: "10",
            credits: "9999999",
          },
        },
      },
    });

    const response = await POST(webhookRequest(payload));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      received: true,
      status: "processed",
      type: "checkout.session.completed",
    });
    expect(state.grants).toHaveLength(1);
    expect(state.grants[0]).toMatchObject({
      p_user_id: "hosted-webhook-user",
      p_credits: 1000,
      p_kind: "purchase",
      p_idempotency_key: "checkout:cs_hosted_1",
    });
    expect(state.purchases).toEqual([
      expect.objectContaining({
        user_id: "hosted-webhook-user",
        stripe_checkout_session_id: "cs_hosted_1",
        amount_aud: 10,
        credits: 1000,
      }),
    ]);
    expect(state.eventInserts).toBe(1);
    expect(getBalance(serverLedger, "hosted-webhook-user")).toBe(0);

    const duplicate = await POST(webhookRequest(payload));
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toEqual({
      received: true,
      status: "duplicate",
      reason: "event_already_processed",
    });
    expect(state.grants).toHaveLength(1);
    expect(state.purchases).toHaveLength(1);
    expect(state.eventInserts).toBe(1);
  });

  it("upserts subscription state for subscription checkout events", async () => {
    const { admin, state } = makeAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const payload = JSON.stringify({
      id: "evt_hosted_sub_1",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_hosted_sub_1",
          mode: "subscription",
          payment_status: "paid",
          currency: "aud",
          subscription: "sub_hosted_1",
          customer: "cus_hosted_1",
          metadata: { user_id: "hosted-sub-user", plan: "pro", interval: "month" },
        },
      },
    });

    const response = await POST(webhookRequest(payload));
    expect(response.status).toBe(200);
    expect((await response.json()).status).toBe("processed");
    expect(state.subscriptions).toHaveLength(1);
    expect(state.subscriptions[0]).toMatchObject({
      user_id: "hosted-sub-user",
      stripe_subscription_id: "sub_hosted_1",
      plan: "pro",
      status: "active",
      interval: "month",
    });
    expect(state.grants).toHaveLength(1);
    expect(state.grants[0]).toMatchObject({
      p_credits: 2000,
      p_kind: "grant",
      p_idempotency_key: "subscription:sub_hosted_1:initial",
    });
  });

  it("acknowledges events without a user id instead of throwing 500", async () => {
    const { admin, state } = makeAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const payload = JSON.stringify({
      id: "evt_hosted_no_user",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_hosted_no_user",
          mode: "payment",
          payment_status: "paid",
          currency: "aud",
          amount_total: 500,
          metadata: {},
        },
      },
    });

    const response = await POST(webhookRequest(payload));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      received: true,
      status: "ignored",
      reason: "missing_user_id",
    });
    expect(state.events.size).toBe(0);
    expect(state.grants).toHaveLength(0);
  });

  it("returns a generic 500 when persistence fails without leaking details", async () => {
    const { admin } = makeAdmin({ failEventCheck: true });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const payload = JSON.stringify({
      id: "evt_hosted_fail",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_hosted_fail",
          mode: "payment",
          payment_status: "paid",
          currency: "aud",
          amount_total: 500,
          metadata: { user_id: "hosted-fail-user", amount_aud: "5" },
        },
      },
    });

    const response = await POST(webhookRequest(payload));
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.error.code).toBe("internal_error");
    expect(JSON.stringify(data)).not.toContain("raw secret database detail");
  });
});
