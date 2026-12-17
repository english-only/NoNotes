"use client";

/**
 * Billing: plan, credits, top-ups and the Stripe portal (SPEC §17, §4.3).
 *
 * This build runs as a local demo. The credit meter shows an honest demo
 * balance, never a hosted ledger claim. Checkout and portal buttons call the
 * real routes and report plainly when Stripe is not configured.
 */

import {
  ArrowRight,
  CreditCard,
  ExternalLink,
  Info,
  ReceiptText,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PageFrame, PageHeader } from "@/app/(workspace)/_components/page-frame";
import {
  InlineNote,
  Panel,
  StatusPill,
} from "@/app/(workspace)/settings/_components/section";
import { Button } from "@/components/ui/button";
import {
  ACTION_CREDITS,
  PLANS,
  PRO_PROVIDER_BUDGET_AUD,
  SUBSCRIPTION_CREDITS_MONTHLY,
  TOP_UP_PACKS,
  TRIAL_CREDITS,
  creditsForAction,
  type CreditAction,
} from "@/lib/billing/plans";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

/** Local demo shows the Pro monthly allowance so the meter is visible. */
const DEMO_BALANCE = SUBSCRIPTION_CREDITS_MONTHLY;

type BillingMessage = { tone: "error" | "info"; text: string };

type CheckoutRequest =
  | { kind: "plan"; plan: "pro"; interval: "month" | "year" }
  | { kind: "topup"; amountAud: number };

type ActionRow = {
  action: CreditAction | null;
  label: string;
  price: string;
  note?: string;
};

const ACTION_ROWS: ActionRow[] = [
  {
    action: "tutorHint",
    label: "Quick tutor hint",
    price: `${creditsForAction("tutorHint")} credit`,
    note: "One nudge or question from the tutor.",
  },
  {
    action: "explanation",
    label: "Standard explanation",
    price: `${creditsForAction("explanation")} credits`,
    note: "A worked explanation of a topic or question.",
  },
  {
    action: "shortMark",
    label: "Short-answer mark",
    price: `${creditsForAction("shortMark")} credits`,
    note: "AI marking is labelled as an estimate.",
  },
  {
    action: "extendedMark",
    label: "Extended-response mark",
    price: `${creditsForAction("extendedMark")} credits`,
    note: "Two-pass rubric marking, still an estimate.",
  },
  {
    action: "sourceGeneration",
    label: "Generate notes, cards or questions from one source",
    price: "5–10 credits",
    note: `Depends on source length; a typical source holds ${creditsForAction("sourceGeneration")} credits upfront.`,
  },
  {
    action: "fullPaper",
    label: "Full paper generation",
    price: `${creditsForAction("fullPaper")} credits`,
    note: "Upfront price shown before generation starts.",
  },
  {
    action: "agentStep",
    label: "Multi-step agent action",
    price: "Upfront estimate per step",
    note: `Held before each step at the estimate shown; current single-step reserve ${creditsForAction("agentStep")} credits.`,
  },
];

function aud(amount: number): string {
  return `A$${amount.toLocaleString("en-AU")}`;
}

function creditsLabel(amount: number): string {
  return `${amount.toLocaleString("en-AU")} ${amount === 1 ? "credit" : "credits"}`;
}

function readCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    const prefix = `${CSRF_COOKIE}=`;
    if (trimmed.startsWith(prefix)) return decodeURIComponent(trimmed.slice(prefix.length));
  }
  return null;
}

async function readApiError(
  response: Response,
): Promise<{ code?: string; message?: string }> {
  try {
    const payload = (await response.json()) as {
      error?: { code?: unknown; message?: unknown } | string;
      message?: unknown;
    };
    if (payload && typeof payload.error === "object" && payload.error) {
      return {
        code: typeof payload.error.code === "string" ? payload.error.code : undefined,
        message:
          typeof payload.error.message === "string" ? payload.error.message : undefined,
      };
    }
    if (payload && typeof payload.error === "string") return { message: payload.error };
    if (payload && typeof payload.message === "string") return { message: payload.message };
  } catch {
    // Non-JSON error bodies fall back to the status-based copy.
  }
  return {};
}

