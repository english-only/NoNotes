/**
 * Durable hosted Stripe webhook persistence (SPEC §15.1, §17.4).
 *
 * When Supabase service-role credentials are configured, verified Stripe
 * events are recorded in `subscriptions_events` (unique stripe_event_id),
 * purchases in `purchases` (conflict-safe on checkout session id), subscription
 * state in `subscriptions`, and credits granted through the append-only
 * `credit_ledger_grant` RPC keyed by the canonical grant key.
 *
 * Only verified event data reaches here. Credit amounts come from canonical
 * plan/pack tables, never from metadata or client-supplied values.
 */

import type Stripe from "stripe";

import { getSupabaseServiceRoleConfig } from "@/lib/auth/config";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";

import {
  hostedGrantCredits,
  type HostedLedgerClient,
} from "./hosted-ledger";
import { TOP_UP_CREDITS_PER_AUD } from "./plans";
import {
  extractGrantFromStripeEvent,
  type ParsedGrant,
  type StripeEventResult,
} from "./stripe-events";

type SupabaseError = { code?: string; message?: string } | string | null | undefined;

type Result<T = unknown> = { data: T; error: SupabaseError };

type EventSelectBuilder = {
  eq(column: string, value: string): {
    maybeSingle(): PromiseLike<Result<unknown>>;
  };
};

type WriteResult = PromiseLike<{ error: SupabaseError }>;

type HostedTableBuilder = {
  select(columns: string): EventSelectBuilder;
  insert(row: Record<string, unknown>): WriteResult;
  upsert(
    row: Record<string, unknown>,
    options?: Record<string, unknown>,
  ): WriteResult;
};

/** Minimal Supabase-like surface for the hosted webhook store. */
export interface HostedStoreClient extends HostedLedgerClient {
  from(table: string): HostedTableBuilder;
}

export class HostedStoreError extends Error {
  readonly code = "hosted_store_unavailable" as const;

  constructor(message: string) {
    super(message);
    this.name = "HostedStoreError";
  }
}

export type HostedStripeEventOptions = {
  client?: HostedStoreClient;
};

/** True when the server has Supabase URL + service-role credentials. */
export function isHostedWebhookStoreConfigured(): boolean {
  return getSupabaseServiceRoleConfig() !== null;
}

function resolveClient(options: HostedStripeEventOptions | undefined): HostedStoreClient {
  if (options?.client) return options.client;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    throw new HostedStoreError("Hosted webhook persistence is not configured.");
  }
  return admin as unknown as HostedStoreClient;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function idOf(value: unknown): string | null {
  if (typeof value === "string") return nonEmptyString(value);
  const rec = record(value);
  return rec ? nonEmptyString(rec.id) : null;
}

function readMetadata(metadata: unknown, key: string): string | null {
  const rec = record(metadata);
  return rec ? nonEmptyString(rec[key]) : null;
}

function normalizeInterval(value: unknown): "month" | "year" | null {
  const normalized = nonEmptyString(value)?.toLowerCase();
  return normalized === "month" || normalized === "year" ? normalized : null;
}

function normalizeStatus(value: unknown, fallback: string): string {
  const normalized = nonEmptyString(value)?.toLowerCase();
  return normalized ?? fallback;
}

