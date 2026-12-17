"use client";

import { CreditCard, ReceiptText } from "lucide-react";
import Link from "next/link";

import {
  InlineNote,
  Panel,
  StatusPill,
} from "@/app/(workspace)/settings/_components/section";
import { SettingsSection } from "@/app/(workspace)/settings/_components/section";
import {
  PLANS,
  SUBSCRIPTION_CREDITS_MONTHLY,
  TOP_UP_PACKS,
} from "@/lib/billing/plans";

const DEMO_BALANCE = SUBSCRIPTION_CREDITS_MONTHLY;
const SMALLEST_PACK = TOP_UP_PACKS[0];

export function BillingSection() {
  return (
    <SettingsSection
      description="Your plan, credits and top-ups. Hosted billing uses Stripe when it is configured on the deployment."
      id="billing"
      index="05"
      title="Billing"
    >
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium">
              <CreditCard aria-hidden="true" className="size-4 text-primary" />
              Plan and credits
            </p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              Local demo balance. No hosted subscription or payment is attached in this build.
            </p>
          </div>
          <StatusPill tone="warning">Local demo</StatusPill>
        </div>

        <dl className="mt-4 grid gap-4 border-t border-border/50 pt-4 sm:grid-cols-3">
          <div>
            <dt className="text-2xs tracking-caps uppercase text-muted-foreground">Plan</dt>
            <dd className="mt-0.5 text-sm font-medium text-foreground">
              {PLANS.free.name} · A${PLANS.free.priceMonthlyAud}
            </dd>
            <dd className="mt-0.5 text-2xs text-muted-foreground">
              {PLANS.free.creditsPerMonth} credits/month
            </dd>
          </div>
          <div>
            <dt className="text-2xs tracking-caps uppercase text-muted-foreground">
              Demo balance
            </dt>
            <dd className="mt-0.5 font-mono text-sm tabular-nums text-foreground">
              {DEMO_BALANCE.toLocaleString()} credits
            </dd>
            <dd className="mt-0.5 text-2xs text-muted-foreground">
              Shown to preview the credit meter
            </dd>
          </div>
          <div>
            <dt className="text-2xs tracking-caps uppercase text-muted-foreground">Pro</dt>
            <dd className="mt-0.5 text-sm font-medium text-foreground">
              A${PLANS.pro.priceMonthlyAud}/month
            </dd>
            <dd className="mt-0.5 text-2xs text-muted-foreground">
              {PLANS.pro.creditsPerMonth.toLocaleString()}/month and top-ups
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/50 pt-3 text-xs">
          <Link
            className="inline-flex items-center gap-1.5 text-primary underline-offset-2 hover:underline"
            href="/billing"
          >
            <ReceiptText aria-hidden="true" className="size-3.5" />
            Open billing and top-ups
          </Link>
          <span className="text-muted-foreground">
            Top-ups from A${SMALLEST_PACK.amountAud} ({SMALLEST_PACK.credits} credits), never expire.
            Purchased credits are not a hosted balance in local demo mode.
          </span>
        </div>
      </Panel>

      <InlineNote>
        Credits are Manan service units, not cash or provider-cost pass-through. Every AI action
        shows its credit price before it runs and a receipt after.
      </InlineNote>
    </SettingsSection>
  );
}
