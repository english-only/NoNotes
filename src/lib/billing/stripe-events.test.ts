import type Stripe from "stripe";
import { describe, expect, it } from "vitest";

import { createLedger, getBalance } from "./ledger";
import { SUBSCRIPTION_CREDITS_MONTHLY } from "./plans";
import {
  applyStripeEvent,
  extractGrantFromStripeEvent,
  type StripeEventStore,
} from "./stripe-events";

function event(id: string, type: string, object: Record<string, unknown>): Stripe.Event {
  return {
    id,
    object: "event",
    type,
    data: { object },
  } as unknown as Stripe.Event;
}

function memoryStore(): StripeEventStore & { reset: () => void } {
  const events = new Set<string>();
  const grantKeys = new Set<string>();
  return {
    hasEvent: (id) => events.has(id),
    hasGrantKey: (key) => grantKeys.has(key),
    record: (_event, grant) => {
      events.add(_event.id);
      if (grant) grantKeys.add(grant.grantKey);
    },
    reset: () => {
      events.clear();
      grantKeys.clear();
    },
  };
}

describe("Stripe event handling", () => {
  it("grants canonical top-up credits on checkout.session.completed (payment)", () => {
    const ledger = createLedger();
    const store = memoryStore();
    const checkout = event("evt_topup_1", "checkout.session.completed", {
      id: "cs_1",
      mode: "payment",
      payment_status: "paid",
      currency: "aud",
      amount_total: 500,
      metadata: {
        user_id: "u1",
        amount_aud: "5",
        credits: "999999", // tampered metadata must be ignored
      },
    });

    const result = applyStripeEvent(checkout, { ledger, store });
    expect(result.status).toBe("processed");
    expect(getBalance(ledger, "u1")).toBe(500);
    if (result.status === "processed") {
      expect(result.grant.kind).toBe("purchase");
      expect(result.grant.credits).toBe(500);
      expect(result.grant.grantKey).toBe("checkout:cs_1");
    }

    // Duplicate event is a no-op.
    expect(applyStripeEvent(checkout, { ledger, store }).status).toBe("duplicate");
    expect(getBalance(ledger, "u1")).toBe(500);
  });

  it("never grants unpaid, wrong-currency or mismatched-amount top-ups", () => {
    const ledger = createLedger();
    const store = memoryStore();
    const baseSession = {
      id: "cs_invalid",
      mode: "payment",
      payment_status: "paid",
      currency: "aud",
      amount_total: 500,
      metadata: { user_id: "u1", amount_aud: "5" },
    };
    const cases: Array<[string, Record<string, unknown>, string]> = [
      [
        "evt_unpaid",
        { ...baseSession, payment_status: "unpaid" },
        "payment_not_paid",
      ],
      [
        "evt_currency",
        { ...baseSession, currency: "usd" },
        "currency_mismatch",
      ],
      [
        "evt_amount_unknown",
        { ...baseSession, amount_total: 200, metadata: { user_id: "u1", amount_aud: "2" } },
        "amount_mismatch",
      ],
      [
        "evt_amount_lying_meta",
        { ...baseSession, metadata: { user_id: "u1", amount_aud: "10" } },
        "amount_mismatch",
      ],
      [
        "evt_amount_missing",
        { ...baseSession, amount_total: undefined },
        "amount_mismatch",
      ],
    ];

    for (const [eventId, session, reason] of cases) {
      const result = applyStripeEvent(
        event(eventId, "checkout.session.completed", session),
        { ledger, store },
      );
      expect(result).toMatchObject({ status: "ignored", reason });
    }
    expect(getBalance(ledger, "u1")).toBe(0);
    expect(ledger.entries).toHaveLength(0);
  });

  it("grants async_payment_succeeded with the same grant key as completed, even after an unpaid completed event", () => {
    const ledger = createLedger();
    const store = memoryStore();
    const session = {
      id: "cs_async_1",
      mode: "payment",
      payment_status: "unpaid",
      currency: "aud",
      amount_total: 500,
      metadata: { user_id: "u1", amount_aud: "5" },
    };

    const completed = applyStripeEvent(
      event("evt_async_completed_unpaid", "checkout.session.completed", session),
      { ledger, store },
    );
    expect(completed).toMatchObject({
      status: "ignored",
      reason: "payment_not_paid",
    });
    expect(getBalance(ledger, "u1")).toBe(0);

    const asyncSucceeded = event(
      "evt_async_succeeded_1",
      "checkout.session.async_payment_succeeded",
      { ...session, payment_status: "paid" },
    );
    const granted = applyStripeEvent(asyncSucceeded, { ledger, store });
    expect(granted.status).toBe("processed");
    if (granted.status === "processed") {
      expect(granted.grant).toMatchObject({
        credits: 500,
        kind: "purchase",
        grantKey: "checkout:cs_async_1",
      });
    }
    expect(getBalance(ledger, "u1")).toBe(500);

    // Replaying the same async event is a duplicate; a later completed event
    // with the same checkout session shares the grant key and cannot re-mint.
    expect(
      applyStripeEvent(asyncSucceeded, { ledger, store }).status,
    ).toBe("duplicate");
    const completedAfterPaid = applyStripeEvent(
      event("evt_async_completed_after_paid", "checkout.session.completed", {
        ...session,
        payment_status: "paid",
      }),
      { ledger, store },
    );
    expect(completedAfterPaid).toMatchObject({
      status: "duplicate",
      reason: "grant_already_applied",
    });
    expect(getBalance(ledger, "u1")).toBe(500);
  });

  it("grants once when a paid completed event is followed by async_payment_succeeded", () => {
    const ledger = createLedger();
    const store = memoryStore();
    const session = {
      id: "cs_async_2",
      mode: "payment",
      payment_status: "paid",
      currency: "aud",
      amount_total: 500,
      metadata: { user_id: "u1", amount_aud: "5" },
    };
    expect(
      applyStripeEvent(
        event("evt_paid_completed_2", "checkout.session.completed", session),
        { ledger, store },
      ).status,
    ).toBe("processed");
    expect(
      applyStripeEvent(
        event(
          "evt_async_after_paid_2",
          "checkout.session.async_payment_succeeded",
          session,
        ),
        { ledger, store },
      ),
    ).toMatchObject({ status: "duplicate", reason: "grant_already_applied" });
    expect(getBalance(ledger, "u1")).toBe(500);
    expect(ledger.entries).toHaveLength(1);
  });

  it("grants subscription credits once across checkout + initial invoice events", () => {
    const ledger = createLedger();
    const store = memoryStore();

    const checkout = event("evt_sub_checkout", "checkout.session.completed", {
      id: "cs_sub_1",
      mode: "subscription",
      payment_status: "paid",
      currency: "aud",
      subscription: "sub_123",
      metadata: { user_id: "u1", plan: "pro", interval: "month" },
    });
    const invoice = event("evt_invoice_create", "invoice.paid", {
      id: "in_1",
      billing_reason: "subscription_create",
      metadata: null,
      parent: {
        subscription_details: {
          subscription: "sub_123",
          metadata: { user_id: "u1", plan: "pro" },
        },
      },
    });

    expect(applyStripeEvent(checkout, { ledger, store }).status).toBe("processed");
    expect(getBalance(ledger, "u1")).toBe(SUBSCRIPTION_CREDITS_MONTHLY);

    const second = applyStripeEvent(invoice, { ledger, store });
    expect(second.status).toBe("duplicate");
    expect(getBalance(ledger, "u1")).toBe(SUBSCRIPTION_CREDITS_MONTHLY);
  });

  it("validates subscription checkout payment status and currency when present", () => {
    const ledger = createLedger();
    const store = memoryStore();

    const trial = applyStripeEvent(
      event("evt_sub_trial", "checkout.session.completed", {
        id: "cs_sub_trial",
        mode: "subscription",
        payment_status: "no_payment_required",
        subscription: "sub_trial",
        metadata: { user_id: "u_trial", plan: "pro", interval: "month" },
      }),
      { ledger, store },
    );
    expect(trial.status).toBe("processed");
    expect(getBalance(ledger, "u_trial")).toBe(SUBSCRIPTION_CREDITS_MONTHLY);

    const unpaid = applyStripeEvent(
      event("evt_sub_unpaid", "checkout.session.completed", {
        id: "cs_sub_unpaid",
        mode: "subscription",
        payment_status: "unpaid",
        currency: "aud",
        subscription: "sub_unpaid",
        metadata: { user_id: "u_bad", plan: "pro", interval: "month" },
      }),
      { ledger, store },
    );
    expect(unpaid).toMatchObject({
      status: "ignored",
      reason: "payment_not_paid",
    });

    const wrongCurrency = applyStripeEvent(
      event("evt_sub_currency", "checkout.session.completed", {
        id: "cs_sub_currency",
        mode: "subscription",
        payment_status: "paid",
        currency: "usd",
        subscription: "sub_currency",
        metadata: { user_id: "u_bad", plan: "pro", interval: "month" },
      }),
      { ledger, store },
    );
    expect(wrongCurrency).toMatchObject({
      status: "ignored",
      reason: "currency_mismatch",
    });
    expect(getBalance(ledger, "u_bad")).toBe(0);
  });

  it("grants on renewal invoice.paid subscription_cycle events", () => {
    const ledger = createLedger();
    const store = memoryStore();
    const renewal = event("evt_invoice_cycle", "invoice.paid", {
      id: "in_2",
      billing_reason: "subscription_cycle",
      metadata: { user_id: "u2" },
      parent: {
        subscription_details: {
          subscription: "sub_456",
          metadata: { user_id: "u2" },
        },
      },
    });

    const result = applyStripeEvent(renewal, { ledger, store });
    expect(result.status).toBe("processed");
    expect(getBalance(ledger, "u2")).toBe(SUBSCRIPTION_CREDITS_MONTHLY);
    expect(
      applyStripeEvent(
        event("evt_invoice_cycle_dup", "invoice.paid", {
          id: "in_2",
          billing_reason: "subscription_cycle",
          metadata: { user_id: "u2" },
        }),
        { ledger, store },
      ).status,
    ).toBe("duplicate");
    expect(getBalance(ledger, "u2")).toBe(SUBSCRIPTION_CREDITS_MONTHLY);
  });

  it("never grants on subscription update/delete or unknown events", () => {
    const ledger = createLedger();
    const store = memoryStore();

    const updated = event("evt_sub_update", "customer.subscription.updated", {
      id: "sub_1",
      metadata: { user_id: "u1" },
    });
    const deleted = event("evt_sub_delete", "customer.subscription.deleted", {
      id: "sub_1",
      metadata: { user_id: "u1" },
    });
    const unknown = event("evt_other", "charge.refunded", {});

    expect(applyStripeEvent(updated, { ledger, store }).status).toBe("ignored");
    expect(applyStripeEvent(deleted, { ledger, store }).status).toBe("ignored");
    expect(applyStripeEvent(unknown, { ledger, store }).status).toBe("ignored");
    expect(getBalance(ledger, "u1")).toBe(0);
    expect(ledger.entries).toHaveLength(0);
  });

  it("ignores malformed/unsupported checkout events without minting credits", () => {
    const ledger = createLedger();
    const store = memoryStore();

    const cases = [
      event("evt_no_user", "checkout.session.completed", {
        id: "cs_x",
        mode: "payment",
        payment_status: "paid",
        currency: "aud",
        amount_total: 500,
        metadata: {},
      }),
      event("evt_bad_amount", "checkout.session.completed", {
        id: "cs_y",
        mode: "payment",
        payment_status: "paid",
        currency: "aud",
        amount_total: 200,
        metadata: { user_id: "u1", amount_aud: "2" },
      }),
      event("evt_bad_plan", "checkout.session.completed", {
        id: "cs_z",
        mode: "subscription",
        payment_status: "paid",
        currency: "aud",
        subscription: "sub_x",
        metadata: { user_id: "u1", plan: "free" },
      }),
    ];

    for (const item of cases) {
      expect(applyStripeEvent(item, { ledger, store }).status).toBe("ignored");
    }
    expect(getBalance(ledger, "u1")).toBe(0);
  });

  it("extractGrantFromStripeEvent returns documented skip reasons", () => {
    const extraction = extractGrantFromStripeEvent(
      event("evt_no_meta", "invoice.paid", {
        id: "in_x",
        billing_reason: "subscription_cycle",
        metadata: null,
        parent: null,
      }),
    );
    expect(extraction).toEqual({ skip: "missing_user_id" });
    expect(
      extractGrantFromStripeEvent(
        event("evt_async_unpaid", "checkout.session.async_payment_succeeded", {
          id: "cs_async_unpaid",
          mode: "payment",
          payment_status: "unpaid",
          currency: "aud",
          amount_total: 500,
          metadata: { user_id: "u1", amount_aud: "5" },
        }),
      ),
    ).toEqual({ skip: "payment_not_paid" });
  });
});
