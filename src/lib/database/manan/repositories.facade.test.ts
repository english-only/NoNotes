// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fixedClock } from "@/utils/clock";
import {
  HostedAuthRequiredError,
  __resetActiveBackendForTests,
  setActiveBackendForTests,
  setHostedRepositoryForTests,
} from "@/lib/database/active-backend";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import type { Card, Course } from "@/lib/database/manan/schema";

import { getMananDatabase } from "./database";
import {
  addCards,
  addCourse,
  countCards,
  deleteAllData,
  findCourseByCode,
  getMeta,
  listCourses,
  setMeta,
} from "./repositories";

const T0 = 1_760_000_000_000;
const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
] as const;
const originalEnv: Record<string, string | undefined> = {};

function clearEnv() {
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
}

function restoreEnv() {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
}

function localCourseInput(code = "local-course") {
  return {
    code,
    title: "Local course",
    nesaCode: null,
    preliminaryCode: null,
    color: "moss",
    syllabusVersionId: null,
    topics: [],
  };
}

function makeHostedRepo() {
  const course: Course = {
    id: "course-hosted",
    code: "biology",
    title: "Biology",
    nesaCode: null,
    preliminaryCode: null,
    color: "moss",
    order: 0,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  };
  const cards = [
    {
      id: "card-1",
      courseId: "course-hosted",
      topicId: null,
      front: "Q",
      back: "A",
      sourceChunkIds: [],
      fsrs: {
        version: 1,
        due: T0,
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
      dueAt: T0,
      suspendedAt: null,
      createdAt: T0,
      updatedAt: T0,
      deletedAt: null,
    },
  ] as Card[];
  const listCourses = vi.fn(async () => [course]);
  const getCourse = vi.fn(async (id: string) => (id === course.id ? course : null));
  const findCourseByCode = vi.fn(async (code: string) =>
    code === course.code ? course : null,
  );
  const addCourse = vi.fn(async () => course);
  const listCards = vi.fn(async () => cards);
  const addCards = vi.fn(async () => cards);
  const setMeta = vi.fn(async () => {});
  const getMeta = vi.fn(async () => null);
  const deleteMeta = vi.fn(async () => {});
  const repository = {
    listCourses,
    getCourse,
    findCourseByCode,
    addCourse,
    listCards,
    addCards,
    setMeta,
    getMeta,
    deleteMeta,
  } as unknown as HostedRepositories;
  return {
    repository,
    course,
    cards,
    listCourses,
    getCourse,
    findCourseByCode,
    addCourse,
    listCards,
    addCards,
    setMeta,
    getMeta,
    deleteMeta,
  };
}

beforeEach(async () => {
  __resetActiveBackendForTests();
  clearEnv();
  await deleteAllData();
});

afterEach(async () => {
  __resetActiveBackendForTests();
  restoreEnv();
  await deleteAllData();
});

describe("repository facade", () => {
  it("uses local Dexie when Supabase is not configured", async () => {
    const course = await addCourse(localCourseInput(), fixedClock(T0));
    expect(course.code).toBe("local-course");
    expect(await listCourses()).toHaveLength(1);
    expect(await findCourseByCode("local-course")).toMatchObject({ id: course.id });

    await setMeta("local-key", { ok: true }, fixedClock(T0));
    expect(await getMeta("local-key")).toEqual({ ok: true });
    expect(await getMananDatabase().courses.count()).toBe(1);
  });

  it("dispatches representative reads and writes to an injected hosted repository", async () => {
    const hosted = makeHostedRepo();
    setHostedRepositoryForTests(hosted.repository);
    const clock = fixedClock(T0);

    expect(await listCourses()).toEqual([hosted.course]);
    expect(hosted.listCourses).toHaveBeenCalledTimes(1);
    expect(await findCourseByCode("biology")).toEqual(hosted.course);
    expect(hosted.listCourses).toHaveBeenCalledTimes(2);
    expect(await countCards("course-hosted")).toBe(1);
    expect(hosted.listCards).toHaveBeenCalledWith("course-hosted");

    const input = localCourseInput("biology");
    const added = await addCourse(input, clock);
    expect(added).toEqual(hosted.course);
    expect(hosted.addCourse).toHaveBeenCalledWith(input, undefined, clock);

    await addCards(
      [{ courseId: "course-hosted", front: "Q", back: "A" }],
      clock,
    );
    expect(hosted.addCards).toHaveBeenCalledTimes(1);
    await setMeta("theme", "dark", clock);
    expect(hosted.setMeta).toHaveBeenCalledWith("theme", "dark", clock);

    // Hosted dispatch never writes to the local Dexie store.
    expect(await getMananDatabase().courses.count()).toBe(0);
    expect(await getMananDatabase().cards.count()).toBe(0);
  });

  it("emits manan:data-changed after hosted writes but not after reads", async () => {
    const hosted = makeHostedRepo();
    setHostedRepositoryForTests(hosted.repository);
    const clock = fixedClock(T0);
    const events: Event[] = [];
    const listener = (event: Event) => events.push(event);
    window.addEventListener("manan:data-changed", listener);
    try {
      await listCourses();
      await getMeta("theme");
      expect(events).toHaveLength(0);

      await setMeta("theme", "dark", clock);
      expect(events).toHaveLength(1);
      await addCourse(localCourseInput("biology"), clock);
      expect(events).toHaveLength(2);
      await addCards([{ courseId: "course-hosted", front: "Q", back: "A" }], clock);
      expect(events).toHaveLength(3);
    } finally {
      window.removeEventListener("manan:data-changed", listener);
    }
  });

  it("does not emit data-changed for local-mode writes handled by Dexie liveQuery", async () => {
    const events: Event[] = [];
    const listener = (event: Event) => events.push(event);
    window.addEventListener("manan:data-changed", listener);
    try {
      await addCourse(localCourseInput(), fixedClock(T0));
      expect(events).toHaveLength(0);
    } finally {
      window.removeEventListener("manan:data-changed", listener);
    }
  });

  it("throws HostedAuthRequiredError instead of touching Dexie when hosted but signed out", async () => {
    const local = await addCourse(localCourseInput(), fixedClock(T0));
    setActiveBackendForTests({ kind: "unauthenticated" });

    await expect(listCourses()).rejects.toBeInstanceOf(HostedAuthRequiredError);
    await expect(listCourses()).rejects.toMatchObject({ code: "auth_required" });
    await expect(setMeta("x", 1, fixedClock(T0))).rejects.toMatchObject({
      code: "auth_required",
    });

    const db = getMananDatabase();
    expect(await db.courses.count()).toBe(1);
    expect(await db.courses.get(local.id)).toMatchObject({ code: "local-course" });
    expect(await db.meta.get("x")).toBeUndefined();
  });
});
