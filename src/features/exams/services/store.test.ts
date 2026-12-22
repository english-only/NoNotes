import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  __resetActiveBackendForTests,
  setActiveBackendForTests,
  setHostedRepositoryForTests,
} from "@/lib/database/active-backend";
import { HostedAuthRequiredError } from "@/lib/database/errors";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import { getMananDatabase } from "@/lib/database/manan/database";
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
  __resetActiveBackendForTests();
  await db.answers.clear();
  await db.examAttempts.clear();
  await db.meta.clear();
});

afterEach(() => {
  __resetActiveBackendForTests();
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

describe("exam store — hosted dispatch", () => {
  const hostedClock = clockAt(T0);

  it("batch-writes attempt answers through the hosted repository, not Dexie", async () => {
    const createBatch = vi.fn(async () => [
      { id: "hosted-a1" },
    ] as unknown as Awaited<ReturnType<typeof createAttemptAnswers>>);
    setHostedRepositoryForTests({
      createAttemptAnswers: createBatch,
    } as unknown as HostedRepositories);
    const rows = [
      {
        questionId: "q1",
        courseId: "c1",
        text: "hosted answer",
        seconds: 12,
        markTotal: 5,
        attemptId: "a1",
      },
    ];
    const result = await createAttemptAnswers(rows, hostedClock);
    expect(result).toEqual([{ id: "hosted-a1" }]);
    expect(createBatch).toHaveBeenCalledWith(rows, hostedClock);
    expect(await db.answers.count()).toBe(0);
  });

  it("falls back to hosted recordAnswer when a repository lacks the batch method", async () => {
    const record = vi.fn(async () => ({ id: "recorded-a1" }) as never);
    setHostedRepositoryForTests({
      recordAnswer: record,
    } as unknown as HostedRepositories);
    const result = await createAttemptAnswers(
      [
        {
          questionId: "q1",
          courseId: "c1",
          text: "one",
          seconds: 5,
          markTotal: 3,
          attemptId: "a1",
        },
      ],
      hostedClock,
    );
    expect(result).toEqual([{ id: "recorded-a1" }]);
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        questionId: "q1",
        courseId: "c1",
        markedBy: "none",
        markAwarded: null,
        attemptId: "a1",
      }),
      hostedClock,
    );
    expect(await db.answers.count()).toBe(0);
  });

  it("writes answer marking through the hosted repository", async () => {
    const writeMarking = vi.fn(async () => {});
    setHostedRepositoryForTests({
      writeAnswerMarking: writeMarking,
    } as unknown as HostedRepositories);
    const patch = {
      markAwarded: 3,
      criterionMarks: [{ criterionId: "c1", awarded: 3 }],
      feedback: { summary: "Good", quoted: "one", nextStep: "More" },
      errorKinds: ["no-evidence" as const],
      markedBy: "ai" as const,
      isEstimate: true,
      rawResponseId: "raw-1",
    };
    await writeAnswerMarking("answer-1", patch, hostedClock);
    expect(writeMarking).toHaveBeenCalledWith("answer-1", patch, hostedClock);
    expect(await db.answers.count()).toBe(0);
  });

  it("finishes an attempt once through hosted finishAttemptOnce or submitExamAttempt", async () => {
    const finish = vi.fn(async () => true);
    setHostedRepositoryForTests({
      finishAttemptOnce: finish,
    } as unknown as HostedRepositories);
    expect(
      await finishAttemptOnce(
        "a1",
        { markAwarded: 31, markedBy: "self" },
        hostedClock,
      ),
    ).toBe(true);
    expect(finish).toHaveBeenCalledWith(
      "a1",
      { markAwarded: 31, markedBy: "self" },
      hostedClock,
    );
    expect(await db.examAttempts.count()).toBe(0);

    const submit = vi.fn(async () => ({ submitted: true, attempt: null }));
    setHostedRepositoryForTests({
      submitExamAttempt: submit,
    } as unknown as HostedRepositories);
    expect(
      await finishAttemptOnce(
        "a2",
        { markAwarded: 40, markedBy: "ai" },
        hostedClock,
      ),
    ).toBe(true);
    expect(submit).toHaveBeenCalledWith(
      "a2",
      { markAwarded: 40, markedBy: "ai" },
      hostedClock,
    );
  });

  it("throws HostedAuthRequiredError when hosted is signed out instead of touching Dexie", async () => {
    setActiveBackendForTests({ kind: "unauthenticated" });
    await expect(
      createAttemptAnswers(
        [
          {
            questionId: "q1",
            courseId: "c1",
            text: "no",
            seconds: 1,
            markTotal: 1,
            attemptId: "a1",
          },
        ],
        hostedClock,
      ),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
    await expect(
      writeAnswerMarking(
        "answer-1",
        {
          markAwarded: 1,
          criterionMarks: [],
          feedback: null,
          errorKinds: [],
          markedBy: "self",
          isEstimate: false,
          rawResponseId: null,
        },
        hostedClock,
      ),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
    await expect(
      finishAttemptOnce("a1", { markAwarded: 1, markedBy: "self" }, hostedClock),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
    expect(await db.answers.count()).toBe(0);
    expect(await db.examAttempts.count()).toBe(0);
  });
});
