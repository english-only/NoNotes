import { describe, expect, it } from "vitest";

import {
  ACTION_CREDITS,
  creditsForAction,
  getTopUpPack,
  isTopUpAmount,
  PLANS,
  PRO_PROVIDER_BUDGET_AUD,
  SUBSCRIPTION_CREDITS_MONTHLY,
  TOP_UP_PACKS,
  TRIAL_CREDITS,
} from "./plans";

describe("billing plans and credit contract", () => {
  it("defines Free and Pro per SPEC §17.1", () => {
    expect(PLANS.free.creditsPerMonth).toBe(30);
    expect(PLANS.free.priceMonthlyAud).toBe(0);
    expect(PLANS.pro.priceMonthlyAud).toBe(20);
    expect(PLANS.pro.priceAnnualAud).toBe(199);
    expect(PLANS.pro.creditsPerMonth).toBe(2000);
  });

  it("defines the exact top-up packs (100 credits per A$1, never expire)", () => {
    expect(TOP_UP_PACKS).toEqual([
      { amountAud: 1, credits: 100 },
      { amountAud: 5, credits: 500 },
      { amountAud: 10, credits: 1000 },
      { amountAud: 20, credits: 2000 },
      { amountAud: 50, credits: 5000 },
      { amountAud: 100, credits: 10000 },
    ]);
    for (const pack of TOP_UP_PACKS) {
      expect(pack.credits).toBe(pack.amountAud * 100);
      expect(getTopUpPack(pack.amountAud)).toEqual(pack);
      expect(isTopUpAmount(pack.amountAud)).toBe(true);
    }
    expect(isTopUpAmount(2)).toBe(false);
    expect(getTopUpPack(2)).toBeNull();
  });

  it("defines the starting action credit schedule", () => {
    expect(ACTION_CREDITS).toEqual({
      tutorHint: 1,
      explanation: 2,
      shortMark: 3,
      extendedMark: 5,
      sourceGeneration: 8,
      fullPaper: 25,
      agentStep: 10,
    });
    expect(creditsForAction("tutorHint")).toBe(1);
    expect(creditsForAction("fullPaper")).toBe(25);
    expect(creditsForAction("agentStep")).toBe(10);
  });

  it("keeps the A$5 provider budget ceiling and credit constants", () => {
    expect(PRO_PROVIDER_BUDGET_AUD).toBe(5);
    expect(SUBSCRIPTION_CREDITS_MONTHLY).toBe(2000);
    expect(TRIAL_CREDITS).toBe(500);
    expect(PRO_PROVIDER_BUDGET_AUD / PLANS.pro.priceMonthlyAud).toBe(0.25);
  });
});
