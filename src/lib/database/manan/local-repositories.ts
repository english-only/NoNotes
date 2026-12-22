/**
 * The only write path into the `manan` database.
 *
 * Rules (DATA_MODEL.md §1, AGENTS.md invariants 1, 2, 8):
 * - Multi-row writes share one transaction.
 * - `bulkAdd` / `bulkPut` replace per-row loops.
 * - Deleting a parent cascades to its children inside one transaction.
 * - Time is injected; no repository reads the wall clock directly.
 * - A read that a UI can live-query is a plain function returning a promise.
 */

import { MINUTES_PER_SESSION_CAP } from "@/features/study/services/time-rules";

import { getMananDatabase, type MananDatabase } from "./database";
import { systemClock, type Clock } from "@/utils/clock";
import { compositeId, newId } from "@/utils/ids";
import type {
  Answer,
  AnswerFeedback,
  Card,
  Chunk,
  ContentPoint,
  Course,
  CourseSyllabus,
  CriterionMark,
  ErrorKind,
  ExamAttempt,
  MarkedBy,
  Note,
  NoteBlock,
  NoteRevision,
  PageAnchor,
  Paper,
  PlanBlock,
  PlanBlockKind,
  PracticeFilter,
  PracticeSession,
  Progress,
  Question,
  QuestionOrigin,
  QuestionType,
  ReviewLog,
  ReviewRating,
  Source,
  SourceKind,
  BlobRow,
  StudySession,
  StudySessionEndReason,
  StudySessionKind,
  SyllabusModule,
  SyllabusVersion,
  Topic,
  TopicState,
  TutorCitation,
  TutorMessage,
  TutorMode,
  TutorThread,
  MetaRow,
} from "./schema";
import { MANAN_TABLE_NAMES, type MananTableName } from "./schema";

function db(): MananDatabase {
  return getMananDatabase();
}

// ── Meta ─────────────────────────────────────────────────────────────────

export async function getMeta<T = unknown>(key: string): Promise<T | null> {
  const row = await db().meta.get(key);
  return row ? (row.value as T) : null;
}

export async function setMeta(
  key: string,
  value: unknown,
  now: Clock = systemClock,
): Promise<void> {
  await db().meta.put({ key, value, updatedAt: now() });
}

export async function deleteMeta(key: string): Promise<void> {
  await db().meta.delete(key);
}

// ── Courses, syllabus and topics ─────────────────────────────────────────

export type AddCourseInput = {
  code: string;
  title: string;
  nesaCode: string | null;
  preliminaryCode: string | null;
  color: string;
  syllabusVersionId: string | null;
  topics: Array<{
    title: string;
    summary: string;
    moduleTitle?: string | null;
    contentPoints?: Array<{ code: string; text: string }>;
  }>;
};

