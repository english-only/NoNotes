import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import {
  addCards,
  addCourse,
  addPlanBlocks,
  createNote,
  deleteAllData,
  listSyllabusForCourse,
  listTopics,
  recordStudySession,
  setTopicState,
} from "@/lib/database/manan/repositories";
import { addExam } from "@/lib/domain/exams";

import { loadInsightData } from "./load";

const NOW = new Date(2026, 4, 20, 12, 0, 0).getTime();

beforeEach(async () => {
  await deleteAllData();
});

describe("loadInsightData", () => {
  it("assembles courses, review history and study minutes from the database", async () => {
    const course = await addCourse({
      code: "biology",
      title: "Biology",
      nesaCode: null,
      preliminaryCode: null,
      color: "moss",
      syllabusVersionId: "test-version",
      topics: [
        {
          title: "Cells",
          summary: "",
          moduleTitle: "Module 1",
          contentPoints: [{ code: "B1", text: "Cell theory" }],
        },
        { title: "Genetics", summary: "", moduleTitle: "Module 1" },
      ],
    });
    const topics = await listTopics(course.id);
    await setTopicState(topics[0].id, "studied");

    await addCards([
      { courseId: course.id, front: "Q1", back: "A1" },
      { courseId: course.id, front: "Q2", back: "A2" },
    ]);
    await createNote({ courseId: course.id, title: "Cells", text: "A note." });
    await recordStudySession({
      courseId: course.id,
      kind: "review",
      startedAt: NOW - 10 * 60_000,
      endedAt: NOW,
      minutes: 10,
      endedReason: "navigate",
    });
    await addPlanBlocks([
      { date: "2026-05-20", kind: "review", courseId: course.id, minutes: 30 },
    ]);
    await addExam({ courseId: course.id, title: "Trial HSC", date: "2027-06-01" });

    const data = await loadInsightData({ now: NOW });
    expect(data.courses).toHaveLength(1);
    expect(data.topics).toHaveLength(2);
    expect(data.cards.filter((card) => card.courseId === course.id)).toHaveLength(2);
    expect(data.studySessions.reduce((sum, row) => sum + row.minutes, 0)).toBe(10);
    expect(data.notes).toHaveLength(1);
    expect(data.exams).toHaveLength(1);
    expect(data.planBlocks).toHaveLength(1);
    expect(data.now).toBe(NOW);

    const syllabus = await listSyllabusForCourse(course.id);
    expect(syllabus.points.length).toBeGreaterThan(0);
    expect(data.syllabusByCourse[course.id]?.points.length).toBe(syllabus.points.length);
  });

  it("returns an empty snapshot on an empty database and records the filter", async () => {
    const data = await loadInsightData({ now: NOW, courseId: "missing" });
    expect(data.courseFilter).toBe("missing");
    expect(data.courses).toHaveLength(0);
    expect(data.cards).toHaveLength(0);
    expect(data.studySessions).toHaveLength(0);
    expect(data.syllabusByCourse).toEqual({});
  });
});
