import "fake-indexeddb/auto";

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getMananDatabase } from "./database";
import {
  addBlob,
  addCards,
  addCourse,
  addPaper,
  addQuestions,
  addSource,
  addTutorMessage,
  archiveTopic,
  blobFromRow,
  countCards,
  countDue,
  countRows,
  createPracticeSession,
  createTopic,
  createTutorThread,
  deleteAllData,
  deleteCourse,
  deleteQuestion,
  deleteTutorThread,
  endPracticeSession,
  findCourseByCode,
  getBlob,
  getCourse,
  getMeta,
  getMetaRows,
  getPaper,
  getPracticeSession,
  getQuestion,
  getSource,
  getStorageEstimate,
  getTopic,
  getTutorThread,
  listCards,
  listDueCards,
  listPapers,
  listPracticeSessions,
  listQuestions,
  listSources,
  listTutorMessages,
  listTutorThreads,
  listTopics,
  requestPersistentStorage,
  restoreTopic,
  saveAiRawResponse,
  setMeta,
  suspendCard,
  updateCourse,
  updateQuestion,
  updateTutorThread,
} from "./repositories";

const T0 = Date.UTC(2026, 0, 10, 8, 0, 0);
const T1 = T0 + 3_600_000;
const clockAt = (at: number) => () => at;

const db = getMananDatabase();

