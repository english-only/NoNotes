import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import { SYLLABUS_VERSIONS } from "@/features/courses/services/curriculum/catalogue";

import { getMananDatabase } from "./database";
import { seedSyllabusVersions } from "./seed";

const db = getMananDatabase();

beforeEach(async () => {
  await db.syllabusVersions.clear();
  await db.meta.clear();
});

describe("syllabus seed", () => {
  it("writes every seeded version once, then is a no-op", async () => {
    await seedSyllabusVersions();
    expect(await db.syllabusVersions.count()).toBe(SYLLABUS_VERSIONS.length);
    expect(SYLLABUS_VERSIONS.length).toBe(30);

    const first = await db.syllabusVersions.get(SYLLABUS_VERSIONS[0].id);
    expect(first?.status).toBe(SYLLABUS_VERSIONS[0].status);

    await seedSyllabusVersions();
    expect(await db.syllabusVersions.count()).toBe(30);
    expect((await db.meta.get("syllabus-seed-version"))?.value).toMatchObject({ version: 1 });
  });

  it("carries the checked date and source URL into the stored row", async () => {
    await seedSyllabusVersions();
    const row = await db.syllabusVersions.get("english-standard-2024");
    expect(row?.sourceUrl).toContain("curriculum.nsw.edu.au");
    expect(row?.checkedAt).toBe(Date.parse("2026-12-13T00:00:00Z"));
    expect(row?.implementationYear).toBeGreaterThan(2000);
  });
});