export async function listCourses(): Promise<Course[]> {
  const rows = await db()
    .courses.filter((course) => course.deletedAt === null)
    .toArray();
  return rows.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export async function getCourse(courseId: string): Promise<Course | null> {
  const course = await db().courses.get(courseId);
  return course && course.deletedAt === null ? course : null;
}

export async function findCourseByCode(code: string): Promise<Course | null> {
  const row = await db().courses.where("code").equals(code).first();
  return row && row.deletedAt === null ? row : null;
}

/**
 * Seeds a chosen catalogue course. Course, syllabus link, modules, content
 * points, progress rows and topics land in one transaction, so a half-added
 * course cannot exist.
 */
export async function addCourse(
  input: AddCourseInput,
  now: Clock = systemClock,
): Promise<Course> {
  const database = db();
  const at = now();
  const courseId = newId(now);

  const course: Course = {
    id: courseId,
    title: input.title,
    code: input.code,
    nesaCode: input.nesaCode,
    preliminaryCode: input.preliminaryCode,
    color: input.color,
    order: (await listCourses()).length,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };

  const modules: SyllabusModule[] = [];
  const points: ContentPoint[] = [];
  const progress: Progress[] = [];
  const topics: Topic[] = [];

  input.topics.forEach((topic, index) => {
    let moduleId: string | null = null;
    if (topic.moduleTitle) {
      const existing = modules.find((entry) => entry.title === topic.moduleTitle);
      if (existing) {
        moduleId = existing.id;
      } else {
        const moduleRow: SyllabusModule = {
          id: newId(now),
          syllabusVersionId: input.syllabusVersionId ?? courseId,
          title: topic.moduleTitle,
          order: modules.length,
          createdAt: at,
          updatedAt: at,
        };
        modules.push(moduleRow);
        moduleId = moduleRow.id;
      }
    }

    for (const point of topic.contentPoints ?? []) {
      const contentPoint: ContentPoint = {
        id: newId(now),
        moduleId: moduleId ?? courseId,
        code: point.code,
        text: point.text,
        order: points.length,
        createdAt: at,
        updatedAt: at,
      };
      points.push(contentPoint);
      progress.push({
        id: compositeId(courseId, contentPoint.id),
        courseId,
        contentPointId: contentPoint.id,
        coveredAt: null,
        createdAt: at,
        updatedAt: at,
      });
    }

    topics.push({
      id: newId(now),
      courseId,
      moduleId,
      title: topic.title,
      summary: topic.summary,
      order: index,
      state: "untouched",
      archivedAt: null,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    });
  });

  await database.transaction(
    "rw",
    [
      database.courses,
      database.syllabusModules,
      database.contentPoints,
      database.progress,
      database.topics,
      database.courseSyllabus,
    ],
    async () => {
      await database.courses.add(course);
      if (input.syllabusVersionId) {
        const link: CourseSyllabus = {
          id: compositeId(courseId, input.syllabusVersionId),
          courseId,
          syllabusVersionId: input.syllabusVersionId,
          createdAt: at,
          updatedAt: at,
        };
        await database.courseSyllabus.add(link);
      }
      if (modules.length) await database.syllabusModules.bulkAdd(modules);
      if (points.length) await database.contentPoints.bulkAdd(points);
      if (progress.length) await database.progress.bulkAdd(progress);
      if (topics.length) await database.topics.bulkAdd(topics);
    },
  );

  return course;
}

export async function updateCourse(
  courseId: string,
  patch: Partial<Pick<Course, "title" | "color" | "order">>,
  now: Clock = systemClock,
): Promise<void> {
  await db().courses.update(courseId, { ...patch, updatedAt: now() });
}

/**
 * Removes a course and everything that depends on it, in one transaction.
 * Library items can be kept instead (unfiled), per SPEC [9.4].
 */
export async function deleteCourse(
  courseId: string,
  options: { keepLibrary: boolean },
  now: Clock = systemClock,
): Promise<void> {
  const database = db();
  const at = now();
  await database.transaction(
    "rw",
    [
      database.blobs,
      database.courses,
      database.topics,
      database.notes,
      database.noteRevisions,
      database.sources,
      database.chunks,
      database.papers,
      database.questions,
      database.answers,
      database.cards,
      database.reviewLogs,
      database.planBlocks,
      database.tutorThreads,
      database.tutorMessages,
      database.progress,
      database.courseSyllabus,
      database.syllabusModules,
      database.contentPoints,
      database.studySessions,
      database.examAttempts,
      database.practiceSessions,
      database.errorOverrides,
      database.aiRawResponses,
    ],
    async () => {
      if (options.keepLibrary) {
        await database.courses.update(courseId, { deletedAt: at, updatedAt: at });
        await database.topics
          .where("courseId")
          .equals(courseId)
          .modify({ deletedAt: at, archivedAt: at, updatedAt: at });
        return;
      }

      const cardIds = (
        await database.cards.where("courseId").equals(courseId).toArray()
      ).map((card) => card.id);
      const noteRows = await database.notes
        .where("courseId")
        .equals(courseId)
        .toArray();
      const noteIds = noteRows.map((note) => note.id);
      const sourceRows = await database.sources
        .where("courseId")
        .equals(courseId)
        .toArray();
      const sourceIds = sourceRows.map((source) => source.id);
      // A note image is a blob too; collect it before the note rows go, or the
      // bytes are orphaned in IndexedDB forever.
      const blobIds = Array.from(
        new Set([
          ...sourceRows
            .map((source) => source.blobId)
            .filter((blobId): blobId is string => typeof blobId === "string"),
          ...noteRows.flatMap((note) =>
            note.blocks
              .map((block) => block.blobId)
              .filter((blobId): blobId is string => typeof blobId === "string"),
          ),
        ]),
      );
      const paperIds = (
        await database.papers.where("courseId").equals(courseId).toArray()
      ).map((paper) => paper.id);
      const questionIds = (
        await database.questions.where("courseId").equals(courseId).toArray()
      ).map((question) => question.id);
      const threadIds = (
        await database.tutorThreads.where("courseId").equals(courseId).toArray()
      ).map((thread) => thread.id);

      const chunks = sourceIds.length
        ? await database.chunks.where("sourceId").anyOf(sourceIds).toArray()
        : [];
      const answers = questionIds.length
        ? await database.answers.where("questionId").anyOf(questionIds).toArray()
        : [];
      const answerIds = answers.map((answer) => answer.id);

      await Promise.all([
        cardIds.length ? database.cards.bulkDelete(cardIds) : null,
        cardIds.length
          ? database.reviewLogs.where("cardId").anyOf(cardIds).delete()
          : null,
        noteIds.length ? database.notes.bulkDelete(noteIds) : null,
        noteIds.length
          ? database.noteRevisions.where("noteId").anyOf(noteIds).delete()
          : null,
        sourceIds.length ? database.sources.bulkDelete(sourceIds) : null,
        chunks.length ? database.chunks.bulkDelete(chunks.map((chunk) => chunk.id)) : null,
        blobIds.length ? database.blobs.bulkDelete(blobIds) : null,
        paperIds.length ? database.papers.bulkDelete(paperIds) : null,
        questionIds.length ? database.questions.bulkDelete(questionIds) : null,
        answerIds.length ? database.answers.bulkDelete(answerIds) : null,
        answerIds.length
          ? database.errorOverrides.where("answerId").anyOf(answerIds).delete()
          : null,
        threadIds.length ? database.tutorThreads.bulkDelete(threadIds) : null,
        threadIds.length
          ? database.tutorMessages.where("threadId").anyOf(threadIds).delete()
          : null,
        database.planBlocks
          .filter((block) => block.courseId === courseId)
          .delete(),
        database.practiceSessions.where("courseId").equals(courseId).delete(),
        database.courses.delete(courseId),
        database.topics.where("courseId").equals(courseId).delete(),
        database.progress.where("courseId").equals(courseId).delete(),
        database.courseSyllabus.where("courseId").equals(courseId).delete(),
        database.studySessions.where("courseId").equals(courseId).delete(),
        database.examAttempts.where("courseId").equals(courseId).delete(),
      ]);
    },
  );
}

export async function listSyllabusVersions(): Promise<SyllabusVersion[]> {
  return db().syllabusVersions.orderBy("year").toArray();
}

export async function listTopics(
  courseId: string,
  options: { includeArchived?: boolean } = {},
): Promise<Topic[]> {
  const rows = await db().topics.where("courseId").equals(courseId).toArray();
  return rows
    .filter(
      (topic) =>
        topic.deletedAt === null &&
        (options.includeArchived || topic.archivedAt === null),
    )
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export async function getTopic(topicId: string): Promise<Topic | null> {
  const topic = await db().topics.get(topicId);
  return topic && topic.deletedAt === null ? topic : null;
}

export async function createTopic(
  input: { courseId: string; title: string; summary?: string; moduleId?: string | null },
  now: Clock = systemClock,
): Promise<Topic> {
  const at = now();
  const siblings = await listTopics(input.courseId, { includeArchived: true });
  const topic: Topic = {
    id: newId(now),
    courseId: input.courseId,
    moduleId: input.moduleId ?? null,
    title: input.title,
    summary: input.summary ?? "",
    order: siblings.length,
    state: "untouched",
    archivedAt: null,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };
  await db().topics.add(topic);
  return topic;
}

export async function updateTopic(
  topicId: string,
  patch: Partial<Pick<Topic, "title" | "summary" | "order" | "state" | "archivedAt">>,
  now: Clock = systemClock,
): Promise<void> {
  await db().topics.update(topicId, { ...patch, updatedAt: now() });
}

export async function setTopicState(
  topicId: string,
  state: TopicState,
  now: Clock = systemClock,
): Promise<void> {
  await updateTopic(topicId, { state }, now);
}

export async function archiveTopic(topicId: string, now: Clock = systemClock): Promise<void> {
  await updateTopic(topicId, { archivedAt: now() }, now);
}

export async function restoreTopic(topicId: string, now: Clock = systemClock): Promise<void> {
  await updateTopic(topicId, { archivedAt: null }, now);
}

export async function markContentPointCovered(
  courseId: string,
  contentPointId: string,
  covered: boolean,
  now: Clock = systemClock,
): Promise<void> {
  const database = db();
  const id = compositeId(courseId, contentPointId);
  const at = now();
  const existing = await database.progress.get(id);
  await database.progress.put({
    id,
    courseId,
    contentPointId,
    coveredAt: covered ? at : null,
    createdAt: existing?.createdAt ?? at,
    updatedAt: at,
  });
}

export async function listSyllabusForCourse(courseId: string): Promise<{
  modules: SyllabusModule[];
  points: ContentPoint[];
  progress: Progress[];
}> {
  const links = await db().courseSyllabus.where("courseId").equals(courseId).toArray();
  const versionIds = links.map((link) => link.syllabusVersionId);
  const modules = versionIds.length
    ? await db().syllabusModules.where("syllabusVersionId").anyOf(versionIds).toArray()
    : [];
  const points = modules.length
    ? await db().contentPoints.where("moduleId").anyOf(modules.map((m) => m.id)).toArray()
    : [];
  const progress = await db().progress.where("courseId").equals(courseId).toArray();
  return {
    modules: modules.sort((a, b) => a.order - b.order),
    points: points.sort((a, b) => a.order - b.order),
    progress,
  };
}

// ── Notes ────────────────────────────────────────────────────────────────

export async function listNotes(): Promise<Note[]> {
  const rows = await db().notes.filter((note) => note.deletedAt === null).toArray();
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function listNotesForCourse(courseId: string): Promise<Note[]> {
  const rows = await db().notes.where("courseId").equals(courseId).toArray();
  return rows
    .filter((note) => note.deletedAt === null)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getNote(noteId: string): Promise<Note | null> {
  const note = await db().notes.get(noteId);
  return note && note.deletedAt === null ? note : null;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function blocksToPlainText(blocks: NoteBlock[]): string {
  const line = (block: NoteBlock): string => {
    const value = block.text ?? block.content;
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value.map(String).join(" ");
    return "";
  };
  return blocks
    .map(line)
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

export function plainTextToBlocks(text: string): NoteBlock[] {
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => ({ id: newId(), type: "paragraph", text: part }));
}

export async function createNote(
  input: { courseId: string; topicId?: string | null; title?: string; text?: string },
  now: Clock = systemClock,
): Promise<Note> {
  const blocks = plainTextToBlocks(input.text ?? "");
  const at = now();
  const note: Note = {
    id: newId(now),
    courseId: input.courseId,
    topicId: input.topicId ?? null,
    title: input.title?.trim() || "Untitled note",
    blocks,
    plainText: blocksToPlainText(blocks),
    wordCount: countWords(blocksToPlainText(blocks)),
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };
  await db().notes.add(note);
  return note;
}

/**
 * Saves a note and keeps the last 20 revisions in the same transaction
 * (SPEC [10.8]). Autosave calls this; a no-op save writes nothing.
 */
export async function saveNote(
  note: Pick<Note, "id"> & {
    title?: string;
    blocks?: NoteBlock[];
  },
  now: Clock = systemClock,
): Promise<Note | null> {
  const database = db();
  const existing = await database.notes.get(note.id);
  if (!existing) return null;

  const blocks = note.blocks ?? existing.blocks;
  const plainText = blocksToPlainText(blocks);
  const title = note.title?.trim() || existing.title;
  const updated: Note = {
    ...existing,
    title,
    blocks,
    plainText,
    wordCount: countWords(plainText),
    updatedAt: now(),
  };

  if (
    updated.title === existing.title &&
    updated.plainText === existing.plainText &&
    JSON.stringify(updated.blocks) === JSON.stringify(existing.blocks)
  ) {
    return existing;
  }

  await database.transaction("rw", [database.notes, database.noteRevisions], async () => {
    await database.notes.put(updated);
    const revision: NoteRevision = {
      id: newId(now),
      noteId: existing.id,
      blocks: existing.blocks,
      plainText: existing.plainText,
      savedAt: existing.updatedAt,
    };
    await database.noteRevisions.add(revision);
    const count = await database.noteRevisions.where("noteId").equals(existing.id).count();
    if (count > 20) {
      const oldest = await database.noteRevisions
        .where("noteId")
        .equals(existing.id)
        .limit(count - 20)
        .toArray();
      await database.noteRevisions.bulkDelete(oldest.map((row) => row.id));
    }
  });

  return updated;
}

export async function deleteNote(noteId: string): Promise<void> {
  const database = db();
  await database.transaction(
    "rw",
    [database.notes, database.noteRevisions, database.blobs],
    async () => {
      const note = await database.notes.get(noteId);
      const blobIds = (note?.blocks ?? [])
        .map((block) => block.blobId)
        .filter((id): id is string => typeof id === "string");
      await database.notes.delete(noteId);
      await database.noteRevisions.where("noteId").equals(noteId).delete();
      if (blobIds.length) await database.blobs.bulkDelete(blobIds);
    },
  );
}

// ── Images ───────────────────────────────────────────────────────────────

/** Stores a note image. The editor resizes it to 1600 px before this call. */
export async function addBlob(
  input: {
    blob: Blob;
    mime: string;
    width?: number | null;
    height?: number | null;
  },
  now: Clock = systemClock,
): Promise<BlobRow> {
  const row: BlobRow = {
    id: newId(now),
    data: await input.blob.arrayBuffer(),
    mime: input.mime,
    byteSize: input.blob.size,
    width: input.width ?? null,
    height: input.height ?? null,
    createdAt: now(),
  };
  await db().blobs.add(row);
  return row;
}

export async function getBlob(blobId: string): Promise<BlobRow | null> {
  return (await db().blobs.get(blobId)) ?? null;
}

/** Rebuilds the Blob for display or export from either stored row shape. */
export function blobFromRow(row: BlobRow): Blob {
  if (row.data instanceof ArrayBuffer) return new Blob([row.data], { type: row.mime });
  if (row.blob instanceof Blob) return row.blob;
  return new Blob([], { type: row.mime });
}

// ── Sources and chunks ───────────────────────────────────────────────────

function contentHash(text: string): string {
  // FNV-1a, synchronous and good enough to spot duplicate uploads.
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0") + "-" + text.length.toString(36);
}

export type AddSourceInput = {
  courseId: string;
  topicId?: string | null;
  title: string;
  kind: SourceKind;
  text: string;
  originalName?: string | null;
  pageAnchors?: PageAnchor[];
  pageCount?: number;
  blobId?: string | null;
  chunks?: Array<{ text: string; page: number | null }>;
};

export async function addSource(
  input: AddSourceInput,
  now: Clock = systemClock,
): Promise<{ source: Source; chunks: Chunk[]; duplicate: boolean }> {
  const database = db();
  const at = now();
  const hash = contentHash(input.text);
  const existing = await database.sources.where("contentHash").equals(hash).first();
  if (existing) {
    return {
      source: existing,
      chunks: await database.chunks.where("sourceId").equals(existing.id).toArray(),
      duplicate: true,
    };
  }

  const source: Source = {
    id: newId(now),
    courseId: input.courseId,
    topicId: input.topicId ?? null,
    title: input.title.trim() || "Untitled source",
    kind: input.kind,
    originalName: input.originalName ?? null,
    blobId: input.blobId ?? null,
    text: input.text,
    pageAnchors: input.pageAnchors ?? [],
    pageCount: input.pageCount ?? 0,
    contentHash: hash,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };

  const chunkInputs =
    input.chunks && input.chunks.length
      ? input.chunks
      : chunkText(input.text, input.pageAnchors ?? []);
  const chunks: Chunk[] = chunkInputs.map((chunk, ordinal) => ({
    id: newId(now),
    sourceId: source.id,
    ordinal,
    text: chunk.text,
    page: chunk.page,
    createdAt: at,
  }));

  await database.transaction("rw", [database.sources, database.chunks], async () => {
    await database.sources.add(source);
    if (chunks.length) await database.chunks.bulkAdd(chunks);
  });

  return { source, chunks, duplicate: false };
}

/** Splits text into ~900-character chunks on paragraph boundaries. */
export function chunkText(
  text: string,
  anchors: PageAnchor[] = [],
  target = 900,
): Array<{ text: string; page: number | null }> {
  const pageAt = (offset: number): number | null => {
    let page: number | null = null;
    for (const anchor of anchors) {
      if (anchor.start <= offset) page = anchor.page;
      else break;
    }
    return page;
  };

  const parts: Array<{ text: string; page: number | null }> = [];
  const paragraphs = text.split(/\n\s*\n/);
  let buffer = "";
  let bufferStart = 0;
  let offset = 0;

  const flush = () => {
    const trimmed = buffer.trim();
    if (trimmed) parts.push({ text: trimmed, page: pageAt(bufferStart) });
    buffer = "";
  };

  for (const paragraph of paragraphs) {
    const next = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
    if (next.length > target && buffer) {
      flush();
      bufferStart = offset;
      buffer = paragraph;
    } else {
      buffer = next;
    }
    offset += paragraph.length + 2;
  }
  flush();

  if (!parts.length && text.trim()) {
    parts.push({ text: text.trim(), page: pageAt(0) });
  }
  return parts;
}

export async function listSources(courseId?: string): Promise<Source[]> {
  const rows = courseId
    ? await db().sources.where("courseId").equals(courseId).toArray()
    : await db().sources.toArray();
  return rows
    .filter((row) => row.deletedAt === null)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function getSource(sourceId: string): Promise<Source | null> {
  const source = await db().sources.get(sourceId);
  return source && source.deletedAt === null ? source : null;
}

export async function listChunks(sourceId: string): Promise<Chunk[]> {
  return db().chunks.where("sourceId").equals(sourceId).sortBy("ordinal");
}

export async function deleteSource(sourceId: string): Promise<void> {
  const database = db();
  const source = await database.sources.get(sourceId);
  const blobId = source?.blobId ?? null;
  await database.transaction(
    "rw",
    [database.sources, database.chunks, database.papers, database.blobs],
    async () => {
      await database.chunks.where("sourceId").equals(sourceId).delete();
      await database.sources.delete(sourceId);
      await database.papers.where("sourceId").equals(sourceId).modify({ sourceId: null });
      if (blobId) await database.blobs.delete(blobId);
    },
  );
}

// ── Papers, questions, answers ───────────────────────────────────────────

export async function addPaper(
  input: {
    courseId: string;
    title: string;
    year?: number | null;
    sourceId?: string | null;
    pageCount?: number;
  },
  now: Clock = systemClock,
): Promise<Paper> {
  const at = now();
  const paper: Paper = {
    id: newId(now),
    courseId: input.courseId,
    title: input.title.trim() || "Untitled paper",
    year: input.year ?? null,
    sourceId: input.sourceId ?? null,
    pageCount: input.pageCount ?? 0,
    importedAt: at,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };
  await db().papers.add(paper);
  return paper;
}

export async function listPapers(courseId?: string): Promise<Paper[]> {
  const rows = courseId
    ? await db().papers.where("courseId").equals(courseId).toArray()
    : await db().papers.toArray();
  return rows
    .filter((row) => row.deletedAt === null)
    .sort((a, b) => b.importedAt - a.importedAt);
}

export async function getPaper(paperId: string): Promise<Paper | null> {
  const paper = await db().papers.get(paperId);
  return paper && paper.deletedAt === null ? paper : null;
}

export async function addQuestions(
  inputs: Array<{
    courseId: string;
    topicId?: string | null;
    paperId?: string | null;
    prompt: string;
    type: QuestionType;
    marks: number;
    criteria?: Question["criteria"];
    modelAnswer?: string | null;
    origin: QuestionOrigin;
  }>,
  now: Clock = systemClock,
): Promise<Question[]> {
  const at = now();
  const rows: Question[] = inputs.map((input) => ({
    id: newId(now),
    courseId: input.courseId,
    topicId: input.topicId ?? null,
    paperId: input.paperId ?? null,
    prompt: input.prompt,
    type: input.type,
    marks: input.marks,
    criteria: input.criteria ?? defaultCriteria(input.marks),
    modelAnswer: input.modelAnswer ?? null,
    origin: input.origin,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  }));
  if (rows.length) await db().questions.bulkAdd(rows);
  return rows;
}

export function defaultCriteria(marks: number) {
  return [{ id: newId(), text: "Answers the question", marks }];
}

export async function listQuestions(
  filter: { courseId?: string | null; topicId?: string | null; paperId?: string | null } = {},
): Promise<Question[]> {
  let rows = await db().questions.toArray();
  rows = rows.filter((row) => row.deletedAt === null);
  if (filter.courseId) rows = rows.filter((row) => row.courseId === filter.courseId);
  if (filter.topicId) rows = rows.filter((row) => row.topicId === filter.topicId);
  if (filter.paperId) rows = rows.filter((row) => row.paperId === filter.paperId);
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getQuestion(questionId: string): Promise<Question | null> {
  const row = await db().questions.get(questionId);
  return row && row.deletedAt === null ? row : null;
}

export async function updateQuestion(
  questionId: string,
  patch: Partial<Pick<Question, "prompt" | "type" | "marks" | "criteria" | "modelAnswer" | "topicId">>,
  now: Clock = systemClock,
): Promise<void> {
  await db().questions.update(questionId, { ...patch, updatedAt: now() });
}

export async function deleteQuestion(
  questionId: string,
  now: Clock = systemClock,
): Promise<void> {
  const at = now();
  await db().questions.update(questionId, { deletedAt: at, updatedAt: at });
}

export async function recordAnswer(
  input: {
    questionId: string;
    courseId: string;
    text: string;
    seconds?: number;
    sessionId?: string | null;
    attemptId?: string | null;
    markedBy: MarkedBy;
    markAwarded: number | null;
    markTotal: number;
    criterionMarks?: CriterionMark[];
    feedback?: AnswerFeedback | null;
    errorKinds?: ErrorKind[];
    isEstimate?: boolean;
    rawResponseId?: string | null;
  },
  now: Clock = systemClock,
): Promise<Answer> {
  const at = now();
  const answer: Answer = {
    id: newId(now),
    questionId: input.questionId,
    courseId: input.courseId,
    sessionId: input.sessionId ?? null,
    attemptId: input.attemptId ?? null,
    text: input.text,
    wordCount: countWords(input.text),
    seconds: input.seconds ?? 0,
    markedBy: input.markedBy,
    markAwarded: input.markAwarded,
    markTotal: input.markTotal,
    criterionMarks: input.criterionMarks ?? [],
    feedback: input.feedback ?? null,
    errorKinds: input.errorKinds ?? [],
    isEstimate: input.isEstimate ?? false,
    rawResponseId: input.rawResponseId ?? null,
    createdAt: at,
    updatedAt: at,
  };
  await db().answers.add(answer);
  return answer;
}

export async function getAnswer(answerId: string): Promise<Answer | null> {
  return (await db().answers.get(answerId)) ?? null;
}

export async function listAnswers(filter: {
  courseId?: string | null;
  sessionId?: string | null;
  attemptId?: string | null;
  questionId?: string | null;
} = {}): Promise<Answer[]> {
  let rows = await db().answers.toArray();
  if (filter.courseId) rows = rows.filter((row) => row.courseId === filter.courseId);
  if (filter.sessionId) rows = rows.filter((row) => row.sessionId === filter.sessionId);
  if (filter.attemptId) rows = rows.filter((row) => row.attemptId === filter.attemptId);
  if (filter.questionId) rows = rows.filter((row) => row.questionId === filter.questionId);
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

/** Applies a learner override and records it; never silently replaces history. */
export async function overrideAnswer(
  answerId: string,
  patch: {
    markAwarded?: number | null;
    errorKinds?: ErrorKind[];
    addErrorKind?: ErrorKind;
    removeErrorKind?: ErrorKind;
  },
  now: Clock = systemClock,
): Promise<void> {
  const database = db();
  const existing = await database.answers.get(answerId);
  if (!existing) return;
  const at = now();
  const errorKinds = new Set(existing.errorKinds);
  if (patch.errorKinds) {
    errorKinds.clear();
    patch.errorKinds.forEach((kind) => errorKinds.add(kind));
  }
  if (patch.addErrorKind) errorKinds.add(patch.addErrorKind);
  if (patch.removeErrorKind) errorKinds.delete(patch.removeErrorKind);

  await database.transaction("rw", [database.answers, database.errorOverrides], async () => {
    await database.answers.update(answerId, {
      markAwarded: patch.markAwarded === undefined ? existing.markAwarded : patch.markAwarded,
      errorKinds: [...errorKinds],
      updatedAt: at,
    });
    if (patch.addErrorKind) {
      await database.errorOverrides.add({
        id: newId(now),
        answerId,
        kind: patch.addErrorKind,
        action: "add",
        createdAt: at,
      });
    }
    if (patch.removeErrorKind) {
      await database.errorOverrides.add({
        id: newId(now),
        answerId,
        kind: patch.removeErrorKind,
        action: "remove",
        createdAt: at,
      });
    }
  });
}

export async function saveAiRawResponse(
  input: { kind: "marking" | "generation" | "tutor"; model: string; text: string },
  now: Clock = systemClock,
): Promise<string> {
  const id = newId(now);
  await db().aiRawResponses.add({ id, ...input, createdAt: now() });
  return id;
}

// ── Practice sessions ────────────────────────────────────────────────────

export async function createPracticeSession(
  input: { courseId: string | null; filter: PracticeFilter; questionIds: string[] },
  now: Clock = systemClock,
): Promise<PracticeSession> {
  const session: PracticeSession = {
    id: newId(now),
    courseId: input.courseId,
    filter: input.filter,
    questionIds: input.questionIds,
    startedAt: now(),
    endedAt: null,
  };
  await db().practiceSessions.add(session);
  return session;
}

export async function getPracticeSession(sessionId: string): Promise<PracticeSession | null> {
  return (await db().practiceSessions.get(sessionId)) ?? null;
}

export async function endPracticeSession(
  sessionId: string,
  now: Clock = systemClock,
): Promise<void> {
  await db().practiceSessions.update(sessionId, { endedAt: now() });
}

export async function listPracticeSessions(): Promise<PracticeSession[]> {
  return (await db().practiceSessions.toArray()).sort((a, b) => b.startedAt - a.startedAt);
}

// ── Exam attempts ────────────────────────────────────────────────────────

export async function startExamAttempt(
  input: { paperId: string; courseId: string; durationMinutes: number; markTotal: number },
  now: Clock = systemClock,
): Promise<ExamAttempt> {
  const at = now();
  const attempt: ExamAttempt = {
    id: newId(now),
    paperId: input.paperId,
    courseId: input.courseId,
    startedAt: at,
    durationMinutes: input.durationMinutes,
    submittedAt: null,
    markAwarded: null,
    markTotal: input.markTotal,
    markedBy: "none",
    createdAt: at,
    updatedAt: at,
  };
  await db().examAttempts.add(attempt);
  return attempt;
}

export async function getExamAttempt(attemptId: string): Promise<ExamAttempt | null> {
  return (await db().examAttempts.get(attemptId)) ?? null;
}

export async function listExamAttempts(filter: { paperId?: string; courseId?: string } = {}) {
  let rows = await db().examAttempts.toArray();
  if (filter.paperId) rows = rows.filter((row) => row.paperId === filter.paperId);
  if (filter.courseId) rows = rows.filter((row) => row.courseId === filter.courseId);
  return rows.sort((a, b) => b.startedAt - a.startedAt);
}

export async function submitExamAttempt(
  attemptId: string,
  input: { markAwarded: number | null; markedBy: MarkedBy },
  now: Clock = systemClock,
): Promise<void> {
  const at = now();
  await db().examAttempts.update(attemptId, {
    submittedAt: at,
    markAwarded: input.markAwarded,
    markedBy: input.markedBy,
    updatedAt: at,
  });
}

// ── Cards and review ─────────────────────────────────────────────────────

export async function addCards(
  inputs: Array<{
    courseId: string;
    topicId?: string | null;
    front: string;
    back: string;
    sourceChunkIds?: string[];
  }>,
  now: Clock = systemClock,
): Promise<Card[]> {
  const at = now();
  // Load the FSRS adapter only when cards are created so the initial
  // workspace JS does not carry `ts-fsrs` on routes that never grade.
  const { createInitialState } = await import("@/lib/fsrs/manan-scheduler");
  const cards: Card[] = inputs.map((input) => ({
    id: newId(now),
    courseId: input.courseId,
    topicId: input.topicId ?? null,
    front: input.front,
    back: input.back,
    sourceChunkIds: input.sourceChunkIds ?? [],
    fsrs: createInitialState(at),
    dueAt: at,
    suspendedAt: null,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  }));
  if (cards.length) await db().cards.bulkAdd(cards);
  return cards;
}

export async function listCards(courseId?: string): Promise<Card[]> {
  const rows = courseId
    ? await db().cards.where("courseId").equals(courseId).toArray()
    : await db().cards.toArray();
  return rows.filter((card) => card.deletedAt === null);
}

export async function listDueCards(
  options: { courseId?: string | null; limit?: number; now?: number } = {},
): Promise<Card[]> {
  const at = options.now ?? systemClock();
  const collection = db().cards.where("dueAt").belowOrEqual(at);
  const rows = await collection.toArray();
  const due = rows
    .filter((card) => card.deletedAt === null && card.suspendedAt === null)
    .filter((card) => !options.courseId || card.courseId === options.courseId)
    .sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id));
  return options.limit ? due.slice(0, options.limit) : due;
}

export async function countDue(now = systemClock()): Promise<number> {
  const rows = await db().cards.where("dueAt").belowOrEqual(now).toArray();
  return rows.filter((card) => card.deletedAt === null && card.suspendedAt === null).length;
}

export type ReviewResult = {
  card: Card;
  log: ReviewLog;
  intervalPreview: Record<ReviewRating, number>;
};

/**
 * Grades a card in one `rw` transaction: read, schedule, write the card and
 * the log. Two tabs grading at once cannot lose an update because the read is
 * inside the transaction.
 */
export async function reviewCard(
  cardId: string,
  rating: ReviewRating,
  options: { elapsedMs?: number; now?: number } = {},
): Promise<ReviewResult | null> {
  const database = db();
  const at = options.now ?? systemClock();
  // Load `ts-fsrs` before opening the transaction; awaiting a non-Dexie
  // promise inside a Dexie transaction can let the transaction auto-commit.
  const { computeNextReview } = await import("@/lib/fsrs/manan-scheduler");
  return database.transaction(
    "rw",
    [database.cards, database.reviewLogs],
    async () => {
      const card = await database.cards.get(cardId);
      if (!card || card.deletedAt !== null) return null;
      const { nextState, dueAt, log } = computeNextReview(card.fsrs, rating, at);
      const updated: Card = {
        ...card,
        fsrs: nextState,
        dueAt,
        updatedAt: at,
      };
      const reviewLog: ReviewLog = {
        id: newId(() => at),
        cardId,
        rating,
        reviewedAt: at,
        elapsedMs: options.elapsedMs ?? 0,
        ...log,
      };
      await database.cards.put(updated);
      await database.reviewLogs.add(reviewLog);

      const preview = {} as Record<ReviewRating, number>;
      for (const previewRating of [1, 2, 3, 4] as ReviewRating[]) {
        preview[previewRating] =
          computeNextReview(card.fsrs, previewRating, at).dueAt - at;
      }
      return { card: updated, log: reviewLog, intervalPreview: preview };
    },
  );
}

export async function suspendCard(
  cardId: string,
  suspended: boolean,
  now: Clock = systemClock,
) {
  const at = now();
  await db().cards.update(cardId, {
    suspendedAt: suspended ? at : null,
    updatedAt: at,
  });
}

export async function deleteCard(
  cardId: string,
  now: Clock = systemClock,
): Promise<void> {
  const database = db();
  const at = now();
  await database.transaction("rw", [database.cards, database.reviewLogs], async () => {
    await database.cards.update(cardId, { deletedAt: at, updatedAt: at });
    await database.reviewLogs.where("cardId").equals(cardId).delete();
  });
}

export async function countCards(courseId?: string): Promise<number> {
  return (await listCards(courseId ?? undefined)).length;
}

export async function listReviewLogs(options: { since?: number; courseId?: string } = {}) {
  const database = db();
  let logs = options.since
    ? await database.reviewLogs.where("reviewedAt").aboveOrEqual(options.since).toArray()
    : await database.reviewLogs.toArray();
  if (options.courseId) {
    const cardIds = new Set(
      (await database.cards.where("courseId").equals(options.courseId).toArray()).map(
        (card) => card.id,
      ),
    );
    logs = logs.filter((log) => cardIds.has(log.cardId));
  }
  return logs;
}

// ── Study time ───────────────────────────────────────────────────────────

export async function recordStudySession(
  input: {
    courseId: string | null;
    kind: StudySessionKind;
    startedAt: number;
    endedAt: number;
    minutes: number;
    endedReason: StudySessionEndReason;
  },
  now: Clock = systemClock,
): Promise<void> {
  const minutes = Math.min(MINUTES_PER_SESSION_CAP, Math.max(0, Math.round(input.minutes)));
  if (minutes <= 0) return;
  const row: StudySession = {
    id: newId(now),
    courseId: input.courseId,
    kind: input.kind,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    minutes,
    endedReason: input.endedReason,
  };
  await db().studySessions.add(row);
}

export async function listStudySessions(since = 0): Promise<StudySession[]> {
  return db().studySessions.where("startedAt").aboveOrEqual(since).toArray();
}

// ── Tutor ────────────────────────────────────────────────────────────────

export async function listTutorThreads(): Promise<TutorThread[]> {
  const rows = await db().tutorThreads.filter((thread) => thread.deletedAt === null).toArray();
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getTutorThread(threadId: string): Promise<TutorThread | null> {
  const thread = await db().tutorThreads.get(threadId);
  return thread && thread.deletedAt === null ? thread : null;
}

export async function createTutorThread(
  input: { courseId: string; topicId?: string | null; title: string; mode: TutorMode },
  now: Clock = systemClock,
): Promise<TutorThread> {
  const at = now();
  const thread: TutorThread = {
    id: newId(now),
    courseId: input.courseId,
    topicId: input.topicId ?? null,
    title: input.title.trim() || "New thread",
    mode: input.mode,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };
  await db().tutorThreads.add(thread);
  return thread;
}

export async function updateTutorThread(
  threadId: string,
  patch: Partial<Pick<TutorThread, "title" | "mode" | "topicId">>,
  now: Clock = systemClock,
): Promise<void> {
  await db().tutorThreads.update(threadId, { ...patch, updatedAt: now() });
}

export async function deleteTutorThread(
  threadId: string,
  now: Clock = systemClock,
): Promise<void> {
  const database = db();
  const at = now();
  await database.transaction("rw", [database.tutorThreads, database.tutorMessages], async () => {
    await database.tutorThreads.update(threadId, { deletedAt: at, updatedAt: at });
    await database.tutorMessages.where("threadId").equals(threadId).delete();
  });
}

export async function listTutorMessages(threadId: string): Promise<TutorMessage[]> {
  return db().tutorMessages.where("threadId").equals(threadId).sortBy("createdAt");
}

export async function addTutorMessage(
  input: {
    threadId: string;
    role: "learner" | "tutor";
    mode: TutorMode;
    text: string;
    citations?: TutorCitation[];
  },
  now: Clock = systemClock,
): Promise<TutorMessage> {
  const message: TutorMessage = {
    id: newId(now),
    threadId: input.threadId,
    role: input.role,
    mode: input.mode,
    text: input.text,
    citations: input.citations ?? [],
    createdAt: now(),
  };
  await db().tutorMessages.add(message);
  await db().tutorThreads.update(input.threadId, { updatedAt: message.createdAt });
  return message;
}

// ── Plan ─────────────────────────────────────────────────────────────────

export async function listPlanBlocks(fromDate?: string, toDate?: string): Promise<PlanBlock[]> {
  let rows = await db().planBlocks.toArray();
  if (fromDate) rows = rows.filter((row) => row.date >= fromDate);
  if (toDate) rows = rows.filter((row) => row.date <= toDate);
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
}

export async function addPlanBlocks(
  inputs: Array<{
    date: string;
    kind: PlanBlockKind;
    courseId?: string | null;
    topicId?: string | null;
    minutes: number;
    movedFrom?: string | null;
    order?: number;
  }>,
  now: Clock = systemClock,
): Promise<PlanBlock[]> {
  const at = now();
  const rows: PlanBlock[] = inputs.map((input, index) => ({
    id: newId(now),
    date: input.date,
    kind: input.kind,
    courseId: input.courseId ?? null,
    topicId: input.topicId ?? null,
    minutes: input.minutes,
    state: "planned",
    movedFrom: input.movedFrom ?? null,
    order: input.order ?? index,
    createdAt: at,
    updatedAt: at,
  }));
  if (rows.length) await db().planBlocks.bulkAdd(rows);
  return rows;
}

export async function updatePlanBlock(
  blockId: string,
  patch: Partial<Pick<PlanBlock, "date" | "minutes" | "state" | "order" | "movedFrom" | "topicId" | "courseId">>,
  now: Clock = systemClock,
): Promise<void> {
  await db().planBlocks.update(blockId, { ...patch, updatedAt: now() });
}

export async function deletePlanBlock(blockId: string): Promise<void> {
  await db().planBlocks.delete(blockId);
}

// ── Export, import and storage lifecycle ────────────────────────────────

export const MANAN_EXPORT_VERSION = 1;
/** Kept in step with package.json by the release task. */
export const MANAN_APP_VERSION = "1.0.0";

export type MananExport = {
  format: "manan-export";
  schemaVersion: number;
  appVersion: string;
  exportedAt: number;
  tables: Partial<Record<MananTableName, unknown[]>>;
};

/** Blobs are binary and are named from the source rows; meta holds settings and
 * exam dates, so it must travel with an export (R-2 demo: export → wipe → import). */
const NON_EXPORTED_TABLES: MananTableName[] = [];

export async function exportDatabase(now: Clock = systemClock): Promise<MananExport> {
  const database = db();
  const tables: Partial<Record<MananTableName, unknown[]>> = {};
  await database.transaction("r", MANAN_TABLE_NAMES.map((name) => database.table(name)), async () => {
    for (const name of MANAN_TABLE_NAMES) {
      if (NON_EXPORTED_TABLES.includes(name)) continue;
      if (name === "blobs") {
        const rows = (await database.blobs.toArray()).filter(
          (row) => row.data instanceof ArrayBuffer || row.blob instanceof Blob,
        );
        tables.blobs = await Promise.all(
          rows.map(async (row) => ({
            id: row.id,
            mime: row.mime,
            byteSize: row.byteSize,
            width: row.width,
            height: row.height,
            createdAt: row.createdAt,
            data: await blobToBase64(blobFromRow(row)),
          })),
        );
        continue;
      }
      tables[name] = await database.table(name).toArray();
    }
  });
  return {
    format: "manan-export",
    schemaVersion: MANAN_EXPORT_VERSION,
    appVersion: MANAN_APP_VERSION,
    exportedAt: now(),
    tables,
  };
}

/** Replaces every table in one transaction; a bad payload changes nothing. */
export async function importDatabase(
  payload: MananExport,
  options: { mode: "replace" | "merge" } = { mode: "replace" },
): Promise<{ imported: number; skipped: number }> {
  const database = db();
  if (!payload || payload.format !== "manan-export") {
    throw new Error("This file is not a Manan export.");
  }
  if (!Number.isFinite(payload.schemaVersion) || payload.schemaVersion > MANAN_EXPORT_VERSION) {
    throw new Error("This export is newer than this version of Manan.");
  }

  let imported = 0;
  let skipped = 0;
  const tableNames = MANAN_TABLE_NAMES.filter((name) => !NON_EXPORTED_TABLES.includes(name));
  await database.transaction("rw", tableNames.map((name) => database.table(name)), async () => {
    if (options.mode === "replace") {
      for (const name of tableNames) await database.table(name).clear();
    }
    for (const name of tableNames) {
      const rows = payload.tables?.[name];
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        if (!row || typeof row !== "object") {
          skipped += 1;
          continue;
        }
        const record = row as { id?: unknown; key?: unknown };
        // `meta` is keyed by `key`, every other table by `id`.
        const primaryKey = name === "meta" ? record.key : record.id;
        if (typeof primaryKey !== "string" || primaryKey.length === 0) {
          skipped += 1;
          continue;
        }
        if (options.mode === "merge") {
          const exists = await database.table(name).get(primaryKey);
          if (exists) {
            skipped += 1;
            continue;
          }
        }
        if (name === "blobs") {
          const serialized = row as {
            data?: unknown;
            mime?: unknown;
            byteSize?: number;
            width?: number | null;
            height?: number | null;
            createdAt?: number;
          };
          if (typeof serialized.data !== "string" || typeof serialized.mime !== "string") {
            skipped += 1;
            continue;
          }
          await database.blobs.put({
            id: primaryKey,
            data: await base64ToBlob(serialized.data, serialized.mime).arrayBuffer(),
            mime: serialized.mime,
            byteSize: serialized.byteSize ?? 0,
            width: serialized.width ?? null,
            height: serialized.height ?? null,
            createdAt: serialized.createdAt ?? 0,
          });
          imported += 1;
          continue;
        }
        await database.table(name).put(row);
        imported += 1;
      }
    }
  });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("manan:settings-changed"));
  }
  return { imported, skipped };
}

async function blobToBase64(blob: Blob): Promise<string> {
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function base64ToBlob(data: string, mime: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime });
}

export async function deleteAllData(): Promise<void> {
  const database = db();
  await database.transaction("rw", MANAN_TABLE_NAMES.map((name) => database.table(name)), async () => {
    for (const name of MANAN_TABLE_NAMES) await database.table(name).clear();
  });
}

/** Asks the browser to keep this origin's storage; safe to call more than once. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageEstimate(): Promise<{
  usage: number;
  quota: number;
  persisted: boolean;
} | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    const persisted = (await navigator.storage.persisted?.()) ?? false;
    return {
      usage: estimate.usage ?? 0,
      quota: estimate.quota ?? 0,
      persisted,
    };
  } catch {
    return null;
  }
}

export async function countRows(): Promise<Record<MananTableName, number>> {
  const database = db();
  const entries = await Promise.all(
    MANAN_TABLE_NAMES.map(async (name) => [name, await database.table(name).count()] as const),
  );
  return Object.fromEntries(entries) as Record<MananTableName, number>;
}

export async function getMetaRows(): Promise<MetaRow[]> {
  return db().meta.toArray();
}
