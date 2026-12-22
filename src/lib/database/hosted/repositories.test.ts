import { describe, expect, it } from "vitest";

import { fixedClock } from "@/utils/clock";
import type { Card, CardFsrsState } from "@/lib/database/manan/schema";

import {
  createHostedRepositories,
  HostedRepositoryError,
  scheduleHostedReview,
  type HostedQueryResult,
  type SupabaseLike,
} from "./repositories";

// ── In-memory fake Supabase client ───────────────────────────────────────

type Row = Record<string, unknown>;
type QueryOp = "select" | "insert" | "upsert" | "update" | "delete";

type Filter =
  | { type: "eq" | "is" | "gte" | "lte"; column: string; value: unknown }
  | { type: "in"; column: string; value: unknown[] };

type RecordedCall = {
  table: string;
  op: QueryOp;
  columns?: string;
  selectOptions?: unknown;
  values?: unknown;
  filters: Filter[];
  orderBy: Array<{ column: string; ascending: boolean }>;
  limit?: number;
  single?: "maybe" | "single";
};

type Failure = {
  table?: string;
  op?: QueryOp;
  error: { code?: string; message?: string };
  reject?: Error;
  once?: boolean;
};

function clone<T>(value: T): T {
  if (value === undefined) return value;
  return JSON.parse(JSON.stringify(value)) as T;
}

class FakeQuery {
  op: QueryOp = "select";
  columns?: string;
  selectOptions?: unknown;
  values?: unknown;
  onConflict?: string;
  filters: Filter[] = [];
  orderBy: Array<{ column: string; ascending: boolean }> = [];
  limitCount?: number;
  singleMode?: "maybe" | "single";
  returning = false;
  private promise?: Promise<HostedQueryResult>;

  constructor(
    readonly state: FakeSupabase,
    readonly table: string,
  ) {}

  select(columns?: string, options?: unknown): this {
    this.columns = columns;
    this.selectOptions = options;
    if (
      this.op === "insert" ||
      this.op === "upsert" ||
      this.op === "update" ||
      this.op === "delete"
    ) {
      this.returning = true;
    }
    return this;
  }

  insert(values: unknown): this {
    this.op = "insert";
    this.values = values;
    return this;
  }

  upsert(values: unknown, options?: { onConflict?: string }): this {
    this.op = "upsert";
    this.values = values;
    this.onConflict = options?.onConflict;
    return this;
  }

  update(values: unknown): this {
    this.op = "update";
    this.values = values;
    return this;
  }

  delete(): this {
    this.op = "delete";
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ type: "eq", column, value });
    return this;
  }

  is(column: string, value: unknown): this {
    this.filters.push({ type: "is", column, value });
    return this;
  }

  in(column: string, value: unknown[]): this {
    this.filters.push({ type: "in", column, value: value as unknown[] });
    return this;
  }

  gte(column: string, value: unknown): this {
    this.filters.push({ type: "gte", column, value });
    return this;
  }

  lte(column: string, value: unknown): this {
    this.filters.push({ type: "lte", column, value });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.orderBy.push({ column, ascending: options?.ascending !== false });
    return this;
  }

  limit(count: number): this {
    this.limitCount = count;
    return this;
  }

  maybeSingle(): this {
    this.singleMode = "maybe";
    return this;
  }

  single(): this {
    this.singleMode = "single";
    return this;
  }

  then<TResult1 = HostedQueryResult, TResult2 = never>(
    onfulfilled?:
      | ((value: HostedQueryResult) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    if (!this.promise) {
      this.promise = Promise.resolve().then(() => this.state.execute(this));
    }
    return this.promise.then(onfulfilled, onrejected);
  }
}

function matchesFilter(row: Row, filter: Filter): boolean {
  const value = row[filter.column];
  switch (filter.type) {
    case "eq":
      return value === filter.value;
    case "is":
      return value === filter.value;
    case "in":
      return filter.value.includes(value);
    case "gte":
      if (value === null || value === undefined) return false;
      return (value as string | number) >= (filter.value as string | number);
    case "lte":
      if (value === null || value === undefined) return false;
      return (value as string | number) <= (filter.value as string | number);
  }
}

function matchesFilters(row: Row, filters: Filter[]): boolean {
  return filters.every((filter) => matchesFilter(row, filter));
}

class FakeSupabase {
  tables = new Map<string, Row[]>();
  calls: RecordedCall[] = [];
  rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  failures: Failure[] = [];
  rpcHandler?: (
    fn: string,
    args: Record<string, unknown>,
  ) => HostedQueryResult | Promise<HostedQueryResult>;

  seed(table: string, rows: Row[]): void {
    const existing = this.tables.get(table) ?? [];
    const next = rows.map((row) => clone(row));
    this.tables.set(table, [...existing, ...next]);
  }

  setRows(table: string, rows: Row[]): void {
    this.tables.set(table, rows.map((row) => clone(row)));
  }

  rows(table: string): Row[] {
    return this.tables.get(table) ?? [];
  }

  callsFor(table: string, op?: QueryOp): RecordedCall[] {
    return this.calls.filter(
      (call) => call.table === table && (!op || call.op === op),
    );
  }

  failNext(failure: Failure): void {
    this.failures.push(failure);
  }

  from(table: string): FakeQuery {
    return new FakeQuery(this, table);
  }

  async rpc(
    fn: string,
    args: Record<string, unknown> = {},
  ): Promise<HostedQueryResult> {
    this.rpcCalls.push({ fn, args: clone(args) });
    if (this.rpcHandler) {
      return this.rpcHandler(fn, args);
    }
    return {
      data: {
        applied: true,
        duplicate: false,
        log_id: args.p_log_id,
        card_id: args.p_card_id,
      },
      error: null,
    };
  }

  async execute(query: FakeQuery): Promise<HostedQueryResult> {
    const call: RecordedCall = {
      table: query.table,
      op: query.op,
      columns: query.columns,
      selectOptions: query.selectOptions,
      values: clone(query.values),
      filters: clone(query.filters),
      orderBy: clone(query.orderBy),
      limit: query.limitCount,
      single: query.singleMode,
    };
    this.calls.push(call);

    const failureIndex = this.failures.findIndex(
      (failure) =>
        (!failure.table || failure.table === query.table) &&
        (!failure.op || failure.op === query.op),
    );
    if (failureIndex >= 0) {
      const failure = this.failures[failureIndex];
      if (failure.once !== false) this.failures.splice(failureIndex, 1);
      if (failure.reject) throw failure.reject;
      return { data: null, error: failure.error };
    }

    const rows = this.tables.get(query.table) ?? [];
    if (query.op === "select") {
      let result = rows.filter((row) => matchesFilters(row, query.filters));
      if (query.orderBy.length) {
        result = result.slice().sort((a, b) => {
          for (const order of query.orderBy) {
            const av = a[order.column];
            const bv = b[order.column];
            if (av === bv) continue;
            if (av === null || av === undefined) return 1;
            if (bv === null || bv === undefined) return -1;
            const cmp =
              typeof av === "string" && typeof bv === "string"
                ? av.localeCompare(bv)
                : Number(av) - Number(bv);
            if (cmp !== 0) return order.ascending ? cmp : -cmp;
          }
          return 0;
        });
      }
      if (query.limitCount !== undefined) result = result.slice(0, query.limitCount);
      const count = result.length;
      const cloned = result.map((row) => clone(row));
      let data: unknown = cloned;
      if (query.singleMode === "maybe" || query.singleMode === "single") {
        data = cloned.length ? cloned[0] : null;
      }
      return {
        data: data as HostedQueryResult["data"],
        error: null,
        count:
          query.selectOptions &&
          typeof query.selectOptions === "object" &&
          (query.selectOptions as { count?: string }).count === "exact"
            ? count
            : undefined,
      };
    }

    if (query.op === "insert") {
      const incoming = Array.isArray(query.values)
        ? (query.values as Row[])
        : [query.values as Row];
      const inserted = incoming.map((row) => clone(row));
      rows.push(...inserted);
      this.tables.set(query.table, rows);
      const data = query.returning
        ? query.singleMode === "maybe" || query.singleMode === "single"
          ? inserted[0] ?? null
          : inserted
        : null;
      return { data: data as HostedQueryResult["data"], error: null };
    }

    if (query.op === "upsert") {
      const incoming = Array.isArray(query.values)
        ? (query.values as Row[])
        : [query.values as Row];
      const conflictColumns = (query.onConflict ?? "")
        .split(",")
        .map((column) => column.trim())
        .filter(Boolean);
      const upserted: Row[] = [];
      for (const incomingRow of incoming) {
        let existingIndex = -1;
        if (conflictColumns.length) {
          existingIndex = rows.findIndex((row) =>
            conflictColumns.every((column) => row[column] === incomingRow[column]),
          );
        }
        if (existingIndex >= 0) {
          rows[existingIndex] = { ...rows[existingIndex], ...clone(incomingRow) };
          upserted.push(rows[existingIndex]);
        } else {
          const nextRow = clone(incomingRow);
          rows.push(nextRow);
          upserted.push(nextRow);
        }
      }
      this.tables.set(query.table, rows);
      const data = query.returning
        ? query.singleMode === "maybe" || query.singleMode === "single"
          ? upserted[0] ?? null
          : upserted
        : null;
      return { data: data as HostedQueryResult["data"], error: null };
    }

    if (query.op === "update") {
      const patch = query.values as Row;
      const updated: Row[] = [];
      for (let index = 0; index < rows.length; index += 1) {
        if (!matchesFilters(rows[index], query.filters)) continue;
        rows[index] = { ...rows[index], ...clone(patch) };
        updated.push(rows[index]);
      }
      this.tables.set(query.table, rows);
      const data = query.returning
        ? query.singleMode === "maybe" || query.singleMode === "single"
          ? updated[0] ?? null
          : updated
        : null;
      return { data: data as HostedQueryResult["data"], error: null };
    }

    // delete
    const removed: Row[] = [];
    const remaining: Row[] = [];
    for (const row of rows) {
      if (matchesFilters(row, query.filters)) removed.push(row);
      else remaining.push(row);
    }
    this.tables.set(query.table, remaining);
    const data = query.returning
      ? query.singleMode === "maybe" || query.singleMode === "single"
        ? removed[0] ?? null
        : removed
      : null;
    return { data: data as HostedQueryResult["data"], error: null };
  }
}

