import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  OUTBOX_DB_NAME,
  OUTBOX_DB_VERSION,
  OUTBOX_STORE_NAME,
  __resetOutboxForTests,
  clearOutbox,
  createIndexedDbOutboxStorage,
  createMemoryOutboxStorage,
  enqueueOutboxEntry,
  flushOutbox,
  listOutboxEntries,
  removeOutboxEntry,
  setOutboxIndexedDBFactory,
  setOutboxStorage,
  updateOutboxEntry,
} from "./outbox";

function freshFactory(): IDBFactory {
  return new IDBFactory();
}

beforeEach(() => {
  __resetOutboxForTests();
  setOutboxIndexedDBFactory(freshFactory());
});

afterEach(async () => {
  await clearOutbox().catch(() => {});
  __resetOutboxForTests();
});

describe("offline outbox — durable storage", () => {
  it("persists entries in the dedicated raw IndexedDB database across reopens", async () => {
    const factory = freshFactory();
    setOutboxIndexedDBFactory(factory);
    const entry = await enqueueOutboxEntry(
      "review",
      { cardId: "c1" },
      1000,
    );
    expect(entry).toMatchObject({
      kind: "review",
      payload: { cardId: "c1" },
      createdAt: 1000,
      attempts: 0,
    });
    expect(entry.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );

    // Closing and reopening through a new storage instance reads the same row.
    setOutboxIndexedDBFactory(factory);
    const stored = await listOutboxEntries();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toEqual(entry);

    const databases = (
      factory as unknown as { databases?: () => Promise<Array<{ name: string; version: number }>> }
    ).databases;
    if (typeof databases === "function") {
      const opened = await databases.call(factory);
      const db = opened.find((item) => item.name === OUTBOX_DB_NAME);
      expect(db?.version).toBe(OUTBOX_DB_VERSION);
    }
    expect(OUTBOX_STORE_NAME).toBe("entries");
  });

  it("supports the injectable storage interface and memory fallback", async () => {
    const memory = createMemoryOutboxStorage();
    setOutboxStorage(memory);
    await enqueueOutboxEntry("a", { n: 1 }, 10);
    await enqueueOutboxEntry("b", { n: 2 }, 20);
    expect(await listOutboxEntries()).toHaveLength(2);
    await clearOutbox();
    expect(await listOutboxEntries()).toHaveLength(0);

    // Fallback when indexedDB is unavailable: temporarily hide the global.
    const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
    try {
      Object.defineProperty(globalThis, "indexedDB", {
        value: undefined,
        configurable: true,
      });
      __resetOutboxForTests();
      await enqueueOutboxEntry("memory-only", { ok: true }, 30);
      const entries = await listOutboxEntries();
      expect(entries).toHaveLength(1);
      expect(entries[0].kind).toBe("memory-only");
    } finally {
      if (original) Object.defineProperty(globalThis, "indexedDB", original);
      else delete (globalThis as { indexedDB?: unknown }).indexedDB;
    }
  });

  it("lists FIFO, filters by kind, updates, removes and clears", async () => {
    await enqueueOutboxEntry("review", { n: 2 }, 200);
    await enqueueOutboxEntry("review", { n: 1 }, 100);
    await enqueueOutboxEntry("note", { n: 3 }, 150);

    const all = await listOutboxEntries();
    expect(all.map((entry) => entry.payload)).toEqual([
      { n: 1 },
      { n: 3 },
      { n: 2 },
    ]);
    const reviews = await listOutboxEntries("review");
    expect(reviews.map((entry) => entry.payload)).toEqual([{ n: 1 }, { n: 2 }]);

    const updated = await updateOutboxEntry(reviews[0].id, {
      attempts: 2,
      lastAttemptAt: 500,
      lastError: "network",
    });
    expect(updated).toMatchObject({
      id: reviews[0].id,
      attempts: 2,
      lastAttemptAt: 500,
      lastError: "network",
    });
    expect(await updateOutboxEntry("missing", { attempts: 1 })).toBeNull();

    await removeOutboxEntry(reviews[0].id);
    expect(await listOutboxEntries("review")).toHaveLength(1);
    await clearOutbox();
    expect(await listOutboxEntries()).toHaveLength(0);
  });

  it("creates the object store on first open with keyPath id", async () => {
    const storage = createIndexedDbOutboxStorage(freshFactory());
    await storage.put({
      id: "entry-1",
      kind: "x",
      payload: null,
      createdAt: 1,
      attempts: 0,
    });
    const all = await storage.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe("entry-1");
    storage.close?.();
  });
});

