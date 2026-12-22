import { beforeEach, describe, expect, it } from "vitest";

import {
  AI_TOOL_CALLS_TABLE,
  __resetAuditForTests,
  buildToolAuditRecord,
  hashArgs,
} from "./audit";
import {
  buildHostedToolAuditPayload,
  createHostedAuditSink,
  HostedAuditError,
  type HostedAuditClient,
} from "./hosted-audit";
import { __resetDemoStoreForTests, executeToolCall } from "./tools";
import { __resetConfirmationStoreForTests } from "./confirm";

type InsertCall = {
  table: string;
  row: Record<string, unknown>;
};

function createFakeAuditClient(options: {
  failWith?: { message?: string } | null;
} = {}) {
  const inserts: InsertCall[] = [];
  const client: HostedAuditClient = {
    from(table: string) {
      return {
        insert: async (row: Record<string, unknown>) => {
          inserts.push({ table, row });
          if (options.failWith) return { error: options.failWith };
          return { error: null };
        },
      };
    },
  };
  return { client, inserts };
}

beforeEach(() => {
  __resetAuditForTests();
  __resetDemoStoreForTests();
  __resetConfirmationStoreForTests();
});

describe("hosted tool-call audit sink", () => {
  it("builds a content-free ai_tool_calls row with only the allowed columns", () => {
    const record = buildToolAuditRecord({
      userId: "user-1",
      tool: "create_note",
      args: { title: "SECRET_TITLE", blocks: [{ type: "paragraph", text: "SECRET_BODY" }] },
      risk: "medium",
      status: "executed",
      startedAt: 1000,
      finishedAt: 1010,
    });
    const payload = buildHostedToolAuditPayload(record);
    expect(Object.keys(payload).sort()).toEqual([
      "ai_run_id",
      "args_hash",
      "status",
      "tool_name",
      "user_id",
    ]);
    expect(payload).toEqual({
      user_id: "user-1",
      ai_run_id: null,
      tool_name: "create_note",
      args_hash: hashArgs({
        title: "SECRET_TITLE",
        blocks: [{ type: "paragraph", text: "SECRET_BODY" }],
      }),
      status: "executed",
    });
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("SECRET_TITLE");
    expect(serialized).not.toContain("SECRET_BODY");
    expect(serialized).not.toContain("title");
  });

  it("persists success and error calls to ai_tool_calls without raw args", async () => {
    const fake = createFakeAuditClient();
    const sink = createHostedAuditSink({ client: fake.client });

    const success = await executeToolCall({
      name: "create_note",
      args: {
        title: "SECRET_TITLE",
        blocks: [{ type: "paragraph", text: "SECRET_BODY" }],
      },
      context: { userId: "user-1", auditSink: sink },
    });
    expect(success.ok).toBe(true);

    const failure = await executeToolCall({
      name: "extract_url",
      args: { url: "file:///etc/SECRET_PATH" },
      context: { userId: "user-1", auditSink: sink },
    });
    expect(failure.ok).toBe(false);

    expect(fake.inserts).toHaveLength(2);
    expect(fake.inserts[0].table).toBe(AI_TOOL_CALLS_TABLE);
    expect(fake.inserts[0].row).toEqual({
      user_id: "user-1",
      ai_run_id: null,
      tool_name: "create_note",
      args_hash: hashArgs({
        title: "SECRET_TITLE",
        blocks: [{ type: "paragraph", text: "SECRET_BODY" }],
      }),
      status: "executed",
    });
    expect(fake.inserts[1].row).toEqual({
      user_id: "user-1",
      ai_run_id: null,
      tool_name: "extract_url",
      args_hash: hashArgs({ url: "file:///etc/SECRET_PATH" }),
      status: "handler_error",
    });

    const serialized = JSON.stringify(fake.inserts);
    expect(serialized).not.toContain("SECRET_TITLE");
    expect(serialized).not.toContain("SECRET_BODY");
    expect(serialized).not.toContain("SECRET_PATH");
    expect(serialized).not.toContain("rawError");
  });

  it("throws a safe error when insert fails and fails closed before side effects", async () => {
    const fake = createFakeAuditClient({
      failWith: { message: "provider detail SECRET_DB_ERROR" },
    });
    const sink = createHostedAuditSink({ client: fake.client });
    const record = buildToolAuditRecord({
      userId: "user-1",
      tool: "get_user_profile",
      args: {},
      status: "executed",
    });
    await expect(sink.append(record)).rejects.toBeInstanceOf(HostedAuditError);
    try {
      await sink.append(record);
    } catch (error) {
      expect(String(error)).not.toContain("SECRET_DB_ERROR");
    }

    const unknown = await executeToolCall({
      name: "fetch_url",
      args: { url: "https://example.com" },
      context: { userId: "user-1", auditSink: sink },
    });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.error.code).toBe("audit_failed");
  });
});