function isoFromUnix(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  const date = new Date(value * 1000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function recurringIntervalFrom(value: unknown): "month" | "year" | null {
  const rec = record(value);
  if (!rec) return null;
  const direct = normalizeInterval(rec.interval);
  if (direct) return direct;
  const price = record(rec.price);
  const recurring = price ? record(price.recurring) : null;
  const fromPrice = normalizeInterval(recurring?.interval);
  if (fromPrice) return fromPrice;
  const plan = record(rec.plan);
  const fromPlan = normalizeInterval(plan?.interval);
  if (fromPlan) return fromPlan;

  const items = record(rec.items);
  if (items && Array.isArray(items.data) && items.data.length > 0) {
    const item = record(items.data[0]);
    const fromItem = recurringIntervalFrom(item);
    if (fromItem) return fromItem;
  }
  const lines = record(rec.lines);
  if (lines && Array.isArray(lines.data) && lines.data.length > 0) {
    const line = record(lines.data[0]);
    const fromLine = recurringIntervalFrom(line);
    if (fromLine) return fromLine;
  }
  return null;
}

function periodFrom(value: unknown): { start: string | null; end: string | null } {
  const rec = record(value);
  if (!rec) return { start: null, end: null };
  let start =
    isoFromUnix(rec.current_period_start) ?? isoFromUnix(rec.period_start);
  let end = isoFromUnix(rec.current_period_end) ?? isoFromUnix(rec.period_end);

  if (!start || !end) {
    const items = record(rec.items);
    const item =
      items && Array.isArray(items.data) ? record(items.data[0]) : null;
    if (item) {
      start ??= isoFromUnix(item.current_period_start);
      end ??= isoFromUnix(item.current_period_end);
    }
    const lines = record(rec.lines);
    const line =
      lines && Array.isArray(lines.data) ? record(lines.data[0]) : null;
    const linePeriod = line ? record(line.period) : null;
    if (linePeriod) {
      start ??= isoFromUnix(linePeriod.start);
      end ??= isoFromUnix(linePeriod.end);
    }
  }
  return { start, end };
}

type SubscriptionUpdate = {
  subscriptionId: string;
  customerId: string | null;
  status: string;
  interval: "month" | "year" | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd?: boolean;
};

type EventAnalysis = {
  userId: string | null;
  customerId: string | null;
  subscriptionId: string | null;
  subscriptionUpdate: SubscriptionUpdate | null;
};

function analyzeStripeEvent(event: Stripe.Event): EventAnalysis {
  const object = record(event.data?.object);
  if (!object) {
    return {
      userId: null,
      customerId: null,
      subscriptionId: null,
      subscriptionUpdate: null,
    };
  }

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const metadata = record(object.metadata);
    const userId =
      readMetadata(metadata, "user_id") ??
      nonEmptyString(object.client_reference_id);
    const customerId = idOf(object.customer);
    const subscriptionId = idOf(object.subscription);
    const planMeta = readMetadata(metadata, "plan");
    const mode = nonEmptyString(object.mode);
    const paymentStatus = nonEmptyString(object.payment_status)?.toLowerCase();
    const currency = nonEmptyString(object.currency)?.toLowerCase();
    const validPayment =
      (paymentStatus === "paid" || paymentStatus === "no_payment_required") &&
      (currency === undefined || currency === "aud");
    const validSubscription =
      event.type === "checkout.session.completed" &&
      mode === "subscription" &&
      userId !== null &&
      subscriptionId !== null &&
      (planMeta === null || planMeta === "pro") &&
      validPayment;

    return {
      userId,
      customerId,
      subscriptionId,
      subscriptionUpdate: validSubscription
        ? {
            subscriptionId,
            customerId,
            status: "active",
            interval: normalizeInterval(readMetadata(metadata, "interval")),
            currentPeriodStart: null,
            currentPeriodEnd: null,
          }
        : null,
    };
  }

  if (event.type === "invoice.paid") {
    const parent = record(object.parent);
    const details = record(parent?.subscription_details);
    const metadata = record(details?.metadata) ?? record(object.metadata);
    const userId = readMetadata(metadata, "user_id");
    const customerId = idOf(object.customer);
    const subscriptionId =
      idOf(details?.subscription) ?? idOf(object.subscription);

    if (!userId || !subscriptionId) {
      return { userId, customerId, subscriptionId, subscriptionUpdate: null };
    }
    const interval =
      normalizeInterval(readMetadata(metadata, "interval")) ??
      recurringIntervalFrom(object);
    const period = periodFrom(object);
    return {
      userId,
      customerId,
      subscriptionId,
      subscriptionUpdate: {
        subscriptionId,
        customerId,
        status: "active",
        interval,
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
      },
    };
  }

  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const metadata = record(object.metadata);
    const userId = readMetadata(metadata, "user_id");
    const customerId = idOf(object.customer);
    const subscriptionId = idOf(object.id);
    if (!userId || !subscriptionId) {
      return { userId, customerId, subscriptionId, subscriptionUpdate: null };
    }
    const period = periodFrom(object);
    return {
      userId,
      customerId,
      subscriptionId,
      subscriptionUpdate: {
        subscriptionId,
        customerId,
        status:
          event.type === "customer.subscription.deleted"
            ? "canceled"
            : normalizeStatus(object.status, "active"),
        interval:
          recurringIntervalFrom(object) ??
          normalizeInterval(readMetadata(metadata, "interval")),
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
        ...(typeof object.cancel_at_period_end === "boolean"
          ? { cancelAtPeriodEnd: object.cancel_at_period_end }
          : {}),
      },
    };
  }

  return {
    userId: null,
    customerId: null,
    subscriptionId: null,
    subscriptionUpdate: null,
  };
}

function isUniqueViolation(error: SupabaseError): boolean {
  if (!error) return false;
  if (typeof error === "string") {
    return /duplicate key|unique constraint/i.test(error);
  }
  if (error.code === "23505") return true;
  return /duplicate key|unique constraint/i.test(error.message ?? "");
}

function eventRow(
  event: Stripe.Event,
  analysis: EventAnalysis,
): Record<string, unknown> {
  return {
    stripe_event_id: event.id,
    user_id: analysis.userId,
    type: event.type,
    stripe_customer_id: analysis.customerId,
    stripe_subscription_id: analysis.subscriptionId,
  };
}

