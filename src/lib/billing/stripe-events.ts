import type Stripe from "stripe";

import { grantCredits, serverLedger, type CreditLedger } from "./ledger";
import { getTopUpPack, SUBSCRIPTION_CREDITS_MONTHLY } from "./plans";

/**
 * Pure-ish Stripe event handling for the webhook route.
 *
 * Only verified Stripe events reach here. Credits are granted from canonical
 * plan/pack values — never from a client-supplied number or an unvalidated
 * metadata field. Idempotency tracks both Stripe event ids and business grant
 * keys (e.g. subscription:<id>:initial) so out-of-order deliveries and
 * retries cannot double-mint.
 */

export type ParsedGrant = {
  userId: string;
  credits: number;
  kind: "grant" | "purchase";
  ref: string;
  grantKey: string;
};

export type StripeEventResult =
  | {
      status: "processed";
      eventId: string;
      type: string;
      grant: ParsedGrant;
    }
  | {
      status: "duplicate";
      eventId: string;
      type: string;
      reason: string;
    }
  | {
      status: "ignored";
      eventId: string;
      type: string;
      reason: string;
    };

export type StripeEventStore = {
  hasEvent(eventId: string): boolean;
  hasGrantKey(grantKey: string): boolean;
  record(
    event: Stripe.Event,
    grant: ParsedGrant | null,
    outcome: "processed" | "ignored",
  ): void;
};

const MAX_SEEN = 2000;

class InMemoryStripeEventStore implements StripeEventStore {
  private readonly events = new Set<string>();
  private readonly grantKeys = new Set<string>();

  hasEvent(eventId: string): boolean {
    return this.events.has(eventId);
  }

  hasGrantKey(grantKey: string): boolean {
    return this.grantKeys.has(grantKey);
  }

  record(event: Stripe.Event, grant: ParsedGrant | null): void {
    this.events.add(event.id);
    if (grant) this.grantKeys.add(grant.grantKey);
    if (this.events.size > MAX_SEEN) {
      const oldest = this.events.values().next().value;
      if (oldest) this.events.delete(oldest);
    }
    if (this.grantKeys.size > MAX_SEEN) {
      const oldest = this.grantKeys.values().next().value;
      if (oldest) this.grantKeys.delete(oldest);
    }
  }

  reset(): void {
    this.events.clear();
    this.grantKeys.clear();
  }
}

const globalStore = globalThis as typeof globalThis & {
  __mananStripeEventStore?: InMemoryStripeEventStore;
};

export const stripeEventStore: InMemoryStripeEventStore =
  globalStore.__mananStripeEventStore ?? new InMemoryStripeEventStore();
globalStore.__mananStripeEventStore = stripeEventStore;

export function __resetStripeEventStateForTests(): void {
  stripeEventStore.reset();
}

type Metadata = Record<string, unknown> | null | undefined;

function readMetadata(metadata: Metadata, key: string): string | null {
  if (!metadata) return null;
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function subscriptionIdOf(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id?: unknown }).id;
    return typeof id === "string" && id.trim() ? id.trim() : null;
  }
  return null;
}

type ExtractedGrant =
  | { grant: ParsedGrant }
  | { skip: string };

function sessionCurrency(session: Stripe.Checkout.Session): string | null {
  if (typeof session.currency !== "string") return null;
  const trimmed = session.currency.trim().toLowerCase();
  return trimmed ? trimmed : null;
}

type CanonicalTopUp =
  | { grantPack: NonNullable<ReturnType<typeof getTopUpPack>> }
  | { skip: string };

/**
 * Resolve a payment-mode top-up from Stripe's canonical amount_total and
 * currency. Metadata amount_aud may only confirm the pack identified by
 * amount_total; mismatches or unknown amounts never mint credits.
 */
function resolveCanonicalTopUpPack(
  session: Stripe.Checkout.Session,
): CanonicalTopUp {
  if (session.payment_status !== "paid") {
    return { skip: "payment_not_paid" };
  }
  if (sessionCurrency(session) !== "aud") {
    return { skip: "currency_mismatch" };
  }
  const amountTotal = session.amount_total;
  if (
    typeof amountTotal !== "number" ||
    !Number.isFinite(amountTotal) ||
    !Number.isInteger(amountTotal) ||
    amountTotal <= 0
  ) {
    return { skip: "amount_mismatch" };
  }
  const pack = getTopUpPack(amountTotal / 100);
  if (!pack || pack.amountAud * 100 !== amountTotal) {
    return { skip: "amount_mismatch" };
  }
  const metadataAmount = readMetadata(session.metadata as Metadata, "amount_aud");
  if (metadataAmount !== null) {
    const parsed = Number(metadataAmount);
    if (!Number.isFinite(parsed) || parsed !== pack.amountAud) {
      return { skip: "amount_mismatch" };
    }
  }
  return { grantPack: pack };
}

