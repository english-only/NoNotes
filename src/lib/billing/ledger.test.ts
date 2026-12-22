import { describe, expect, it } from "vitest";

import {
  createLedger,
  DEMO_USER_ID,
  getBalance,
  grantCredits,
  holdCredits,
  refundHold,
  serverLedger,
  settleHold,
} from "./ledger";

describe("credit ledger", () => {
  it("starts empty and sums grants and purchases", () => {
    const ledger = createLedger();
    expect(getBalance(ledger, "u1")).toBe(0);

    grantCredits(ledger, { userId: "u1", credits: 30, kind: "free_monthly" });
    grantCredits(ledger, { userId: "u1", credits: 500, kind: "purchase", ref: "cs_1" });
    grantCredits(ledger, { userId: "u2", credits: 2000, kind: "pro_monthly" });

    expect(getBalance(ledger, "u1")).toBe(530);
    expect(getBalance(ledger, "u2")).toBe(2000);
    expect(getBalance(ledger, "nobody")).toBe(0);
    expect(ledger.entries[0]?.ref).toBe("free_monthly");
    expect(ledger.entries[1]?.kind).toBe("purchase");
  });

  it("rejects non-positive or invalid inputs", () => {
    const ledger = createLedger();
    expect(() => grantCredits(ledger, { userId: "u1", credits: 0, kind: "grant" })).toThrow();
    expect(() => grantCredits(ledger, { userId: "u1", credits: -5, kind: "grant" })).toThrow();
    expect(() => grantCredits(ledger, { userId: "", credits: 5, kind: "grant" })).toThrow();
    expect(() => holdCredits(ledger, { userId: "u1", credits: 0 })).toThrow();
  });

  it("returns insufficient with the current balance when credits cannot cover a hold", () => {
    const ledger = createLedger();
    grantCredits(ledger, { userId: "u1", credits: 5, kind: "grant" });

    expect(holdCredits(ledger, { userId: "u1", credits: 10 })).toEqual({
      error: "insufficient",
      balance: 5,
    });
    expect(getBalance(ledger, "u1")).toBe(5);
    expect(ledger.entries).toHaveLength(1);
  });

  it("holds, settles down, and refunds correctly", () => {
    const ledger = createLedger();
    grantCredits(ledger, { userId: "u1", credits: 100, kind: "grant" });

    const hold = holdCredits(ledger, { userId: "u1", credits: 25, ref: "tutor" });
    expect("holdId" in hold).toBe(true);
    if (!("holdId" in hold)) throw new Error("expected hold");
    expect(getBalance(ledger, "u1")).toBe(75);

    // Settle for fewer credits than held: difference is appended back.
    settleHold(ledger, { holdId: hold.holdId, actualCredits: 10, userId: "u1" });
    expect(getBalance(ledger, "u1")).toBe(90);

    // Idempotent second settle does nothing.
    const lengthAfterSettle = ledger.entries.length;
    settleHold(ledger, { holdId: hold.holdId, actualCredits: 99, userId: "u1" });
    expect(ledger.entries).toHaveLength(lengthAfterSettle);
    expect(getBalance(ledger, "u1")).toBe(90);

    const hold2 = holdCredits(ledger, { userId: "u1", credits: 40 });
    if (!("holdId" in hold2)) throw new Error("expected hold2");
    expect(getBalance(ledger, "u1")).toBe(50);
    refundHold(ledger, { holdId: hold2.holdId, userId: "u1" });
    expect(getBalance(ledger, "u1")).toBe(90);
    // Refund after settle/refund is an idempotent no-op.
    const lengthAfterRefund = ledger.entries.length;
    refundHold(ledger, { holdId: hold2.holdId, userId: "u1" });
    settleHold(ledger, { holdId: hold2.holdId, actualCredits: 1, userId: "u1" });
    expect(ledger.entries).toHaveLength(lengthAfterRefund);
    expect(getBalance(ledger, "u1")).toBe(90);
  });

  it("settles default actual credits equal to the held amount", () => {
    const ledger = createLedger();
    grantCredits(ledger, { userId: "u1", credits: 50, kind: "grant" });
    const hold = holdCredits(ledger, { userId: "u1", credits: 15 });
    if (!("holdId" in hold)) throw new Error("expected hold");

    settleHold(ledger, { holdId: hold.holdId });
    expect(getBalance(ledger, "u1")).toBe(35);
  });

  it("charges extra when settlement exceeds the hold", () => {
    const ledger = createLedger();
    grantCredits(ledger, { userId: "u1", credits: 50, kind: "grant" });
    const hold = holdCredits(ledger, { userId: "u1", credits: 10 });
    if (!("holdId" in hold)) throw new Error("expected hold");

    settleHold(ledger, { holdId: hold.holdId, actualCredits: 14 });
    expect(getBalance(ledger, "u1")).toBe(36);
  });

  it("rejects unknown holds and cross-user hold access", () => {
    const ledger = createLedger();
    grantCredits(ledger, { userId: "u1", credits: 50, kind: "grant" });
    const hold = holdCredits(ledger, { userId: "u1", credits: 10 });
    if (!("holdId" in hold)) throw new Error("expected hold");

    expect(() => settleHold(ledger, { holdId: "missing" })).toThrow();
    expect(() => refundHold(ledger, { holdId: "missing" })).toThrow();
    expect(() =>
      settleHold(ledger, { holdId: hold.holdId, actualCredits: 1, userId: "u2" }),
    ).toThrow();
    expect(() => refundHold(ledger, { holdId: hold.holdId, userId: "u2" })).toThrow();
    expect(getBalance(ledger, "u1")).toBe(40);
  });

  it("is append-only: entries are never deleted or replaced by adjustments", () => {
    const ledger = createLedger();
    const grant = grantCredits(ledger, { userId: "u1", credits: 20, kind: "grant" });
    const hold = holdCredits(ledger, { userId: "u1", credits: 8 });
    if (!("holdId" in hold)) throw new Error("expected hold");
    settleHold(ledger, { holdId: hold.holdId });
    const hold2 = holdCredits(ledger, { userId: "u1", credits: 4 });
    if (!("holdId" in hold2)) throw new Error("expected hold2");
    refundHold(ledger, { holdId: hold2.holdId });

    const snapshot = ledger.entries.slice();
    expect(snapshot.map((entry) => entry.id)).toEqual([
      grant.id,
      hold.holdId,
      ledger.entries[2]?.id,
      hold2.holdId,
      ledger.entries[4]?.id,
    ]);
    expect(ledger.entries[1]).toMatchObject({ kind: "hold", credits: -8 });
    expect(ledger.entries[2]).toMatchObject({ kind: "settle", credits: 0 });
    expect(ledger.entries[3]).toMatchObject({ kind: "hold", credits: -4 });
    expect(ledger.entries[4]).toMatchObject({ kind: "refund", credits: 4 });
    expect(getBalance(ledger, "u1")).toBe(12);
  });

  it("seeds the singleton demo ledger with 2000 credits", () => {
    expect(DEMO_USER_ID).toBe("demo-user");
    expect(serverLedger.entries.length).toBeGreaterThanOrEqual(1);
    expect(getBalance(serverLedger, DEMO_USER_ID)).toBeGreaterThanOrEqual(2000);
  });
});
