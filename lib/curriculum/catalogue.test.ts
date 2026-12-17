import { describe, expect, it } from "vitest";

import {
  CATALOGUE_STATS,
  COURSES,
  SYLLABUS_VERSIONS,
  catalogueStats,
  cohortSupport,
  courseSeed,
  currentSyllabusForCourse,
  getCourse,
  listSelectableCourses,
  syllabusVersionById,
  syllabusVersionsForCourse,
  topicSeedsForCourse,
} from "./catalogue";

describe("curriculum catalogue", () => {
  it("records 24 course identities, 23 of them selectable", () => {
    expect(COURSES).toHaveLength(24);
    expect(listSelectableCourses()).toHaveLength(23);
    expect(COURSES.filter((course) => !course.selectable)).toHaveLength(1);
    expect(CATALOGUE_STATS.courseIdentities).toBe(24);
    expect(CATALOGUE_STATS.selectable).toBe(23);
  });

  it("marks Graphics and Multimedia Technology as the one unselectable course", () => {
    const graphics = getCourse("graphics-and-multimedia-technology");
    expect(graphics).toBeDefined();
    expect(graphics?.selectable).toBe(false);
    expect(graphics?.nesaCode).toBeNull();
    expect(graphics?.preliminaryCode).toBeNull();
  });

  it("gives every selectable course a published course number", () => {
    for (const course of listSelectableCourses()) {
      expect(course.nesaCode, course.slug).toMatch(/^\d{5}$/);
    }
  });

  it("seeds 30 syllabus versions with the 21 / 7 / 2 split", () => {
    expect(SYLLABUS_VERSIONS).toHaveLength(30);
    expect(CATALOGUE_STATS.current).toBe(21);
    expect(CATALOGUE_STATS.superseded).toBe(7);
    expect(CATALOGUE_STATS.future).toBe(2);
    expect(catalogueStats()).toEqual(CATALOGUE_STATS);
  });

  it("uses unique course slugs and version ids", () => {
    const slugs = COURSES.map((course) => course.slug);
    const ids = SYLLABUS_VERSIONS.map((row) => row.id);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(ids).size).toBe(ids.length);
    const topicSlugs = COURSES.flatMap((course) =>
      course.topics.map((topic) => `${course.slug}:${topic.slug}`),
    );
    expect(new Set(topicSlugs).size).toBe(topicSlugs.length);
  });

  it("resolves every version id a course points at, in both directions", () => {
    for (const course of COURSES) {
      expect(course.syllabusVersionIds.length, course.slug).toBeGreaterThan(0);
      for (const id of course.syllabusVersionIds) {
        const version = syllabusVersionById(id);
        expect(version, `${course.slug} → ${id}`).toBeDefined();
        expect(version?.courseSlugs).toContain(course.slug);
      }
    }
  });

  it("gives every selectable course at least six topics with content points", () => {
    for (const course of listSelectableCourses()) {
      expect(course.topics.length, course.slug).toBeGreaterThanOrEqual(6);
      for (const topic of course.topics) {
        expect(topic.title.length, topic.slug).toBeGreaterThan(0);
        expect(topic.summary.length, topic.slug).toBeGreaterThan(20);
        expect(topic.points.length, topic.slug).toBeGreaterThanOrEqual(3);
      }
      expect(topicSeedsForCourse(course.slug).length).toBe(course.topics.length);
    }
  });

  it("keeps every topic summary and point short and in Manan's own words", () => {
    for (const course of COURSES) {
      for (const topic of course.topics) {
        expect(topic.summary.length, topic.slug).toBeLessThanOrEqual(200);
        expect(topic.summary).not.toMatch(/\bNESA\b/);
        expect(topic.title).not.toMatch(/\bNESA\b/);
        for (const point of topic.points) {
          expect(point.text.length, point.code).toBeLessThanOrEqual(110);
          expect(point.text).not.toMatch(/\bNESA\b/);
        }
      }
    }
  });

  it("resolves HSC 2026 English and Mathematics to the 2017 documents", () => {
    for (const slug of [
      "english-standard",
      "english-advanced",
      "english-extension-1",
      "english-extension-2",
      "mathematics-standard-1",
      "mathematics-standard-2",
      "mathematics-advanced",
      "mathematics-extension-1",
      "mathematics-extension-2",
    ]) {
      const version = currentSyllabusForCourse(slug, 2026);
      expect(version?.year, slug).toBe(2017);
      expect(version?.status).toBe("superseded");
    }
  });

  it("moves the same courses to the 2024 documents for HSC 2027", () => {
    for (const slug of [
      "english-standard",
      "english-advanced",
      "english-extension-1",
      "mathematics-standard-2",
      "mathematics-advanced",
      "mathematics-extension-2",
    ]) {
      const version = currentSyllabusForCourse(slug, 2027);
      expect(version?.year, slug).toBe(2024);
      expect(version?.status).toBe("current");
    }
  });

  it("gives every selectable course a document for a 2027 cohort", () => {
    for (const course of listSelectableCourses()) {
      const version = currentSyllabusForCourse(course.slug, 2027);
      expect(version, course.slug).toBeDefined();
      if (version) {
        expect(syllabusVersionsForCourse(course.slug)).toContainEqual(version);
      }
    }
  });

  it("keeps Enterprise Computing and Software Engineering on separate documents", () => {
    const enterprise = currentSyllabusForCourse("enterprise-computing", 2027);
    const software = currentSyllabusForCourse("software-engineering", 2027);
    expect(enterprise).toBeDefined();
    expect(software).toBeDefined();
    expect(enterprise?.id).not.toBe(software?.id);
    expect(enterprise?.courseSlugs).toEqual(["enterprise-computing"]);
    expect(software?.courseSlugs).toEqual(["software-engineering"]);
  });

  it("gives Engineering Studies a current 2011 row and a future 2026 row", () => {
    const versions = syllabusVersionsForCourse("engineering-studies");
    expect(versions).toHaveLength(2);
    expect(versions.find((row) => row.year === 2011)?.status).toBe("current");
    expect(versions.find((row) => row.year === 2026)?.status).toBe("future");
    expect(currentSyllabusForCourse("engineering-studies", 2027)?.year).toBe(2011);
    expect(currentSyllabusForCourse("engineering-studies", 2029)?.year).toBe(2026);
  });

  it("maps each shared document to exactly two courses", () => {
    const shared = SYLLABUS_VERSIONS.filter((row) => row.courseSlugs.length === 2);
    expect(shared).toHaveLength(4);
    const ids = shared.map((row) => row.id).sort();
    expect(ids).toEqual([
      "english-extension-2017",
      "english-extension-2024",
      "mathematics-standard-2017",
      "mathematics-standard-2024",
    ]);
  });

  it("never starts a HSC year before its implementation year", () => {
    for (const row of SYLLABUS_VERSIONS) {
      expect(row.firstHscYear, row.id).toBeGreaterThanOrEqual(row.implementationYear);
      expect(row.checkedAt, row.id).toBe("2026-12-13");
      expect(row.sourceUrl, row.id).toMatch(/^https:\/\//);
    }
  });

  it("shows honest cohort support for courses that start later", () => {
    const chemistry = cohortSupport("chemistry", 2027);
    expect(chemistry.supported).toBe(false);
    expect(chemistry.availableFrom).toBe(2029);
    expect(chemistry.message).toContain("2029");

    const chemistry2029 = cohortSupport("chemistry", 2029);
    expect(chemistry2029.supported).toBe(true);

    const graphics = cohortSupport("graphics-and-multimedia-technology", 2030);
    expect(graphics.supported).toBe(false);
    expect(graphics.message).toContain("not available");

    const biology = cohortSupport("biology", 2028);
    expect(biology.supported).toBe(true);
  });

  it("builds a course seed with topics and the right document", () => {
    const seed = courseSeed("mathematics-advanced", 2026);
    expect(seed).not.toBeNull();
    expect(seed?.title).toBe("Mathematics Advanced");
    expect(seed?.nesaCode).toBe("15255");
    expect(seed?.syllabusVersionId).toBe("mathematics-advanced-2017");
    expect(seed?.topics.length).toBeGreaterThanOrEqual(6);
    expect(seed?.topics[0].contentPoints?.length).toBeGreaterThanOrEqual(3);
    expect(courseSeed("unknown-course", 2027)).toBeNull();
  });
});