function makeRepo(userId = "user-1") {
  const fake = new FakeSupabase();
  const repo = createHostedRepositories(
    fake as unknown as SupabaseLike,
    userId,
  );
  return { fake, repo };
}

const T0 = Date.parse("2026-03-01T00:00:00.000Z");
const ISO0 = "2026-03-01T00:00:00.000Z";
const ISO1 = "2026-03-02T00:00:00.000Z";

const COURSE_ROW = {
  id: "course-1",
  slug: "biology",
  title: "Biology",
  description: null,
  nesa_code: "11000",
  preliminary_code: null,
  kla: "Science",
  selectable: true,
  colour: "moss",
  sort_order: 1,
  is_active: true,
  created_at: ISO0,
  updated_at: ISO1,
};

const CARD_ROW = {
  id: "card-1",
  user_id: "user-1",
  note_id: null,
  topic_id: null,
  content: {
    courseId: "course-1",
    front: "What is a cell?",
    back: "The basic unit of life.",
    sourceChunkIds: [],
    suspendedAt: null,
  },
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
  due: ISO0,
  created_at: ISO0,
  updated_at: ISO0,
  deleted_at: null,
};

// ── Tests ────────────────────────────────────────────────────────────────

describe("hosted repositories — setup and settings", () => {
  it("validates client and user id", () => {
    expect(() =>
      createHostedRepositories(null as unknown as SupabaseLike, "u1"),
    ).toThrow(HostedRepositoryError);
    const fake = new FakeSupabase();
    expect(() =>
      createHostedRepositories(fake as unknown as SupabaseLike, "  "),
    ).toThrow(/verified user id/i);
  });

  it("reads, writes and deletes meta keys in user_settings with user_id filters", async () => {
    const { fake, repo } = makeRepo();
    expect(await repo.getMeta("theme")).toBeNull();

    await repo.setMeta("theme", { mode: "dark" }, fixedClock(T0));
    const stored = fake.rows("user_settings");
    expect(stored).toHaveLength(1);
    expect(stored[0].user_id).toBe("user-1");
    expect(stored[0].settings).toEqual({ theme: { mode: "dark" } });
    expect(stored[0].updated_at).toBe(ISO0);
    expect(fake.callsFor("user_settings", "upsert")[0].values).toMatchObject({
      user_id: "user-1",
    });

    expect(await repo.getMeta<{ mode: string }>("theme")).toEqual({ mode: "dark" });

    await repo.setMeta("goal", 45, fixedClock(T0));
    expect(fake.rows("user_settings")[0].settings).toEqual({
      theme: { mode: "dark" },
      goal: 45,
    });

    await repo.deleteMeta("theme", fixedClock(T0));
    expect(await repo.getMeta("theme")).toBeNull();
    expect(await repo.getMeta("goal")).toBe(45);
    const selectCall = fake.callsFor("user_settings", "select")[0];
    expect(selectCall.filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });
  });

  it("loads and saves the profile with ISO/epoch mapping and partial patches", async () => {
    const { fake, repo } = makeRepo();
    expect(await repo.getProfile()).toBeNull();
    fake.seed("profiles", [
      {
        user_id: "user-1",
        display_name: "Ada",
        cohort: "2027",
        guardian_consent: true,
        guardian_email: "guardian@example.com",
        created_at: ISO0,
        updated_at: ISO0,
      },
    ]);
    const profile = await repo.getProfile();
    expect(profile).toMatchObject({
      displayName: "Ada",
      cohort: "2027",
      guardianConsent: true,
      guardianEmail: "guardian@example.com",
      createdAt: T0,
      updatedAt: T0,
    });

    const saved = await repo.saveProfile({ displayName: "Grace" }, fixedClock(T0 + 1000));
    expect(saved.displayName).toBe("Grace");
    expect(saved.cohort).toBe("2027");
    expect(saved.updatedAt).toBe(T0 + 1000);
    const upsert = fake.callsFor("profiles", "upsert")[0];
    expect(upsert.values).toMatchObject({
      user_id: "user-1",
      display_name: "Grace",
      cohort: "2027",
      guardian_consent: true,
    });
  });
});

