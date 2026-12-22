"use client";

/**
 * Seeds the 30 syllabus-version rows once per database (SPEC [19.1]).
 *
 * The catalogue is the source; the table is a local copy so a course can join
 * to its document without importing the whole catalogue into a component. A
 * seed is an upsert: correcting a row in the catalogue updates it on next boot.
 */

import { SYLLABUS_VERSIONS } from "@/features/courses/services/curriculum/syllabus-versions";

import { getMananDatabase } from "./database";
import type { SyllabusVersion } from "./schema";

const SEED_KEY = "syllabus-seed-version";
const SEED_VERSION = 1;

function toRow(version: (typeof SYLLABUS_VERSIONS)[number]): SyllabusVersion {
  return {
    id: version.id,
    title: version.title,
    year: version.year,
    implementationYear: version.implementationYear,
    implementationNote: version.implementationNote,
    firstHscYear: version.firstHscYear,
    lastHscYear: version.lastHscYear,
    status: version.status,
    sourceUrl: version.sourceUrl,
    checkedAt: Date.parse(`${version.checkedAt}T00:00:00Z`) || Date.now(),
    isDerived: version.isDerived,
    createdAt: 0,
    updatedAt: 0,
  };
}

export async function seedSyllabusVersions(): Promise<void> {
  const db = getMananDatabase();
  const seeded = await db.meta.get(SEED_KEY);
  if (seeded && (seeded.value as { version?: number })?.version === SEED_VERSION) return;

  const rows = SYLLABUS_VERSIONS.map(toRow);
  await db.transaction("rw", [db.syllabusVersions, db.meta], async () => {
    const existing = await db.syllabusVersions.toArray();
    const byId = new Map(existing.map((row) => [row.id, row]));
    const merged = rows.map((row) => {
      const current = byId.get(row.id);
      return current ? { ...row, createdAt: current.createdAt || Date.now() } : { ...row, createdAt: Date.now() };
    });
    await db.syllabusVersions.bulkPut(merged);
    await db.meta.put({
      key: SEED_KEY,
      value: { version: SEED_VERSION, seededAt: Date.now() },
      updatedAt: Date.now(),
    });
  });
}