describe("offline outbox — flush", () => {
  beforeEach(() => {
    setOutboxStorage(createMemoryOutboxStorage());
  });

  it("processes FIFO, removes successes and returns a summary", async () => {
    await enqueueOutboxEntry("review", { cardId: "c1" }, 100);
    await enqueueOutboxEntry("review", { cardId: "c2" }, 200);
    await enqueueOutboxEntry("note", { cardId: "c3" }, 300);
    const seen: string[] = [];
    const summary = await flushOutbox({
      kinds: ["review"],
      handler: async (entry) => {
        seen.push((entry.payload as { cardId: string }).cardId);
        await Promise.resolve();
      },
    });
    expect(seen).toEqual(["c1", "c2"]);
    expect(summary).toEqual({ processed: 2, failed: 0, remaining: 0 });
    expect(await listOutboxEntries()).toHaveLength(1);
    expect((await listOutboxEntries())[0].kind).toBe("note");
  });

  it("respects maxEntries and continues past individual failures", async () => {
    await enqueueOutboxEntry("review", { n: 1 }, 100);
    await enqueueOutboxEntry("review", { n: 2 }, 200);
    await enqueueOutboxEntry("review", { n: 3 }, 300);

    const first = await flushOutbox({
      maxEntries: 2,
      handler: async (entry) => {
        if ((entry.payload as { n: number }).n === 1) {
          throw new Error("boom for student@example.com");
        }
      },
    });
    expect(first).toEqual({ processed: 1, failed: 1, remaining: 2 });
    const entries = await listOutboxEntries();
    expect(entries.map((entry) => (entry.payload as { n: number }).n)).toEqual([1, 3]);
    const failed = entries[0];
    expect(failed.attempts).toBe(1);
    expect(failed.lastError).toContain("boom");
    expect(failed.lastError).not.toContain("student@example.com");
    expect(failed.lastError).toContain("[email]");
    expect(failed.lastAttemptAt).toBeTypeOf("number");
  });

  it("increments attempts on each retry and keeps the entry until success", async () => {
    await enqueueOutboxEntry("review", { n: 1 }, 100);
    let fail = true;
    const handler = vi.fn(async () => {
      if (fail) throw new Error("offline");
    });
    const first = await flushOutbox({ handler, now: 1000 });
    expect(first).toEqual({ processed: 0, failed: 1, remaining: 1 });
    let entries = await listOutboxEntries();
    expect(entries[0].attempts).toBe(1);
    expect(entries[0].lastAttemptAt).toBe(1000);

    const second = await flushOutbox({ handler, now: 2000 });
    expect(second).toEqual({ processed: 0, failed: 1, remaining: 1 });
    entries = await listOutboxEntries();
    expect(entries[0].attempts).toBe(2);
    expect(entries[0].lastAttemptAt).toBe(2000);

    fail = false;
    const third = await flushOutbox({ handler, now: 3000 });
    expect(third).toEqual({ processed: 1, failed: 0, remaining: 0 });
    expect(await listOutboxEntries()).toHaveLength(0);
  });

  it("is single-flight for concurrent callers", async () => {
    await enqueueOutboxEntry("review", { n: 1 }, 100);
    const control: { release?: () => void; markStarted?: () => void } = {};
    const started = new Promise<void>((resolve) => {
      control.markStarted = resolve;
    });
    const handler = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          control.release = resolve;
          control.markStarted?.();
        }),
    );
    const p1 = flushOutbox({ handler });
    const p2 = flushOutbox({ handler });
    expect(p1).toBe(p2);
    await started;
    control.release?.();
    const [summary1, summary2] = await Promise.all([p1, p2]);
    expect(summary1).toEqual({ processed: 1, failed: 0, remaining: 0 });
    expect(summary2).toEqual(summary1);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(await listOutboxEntries()).toHaveLength(0);
  });
});