describe("hosted repositories — courses and syllabus", () => {
  it("lists enrolled courses with catalog fields and per-user context overrides", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("courses", [COURSE_ROW]);
    fake.seed("user_course_context", [
      {
        id: "ctx-1",
        user_id: "user-1",
        course_id: "course-1",
        syllabus_version_id: null,
        cohort: "2027",
        settings: { title: "Biology (HSC)" },
        created_at: ISO0,
        updated_at: ISO0,
      },
      {
        id: "ctx-2",
        user_id: "other-user",
        course_id: "course-1",
        syllabus_version_id: null,
        cohort: null,
        settings: { title: "Stolen" },
        created_at: ISO0,
        updated_at: ISO0,
      },
    ]);
    const courses = await repo.listCourses();
    expect(courses).toHaveLength(1);
    expect(courses[0]).toMatchObject({
      id: "course-1",
      title: "Biology (HSC)",
      code: "biology",
      nesaCode: "11000",
      color: "moss",
      order: 1,
      createdAt: T0,
      updatedAt: T0 + 86_400_000,
      deletedAt: null,
    });
    expect(fake.callsFor("user_course_context", "select")[0].filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });

    const single = await repo.getCourse("course-1");
    expect(single?.title).toBe("Biology");
    expect(await repo.getCourse("missing")).toBeNull();
  });

  it("enrols a catalogue course and stores cohort/syllabus on user_course_context", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("courses", [COURSE_ROW]);
    const course = await repo.addCourse(
      { code: "biology", title: "Biology", nesaCode: null, preliminaryCode: null, color: "moss" },
      { cohortYear: 2027, syllabusVersionId: "sv-1" },
      fixedClock(T0),
    );
    expect(course.id).toBe("course-1");
    const context = fake.rows("user_course_context")[0];
    expect(context).toMatchObject({
      user_id: "user-1",
      course_id: "course-1",
      cohort: "2027",
      syllabus_version_id: "sv-1",
    });
    const upsert = fake.callsFor("user_course_context", "upsert")[0];
    expect(upsert.values).toMatchObject({ user_id: "user-1" });

    await expect(
      repo.addCourse({ code: "missing", title: "Nope" }, {}, fixedClock(T0)),
    ).rejects.toMatchObject({ code: "not_found", table: "courses" });
  });

  it("updates course overrides and deletes a course only inside the caller's rows", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("user_course_context", [
      {
        id: "ctx-1",
        user_id: "user-1",
        course_id: "course-1",
        syllabus_version_id: null,
        cohort: null,
        settings: { color: "moss" },
        created_at: ISO0,
        updated_at: ISO0,
      },
      {
        id: "ctx-other",
        user_id: "user-2",
        course_id: "course-1",
        syllabus_version_id: null,
        cohort: null,
        settings: {},
        created_at: ISO0,
        updated_at: ISO0,
      },
    ]);
    await repo.updateCourse("course-1", { title: "Bio", color: "indigo" }, fixedClock(T0));
    expect(fake.rows("user_course_context")[0].settings).toEqual({
      color: "indigo",
      title: "Bio",
    });
    expect(fake.rows("user_course_context")[1].settings).toEqual({});
    const update = fake.callsFor("user_course_context", "update")[0];
    expect(update.filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });

    fake.rpcHandler = () => ({
      data: {
        contextsDeleted: 1,
        notes: 0,
        sources: 0,
        papers: 0,
        questions: 0,
        cards: 0,
      },
      error: null,
    });
    await repo.deleteCourse("course-1", { keepLibrary: true }, fixedClock(T0));
    expect(fake.callsFor("user_course_context", "delete")).toHaveLength(0);
    expect(fake.callsFor("notes", "update")).toHaveLength(0);
    expect(fake.rpcCalls).toEqual([
      {
        fn: "delete_course_atomic",
        args: {
          p_user_id: "user-1",
          p_course_id: "course-1",
          p_keep_library: true,
          p_now: ISO0,
        },
      },
    ]);
  });

  it("delegates course soft-delete to delete_course_atomic without direct table writes", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("notes", [
      { id: "n1", user_id: "user-1", course_id: "course-1", deleted_at: null, updated_at: ISO0 },
      { id: "n2", user_id: "user-1", course_id: "course-2", deleted_at: null, updated_at: ISO0 },
    ]);
    fake.rpcHandler = () => ({
      data: {
        contextsDeleted: 1,
        notes: 1,
        sources: 0,
        papers: 1,
        questions: 1,
        cards: 1,
      },
      error: null,
    });
    await repo.deleteCourse("course-1", {}, fixedClock(T0));
    expect(fake.rpcCalls).toEqual([
      {
        fn: "delete_course_atomic",
        args: {
          p_user_id: "user-1",
          p_course_id: "course-1",
          p_keep_library: false,
          p_now: ISO0,
        },
      },
    ]);
    expect(
      fake.calls.filter((entry) =>
        [
          "user_course_context",
          "notes",
          "sources",
          "papers",
          "questions",
          "cards",
        ].includes(entry.table),
      ),
    ).toHaveLength(0);
    expect(fake.rows("notes").find((row) => row.id === "n1")?.deleted_at).toBeNull();

    fake.rpcHandler = () => ({
      data: null,
      error: { code: "42501", message: "permission denied for function delete_course_atomic" },
    });
    await expect(
      repo.deleteCourse("course-1", {}, fixedClock(T0)),
    ).rejects.toMatchObject({
      code: "rpc_failed",
      table: "user_course_context",
    });
  });

  it("maps syllabus modules, content points and progress, honouring cohort year", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("course_syllabus", [
      { id: "cs1", course_id: "course-1", syllabus_version_id: "sv-1", is_primary: true, created_at: ISO0 },
    ]);
    fake.seed("syllabus_versions", [
      {
        id: "sv-1", code: "bio", title: "Biology", course_slugs: ["biology"], year: 2017,
        implementation_year: 2018, implementation_note: null, first_hsc_year: 2019,
        last_hsc_year: null, status: "current", source_url: "https://example.com",
        checked_at: "2026-01-01", is_derived: false, created_at: ISO0, updated_at: ISO0,
      },
    ]);
    fake.seed("syllabus_modules", [
      { id: "m1", syllabus_version_id: "sv-1", code: "M1", title: "Cells", sort_order: 1, created_at: ISO0, updated_at: ISO0 },
    ]);
    fake.seed("topics", [
      { id: "t1", syllabus_module_id: "m1", code: "T1", title: "Cell theory", sort_order: 1, created_at: ISO0, updated_at: ISO0 },
    ]);
    fake.seed("content_points", [
      { id: "cp1", topic_id: "t1", code: "CP1", statement: "Describe cells", sort_order: 1, created_at: ISO0, updated_at: ISO0 },
    ]);
    fake.seed("progress", [
      {
        id: "p1", user_id: "user-1", course_id: "course-1", content_point_id: "cp1",
        state: "covered", mastery: 1, last_reviewed_at: ISO0, created_at: ISO0, updated_at: ISO0,
      },
      {
        id: "p2", user_id: "user-2", course_id: "course-1", content_point_id: "cp1",
        state: "covered", mastery: 1, last_reviewed_at: ISO0, created_at: ISO0, updated_at: ISO0,
      },
    ]);
    const syllabus = await repo.listSyllabusForCourse("course-1", 2027);
    expect(syllabus.modules).toHaveLength(1);
    expect(syllabus.modules[0]).toMatchObject({ id: "m1", order: 1 });
    expect(syllabus.points).toHaveLength(1);
    expect(syllabus.points[0]).toMatchObject({
      id: "cp1",
      moduleId: "m1",
      text: "Describe cells",
    });
    expect(syllabus.progress).toHaveLength(1);
    expect(syllabus.progress[0].coveredAt).toBe(T0);

    const topics = await repo.listTopics("course-1");
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({ id: "t1", title: "Cell theory", state: "studied" });

    await repo.setTopicState("t1", "revised", fixedClock(T0));
    expect((await repo.listTopics("course-1"))[0].state).toBe("revised");
    expect(fake.rows("user_settings")[0].user_id).toBe("user-1");
  });

  it("upserts content-point coverage and lists syllabus versions", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("syllabus_versions", [
      {
        id: "sv-1", code: "bio", title: "Biology", course_slugs: ["biology"], year: 2017,
        implementation_year: 2018, implementation_note: null, first_hsc_year: 2019,
        last_hsc_year: null, status: "current", source_url: "https://example.com",
        checked_at: "2026-01-01", is_derived: false, created_at: ISO0, updated_at: ISO0,
      },
      {
        id: "sv-bad", code: "bad", title: "Bad", course_slugs: [], year: null,
        implementation_year: 2018, implementation_note: null, first_hsc_year: 2019,
        last_hsc_year: null, status: "weird", source_url: "https://example.com",
        checked_at: "2026-01-01", is_derived: false, created_at: ISO0, updated_at: ISO0,
      },
    ]);
    await repo.markContentPointCovered("course-1", "cp1", true, fixedClock(T0));
    const inserted = fake.callsFor("progress", "insert")[0];
    expect(inserted.values).toMatchObject({
      user_id: "user-1",
      course_id: "course-1",
      content_point_id: "cp1",
      state: "covered",
      mastery: 1,
    });

    await repo.markContentPointCovered("course-1", "cp1", false, fixedClock(T0 + 1));
    const updated = fake.callsFor("progress", "update")[0];
    expect(updated.filters).toContainEqual({ type: "eq", column: "user_id", value: "user-1" });
    expect(updated.values).toMatchObject({ state: "not_started", mastery: 0 });

    await expect(repo.listSyllabusVersions()).rejects.toMatchObject({
      code: "malformed_row",
      table: "syllabus_versions",
    });
  });
});

