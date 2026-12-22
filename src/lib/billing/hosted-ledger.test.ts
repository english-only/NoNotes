import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  HostedLedgerError,
  hostedGetBalance,
  hostedGrantCredits,
  hostedHoldCredits,
  hostedRefundHold,
  hostedSettleHold,
  isHostedBillingConfigured,
  type HostedLedgerClient,
  type HostedRpcResult,
} from "./hosted-ledger";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

const originalEnv: Record<string, string | undefined> = {};

type Call = { fn: string; args: Record<string, unknown> };

function fakeClient(
  responder: (
    fn: string,
    args: Record<string, unknown>,
  ) => HostedRpcResult | Promise<HostedRpcResult>,
): { client: HostedLedgerClient; calls: Call[] } {
  const calls: Call[] = [];
  const client: HostedLedgerClient = {
    async rpc(fn, args) {
      calls.push({ fn, args });
      return responder(fn, args);
    },
  };
  return { client, calls };
}

beforeEach(() => {
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("hosted credit ledger adapter", () => {
  it("is configured only when Supabase URL and service-role key exist", () => {
    expect(isHostedBillingConfigured()).toBe(false);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    expect(isHostedBillingConfigured()).toBe(false);
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-value";
    expect(isHostedBillingConfigured()).toBe(true);
  });

  it("fails closed when no client is injected and hosted billing is unconfigured", async () => {
    await expect(hostedGetBalance("user-1")).rejects.toBeInstanceOf(
      HostedLedgerError,
    );
  });

  it("reads balance through credit_ledger_balance", async () => {
    const { client, calls } = fakeClient(() => ({
      data: 42,
      error: null,
    }));
    await expect(hostedGetBalance("user-1", { client })).resolves.toBe(42);
    expect(calls).toEqual([
      { fn: "credit_ledger_balance", args: { p_user_id: "user-1" } },
    ]);
  });

  it("maps RPC and malformed balance errors without leaking details", async () => {
    const failing = fakeClient(() => ({
      data: null,
      error: { message: "upstream secret detail" },
    }));
    await expect(
      hostedGetBalance("user-1", { client: failing.client }),
    ).rejects.toThrow("Could not read the hosted credit balance.");

    const malformed = fakeClient(() => ({ data: "not-a-number", error: null }));
    await expect(
      hostedGetBalance("user-1", { client: malformed.client }),
    ).rejects.toBeInstanceOf(HostedLedgerError);

    const throwing: HostedLedgerClient = {
      rpc() {
        throw new Error("network raw detail");
      },
    };
    await expect(
      hostedGetBalance("user-1", { client: throwing }),
    ).rejects.toThrow("Could not read the hosted credit balance.");
  });

  it("validates user ids and integer credits locally before any RPC", async () => {
    const { client, calls } = fakeClient(() => ({
      data: { holdId: "hold-1" },
      error: null,
    }));
    await expect(
      hostedGetBalance("   ", { client }),
    ).rejects.toBeInstanceOf(HostedLedgerError);
    await expect(
      hostedHoldCredits({ userId: "user-1", credits: 0 }, { client }),
    ).rejects.toBeInstanceOf(HostedLedgerError);
    await expect(
      hostedHoldCredits({ userId: "user-1", credits: -1 }, { client }),
    ).rejects.toBeInstanceOf(HostedLedgerError);
    await expect(
      hostedHoldCredits({ userId: "user-1", credits: 1.5 }, { client }),
    ).rejects.toBeInstanceOf(HostedLedgerError);
    expect(calls).toHaveLength(0);
  });

  it("holds credits and maps insufficient and malformed results", async () => {
    const held = fakeClient(() => ({
      data: { holdId: "hold-abc" },
      error: null,
    }));
    await expect(
      hostedHoldCredits(
        { userId: "user-1", credits: 5, ref: "chat:1" },
        { client: held.client },
      ),
    ).resolves.toEqual({ holdId: "hold-abc" });
    expect(held.calls).toEqual([
      {
        fn: "credit_ledger_hold",
        args: { p_user_id: "user-1", p_credits: 5, p_ref: "chat:1" },
      },
    ]);

    const insufficient = fakeClient(() => ({
      data: { error: "insufficient", balance: 3 },
      error: null,
    }));
    await expect(
      hostedHoldCredits(
        { userId: "user-1", credits: 5 },
        { client: insufficient.client },
      ),
    ).resolves.toEqual({ error: "insufficient", balance: 3 });

    const malformed = fakeClient(() => ({ data: {}, error: null }));
    await expect(
      hostedHoldCredits({ userId: "user-1", credits: 5 }, { client: malformed.client }),
    ).rejects.toBeInstanceOf(HostedLedgerError);
  });

  it("settles and refunds holds through the RPCs", async () => {
    const { client, calls } = fakeClient(() => ({ data: null, error: null }));
    await hostedSettleHold(
      { userId: "user-1", holdId: "hold-1", actualCredits: 0 },
      { client },
    );
    await hostedRefundHold(
      { userId: "user-1", holdId: "hold-1" },
      { client },
    );
    expect(calls).toEqual([
      {
        fn: "credit_ledger_settle",
        args: {
          p_user_id: "user-1",
          p_hold_id: "hold-1",
          p_actual_credits: 0,
        },
      },
      {
        fn: "credit_ledger_refund",
        args: { p_user_id: "user-1", p_hold_id: "hold-1" },
      },
    ]);

    const failing = fakeClient(() => ({
      data: null,
      error: { message: "raw provider detail" },
    }));
    await expect(
      hostedSettleHold(
        { userId: "user-1", holdId: "hold-1", actualCredits: 2 },
        { client: failing.client },
      ),
    ).rejects.toThrow("Could not finalize credits for this action.");
    await expect(
      hostedRefundHold(
        { userId: "user-1", holdId: "hold-1" },
        { client: failing.client },
      ),
    ).rejects.toThrow("Could not release held credits.");
  });

  it("grants credits idempotently and reports replay as false", async () => {
    const { client, calls } = fakeClient((_fn, args) => ({
      data: args.p_idempotency_key !== "already:used",
      error: null,
    }));

    await expect(
      hostedGrantCredits(
        {
          userId: "user-1",
          credits: 500,
          kind: "purchase",
          ref: "checkout:cs_1",
          idempotencyKey: "checkout:cs_1",
        },
        { client },
      ),
    ).resolves.toBe(true);
    await expect(
      hostedGrantCredits(
        {
          userId: "user-1",
          credits: 500,
          kind: "purchase",
          ref: "checkout:cs_1",
          idempotencyKey: "already:used",
        },
        { client },
      ),
    ).resolves.toBe(false);

    expect(calls).toEqual([
      {
        fn: "credit_ledger_grant",
        args: {
          p_user_id: "user-1",
          p_credits: 500,
          p_kind: "purchase",
          p_ref: "checkout:cs_1",
          p_idempotency_key: "checkout:cs_1",
        },
      },
      {
        fn: "credit_ledger_grant",
        args: {
          p_user_id: "user-1",
          p_credits: 500,
          p_kind: "purchase",
          p_ref: "checkout:cs_1",
          p_idempotency_key: "already:used",
        },
      },
    ]);

    await expect(
      hostedGrantCredits(
        {
          userId: "user-1",
          credits: 500,
          kind: "refund" as never,
          idempotencyKey: "key",
        },
        { client },
      ),
    ).rejects.toBeInstanceOf(HostedLedgerError);
    await expect(
      hostedGrantCredits(
        { userId: "user-1", credits: 500, kind: "grant", idempotencyKey: " " },
        { client },
      ),
    ).rejects.toBeInstanceOf(HostedLedgerError);
  });
});
