import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  handleHostedStripeEvent,
  HostedStoreError,
  isHostedWebhookStoreConfigured,
  type HostedStoreClient,
} from "./hosted-store";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;
const originalEnv: Record<string, string | undefined> = {};

type Row = Record<string, unknown>;
type Write = { row: Row; options?: Row };

type StoreOptions = {
  failEventCheck?: boolean;
  failEventInsert?: { code?: string; message?: string };
  failPurchase?: boolean;
  failSubscription?: boolean;
  failGrant?: boolean;
};

function makeStore(options: StoreOptions = {}) {
  const state = {
    events: new Map<string, Row>(),
    eventInserts: 0,
    purchases: [] as Write[],
    subscriptions: [] as Write[],
    grants: [] as Row[],
    grantKeys: new Set<string>(),
  };

  const tableBase = (table: string) => ({
    select() {
      return {
        eq(_column: string, value: string) {
          return {
            async maybeSingle() {
              if (table !== "subscriptions_events") {
                return { data: null, error: null };
              }
              if (options.failEventCheck) {
                return { data: null, error: { message: "secret detail" } };
              }
              const existing = state.events.get(value);
              return { data: existing ? { id: "row-1" } : null, error: null };
            },
          };
        },
      };
    },
    async insert(row: Row) {
      if (table !== "subscriptions_events") return { error: null };
      if (options.failEventInsert) {
        return { error: options.failEventInsert };
      }
      const id = String(row.stripe_event_id);
      if (state.events.has(id)) return { error: { code: "23505" } };
      state.events.set(id, row);
      state.eventInserts += 1;
      return { error: null };
    },
    async upsert(row: Row, opts?: Row) {
      if (table === "purchases") {
        if (options.failPurchase) {
          return { error: { message: "raw purchase failure" } };
        }
        if (
          opts?.ignoreDuplicates &&
          state.purchases.some(
            (entry) =>
              entry.row.stripe_checkout_session_id ===
              row.stripe_checkout_session_id,
          )
        ) {
          return { error: null };
        }
        state.purchases.push({ row, options: opts });
        return { error: null };
      }
      if (table === "subscriptions") {
        if (options.failSubscription) {
          return { error: { message: "raw subscription failure" } };
        }
        state.subscriptions.push({ row, options: opts });
        return { error: null };
      }
      return { error: null };
    },
  });

  const client: HostedStoreClient = {
    async rpc(fn, args) {
      if (fn !== "credit_ledger_grant") {
        return { data: null, error: { message: "unexpected rpc" } };
      }
      if (options.failGrant) {
        return { data: null, error: { message: "provider secret detail" } };
      }
      const key = String(args.p_idempotency_key);
      if (state.grantKeys.has(key)) {
        return { data: false, error: null };
      }
      state.grantKeys.add(key);
      state.grants.push(args);
      return { data: true, error: null };
    },
    from(table) {
      return tableBase(table) as unknown as ReturnType<HostedStoreClient["from"]>;
    },
  };

  return { client, state };
}

function stripeEvent(
  id: string,
  type: string,
  object: Record<string, unknown>,
): Stripe.Event {
  return {
    id,
    object: "event",
    type,
    data: { object },
  } as unknown as Stripe.Event;
}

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