beforeEach(async () => {
  await deleteAllData();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

async function seedCourse(code = "coverage-course") {
  return addCourse(
    {
      code,
      title: "Coverage Course",
      nesaCode: null,
      preliminaryCode: null,
      color: "indigo",
      syllabusVersionId: null,
      topics: [
        {
          title: "First topic",
          summary: "Summary",
          contentPoints: [{ code: "C1", text: "Point one" }],
        },
      ],
    },
    clockAt(T0),
  );
}

describe("repository lookups and updates", () => {
  it("reads, updates and hides a deleted course", async () => {
    const course = await seedCourse();
    expect((await getCourse(course.id))?.title).toBe("Coverage Course");
    expect((await getCourse("missing"))).toBeNull();
    expect((await findCourseByCode(course.code))?.id).toBe(course.id);
    expect(await findCourseByCode("missing")).toBeNull();

    await updateCourse(course.id, { title: "Renamed", color: "rose" }, clockAt(T1));
    expect((await getCourse(course.id))?.title).toBe("Renamed");
    expect((await getCourse(course.id))?.updatedAt).toBe(T1);

    await deleteCourse(course.id, { keepLibrary: true }, clockAt(T1));
    expect(await getCourse(course.id)).toBeNull();
    expect(await findCourseByCode(course.code)).toBeNull();
  });

  it("archives and restores a topic, and hides a deleted one", async () => {
    const course = await seedCourse();
    const topic = await createTopic(
      { courseId: course.id, title: "Added topic" },
      clockAt(T0),
    );
    expect((await getTopic(topic.id))?.summary).toBe("");
    expect(await getTopic("missing")).toBeNull();

    await archiveTopic(topic.id, clockAt(T1));
    expect((await listTopics(course.id)).some((row) => row.id === topic.id)).toBe(false);
    expect(
      (await listTopics(course.id, { includeArchived: true })).some((row) => row.id === topic.id),
    ).toBe(true);

    await restoreTopic(topic.id, clockAt(T1));
    expect((await listTopics(course.id)).some((row) => row.id === topic.id)).toBe(true);

    await db.topics.update(topic.id, { deletedAt: T1 });
    expect(await getTopic(topic.id)).toBeNull();
  });

  it("looks up sources, papers and questions, including missing rows", async () => {
    const course = await seedCourse();
    expect(await getSource("missing")).toBeNull();

    const source = await addSource(
      {
        courseId: course.id,
        title: "   ",
        kind: "text",
        text: "A source with a blank title.",
      },
      clockAt(T0),
    );
    expect(source.source.title).toBe("Untitled source");
    expect((await getSource(source.source.id))?.id).toBe(source.source.id);
    expect(await listSources(course.id)).toHaveLength(1);

    const paper = await addPaper({ courseId: course.id, title: "  " }, clockAt(T0));
    expect(paper.title).toBe("Untitled paper");
    expect((await getPaper(paper.id))?.id).toBe(paper.id);
    expect(await getPaper("missing")).toBeNull();
    expect(await listPapers(course.id)).toHaveLength(1);
    expect(await listPapers("other")).toHaveLength(0);

    const [question] = await addQuestions(
      [
        {
          courseId: course.id,
          paperId: paper.id,
          prompt: "Explain it.",
          type: "short",
          marks: 4,
          origin: "imported",
        },
      ],
      clockAt(T0),
    );
    expect((await getQuestion(question.id))?.criteria).toHaveLength(1);
    expect(await getQuestion("missing")).toBeNull();
    expect(await listQuestions({ courseId: course.id })).toHaveLength(1);
    expect(await listQuestions({ courseId: null })).toHaveLength(1);

    await updateQuestion(question.id, { prompt: "Updated prompt", marks: 6 }, clockAt(T1));
    expect((await getQuestion(question.id))?.prompt).toBe("Updated prompt");
    await deleteQuestion(question.id, clockAt(T1));
    expect(await getQuestion(question.id)).toBeNull();
    expect(await listQuestions({ courseId: course.id })).toHaveLength(0);

    await db.papers.update(paper.id, { deletedAt: T1 });
    expect(await getPaper(paper.id)).toBeNull();
  });

  it("stores image bytes with optional dimensions", async () => {
    expect(await getBlob("missing")).toBeNull();
    const blob = new Blob(["image-bytes"], { type: "image/png" });
    const row = await addBlob({ blob, mime: "image/png" }, clockAt(T0));
    expect(row.byteSize).toBe(blob.size);
    expect(row.width).toBeNull();
    expect(row.height).toBeNull();
    // Bytes, not a Blob: WebKit's IndexedDB cannot store Blob values in an
    // ephemeral context (Playwright WebKit, Safari private browsing).
    expect(row.data).toBeInstanceOf(ArrayBuffer);
    const stored = await getBlob(row.id);
    expect(stored?.mime).toBe("image/png");
    expect(stored?.data).toBeInstanceOf(ArrayBuffer);
    expect(blobFromRow(stored!).size).toBe(blob.size);

    const sized = await addBlob({ blob, mime: "image/webp", width: 640, height: 480 }, clockAt(T0));
    expect(sized.width).toBe(640);
    expect(sized.height).toBe(480);
  });
});

describe("practice, cards and tutor lifecycle", () => {
  it("creates, reads and ends a practice session", async () => {
    const course = await seedCourse();
    expect(await getPracticeSession("missing")).toBeNull();

    const session = await createPracticeSession(
      { courseId: null, filter: { courseId: course.id }, questionIds: [] },
      clockAt(T0),
    );
    expect(session.endedAt).toBeNull();
    expect((await getPracticeSession(session.id))?.courseId).toBeNull();

    await endPracticeSession(session.id, clockAt(T1));
    expect((await getPracticeSession(session.id))?.endedAt).toBe(T1);
    expect(await listPracticeSessions()).toHaveLength(1);
  });

  it("keeps a raw AI response for audit", async () => {
    const id = await saveAiRawResponse(
      { kind: "marking", model: "gemini", text: "raw provider text" },
      clockAt(T0),
    );
    expect((await db.aiRawResponses.get(id))?.text).toBe("raw provider text");
  });

  it("suspends, resumes and counts only live cards", async () => {
    const course = await seedCourse();
    const [card] = await addCards(
      [{ courseId: course.id, front: "Q", back: "A" }],
      clockAt(T0),
    );
    expect(await countDue(T0)).toBe(1);
    expect(await countCards()).toBe(1);
    expect(await countCards(course.id)).toBe(1);
    expect(await countCards("other")).toBe(0);

    await suspendCard(card.id, true, clockAt(T1));
    expect(await countDue(T1)).toBe(0);
    expect(await listDueCards({ now: T1 })).toHaveLength(0);
    expect(await listDueCards({ now: T1, courseId: "other" })).toHaveLength(0);

    await suspendCard(card.id, false, clockAt(T1));
    expect(await countDue(T1)).toBe(1);
    expect(await listDueCards({ now: T1, limit: 1 })).toHaveLength(1);
    expect(await listDueCards({ now: T1, courseId: course.id })).toHaveLength(1);

    await db.cards.update(card.id, { deletedAt: T1 });
    expect(await listCards(course.id)).toHaveLength(0);
    expect(await countDue(T1)).toBe(0);
  });

  it("updates and deletes a tutor thread with its messages", async () => {
    const course = await seedCourse();
    const thread = await createTutorThread(
      { courseId: course.id, title: "  ", mode: "grounded" },
      clockAt(T0),
    );
    expect(thread.title).toBe("New thread");
    expect((await getTutorThread(thread.id))?.mode).toBe("grounded");

    await updateTutorThread(thread.id, { title: "Renamed", mode: "socratic" }, clockAt(T1));
    expect((await getTutorThread(thread.id))?.title).toBe("Renamed");
    expect(await listTutorThreads()).toHaveLength(1);

    await addTutorMessage(
      { threadId: thread.id, role: "learner", mode: "socratic", text: "Why?" },
      clockAt(T1),
    );
    await addTutorMessage(
      { threadId: thread.id, role: "tutor", mode: "socratic", text: "Because." },
      clockAt(T1),
    );
    expect(await listTutorMessages(thread.id)).toHaveLength(2);

    await deleteTutorThread(thread.id, clockAt(T1));
    expect(await getTutorThread(thread.id)).toBeNull();
    expect(await listTutorThreads()).toHaveLength(0);
    expect(await listTutorMessages(thread.id)).toHaveLength(0);
    expect(await getTutorThread("missing")).toBeNull();
  });

  it("reports meta rows and table counts", async () => {
    await setMeta("coverage-key", { value: 1 }, clockAt(T0));
    expect(await getMeta("coverage-key")).toEqual({ value: 1 });
    const rows = await getMetaRows();
    expect(rows.some((row) => row.key === "coverage-key")).toBe(true);
    const counts = await countRows();
    expect(counts.meta).toBeGreaterThanOrEqual(1);
    expect(counts.courses).toBe(0);
  });
});

describe("storage helpers without a full browser", () => {
  it("reports no storage when the API is absent", async () => {
    vi.stubGlobal("navigator", undefined);
    expect(await requestPersistentStorage()).toBe(false);
    expect(await getStorageEstimate()).toBeNull();
  });

  it("uses persisted and estimate when the browser exposes them", async () => {
    const persisted = vi.fn().mockResolvedValue(false);
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("navigator", { storage: { persisted, persist } });
    expect(await requestPersistentStorage()).toBe(true);

    const estimate = vi.fn().mockResolvedValue({ usage: 1024, quota: 4096 });
    vi.stubGlobal("navigator", { storage: { persisted: vi.fn().mockResolvedValue(true), estimate } });
    expect(await getStorageEstimate()).toEqual({
      usage: 1024,
      quota: 4096,
      persisted: true,
    });
  });

  it("treats absent and declining storage as best effort", async () => {
    vi.stubGlobal("navigator", { storage: {} });
    expect(await requestPersistentStorage()).toBe(false);
    expect(await getStorageEstimate()).toBeNull();

    const persist = vi.fn().mockResolvedValue(false);
    vi.stubGlobal("navigator", {
      storage: { persist, persisted: vi.fn().mockResolvedValue(false) },
    });
    expect(await requestPersistentStorage()).toBe(false);

    vi.stubGlobal("navigator", {
      storage: { estimate: vi.fn().mockResolvedValue({}) },
    });
    expect(await getStorageEstimate()).toEqual({ usage: 0, quota: 0, persisted: false });

    vi.stubGlobal("navigator", {
      storage: {
        persisted: vi.fn().mockResolvedValue(true),
        persist: vi.fn().mockResolvedValue(false),
      },
    });
    expect(await requestPersistentStorage()).toBe(true);

    vi.stubGlobal("navigator", {
      storage: { estimate: vi.fn().mockResolvedValue({ usage: 512 }) },
    });
    expect(await getStorageEstimate()).toEqual({ usage: 512, quota: 0, persisted: false });
  });

  it("treats storage failures as best effort", async () => {
    vi.stubGlobal("navigator", {
      storage: {
        persisted: vi.fn().mockRejectedValue(new Error("denied")),
        persist: vi.fn().mockRejectedValue(new Error("denied")),
        estimate: vi.fn().mockRejectedValue(new Error("denied")),
      },
    });
    expect(await requestPersistentStorage()).toBe(false);
    expect(await getStorageEstimate()).toBeNull();
  });
});
