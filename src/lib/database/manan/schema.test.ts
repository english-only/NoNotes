import "fake-indexeddb/auto";

import { afterEach, describe, expect, it } from "vitest";

import {
  MANAN_DATABASE_NAME,
  MANAN_SCHEMA_VERSION,
  MananDatabase,
} from "./database";
import {
  MANAN_STORES,
  MANAN_TABLE_NAMES,
  type Course,
} from "./schema";

const open: MananDatabase[] = [];
let sequence = 0;

async function freshDatabase(): Promise<MananDatabase> {
  const db = new MananDatabase(`manan-test-${(sequence += 1)}`);
  open.push(db);
  await db.open();
  return db;
}

afterEach(async () => {
  for (const db of open.splice(0)) {
    db.close();
    await db.delete();
  }
});

function course(overrides: Partial<Course> = {}): Course {
  return {
    id: `id-${Math.random().toString(16).slice(2)}`,
    title: "English Standard",
    code: "english-standard",
    nesaCode: "15130",
    preliminaryCode: "11130",
    color: "indigo",
    order: 0,
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...overrides,
  };
}

interface ExpectedIndex {
  name: string;
  unique: boolean;
  multi: boolean;
}

/** Parse a Dexie store string into the secondary indexes it declares. */
function expectedIndexes(store: string): ExpectedIndex[] {
  return store
    .split(",")
    .map((entry) => entry.trim())
    .slice(1)
    .map((entry) => ({
      name: entry.replace(/^[*&]/, ""),
      unique: entry.startsWith("&"),
      multi: entry.startsWith("*"),
    }));
}

describe("manan schema", () => {
  it("is named manan and opens at version 1 with all 26 tables", async () => {
    expect(MANAN_DATABASE_NAME).toBe("manan");

    const db = await freshDatabase();

    expect(db.verno).toBe(MANAN_SCHEMA_VERSION);
    expect(MANAN_TABLE_NAMES).toHaveLength(26);
    expect(db.tables.map((table) => table.name).sort()).toEqual(
      [...MANAN_TABLE_NAMES].sort(),
    );
  });

  it("creates every index in the schema string, with its flags", async () => {
    const db = await freshDatabase();

    for (const name of MANAN_TABLE_NAMES) {
      const table = db.table(name);
      const actual = table.schema.indexes
        .map((index) => ({
          name: index.name,
          unique: index.unique,
          multi: index.multi,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
      const expected = expectedIndexes(MANAN_STORES[name]).sort((a, b) =>
        a.name.localeCompare(b.name),
      );

      expect(actual, name).toEqual(expected);
    }
  });

  it("keeps course code unique and allows a null NESA code", async () => {
    const db = await freshDatabase();

    await db.courses.add(course({ code: "english-standard", nesaCode: null }));
    await db.courses.add(course({ code: "english-advanced", nesaCode: null }));

    await expect(
      db.courses.add(course({ code: "english-standard" })),
    ).rejects.toThrow();

    expect(await db.courses.count()).toBe(2);
  });

  it("stops the same course and syllabus version being linked twice", async () => {
    const db = await freshDatabase();

    const link = {
      id: "link-1",
      courseId: "course-1",
      syllabusVersionId: "version-1",
      createdAt: 1,
      updatedAt: 1,
    };

    await db.courseSyllabus.add(link);
    await expect(
      db.courseSyllabus.add({ ...link, id: "link-2" }),
    ).rejects.toThrow();
  });
});
