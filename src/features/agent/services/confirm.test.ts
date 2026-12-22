import { beforeEach, describe, expect, it } from "vitest";

import {
  CONFIRMATION_TOKEN_TTL_MS,
  MAX_CONFIRMATION_TOKEN_TTL_MS,
  consumeConfirmationToken,
  issueConfirmationToken,
  __resetConfirmationStoreForTests,
} from "./confirm";
import { hashArgs } from "./audit";

beforeEach(() => {
  __resetConfirmationStoreForTests();
});

describe("confirmation tokens", () => {
  it("issues a one-time token bound to user, tool and canonical args hash", () => {
    const issued = issueConfirmationToken({
      userId: "user-1",
      tool: "start_exam",
      args: { courseId: "c1", durationMinutes: 60 },
      now: 1000,
    });
    expect(issued.token.length).toBeGreaterThan(20);
    expect(issued.expiresAt).toBe(1000 + CONFIRMATION_TOKEN_TTL_MS);
    expect(issued.argsHash).toBe(
      hashArgs({ durationMinutes: 60, courseId: "c1" }),
    );

    const consumed = consumeConfirmationToken({
      token: issued.token,
      userId: "user-1",
      tool: "start_exam",
      args: { durationMinutes: 60, courseId: "c1" },
      now: 2000,
    });
    expect(consumed).toEqual({ ok: true, argsHash: issued.argsHash });

    const replay = consumeConfirmationToken({
      token: issued.token,
      userId: "user-1",
      tool: "start_exam",
      args: { durationMinutes: 60, courseId: "c1" },
      now: 3000,
    });
    expect(replay).toEqual({ ok: false, reason: "used" });
  });

  it("rejects mismatched user, tool or arguments without consuming the token", () => {
    const issued = issueConfirmationToken({
      userId: "user-1",
      tool: "start_exam",
      args: { durationMinutes: 60 },
      now: 1000,
    });
    expect(
      consumeConfirmationToken({
        token: issued.token,
        userId: "user-2",
        tool: "start_exam",
        args: { durationMinutes: 60 },
        now: 1100,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
    expect(
      consumeConfirmationToken({
        token: issued.token,
        userId: "user-1",
        tool: "update_plan_block",
        args: { durationMinutes: 60 },
        now: 1100,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
    expect(
      consumeConfirmationToken({
        token: issued.token,
        userId: "user-1",
        tool: "start_exam",
        args: { durationMinutes: 61 },
        now: 1100,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });

    // The original holder can still use the token once.
    expect(
      consumeConfirmationToken({
        token: issued.token,
        userId: "user-1",
        tool: "start_exam",
        args: { durationMinutes: 60 },
        now: 1200,
      }),
    ).toEqual({ ok: true, argsHash: issued.argsHash });
  });

  it("expires tokens and rejects unknown or malformed tokens", () => {
    const issued = issueConfirmationToken({
      userId: "user-1",
      tool: "update_plan_block",
      args: { blockId: "b1", day: "2026-12-20" },
      ttlMs: 50,
      now: 1000,
    });
    expect(
      consumeConfirmationToken({
        token: issued.token,
        userId: "user-1",
        tool: "update_plan_block",
        args: { blockId: "b1", day: "2026-12-20" },
        now: 1049,
      }).ok,
    ).toBe(true);

    const second = issueConfirmationToken({
      userId: "user-1",
      tool: "update_plan_block",
      args: { blockId: "b1", day: "2026-12-20" },
      ttlMs: 50,
      now: 1000,
    });
    expect(
      consumeConfirmationToken({
        token: second.token,
        userId: "user-1",
        tool: "update_plan_block",
        args: { blockId: "b1", day: "2026-12-20" },
        now: 1050,
      }),
    ).toEqual({ ok: false, reason: "expired" });
    expect(
      consumeConfirmationToken({
        token: "not-a-real-token",
        userId: "user-1",
        tool: "start_exam",
        args: {},
        now: 1050,
      }),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(() =>
      issueConfirmationToken({
        userId: "u",
        tool: "start_exam",
        args: {},
        ttlMs: 0,
      }),
    ).toThrow(/TTL/);
  });

  it("caps TTL at the maximum and issues distinct tokens", () => {
    const a = issueConfirmationToken({
      userId: "u",
      tool: "start_exam",
      args: { a: 1 },
      ttlMs: MAX_CONFIRMATION_TOKEN_TTL_MS * 10,
      now: 1000,
    });
    const b = issueConfirmationToken({
      userId: "u",
      tool: "start_exam",
      args: { a: 1 },
      now: 1000,
    });
    expect(a.expiresInMs).toBe(MAX_CONFIRMATION_TOKEN_TTL_MS);
    expect(a.token).not.toBe(b.token);
  });
});