describe("hosted repositories — notes, sources and papers", () => {
  it("creates notes and saves through save_note_atomic with revision payload, skipping no-op saves", async () => {
    const { fake, repo } = makeRepo();
    const note = await repo.createNote(
      { courseId: "course-1", title: " Cells ", text: "First paragraph\n\nSecond paragraph" },
      fixedClock(T0),
    );
    expect(note.title).toBe("Cells");
    expect(note.blocks).toHaveLength(2);
    expect(note.plainText).toContain("First paragraph");
    expect(note.wordCount).toBe(4);
    expect(fake.callsFor("notes", "insert")[0].values).toMatchObject({ user_id: "user-1" });

    const noop = await repo.saveNote({ id: note.id }, fixedClock(T0 + 10));
    expect(noop).toEqual(note);
    expect(fake.callsFor("notes", "update")).toHaveLength(0);
    expect(fake.rpcCalls).toHaveLength(0);

    fake.rpcHandler = (_fn, args) => {
      const rows = fake.rows("notes");
      const target = rows.find((row) => row.id === args.p_note_id);
      if (!target) return { data: null, error: null };
      const updated = {
        ...target,
        title: args.p_title,
        blocks: args.p_blocks,
        updated_at: args.p_now,
      };
      fake.setRows(
        "notes",
        rows.map((row) => (row.id === target.id ? updated : row)),
      );
      return { data: updated, error: null };
    };
    const saved = await repo.saveNote(
      { id: note.id, title: "Cells v2" },
      fixedClock(T0 + 1000),
    );
    expect(saved).toMatchObject({
      id: note.id,
      title: "Cells v2",
      updatedAt: T0 + 1000,
      blocks: note.blocks,
      plainText: note.plainText,
    });
    expect(fake.callsFor("notes", "update")).toHaveLength(0);
    expect(fake.callsFor("note_revisions", "insert")).toHaveLength(0);
    expect(fake.callsFor("note_revisions", "delete")).toHaveLength(0);
    expect(fake.rpcCalls).toHaveLength(1);
    const rpc = fake.rpcCalls[0];
    expect(rpc.fn).toBe("save_note_atomic");
    expect(rpc.args).toMatchObject({
      p_user_id: "user-1",
      p_note_id: note.id,
      p_title: "Cells v2",
      p_blocks: note.blocks,
      p_now: new Date(T0 + 1000).toISOString(),
      p_limit: 20,
      p_revision: {
        note_id: note.id,
        user_id: "user-1",
        title: "Cells",
        blocks: note.blocks,
        created_at: new Date(T0).toISOString(),
      },
    });
    expect(typeof (rpc.args.p_revision as Row).id).toBe("string");

    // Missing note: getNote returns null before any RPC.
    expect(
      await repo.saveNote({ id: "missing", title: "Nope" }, fixedClock(T0 + 2000)),
    ).toBeNull();
    expect(fake.rpcCalls).toHaveLength(1);

    // A concurrent delete can make the RPC return SQL null even though the
    // pre-read found the note; saveNote maps that to null.
    fake.rpcHandler = () => ({ data: null, error: null });
    expect(
      await repo.saveNote({ id: note.id, title: "Race" }, fixedClock(T0 + 3000)),
    ).toBeNull();

    fake.rpcHandler = () => ({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    await expect(
      repo.saveNote({ id: note.id, title: "Denied" }, fixedClock(T0 + 4000)),
    ).rejects.toMatchObject({ code: "rpc_failed", table: "notes" });

    await repo.deleteNote(note.id, fixedClock(T0 + 5000));
    const update = fake.callsFor("notes", "update").at(-1);
    expect(update?.filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });
    expect(update?.values).toMatchObject({ deleted_at: new Date(T0 + 5000).toISOString() });
  });

  it("rejects malformed hosted rows and wraps Supabase errors without leaking raw text", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("notes", [
      {
        id: "bad-note",
        user_id: "user-1",
        course_id: "course-1",
        topic_id: null,
        title: "Bad",
        blocks: "not-an-array",
        created_at: ISO0,
        updated_at: ISO0,
        deleted_at: null,
      },
    ]);
    await expect(repo.getNote("bad-note")).rejects.toMatchObject({
      name: "HostedRepositoryError",
      code: "malformed_row",
      table: "notes",
    });

    fake.failNext({
      table: "notes",
      op: "select",
      error: { code: "42501", message: "permission denied for table notes (secret=abc)" },
    });
    await expect(repo.listNotes()).rejects.toMatchObject({
      code: "query_failed",
      table: "notes",
    });
    try {
      await repo.listNotes();
    } catch (error) {
      expect((error as Error).message).not.toContain("secret=abc");
    }
  });

  it("adds a source and chunks atomically through add_source_atomic with metadata mapping", async () => {
    const { fake, repo } = makeRepo();
    fake.rpcHandler = (fn, args) => {
      if (fn !== "add_source_atomic") throw new Error(`unexpected rpc ${fn}`);
      const source = args.p_source as Row;
      const chunks = args.p_chunks as Row[];
      fake.seed("sources", [source]);
      fake.seed("chunks", chunks);
      return { data: { duplicate: false, source, chunks }, error: null };
    };
    const result = await repo.addSource(
      {
        courseId: "course-1",
        title: "Notes on cells",
        kind: "markdown",
        text: "Paragraph one.\n\nParagraph two.",
        pageAnchors: [{ page: 1, start: 0 }],
        pageCount: 1,
        originalName: "cells.md",
      },
      fixedClock(T0),
    );
    expect(result.duplicate).toBe(false);
    expect(result.source).toMatchObject({
      kind: "markdown",
      originalName: "cells.md",
      pageCount: 1,
      pageAnchors: [{ page: 1, start: 0 }],
    });
    expect(result.source.contentHash).toBeTruthy();
    expect(fake.callsFor("sources", "insert")).toHaveLength(0);
    expect(fake.callsFor("chunks", "insert")).toHaveLength(0);
    expect(fake.rpcCalls).toHaveLength(1);
    const rpc = fake.rpcCalls[0];
    expect(rpc.fn).toBe("add_source_atomic");
    expect(rpc.args.p_user_id).toBe("user-1");
    expect(rpc.args.p_source).toMatchObject({
      user_id: "user-1",
      course_id: "course-1",
      kind: "text",
      title: "Notes on cells",
    });
    expect((rpc.args.p_source as Row).metadata).toMatchObject({
      originalKind: "markdown",
      originalName: "cells.md",
      pageCount: 1,
      contentHash: result.source.contentHash,
    });
    expect(Array.isArray(rpc.args.p_chunks)).toBe(true);
    const payloadChunks = rpc.args.p_chunks as Row[];
    expect(payloadChunks).toHaveLength(result.chunks.length);
    expect(payloadChunks.every((row) => row.user_id === "user-1")).toBe(true);
    expect(payloadChunks[0]).toMatchObject({
      source_id: result.source.id,
      chunk_index: 0,
      content: expect.stringContaining("Paragraph one"),
    });
    const sourceRow = fake.rows("sources")[0];
    expect(sourceRow).toMatchObject({ user_id: "user-1", kind: "text" });
    expect((sourceRow.metadata as Record<string, unknown>).originalKind).toBe("markdown");
    expect(fake.rows("chunks").every((row) => row.user_id === "user-1")).toBe(true);

    const chunks = await repo.listChunks(result.source.id);
    expect(chunks).toHaveLength(result.chunks.length);
    expect(chunks[0].ordinal).toBe(0);
    expect(chunks[0].page).toBe(1);

    const sources = await repo.listSources("course-1");
    expect(sources).toHaveLength(1);
    expect(sources[0].text).toContain("Paragraph one");

    await repo.deleteSource(result.source.id, fixedClock(T0));
    expect(fake.rows("sources")[0].deleted_at).toBe(ISO0);
  });

  it("maps duplicate add_source_atomic results and validates malformed/error responses", async () => {
    const { fake, repo } = makeRepo();
    const input = {
      courseId: "course-1",
      title: "Notes on cells",
      kind: "markdown" as const,
      text: "Paragraph one.",
    };
    const existingSourceRow = {
      id: "source-existing",
      user_id: "user-1",
      course_id: "course-1",
      topic_id: null,
      kind: "text",
      title: "Existing source",
      url: null,
      storage_path: null,
      metadata: {
        contentHash: "hash-1",
        originalKind: "markdown",
        text: "Existing",
        pageAnchors: [],
        pageCount: 1,
        originalName: null,
        blobId: null,
      },
      created_at: ISO0,
      updated_at: ISO0,
      deleted_at: null,
    };
    const existingChunkRow = {
      id: "chunk-existing",
      user_id: "user-1",
      source_id: "source-existing",
      content: "Existing chunk",
      chunk_index: 0,
      token_count: 2,
      metadata: { page: 1 },
      created_at: ISO0,
      updated_at: ISO0,
    };
    fake.rpcHandler = () => ({
      data: {
        duplicate: true,
        source: existingSourceRow,
        chunks: [existingChunkRow],
      },
      error: null,
    });
    const duplicate = await repo.addSource(input, fixedClock(T0));
    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.source).toMatchObject({
      id: "source-existing",
      title: "Existing source",
      contentHash: "hash-1",
    });
    expect(duplicate.chunks).toHaveLength(1);
    expect(duplicate.chunks[0]).toMatchObject({
      id: "chunk-existing",
      sourceId: "source-existing",
      text: "Existing chunk",
      page: 1,
    });
    expect(fake.callsFor("sources", "insert")).toHaveLength(0);
    expect(fake.callsFor("chunks", "insert")).toHaveLength(0);

    fake.rpcHandler = () => ({ data: { duplicate: "yes" }, error: null });
    await expect(repo.addSource(input, fixedClock(T0))).rejects.toMatchObject({
      code: "malformed_row",
      table: "sources",
    });

    fake.rpcHandler = () => ({
      data: { duplicate: false, source: existingSourceRow, chunks: "no" },
      error: null,
    });
    await expect(repo.addSource(input, fixedClock(T0))).rejects.toMatchObject({
      code: "malformed_row",
      table: "chunks",
    });

    fake.rpcHandler = () => ({
      data: null,
      error: { message: "Failed to fetch" },
    });
    await expect(repo.addSource(input, fixedClock(T0))).rejects.toMatchObject({
      code: "network",
      table: "sources",
    });
  });

  it("maps papers and questions, resolves courseId through papers, and updates per-user only", async () => {
    const { fake, repo } = makeRepo();
    const paper = await repo.addPaper(
      { courseId: "course-1", title: "  Trial paper ", year: 2025, pageCount: 8 },
      fixedClock(T0),
    );
    expect(paper).toMatchObject({ title: "Trial paper", year: 2025, pageCount: 8 });
    expect(fake.rows("papers")[0].user_id).toBe("user-1");
    const papers = await repo.listPapers("course-1");
    expect(papers).toHaveLength(1);
    expect(papers[0].importedAt).toBe(T0);

    const questions = await repo.addQuestions(
      [
        {
          courseId: "course-1",
          paperId: paper.id,
          prompt: "Explain osmosis.",
          type: "short",
          marks: 3,
          origin: "generated",
        },
        {
          courseId: "course-1",
          paperId: paper.id,
          prompt: "Define diffusion.",
          type: "mc",
          marks: 1,
          origin: "imported",
        },
      ],
      fixedClock(T0),
    );
    expect(questions).toHaveLength(2);
    const questionInsert = fake.callsFor("questions", "insert")[0];
    expect(Array.isArray(questionInsert.values)).toBe(true);
    expect((questionInsert.values as Row[]).every((row) => row.user_id === "user-1")).toBe(true);

    const listed = await repo.listQuestions({ courseId: "course-1" });
    expect(listed).toHaveLength(2);
    expect(listed[0].courseId).toBe("course-1");

    await repo.updateQuestion(
      questions[0].id,
      { prompt: "New prompt", marks: 5, modelAnswer: "Water moves." },
      fixedClock(T0),
    );
    const update = fake.callsFor("questions", "update")[0];
    expect(update.filters).toContainEqual({ type: "eq", column: "user_id", value: "user-1" });
    expect(update.values).toMatchObject({
      prompt: "New prompt",
      marks: 5,
      model_answer: "Water moves.",
    });

    await expect(
      repo.addQuestions([
        {
          courseId: "course-1",
          paperId: null,
          prompt: "No paper",
          type: "short",
          marks: 1,
          origin: "generated",
        },
      ]),
    ).rejects.toMatchObject({ code: "invalid_input" });

    await repo.deleteQuestion(questions[1].id, fixedClock(T0));
    expect(fake.rows("questions").find((row) => row.id === questions[1].id)?.deleted_at).toBe(ISO0);
  });
});

