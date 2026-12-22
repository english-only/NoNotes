import { describe, expect, it } from "vitest";

import {
  examUrgency,
  nextExam,
  nextExamForCourse,
  normalizeExamList,
  sortExams,
  upcomingExams,
  type ExamRecord,
} from "./exams";

function exam(id: string, date: string, courseId = "c1", title = "Paper"): ExamRecord {
  return { id, courseId, date, title, createdAt: 0 };
}

describe("exam ordering", () => {
  it("sorts by date then title", () => {
    expect(
      sortExams([exam("b", "2026-11-02"), exam("a", "2026-10-12"), exam("c", "2026-10-12", "c1", "A")]).map(
        (row) => row.id,
      ),
    ).toEqual(["c", "a", "b"]);
  });

  it("keeps only today and later", () => {
    const rows = [exam("past", "2026-01-01"), exam("today", "2026-06-01"), exam("next", "2026-07-01")];
    expect(upcomingExams(rows, "2026-06-01").map((row) => row.id)).toEqual([
      "today",
      "next",
    ]);
  });

  it("finds the nearest exam overall and per course", () => {
    const rows = [
      exam("a", "2026-08-01", "c1"),
      exam("b", "2026-07-01", "c2"),
      exam("c", "2026-06-15", "c1"),
    ];
    expect(nextExam(rows, "2026-06-01")?.id).toBe("c");
    expect(nextExamForCourse(rows, "c1", "2026-06-01")?.id).toBe("c");
    expect(nextExamForCourse(rows, "missing", "2026-06-01")).toBeNull();
  });

  it("marks an exam inside 14 days as soon", () => {
    expect(examUrgency(exam("a", "2026-06-14"), "2026-06-01")).toBe("soon");
    expect(examUrgency(exam("b", "2026-07-14"), "2026-06-01")).toBe("upcoming");
    expect(examUrgency(exam("c", "2026-05-01"), "2026-06-01")).toBe("past");
  });
});

describe("normalizeExamList", () => {
  it("drops rows that cannot be a date, or lack an id", () => {
    expect(
      normalizeExamList([
        { id: "a", courseId: "c", date: "2026-06-01", title: "Paper", createdAt: 1 },
        { id: "b", courseId: "c", date: "not-a-date" },
        { courseId: "c", date: "2026-06-02" },
        null,
      ]),
    ).toEqual([{ id: "a", courseId: "c", title: "Paper", date: "2026-06-01", createdAt: 1 }]);
  });

  it("returns an empty list for non-arrays", () => {
    expect(normalizeExamList("nope")).toEqual([]);
    expect(normalizeExamList(undefined)).toEqual([]);
  });
});