describe("hosted Stripe webhook persistence", () => {
  it("only reports configured when service-role credentials exist", () => {
    expect(isHostedWebhookStoreConfigured()).toBe(false);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-value";
    expect(isHostedWebhookStoreConfigured()).toBe(true);
  });

  it("records a top-up purchase and grants canonical credits once", async () => {
    const { client, state } = makeStore();
    const event = stripeEvent("evt_topup_1", "checkout.session.completed", {
      id: "cs_1",
      mode: "payment",
      amount_total: 1000,
      payment_status: "paid",
      currency: "aud",
      customer: "cus_1",
      payment_intent: "pi_1",
      metadata: {
        user_id: "user-1",
        amount_aud: "10",
        credits: "9999999",
      },
    });

    const result = await handleHostedStripeEvent(event, { client });
    expect(result.status).toBe("processed");
    expect(state.grants).toHaveLength(1);
    expect(state.grants[0]).toMatchObject({
      p_user_id: "user-1",
      p_credits: 1000,
      p_kind: "purchase",
      p_ref: "checkout:cs_1",
      p_idempotency_key: "checkout:cs_1",
    });

    expect(state.purchases).toHaveLength(1);
    expect(state.purchases[0].row).toMatchObject({
      user_id: "user-1",
      stripe_checkout_session_id: "cs_1",
      stripe_payment_intent_id: "pi_1",
      stripe_customer_id: "cus_1",
      amount_aud: 10,
      credits: 1000,
      status: "paid",
    });
    expect(state.purchases[0].options).toEqual({
      onConflict: "stripe_checkout_session_id",
      ignoreDuplicates: true,
    });
    expect(state.eventInserts).toBe(1);
    expect(state.events.get("evt_topup_1")).toMatchObject({
      stripe_event_id: "evt_topup_1",
      user_id: "user-1",
      type: "checkout.session.completed",
      stripe_customer_id: "cus_1",
    });

    const replay = await handleHostedStripeEvent(event, { client });
    expect(replay).toMatchObject({
      status: "duplicate",
      reason: "event_already_processed",
    });
    expect(state.grants).toHaveLength(1);
    expect(state.purchases).toHaveLength(1);
    expect(state.eventInserts).toBe(1);
  });

  it("upserts subscription state and deduplicates initial checkout + invoice grants", async () => {
    const { client, state } = makeStore();
    const checkout = stripeEvent("evt_sub_checkout", "checkout.session.completed", {
      id: "cs_sub_1",
      mode: "subscription",
      payment_status: "paid",
      currency: "aud",
      subscription: "sub_123",
      customer: "cus_123",
      metadata: { user_id: "user-1", plan: "pro", interval: "year" },
    });

    const first = await handleHostedStripeEvent(checkout, { client });
    expect(first.status).toBe("processed");
    expect(state.subscriptions).toHaveLength(1);
    expect(state.subscriptions[0].row).toMatchObject({
      user_id: "user-1",
      stripe_subscription_id: "sub_123",
      stripe_customer_id: "cus_123",
      plan: "pro",
      status: "active",
      interval: "year",
    });
    expect(state.subscriptions[0].options).toEqual({
      onConflict: "stripe_subscription_id",
    });
    expect(state.grants[0]).toMatchObject({
      p_credits: 2000,
      p_kind: "grant",
      p_idempotency_key: "subscription:sub_123:initial",
    });

    const initialInvoice = stripeEvent("evt_inv_initial", "invoice.paid", {
      id: "in_1",
      customer: "cus_123",
      billing_reason: "subscription_create",
      metadata: null,
      parent: {
        subscription_details: {
          subscription: "sub_123",
          metadata: { user_id: "user-1", plan: "pro" },
        },
      },
      lines: {
        data: [
          {
            price: { recurring: { interval: "year" } },
            period: { start: 1_700_000_000, end: 1_702_592_000 },
          },
        ],
      },
    });

    const duplicateGrant = await handleHostedStripeEvent(initialInvoice, { client });
    expect(duplicateGrant).toMatchObject({
      status: "duplicate",
      reason: "grant_already_applied",
    });
    expect(state.grants).toHaveLength(1);
    expect(state.subscriptions).toHaveLength(2);
    expect(state.subscriptions[1].row).toMatchObject({
      user_id: "user-1",
      stripe_subscription_id: "sub_123",
      plan: "pro",
      status: "active",
      interval: "year",
      current_period_start: new Date(1_700_000_000 * 1000).toISOString(),
      current_period_end: new Date(1_702_592_000 * 1000).toISOString(),
    });

    const renewal = stripeEvent("evt_inv_renewal", "invoice.paid", {
      id: "in_2",
      customer: "cus_123",
      billing_reason: "subscription_cycle",
      metadata: { user_id: "user-1" },
      parent: {
        subscription_details: {
          subscription: "sub_123",
          metadata: { user_id: "user-1" },
        },
      },
    });
    const renewed = await handleHostedStripeEvent(renewal, { client });
    expect(renewed.status).toBe("processed");
    expect(state.grants).toHaveLength(2);
    expect(state.grants[1]).toMatchObject({
      p_credits: 2000,
      p_kind: "grant",
      p_idempotency_key: "invoice:in_2",
    });
  });

  it("updates subscription state on update/delete without minting credits", async () => {
    const { client, state } = makeStore();
    const updated = stripeEvent("evt_sub_updated", "customer.subscription.updated", {
      id: "sub_1",
      customer: "cus_1",
      status: "past_due",
      cancel_at_period_end: true,
      metadata: { user_id: "user-1", plan: "pro", interval: "month" },
      current_period_start: 1_700_000_000,
      current_period_end: 1_702_592_000,
    });

    const result = await handleHostedStripeEvent(updated, { client });
    expect(result).toMatchObject({
      status: "ignored",
      reason: "subscription_state_change_no_credit_change",
    });
    expect(state.grants).toHaveLength(0);
    expect(state.subscriptions).toHaveLength(1);
    expect(state.subscriptions[0].row).toMatchObject({
      user_id: "user-1",
      stripe_subscription_id: "sub_1",
      plan: "pro",
      status: "past_due",
      interval: "month",
      cancel_at_period_end: true,
    });
    expect(state.eventInserts).toBe(1);
  });

  it("ignores invalid subscription checkouts without activating a subscription row", async () => {
    const { client, state } = makeStore();
    for (const [eventId, sessionId, paymentStatus, currency] of [
      ["evt_sub_unpaid_hosted", "cs_sub_unpaid_hosted", "unpaid", "aud"],
      ["evt_sub_currency_hosted", "cs_sub_currency_hosted", "paid", "usd"],
    ] as const) {
      const result = await handleHostedStripeEvent(
        stripeEvent(eventId, "checkout.session.completed", {
          id: sessionId,
          mode: "subscription",
          payment_status: paymentStatus,
          currency,
          subscription: "sub_invalid_hosted",
          metadata: { user_id: "user-1", plan: "pro", interval: "month" },
        }),
        { client },
      );
      expect(result.status).toBe("ignored");
      expect(result.status === "ignored" ? result.reason : "").toBe(
        paymentStatus === "unpaid" ? "payment_not_paid" : "currency_mismatch",
      );
    }
    expect(state.subscriptions).toHaveLength(0);
    expect(state.grants).toHaveLength(0);
    expect(state.eventInserts).toBe(2);
  });

  it("skips events with no resolvable user without persisting or throwing", async () => {
    const { client, state } = makeStore();
    const noUser = stripeEvent("evt_no_user", "checkout.session.completed", {
      id: "cs_x",
      mode: "payment",
      payment_status: "paid",
      currency: "aud",
      amount_total: 500,
      metadata: {},
    });
    const result = await handleHostedStripeEvent(noUser, { client });
    expect(result).toMatchObject({
      status: "ignored",
      reason: "missing_user_id",
    });
    expect(state.events.size).toBe(0);
    expect(state.grants).toHaveLength(0);
    expect(state.purchases).toHaveLength(0);
  });

  it("records ignored unpaid/mismatched top-ups without grants or paid purchases, then grants async success once", async () => {
    const { client, state } = makeStore();
    const unpaid = stripeEvent("evt_hosted_unpaid", "checkout.session.completed", {
      id: "cs_hosted_async",
      mode: "payment",
      payment_status: "unpaid",
      currency: "aud",
      amount_total: 500,
      metadata: { user_id: "user-1", amount_aud: "5" },
    });

    const ignored = await handleHostedStripeEvent(unpaid, { client });
    expect(ignored).toMatchObject({
      status: "ignored",
      reason: "payment_not_paid",
    });
    expect(state.grants).toHaveLength(0);
    expect(state.purchases).toHaveLength(0);
    expect(state.events.get("evt_hosted_unpaid")).toMatchObject({
      stripe_event_id: "evt_hosted_unpaid",
      user_id: "user-1",
    });

    const asyncSucceeded = stripeEvent(
      "evt_hosted_async_succeeded",
      "checkout.session.async_payment_succeeded",
      {
        id: "cs_hosted_async",
        mode: "payment",
        payment_status: "paid",
        currency: "aud",
        amount_total: 500,
        customer: "cus_async",
        payment_intent: "pi_async",
        metadata: { user_id: "user-1", amount_aud: "5" },
      },
    );
    const granted = await handleHostedStripeEvent(asyncSucceeded, { client });
    expect(granted.status).toBe("processed");
    expect(state.grants).toHaveLength(1);
    expect(state.grants[0]).toMatchObject({
      p_credits: 500,
      p_kind: "purchase",
      p_idempotency_key: "checkout:cs_hosted_async",
    });
    expect(state.purchases).toHaveLength(1);
    expect(state.purchases[0].row).toMatchObject({
      stripe_checkout_session_id: "cs_hosted_async",
      amount_aud: 5,
      credits: 500,
      status: "paid",
    });

    expect(
      await handleHostedStripeEvent(asyncSucceeded, { client }),
    ).toMatchObject({
      status: "duplicate",
      reason: "event_already_processed",
    });
    expect(state.grants).toHaveLength(1);
    expect(state.purchases).toHaveLength(1);

    const completedPaid = stripeEvent(
      "evt_hosted_completed_after",
      "checkout.session.completed",
      {
        id: "cs_hosted_async",
        mode: "payment",
        payment_status: "paid",
        currency: "aud",
        amount_total: 500,
        customer: "cus_async",
        payment_intent: "pi_async",
        metadata: { user_id: "user-1", amount_aud: "5" },
      },
    );
    expect(
      await handleHostedStripeEvent(completedPaid, { client }),
    ).toMatchObject({
      status: "duplicate",
      reason: "grant_already_applied",
    });
    expect(state.grants).toHaveLength(1);
    expect(state.purchases).toHaveLength(1);
  });

  it("rejects hosted top-up metadata that disagrees with amount_total", async () => {
    const { client, state } = makeStore();
    const lying = stripeEvent("evt_hosted_lying", "checkout.session.completed", {
      id: "cs_hosted_lying",
      mode: "payment",
      payment_status: "paid",
      currency: "aud",
      amount_total: 500,
      metadata: { user_id: "user-1", amount_aud: "10", credits: "999999" },
    });
    const result = await handleHostedStripeEvent(lying, { client });
    expect(result).toMatchObject({
      status: "ignored",
      reason: "amount_mismatch",
    });
    expect(state.grants).toHaveLength(0);
    expect(state.purchases).toHaveLength(0);
    expect(state.events.size).toBe(1);
  });

  it("maps persistence errors to clear typed errors without leaking details", async () => {
    const event = stripeEvent("evt_err", "checkout.session.completed", {
      id: "cs_err",
      mode: "payment",
      payment_status: "paid",
      currency: "aud",
      amount_total: 500,
      metadata: { user_id: "user-1", amount_aud: "5" },
    });

    const grantFailure = makeStore({ failGrant: true });
    await expect(
      handleHostedStripeEvent(event, { client: grantFailure.client }),
    ).rejects.toThrow("Could not grant credits for the event.");

    const purchaseFailure = makeStore({ failPurchase: true });
    await expect(
      handleHostedStripeEvent(event, { client: purchaseFailure.client }),
    ).rejects.toThrow("Could not record the purchase.");

    const eventFailure = makeStore({
      failEventInsert: { message: "raw database detail" },
    });
    await expect(
      handleHostedStripeEvent(event, { client: eventFailure.client }),
    ).rejects.toThrow("Could not persist the event.");

    const uniqueRace = makeStore({
      failEventInsert: { code: "23505" },
    });
    await expect(
      handleHostedStripeEvent(event, { client: uniqueRace.client }),
    ).resolves.toMatchObject({
      status: "duplicate",
      reason: "event_already_processed",
    });

    const checkFailure = makeStore({ failEventCheck: true });
    await expect(
      handleHostedStripeEvent(event, { client: checkFailure.client }),
    ).rejects.toBeInstanceOf(HostedStoreError);
    await expect(
      handleHostedStripeEvent(event, { client: checkFailure.client }),
    ).rejects.toThrow("Could not check event idempotency.");
  });
});