export function BillingScreen() {
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<BillingMessage | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const status = new URLSearchParams(window.location.search).get("checkout");
    if (status !== "success" && status !== "cancelled") return;
    const timer = window.setTimeout(() => {
      setMessage(
        status === "success"
          ? {
              tone: "info",
              text: "Checkout returned. Your plan and credits update after Stripe confirms payment.",
            }
          : { tone: "info", text: "Checkout cancelled. Nothing was charged." },
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function postBilling(path: string, body: unknown, pendingKey: string) {
    setPending(pendingKey);
    setMessage(null);
    try {
      const csrf = readCsrfToken();
      const headers: Record<string, string> = {
        Accept: "application/json",
        "Content-Type": "application/json",
      };
      if (csrf) headers[CSRF_HEADER] = csrf;
      const response = await fetch(path, {
        method: "POST",
        headers,
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const detail = await readApiError(response);
        if (
          response.status === 503 ||
          detail.code === "billing_not_configured" ||
          detail.code === "price_not_configured"
        ) {
          setMessage({
            tone: "error",
            text: "Billing isn't configured on this deployment. Nothing was charged.",
          });
        } else if (detail.code === "demo_mode") {
          setMessage({
            tone: "error",
            text:
              detail.message ??
              "Hosted sign-in is required before purchasing credits or a plan. Nothing was charged.",
          });
        } else if (response.status === 401) {
          setMessage({
            tone: "error",
            text: detail.message ?? "Sign in to manage billing. Nothing was charged.",
          });
        } else if (detail.code === "csrf_failed") {
          setMessage({
            tone: "error",
            text: "The page security token was missing or invalid. Reload and try again.",
          });
        } else {
          setMessage({
            tone: "error",
            text: detail.message
              ? `${detail.message} Nothing was charged.`
              : "Billing request could not be completed. Nothing was charged.",
          });
        }
        return;
      }
      let payload: { url?: unknown } | null = null;
      try {
        payload = (await response.json()) as { url?: unknown };
      } catch {
        payload = null;
      }
      if (
        payload &&
        typeof payload.url === "string" &&
        /^https?:\/\//i.test(payload.url)
      ) {
        window.location.assign(payload.url);
        return;
      }
      setMessage({
        tone: "error",
        text: "Billing did not return a secure checkout link. Nothing was charged.",
      });
    } catch {
      setMessage({
        tone: "error",
        text: "Could not reach billing. Check your connection and try again. Nothing was charged.",
      });
    } finally {
      setPending(null);
    }
  }

  function startCheckout(purchase: CheckoutRequest, pendingKey: string) {
    void postBilling("/api/stripe/checkout", purchase, pendingKey);
  }

  function openPortal() {
    void postBilling("/api/stripe/portal", { returnPath: "/billing" }, "portal");
  }

  return (
    <PageFrame wide>
      <PageHeader
        area="Billing"
        description="Your plan, credits, top-ups and receipts. Prices are in Australian dollars, credits are shown before every AI action, and nothing renews or charges without you choosing it."
        title="Plan, credits and top-ups."
      />

      <div className="flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
        <StatusPill tone="warning">Local demo mode</StatusPill>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/40 px-2.5 py-1">
          <ShieldCheck aria-hidden="true" className="size-3" />
          No hosted payment attached
        </span>
        <Link
          className="ml-auto inline-flex min-h-11 items-center text-xs text-primary underline-offset-2 hover:underline"
          href="/settings#billing"
        >
          Back to Settings · Billing
        </Link>
      </div>

      {message ? (
        <p
          className={
            message.tone === "error"
              ? "flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              : "flex items-start gap-2 rounded-xl border border-border/70 bg-surface-2/60 px-4 py-3 text-sm text-foreground"
          }
          role={message.tone === "error" ? "alert" : "status"}
        >
          {message.tone === "error" ? (
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          ) : (
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          )}
          <span>{message.text}</span>
        </p>
      ) : null}

      <section
        aria-labelledby="current-plan-heading"
        className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]"
      >
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-2xs tracking-eyebrow text-primary uppercase">Current plan</p>
              <h2
                className="mt-1 font-heading text-2xl font-semibold tracking-[-0.02em]"
                id="current-plan-heading"
              >
                {PLANS.free.name} · {aud(PLANS.free.priceMonthlyAud)}/month
              </h2>
              <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                {PLANS.free.creditsPerMonth} credits a month. Course and syllabus workspace,
                manual notes, manual review and one trial upload a month. Hosted billing is not
                connected in this local demo.
              </p>
            </div>
            <StatusPill tone="neutral">Free</StatusPill>
          </div>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-border/50 pt-4">
            <div>
              <p className="text-2xs tracking-caps uppercase text-muted-foreground">
                Demo credit balance
              </p>
              <p className="mt-0.5 font-mono text-4xl leading-none font-medium tracking-[-0.03em] tabular-nums">
                {DEMO_BALANCE.toLocaleString("en-AU")}
              </p>
              <p className="mt-1 text-2xs leading-5 text-muted-foreground">
                Local demo balance, shown so you can see the credit meter. It is not a hosted
                balance and not a purchase.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                className="min-h-11"
                loading={pending === "plan-month"}
                onClick={() =>
                  startCheckout(
                    { kind: "plan", plan: "pro", interval: "month" },
                    "plan-month",
                  )
                }
                type="button"
              >
                <CreditCard aria-hidden="true" />
                Upgrade · {aud(PLANS.pro.priceMonthlyAud)}/month
              </Button>
              {PLANS.pro.priceAnnualAud !== null ? (
                <Button
                  className="min-h-11"
                  loading={pending === "plan-year"}
                  onClick={() =>
                    startCheckout(
                      { kind: "plan", plan: "pro", interval: "year" },
                      "plan-year",
                    )
                  }
                  type="button"
                  variant="outline"
                >
                  Annual · {aud(PLANS.pro.priceAnnualAud)}/year
                </Button>
              ) : null}
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium">
                <ReceiptText aria-hidden="true" className="size-4 text-primary" />
                Manage billing
              </p>
              <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                Open the Stripe Billing Portal for card updates, invoices and cancellation.
                Cancelling takes two clicks there and there are no surprise charges.
              </p>
            </div>
            <Button
              className="min-h-11"
              loading={pending === "portal"}
              onClick={openPortal}
              type="button"
              variant="outline"
            >
              Manage billing
              <ExternalLink aria-hidden="true" />
            </Button>
          </div>
          <p className="mt-4 border-t border-border/50 pt-3 text-2xs leading-5 text-muted-foreground">
            No billing account exists in the local demo. When deployed with Stripe, the portal
            shows receipts and lets you cancel without calling or emailing anyone. No card
            surcharge.
          </p>
        </Panel>
      </section>

      <Panel>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl font-medium tracking-[-0.02em]">
              Pro and the free allowance
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              Compare what each plan includes. Free stays free; Pro is a monthly or annual
              choice you make, with no hidden auto-renewal.
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-4 border-t border-border/50 pt-4 sm:grid-cols-2">
          <div>
            <p className="font-heading text-lg font-medium">{PLANS.free.name}</p>
            <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
              {aud(PLANS.free.priceMonthlyAud)} · {PLANS.free.creditsPerMonth} credits/month
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {PLANS.free.summary} BYOK is limited to basic chat and single-item marking, with a
              daily cap. One trial upload a month.
            </p>
          </div>
          <div>
            <p className="font-heading text-lg font-medium">
              {PLANS.pro.name}{" "}
              <span className="font-mono text-xs font-normal tabular-nums text-muted-foreground">
                {aud(PLANS.pro.priceMonthlyAud)}/month or{" "}
                {PLANS.pro.priceAnnualAud === null
                  ? "—"
                  : `${aud(PLANS.pro.priceAnnualAud)}/year`}
              </span>
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
              {PLANS.pro.creditsPerMonth.toLocaleString("en-AU")} credits/month, reset monthly
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {PLANS.pro.summary} Everything in Free, unlimited notes, full file uploads within
              quota, hosted AI credits, full tutor and agent, and top-ups.
            </p>
          </div>
        </div>
        <p className="mt-4 border-t border-border/50 pt-3 text-xs leading-5 text-muted-foreground">
          A 14-day no-card trial gives {creditsAsWords(TRIAL_CREDITS)} once per account.
          Subscription credits reset each month; top-up credits never expire and are spent
          after subscription credits.
        </p>
      </Panel>

      <section aria-labelledby="topups-heading" className="flex flex-col gap-3">
        <div>
          <h2
            className="font-heading text-xl font-medium tracking-[-0.02em]"
            id="topups-heading"
          >
            Top-up packs
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            One-time purchases. {aud(1)} gives 100 credits, and every pack stays at 100 credits
            per Australian dollar. Top-up credits never expire.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOP_UP_PACKS.map((pack) => (
            <Panel className="flex flex-col gap-3" key={pack.amountAud}>
              <div>
                <p className="font-mono text-xl font-medium tabular-nums">
                  {aud(pack.amountAud)}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {creditsLabel(pack.credits)}
                </p>
              </div>
              <Button
                className="min-h-11 w-full"
                loading={pending === `topup-${pack.amountAud}`}
                onClick={() =>
                  startCheckout(
                    { kind: "topup", amountAud: pack.amountAud },
                    `topup-${pack.amountAud}`,
                  )
                }
                type="button"
                variant="outline"
              >
                Top up {aud(pack.amountAud)}
                <ArrowRight aria-hidden="true" />
              </Button>
            </Panel>
          ))}
        </div>
        <p className="text-2xs leading-5 text-muted-foreground">
          The smallest pack costs the most in Stripe fees, so it is not the default choice.
          Every pack is one-time and never auto-renews.
        </p>
      </section>

      <Panel>
        <h2 className="font-heading text-xl font-medium tracking-[-0.02em]">
          What actions cost in credits
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          Every AI action shows its credit price before it starts and records a receipt after.
          Credits are Manan service units, not cash and not a provider-cost pass-through.
        </p>
        <div
          aria-label="Credit prices for AI actions"
          className="mt-4 overflow-x-auto border-t border-border/50 pt-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          role="region"
          tabIndex={0}
        >
          <table className="w-full min-w-72 border-collapse text-left text-xs">
            <caption className="sr-only">
              Credit prices for AI actions, with notes
            </caption>
            <thead>
              <tr className="border-b border-border/70 text-2xs tracking-caps uppercase text-muted-foreground">
                <th className="py-2 pr-3 font-medium" scope="col">
                  Action
                </th>
                <th className="py-2 pr-3 text-right font-medium" scope="col">
                  Credits
                </th>
                <th className="py-2 font-medium" scope="col">
                  Note
                </th>
              </tr>
            </thead>
            <tbody>
              {ACTION_ROWS.map((row) => (
                <tr className="border-b border-border/40 last:border-0" key={row.label}>
                  <th className="py-2.5 pr-3 font-normal text-foreground" scope="row">
                    {row.label}
                  </th>
                  <td className="py-2.5 pr-3 text-right font-mono whitespace-nowrap tabular-nums">
                    {row.price}
                  </td>
                  <td className="py-2.5 text-muted-foreground">{row.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-2xs leading-5 text-muted-foreground">
          Multi-step agent actions hold credits at an upfront estimate per step before running.
          No Opus or hidden third-model marking is used; deep marking is a two-pass rubric with
          the model named on the action receipt.
        </p>
      </Panel>

      <section className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="font-heading text-lg font-medium tracking-[-0.02em]">
            What {DEMO_BALANCE.toLocaleString("en-AU")} credits covers
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            At the starting action schedule, {DEMO_BALANCE.toLocaleString("en-AU")} credits is
            roughly:
          </p>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            <li className="flex items-baseline justify-between gap-3 border-b border-border/40 pb-2">
              <span>Quick tutor hints</span>
              <span className="font-mono tabular-nums">
                ≈ {Math.floor(DEMO_BALANCE / creditsForAction("tutorHint")).toLocaleString("en-AU")}
              </span>
            </li>
            <li className="flex items-baseline justify-between gap-3 border-b border-border/40 pb-2">
              <span>Extended-response markings</span>
              <span className="font-mono tabular-nums">
                ≈{" "}
                {Math.floor(
                  DEMO_BALANCE / creditsForAction("extendedMark"),
                ).toLocaleString("en-AU")}
              </span>
            </li>
            <li className="flex items-baseline justify-between gap-3 border-b border-border/40 pb-2">
              <span>Source note or card batches</span>
              <span className="font-mono tabular-nums">≈ 200</span>
            </li>
            <li className="flex items-baseline justify-between gap-3">
              <span>Full papers</span>
              <span className="font-mono tabular-nums">
                ≈ {Math.floor(DEMO_BALANCE / creditsForAction("fullPaper")).toLocaleString("en-AU")}
              </span>
            </li>
          </ul>
          <p className="mt-3 text-2xs leading-5 text-muted-foreground">
            Examples use the starting schedule and assume typical source batches of about 10
            credits. Actual use depends on what you ask for.
          </p>
        </Panel>

        <Panel>
          <h2 className="font-heading text-lg font-medium tracking-[-0.02em]">
            Provider budget and heavy use
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            An A${PLANS.pro.priceMonthlyAud} payment carries a{" "}
            <strong className="font-medium text-foreground">
              {aud(PRO_PROVIDER_BUDGET_AUD)} AUD variable AI and provider budget
            </strong>{" "}
            (25%), a hard ceiling. The rest covers payment processing, hosting, support,
            development and margin.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border/50 pt-3 text-xs">
            <div>
              <dt className="text-2xs text-muted-foreground">Heavy day</dt>
              <dd className="mt-0.5 font-mono text-sm tabular-nums">≈ 169 credits</dd>
              <dd className="text-2xs text-muted-foreground">≈ A$0.35–0.40 provider cost</dd>
            </div>
            <div>
              <dt className="text-2xs text-muted-foreground">At conservative rates</dt>
              <dd className="mt-0.5 font-mono text-sm tabular-nums">≈ 12–14 days</dd>
              <dd className="text-2xs text-muted-foreground">
                for both 2,000 credits and the A$5 budget
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-2xs leading-5 text-muted-foreground">
            Regular users last longer; heavy users may need a top-up before renewal. Credits are
            service units, and purchased top-up credits never expire. Action prices are
            calibrated before launch and reviewed prospectively if provider costs change.
          </p>
        </Panel>
      </section>

      <InlineNote>
        Prices and credits are shown in Australian dollars. Any GST treatment depends on
        registration and is stated at checkout. Consumer guarantees apply under the Australian
        Consumer Law; cancellation is available in the billing portal. This local demo cannot
        take payment and never fakes a successful purchase.
      </InlineNote>

      <footer className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border/70 pt-6 text-2xs text-muted-foreground">
        <Link
          className="inline-flex min-h-11 items-center text-primary underline-offset-2 hover:underline"
          href="/legal/terms"
        >
          Terms of Service
        </Link>
        <Link
          className="inline-flex min-h-11 items-center text-primary underline-offset-2 hover:underline"
          href="/legal/refunds"
        >
          Refunds and cancellation
        </Link>
        <Link
          className="inline-flex min-h-11 items-center text-primary underline-offset-2 hover:underline"
          href="/legal/privacy"
        >
          Privacy Policy
        </Link>
        <Link
          className="inline-flex min-h-11 items-center text-primary underline-offset-2 hover:underline"
          href="/account"
        >
          Account and data
        </Link>
      </footer>
    </PageFrame>
  );
}

function creditsAsWords(amount: number): string {
  return `${amount.toLocaleString("en-AU")} credits`;
}

// Keep the canonical action map referenced for type drift: every key in
// ACTION_CREDITS must have a row in the table above.
const LISTED_ACTIONS = new Set<string>(
  ACTION_ROWS.map((row) => row.action).filter(
    (action): action is CreditAction => action !== null,
  ),
);
if (Object.keys(ACTION_CREDITS).some((key) => !LISTED_ACTIONS.has(key))) {
  throw new Error("Billing action table is missing an action from ACTION_CREDITS.");
}
