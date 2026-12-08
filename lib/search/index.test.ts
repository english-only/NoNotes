import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db/client";
import { createCourse } from "@/lib/db/repositories/course-repository";
import { createDeck } from "@/lib/db/repositories/deck-repository";
import { createFlashcard } from "@/lib/db/repositories/flashcard-repository";
import { createSource } from "@/lib/db/repositories/source-repository";
import { createChunk } from "@/lib/db/repositories/chunk-repository";
import {
  getIndex,
  invalidateIndex,
  onIndexChange,
  rebuildIndex,
  search,
} from "./index";

const subscriptions: Array<() => void> = [];

function trackListener(listener: () => void): () => void {
  const unsubscribe = onIndexChange(listener);
  subscriptions.push(unsubscribe);
  return unsubscribe;
}

describe("search index", () => {
  beforeEach(async () => {
    await Promise.all([
      db.courses.clear(),
      db.topics.clear(),
      db.decks.clear(),
      db.flashcards.clear(),
      db.sources.clear(),
      db.chunks.clear(),
    ]);
    invalidateIndex();
  });

  afterEach(() => {
    for (const unsubscribe of subscriptions.splice(0)) unsubscribe();
    vi.restoreAllMocks();
  });

  it("builds empty index from empty database", async () => {
    const index = await rebuildIndex();
    expect(index.totalDocuments).toBe(0);
  });

  it("returns empty results for empty index", async () => {
    await rebuildIndex();
    const results = await search("anything");
    expect(results).toEqual([]);
  });

  it("getIndex rebuilds if cache is null", async () => {
    const index = await getIndex();
    expect(index).toBeDefined();
    expect(index.totalDocuments).toBe(0);
  });

  it("getIndex returns cached index on second call", async () => {
    const first = await getIndex();
    const second = await getIndex();
    expect(first).toBe(second);
  });

  it("invalidateIndex clears the cache", async () => {
    const first = await getIndex();
    invalidateIndex();
    // After invalidation, getIndex should rebuild
    const index = await getIndex();
    expect(index).toBeDefined();
    expect(index).not.toBe(first);
  });

  it("does not notify listeners when it rebuilds (rebuild is not a change event)", async () => {
    const listener = vi.fn();
    trackListener(listener);

    await rebuildIndex();
    await rebuildIndex();

    expect(listener).not.toHaveBeenCalled();
  });

  it("notifies listeners exactly once per invalidation", async () => {
    const listener = vi.fn();
    trackListener(listener);

    invalidateIndex();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("shares one database read between concurrent consumers", async () => {
    const flashcardRead = vi.spyOn(db.flashcards, "toArray");
    const chunkRead = vi.spyOn(db.chunks, "toArray");

    const [a, b, c, d] = await Promise.all([
      rebuildIndex(),
      rebuildIndex(),
      getIndex(),
      getIndex(),
    ]);

    expect(a).toBe(b);
    expect(c).toBe(d);
    expect(flashcardRead).toHaveBeenCalledTimes(1);
    expect(chunkRead).toHaveBeenCalledTimes(1);
  });

  it("does not cache a snapshot whose read raced an invalidation", async () => {
    const originalToArray = db.courses.toArray.bind(db.courses);
    vi.spyOn(db.courses, "toArray").mockImplementation(
      (async () => {
        const rows = await originalToArray();
        // Simulate a write landing while the index is being rebuilt.
        invalidateIndex();
        return rows;
      }) as unknown as typeof db.courses.toArray
    );

    const stale = await rebuildIndex();
    const fresh = await getIndex();

    expect(fresh).not.toBe(stale);
  });

  it("makes a newly created flashcard searchable without a reload", async () => {
    const course = await createCourse({ title: "Cell Biology" });
    const deck = await createDeck({ courseId: course.id, title: "Metabolism" });

    // Warm the cache with a query that matches nothing yet.
    await expect(search("glycolysis")).resolves.toEqual([]);

    const listener = vi.fn();
    trackListener(listener);

    const card = await createFlashcard({
      deckId: deck.id,
      prompt: "What happens during glycolysis?",
      answer: "Glucose is split into pyruvate",
    });

    // The write must invalidate exactly once so consumers know to re-read.
    expect(listener).toHaveBeenCalledTimes(1);

    const results = await search("glycolysis");
    expect(results.map((r) => r.id)).toContain(card.id);
  });

  it("makes new sources and chunks searchable without a reload", async () => {
    const course = await createCourse({ title: "Physics" });
    await expect(search("superposition")).resolves.toEqual([]);

    const source = await createSource({
      courseId: course.id,
      title: "Quantum notes",
      type: "text",
      rawContent: "superposition",
      processedContent: "superposition",
    });
    expect((await search("superposition")).map((r) => r.id)).toContain(
      source.id
    );

    const chunk = await createChunk({
      sourceId: source.id,
      ordinal: 0,
      content: "entanglement correlation between particles",
    });
    expect((await search("entanglement")).map((r) => r.id)).toContain(
      chunk.id
    );
  });
});
