import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearAiKey, setAiKey } from "@/lib/ai/manan-ai";
import { resetByokClientUsage } from "@/lib/ai/byok-client";
import type { Question } from "@/lib/database/manan/schema";
import { markQuestionWithAi } from "./marking";

const question: Question = {
  id: "q1",
  courseId: "c1",
  topicId: "t1",
  paperId: "p1",
  prompt: "Explain why the treaty failed.",
  type: "short",
  marks: 4,
  criteria: [{ id: "c1", text: "Names the cause", marks: 4 }],
  modelAnswer: "The Senate refused to ratify it.",
  origin: "imported",
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
};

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

describe("full-paper AI marking", () => {
  it("is locked for BYOK before any fetch, even with a key set", async () => {
    await setAiKey("sk-test-exam", false);
    const run = await markQuestionWithAi({
      question,
      answerText: "The Senate refused.",
      courseTitle: "Modern History",
      topicTitle: "The Cold War",
    });
    expect(run.ok).toBe(false);
    if (!run.ok) {
      expect(run.cancelled).toBe(false);
      expect(run.reason).toMatch(/hosted credits/i);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a locked refusal without a key too", async () => {
    const run = await markQuestionWithAi({
      question,
      answerText: "The Senate refused.",
      courseTitle: "Modern History",
      topicTitle: null,
    });
    expect(run.ok).toBe(false);
    if (!run.ok) expect(run.reason).toMatch(/hosted credits/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