describe("hosted repositories — answers, sessions and attempts", () => {
  it("records answers with feedback/criteria mapping, lists/filters, and adds overrides", async () => {
    const { fake, repo } = makeRepo();
    const answer = await repo.recordAnswer(
      {
        questionId: "q1",
        courseId: "course-1",
        sessionId: "sess-1",
        text: "Water moves down a gradient.",
        seconds: 42,
        markedBy: "ai",
        markAwarded: 2,
        markTotal: 3,
        criterionMarks: [{ criterionId: "c1", awarded: 2 }],
        feedback: { summary: "Good", quoted: "Water moves", nextStep: "Add channels." },
        errorKinds: ["no-evidence"],
        isEstimate: true,
      },
      fixedClock(T0),
    );
    expect(answer).toMatchObject({
      questionId: "q1",
      courseId: "course-1",
      sessionId: "sess-1",
      wordCount: 5,
      seconds: 42,
      markedBy: "ai",
      markAwarded: 2,
      markTotal: 3,
      criterionMarks: [{ criterionId: "c1", awarded: 2 }],
      feedback: { summary: "Good", quoted: "Water moves", nextStep: "Add channels." },
      errorKinds: ["no-evidence"],
      isEstimate: true,
    });
    const row = fake.rows("answers")[0];
    expect(row).toMatchObject({
      user_id: "user-1",
      question_id: "q1",
      response: "Water moves down a gradient.",
      feedback: "Good",
      quoted_answer: "Water moves",
      next_step: "Add channels.",
      error_kinds: ["no-evidence"],
      ai_mark: 2,
    });
    expect(row.criteria_scores).toMatchObject({
      courseId: "course-1",
      sessionId: "sess-1",
      markedBy: "ai",
    });

    expect(await repo.getAnswer(answer.id)).toEqual(answer);
    expect(await repo.listAnswers({ courseId: "course-1", sessionId: "sess-1" })).toHaveLength(1);
    expect(await repo.listAnswers({ courseId: "course-2" })).toHaveLength(0);

    fake.rpcHandler = (fn, args) => {
      if (fn !== "override_answer_atomic") throw new Error(`unexpected rpc ${fn}`);
      const patch = args.p_patch as Row;
      fake.setRows(
        "answers",
        fake
          .rows("answers")
          .map((entry) =>
            entry.id === args.p_answer_id ? { ...entry, ...patch } : entry,
          ),
      );
      const overrideRows = args.p_override as Row[];
      if (overrideRows.length) fake.seed("error_overrides", overrideRows);
      return { data: null, error: null };
    };
    await repo.overrideAnswer(
      answer.id,
      { markAwarded: 3, addErrorKind: "term-misuse", removeErrorKind: "no-evidence" },
      fixedClock(T0 + 100),
    );
    expect(fake.rows("answers")[0].marks_awarded).toBe(3);
    expect(fake.rows("answers")[0].error_kinds).toEqual(["term-misuse"]);
    expect(fake.callsFor("answers", "update")).toHaveLength(0);
    expect(fake.callsFor("error_overrides", "insert")).toHaveLength(0);
    expect(fake.rpcCalls).toHaveLength(1);
    const overrideRpc = fake.rpcCalls[0];
    expect(overrideRpc.fn).toBe("override_answer_atomic");
    expect(overrideRpc.args.p_user_id).toBe("user-1");
    expect(overrideRpc.args.p_answer_id).toBe(answer.id);
    expect(overrideRpc.args.p_patch).toMatchObject({
      marks_awarded: 3,
      error_kinds: ["term-misuse"],
      updated_at: new Date(T0 + 100).toISOString(),
      criteria_scores: {
        courseId: "course-1",
        sessionId: "sess-1",
        markedBy: "ai",
      },
    });
    expect((overrideRpc.args.p_patch as Row).ai_mark).toBe(3);
    const overrides = overrideRpc.args.p_override as Row[];
    expect(overrides).toHaveLength(2);
    expect(overrides.map((entry) => [entry.error_kind, entry.note])).toEqual([
      ["term-misuse", "add"],
      ["no-evidence", "remove"],
    ]);
    expect(overrides.every((entry) => entry.user_id === "user-1")).toBe(true);
    expect(overrides.every((entry) => entry.answer_id === answer.id)).toBe(true);
    expect(fake.rows("error_overrides")).toHaveLength(2);

    // Missing answers are a no-op before the RPC.
    await repo.overrideAnswer(
      "missing",
      { markAwarded: 1 },
      fixedClock(T0 + 200),
    );
    expect(fake.rpcCalls).toHaveLength(1);

    fake.rpcHandler = () => ({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    await expect(
      repo.overrideAnswer(
        answer.id,
        { markAwarded: 4 },
        fixedClock(T0 + 300),
      ),
    ).rejects.toMatchObject({ code: "rpc_failed", table: "answers" });
  });

  it("refuses ai_raw_responses writes unless explicitly server-authorised", async () => {
    const { fake, repo } = makeRepo();
    await expect(
      repo.saveAiRawResponse({ kind: "marking", model: "m", text: "raw" }),
    ).rejects.toMatchObject({ code: "forbidden", table: "ai_raw_responses" });
    expect(fake.callsFor("ai_raw_responses")).toHaveLength(0);

    const serverRepo = createHostedRepositories(
      fake as unknown as SupabaseLike,
      "user-1",
      { allowServiceRoleWrites: true },
    );
    const id = await serverRepo.saveAiRawResponse(
      { kind: "marking", model: "m", text: "raw" },
      fixedClock(T0),
    );
    expect(id).toBeTruthy();
    expect(fake.rows("ai_raw_responses")[0]).toMatchObject({
      user_id: "user-1",
      raw_output: "raw",
    });
  });

  it("creates, ends and lists practice sessions through state JSONB", async () => {
    const { fake, repo } = makeRepo();
    const session = await repo.createPracticeSession(
      {
        courseId: "course-1",
        filter: { courseId: "course-1", weak: true },
        questionIds: ["q1", "q2"],
      },
      fixedClock(T0),
    );
    expect(session).toMatchObject({
      courseId: "course-1",
      filter: { courseId: "course-1", weak: true },
      questionIds: ["q1", "q2"],
      startedAt: T0,
      endedAt: null,
    });
    expect(fake.rows("practice_sessions")[0].user_id).toBe("user-1");
    expect(await repo.getPracticeSession(session.id)).toEqual(session);

    await repo.endPracticeSession(session.id, fixedClock(T0 + 5000));
    expect((await repo.getPracticeSession(session.id))?.endedAt).toBe(T0 + 5000);
    expect(await repo.listPracticeSessions()).toHaveLength(1);
  });

  it("starts exam attempts and enforces a single submission", async () => {
    const { fake, repo } = makeRepo();
    const attempt = await repo.startExamAttempt(
      { paperId: "paper-1", courseId: "course-1", durationMinutes: 120, markTotal: 40 },
      fixedClock(T0),
    );
    expect(attempt).toMatchObject({
      paperId: "paper-1",
      courseId: "course-1",
      durationMinutes: 120,
      markTotal: 40,
      submittedAt: null,
    });
    expect(await repo.getExamAttempt(attempt.id)).toEqual(attempt);
    expect(await repo.listExamAttempts({ courseId: "course-1" })).toHaveLength(1);

    const first = await repo.submitExamAttempt(
      attempt.id,
      { markAwarded: 36, markedBy: "self" },
      fixedClock(T0 + 60_000),
    );
    expect(first.submitted).toBe(true);
    expect(first.attempt).toMatchObject({
      submittedAt: T0 + 60_000,
      markAwarded: 36,
      markedBy: "self",
    });
    const update = fake.callsFor("exam_attempts", "update")[0];
    expect(update.filters).toContainEqual({
      type: "is",
      column: "submitted_at",
      value: null,
    });
    expect(update.filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });

    const second = await repo.submitExamAttempt(
      attempt.id,
      { markAwarded: 10, markedBy: "self" },
      fixedClock(T0 + 90_000),
    );
    expect(second.submitted).toBe(false);
    expect(second.attempt?.markAwarded).toBe(36);
    expect(fake.rows("exam_attempts")[0].state).toMatchObject({ markAwarded: 36 });
  });

  it("adds, lists and soft-deletes exam dates", async () => {
    const { fake, repo } = makeRepo();
    const date = await repo.addExamDate(
      { courseId: "course-1", title: "Biology HSC", examAt: T0 },
      fixedClock(T0),
    );
    expect(date).toMatchObject({ title: "Biology HSC", examAt: T0 });
    expect(fake.rows("exam_dates")[0].user_id).toBe("user-1");
    expect(await repo.listExamDates()).toHaveLength(1);

    await repo.deleteExamDate(date.id, fixedClock(T0 + 1));
    expect(await repo.listExamDates()).toHaveLength(0);
    expect(fake.rows("exam_dates")[0].deleted_at).toBe(new Date(T0 + 1).toISOString());
  });
});

describe("hosted repositories — cards and review", () => {
  it("bulk-inserts cards and filters due cards/counts by due date and suspension", async () => {
    const { fake, repo } = makeRepo();
    const cards = await repo.addCards(
      [
        { courseId: "course-1", front: "A", back: "B" },
        { courseId: "course-2", front: "C", back: "D", sourceChunkIds: ["chunk-1"] },
      ],
      fixedClock(T0),
    );
    expect(cards).toHaveLength(2);
    const insertCell = fake.callsFor("cards", "insert")[0];
    expect(Array.isArray(insertCell.values)).toBe(true);
    expect((insertCell.values as Row[]).every((row) => row.user_id === "user-1")).toBe(true);

    // Add a third card that is due but suspended via content JSONB.
    fake.seed("cards", [
      {
        ...CARD_ROW,
        id: "card-suspended",
        content: { ...CARD_ROW.content, courseId: "course-1", suspendedAt: T0 },
      },
      {
        ...CARD_ROW,
        id: "card-future",
        due: "2027-01-01T00:00:00.000Z",
      },
    ]);

    const due = await repo.listDueCards({ now: T0, courseId: "course-1" });
    expect(due).toHaveLength(1);
    expect(due[0].courseId).toBe("course-1");
    expect(due[0].suspendedAt).toBeNull();
    expect(await repo.countDue(T0)).toBe(2); // two unsuspended due cards across courses
    expect(await repo.countDue(T0 - 1)).toBe(0);

    const all = await repo.listCards("course-2");
    expect(all).toHaveLength(1);
    expect(all[0].sourceChunkIds).toEqual(["chunk-1"]);

    await repo.suspendCard(cards[0].id, true, fixedClock(T0 + 100));
    const suspended = await repo.getCard(cards[0].id);
    expect(suspended?.suspendedAt).toBe(T0 + 100);
    expect((await repo.countDue(T0 + 100))).toBe(1);

    await repo.deleteCard(cards[0].id, fixedClock(T0 + 200));
    expect(await repo.getCard(cards[0].id)).toBeNull();
    expect(fake.rows("cards").find((row) => row.id === cards[0].id)?.deleted_at).toBe(
      new Date(T0 + 200).toISOString(),
    );
  });

  it("reviews a card through the idempotent RPC with the full payload and no direct card write", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("cards", [CARD_ROW]);
    const result = await repo.reviewCard("card-1", 3, {
      elapsedMs: 1500,
      now: T0,
    });
    expect(result).not.toBeNull();
    expect(result?.log).toMatchObject({
      cardId: "card-1",
      rating: 3,
      reviewedAt: T0,
      elapsedMs: 1500,
    });
    expect(result!.card.dueAt).toBeGreaterThan(T0);
    expect(typeof result?.log.due).toBe("number");
    expect(result?.intervalPreview[1]).toBeGreaterThanOrEqual(0);
    expect(result?.intervalPreview[4]).toBeGreaterThanOrEqual(result!.intervalPreview[3]);

    expect(fake.callsFor("cards", "update")).toHaveLength(0);
    expect(fake.rpcCalls).toHaveLength(1);
    const rpc = fake.rpcCalls[0];
    expect(rpc.fn).toBe("apply_review_log_idempotent");
    expect(rpc.args.p_user_id).toBe("user-1");
    expect(rpc.args.p_card_id).toBe("card-1");
    expect(rpc.args.p_log_id).toBe(result?.log.id);
    expect(rpc.args.p_rating).toBe(3);
    expect(rpc.args.p_duration_ms).toBe(1500);
    expect(rpc.args.p_review).toMatchObject({
      state: expect.any(Number),
      stability: expect.any(Number),
      difficulty: expect.any(Number),
      scheduled_days: expect.any(Number),
      elapsed_days: expect.any(Number),
      last_elapsed_days: expect.any(Number),
      learning_steps: expect.any(Number),
      reviewed_at: ISO0,
      elapsed_ms: 1500,
    });
    expect(rpc.args.p_fsrs).toMatchObject({
      state: result?.card.fsrs.state,
      reps: result?.card.fsrs.reps,
    });
    expect(rpc.args.p_due).toBe(new Date(result!.card.dueAt).toISOString());
  });

  it("handles duplicate idempotent replay by reading the current card/log", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("cards", [CARD_ROW]);
    const duplicateFsrs: CardFsrsState = {
      ...(CARD_ROW.fsrs as CardFsrsState),
      stability: 12,
      difficulty: 5,
      reps: 1,
      due: T0 + 86_400_000,
      state: 2,
    };
    fake.rpcHandler = (_fn, args) => {
      fake.setRows("cards", [
        {
          ...CARD_ROW,
          fsrs: duplicateFsrs,
          due: new Date(T0 + 86_400_000).toISOString(),
          updated_at: new Date(T0).toISOString(),
        },
      ]);
      fake.seed("review_logs", [
        {
          id: args.p_log_id,
          user_id: "user-1",
          card_id: "card-1",
          rating: args.p_rating,
          duration_ms: args.p_duration_ms,
          review: args.p_review,
          created_at: ISO0,
        },
      ]);
      return {
        data: {
          applied: false,
          duplicate: true,
          log_id: args.p_log_id,
          card_id: args.p_card_id,
        },
        error: null,
      };
    };
    const result = await repo.reviewCard("card-1", 3, { elapsedMs: 800, now: T0 });
    expect(result?.card.fsrs.stability).toBe(12);
    expect(result?.log.id).toBe(fake.rpcCalls[0].args.p_log_id);
    expect(fake.callsFor("cards", "update")).toHaveLength(0);
    expect(fake.callsFor("review_logs", "insert")).toHaveLength(0);
    expect(fake.callsFor("review_logs", "select").length).toBeGreaterThan(0);
  });

  it("returns null for a missing card and surfaces network RPC failures with a typed error", async () => {
    const { fake, repo } = makeRepo();
    expect(await repo.reviewCard("missing", 3)).toBeNull();

    fake.seed("cards", [CARD_ROW]);
    fake.rpcHandler = () => ({
      data: null,
      error: { message: "Failed to fetch" },
    });
    await expect(repo.reviewCard("card-1", 3, { now: T0 })).rejects.toMatchObject({
      code: "network",
      table: "review_logs",
    });

    fake.rpcHandler = () => ({ data: { applied: "yes" }, error: null });
    await expect(repo.reviewCard("card-1", 3, { now: T0 })).rejects.toMatchObject({
      code: "malformed_row",
      table: "review_logs",
    });
  });

  it("replays queued reviews with the pre-generated log id and treats duplicates as success", async () => {
    const { fake, repo } = makeRepo();
    const scheduled = scheduleHostedReview(
      CARD_ROW as unknown as Card,
      4,
      T0,
      900,
      "11111111-1111-7111-8111-111111111111",
    );
    const payload = {
      logId: scheduled.log.id,
      cardId: "card-1",
      rating: 4 as const,
      elapsedMs: 900,
      reviewedAt: T0,
      review: {
        state: scheduled.log.state,
        stability: scheduled.log.stability,
        difficulty: scheduled.log.difficulty,
        due: scheduled.log.due,
        scheduled_days: scheduled.log.scheduled_days,
        elapsed_days: scheduled.log.elapsed_days,
        last_elapsed_days: scheduled.log.last_elapsed_days,
        learning_steps: scheduled.log.learning_steps,
      },
      fsrs: scheduled.card.fsrs,
      dueAt: scheduled.card.dueAt,
    };

    fake.rpcHandler = (_fn, args) => ({
      data: {
        applied: false,
        duplicate: true,
        log_id: args.p_log_id,
        card_id: args.p_card_id,
      },
      error: null,
    });
    const result = await repo.applyQueuedReview(payload);
    expect(result).toEqual({
      applied: false,
      duplicate: true,
      logId: payload.logId,
      cardId: "card-1",
    });
    expect(fake.rpcCalls[0].args).toMatchObject({
      p_user_id: "user-1",
      p_log_id: payload.logId,
      p_card_id: "card-1",
      p_rating: 4,
      p_duration_ms: 900,
    });
    expect(fake.callsFor("cards", "update")).toHaveLength(0);
    expect(fake.callsFor("review_logs", "insert")).toHaveLength(0);
  });

  it("lists review logs mapped from review JSONB, filtered by since, course and user", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("cards", [
      CARD_ROW,
      { ...CARD_ROW, id: "card-2", content: { ...CARD_ROW.content, courseId: "course-2" } },
    ]);
    const review = {
      state: 1,
      stability: 2.5,
      difficulty: 4.5,
      due: T0 + 600_000,
      scheduled_days: 0,
      elapsed_days: 0,
      last_elapsed_days: 0,
      learning_steps: 1,
    };
    fake.seed("review_logs", [
      {
        id: "log-1",
        user_id: "user-1",
        card_id: "card-1",
        rating: 3,
        duration_ms: 1200,
        review,
        created_at: ISO0,
      },
      {
        id: "log-2",
        user_id: "user-1",
        card_id: "card-2",
        rating: 1,
        duration_ms: null,
        review: { ...review, due: new Date(T0 + 60_000).toISOString() },
        created_at: ISO1,
      },
      {
        id: "log-other",
        user_id: "user-2",
        card_id: "card-1",
        rating: 3,
        duration_ms: 1,
        review,
        created_at: ISO0,
      },
    ]);
    const logs = await repo.listReviewLogs({ since: T0, courseId: "course-1" });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      id: "log-1",
      cardId: "card-1",
      rating: 3,
      reviewedAt: T0,
      elapsedMs: 1200,
      stability: 2.5,
      due: T0 + 600_000,
    });
    expect(fake.callsFor("review_logs", "select")[0].filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });
  });
});

