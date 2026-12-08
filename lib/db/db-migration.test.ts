import Dexie from "dexie";
import { describe, expect, it } from "vitest";

import { NoNotesDatabase } from "./index";
import { migrateExport } from "@/lib/data-import";
import v1Export from "@/tests/fixtures/m1/v1-export.json";

const NOW = 1_700_000_000_000;

// The v1 schema is exactly what shipped before FSRS state existed.
const V1_STORES = {
  courses: "id, updatedAt",
  topics: "id, courseId, updatedAt",
  decks: "id, courseId, topicId, updatedAt",
  flashcards: "id, deckId, dueAt, updatedAt",
  reviewLogs: "id, flashcardId, reviewedAt",
};

async function createV1Database(name: string): Promise<Dexie> {
  const legacy = new Dexie(name);
  legacy.version(1).stores(V1_STORES);
  await legacy.open();
  return legacy;
}

describe("database migration", () => {
  it("upgrades a v1 database to v2, backfilling default FSRS state on existing flashcards", async () => {
    const name = `nonotes-migration-${crypto.randomUUID()}`;

    const legacy = await createV1Database(name);
    await legacy.table("flashcards").add({
      id: "card-legacy",
      deckId: "deck-legacy",
      prompt: "Old prompt",
      answer: "Old answer",
      sourceChunkIds: [],
      dueAt: NOW,
      createdAt: NOW,
      updatedAt: NOW,
    });
    legacy.close();

    const upgraded = new NoNotesDatabase(name);
    await upgraded.open();
    const card = await upgraded.flashcards.get("card-legacy");

    expect(card?.dueAt).toBe(NOW);
    expect(card?.fsrs).toBeDefined();
    expect(card?.fsrs.version).toBe(1);
    expect(card?.fsrs.due).toBe(NOW); // existing dueAt preserved
    expect(card?.fsrs.state).toBe(0); // New
    expect(card?.fsrs.reps).toBe(0);
    expect(card?.fsrs.last_review).toBeNull();

    await upgraded.delete();
  });

  it("import migration produces the same FSRS state as the Dexie v2 upgrade", async () => {
    // Both paths must agree: a v1 IndexedDB opened by a newer app and a v1
    // JSON export imported by a newer app should yield identical scheduling
    // state, otherwise the same user data is reviewable or not depending on
    // how it arrived.
    const name = `nonotes-import-equivalence-${crypto.randomUUID()}`;

    const legacy = await createV1Database(name);
    await legacy.table("flashcards").add({
      id: "card-equivalence",
      deckId: "deck-equivalence",
      prompt: "Prompt",
      answer: "Answer",
      sourceChunkIds: [],
      dueAt: NOW,
      createdAt: NOW,
      updatedAt: NOW,
    });
    legacy.close();

    const upgraded = new NoNotesDatabase(name);
    await upgraded.open();
    const dexieCard = await upgraded.flashcards.get("card-equivalence");
    await upgraded.delete();

    // The shared v1 fixture card is also due at NOW (1700000000000).
    const { data, warnings } = migrateExport(v1Export);
    const importedCards = (data as { flashcards: Array<Record<string, unknown>> })
      .flashcards;
    const importedCard = importedCards[0];

    // Explicit literal first: this is the documented v1 backfill contract,
    // not just two calls to createInitialState compared with each other.
    const expected = {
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
    };

    expect(dexieCard?.fsrs).toEqual(expected);
    expect(importedCard.fsrs).toEqual(expected);
    expect(dexieCard?.fsrs).toEqual(importedCard.fsrs);
    expect(importedCard.dueAt).toBe(NOW);
    expect(warnings).toHaveLength(1);
  });

  it("opens a fresh database directly at the latest version", async () => {
    const name = `nonotes-fresh-${crypto.randomUUID()}`;

    const database = new NoNotesDatabase(name);
    await database.open();

    expect(database.verno).toBe(4);

    await database.delete();
  });

  it("does not corrupt state when the migrated database is opened again", async () => {
    const name = `nonotes-reopen-${crypto.randomUUID()}`;

    // Create v1 database with legacy card
    const legacy = await createV1Database(name);
    await legacy.table("flashcards").add({
      id: "card-reopen",
      deckId: "deck-reopen",
      prompt: "Prompt",
      answer: "Answer",
      sourceChunkIds: [],
      dueAt: NOW,
      createdAt: NOW,
      updatedAt: NOW,
    });
    legacy.close();

    // First open: migration runs
    const db1 = new NoNotesDatabase(name);
    await db1.open();
    const card1 = await db1.flashcards.get("card-reopen");
    expect(card1?.fsrs.due).toBe(NOW);
    expect(card1?.fsrs.state).toBe(0);
    await db1.close();

    // Second open: migration should NOT run again
    const db2 = new NoNotesDatabase(name);
    await db2.open();
    const card2 = await db2.flashcards.get("card-reopen");

    // Exact same FSRS state — no re-backfill
    expect(card2?.fsrs.due).toBe(NOW);
    expect(card2?.fsrs.state).toBe(0);
    expect(card2?.fsrs.reps).toBe(0);
    expect(card2?.fsrs.last_review).toBeNull();
    expect(card2?.dueAt).toBe(NOW);

    await db2.delete();
  });
});
