/**
 * Append-only credit ledger (SPEC §14.6).
 *
 * Entries are never deleted or mutated: holds/refunds/settlements append
 * correcting entries, and the balance is always the sum of a user's entries.
 * Credits are service units, not cash. Never mint credits client-side.
 */

export type CreditLedgerEntry = {
  id: string;
  userId: string;
  kind: "grant" | "hold" | "settle" | "refund" | "purchase";
  credits: number;
  createdAt: string;
  ref?: string;
  holdId?: string;
};

export interface CreditLedger {
  entries: CreditLedgerEntry[];
}

export const DEMO_USER_ID = "demo-user";

let fallbackCounter = 0;

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}_${Date.now()}_${fallbackCounter}`;
}

function assertUserId(userId: string): void {
  if (typeof userId !== "string" || userId.trim() === "") {
    throw new Error("A user id is required.");
  }
}

function assertCredits(credits: number, allowZero = false): void {
  if (typeof credits !== "number" || !Number.isFinite(credits)) {
    throw new Error("Credits must be a finite number.");
  }
  if (allowZero ? credits < 0 : credits <= 0) {
    throw new Error(
      allowZero ? "Credits cannot be negative." : "Credits must be greater than zero.",
    );
  }
}

export function createLedger(): CreditLedger {
  return { entries: [] };
}

export function getBalance(ledger: CreditLedger, userId: string): number {
  return ledger.entries.reduce(
    (total, entry) => (entry.userId === userId ? total + entry.credits : total),
    0,
  );
}

export type GrantInput = {
  userId: string;
  credits: number;
  kind: string;
  ref?: string;
};

/**
 * Append a positive credit entry (subscription grant, trial, top-up, etc.).
 * `kind === "purchase"` becomes a purchase entry; every other reason is a
 * grant, with the original reason preserved in `ref` when no ref is given.
 */
export function grantCredits(ledger: CreditLedger, input: GrantInput): CreditLedgerEntry {
  assertUserId(input.userId);
  assertCredits(input.credits);

  const isPurchase = input.kind === "purchase";
  const ref =
    input.ref ??
    (isPurchase || input.kind === "grant" ? undefined : input.kind);

  const entry: CreditLedgerEntry = {
    id: newId("grant"),
    userId: input.userId,
    kind: isPurchase ? "purchase" : "grant",
    credits: input.credits,
    createdAt: new Date().toISOString(),
    ...(ref ? { ref } : {}),
  };
  ledger.entries.push(entry);
  return entry;
}

export type HoldResult = { holdId: string } | { error: "insufficient"; balance: number };

/**
 * Reserve credits before an AI call. Returns `{ error: "insufficient" }` with
 * the current balance when the user cannot cover the hold.
 */
export function holdCredits(
  ledger: CreditLedger,
  input: { userId: string; credits: number; ref?: string },
): HoldResult {
  assertUserId(input.userId);
  assertCredits(input.credits);

  const balance = getBalance(ledger, input.userId);
  if (balance < input.credits) {
    return { error: "insufficient", balance };
  }

  const holdId = newId("hold");
  const entry: CreditLedgerEntry = {
    id: holdId,
    userId: input.userId,
    kind: "hold",
    credits: -input.credits,
    createdAt: new Date().toISOString(),
    holdId,
    ...(input.ref ? { ref: input.ref } : {}),
  };
  ledger.entries.push(entry);
  return { holdId };
}

function findHold(ledger: CreditLedger, holdId: string): CreditLedgerEntry {
  const entry = ledger.entries.find(
    (candidate) => candidate.kind === "hold" && candidate.holdId === holdId,
  );
  if (!entry) {
    throw new Error(`Unknown credit hold: ${holdId}`);
  }
  return entry;
}

function isResolved(ledger: CreditLedger, holdId: string): boolean {
  return ledger.entries.some(
    (entry) =>
      entry.holdId === holdId && (entry.kind === "settle" || entry.kind === "refund"),
  );
}

function appendHoldAdjustment(
  ledger: CreditLedger,
  hold: CreditLedgerEntry,
  kind: "settle" | "refund",
  credits: number,
  userId?: string,
): void {
  if (userId !== undefined && userId !== hold.userId) {
    throw new Error("Credit hold belongs to a different user.");
  }
  const entry: CreditLedgerEntry = {
    id: newId(kind),
    userId: hold.userId,
    kind,
    credits,
    createdAt: new Date().toISOString(),
    holdId: hold.holdId,
    ...(hold.ref ? { ref: hold.ref } : {}),
  };
  ledger.entries.push(entry);
}

/**
 * Settle a hold for the actual credits consumed (defaults to the held amount).
 * Appends a settle entry adjusting for the difference. Repeated calls are
 * idempotent no-ops.
 */
export function settleHold(
  ledger: CreditLedger,
  input: { holdId: string; actualCredits?: number; userId?: string },
): void {
  const hold = findHold(ledger, input.holdId);
  if (input.userId !== undefined && input.userId !== hold.userId) {
    throw new Error("Credit hold belongs to a different user.");
  }
  if (input.actualCredits !== undefined) {
    assertCredits(input.actualCredits, true);
  }
  if (isResolved(ledger, input.holdId)) return;

  const held = -hold.credits;
  const actual = input.actualCredits ?? held;
  // hold(-held) + settle(held - actual) = -actual.
  appendHoldAdjustment(ledger, hold, "settle", held - actual, input.userId);
}

/**
 * Release an unresolved hold in full. Repeated calls (or calls after settle)
 * are idempotent no-ops.
 */
export function refundHold(
  ledger: CreditLedger,
  input: { holdId: string; userId?: string },
): void {
  const hold = findHold(ledger, input.holdId);
  if (input.userId !== undefined && input.userId !== hold.userId) {
    throw new Error("Credit hold belongs to a different user.");
  }
  if (isResolved(ledger, input.holdId)) return;

  appendHoldAdjustment(ledger, hold, "refund", -hold.credits, input.userId);
}

function createSeededServerLedger(): CreditLedger {
  const ledger = createLedger();
  grantCredits(ledger, {
    userId: DEMO_USER_ID,
    credits: 2000,
    kind: "grant",
    ref: "demo:seed",
  });
  return ledger;
}

// Keep one ledger instance across Next.js dev hot reloads.
const globalLedger = globalThis as typeof globalThis & {
  __mananServerLedger?: CreditLedger;
};

export const serverLedger: CreditLedger =
  globalLedger.__mananServerLedger ?? createSeededServerLedger();

globalLedger.__mananServerLedger = serverLedger;