describe("hosted repositories — study, tutor and plan", () => {
  it("records and lists study sessions with kind/end reason in source and capped minutes", async () => {
    const { fake, repo } = makeRepo();
    await repo.recordStudySession(
      {
        courseId: "course-1",
        kind: "review",
        startedAt: T0,
        endedAt: T0 + 60_000,
        minutes: 999,
        endedReason: "cap",
      },
      fixedClock(T0),
    );
    const row = fake.rows("study_sessions")[0];
    expect(row).toMatchObject({
      user_id: "user-1",
      source: "review:cap",
      duration_seconds: 180 * 60,
    });
    const sessions = await repo.listStudySessions(0);
    expect(sessions[0]).toMatchObject({
      kind: "review",
      minutes: 180,
      endedReason: "cap",
    });

    await repo.recordStudySession(
      {
        courseId: null,
        kind: "note",
        startedAt: T0,
        endedAt: T0,
        minutes: 0,
        endedReason: "idle",
      },
      fixedClock(T0),
    );
    expect(fake.rows("study_sessions")).toHaveLength(1);
  });

  it("stores tutor threads/messages and soft-deletes threads with their messages", async () => {
    const { fake, repo } = makeRepo();
    const thread = await repo.createTutorThread(
      { courseId: "course-1", title: "  Cells  ", mode: "grounded" },
      fixedClock(T0),
    );
    expect(thread).toMatchObject({ title: "Cells", courseId: "course-1" });
    expect(fake.rows("tutor_threads")[0].user_id).toBe("user-1");

    const message = await repo.addTutorMessage(
      {
        threadId: thread.id,
        role: "tutor",
        mode: "socratic",
        text: "What do you think?",
        citations: [{ title: "Cells note", noteId: "note-1" }],
      },
      fixedClock(T0 + 1000),
    );
    expect(message).toMatchObject({
      role: "tutor",
      mode: "socratic",
      citations: [{ title: "Cells note", noteId: "note-1" }],
    });
    expect(fake.rows("tutor_messages")[0]).toMatchObject({
      user_id: "user-1",
      role: "assistant",
    });

    const messages = await repo.listTutorMessages(thread.id);
    expect(messages).toHaveLength(1);
    expect(messages[0].role).toBe("tutor");
    expect(await repo.listTutorThreads()).toHaveLength(1);

    await repo.updateTutorThread(thread.id, { title: "Cells v2" }, fixedClock(T0 + 2000));
    expect((await repo.getTutorThread(thread.id))?.title).toBe("Cells v2");

    await repo.deleteTutorThread(thread.id, fixedClock(T0 + 3000));
    expect(await repo.getTutorThread(thread.id)).toBeNull();
    expect(fake.rows("tutor_messages")).toHaveLength(0);
    expect(fake.rows("tutor_threads")[0].deleted_at).toBe(
      new Date(T0 + 3000).toISOString(),
    );
  });

  it("bulk-adds plan blocks, maps dates/metadata and updates only plan_blocks", async () => {
    const { fake, repo } = makeRepo();
    const blocks = await repo.addPlanBlocks(
      [
        {
          date: "2026-03-01",
          kind: "review",
          courseId: "course-1",
          topicId: "t1",
          minutes: 20,
          order: 1,
        },
        { date: "2026-03-02", kind: "practice", minutes: 30 },
      ],
      fixedClock(T0),
    );
    expect(blocks).toHaveLength(2);
    const insert = fake.callsFor("plan_blocks", "insert")[0];
    expect(Array.isArray(insert.values)).toBe(true);
    expect((insert.values as Row[]).every((row) => row.user_id === "user-1")).toBe(true);
    expect((insert.values as Row[])[0]).toMatchObject({
      date: "2026-03-01",
      kind: "review",
      minutes: 20,
      order_index: 1,
      title: "review",
      metadata: { topicId: "t1" },
    });

    const listed = await repo.listPlanBlocks("2026-03-01", "2026-03-01");
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      date: "2026-03-01",
      topicId: "t1",
      minutes: 20,
      order: 1,
      state: "planned",
    });

    await repo.updatePlanBlock(
      blocks[0].id,
      { movedFrom: "2026-02-28", state: "done", topicId: "t2" },
      fixedClock(T0 + 1000),
    );
    const update = fake.callsFor("plan_blocks", "update")[0];
    expect(update.values).toMatchObject({
      moved_from: "2026-02-28",
      state: "done",
      metadata: { topicId: "t2" },
    });
    expect(update.filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });
    // Plan updates never touch cards, review_logs or answers.
    expect(
      fake.calls.filter((call) =>
        ["cards", "review_logs", "answers"].includes(call.table),
      ),
    ).toHaveLength(0);

    await repo.deletePlanBlock(blocks[0].id, fixedClock(T0 + 2000));
    expect((await repo.listPlanBlocks())[0].id).toBe(blocks[1].id);
  });
});

