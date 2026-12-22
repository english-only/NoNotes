/**
 * Manan v2 plans, credit packs and action prices (SPEC §14.6, §17.1–17.2).
 * Single source of truth for the UI, billing routes and server gateway.
 */

export type PlanId = "free" | "pro";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceMonthlyAud: number;
  priceAnnualAud: number | null;
  creditsPerMonth: number;
  summary: string;
}

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    priceMonthlyAud: 0,
    priceAnnualAud: null,
    creditsPerMonth: 30,
    summary:
      "Course and syllabus workspace, manual notes, manual review and 30 hosted credits a month.",
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceMonthlyAud: 20,
    priceAnnualAud: 199,
    creditsPerMonth: 2000,
    summary:
      "Unlimited notes, full uploads within quota, 2,000 hosted credits a month, full tutor and agent, and top-ups.",
  },
} as const satisfies Record<PlanId, PlanDefinition>;

export const TOP_UP_PACKS = [
  { amountAud: 1, credits: 100 },
  { amountAud: 5, credits: 500 },
  { amountAud: 10, credits: 1000 },
  { amountAud: 20, credits: 2000 },
  { amountAud: 50, credits: 5000 },
  { amountAud: 100, credits: 10000 },
] as const;

export type TopUpAmountAud = (typeof TOP_UP_PACKS)[number]["amountAud"];

export const ACTION_CREDITS = {
  tutorHint: 1,
  explanation: 2,
  shortMark: 3,
  extendedMark: 5,
  sourceGeneration: 8,
  fullPaper: 25,
  agentStep: 10,
} as const;

export type CreditAction = keyof typeof ACTION_CREDITS;

/** A$5 AUD (25% of the A$20/month price) hard ceiling for variable AI cost. */
export const PRO_PROVIDER_BUDGET_AUD = 5;

export const SUBSCRIPTION_CREDITS_MONTHLY = 2000;

export const TRIAL_CREDITS = 500;

export const TOP_UP_CREDITS_PER_AUD = 100;

export function creditsForAction(action: keyof typeof ACTION_CREDITS): number {
  return ACTION_CREDITS[action];
}

export function getTopUpPack(amountAud: number) {
  return TOP_UP_PACKS.find((pack) => pack.amountAud === amountAud) ?? null;
}

export function isTopUpAmount(amountAud: number): amountAud is TopUpAmountAud {
  return getTopUpPack(amountAud) !== null;
}
