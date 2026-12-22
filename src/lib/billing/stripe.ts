import Stripe from "stripe";

import { getTopUpPack, SUBSCRIPTION_CREDITS_MONTHLY, type TopUpAmountAud } from "./plans";

/**
 * Lazy Stripe adapter (SPEC §17.4). No Stripe env vars => clear typed error so
 * routes can return 503 JSON instead of throwing or faking success.
 *
 * Env vars (server-only, never NEXT_PUBLIC_*):
 *   STRIPE_SECRET_KEY
 *   STRIPE_WEBHOOK_SECRET
 *   STRIPE_PRICE_PRO_MONTHLY
 *   STRIPE_PRICE_PRO_ANNUAL
 *   STRIPE_PRICE_TOPUP_1 / _5 / _10 / _20 / _50 / _100
 */

export type BillingErrorCode =
  | "billing_not_configured"
  | "price_not_configured"
  | "invalid_purchase"
  | "invalid_signature"
  | "no_billing_account"
  | "stripe_error";

export class BillingError extends Error {
  readonly code: BillingErrorCode;

  constructor(code: BillingErrorCode, message: string) {
    super(message);
    this.name = "BillingError";
    this.code = code;
  }
}

export type CheckoutPurchase =
  | { kind: "plan"; plan: "pro"; interval: "month" | "year" }
  | { kind: "topup"; amountAud: TopUpAmountAud };

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function isStripeConfigured(): boolean {
  return Boolean(clean(process.env.STRIPE_SECRET_KEY));
}

export function isStripeWebhookConfigured(): boolean {
  return Boolean(clean(process.env.STRIPE_WEBHOOK_SECRET));
}

let cachedStripe: { key: string; client: Stripe } | null = null;

export function getStripeClient(): Stripe {
  const key = clean(process.env.STRIPE_SECRET_KEY);
  if (!key) {
    throw new BillingError(
      "billing_not_configured",
      "Billing is not configured on this deployment.",
    );
  }
  if (!cachedStripe || cachedStripe.key !== key) {
    cachedStripe = { key, client: new Stripe(key) };
  }
  return cachedStripe.client;
}

/** Test helper: clear the memoised Stripe client. */
export function __resetStripeClientForTests(): void {
  cachedStripe = null;
}

export function priceProEnvVar(interval: "month" | "year"): string {
  return interval === "year" ? "STRIPE_PRICE_PRO_ANNUAL" : "STRIPE_PRICE_PRO_MONTHLY";
}

export function priceTopUpEnvVar(amountAud: number): string {
  return `STRIPE_PRICE_TOPUP_${amountAud}`;
}

export type ResolvedCheckout = {
  mode: "subscription" | "payment";
  priceId: string;
  credits: number;
  metadata: Record<string, string>;
};

/**
 * Resolve a validated purchase request to a Stripe price configured in the
 * environment. Validates top-up amounts against the canonical TOP_UP_PACKS.
 */
export function resolveCheckoutPrice(
  purchase: CheckoutPurchase,
  env: Record<string, string | undefined> = process.env,
): ResolvedCheckout {
  if (purchase.kind === "plan") {
    if (purchase.plan !== "pro") {
      throw new BillingError("invalid_purchase", "Only the Pro plan can be purchased.");
    }
    if (purchase.interval !== "month" && purchase.interval !== "year") {
      throw new BillingError("invalid_purchase", "Choose a monthly or annual plan.");
    }
    const envVar = priceProEnvVar(purchase.interval);
    const priceId = clean(env[envVar]);
    if (!priceId) {
      throw new BillingError(
        "price_not_configured",
        `Stripe price for Pro (${purchase.interval}) is not configured.`,
      );
    }
    return {
      mode: "subscription",
      priceId,
      credits: SUBSCRIPTION_CREDITS_MONTHLY,
      metadata: {
        purchase_kind: "plan",
        plan: purchase.plan,
        interval: purchase.interval,
      },
    };
  }

  const pack = getTopUpPack(purchase.amountAud);
  if (!pack) {
    throw new BillingError("invalid_purchase", "Unknown top-up pack.");
  }
  const envVar = priceTopUpEnvVar(pack.amountAud);
  const priceId = clean(env[envVar]);
  if (!priceId) {
    throw new BillingError(
      "price_not_configured",
      `Stripe price for the A$${pack.amountAud} top-up is not configured.`,
    );
  }
  return {
    mode: "payment",
    priceId,
    credits: pack.credits,
    metadata: {
      purchase_kind: "topup",
      amount_aud: String(pack.amountAud),
      credits: String(pack.credits),
    },
  };
}

function escapeStripeSearchValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export async function findStripeCustomer(
  stripe: Stripe,
  userId: string,
): Promise<{ id: string } | null> {
  if (!userId) return null;
  const result = await stripe.customers.search({
    query: `metadata['user_id']:'${escapeStripeSearchValue(userId)}'`,
    limit: 1,
  });
  const existing = result.data?.[0];
  return existing ? { id: existing.id } : null;
}

export async function findOrCreateStripeCustomer(
  stripe: Stripe,
  input: { userId: string; email?: string | null },
): Promise<{ id: string }> {
  const existing = await findStripeCustomer(stripe, input.userId);
  if (existing) return existing;
  const created = await stripe.customers.create({
    metadata: { user_id: input.userId },
    ...(input.email ? { email: input.email } : {}),
  });
  return { id: created.id };
}

export type CreateCheckoutInput = {
  userId: string;
  email?: string | null;
  purchase: CheckoutPurchase;
  baseUrl: string;
  idempotencyKey?: string;
  stripe?: Stripe;
};

export async function createCheckoutSession(
  input: CreateCheckoutInput,
): Promise<{ id: string; url: string }> {
  const stripe = input.stripe ?? getStripeClient();
  const resolved = resolveCheckoutPrice(input.purchase);
  const customer = await findOrCreateStripeCustomer(stripe, {
    userId: input.userId,
    email: input.email,
  });

  const metadata: Record<string, string> = {
    ...resolved.metadata,
    user_id: input.userId,
  };

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: resolved.mode,
    customer: customer.id,
    client_reference_id: input.userId,
    line_items: [{ price: resolved.priceId, quantity: 1 }],
    success_url: `${input.baseUrl}/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.baseUrl}/billing?checkout=cancelled`,
    metadata,
    allow_promotion_codes: false,
  };

  if (resolved.mode === "subscription") {
    params.subscription_data = { metadata };
  }

  const session = await stripe.checkout.sessions.create(
    params,
    input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
  );

  if (!session.url) {
    throw new BillingError("stripe_error", "Stripe did not return a checkout URL.");
  }
  return { id: session.id, url: session.url };
}

export async function createBillingPortalSession(input: {
  userId: string;
  returnUrl: string;
  stripe?: Stripe;
}): Promise<{ url: string }> {
  const stripe = input.stripe ?? getStripeClient();
  const customer = await findStripeCustomer(stripe, input.userId);
  if (!customer) {
    throw new BillingError(
      "no_billing_account",
      "No billing account exists yet. Start a Pro subscription or top-up first.",
    );
  }
  const session = await stripe.billingPortal.sessions.create({
    customer: customer.id,
    return_url: input.returnUrl,
  });
  if (!session.url) {
    throw new BillingError("stripe_error", "Stripe did not return a portal URL.");
  }
  return { url: session.url };
}

/**
 * Verify a Stripe webhook signature against the raw request body.
 * Uses Stripe's snapshot-event constructor and its default 300s tolerance.
 */
export async function verifyStripeWebhookEvent(
  payload: string,
  signature: string | null,
  secret: string | undefined = process.env.STRIPE_WEBHOOK_SECRET,
): Promise<Stripe.Event> {
  const signingSecret = clean(secret);
  if (!signingSecret) {
    throw new BillingError(
      "billing_not_configured",
      "Stripe webhook signing secret is not configured.",
    );
  }
  if (!signature) {
    throw new BillingError("invalid_signature", "Missing Stripe-Signature header.");
  }
  try {
    return await Stripe.webhooks.constructEventAsync(payload, signature, signingSecret);
  } catch {
    throw new BillingError("invalid_signature", "Webhook signature verification failed.");
  }
}
