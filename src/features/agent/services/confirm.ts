/**
 * One-time confirmation tokens for high-risk/destructive agent tools
 * (SPEC §14.5, §14.9).
 *
 * A token is opaque, stored only as a SHA-256 hash, bound to the exact
 * user + tool + canonical args hash, expires after a short TTL, and can be
 * consumed exactly once. The in-memory store is the local/demo adapter; the
 * hosted deployment should back the same interface with Postgres.
 */

import { createHash, randomBytes } from "node:crypto";

import { hashArgs } from "./audit";

export const CONFIRMATION_TOKEN_TTL_MS = 5 * 60_000;
export const MAX_CONFIRMATION_TOKEN_TTL_MS = 15 * 60_000;
export const MAX_CONFIRMATION_TOKENS = 10_000;

type ConfirmationEntry = {
  tokenHash: string;
  userId: string;
  tool: string;
  argsHash: string;
  createdAt: number;
  expiresAt: number;
  usedAt?: number;
};

const tokens = new Map<string, ConfirmationEntry>();

/** SHA-256 hex digest of an opaque confirmation token. Never store the raw token. */
export function hashConfirmationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashToken(token: string): string {
  return hashConfirmationToken(token);
}

/** Generate an opaque, high-entropy confirmation token. */
export function generateConfirmationToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Validate and cap a requested TTL. Throws for non-positive/invalid values. */
export function normalizeConfirmationTtl(ttlMs?: number): number {
  const ttl = ttlMs ?? CONFIRMATION_TOKEN_TTL_MS;
  if (!Number.isFinite(ttl) || ttl <= 0) {
    throw new Error("Confirmation token TTL must be positive.");
  }
  return Math.min(Math.floor(ttl), MAX_CONFIRMATION_TOKEN_TTL_MS);
}

function prune(now: number): void {
  for (const [key, entry] of tokens) {
    // Keep recently expired entries briefly so callers get an explicit
    // "expired" result instead of a generic "invalid" one.
    if (
      entry.usedAt === undefined &&
      entry.expiresAt <= now - CONFIRMATION_TOKEN_TTL_MS
    ) {
      tokens.delete(key);
    } else if (
      entry.usedAt !== undefined &&
      now - entry.usedAt > CONFIRMATION_TOKEN_TTL_MS
    ) {
      tokens.delete(key);
    }
  }
  while (tokens.size > MAX_CONFIRMATION_TOKENS) {
    const oldestKey = tokens.keys().next().value;
    if (oldestKey === undefined) break;
    tokens.delete(oldestKey);
  }
}

export type ConfirmationTokenInput = {
  userId: string;
  tool: string;
  args: unknown;
  ttlMs?: number;
  now?: number;
};

export type IssuedConfirmationToken = {
  token: string;
  expiresAt: number;
  expiresInMs: number;
  argsHash: string;
};

export function issueConfirmationToken(
  input: ConfirmationTokenInput,
): IssuedConfirmationToken {
  const now = input.now ?? Date.now();
  const boundedTtl = normalizeConfirmationTtl(input.ttlMs);
  prune(now);
  const token = generateConfirmationToken();
  const tokenHash = hashToken(token);
  const argsHash = hashArgs(input.args);
  const expiresAt = now + boundedTtl;
  tokens.set(tokenHash, {
    tokenHash,
    userId: input.userId,
    tool: input.tool,
    argsHash,
    createdAt: now,
    expiresAt,
  });
  return { token, expiresAt, expiresInMs: boundedTtl, argsHash };
}

export type ConsumeConfirmationInput = {
  token: string;
  userId: string;
  tool: string;
  args: unknown;
  now?: number;
};

export type ConsumeConfirmationResult =
  | { ok: true; argsHash: string }
  | {
      ok: false;
      reason: "invalid" | "expired" | "used" | "mismatch";
    };

/** Verify and consume a one-time token in a single synchronous step. */
export function consumeConfirmationToken(
  input: ConsumeConfirmationInput,
): ConsumeConfirmationResult {
  const now = input.now ?? Date.now();
  prune(now);
  if (!input.token || typeof input.token !== "string") {
    return { ok: false, reason: "invalid" };
  }
  const tokenHash = hashToken(input.token);
  const entry = tokens.get(tokenHash);
  if (!entry) return { ok: false, reason: "invalid" };
  if (entry.usedAt !== undefined) return { ok: false, reason: "used" };
  if (entry.expiresAt <= now) {
    tokens.delete(tokenHash);
    return { ok: false, reason: "expired" };
  }
  const argsHash = hashArgs(input.args);
  if (
    entry.userId !== input.userId ||
    entry.tool !== input.tool ||
    entry.argsHash !== argsHash
  ) {
    return { ok: false, reason: "mismatch" };
  }
  entry.usedAt = now;
  return { ok: true, argsHash };
}

/**
 * Storage abstraction for confirmation tokens. The in-memory adapter keeps the
 * pure synchronous functions above; the hosted adapter uses service-role
 * `audit_log` rows through `lib/agent/hosted-confirm.ts`.
 */
export type ConfirmationTokenStore = {
  issue: (
    input: ConfirmationTokenInput,
  ) => IssuedConfirmationToken | Promise<IssuedConfirmationToken>;
  consume: (
    input: ConsumeConfirmationInput,
  ) => ConsumeConfirmationResult | Promise<ConsumeConfirmationResult>;
};

export const memoryConfirmationStore: ConfirmationTokenStore = {
  issue: issueConfirmationToken,
  consume: consumeConfirmationToken,
};

/** Test-only: clear the confirmation token store. */
export function __resetConfirmationStoreForTests(): void {
  tokens.clear();
}
