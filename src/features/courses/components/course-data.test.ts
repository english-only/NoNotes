import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "@/lib/database/manan/database";
import {
  addCourse,
  deleteAllData,
  listCourses,
  listSyllabusForCourse,
  listTopics,
} from "@/lib/database/manan/repositories";
import { CATALOGUE_STATS, getCourse } from "@/features/courses/services/curriculum/catalogue";
import { availabilityFor, courseToAddInput } from "./course-data";

const db = getMananDatabase();

beforeEach(async () => {
  await deleteAllData();
});

describe("catalogue availability", () => {
  it("resolves the 2017 documents for the 2026 cohort", () => {
    const english = getCourse("english-standard");
    expect(english).toBeDefined();
    const availability = availabilityFor(english!, 2026);
    expect(availability.available).toBe(true);
    if (availability.available) {
      expect(availability.version.year).toBe(2017);
      expect(availability.version.status).toBe("superseded");
    }
  });

  it("resolves the 2024 documents for the 2027 cohort", () => {
    const english = getCourse("english-standard");
    const availability = availabilityFor(english!, 2027);
    expect(availability.available).toBe(true);
    if (availability.available) {
      expect(availability.version.year).toBe(2024);
      expect(availability.version.status).toBe("current");
    }
  });

  it("names the first HSC year when a course is not yet available", () => {
    const chemistry = getCourse("chemistry");
    const availability = availabilityFor(chemistry!, 2027);
    expect(availability.available).toBe(false);
    if (!availability.available) {
      expect(availability.reason).toContain("HSC 2029");
    }
  });

  it("refuses a course with no NESA course number", () => {
    const graphics = getCourse("graphics-and-multimedia-technology");
    expect(graphics?.selectable).toBe(false);
    const availability = availabilityFor(graphics!, 2026);
    expect(availability.available).toBe(false);
    if (!availability.available) expect(availability.reason).toContain("NESA");
  });

  it("matches the catalogue contract counts", () => {
    expect(CATALOGUE_STATS.courseIdentities).toBe(24);
    expect(CATALOGUE_STATS.selectable).toBe(23);
    expect(CATALOGUE_STATS.syllabusVersions).toBe(30);
  });
});

describe("seeding a chosen course", () => {
  it("creates the course, its topics, its syllabus and its progress rows in one write", async () => {
    const course = getCourse("mathematics-advanced");
    const input = courseToAddInput(course!, 2027);
    expect(input).not.toBeNull();
    expect(input!.topics.length).toBeGreaterThan(0);
    expect(
      input!.topics.some((topic) => (topic.contentPoints?.length ?? 0) > 0),
    ).toBe(true);

    const created = await addCourse(input!);

    expect(await listCourses()).toHaveLength(1);
    const topics = await listTopics(created.id);
    expect(topics).toHaveLength(input!.topics.length);
    expect(topics[0].title).toBe(input!.topics[0].title);

    const syllabus = await listSyllabusForCourse(created.id);
    expect(syllabus.modules.length).toBeGreaterThan(0);
    expect(syllabus.points.length).toBeGreaterThan(0);
    expect(syllabus.progress).toHaveLength(syllabus.points.length);
    expect(syllabus.progress.every((row) => row.coveredAt === null)).toBe(true);
  });

  it("keeps the course code unique, so a second add fails cleanly", async () => {
    const input = courseToAddInput(getCourse("mathematics-advanced")!, 2027)!;
    await addCourse(input);
    const second = courseToAddInput(getCourse("mathematics-advanced")!, 2027)!;
    await expect(addCourse(second)).rejects.toThrow();
    expect(await listCourses()).toHaveLength(1);
    await db.courses.count();
  });
});