describe("hosted repositories — course code and topic overrides", () => {
  it("finds an enrolled course by its Manan code", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("courses", [COURSE_ROW]);
    fake.seed("user_course_context", [
      {
        id: "ctx-1",
        user_id: "user-1",
        course_id: "course-1",
        syllabus_version_id: null,
        cohort: null,
        settings: {},
        created_at: ISO0,
        updated_at: ISO0,
      },
    ]);
    expect(await repo.findCourseByCode("biology")).toMatchObject({
      id: "course-1",
      code: "biology",
    });
    expect(await repo.findCourseByCode("missing")).toBeNull();
    expect(await repo.findCourseByCode("")).toBeNull();
  });

  it("persists custom topics and catalog overrides in user_settings", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("course_syllabus", [
      { id: "cs1", course_id: "course-1", syllabus_version_id: "sv-1", is_primary: true, created_at: ISO0 },
    ]);
    fake.seed("syllabus_modules", [
      { id: "m1", syllabus_version_id: "sv-1", code: "M1", title: "Cells", sort_order: 1, created_at: ISO0, updated_at: ISO0 },
    ]);
    fake.seed("topics", [
      { id: "t1", syllabus_module_id: "m1", code: "T1", title: "Cell theory", sort_order: 1, created_at: ISO0, updated_at: ISO0 },
    ]);

    const created = await repo.createTopic(
      { courseId: "course-1", title: "My topic", summary: "Own notes" },
      fixedClock(T0),
    );
    expect(created).toMatchObject({
      courseId: "course-1",
      moduleId: null,
      title: "My topic",
      summary: "Own notes",
      order: 1,
      state: "untouched",
      archivedAt: null,
      createdAt: T0,
      updatedAt: T0,
      deletedAt: null,
    });
    expect(fake.rows("user_settings")[0]).toMatchObject({ user_id: "user-1" });
    expect(
      (fake.rows("user_settings")[0].settings as Row).customTopicsByCourse,
    ).toMatchObject({
      "course-1": [{ id: created.id, title: "My topic" }],
    });

    let listed = await repo.listTopics("course-1");
    expect(listed.map((topic) => topic.id).sort()).toEqual(["t1", created.id].sort());
    expect(await repo.getTopic(created.id)).toEqual(created);
    expect(await repo.getTopic("t1")).toMatchObject({
      id: "t1",
      courseId: "course-1",
      title: "Cell theory",
      state: "untouched",
    });
    expect(await repo.getTopic("missing")).toBeNull();

    await repo.updateTopic(
      created.id,
      { title: "Renamed", summary: "Updated", order: 0, state: "revised" },
      fixedClock(T0 + 1000),
    );
    listed = await repo.listTopics("course-1");
    expect(listed.find((topic) => topic.id === created.id)).toMatchObject({
      title: "Renamed",
      summary: "Updated",
      order: 0,
      state: "revised",
      updatedAt: T0 + 1000,
    });

    await repo.setTopicState(created.id, "studied", fixedClock(T0 + 2000));
    expect(
      (await repo.listTopics("course-1")).find((topic) => topic.id === created.id)?.state,
    ).toBe("studied");

    await repo.archiveTopic(created.id, fixedClock(T0 + 3000));
    expect((await repo.listTopics("course-1")).some((topic) => topic.id === created.id)).toBe(false);
    const archivedList = await repo.listTopics("course-1", { includeArchived: true });
    expect(archivedList.find((topic) => topic.id === created.id)?.archivedAt).toBe(T0 + 3000);

    await repo.restoreTopic(created.id, fixedClock(T0 + 4000));
    expect(
      (await repo.listTopics("course-1")).find((topic) => topic.id === created.id)?.archivedAt,
    ).toBeNull();

    // Catalog topic overrides preserve existing state/progress behavior.
    await repo.updateTopic(
      "t1",
      { title: "Cell theory v2", summary: "Catalog summary", order: 5, state: "revised" },
      fixedClock(T0 + 5000),
    );
    const catalog = await repo.listTopics("course-1");
    expect(catalog.find((topic) => topic.id === "t1")).toMatchObject({
      title: "Cell theory v2",
      summary: "Catalog summary",
      order: 5,
      state: "revised",
    });
    await repo.setTopicState("t1", "studied", fixedClock(T0 + 6000));
    expect((await repo.listTopics("course-1")).find((topic) => topic.id === "t1")?.state).toBe(
      "studied",
    );
    await repo.archiveTopic("t1", fixedClock(T0 + 7000));
    expect(await repo.listTopics("course-1")).toHaveLength(1);
    expect(
      (await repo.listTopics("course-1", { includeArchived: true })).find(
        (topic) => topic.id === "t1",
      )?.archivedAt,
    ).toBe(T0 + 7000);
  });

  it("returns custom topics even when the course has no catalog versions", async () => {
    const { repo } = makeRepo();
    const created = await repo.createTopic(
      { courseId: "course-custom", title: "Custom only", summary: "No catalog" },
      fixedClock(T0),
    );
    expect(created.order).toBe(0);
    expect(await repo.listTopics("course-custom")).toEqual([created]);
  });
});

