import { describe, expect, it } from "vitest";

import type {
  Answer,
  Card,
  ContentPoint,
  Course,
  PlanBlock,
  Progress,
  ReviewLog,
  StudySession,
  Topic,
} from "@/lib/database/manan/schema";
import type { ExamRecord } from "@/lib/domain/exams";
import { dateKey } from "@/utils/dates";

import {
  buildMetrics,
  buildSummary,
  cardsReviewed,
  createEmptyInsightData,
  errorMix,
  errorTrend,
  examReadiness,
  markTrend,
  meanMark,
  METRIC_IDS,
  METRIC_META,
  planAdherence,
  questionsAnswered,
  retention,
  revisionCoverageMetric,
  studyStreak,
  syllabusCompletionMetric,
  timeStudied,
  type InsightData,
} from "./metrics";

const NOW = new Date(2026, 11, 13, 12, 0, 0).getTime();

function at(daysAgo: number, hour = 10): number {
  const date = new Date(NOW);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, 0, 0, 0);
  return date.getTime();
}

function keyFor(daysAgo: number): string {
  return dateKey(new Date(at(daysAgo)));
}

let seq = 0;
const id = (prefix: string) => `${prefix}-${(seq += 1)}`;

function course(title: string, idValue = id("course")): Course {
  return {
    id: idValue,
    title,
    code: title.toLowerCase().replace(/\s+/g, "-"),
    nesaCode: null,
    preliminaryCode: null,
    color: "indigo",
    order: 0,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
  };
}

function topic(
  courseId: string,
  state: Topic["state"] = "untouched",
  options: { archivedAt?: number | null; deletedAt?: number | null } = {},
): Topic {
  return {
    id: id("topic"),
    courseId,
    moduleId: null,
    title: "Topic",
    summary: "",
    order: 0,
    state,
    archivedAt: options.archivedAt ?? null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: options.deletedAt ?? null,
  };
}

function card(courseId: string): Card {
  return {
    id: id("card"),
    courseId,
    topicId: null,
    front: "Q",
    back: "A",
    sourceChunkIds: [],
    fsrs: {
      version: 1,
      due: NOW,
      stability: 0,
      difficulty: 0,
      elapsed_days: 0,
      scheduled_days: 0,
      reps: 0,
      lapses: 0,
      learning_steps: 0,
      state: 0,
      last_review: null,
    },
    dueAt: NOW,
    suspendedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
  };
}

function log(cardId: string, rating: ReviewLog["rating"], daysAgo: number): ReviewLog {
  return {
    id: id("log"),
    cardId,
    rating,
    reviewedAt: at(daysAgo),
    elapsedMs: 0,
    state: 0,
    stability: 0,
    difficulty: 0,
    due: at(daysAgo - 1),
    scheduled_days: 1,
    elapsed_days: 0,
    last_elapsed_days: 0,
    learning_steps: 0,
  };
}

function session(courseId: string | null, minutes: number, daysAgo: number): StudySession {
  return {
    id: id("session"),
    courseId,
    kind: "review",
    startedAt: at(daysAgo),
    endedAt: at(daysAgo) + minutes * 60_000,
    minutes,
    endedReason: "navigate",
  };
}

function answer(
  courseId: string,
  options: {
    markedBy?: Answer["markedBy"];
    awarded?: number | null;
    total?: number;
    daysAgo?: number;
    errorKinds?: Answer["errorKinds"];
  } = {},
): Answer {
  const createdAt = at(options.daysAgo ?? 0);
  return {
    id: id("answer"),
    questionId: "question",
    courseId,
    sessionId: null,
    attemptId: null,
    text: "An answer",
    wordCount: 2,
    seconds: 60,
    markedBy: options.markedBy ?? "self",
    markAwarded: options.awarded ?? 6,
    markTotal: options.total ?? 10,
    criterionMarks: [],
    feedback: null,
    errorKinds: options.errorKinds ?? [],
    isEstimate: false,
    rawResponseId: null,
    createdAt,
    updatedAt: createdAt,
  };
}

