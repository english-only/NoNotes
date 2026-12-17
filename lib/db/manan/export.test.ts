import "fake-indexeddb/auto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "./database";
import { MANAN_TABLE_NAMES } from "./schema";
import {
  addCards,
  addCourse,
  addPlanBlocks,
  addSource,
  countRows,
  createNote,
  deleteAllData,
  exportDatabase,
  importDatabase,
  MANAN_EXPORT_VERSION,
  markContentPointCovered,
  listSyllabusForCourse,
  type MananExport,
} from "./repositories";

const T0 = Date.UTC(2026, 0, 10, 8, 0, 0);
const clockAt = (at: number) => () => at;
const db = getMananDatabase();

beforeEach(async () => {
  await deleteAllData();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

/** Meta (settings, exam dates) and image blobs both travel with an export. */
const COMPARED_TABLES = [...MANAN_TABLE_NAMES];

async function seed() {
  const course = await addCourse(
    {
      code: "export-course",
      title: "Export Course",
      nesaCode: null,
      preliminaryCode: null,
      color: "indigo",
      syllabusVersionId: "version-1",
      topics: [
        {
          title: "Topic one",
          summary: "Summary",
          moduleTitle: "Module",
          contentPoints: [{ code: "E-1", text: "First point." }],
        },
      ],
    },
    clockAt(T0),
  );
  const syllabus = await listSyllabusForCourse(course.id);
  await markContentPointCovered(course.id, syllabus.points[0].id, true, clockAt(T0));
  await createNote(
    { courseId: course.id, title: "Note", text: "A note body." },
    clockAt(T0),
  );
  await addSource(
    { courseId: course.id, title: "Source", kind: "text", text: "Source body." },
    clockAt(T0),
  );
  await addCards(
    [
      { courseId: course.id, front: "Q1", back: "A1" },
      { courseId: course.id, front: "Q2", back: "A2" },
    ],
    clockAt(T0),
  );
  await addPlanBlocks(
    [{ date: "2026-01-10", kind: "review", courseId: course.id, minutes: 20 }],
    clockAt(T0),
  );
  await db.meta.put({ key: "settings", value: { dailyGoal: 90 }, updatedAt: T0 });
  await db.blobs.add({
    id: "blob-1",
    data: new TextEncoder().encode("file").buffer,
    mime: "application/pdf",
    byteSize: 4,
    width: null,
    height: null,
    createdAt: T0,
  });
  return { course };
}

async function comparedCounts() {
  const counts = await countRows();
  return Object.fromEntries(COMPARED_TABLES.map((name) => [name, counts[name]]));
}

describe("export and import", () => {
  it("exports every table, including meta and image blobs", async () => {
    await seed();
    const exported = await exportDatabase(clockAt(T0));

    expect(exported.format).toBe("manan-export");
    expect(exported.schemaVersion).toBe(MANAN_EXPORT_VERSION);
    expect(exported.appVersion).toBe("1.0.0");
    expect(exported.exportedAt).toBe(T0);
    expect(Object.keys(exported.tables).sort()).toEqual([...COMPARED_TABLES].sort());
    expect(exported.tables.courses).toHaveLength(1);
    expect(exported.tables.notes).toHaveLength(1);
    expect(exported.tables.cards).toHaveLength(2);
    expect(exported.tables.meta).toHaveLength(1);
    expect(exported.tables.planBlocks).toHaveLength(1);
    const blobs = exported.tables.blobs as Array<{ data: string; mime: string }>;
    expect(blobs).toHaveLength(1);
    expect(blobs[0].mime).toBe("application/pdf");
    expect(blobs[0].data).toBe(btoa("file"));
  });

  it("round-trips bytes from both stored blob shapes", async () => {
    await seed();
    const legacyBytes = new TextEncoder().encode("legacy-image");
    await db.blobs.put({
      id: "legacy-blob",
      blob: new Blob([legacyBytes], { type: "image/png" }),
      mime: "image/png",
      byteSize: legacyBytes.byteLength,
      width: null,
      height: null,
      createdAt: T0,
    });

    const exported = await exportDatabase(clockAt(T0));
    const decode = (data: string) =>
      new TextDecoder().decode(Uint8Array.from(atob(data), (char) => char.charCodeAt(0)));
    const serialized = exported.tables.blobs as Array<{ id: string; data: string }>;
    expect(decode(serialized.find((row) => row.id === "blob-1")!.data)).toBe("file");
    expect(decode(serialized.find((row) => row.id === "legacy-blob")!.data)).toBe(
      "legacy-image",
    );

    await deleteAllData();
    await importDatabase(exported, { mode: "replace" });

    const current = await db.blobs.get("blob-1");
    const legacy = await db.blobs.get("legacy-blob");
    expect(current?.data).toBeInstanceOf(ArrayBuffer);
    expect(legacy?.data).toBeInstanceOf(ArrayBuffer);
    if (!current?.data || !legacy?.data) throw new Error("imported blob bytes are missing");
    expect(new TextDecoder().decode(current.data)).toBe("file");
    expect(new TextDecoder().decode(legacy.data)).toBe("legacy-image");
  });

  it("round-trips a replace import to identical row counts", async () => {
    await seed();
    const exported = await exportDatabase(clockAt(T0));
    const before = await comparedCounts();

    await deleteAllData();
    expect((await comparedCounts()).courses).toBe(0);

    const result = await importDatabase(exported, { mode: "replace" });
    expect(result.skipped).toBe(0);
    expect(result.imported).toBe(
      Object.values(before).reduce((sum, count) => sum + count, 0),
    );
    expect(await comparedCounts()).toEqual(before);
  });

  it("merges without duplicating ids and adds rows the database does not have", async () => {
    await seed();
    const exported = await exportDatabase(clockAt(T0));
    const before = await comparedCounts();

    // Merge into the same database: every exported row already exists.
    const same = await importDatabase(exported, { mode: "merge" });
    expect(same.imported).toBe(0);
    expect(same.skipped).toBe(
      Object.values(before).reduce((sum, count) => sum + count, 0),
    );
    expect(await comparedCounts()).toEqual(before);

    // Clear, then merge into an empty database: everything imports.
    await deleteAllData();
    const intoEmpty = await importDatabase(exported, { mode: "merge" });
    expect(intoEmpty.imported).toBeGreaterThan(0);
    expect(await comparedCounts()).toEqual(before);
  });

  it("refuses a file that is not a Manan export and changes nothing", async () => {
    await seed();
    const before = await comparedCounts();

    const bad = { format: "nonotes-export", schemaVersion: 1, tables: {} } as unknown as MananExport;
    await expect(importDatabase(bad)).rejects.toThrow(/Manan export/i);

    expect(await comparedCounts()).toEqual(before);
  });

  it("refuses an export newer than this build and changes nothing", async () => {
    await seed();
    const exported = await exportDatabase(clockAt(T0));
    const before = await comparedCounts();

    await expect(
      importDatabase({ ...exported, schemaVersion: MANAN_EXPORT_VERSION + 1 }),
    ).rejects.toThrow(/newer/i);

    expect(await comparedCounts()).toEqual(before);
  });

  it("rolls back the whole replace when a row breaks a unique index", async () => {
    await seed();
    const other = await addCourse(
      {
        code: "second-course",
        title: "Second Course",
        nesaCode: null,
        preliminaryCode: null,
        color: "saffron",
        syllabusVersionId: null,
        topics: [],
      },
      clockAt(T0),
    );
    expect(other.code).toBe("second-course");

    const exported = await exportDatabase(clockAt(T0));
    const before = await comparedCounts();

    const broken = structuredClone(exported);
    const courses = broken.tables.courses as Array<{ code: string }>;
    expect(courses).toHaveLength(2);
    courses[1].code = courses[0].code;

    await expect(importDatabase(broken, { mode: "replace" })).rejects.toThrow();

    // The transaction aborted: no table was cleared or replaced.
    expect(await comparedCounts()).toEqual(before);
  });
});
