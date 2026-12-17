import { beforeEach, describe, expect, it } from "vitest";

import {
  AI_TOOL_CALLS_TABLE,
  buildToolAuditRecord,
  canonicalizeArgs,
  createMemoryAuditSink,
  getDefaultAuditSink,
  hashArgs,
  recordToolCall,
  __resetAuditForTests,
} from "./audit";

beforeEach(() => {
  __resetAuditForTests();
});

describe("agent audit", () => {
  it("hashes arguments deterministically regardless of key order", () => {
    const a = hashArgs({ title: "Secret note", blocks: [{ text: "hello", type: "paragraph" }], courseId: "c1" });
    const b = hashArgs({ courseId: "c1", blocks: [{ type: "paragraph", text: "hello" }], title: "Secret note" });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(hashArgs({ title: "Different" })).not.toBe(a);
    expect(canonicalizeArgs({ b: 1, a: undefined, c: 2 })).toBe('{"b":1,"c":2}');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(canonicalizeArgs(circular)).toBe('{"self":"[Circular]"}');
  });

  it("records the args hash and metadata, never raw arguments", () => {
    const record = recordToolCall({
      userId: "user-1",
      tool: "create_note",
      args: { title: "do-not-leak-this-title", blocks: [{ text: "private content", type: "paragraph" }] },
      risk: "medium",
      status: "executed",
      startedAt: 1000,
      finishedAt: 1042,
      resultSummary: "ok",
    });
    expect(record.table).toBe(AI_TOOL_CALLS_TABLE);
    expect(record.argsHash).toBe(
      hashArgs({
        title: "do-not-leak-this-title",
        blocks: [{ text: "private content", type: "paragraph" }],
      }),
    );
    expect(record.risk).toBe("medium");
    expect(record.status).toBe("executed");
    expect(record.durationMs).toBe(42);
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("do-not-leak-this-title");
    expect(serialized).not.toContain("private content");
    expect(serialized).not.toContain("blocks");
    expect(getDefaultAuditSink().records).toHaveLength(1);
  });

  it("uses a bounded sink and can be cleared", () => {
    const sink = createMemoryAuditSink(2);
    for (let i = 0; i < 4; i += 1) {
      recordToolCall(
        { userId: "u", tool: "get_user_profile", args: { n: i }, status: "executed" },
        sink,
      );
    }
    expect(sink.records).toHaveLength(2);
    sink.clear();
    expect(sink.records).toHaveLength(0);
  });

  it("truncates error codes and omits absent optional fields", () => {
    const record = buildToolAuditRecord({
      userId: "u",
      tool: "unknown",
      args: {},
      status: "denied",
      errorCode: "x".repeat(200),
    });
    expect(record.errorCode).toHaveLength(80);
    expect(record.resultSummary).toBeUndefined();
    expect(record.risk).toBe("unknown");
  });
});