describe("hosted repositories — undo review grade", () => {
  function priorCard(): Card {
    return {
      id: "card-1",
      courseId: "course-1",
      topicId: null,
      front: "What is a cell?",
      back: "The basic unit of life.",
      sourceChunkIds: [],
      fsrs: { ...(CARD_ROW.fsrs as CardFsrsState), reps: 0, state: 0, stability: 0, difficulty: 0, due: T0 },
      dueAt: T0 + 60_000,
      suspendedAt: T0 + 250,
      createdAt: T0,
      updatedAt: T0,
      deletedAt: null,
    };
  }

  it("restores through undo_review_log_atomic with prior content/fsrs/due payload", async () => {
    const { fake, repo } = makeRepo();
    const prior = priorCard();
    const restoredCardRow = {
      ...CARD_ROW,
      content: {
        courseId: prior.courseId,
        front: prior.front,
        back: prior.back,
        sourceChunkIds: prior.sourceChunkIds,
        suspendedAt: prior.suspendedAt,
      },
      fsrs: prior.fsrs,
      due: new Date(prior.dueAt).toISOString(),
      updated_at: new Date(T0 + 1000).toISOString(),
    };
    fake.rpcHandler = () => ({
      data: { status: "restored", card: restoredCardRow },
      error: null,
    });
    const result = await repo.undoReviewGrade({
      cardId: "card-1",
      logId: "log-1",
      priorCard: prior,
      now: T0 + 1000,
    });
    expect(result).toBe("restored");
    expect(fake.rpcCalls).toHaveLength(1);
    const rpc = fake.rpcCalls[0];
    expect(rpc.fn).toBe("undo_review_log_atomic");
    expect(rpc.args).toEqual({
      p_user_id: "user-1",
      p_card_id: "card-1",
      p_log_id: "log-1",
      p_prior_content: {
        courseId: "course-1",
        front: prior.front,
        back: prior.back,
        sourceChunkIds: [],
        suspendedAt: prior.suspendedAt,
      },
      p_prior_fsrs: prior.fsrs,
      p_prior_due: new Date(prior.dueAt).toISOString(),
      p_now: new Date(T0 + 1000).toISOString(),
    });
    expect(fake.callsFor("review_logs")).toHaveLength(0);
    expect(fake.callsFor("cards")).toHaveLength(0);
  });

  it("maps missing/refused/log-only statuses from the RPC without direct writes", async () => {
    const { fake, repo } = makeRepo();
    for (const status of ["missing", "refused", "log-only"] as const) {
      fake.rpcHandler = () => ({ data: { status }, error: null });
      expect(
        await repo.undoReviewGrade({
          cardId: "card-1",
          logId: "log-1",
          priorCard: priorCard(),
          now: T0,
        }),
      ).toBe(status);
    }
    expect(fake.rpcCalls).toHaveLength(3);
    expect(fake.callsFor("review_logs")).toHaveLength(0);
    expect(fake.callsFor("cards")).toHaveLength(0);
  });

  it("validates input and surfaces malformed/error RPC results", async () => {
    const { fake, repo } = makeRepo();
    await expect(
      repo.undoReviewGrade({ cardId: "", logId: "log-1", priorCard: priorCard() }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      repo.undoReviewGrade({ cardId: "card-1", logId: "", priorCard: priorCard() }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(fake.rpcCalls).toHaveLength(0);

    fake.rpcHandler = () => ({ data: { status: "weird" }, error: null });
    await expect(
      repo.undoReviewGrade({
        cardId: "card-1",
        logId: "log-1",
        priorCard: priorCard(),
      }),
    ).rejects.toMatchObject({ code: "malformed_row", table: "review_logs" });

    fake.rpcHandler = () => ({
      data: { status: "restored", card: { id: "bad" } },
      error: null,
    });
    await expect(
      repo.undoReviewGrade({
        cardId: "card-1",
        logId: "log-1",
        priorCard: priorCard(),
      }),
    ).rejects.toMatchObject({ code: "malformed_row", table: "cards" });

    fake.rpcHandler = () => ({
      data: null,
      error: { message: "Failed to fetch" },
    });
    await expect(
      repo.undoReviewGrade({
        cardId: "card-1",
        logId: "log-1",
        priorCard: priorCard(),
      }),
    ).rejects.toMatchObject({ code: "network", table: "review_logs" });
  });
});

describe("hosted repositories — chunk lookup and exam store writes", () => {
  it("gets one chunk by id, scoped to the signed-in user", async () => {
    const { fake, repo } = makeRepo();
    fake.seed("chunks", [
      {
        id: "chunk-1",
        user_id: "user-1",
        source_id: "source-1",
        content: "Cell paragraph",
        chunk_index: 2,
        token_count: 2,
        metadata: { page: 4 },
        created_at: ISO0,
        updated_at: ISO0,
      },
      {
        id: "chunk-other",
        user_id: "user-2",
        source_id: "source-1",
        content: "Someone else's paragraph",
        chunk_index: 0,
        token_count: 2,
        metadata: {},
        created_at: ISO0,
        updated_at: ISO0,
      },
    ]);
    expect(await repo.getChunk("chunk-1")).toEqual({
      id: "chunk-1",
      sourceId: "source-1",
      ordinal: 2,
      text: "Cell paragraph",
      page: 4,
      createdAt: T0,
    });
    expect(await repo.getChunk("chunk-other")).toBeNull();
    expect(await repo.getChunk("missing")).toBeNull();
    expect(await repo.getChunk("")).toBeNull();
    expect(fake.callsFor("chunks", "select")[0].filters).toContainEqual({
      type: "eq",
      column: "user_id",
      value: "user-1",
    });
  });

  it("batch-inserts attempt answers in one owner-scoped insert", async () => {
    const { fake, repo } = makeRepo();
    const answers = await repo.createAttemptAnswers(
      [
        {
          questionId: "q1",
          courseId: "course-1",
          text: "one two",
          seconds: 12.6,
          markTotal: 5,
          attemptId: "attempt-1",
        },
        {
          questionId: "q2",
          courseId: "course-1",
          text: "",
          seconds: -3,
          markTotal: 3,
          attemptId: "attempt-1",
        },
      ],
      fixedClock(T0),
    );
    expect(answers).toHaveLength(2);
    expect(answers[0]).toMatchObject({
      questionId: "q1",
      courseId: "course-1",
      sessionId: null,
      attemptId: "attempt-1",
      text: "one two",
      wordCount: 2,
      seconds: 13,
      markedBy: "none",
      markAwarded: null,
      markTotal: 5,
      criterionMarks: [],
      feedback: null,
      errorKinds: [],
      isEstimate: false,
      rawResponseId: null,
      createdAt: T0,
      updatedAt: T0,
    });
    expect(answers[1].seconds).toBe(0);

    const insertCall = fake.callsFor("answers", "insert")[0];
    expect(Array.isArray(insertCall.values)).toBe(true);
    const rows = insertCall.values as Row[];
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.user_id === "user-1")).toBe(true);
    expect(rows[0]).toMatchObject({
      question_id: "q1",
      response: "one two",
      marks_awarded: null,
      mark_total: 5,
      ai_mark: null,
      is_estimate: false,
      error_kinds: [],
      quoted_answer: null,
      next_step: null,
      feedback: null,
      ai_raw_response_id: null,
      created_at: ISO0,
      updated_at: ISO0,
    });
    expect(rows[0].criteria_scores).toMatchObject({
      courseId: "course-1",
      attemptId: "attempt-1",
      seconds: 13,
      markedBy: "none",
    });

    expect(await repo.createAttemptAnswers([], fixedClock(T0))).toEqual([]);
    expect(fake.callsFor("answers", "insert")).toHaveLength(1);
  });

  it("writes answer marking fields on the owner's existing answer", async () => {
    const { fake, repo } = makeRepo();
    const recorded = await repo.recordAnswer(
      {
        questionId: "q1",
        courseId: "course-1",
        text: "Water moves.",
        seconds: 40,
        markTotal: 5,
        attemptId: "attempt-1",
        markedBy: "none",
        markAwarded: null,
      },
      fixedClock(T0),
    );
    await repo.writeAnswerMarking(
      recorded.id,
      {
        markAwarded: 4,
        criterionMarks: [{ criterionId: "c1", awarded: 4 }],
        feedback: {
          summary: "Good",
          quoted: "Water moves",
          nextStep: "Add evidence",
        },
        errorKinds: ["no-evidence"],
        markedBy: "ai",
        isEstimate: true,
        rawResponseId: "raw-1",
      },
      fixedClock(T0 + 1000),
    );
    const row = fake.rows("answers")[0];
    expect(row).toMatchObject({
      marks_awarded: 4,
      ai_mark: 4,
      is_estimate: true,
      error_kinds: ["no-evidence"],
      quoted_answer: "Water moves",
      next_step: "Add evidence",
      feedback: "Good",
      ai_raw_response_id: "raw-1",
      updated_at: new Date(T0 + 1000).toISOString(),
    });
    expect(row.criteria_scores).toMatchObject({
      criterionMarks: [{ criterionId: "c1", awarded: 4 }],
      courseId: "course-1",
      attemptId: "attempt-1",
      seconds: 40,
      markedBy: "ai",
    });
    const update = fake.callsFor("answers", "update").at(-1);
    expect(update?.filters).toEqual(
      expect.arrayContaining([
        { type: "eq", column: "user_id", value: "user-1" },
        { type: "eq", column: "id", value: recorded.id },
      ]),
    );

    await repo.writeAnswerMarking(
      "missing",
      {
        markAwarded: 1,
        criterionMarks: [],
        feedback: null,
        errorKinds: [],
        markedBy: "self",
        isEstimate: false,
        rawResponseId: null,
      },
      fixedClock(T0 + 2000),
    );
    expect(fake.callsFor("answers", "update")).toHaveLength(1);
  });

  it("finishes an exam attempt once with marking state preserved", async () => {
    const { fake, repo } = makeRepo();
    const attempt = await repo.startExamAttempt(
      {
        paperId: "paper-1",
        courseId: "course-1",
        durationMinutes: 90,
        markTotal: 40,
      },
      fixedClock(T0),
    );
    expect(
      await repo.finishAttemptOnce(
        attempt.id,
        { markAwarded: 31, markedBy: "self" },
        fixedClock(T0 + 60_000),
      ),
    ).toBe(true);
    const row = fake.rows("exam_attempts")[0];
    expect(row.submitted_at).toBe(new Date(T0 + 60_000).toISOString());
    expect(row.updated_at).toBe(new Date(T0 + 60_000).toISOString());
    expect(row.state).toMatchObject({
      courseId: "course-1",
      durationMinutes: 90,
      markTotal: 40,
      markAwarded: 31,
      markedBy: "self",
    });

    expect(
      await repo.finishAttemptOnce(
        attempt.id,
        { markAwarded: 40, markedBy: "ai" },
        fixedClock(T0 + 120_000),
      ),
    ).toBe(false);
    expect(fake.rows("exam_attempts")[0].state).toMatchObject({
      markAwarded: 31,
      markedBy: "self",
    });
    const update = fake.callsFor("exam_attempts", "update")[0];
    expect(update.filters).toEqual(
      expect.arrayContaining([
        { type: "eq", column: "user_id", value: "user-1" },
        { type: "is", column: "submitted_at", value: null },
      ]),
    );
    expect(
      await repo.finishAttemptOnce(
        "missing",
        { markAwarded: 1, markedBy: "self" },
        fixedClock(T0),
      ),
    ).toBe(false);
  });
});
