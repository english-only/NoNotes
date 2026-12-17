import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "@/lib/db/manan/database";
import type { PaperStructure } from "./paper";
import {
  clearExamDraft,
  createAttemptAnswers,
  finishAttemptOnce,
  loadExamDraft,
  loadPaperStructure,
  saveExamDraft,
  savePaperStructure,
  writeAnswerMarking,
} from "./store";

const db = getMananDatabase();
const T0 = Date.UTC(2026, 4, 1, 9, 0, 0);
const clockAt = (at: number) => () => at;

const structure: PaperStructure = {
  title: "Trial paper",
  year: null,
  durationMinutes: 120,
  readingMinutes: 5,
  totalMarks: 0,
  sections: [{ id: "s1", title: "Section I", instructions: "", questions: [] }],
  confidence: "high",
  warnings: [],
};

beforeEach(async () => {
  await db.answers.clear();
  await db.examAttempts.clear();
  await db.meta.clear();
});

describe("exam store", () => {
  it("round-trips a paper structure and a draft", async () => {
    await savePaperStructure("paper-1", structure);
    expect(await loadPaperStructure("paper-1")).toEqual(structure);
    expect(await loadPaperStructure("missing")).toBeNull();

    const draft = { answers: { q1: { text: "Answer", seconds: 30 } }, savedAt: T0 };
    await saveExamDraft("attempt-1", draft);
    expect(await loadExamDraft("attempt-1")).toEqual(draft);
    await clearExamDraft("attempt-1");
    expect(await loadExamDraft("attempt-1")).toBeNull();
  });

  it("writes every answer of a paper in one call, with word counts", async () => {
    const rows = await createAttemptAnswers(
      [
        { questionId: "q1", courseId: "c1", text: "one two three", seconds: 12, markTotal: 5, attemptId: "a1" },
        { questionId: "q2", courseId: "c1", text: "", seconds: 0, markTotal: 3, attemptId: "a1" },
      ],
      clockAt(T0),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].wordCount).toBe(3);
    expect(rows[0].markedBy).toBe("none");
    expect(await db.answers.count()).toBe(2);
    expect(await createAttemptAnswers([], clockAt(T0))).toEqual([]);
  });

  it("writes a mark onto an existing answer and keeps the estimate flag", async () => {
    const [answer] = await createAttemptAnswers(
      [{ questionId: "q1", courseId: "c1", text: "answer", seconds: 10, markTotal: 5, attemptId: "a1" }],
      clockAt(T0),
    );
    await writeAnswerMarking(
      answer.id,
      {
        markAwarded: 3.5,
        criterionMarks: [{ criterionId: "cr1", awarded: 3.5 }],
        feedback: { summary: "Good", quoted: "answer", nextStep: "Add evidence" },
        errorKinds: ["no-evidence"],
        markedBy: "ai",
        isEstimate: true,
        rawResponseId: "raw-1",
      },
      clockAt(T0 + 1000),
    );
    const stored = await db.answers.get(answer.id);
    expect(stored?.markAwarded).toBe(3.5);
    expect(stored?.isEstimate).toBe(true);
    expect(stored?.errorKinds).toEqual(["no-evidence"]);
    expect(stored?.feedback?.nextStep).toBe("Add evidence");
    expect(stored?.updatedAt).toBe(T0 + 1000);
  });

  it("submits an attempt once and ignores a second submit", async () => {
    await db.examAttempts.add({
      id: "a1",
      paperId: "p1",
      courseId: "c1",
      startedAt: T0,
      durationMinutes: 90,
      submittedAt: null,
      markAwarded: null,
      markTotal: 40,
      markedBy: "none",
      createdAt: T0,
      updatedAt: T0,
    });

    expect(
      await finishAttemptOnce("a1", { markAwarded: 31, markedBy: "self" }, clockAt(T0 + 60_000)),
    ).toBe(true);
    const first = await db.examAttempts.get("a1");
    expect(first?.markAwarded).toBe(31);
    expect(first?.submittedAt).toBe(T0 + 60_000);

    expect(
      await finishAttemptOnce("a1", { markAwarded: 40, markedBy: "ai" }, clockAt(T0 + 120_000)),
    ).toBe(false);
    expect((await db.examAttempts.get("a1"))?.markTotal).toBe(40);
    expect((await db.examAttempts.get("a1"))?.markAwarded).toBe(31);
    expect(
      await finishAttemptOnce("missing", { markAwarded: 1, markedBy: "self" }, clockAt(T0)),
    ).toBe(false);
  });
});
