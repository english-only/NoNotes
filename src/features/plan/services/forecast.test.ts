import { describe, expect, it } from "vitest";

import type { Card, Course, PlanBlock, Topic } from "@/lib/database/manan/schema";
import {
  buildForecast,
  coveragePercent,
  reviewMinutesFor,
  suggestTopic,
  totalPlannedMinutes,
  totalReviewMinutes,
} from "./forecast";

const TODAY = "2026-03-10";

const course = (over: Partial<Course> = {}): Course => ({
  id: "c1",
  title: "Biology",
  code: "biology",
  nesaCode: null,
  preliminaryCode: null,
  color: "moss",
  order: 0,
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
  ...over,
});

const topic = (id: string, order: number, state: Topic["state"] = "untouched"): Topic => ({
  id,
  courseId: "c1",
  moduleId: null,
  title: `Topic ${id}`,
  summary: "",
  order,
  state,
  archivedAt: null,
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
});

const card = (dueAt: number): Card => ({
  id: `card-${dueAt}`,
  courseId: "c1",
  topicId: null,
  front: "Q",
  back: "A",
  sourceChunkIds: [],
  fsrs: {
    version: 1,
    due: dueAt,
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
  dueAt,
  suspendedAt: null,
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
});

const block = (over: Partial<PlanBlock>): PlanBlock => ({
  id: "b1",
  date: TODAY,
  kind: "review",
  courseId: null,
  topicId: null,
  minutes: 20,
  state: "planned",
  movedFrom: null,
  order: 0,
  createdAt: 0,
  updatedAt: 0,
  ...over,
});

describe("forecast maths", () => {
  it("counts 30 seconds a card and floors a non-empty day at one minute", () => {
    expect(reviewMinutesFor(0)).toBe(0);
    expect(reviewMinutesFor(1)).toBe(1);
    expect(reviewMinutesFor(120)).toBe(60);
  });

  it("drops archived and deleted topics from coverage", () => {
    const topics = [
      topic("a", 0, "studied"),
      topic("b", 1, "untouched"),
      { ...topic("c", 2), archivedAt: 1 },
    ];
    expect(coveragePercent(topics)).toBe(50);
  });

  it("suggests the lowest-coverage course and rotates through its topics", () => {
    const courses = [
      { course: course({ id: "c1", title: "Biology", order: 0 }), topics: [topic("t1", 0), topic("t2", 1)] },
      {
        course: course({ id: "c2", title: "Physics", order: 1 }),
        topics: [topic("p1", 0, "studied"), topic("p2", 1)],
      },
    ];
    const used = new Set<string>();
    const first = suggestTopic(courses, used);
    expect(first?.courseId).toBe("c1");
    expect(first?.topicId).toBe("t1");
    used.add(first!.topicId);
    const second = suggestTopic(courses, used);
    expect(second?.courseId).toBe("c1");
    expect(second?.topicId).toBe("t2");
  });
});

describe("buildForecast", () => {
  const start = new Date(`${TODAY}T00:00:00`).getTime();
  const day = 86_400_000;

  it("puts overdue and today cards on the first day and buckets the rest", () => {
    const forecast = buildForecast({
      start: TODAY,
      days: 3,
      cards: [card(start - 5 * day), card(start + 1000), card(start + day), card(start + 9 * day)],
      blocks: [],
      courses: [{ course: course(), topics: [topic("t1", 0), topic("t2", 1), topic("t3", 2)] }],
    });
    expect(forecast).toHaveLength(3);
    expect(forecast[0].dueCards).toBe(2);
    expect(forecast[1].dueCards).toBe(1);
    expect(forecast[2].dueCards).toBe(0);
    expect(forecast[0].reviewMinutes).toBe(1);
  });

  it("excludes skipped blocks from planned minutes and counts done ones", () => {
    const forecast = buildForecast({
      start: TODAY,
      days: 2,
      cards: [],
      blocks: [
        block({ id: "a", minutes: 30, state: "done" }),
        block({ id: "b", minutes: 40, state: "planned", order: 1 }),
        block({ id: "c", minutes: 60, state: "skipped", order: 2 }),
      ],
      courses: [],
    });
    expect(forecast[0].plannedMinutes).toBe(70);
    expect(forecast[0].doneMinutes).toBe(30);
    expect(totalPlannedMinutes(forecast)).toBe(70);
    expect(totalReviewMinutes(forecast)).toBe(0);
  });

  it("is deterministic and gives each day a different topic while one exists", () => {
    const courses = [
      {
        course: course(),
        topics: [topic("t1", 0), topic("t2", 1), topic("t3", 2)],
      },
    ];
    const build = () =>
      buildForecast({ start: TODAY, days: 3, cards: [], blocks: [], courses });
    expect(build()).toEqual(build());
    const forecast = build();
    expect(forecast.map((row) => row.suggested?.topicId)).toEqual(["t1", "t2", "t3"]);
  });
});
