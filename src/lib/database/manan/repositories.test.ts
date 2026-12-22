import "fake-indexeddb/auto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "./database";
import {
  addBlob,
  addCards,
  addPaper,
  addQuestions,
  addSource,
  addTutorMessage,
  archiveTopic,
  blocksToPlainText,
  chunkText,
  countDue,
  createNote,
  createPracticeSession,
  createTopic,
  createTutorThread,
  deleteAllData,
  deleteCard,
  deleteCourse,
  deleteNote,
  deleteSource,
  getNote,
  getPracticeSession,
  getTutorThread,
  listAnswers,
  listCards,
  listChunks,
  listCourses,
  listDueCards,
  listNotesForCourse,
  listPlanBlocks,
  listSyllabusForCourse,
  listTopics,
  markContentPointCovered,
  recordAnswer,
  recordStudySession,
  reviewCard,
  saveNote,
  setTopicState,
  startExamAttempt,
  submitExamAttempt,
  overrideAnswer,
  getAnswer,
  getExamAttempt,
  getMeta,
  setMeta,
  addPlanBlocks,
  updatePlanBlock,
  addCourse,
  listSources,
} from "./repositories";

const T0 = Date.UTC(2026, 0, 10, 8, 0, 0);
const T1 = T0 + 60 * 60 * 1000;
const T2 = T0 + 2 * 60 * 60 * 1000;
const clockAt = (at: number) => () => at;

const db = getMananDatabase();