function block(courseId: string, state: PlanBlock["state"], daysAgo: number): PlanBlock {
  return {
    id: id("block"),
    date: keyFor(daysAgo),
    kind: "review",
    courseId,
    topicId: null,
    minutes: 30,
    state,
    movedFrom: null,
    order: 0,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function exam(courseId: string, daysAhead: number, title = "Trial HSC"): ExamRecord {
  return {
    id: id("exam"),
    courseId,
    title,
    date: keyFor(-daysAhead),
    createdAt: NOW,
  };
}

function point(moduleId = "module"): ContentPoint {
  return {
    id: id("point"),
    moduleId,
    code: "P-1",
    text: "A content point",
    order: 0,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function progress(courseId: string, contentPointId: string, covered: boolean): Progress {
  return {
    id: `${courseId}:${contentPointId}`,
    courseId,
    contentPointId,
    coveredAt: covered ? NOW : null,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function base(overrides: Partial<InsightData> = {}): InsightData {
  return { ...createEmptyInsightData(NOW), ...overrides };
}

describe("the closed list", () => {
  it("has exactly the thirteen metrics, in order", () => {
    expect(METRIC_IDS).toEqual([
      "time-studied",
      "cards-reviewed",
      "retention",
      "questions-answered",
      "mean-mark",
      "mark-trend",
      "revision-coverage",
      "syllabus-completion",
      "error-mix",
      "error-trend",
      "study-streak",
      "plan-adherence",
      "exam-readiness",
    ]);
    expect(METRIC_META.map((metric) => metric.label)).toEqual([
      "Time studied",
      "Cards reviewed",
      "Retention",
      "Questions answered",
      "Mean mark",
      "Mark trend",
      "Revision coverage",
      "Syllabus completion",
      "Error mix",
      "Error trend",
      "Study streak",
      "Plan adherence",
      "Exam readiness",
    ]);
    expect(new Set(METRIC_META.map((metric) => metric.group))).toEqual(
      new Set(["Study", "Mastery", "Assessment", "Plan"]),
    );
  });

  it("builds all thirteen from empty data with an honest empty state", () => {
    const metrics = buildMetrics(base(), 30);
    expect(metrics).toHaveLength(13);
    for (const metric of metrics) {
      expect(metric.enoughData).toBe(false);
    }
    expect(metrics[0].display).toBe("0 min");
    expect(metrics[2].display).toBe("—");
    expect(metrics[4].display).toBe("—");
    expect(metrics[12].empty).toMatch(/No exams yet/);
  });
});

describe("time studied", () => {
  it("sums whole minutes and draws one bar per local day", () => {
    const data = base({
      studySessions: [
        session("c1", 30, 0),
        session("c1", 20, 0),
        session("c1", 15, 0),
        session("c1", 10, 0),
        session("c1", 20, 3),
        session("c1", 40, 40),
      ],
    });
    const metric = timeStudied(data, 7);
    expect(metric.display).toBe("1 h 35 min");
    expect(metric.denominator).toBe("5 study sessions");
    expect(metric.series).toHaveLength(7);
    expect(metric.series.at(-1)?.value).toBe(75);
    expect(metric.enoughData).toBe(true);

    const month = timeStudied(data, 30);
    expect(month.display).toBe("1 h 35 min");
    expect(month.denominator).toBe("5 study sessions");
    expect(month.series).toHaveLength(30);
  });

  it("does not claim a chart under five sessions", () => {
    const data = base({ studySessions: [session("c1", 60, 0)] });
    expect(timeStudied(data, 7).enoughData).toBe(false);
  });
});

describe("cards reviewed", () => {
  it("counts ratings inside the window and groups them by day", () => {
    const data = base({
      cards: [card("c1")],
      reviewLogs: [
        log("card-1", 3, 0),
        log("card-1", 2, 0),
        log("card-1", 4, 1),
        log("card-1", 1, 2),
        log("card-1", 3, 3),
        log("card-1", 3, 40),
      ],
    });
    const metric = cardsReviewed(data, 30);
    expect(metric.display).toBe("5");
    expect(metric.series.reduce((sum, point) => sum + (point.value ?? 0), 0)).toBe(5);
    expect(metric.enoughData).toBe(true);
  });
});

describe("retention", () => {
  it("is Good or Easy over the last 30 days", () => {
    const data = base({
      cards: [card("c1")],
      reviewLogs: [log("card-1", 3, 0), log("card-1", 4, 1), log("card-1", 1, 2), log("card-1", 2, 3), log("card-1", 3, 4)],
    });
    const metric = retention(data);
    expect(metric.display).toBe("60%");
    expect(metric.denominator).toContain("5 reviews");
    expect(metric.denominator).toContain("3 Good or Easy");
    expect(metric.enoughData).toBe(true);
    expect(metric.note).toBe("Target 90%");
  });

  it("excludes reviews older than 30 days and says when it has too few", () => {
    const data = base({
      cards: [card("c1")],
      reviewLogs: [log("card-1", 3, 0), log("card-1", 4, 45)],
    });
    const metric = retention(data);
    expect(metric.display).toBe("100%");
    expect(metric.denominator).toContain("1 review");
    expect(metric.enoughData).toBe(false);
  });
});

describe("questions answered and mean mark", () => {
  it("counts only marked answers", () => {
    const data = base({
      answers: [
        answer("c1"),
        answer("c1", { markedBy: "ai" }),
        answer("c1"),
        answer("c1"),
        answer("c1"),
        answer("c1", { markedBy: "none", awarded: null }),
        answer("c1", { daysAgo: 40 }),
      ],
    });
    const metric = questionsAnswered(data, 30);
    expect(metric.display).toBe("5");
    expect(metric.enoughData).toBe(true);
  });

  it("averages the percentage of marked answers and ignores an empty total", () => {
    const data = base({
      answers: [
        answer("c1", { awarded: 8, total: 10 }),
        answer("c1", { awarded: 6, total: 10 }),
        answer("c1", { awarded: 5, total: 10 }),
        answer("c1", { awarded: 4, total: 10 }),
        answer("c1", { awarded: 7, total: 10 }),
        answer("c1", { awarded: null, total: 0, markedBy: "self" }),
      ],
    });
    const metric = meanMark(data, 30);
    expect(metric.display).toBe("60%");
    expect(metric.denominator).toBe("5 marked answers");
    expect(metric.enoughData).toBe(true);
  });
});

describe("mark trend", () => {
  it("reports the last ten against the ten before", () => {
    const answers = Array.from({ length: 20 }, (_, index) =>
      answer("c1", { awarded: 50 + index, total: 100, daysAgo: 20 - index }),
    );
    const metric = markTrend(base({ answers }));
    expect(metric.display).toBe("+10");
    expect(metric.enoughData).toBe(true);
    expect(metric.series[0].value).toBe(54.5);
    expect(metric.series[1].value).toBe(64.5);
  });

  it("needs twenty marked answers", () => {
    const answers = Array.from({ length: 19 }, (_, index) =>
      answer("c1", { awarded: 50 + index, total: 100 }),
    );
    const metric = markTrend(base({ answers }));
    expect(metric.enoughData).toBe(false);
    expect(metric.display).toBe("—");
    expect(metric.denominator).toBe("19 of 20 marked answers");
  });
});

describe("revision coverage and syllabus completion", () => {
  it("excludes archived and deleted topics from coverage", () => {
    const data = base({
      courses: [course("Chemistry", "c1")],
      topics: [
        topic("c1", "studied"),
        topic("c1", "revised"),
        topic("c1", "studied"),
        topic("c1", "untouched"),
        topic("c1", "untouched"),
        topic("c1", "studied", { archivedAt: NOW }),
        topic("c1", "studied", { deletedAt: NOW }),
      ],
    });
    const metric = revisionCoverageMetric(data);
    expect(metric.display).toBe("60%");
    expect(metric.denominator).toBe("3 of 5 topics studied");
    expect(metric.enoughData).toBe(true);
  });

  it("counts covered content points only for its own course", () => {
    const points = Array.from({ length: 10 }, () => point());
    const other = point();
    const rows = points.map((row, index) => progress("c1", row.id, index < 4));
    const data = base({
      courses: [course("Chemistry", "c1")],
      syllabusByCourse: {
        c1: { points, progress: [...rows, progress("c2", other.id, true)] },
      },
    });
    const metric = syllabusCompletionMetric(data);
    expect(metric.display).toBe("40%");
    expect(metric.denominator).toBe("4 of 10 content points covered");
    expect(metric.enoughData).toBe(true);
  });

  it("is zero-denominator safe", () => {
    const data = base({ courses: [course("Chemistry", "c1")], syllabusByCourse: { c1: { points: [], progress: [] } } });
    expect(syllabusCompletionMetric(data).display).toBe("—");
  });
});

describe("error mix and trend", () => {
  const tagged = (kinds: Answer["errorKinds"]): Answer => answer("c1", { errorKinds: kinds });

  it("counts per kind, shares against tagged answers, and keeps untagged separate", () => {
    const data = base({
      answers: [
        tagged(["missing-cause"]),
        tagged(["missing-cause"]),
        tagged(["structure"]),
        tagged(["no-evidence"]),
        tagged(["term-misuse"]),
        tagged([]),
      ],
    });
    const metric = errorMix(data, 30);
    expect(metric.display).toBe("2");
    expect(metric.note).toBe("most often: Missing cause");
    expect(metric.denominator).toBe("5 tags across 6 answers");
    expect(metric.enoughData).toBe(true);
    expect(metric.parts?.[0]).toMatchObject({ label: "Untagged answers", value: "1" });
  });

  it("reports the change in the top kind across the two halves of 30 days", () => {
    const data = base({
      answers: [
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 20 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 20 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 18 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 16 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 5 }),
        answer("c1", {
          errorKinds: ["structure", "structure", "structure"],
          daysAgo: 4,
        }),
      ],
    });
    const metric = errorTrend(data);
    expect(metric.display).toBe("-75 pts");
    expect(metric.note).toBe("the top error shrank");
    expect(metric.improving).toBe(true);
    expect(metric.denominator).toBe("Missing cause: 100% → 25%");
    expect(metric.enoughData).toBe(true);
  });

  it("says so when a half has no tags", () => {
    const data = base({
      answers: [
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 0 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 1 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 2 }),
      ],
    });
    expect(errorTrend(data).enoughData).toBe(false);
  });
});

describe("study streak", () => {
  it("counts back from today and reports the longest run", () => {
    const data = base({
      studySessions: [
        session("c1", 10, 0),
        session("c1", 10, 1),
        session("c1", 10, 2),
        session("c1", 10, 20),
        session("c1", 10, 21),
        session("c1", 10, 22),
        session("c1", 10, 23),
      ],
    });
    const metric = studyStreak(data);
    expect(metric.display).toBe("3 days");
    expect(metric.note).toBe("longest 4");
    expect(metric.enoughData).toBe(true);
    expect(metric.series).toHaveLength(84);
  });

  it("lets a streak survive until the end of today", () => {
    const data = base({
      studySessions: [session("c1", 10, 1), session("c1", 10, 2)],
    });
    expect(studyStreak(data).display).toBe("2 days");
  });

  it("breaks on a gap", () => {
    const data = base({
      studySessions: [session("c1", 10, 0), session("c1", 10, 2)],
    });
    expect(studyStreak(data).display).toBe("1 day");
  });
});

describe("plan adherence", () => {
  it("counts skipped blocks in the denominator and stays inside seven days", () => {
    const data = base({
      planBlocks: [
        block("c1", "done", 0),
        block("c1", "done", 1),
        block("c1", "done", 2),
        block("c1", "done", 3),
        block("c1", "skipped", 4),
        block("c1", "planned", 5),
        block("c1", "planned", 6),
        block("c1", "done", 8),
      ],
    });
    const metric = planAdherence(data);
    expect(metric.display).toBe("57%");
    expect(metric.denominator).toBe("4 of 7 planned blocks done");
    expect(metric.enoughData).toBe(true);
  });

  it("does not chart under five blocks", () => {
    const data = base({
      planBlocks: [block("c1", "done", 0), block("c1", "planned", 1)],
    });
    expect(planAdherence(data).enoughData).toBe(false);
    expect(planAdherence(data).display).toBe("50%");
  });
});

describe("exam readiness", () => {
  it("lists each upcoming exam with coverage, completion, marks and days", () => {
    const points = [point(), point(), point(), point()];
    const data = base({
      courses: [course("Chemistry", "c1")],
      topics: [topic("c1", "studied"), topic("c1", "untouched")],
      syllabusByCourse: {
        c1: {
          points,
          progress: [progress("c1", points[0].id, true), progress("c1", points[1].id, true)],
        },
      },
      answers: [answer("c1", { awarded: 8, total: 10 })],
      exams: [exam("c1", 5), exam("c1", 20, "Half-yearly")],
    });
    const metric = examReadiness(data);
    expect(metric.display).toBe("2");
    expect(metric.parts).toHaveLength(2);
    expect(metric.parts?.[0].value).toBe("5 days left");
    expect(metric.parts?.[0].detail).toContain("50% covered");
    expect(metric.parts?.[0].detail).toContain("50% syllabus");
    expect(metric.parts?.[0].detail).toContain("80% mean");
    expect(metric.enoughData).toBe(true);
  });

  it("ignores a past exam", () => {
    const data = base({ exams: [exam("c1", -2)] });
    expect(examReadiness(data).enoughData).toBe(false);
  });
});

describe("edge periods and orphan data", () => {
  it("builds the closed list for the all-time window", () => {
    const metrics = buildMetrics(base(), "all");
    expect(metrics).toHaveLength(13);
    expect(metrics[0].window).toContain("All time");
    expect(metrics[0].series).toHaveLength(90);
  });

  it("has no previous mean when only one answer is marked", () => {
    const metric = markTrend(
      base({ answers: [answer("c1", { awarded: 6, total: 10 })] }),
    );
    expect(metric.enoughData).toBe(false);
    expect(metric.display).toBe("—");
    expect(metric.series[0].value).toBeNull();
    expect(metric.series[1].value).toBe(60);
  });

  it("handles a course with no topics and no syllabus document", () => {
    const data = base({ courses: [course("Empty", "c-empty")] });
    const coverage = revisionCoverageMetric(data);
    expect(coverage.display).toBe("—");
    expect(coverage.series[0].value).toBeNull();
    expect(coverage.parts?.[0].value).toBe("—");

    const completion = syllabusCompletionMetric(data);
    expect(completion.display).toBe("—");
    expect(completion.series).toHaveLength(0);
  });

  it("reports an empty mean when no answer has a valid total", () => {
    const metric = meanMark(
      base({ answers: [answer("c1", { awarded: null, total: 0, markedBy: "self" })] }),
      30,
    );
    expect(metric.display).toBe("—");
    expect(metric.denominator).toBe("0 marked answers");
    expect(metric.series.every((point) => point.value === null)).toBe(true);
  });

  it("uses the singular denominator for one answer", () => {
    const metric = questionsAnswered(
      base({ answers: [answer("c1")] }),
      30,
    );
    expect(metric.denominator).toBe("1 marked answer");
    expect(metric.enoughData).toBe(false);
  });

  it("describes an exam with no course, syllabus or marks", () => {
    const metric = examReadiness(base({ exams: [exam("missing", 1)] }));
    expect(metric.parts?.[0].value).toBe("1 day left");
    expect(metric.parts?.[0].detail).toBe("0% covered · no syllabus · no marks");
    expect(metric.parts?.[0].label).toBe("Trial HSC");
  });

  it("says there are no tags when the window has no error kinds", () => {
    const metric = errorTrend(base({ answers: [answer("c1")] }));
    expect(metric.denominator).toBe("No tagged answers");
    expect(metric.display).toBe("—");
    expect(metric.note).toBeUndefined();
  });

  it("shows no winner when answers carry no error tags", () => {
    const metric = errorMix(base({ answers: [answer("c1"), answer("c1")] }), 30);
    expect(metric.display).toBe("—");
    expect(metric.note).toBeUndefined();
    expect(metric.denominator).toBe("0 tags across 2 answers");
    expect(metric.parts?.[0].value).toBe("2");
    expect(metric.series[0].detail).toBe("no tags");
  });

  it("says when the top error share did not change", () => {
    const data = base({
      answers: [
        answer("c1", { errorKinds: ["structure"], daysAgo: 20 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 19 }),
        answer("c1", { errorKinds: ["structure"], daysAgo: 3 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 2 }),
      ],
    });
    const metric = errorTrend(data);
    expect(metric.note).toBe("no change");
    expect(metric.display).toBe("0 pts");
    expect(metric.improving).toBe(false);
  });

  it("says when the top error grew across the two halves", () => {
    const data = base({
      answers: [
        answer("c1", { errorKinds: ["structure"], daysAgo: 20 }),
        answer("c1", { errorKinds: ["missing-cause"], daysAgo: 19 }),
        answer("c1", { errorKinds: ["structure"], daysAgo: 4 }),
        answer("c1", { errorKinds: ["structure"], daysAgo: 3 }),
        answer("c1", { errorKinds: ["structure"], daysAgo: 2 }),
      ],
    });
    const metric = errorTrend(data);
    expect(metric.note).toBe("the top error grew");
    expect(metric.improving).toBe(false);
  });

  it("summarises empty study data without dividing by zero", () => {
    const summary = buildSummary(base());
    expect(summary.minutesDisplay).toBe("0 min");
    expect(summary.reviews).toBe(0);
    expect(summary.marksDisplay).toBe("—");
    expect(summary.retentionDisplay).toBe("—");
  });
});

describe("scope and summary", () => {
  it("filters by course, joining review logs through cards", () => {
    const chemistry = course("Chemistry", "c1");
    const physics = course("Physics", "c2");
    const chemistryCard = card("c1");
    const physicsCard = card("c2");
    const data = base({
      courseFilter: "c1",
      courses: [chemistry, physics],
      cards: [chemistryCard, physicsCard],
      reviewLogs: [log(chemistryCard.id, 3, 0), log(physicsCard.id, 3, 0)],
      studySessions: [session("c1", 30, 0), session("c2", 60, 0)],
      topics: [topic("c1", "studied"), topic("c2", "untouched")],
    });
    expect(cardsReviewed(data, 30).display).toBe("1");
    expect(timeStudied(data, 30).display).toBe("30 min");
    expect(revisionCoverageMetric(data).display).toBe("100%");
  });

  it("summarises seven days of minutes, all reviews, retention and recent marks", () => {
    const data = base({
      cards: [card("c1")],
      studySessions: [session("c1", 30, 0), session("c1", 45, 2), session("c1", 60, 12)],
      reviewLogs: [log("card-1", 3, 0), log("card-1", 4, 1), log("card-1", 1, 2)],
      answers: [answer("c1", { awarded: 8, total: 10 }), answer("c1", { awarded: 6, total: 10 })],
    });
    const summary = buildSummary(data);
    expect(summary.minutes).toBe(75);
    expect(summary.minutesDisplay).toBe("1 h 15 min");
    expect(summary.reviews).toBe(3);
    expect(summary.retentionDisplay).toBe("67%");
    expect(summary.marksDisplay).toBe("70%");
    expect(summary.streak).toBeGreaterThanOrEqual(1);
  });
});