async function recordPurchase(
  client: HostedStoreClient,
  event: Stripe.Event,
  grant: ParsedGrant,
): Promise<void> {
  const session = record(event.data?.object);
  const sessionId = session ? nonEmptyString(session.id) : null;
  if (!session || !sessionId) {
    throw new HostedStoreError("Could not record the purchase.");
  }
  const amountAud = grant.credits / TOP_UP_CREDITS_PER_AUD;
  if (!Number.isFinite(amountAud) || amountAud < 0) {
    throw new HostedStoreError("Could not record the purchase.");
  }
  try {
    const { error } = await client.from("purchases").upsert(
      {
        user_id: grant.userId,
        stripe_checkout_session_id: sessionId,
        stripe_payment_intent_id: idOf(session.payment_intent),
        stripe_customer_id: idOf(session.customer),
        amount_aud: amountAud,
        credits: grant.credits,
        status:
          nonEmptyString(session.payment_status) === "unpaid"
            ? "unpaid"
            : "paid",
      },
      { onConflict: "stripe_checkout_session_id", ignoreDuplicates: true },
    );
    if (error) throw new HostedStoreError("Could not record the purchase.");
  } catch (error) {
    if (error instanceof HostedStoreError) throw error;
    throw new HostedStoreError("Could not record the purchase.");
  }
}

async function upsertSubscription(
  client: HostedStoreClient,
  userId: string,
  update: SubscriptionUpdate,
): Promise<void> {
  const row: Record<string, unknown> = {
    user_id: userId,
    stripe_subscription_id: update.subscriptionId,
    plan: "pro",
    status: update.status,
  };
  if (update.customerId) row.stripe_customer_id = update.customerId;
  if (update.interval) row.interval = update.interval;
  if (update.currentPeriodStart) {
    row.current_period_start = update.currentPeriodStart;
  }
  if (update.currentPeriodEnd) {
    row.current_period_end = update.currentPeriodEnd;
  }
  if (update.cancelAtPeriodEnd !== undefined) {
    row.cancel_at_period_end = update.cancelAtPeriodEnd;
  }
  try {
    const { error } = await client.from("subscriptions").upsert(row, {
      onConflict: "stripe_subscription_id",
    });
    if (error) {
      throw new HostedStoreError("Could not update the subscription.");
    }
  } catch (error) {
    if (error instanceof HostedStoreError) throw error;
    throw new HostedStoreError("Could not update the subscription.");
  }
}

/**
 * Apply one verified Stripe event durably. Idempotent on both the Stripe event
 * id (subscriptions_events unique) and the canonical grant key
 * (credit_ledger_grant idempotency key).
 */
export async function handleHostedStripeEvent(
  event: Stripe.Event,
  options: HostedStripeEventOptions = {},
): Promise<StripeEventResult> {
  const client = resolveClient(options);
  const analysis = analyzeStripeEvent(event);
  const extracted = extractGrantFromStripeEvent(event);
  const skipReason = "skip" in extracted ? extracted.skip : null;

  // subscriptions_events.user_id is NOT NULL. An event without a resolvable
  // user is acknowledged and skipped, never turned into a 500.
  if (!analysis.userId) {
    return {
      status: "ignored",
      eventId: event.id,
      type: event.type,
      reason: skipReason ?? "missing_user_id",
    };
  }

  const existing = await client
    .from("subscriptions_events")
    .select("id")
    .eq("stripe_event_id", event.id)
    .maybeSingle();
  if (existing.error) {
    throw new HostedStoreError("Could not check event idempotency.");
  }
  if (existing.data) {
    return {
      status: "duplicate",
      eventId: event.id,
      type: event.type,
      reason: "event_already_processed",
    };
  }

  let outcome: StripeEventResult;

  if ("grant" in extracted) {
    const grant = extracted.grant;
    if (
      grant.kind === "purchase" &&
      (event.type === "checkout.session.completed" ||
        event.type === "checkout.session.async_payment_succeeded")
    ) {
      await recordPurchase(client, event, grant);
    }
    if (analysis.subscriptionUpdate) {
      await upsertSubscription(client, analysis.userId, analysis.subscriptionUpdate);
    }

    let inserted: boolean;
    try {
      inserted = await hostedGrantCredits(
        {
          userId: grant.userId,
          credits: grant.credits,
          kind: grant.kind,
          ref: grant.ref,
          idempotencyKey: grant.grantKey,
        },
        { client },
      );
    } catch {
      throw new HostedStoreError("Could not grant credits for the event.");
    }

    outcome = inserted
      ? {
          status: "processed",
          eventId: event.id,
          type: event.type,
          grant,
        }
      : {
          status: "duplicate",
          eventId: event.id,
          type: event.type,
          reason: "grant_already_applied",
        };
  } else {
    if (analysis.subscriptionUpdate) {
      await upsertSubscription(client, analysis.userId, analysis.subscriptionUpdate);
    }
    outcome = {
      status: "ignored",
      eventId: event.id,
      type: event.type,
      reason: skipReason ?? "ignored",
    };
  }

  try {
    const { error } = await client
      .from("subscriptions_events")
      .insert(eventRow(event, analysis));
    if (error) {
      if (isUniqueViolation(error)) {
        return {
          status: "duplicate",
          eventId: event.id,
          type: event.type,
          reason: "event_already_processed",
        };
      }
      throw new HostedStoreError("Could not persist the event.");
    }
  } catch (error) {
    if (error instanceof HostedStoreError) throw error;
    throw new HostedStoreError("Could not persist the event.");
  }

  return outcome;
}