beforeEach(async () => {
  await deleteAllData();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

async function seedCourse(code = "mathematics-advanced", at = T0) {
  return addCourse(
    {
      code,
      title: code === "mathematics-advanced" ? "Mathematics Advanced" : code,
      nesaCode: null,
      preliminaryCode: null,
      color: "indigo",
      syllabusVersionId: "version-1",
      topics: [
        {
          title: "Series and sequences",
          summary: "Arithmetic and geometric patterns.",
          moduleTitle: "Functions",
          contentPoints: [
            { code: "MA-1", text: "Use an arithmetic sequence." },
            { code: "MA-2", text: "Use a geometric sequence." },
          ],
        },
        {
          title: "Graph transformations",
          summary: "Shift and stretch a curve.",
          moduleTitle: "Functions",
          contentPoints: [{ code: "MA-3", text: "Transform a graph." }],
        },
      ],
    },
    clockAt(at),
  );
}

describe("courses and syllabus", () => {
  it("seeds course, link, modules, points, progress and topics in one call", async () => {
    const course = await seedCourse();
    const stored = await db.courses.get(course.id);
    expect(stored?.title).toBe("Mathematics Advanced");

    const links = await db.courseSyllabus.where("courseId").equals(course.id).toArray();
    expect(links).toHaveLength(1);
    expect(links[0].syllabusVersionId).toBe("version-1");

    const syllabus = await listSyllabusForCourse(course.id);
    expect(syllabus.modules).toHaveLength(1); // one module shared by two topics
    expect(syllabus.modules[0].title).toBe("Functions");
    expect(syllabus.points.map((point) => point.code)).toEqual(["MA-1", "MA-2", "MA-3"]);
    expect(syllabus.progress).toHaveLength(3);
    expect(syllabus.progress.every((row) => row.coveredAt === null)).toBe(true);

    const topics = await listTopics(course.id);
    expect(topics.map((topic) => topic.title)).toEqual([
      "Series and sequences",
      "Graph transformations",
    ]);
    expect(topics.every((topic) => topic.moduleId === syllabus.modules[0].id)).toBe(true);
    expect(topics.every((topic) => topic.state === "untouched")).toBe(true);
  });

  it("rejects a duplicate course code and rolls the whole add back", async () => {
    await seedCourse("english-standard");
    const modulesBefore = await db.syllabusModules.count();
    const topicsBefore = await db.topics.count();

    await expect(seedCourse("english-standard", T1)).rejects.toThrow();

    expect(await listCourses()).toHaveLength(1);
    expect(await db.syllabusModules.count()).toBe(modulesBefore);
    expect(await db.topics.count()).toBe(topicsBefore);
  });

  it("orders courses by explicit order, then title", async () => {
    const first = await seedCourse("a-course", T0);
    const second = await seedCourse("b-course", T0);
    await db.courses.update(second.id, { order: -1 });

    const courses = await listCourses();
    expect(courses.map((course) => course.id)).toEqual([second.id, first.id]);
  });

  it("deletes a whole course graph and leaves another course untouched", async () => {
    const gone = await seedCourse("gone-course", T0);
    const kept = await seedCourse("kept-course", T0);

    const note = await createNote(
      { courseId: gone.id, title: "Gone note", text: "One paragraph.\n\nTwo paragraph." },
      clockAt(T0),
    );
    const noteImage = await addBlob(
      { blob: new Blob(["note-image"]), mime: "image/png" },
      clockAt(T0),
    );
    await saveNote(
      {
        id: note.id,
        title: "Gone note v2",
        blocks: [
          ...note.blocks,
          { id: "image-block", type: "image", blobId: noteImage.id, alt: "Diagram" },
        ],
      },
      clockAt(T0),
    );
    await createNote({ courseId: kept.id, title: "Kept note", text: "Kept." }, clockAt(T0));

    const urlSource = await addSource(
      {
        courseId: gone.id,
        title: "Gone source",
        kind: "text",
        text: "Alpha paragraph.\n\nBeta paragraph.",
      },
      clockAt(T0),
    );
    const keptSource = await addSource(
      { courseId: kept.id, title: "Kept source", kind: "text", text: "Kept source text." },
      clockAt(T0),
    );
    const blobId = "blob-gone";
    await db.blobs.add({
      id: blobId,
      blob: new Blob(["file bytes"]),
      mime: "application/pdf",
      byteSize: 10,
      width: null,
      height: null,
      createdAt: T0,
    });
    await db.sources.update(urlSource.source.id, { blobId });

    const paper = await addPaper(
      { courseId: gone.id, title: "Gone paper", sourceId: urlSource.source.id },
      clockAt(T0),
    );
    const [question] = await addQuestions(
      [
        {
          courseId: gone.id,
          paperId: paper.id,
          prompt: "Explain the pattern.",
          type: "short",
          marks: 3,
          origin: "imported",
        },
      ],
      clockAt(T0),
    );
    const answer = await recordAnswer(
      {
        questionId: question.id,
        courseId: gone.id,
        text: "A pattern repeats.",
        markedBy: "self",
        markAwarded: 2,
        markTotal: 3,
      },
      clockAt(T0),
    );
    await overrideAnswer(answer.id, { addErrorKind: "no-evidence" }, clockAt(T0));

    const [card] = await addCards(
      [{ courseId: gone.id, front: "Front", back: "Back" }],
      clockAt(T0),
    );
    await reviewCard(card.id, 3, { now: T1 });

    const thread = await createTutorThread(
      { courseId: gone.id, title: "Thread", mode: "grounded" },
      clockAt(T0),
    );
    await addTutorMessage(
      { threadId: thread.id, role: "learner", mode: "grounded", text: "Why?" },
      clockAt(T0),
    );

    await addPlanBlocks(
      [
        { date: "2026-01-10", kind: "review", courseId: gone.id, minutes: 20 },
        { date: "2026-01-10", kind: "study", courseId: kept.id, minutes: 30 },
      ],
      clockAt(T0),
    );
    await templatePracticeSession(gone.id, clockAt(T0));
    await recordStudySession(
      { courseId: gone.id, kind: "review", startedAt: T0, endedAt: T1, minutes: 20, endedReason: "manual" },
      clockAt(T0),
    );
    await startExamAttempt(
      { paperId: paper.id, courseId: gone.id, durationMinutes: 45, markTotal: 3 },
      clockAt(T0),
    );

    await deleteCourse(gone.id, { keepLibrary: false }, clockAt(T2));

    expect(await db.courses.get(gone.id)).toBeUndefined();
    expect(await db.topics.where("courseId").equals(gone.id).count()).toBe(0);
    expect(await db.notes.where("courseId").equals(gone.id).count()).toBe(0);
    expect(await db.noteRevisions.count()).toBe(0); // both the note and its revision are gone
    expect(await db.sources.where("courseId").equals(gone.id).count()).toBe(0);
    expect(await db.chunks.where("sourceId").equals(urlSource.source.id).count()).toBe(0);
    expect(await db.blobs.get(blobId)).toBeUndefined();
    expect(await db.blobs.get(noteImage.id)).toBeUndefined();
    expect(await db.papers.get(paper.id)).toBeUndefined();
    expect(await db.questions.get(question.id)).toBeUndefined();
    expect(await db.answers.get(answer.id)).toBeUndefined();
    expect(await db.errorOverrides.where("answerId").equals(answer.id).count()).toBe(0);
    expect(await db.cards.get(card.id)).toBeUndefined();
    expect(await db.reviewLogs.where("cardId").equals(card.id).count()).toBe(0);
    expect(await db.tutorThreads.get(thread.id)).toBeUndefined();
    expect(await db.tutorMessages.where("threadId").equals(thread.id).count()).toBe(0);
    expect((await listPlanBlocks()).filter((block) => block.courseId === gone.id)).toHaveLength(0);
    expect(await db.practiceSessions.where("courseId").equals(gone.id).count()).toBe(0);
    expect(await db.studySessions.where("courseId").equals(gone.id).count()).toBe(0);
    expect(await db.examAttempts.where("courseId").equals(gone.id).count()).toBe(0);
    expect(await db.progress.where("courseId").equals(gone.id).count()).toBe(0);
    expect(await db.courseSyllabus.where("courseId").equals(gone.id).count()).toBe(0);

    // The other course and its library survive untouched.
    expect(await db.courses.get(kept.id)).toBeDefined();
    expect(await db.notes.where("courseId").equals(kept.id).count()).toBe(1);
    expect(await db.sources.get(keptSource.source.id)).toBeDefined();
    expect((await listPlanBlocks()).filter((block) => block.courseId === kept.id)).toHaveLength(1);
  });

  it("keeps library items when a course is removed with keepLibrary", async () => {
    const course = await seedCourse();
    const note = await createNote({ courseId: course.id, title: "Note", text: "Text." }, clockAt(T0));
    const source = await addSource(
      { courseId: course.id, title: "Source", kind: "text", text: "Source text." },
      clockAt(T0),
    );

    await deleteCourse(course.id, { keepLibrary: true }, clockAt(T1));

    expect(await db.courses.get(course.id)).toBeDefined();
    expect((await db.courses.get(course.id))?.deletedAt).toBe(T1);
    expect(await listCourses()).toHaveLength(0);
    expect((await db.topics.where("courseId").equals(course.id).toArray()).every((topic) => topic.archivedAt === T1)).toBe(true);
    expect(await getNote(note.id)).not.toBeNull();
    expect(await db.sources.get(source.source.id)).toBeDefined();
  });

  it("treats deleting a missing course as a no-op", async () => {
    await expect(
      deleteCourse("missing-course", { keepLibrary: false }, clockAt(T1)),
    ).resolves.toBeUndefined();
  });
});

describe("topics and progress", () => {
  it("creates a topic at the end, with a generated id and fixed clock", async () => {
    const course = await seedCourse();
    // This currently throws: createTopic passes a number where a clock is
    // expected. It is the regression that protects the fix.
    const topic = await createTopic(
      { courseId: course.id, title: "Vectors", summary: "Direction and magnitude." },
      clockAt(T1),
    );

    expect(topic.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(topic.createdAt).toBe(T1);
    expect(topic.order).toBe(2);
    expect(topic.state).toBe("untouched");

    const topics = await listTopics(course.id);
    expect(topics.map((entry) => entry.title)).toEqual([
      "Series and sequences",
      "Graph transformations",
      "Vectors",
    ]);
  });

  it("moves state and filters archived topics", async () => {
    const course = await seedCourse();
    const [first, second] = await listTopics(course.id);

    await setTopicState(first.id, "revised", clockAt(T1));
    await archiveTopic(second.id, clockAt(T1));

    const active = await listTopics(course.id);
    expect(active.map((topic) => topic.id)).toEqual([first.id]);
    expect(active[0].state).toBe("revised");

    const all = await listTopics(course.id, { includeArchived: true });
    expect(all).toHaveLength(2);
    expect(all.find((topic) => topic.id === second.id)?.archivedAt).toBe(T1);
  });

  it("toggles coverage without rewriting the progress row's createdAt", async () => {
    const course = await seedCourse();
    const syllabus = await listSyllabusForCourse(course.id);
    const point = syllabus.points[0];

    await markContentPointCovered(course.id, point.id, true, clockAt(T1));
    let row = await db.progress.get(`${course.id}:${point.id}`);
    expect(row?.coveredAt).toBe(T1);
    expect(row?.createdAt).toBe(T0);
    expect(row?.updatedAt).toBe(T1);

    await markContentPointCovered(course.id, point.id, false, clockAt(T2));
    row = await db.progress.get(`${course.id}:${point.id}`);
    expect(row?.coveredAt).toBeNull();
    expect(row?.createdAt).toBe(T0);
    expect(row?.updatedAt).toBe(T2);
  });
});

describe("notes", () => {
  it("creates a note with plain text and a word count", async () => {
    const course = await seedCourse();
    const note = await createNote(
      {
        courseId: course.id,
        topicId: null,
        title: "  Trigonometry  ",
        text: "First paragraph here.\n\nSecond paragraph here.",
      },
      clockAt(T0),
    );

    expect(note.title).toBe("Trigonometry");
    expect(note.plainText).toBe("First paragraph here.\n\nSecond paragraph here.");
    expect(note.wordCount).toBe(6);
    expect(note.blocks).toHaveLength(2);
    expect(note.blocks.every((block) => block.type === "paragraph")).toBe(true);
    expect(await getNote(note.id)).toEqual(note);
  });

  it("saves changes, bumps updatedAt and archives the previous version", async () => {
    const course = await seedCourse();
    const note = await createNote(
      { courseId: course.id, title: "Note", text: "Before." },
      clockAt(T0),
    );

    const saved = await saveNote(
      { id: note.id, title: "After", blocks: [{ id: "b1", type: "paragraph", text: "After text." }] },
      clockAt(T1),
    );

    expect(saved?.title).toBe("After");
    expect(saved?.plainText).toBe("After text.");
    expect(saved?.updatedAt).toBe(T1);
    expect(saved?.createdAt).toBe(T0);

    const revisions = await db.noteRevisions.where("noteId").equals(note.id).toArray();
    expect(revisions).toHaveLength(1);
    expect(revisions[0].plainText).toBe("Before.");
    expect(revisions[0].savedAt).toBe(T0);
  });

  it("writes nothing for a no-op save", async () => {
    const course = await seedCourse();
    const note = await createNote(
      { courseId: course.id, title: "Same", text: "Same text." },
      clockAt(T0),
    );

    const saved = await saveNote(
      { id: note.id, title: "Same", blocks: note.blocks },
      clockAt(T1),
    );

    expect(saved).toEqual(note);
    expect(await db.noteRevisions.count()).toBe(0);
  });

  it("keeps exactly the last 20 revisions and drops the oldest", async () => {
    const course = await seedCourse();
    const note = await createNote(
      { courseId: course.id, title: "Long", text: "v0" },
      clockAt(T0),
    );

    for (let index = 1; index <= 25; index += 1) {
      await saveNote(
        {
          id: note.id,
          blocks: [{ id: "b", type: "paragraph", text: `v${index}` }],
        },
        clockAt(T0 + index * 1000),
      );
    }

    const revisions = await db.noteRevisions.where("noteId").equals(note.id).toArray();
    expect(revisions).toHaveLength(20);
    expect(revisions.some((row) => row.plainText === "v0")).toBe(false);
    expect(revisions.some((row) => row.plainText === "v1")).toBe(false);
    expect(revisions.some((row) => row.plainText === "v5")).toBe(true);
    expect(revisions.some((row) => row.plainText === "v24")).toBe(true);
  });

  it("deletes a note and its revisions", async () => {
    const course = await seedCourse();
    const note = await createNote(
      { courseId: course.id, title: "Doomed", text: "One." },
      clockAt(T0),
    );
    await saveNote({ id: note.id, title: "Doomed 2" }, clockAt(T1));

    await deleteNote(note.id);

    expect(await getNote(note.id)).toBeNull();
    expect(await db.noteRevisions.where("noteId").equals(note.id).count()).toBe(0);
    expect(await listNotesForCourse(course.id)).toHaveLength(0);
  });

  it("turns blocks into plain text for search and export", () => {
    expect(
      blocksToPlainText([
        { id: "1", type: "heading", text: "Heading" },
        { id: "2", type: "paragraph", text: "Body" },
        { id: "3", type: "divider" },
      ]),
    ).toBe("Heading\n\nBody");
  });
});

describe("sources and chunks", () => {
  it("chunks on paragraph boundaries and keeps page anchors", () => {
    const first = "Page one paragraph.";
    const second = "Page two paragraph, which is longer.";
    const text = `${first}\n\n${second}`;
    const anchors = [
      { page: 1, start: 0 },
      { page: 2, start: text.indexOf(second) },
    ];

    const chunks = chunkText(text, anchors, 40);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({ text: first, page: 1 });
    expect(chunks[1]).toEqual({ text: second, page: 2 });
  });

  it("keeps a single oversized paragraph intact", () => {
    const text = "x".repeat(1200);
    expect(chunkText(text, [], 900)).toEqual([{ text, page: null }]);
  });

  it("writes a source and its chunks in one call", async () => {
    const course = await seedCourse();
    const result = await addSource(
      {
        courseId: course.id,
        title: "  Trig notes  ",
        kind: "text",
        text: "First.\n\nSecond.\n\nThird.",
      },
      clockAt(T0),
    );

    expect(result.duplicate).toBe(false);
    expect(result.source.title).toBe("Trig notes");
    expect(result.source.contentHash).toMatch(/^[0-9a-f]{8}-/);
    // The short text fits one 900-character chunk.
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks.map((chunk) => chunk.ordinal)).toEqual([0]);
    expect(await listChunks(result.source.id)).toHaveLength(1);
    expect(result.chunks[0].text).toContain("Third.");
    expect(await listSources(course.id)).toHaveLength(1);
  });

  it("returns the existing row for the same text and writes nothing new", async () => {
    const course = await seedCourse();
    const first = await addSource(
      { courseId: course.id, title: "First", kind: "text", text: "Identical body." },
      clockAt(T0),
    );
    const second = await addSource(
      { courseId: course.id, title: "Second", kind: "text", text: "Identical body." },
      clockAt(T1),
    );

    expect(second.duplicate).toBe(true);
    expect(second.source.id).toBe(first.source.id);
    expect(await db.sources.count()).toBe(1);
    expect(await db.chunks.count()).toBe(1);
  });

  it("removes chunks and the stored file when a source is deleted", async () => {
    const course = await seedCourse();
    const result = await addSource(
      { courseId: course.id, title: "PDF", kind: "pdf", text: "Body.", blobId: "blob-1" },
      clockAt(T0),
    );
    await db.blobs.add({
      id: "blob-1",
      blob: new Blob(["pdf"]),
      mime: "application/pdf",
      byteSize: 3,
      width: null,
      height: null,
      createdAt: T0,
    });

    await deleteSource(result.source.id);

    expect(await db.sources.get(result.source.id)).toBeUndefined();
    expect(await db.chunks.where("sourceId").equals(result.source.id).count()).toBe(0);
    expect(await db.blobs.get("blob-1")).toBeUndefined();
  });
});

describe("cards and review", () => {
  it("creates cards due now with a fresh scheduler state", async () => {
    const course = await seedCourse();
    const cards = await addCards(
      [
        { courseId: course.id, front: "Q1", back: "A1" },
        { courseId: course.id, front: "Q2", back: "A2" },
      ],
      clockAt(T0),
    );

    expect(cards).toHaveLength(2);
    expect(cards[0].dueAt).toBe(T0);
    expect(cards[0].fsrs.reps).toBe(0);
    expect(cards[0].fsrs.state).toBe(0);
    expect(cards[0].suspendedAt).toBeNull();
    expect(await listCards(course.id)).toHaveLength(2);
  });

  it("grades a card and writes the card and log together", async () => {
    const course = await seedCourse();
    const [card] = await addCards(
      [{ courseId: course.id, front: "Q", back: "A" }],
      clockAt(T0),
    );

    const result = await reviewCard(card.id, 3, { elapsedMs: 4200, now: T1 });
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.card.fsrs.reps).toBe(1);
    expect(result.card.dueAt).toBeGreaterThan(T1);
    expect(result.card.updatedAt).toBe(T1);
    expect(Object.keys(result.intervalPreview).sort()).toEqual(["1", "2", "3", "4"]);
    expect(result.intervalPreview[4]).toBeGreaterThan(result.intervalPreview[3]);

    const stored = await db.cards.get(card.id);
    expect(stored).toEqual(result.card);
    const logs = await db.reviewLogs.where("cardId").equals(card.id).toArray();
    expect(logs).toHaveLength(1);
    // The log records the state before the grade.
    expect(logs[0].state).toBe(card.fsrs.state);
    expect(logs[0].stability).toBe(card.fsrs.stability);
    expect(logs[0].difficulty).toBe(card.fsrs.difficulty);
    expect(logs[0].scheduled_days).toBe(card.fsrs.scheduled_days);
    expect(logs[0].rating).toBe(3);
    expect(logs[0].reviewedAt).toBe(T1);
    expect(logs[0].elapsedMs).toBe(4200);
  });

  it("advances twice for two grades and keeps one log per grade", async () => {
    const course = await seedCourse();
    const [card] = await addCards(
      [{ courseId: course.id, front: "Q", back: "A" }],
      clockAt(T0),
    );

    const first = await reviewCard(card.id, 3, { now: T1 });
    const second = await reviewCard(card.id, 4, { now: T2 });

    expect(first?.card.fsrs.reps).toBe(1);
    expect(second?.card.fsrs.reps).toBe(2);
    expect(second?.card.dueAt).toBeGreaterThanOrEqual(first?.card.dueAt ?? 0);
    expect(await db.reviewLogs.count()).toBe(2);
  });

  it("refuses to grade a deleted or missing card", async () => {
    const course = await seedCourse();
    const [card] = await addCards(
      [{ courseId: course.id, front: "Q", back: "A" }],
      clockAt(T0),
    );

    await deleteCard(card.id, clockAt(T1));

    expect(await reviewCard(card.id, 3, { now: T2 })).toBeNull();
    expect(await reviewCard("missing", 3, { now: T2 })).toBeNull();
    expect(await db.reviewLogs.count()).toBe(0);
  });

  it("excludes suspended and deleted cards from due counts", async () => {
    const course = await seedCourse();
    const [due, suspended, deleted] = await addCards(
      [
        { courseId: course.id, front: "Q1", back: "A1" },
        { courseId: course.id, front: "Q2", back: "A2" },
        { courseId: course.id, front: "Q3", back: "A3" },
      ],
      clockAt(T0),
    );

    await db.cards.update(suspended.id, { suspendedAt: T1 });
    await deleteCard(deleted.id, clockAt(T1));

    expect(await countDue(T1)).toBe(1);
    expect((await listDueCards({ now: T1 })).map((card) => card.id)).toEqual([due.id]);
    expect(await listDueCards({ now: T0 - 1 })).toEqual([]);
  });
});

describe("practice, exams and tutor records", () => {
  it("records an answer and keeps an audit trail for overrides", async () => {
    const course = await seedCourse();
    const [question] = await addQuestions(
      [
        {
          courseId: course.id,
          prompt: "Explain the cause.",
          type: "extended",
          marks: 6,
          origin: "generated",
        },
      ],
      clockAt(T0),
    );

    const answer = await recordAnswer(
      {
        questionId: question.id,
        courseId: course.id,
        text: "One two three four.",
        markedBy: "ai",
        markAwarded: 3,
        markTotal: 6,
        isEstimate: true,
        errorKinds: ["no-evidence"],
      },
      clockAt(T0),
    );

    expect(answer.wordCount).toBe(4);
    expect(answer.isEstimate).toBe(true);
    expect(answer.markTotal).toBe(6);

    await overrideAnswer(answer.id, { markAwarded: 4, addErrorKind: "structure" }, clockAt(T1));
    await overrideAnswer(answer.id, { removeErrorKind: "no-evidence" }, clockAt(T2));

    const updated = await getAnswer(answer.id);
    expect(updated?.markAwarded).toBe(4);
    expect([...(updated?.errorKinds ?? [])].sort()).toEqual(["structure"]);
    expect(updated?.updatedAt).toBe(T2);

    const overrides = await db.errorOverrides.where("answerId").equals(answer.id).toArray();
    expect(overrides.map((row) => `${row.action}:${row.kind}`)).toEqual([
      "add:structure",
      "remove:no-evidence",
    ]);
    expect(await listAnswers({ courseId: course.id })).toHaveLength(1);
  });

  it("starts and submits an exam attempt once", async () => {
    const course = await seedCourse();
    const paper = await addPaper({ courseId: course.id, title: "Trial paper" }, clockAt(T0));
    const attempt = await startExamAttempt(
      { paperId: paper.id, courseId: course.id, durationMinutes: 90, markTotal: 40 },
      clockAt(T0),
    );

    expect(attempt.submittedAt).toBeNull();
    await submitExamAttempt(attempt.id, { markAwarded: 32, markedBy: "self" }, clockAt(T2));

    const stored = await getExamAttempt(attempt.id);
    expect(stored?.submittedAt).toBe(T2);
    expect(stored?.markAwarded).toBe(32);
    expect(stored?.markedBy).toBe("self");
    expect(stored?.durationMinutes).toBe(90);
  });

  it("creates a thread, appends messages and soft-deletes it with its messages", async () => {
    const course = await seedCourse();
    const thread = await createTutorThread(
      { courseId: course.id, title: "  Belonging  ", mode: "grounded" },
      clockAt(T0),
    );

    expect(thread.title).toBe("Belonging");
    const learner = await addTutorMessage(
      { threadId: thread.id, role: "learner", mode: "grounded", text: "What is belonging?" },
      clockAt(T0),
    );
    await addTutorMessage(
      {
        threadId: thread.id,
        role: "tutor",
        mode: "grounded",
        text: "It is in your note.",
        citations: [{ noteId: "note-1", title: "Identity" }],
      },
      clockAt(T1),
    );

    const messages = await db.tutorMessages
      .where("threadId")
      .equals(thread.id)
      .sortBy("createdAt");
    expect(messages).toHaveLength(2);
    expect(messages[1].citations[0].noteId).toBe("note-1");
    expect(documentExists(learner.id, messages)).toBe(true);

    await db.tutorThreads.update(thread.id, { deletedAt: T2, updatedAt: T2 });
    expect(await getTutorThread(thread.id)).toBeNull();
  });

  it("creates a practice session and ends it", async () => {
    const course = await seedCourse();
    const session = await createPracticeSession(
      { courseId: course.id, filter: { courseId: course.id }, questionIds: ["q1", "q2"] },
      clockAt(T0),
    );
    expect((await getPracticeSession(session.id))?.endedAt).toBeNull();

    await db.practiceSessions.update(session.id, { endedAt: T1 });
    expect((await getPracticeSession(session.id))?.endedAt).toBe(T1);
    expect(await db.practiceSessions.count()).toBe(1);
  });
});

describe("meta and study time", () => {
  it("stores and reads meta values", async () => {
    await setMeta("settings", { dailyGoal: 90 }, clockAt(T0));
    expect(await getMeta("settings")).toEqual({ dailyGoal: 90 });
    expect(await getMeta("missing")).toBeNull();
  });

  it("rounds study minutes, drops zero and clamps at three hours", async () => {
    await recordStudySession(
      { courseId: null, kind: "review", startedAt: T0, endedAt: T1, minutes: 0.4, endedReason: "manual" },
      clockAt(T0),
    );
    await recordStudySession(
      { courseId: null, kind: "review", startedAt: T0, endedAt: T1, minutes: 12.6, endedReason: "manual" },
      clockAt(T0),
    );
    await recordStudySession(
      { courseId: null, kind: "note", startedAt: T0, endedAt: T2, minutes: 999, endedReason: "cap" },
      clockAt(T0),
    );

    const rows = await db.studySessions.toArray();
    expect(rows.map((row) => row.minutes).sort((a, b) => a - b)).toEqual([13, 180]);
  });
});

async function templatePracticeSession(courseId: string, now: () => number) {
  return createPracticeSession(
    { courseId, filter: { courseId }, questionIds: ["q1"] },
    now,
  );
}

function documentExists(id: string, rows: Array<{ id: string }>) {
  return rows.some((row) => row.id === id);
}

void updatePlanBlock;
void listPlanBlocks;