function validateSubscriptionCheckout(
  session: Stripe.Checkout.Session,
): { skip: string } | null {
  if (
    session.payment_status !== "paid" &&
    session.payment_status !== "no_payment_required"
  ) {
    return { skip: "payment_not_paid" };
  }
  const currency = sessionCurrency(session);
  if (currency !== null && currency !== "aud") {
    return { skip: "currency_mismatch" };
  }
  return null;
}

/**
 * Map a verified Stripe event to a credit grant (or a documented skip).
 * Exported for route tests and auditability.
 */
export function extractGrantFromStripeEvent(event: Stripe.Event): ExtractedGrant {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId =
        readMetadata(session.metadata as Metadata, "user_id") ??
        (typeof session.client_reference_id === "string"
          ? session.client_reference_id
          : null);
      if (!userId) return { skip: "missing_user_id" };

      if (session.mode === "payment") {
        const resolved = resolveCanonicalTopUpPack(session);
        if ("skip" in resolved) return resolved;
        const grantKey = `checkout:${session.id}`;
        return {
          grant: {
            userId,
            credits: resolved.grantPack.credits,
            kind: "purchase",
            ref: grantKey,
            grantKey,
          },
        };
      }

      if (
        event.type === "checkout.session.completed" &&
        session.mode === "subscription"
      ) {
        const paymentCheck = validateSubscriptionCheckout(session);
        if (paymentCheck) return paymentCheck;
        const plan = readMetadata(session.metadata as Metadata, "plan");
        if (plan && plan !== "pro") return { skip: "unsupported_plan" };
        const subId = subscriptionIdOf(session.subscription);
        const grantKey = subId
          ? `subscription:${subId}:initial`
          : `checkout:${session.id}`;
        return {
          grant: {
            userId,
            credits: SUBSCRIPTION_CREDITS_MONTHLY,
            kind: "grant",
            ref: grantKey,
            grantKey,
          },
        };
      }

      return { skip: "unsupported_checkout_mode" };
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      if (invoice.billing_reason === "subscription_create") {
        // Already granted by checkout.session.completed (same grant key),
        // unless this arrives first — in which case this grants once.
        const subDetails = invoice.parent?.subscription_details;
        const metadata =
          (subDetails?.metadata as Metadata) ?? (invoice.metadata as Metadata);
        const userId = readMetadata(metadata, "user_id");
        if (!userId) return { skip: "missing_user_id" };
        const subId = subscriptionIdOf(subDetails?.subscription);
        const grantKey = subId
          ? `subscription:${subId}:initial`
          : `invoice:${invoice.id}`;
        return {
          grant: {
            userId,
            credits: SUBSCRIPTION_CREDITS_MONTHLY,
            kind: "grant",
            ref: grantKey,
            grantKey,
          },
        };
      }

      if (invoice.billing_reason === "subscription_cycle") {
        const metadata =
          (invoice.parent?.subscription_details?.metadata as Metadata) ??
          (invoice.metadata as Metadata);
        const userId = readMetadata(metadata, "user_id");
        if (!userId) return { skip: "missing_user_id" };
        const grantKey = `invoice:${invoice.id}`;
        return {
          grant: {
            userId,
            credits: SUBSCRIPTION_CREDITS_MONTHLY,
            kind: "grant",
            ref: grantKey,
            grantKey,
          },
        };
      }

      return { skip: "unsupported_billing_reason" };
    }

    // Subscription state changes are recorded by the webhook but must never
    // mint credits on update/delete (that would be a replay/double-grant risk).
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return { skip: "subscription_state_change_no_credit_change" };

    default:
      return { skip: "unhandled_event_type" };
  }
}

export type ApplyStripeEventOptions = {
  ledger?: CreditLedger;
  store?: StripeEventStore;
};

/**
 * Apply one verified Stripe event to the ledger, idempotently.
 * Returns the outcome for the route to report (never includes secrets/PII).
 */
export function applyStripeEvent(
  event: Stripe.Event,
  options: ApplyStripeEventOptions = {},
): StripeEventResult {
  const ledger = options.ledger ?? serverLedger;
  const store = options.store ?? stripeEventStore;

  if (store.hasEvent(event.id)) {
    return {
      status: "duplicate",
      eventId: event.id,
      type: event.type,
      reason: "event_already_processed",
    };
  }

  const extracted = extractGrantFromStripeEvent(event);

  if ("skip" in extracted) {
    store.record(event, null, "ignored");
    return {
      status: "ignored",
      eventId: event.id,
      type: event.type,
      reason: extracted.skip,
    };
  }

  const grant = extracted.grant;
  if (store.hasGrantKey(grant.grantKey)) {
    store.record(event, null, "ignored");
    return {
      status: "duplicate",
      eventId: event.id,
      type: event.type,
      reason: "grant_already_applied",
    };
  }

  grantCredits(ledger, {
    userId: grant.userId,
    credits: grant.credits,
    kind: grant.kind,
    ref: grant.ref,
  });
  store.record(event, grant, "processed");

  return {
    status: "processed",
    eventId: event.id,
    type: event.type,
    grant,
  };
}
