import { beforeEach, describe, expect, it } from "vitest";

import { hashArgs } from "./audit";
import {
  CONFIRMATION_TOKEN_TTL_MS,
  __resetConfirmationStoreForTests,
  hashConfirmationToken,
} from "./confirm";
import {
  CONFIRMATION_AUDIT_ACTION,
  CONFIRMATION_AUDIT_TABLE,
  HostedConfirmationError,
  buildConfirmationAuditRow,
  createHostedConfirmationStore,
  type HostedConfirmClient,
  type HostedConfirmQuery,
  type HostedQueryResult,
} from "./hosted-confirm";
import {
  __resetDemoStoreForTests,
  demoStore,
  executeToolCall,
} from "./tools";

type Row = Record<string, unknown>;

function readPath(row: Row, column: string): unknown {
  if (column.startsWith("metadata->>")) {
    const key = column.slice("metadata->>".length);
    const metadata = row.metadata;
    if (!metadata || typeof metadata !== "object") return undefined;
    return (metadata as Record<string, unknown>)[key];
  }
  return row[column];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function createFakeConfirmClient(options: {
  failInsert?: boolean;
  failSelect?: boolean;
  failUpdate?: boolean;
} = {}) {
  const rows: Row[] = [];

  function clientFrom(table: string): HostedConfirmQuery {
    let op: "select" | "insert" | "update" = "select";
    let inserted: Row = {};
    let updating: Row = {};
    let selected = false;
    const filters: Array<
      { type: "eq" | "is"; column: string; value: unknown }
    > = [];

    const matches = (row: Row): boolean =>
      filters.every((filter) => {
        const actual = readPath(row, filter.column);
        if (filter.type === "eq") return actual === filter.value;
        if (filter.value === null) return actual === null || actual === undefined;
        return actual === filter.value;
      });

    const run = (single: boolean): HostedQueryResult => {
      if (op === "insert") {
        if (options.failInsert) {
          return { data: null, error: { message: "insert secret detail" } };
        }
        const row = clone(inserted);
        row.id = typeof row.id === "string" ? row.id : `audit-${rows.length + 1}`;
        if (table === CONFIRMATION_AUDIT_TABLE) rows.push(row);
        return { data: null, error: null };
      }
      if (op === "update") {
        if (options.failUpdate) {
          return { data: null, error: { message: "update secret detail" } };
        }
        const matched = rows.filter(matches);
        for (const row of matched) {
          Object.assign(row, clone(updating));
        }
        return {
          data: selected ? matched.map((row) => ({ id: row.id })) : null,
          error: null,
        };
      }
      if (options.failSelect) {
        return { data: null, error: { message: "select secret detail" } };
      }
      const matched = rows.filter(matches);
      if (single) return { data: matched[0] ?? null, error: null };
      return { data: matched, error: null };
    };

    const builder: HostedConfirmQuery = {
      select() {
        selected = true;
        return builder;
      },
      eq(column, value) {
        filters.push({ type: "eq", column, value });
        return builder;
      },
      is(column, value) {
        filters.push({ type: "is", column, value });
        return builder;
      },
      insert(values) {
        op = "insert";
        inserted = values;
        return builder;
      },
      update(values) {
        op = "update";
        updating = values;
        return builder;
      },
      maybeSingle() {
        return Promise.resolve(
          run(true) as HostedQueryResult<Record<string, unknown> | null>,
        );
      },
      single() {
        return Promise.resolve(
          run(true) as HostedQueryResult<Record<string, unknown> | null>,
        );
      },
      then(onFulfilled, onRejected) {
        return Promise.resolve(run(false)).then(onFulfilled, onRejected);
      },
    };
    return builder;
  }

  const client: HostedConfirmClient = { from: clientFrom };
  return { client, rows };
}

beforeEach(() => {
  __resetConfirmationStoreForTests();
  __resetDemoStoreForTests();
});

describe("hosted confirmation token store", () => {
  it("stores only the token hash and metadata in an audit_log row", async () => {
    const fake = createFakeConfirmClient();
    const store = createHostedConfirmationStore({ client: fake.client });
    const issued = await store.issue({
      userId: "user-1",
      tool: "start_exam",
      args: { courseId: "c1", durationMinutes: 45 },
      now: 1000,
    });
    expect(issued.token.length).toBeGreaterThan(20);
    expect(issued.expiresAt).toBe(1000 + CONFIRMATION_TOKEN_TTL_MS);
    expect(issued.expiresInMs).toBe(CONFIRMATION_TOKEN_TTL_MS);
    expect(issued.argsHash).toBe(
      hashArgs({ courseId: "c1", durationMinutes: 45 }),
    );

    expect(fake.rows).toHaveLength(1);
    const row = fake.rows[0];
    expect(row).toMatchObject({
      user_id: "user-1",
      action: CONFIRMATION_AUDIT_ACTION,
      entity_type: "start_exam",
      metadata: {
        token_hash: hashConfirmationToken(issued.token),
        tool: "start_exam",
        args_hash: hashArgs({ courseId: "c1", durationMinutes: 45 }),
        expires_at: 1000 + CONFIRMATION_TOKEN_TTL_MS,
        used_at: null,
      },
    });
    const serialized = JSON.stringify(fake.rows);
    expect(serialized).not.toContain(issued.token);
    expect(serialized).not.toContain('"token"');
    expect(JSON.stringify(buildConfirmationAuditRow({
      userId: "u",
      tool: "start_exam",
      tokenHash: "abc",
      argsHash: "def",
      expiresAt: 5,
    }))).not.toContain("raw");
  });

  it("consumes once, marks used_at, and rejects replay", async () => {
    const fake = createFakeConfirmClient();
    const store = createHostedConfirmationStore({ client: fake.client });
    const args = { blockId: "b1", day: "2026-12-20" };
    const issued = await store.issue({
      userId: "user-1",
      tool: "update_plan_block",
      args,
      now: 1000,
    });
    const consumed = await store.consume({
      token: issued.token,
      userId: "user-1",
      tool: "update_plan_block",
      args,
      now: 2000,
    });
    expect(consumed).toEqual({ ok: true, argsHash: issued.argsHash });
    expect(
      (fake.rows[0].metadata as Record<string, unknown>).used_at,
    ).toBe(2000);

    const replay = await store.consume({
      token: issued.token,
      userId: "user-1",
      tool: "update_plan_block",
      args,
      now: 3000,
    });
    expect(replay).toEqual({ ok: false, reason: "used" });
  });

  it("enforces user, tool and args binding without consuming on mismatch", async () => {
    const fake = createFakeConfirmClient();
    const store = createHostedConfirmationStore({ client: fake.client });
    const args = { courseId: "c1", durationMinutes: 45 };
    const issued = await store.issue({
      userId: "user-1",
      tool: "start_exam",
      args,
      now: 1000,
    });

    expect(
      await store.consume({
        token: issued.token,
        userId: "user-2",
        tool: "start_exam",
        args,
        now: 1100,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
    expect(
      await store.consume({
        token: issued.token,
        userId: "user-1",
        tool: "update_plan_block",
        args,
        now: 1100,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
    expect(
      await store.consume({
        token: issued.token,
        userId: "user-1",
        tool: "start_exam",
        args: { ...args, durationMinutes: 60 },
        now: 1100,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
    expect(
      (fake.rows[0].metadata as Record<string, unknown>).used_at,
    ).toBeNull();

    expect(
      await store.consume({
        token: issued.token,
        userId: "user-1",
        tool: "start_exam",
        args,
        now: 1200,
      }),
    ).toEqual({ ok: true, argsHash: issued.argsHash });
  });

  it("expires tokens and rejects unknown or malformed tokens", async () => {
    const fake = createFakeConfirmClient();
    const store = createHostedConfirmationStore({ client: fake.client });
    const args = { blockId: "b1", day: "2026-12-20" };
    const issued = await store.issue({
      userId: "user-1",
      tool: "update_plan_block",
      args,
      ttlMs: 50,
      now: 1000,
    });
    expect(
      await store.consume({
        token: issued.token,
        userId: "user-1",
        tool: "update_plan_block",
        args,
        now: 1049,
      }),
    ).toEqual({ ok: true, argsHash: issued.argsHash });

    const expired = await store.issue({
      userId: "user-1",
      tool: "update_plan_block",
      args,
      ttlMs: 50,
      now: 1000,
    });
    expect(
      await store.consume({
        token: expired.token,
        userId: "user-1",
        tool: "update_plan_block",
        args,
        now: 1050,
      }),
    ).toEqual({ ok: false, reason: "expired" });

    expect(
      await store.consume({
        token: "not-a-real-token",
        userId: "user-1",
        tool: "start_exam",
        args: {},
        now: 1050,
      }),
    ).toEqual({ ok: false, reason: "invalid" });
  });

  it("handles a concurrent consume race with exactly one winner", async () => {
    const fake = createFakeConfirmClient();
    const store = createHostedConfirmationStore({ client: fake.client });
    const args = { courseId: "c1", durationMinutes: 45 };
    const issued = await store.issue({
      userId: "user-1",
      tool: "start_exam",
      args,
      now: 1000,
    });
    const [first, second] = await Promise.all([
      store.consume({
        token: issued.token,
        userId: "user-1",
        tool: "start_exam",
        args,
        now: 2000,
      }),
      store.consume({
        token: issued.token,
        userId: "user-1",
        tool: "start_exam",
        args,
        now: 2001,
      }),
    ]);
    const results = [first, second];
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual([
      { ok: false, reason: "used" },
    ]);
  });

  it("fails closed on service-role errors with safe messages", async () => {
    const insertFake = createFakeConfirmClient({ failInsert: true });
    const insertStore = createHostedConfirmationStore({
      client: insertFake.client,
    });
    await expect(
      insertStore.issue({
        userId: "user-1",
        tool: "start_exam",
        args: {},
        now: 1000,
      }),
    ).rejects.toBeInstanceOf(HostedConfirmationError);

    const selectFake = createFakeConfirmClient();
    const selectStore = createHostedConfirmationStore({
      client: selectFake.client,
    });
    const issued = await selectStore.issue({
      userId: "user-1",
      tool: "start_exam",
      args: {},
      now: 1000,
    });
    const failing = createFakeConfirmClient({ failUpdate: true });
    failing.rows.push(...clone(selectFake.rows));
    const failStore = createHostedConfirmationStore({ client: failing.client });
    expect(
      await failStore.consume({
        token: issued.token,
        userId: "user-1",
        tool: "start_exam",
        args: {},
        now: 1100,
      }),
    ).toEqual({ ok: false, reason: "invalid" });
  });

  it("is consumed by executeToolCall when injected through ToolContext", async () => {
    const fake = createFakeConfirmClient();
    const store = createHostedConfirmationStore({ client: fake.client });
    const args = { courseId: "c1", durationMinutes: 45 };
    const issued = await store.issue({
      userId: "user-1",
      tool: "start_exam",
      args,
      now: 1000,
    });
    const executed = await executeToolCall({
      name: "start_exam",
      args,
      confirmationToken: issued.token,
      context: {
        userId: "user-1",
        confirmationStore: store,
        clock: () => 2000,
      },
    });
    expect(executed.ok).toBe(true);
    expect(demoStore.get("user-1").examAttempts).toHaveLength(1);

    const replay = await executeToolCall({
      name: "start_exam",
      args,
      confirmationToken: issued.token,
      context: {
        userId: "user-1",
        confirmationStore: store,
        clock: () => 3000,
      },
    });
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.error.reason).toBe("used");
    expect(demoStore.get("user-1").examAttempts).toHaveLength(1);
  });
});
