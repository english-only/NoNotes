import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  HostedAuthRequiredError,
  __resetActiveBackendForTests,
  setHostedRepositoryForTests,
} from "@/lib/database/active-backend";
import { getMananDatabase } from "@/lib/database/manan/client";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import { addCards, listReviewLogs, reviewCard } from "@/lib/database/manan/repositories";
import type { Card, CardFsrsState } from "@/lib/database/manan/schema";
import {
  __resetOutboxForTests,
  clearOutbox,
  createMemoryOutboxStorage,
  enqueueOutboxEntry,
  listOutboxEntries,
  setOutboxStorage,
} from "@/lib/offline/outbox";
import { REVIEW_OUTBOX_KIND } from "@/lib/offline/review-outbox";

import { undoReviewGrade } from "./undo";

const T0 = 1_760_000_000_000;
const MINUTE = 60_000;

async function resetDatabase() {
  const db = getMananDatabase();
  await db.open();
  for (const table of db.tables) await table.clear();
}

beforeEach(async () => {
  await resetDatabase();
});

afterAll(() => {
  getMananDatabase().close();
});

async function seededCard() {
  const [card] = await addCards(
    [{ courseId: "course-1", front: "What is a derivative?", back: "A rate of change." }],
    () => T0,
  );
  return card;
}

describe("undoReviewGrade", () => {
  it("restores the exact pre-review scheduler state and removes the log", async () => {
    const card = await seededCard();
    const before = await getMananDatabase().cards.get(card.id);
    expect(before).toBeTruthy();

    const review = await reviewCard(card.id, 3, { now: T0 + 5 * MINUTE });
    expect(review).not.toBeNull();

    const result = await undoReviewGrade({
      cardId: card.id,
      logId: review!.log.id,
      priorCard: before!,
      now: T0 + 6 * MINUTE,
    });
    expect(result).toBe("restored");

    const restored = await getMananDatabase().cards.get(card.id);
    expect(restored!.fsrs).toEqual(before!.fsrs);
    expect(restored!.dueAt).toBe(before!.dueAt);
    expect(restored!.suspendedAt).toBe(before!.suspendedAt);
    expect(await listReviewLogs()).toHaveLength(0);
  });

  it("refuses to undo a grade that is not the latest for the card", async () => {
    const card = await seededCard();
    const before = await getMananDatabase().cards.get(card.id);
    const first = await reviewCard(card.id, 3, { now: T0 + MINUTE });
    const second = await reviewCard(card.id, 4, { now: T0 + 2 * MINUTE });
    expect(first && second).toBeTruthy();

    const result = await undoReviewGrade({
      cardId: card.id,
      logId: first!.log.id,
      priorCard: before!,
      now: T0 + 3 * MINUTE,
    });
    expect(result).toBe("refused");
    expect(await listReviewLogs()).toHaveLength(2);
  });

  it("removes only the log when the card was soft-deleted", async () => {
    const card = await seededCard();
    const before = await getMananDatabase().cards.get(card.id);
    const review = await reviewCard(card.id, 2, { now: T0 + MINUTE });
    await getMananDatabase().cards.update(card.id, { deletedAt: T0 + 2 * MINUTE });

    const result = await undoReviewGrade({
      cardId: card.id,
      logId: review!.log.id,
      priorCard: before!,
      now: T0 + 3 * MINUTE,
    });
    expect(result).toBe("log-only");

    const stored = await getMananDatabase().cards.get(card.id);
    expect(stored!.deletedAt).not.toBeNull();
    expect(stored!.fsrs).toEqual(review!.card.fsrs);
  });

  it("reports a missing log", async () => {
    const card = await seededCard();
    const result = await undoReviewGrade({
      cardId: card.id,
      logId: "00000000-0000-7000-8000-000000000000",
      priorCard: card,
      now: T0 + MINUTE,
    });
    expect(result).toBe("missing");
  });
});

function hostedCard(id = "card-1"): Card {
  const fsrs: CardFsrsState = {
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
  };
  return {
    id,
    courseId: "course-1",
    topicId: null,
    front: "Q",
    back: "A",
    sourceChunkIds: [],
    fsrs,
    dueAt: T0,
    suspendedAt: null,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  };
}

describe("undoReviewGrade hosted mode", () => {
  beforeEach(() => {
    __resetOutboxForTests();
    setOutboxStorage(createMemoryOutboxStorage());
  });

  afterEach(async () => {
    __resetActiveBackendForTests();
    await clearOutbox().catch(() => {});
    __resetOutboxForTests();
  });

  it("delegates to the hosted repository when not queued offline", async () => {
    const undoHosted = vi.fn(async () => "restored" as const);
    const repository = {
      getCard: vi.fn(async () => hostedCard()),
      undoReviewGrade: undoHosted,
    } as unknown as HostedRepositories;
    setHostedRepositoryForTests(repository);
    const priorCard = hostedCard();

    const result = await undoReviewGrade({
      cardId: "card-1",
      logId: "log-1",
      priorCard,
      now: T0 + 1000,
    });
    expect(result).toBe("restored");
    expect(undoHosted).toHaveBeenCalledWith({
      cardId: "card-1",
      logId: "log-1",
      priorCard,
      now: T0 + 1000,
    });
  });

  it("cancels a queued grade and restores when the hosted card still exists", async () => {
    const getCard = vi.fn(async () => hostedCard());
    const repository = {
      getCard,
      undoReviewGrade: vi.fn(async () => "missing" as const),
    } as unknown as HostedRepositories;
    setHostedRepositoryForTests(repository);
    const queued = await enqueueOutboxEntry(
      REVIEW_OUTBOX_KIND,
      { logId: "log-queued", cardId: "card-1" },
      100,
    );
    expect(await listOutboxEntries(REVIEW_OUTBOX_KIND)).toHaveLength(1);

    const result = await undoReviewGrade({
      cardId: "card-1",
      logId: "log-queued",
      priorCard: hostedCard(),
      now: T0 + 1000,
    });
    expect(result).toBe("restored");
    expect(getCard).toHaveBeenCalledWith("card-1");
    expect(await listOutboxEntries()).toHaveLength(0);
    expect(queued.payload).toMatchObject({ logId: "log-queued" });
  });

  it("cancels a queued grade and returns log-only when the hosted card is gone", async () => {
    const repository = {
      getCard: vi.fn(async () => null),
    } as unknown as HostedRepositories;
    setHostedRepositoryForTests(repository);
    await enqueueOutboxEntry(
      REVIEW_OUTBOX_KIND,
      { logId: "log-queued", cardId: "card-1" },
      100,
    );

    const result = await undoReviewGrade({
      cardId: "card-1",
      logId: "log-queued",
      priorCard: hostedCard(),
      now: T0 + 1000,
    });
    expect(result).toBe("log-only");
    expect(await listOutboxEntries()).toHaveLength(0);
  });

  it("throws when hosted mode is configured but signed out instead of using Dexie", async () => {
    const keys = [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ] as const;
    const previous = keys.map((key) => process.env[key]);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    try {
      __resetActiveBackendForTests();
      await expect(
        undoReviewGrade({
          cardId: "card-1",
          logId: "log-1",
          priorCard: hostedCard(),
          now: T0,
        }),
      ).rejects.toBeInstanceOf(HostedAuthRequiredError);
      expect(await getMananDatabase().reviewLogs.count()).toBe(0);
    } finally {
      keys.forEach((key, index) => {
        const value = previous[index];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });
});
