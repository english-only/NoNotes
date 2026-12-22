import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearAiKey, setAiKey } from "@/lib/ai/manan-ai";
import { resetByokClientUsage } from "@/lib/ai/byok-client";
import { parseGenerationJson } from "./prompts";
import { generateQuestions } from "./generate";

const source = { id: "s1", title: "Cells", text: "Mitochondria produce ATP." };
const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  clearAiKey();
  resetByokClientUsage();
});

afterEach(() => {
  clearAiKey();
  resetByokClientUsage();
  vi.unstubAllGlobals();
});

function base(overrides: Partial<Parameters<typeof generateQuestions>[0]> = {}) {
  return {
    courseTitle: "Biology",
    topicTitle: "Cells",
    source,
    count: 2,
    signal: new AbortController().signal,
    chatFn: vi.fn(async () =>
      JSON.stringify({
        questions: [
          { prompt: "Explain the role of mitochondria.", type: "short", marks: 4 },
          { prompt: "Assess the evidence.", type: "extended", marks: 6 },
        ],
      }),
    ),
    persistRaw: vi.fn(async () => "raw-1"),
    ...overrides,
  };
}

describe("generateQuestions", () => {
  it("returns validated drafts, reports progress in order and stores the raw reply", async () => {
    const stages: string[] = [];
    const input = base({
      onProgress: (progress) => stages.push(progress.stage),
    });
    const result = await generateQuestions(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.drafts).toHaveLength(2);
    expect(result.rawId).toBe("raw-1");
    expect(stages).toEqual(["reading", "asking", "checking", "done"]);
    expect(input.persistRaw).toHaveBeenCalledOnce();
  });

  it("tags the request as bulk_generation", async () => {
    const input = base();
    await generateQuestions(input);
    expect(input.chatFn).toHaveBeenCalledWith(
      expect.objectContaining({ feature: "bulk_generation" }),
    );
  });

  it("is locked for BYOK: throws hosted-credit refusal before any fetch", async () => {
    await setAiKey("sk-test-bulk", false);
    const stages: string[] = [];
    const result = await generateQuestions({
      courseTitle: "Biology",
      topicTitle: "Cells",
      source,
      count: 2,
      signal: new AbortController().signal,
      onProgress: (progress) => stages.push(progress.stage),
      persistRaw: vi.fn(async () => "raw-1"),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/hosted credits/i);
      expect(result.cancelled).toBe(false);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(stages).toEqual(["reading", "asking", "failed"]);
  });

  it("saves nothing when the reply is not a question set", async () => {
    const input = base({ chatFn: vi.fn(async () => "Sorry, I cannot.") });
    const result = await generateQuestions(input);
    expect(result.ok).toBe(false);
    expect(input.persistRaw).not.toHaveBeenCalled();
  });

  it("stops on an abort and reports a cancel", async () => {
    const controller = new AbortController();
    controller.abort();
    const input = base({ signal: controller.signal });
    const result = await generateQuestions(input);
    expect(result).toEqual({ ok: false, reason: "Cancelled.", cancelled: true });
    expect(input.chatFn).not.toHaveBeenCalled();
  });

  it("maps a provider failure to one sentence", async () => {
    const input = base({
      chatFn: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    const result = await generateQuestions(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("provider");
      expect(result.cancelled).toBe(false);
    }
  });
});

describe("parseGenerationJson", () => {
  it("accepts a fenced set and balances criteria marks", () => {
    const drafts = parseGenerationJson(
      '```json\n{"questions":[{"prompt":"Explain X.","type":"short","marks":6,"criteria":[{"text":"A","marks":3},{"text":"B","marks":3}],"modelAnswer":"X."}]}\n```',
    );
    expect(drafts).toHaveLength(1);
    expect(drafts?.[0].marks).toBe(6);
    expect(drafts?.[0].criteria.reduce((sum, c) => sum + c.marks, 0)).toBe(6);
  });

  it("returns null for prose and a broken contract", () => {
    expect(parseGenerationJson("I cannot help with that.")).toBeNull();
    expect(parseGenerationJson('{"questions":[]}')).toBeNull();
  });
});
