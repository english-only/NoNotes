import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createInitialState } from "@/lib/fsrs/manan-scheduler";
import { HostedAuthRequiredError } from "@/lib/database/errors";
import {
  HostedRepositoryError,
  scheduleHostedReview,
  toHostedReviewSnapshot,
  type HostedRepositories,
  type QueuedReviewReplay,
  type ReviewResult,
} from "@/lib/database/hosted/repositories";
import type { Card } from "@/lib/database/manan/schema";
import {
  addCards,
  addCourse,
  deleteAllData,
  listDueCards,
} from "@/lib/database/manan/repositories";

import {
  __resetOutboxForTests,
  clearOutbox,
  createMemoryOutboxStorage,
  enqueueOutboxEntry,
  listOutboxEntries,
  setOutboxStorage,
} from "./outbox";
import {
  REVIEW_OUTBOX_KIND,
  cancelQueuedReviewGrade,
  enqueueReviewGrade,
  flushReviewOutbox,
  gradeCardWithOutbox,
} from "./review-outbox";

const T0 = Date.parse("2026-03-01T00:00:00.000Z");

function makeCard(id = "card-1"): Card {
  return {
    id,
    courseId: "course-1",
    topicId: null,
    front: "What is a cell?",
    back: "The basic unit of life.",
    sourceChunkIds: [],
    fsrs: createInitialState(T0),
    dueAt: T0,
    suspendedAt: null,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  };
}

function stubRepo(card: Card = makeCard()) {
  const applyQueuedReview = vi.fn(
    async (
      payload: QueuedReviewReplay,
    ): Promise<{ applied: boolean; duplicate: boolean; logId: string; cardId: string }> => ({
      applied: true,
      duplicate: false,
      logId: payload.logId,
      cardId: payload.cardId,
    }),
  );
  const reviewCard = vi.fn(
    async (): Promise<ReviewResult | null> => null,
  );
  const getCard = vi.fn(async (id: string) => (id === card.id ? card : null));
  const repo = {
    applyQueuedReview,
    reviewCard,
    getCard,
  } as unknown as HostedRepositories;
  return { repo, applyQueuedReview, reviewCard, getCard };
}

function reviewInput(cardId = "card-1") {
  const scheduled = scheduleHostedReview(makeCard(cardId), 3, T0, 1200);
  return {
    cardId,
    rating: 3 as const,
    elapsedMs: 1200,
    reviewedAt: T0,
    review: toHostedReviewSnapshot(scheduled.log),
    fsrs: scheduled.card.fsrs,
    dueAt: scheduled.card.dueAt,
  };
}

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
] as const;
const originalEnv: Record<string, string | undefined> = {};

beforeEach(async () => {
  __resetOutboxForTests();
  setOutboxStorage(createMemoryOutboxStorage());
  for (const key of ENV_KEYS) {
    originalEnv[key] ??= process.env[key];
    delete process.env[key];
  }
});

afterEach(async () => {
  await clearOutbox().catch(() => {});
  __resetOutboxForTests();
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
  await deleteAllData();
});

describe("review outbox", () => {
  it("generates the logId once at enqueue and stores a typed payload", async () => {
    const input = reviewInput();
    const queued = await enqueueReviewGrade(input, 500);
    expect(queued.logId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(queued).toMatchObject({
      cardId: "card-1",
      rating: 3,
      elapsedMs: 1200,
      reviewedAt: T0,
      dueAt: input.dueAt,
    });
    expect(queued.fsrs).toEqual(input.fsrs);
    expect(queued.review).toEqual(input.review);

    const entries = await listOutboxEntries(REVIEW_OUTBOX_KIND);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: REVIEW_OUTBOX_KIND,
      createdAt: 500,
      payload: queued,
    });

    const second = await enqueueReviewGrade(reviewInput("card-2"), 600);
    expect(second.logId).not.toBe(queued.logId);
  });

  it("replays through applyQueuedReview and removes successful entries", async () => {
    await enqueueReviewGrade(reviewInput("card-1"), 100);
    await enqueueReviewGrade(reviewInput("card-2"), 200);
    const { repo, applyQueuedReview } = stubRepo();
    const count = await flushReviewOutbox(repo);
    expect(count).toBe(2);
    expect(applyQueuedReview).toHaveBeenCalledTimes(2);
    expect(await listOutboxEntries()).toHaveLength(0);
    const payloads = applyQueuedReview.mock.calls.map(
      (call) => call[0] as { cardId: string; logId: string },
    );
    expect(payloads.map((payload) => payload.cardId)).toEqual(["card-1", "card-2"]);
    expect(payloads.every((payload) => typeof payload.logId === "string")).toBe(true);
  });

  it("keeps the entry on network failure and reuses the same logId for the duplicate replay", async () => {
    const queued = await enqueueReviewGrade(reviewInput(), 100);
    const received: string[] = [];
    const applyQueuedReview = vi
      .fn()
      .mockImplementationOnce(async (payload: QueuedReviewReplay) => {
        received.push(payload.logId);
        throw new HostedRepositoryError("network", "review_logs", "Hosted RPC failed.");
      })
      .mockImplementationOnce(async (payload: QueuedReviewReplay) => {
        received.push(payload.logId);
        return {
          applied: false,
          duplicate: true,
          logId: payload.logId,
          cardId: payload.cardId,
        };
      });
    const reviewCard = vi.fn();
    const getCard = vi.fn();
    const repo = {
      applyQueuedReview,
      reviewCard,
      getCard,
    } as unknown as HostedRepositories;

    const first = await flushReviewOutbox(repo);
    expect(first).toBe(0);
    const entries = await listOutboxEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].attempts).toBe(1);
    expect(entries[0].lastError).toContain("network");

    const second = await flushReviewOutbox(repo);
    expect(second).toBe(1);
    expect(await listOutboxEntries()).toHaveLength(0);
    expect(received).toEqual([queued.logId, queued.logId]);
    expect(applyQueuedReview).toHaveBeenCalledTimes(2);
    // No client-side card read/update during replay.
    expect(reviewCard).not.toHaveBeenCalled();
    expect(getCard).not.toHaveBeenCalled();
  });

  it("cancels a queued grade by logId without touching other kinds or grades", async () => {
    const first = await enqueueReviewGrade(reviewInput("card-1"), 100);
    const second = await enqueueReviewGrade(reviewInput("card-2"), 200);
    await enqueueOutboxEntry("other.kind", { logId: first.logId }, 300);

    expect(await cancelQueuedReviewGrade(first.logId)).toBe(true);
    expect(await cancelQueuedReviewGrade(first.logId)).toBe(false);
    expect(await cancelQueuedReviewGrade("")).toBe(false);

    const reviews = await listOutboxEntries(REVIEW_OUTBOX_KIND);
    expect(reviews.map((entry) => (entry.payload as { logId: string }).logId)).toEqual([
      second.logId,
    ]);
    const other = await listOutboxEntries("other.kind");
    expect(other).toHaveLength(1);
    expect(other[0].payload).toEqual({ logId: first.logId });
  });

  it("keeps the entry when the RPC refuses to apply without reporting a duplicate", async () => {
    await enqueueReviewGrade(reviewInput(), 100);
    const repo = {
      applyQueuedReview: vi.fn(async (payload: QueuedReviewReplay) => ({
        applied: false,
        duplicate: false,
        logId: payload.logId,
        cardId: payload.cardId,
      })),
    } as unknown as HostedRepositories;
    const count = await flushReviewOutbox(repo);
    expect(count).toBe(0);
    const entries = await listOutboxEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].attempts).toBe(1);
  });
});

describe("gradeCardWithOutbox", () => {
  it("queues an optimistic grade when hosted review is offline", async () => {
    const card = makeCard();
    const { repo, reviewCard, getCard, applyQueuedReview } = stubRepo(card);
    const result = await gradeCardWithOutbox({
      cardId: card.id,
      rating: 3,
      elapsedMs: 1500,
      now: T0,
      repo,
      online: false,
    });
    expect(result).not.toBeNull();
    expect(reviewCard).not.toHaveBeenCalled();
    expect(applyQueuedReview).not.toHaveBeenCalled();
    expect(getCard).toHaveBeenCalledWith(card.id);
    const expected = scheduleHostedReview(card, 3, T0, 1500);
    expect(result?.card).toEqual(expected.card);
    expect(result?.intervalPreview).toEqual(expected.intervalPreview);

    const entries = await listOutboxEntries(REVIEW_OUTBOX_KIND);
    expect(entries).toHaveLength(1);
    const payload = entries[0].payload as {
      logId: string;
      cardId: string;
      rating: number;
      elapsedMs: number;
      reviewedAt: number;
      review: unknown;
      fsrs: unknown;
      dueAt: number;
    };
    expect(payload).toMatchObject({
      cardId: card.id,
      rating: 3,
      elapsedMs: 1500,
      reviewedAt: T0,
      dueAt: expected.card.dueAt,
    });
    expect(payload.review).toEqual(toHostedReviewSnapshot(expected.log));
    expect(payload.fsrs).toEqual(expected.card.fsrs);
    expect(result?.log.id).toBe(payload.logId);
  });

  it("flushes queued reviews before grading online and returns the RPC result", async () => {
    const card = makeCard();
    const queued = await enqueueReviewGrade(reviewInput(), 50);
    const events: string[] = [];
    const { repo, applyQueuedReview, reviewCard, getCard } = stubRepo(card);
    applyQueuedReview.mockImplementation(async (payload: QueuedReviewReplay) => {
      events.push(`flush:${payload.logId}`);
      return {
        applied: true,
        duplicate: false,
        logId: payload.logId,
        cardId: payload.cardId,
      };
    });
    const onlineResult = scheduleHostedReview(card, 4, T0, 700);
    reviewCard.mockImplementation(async () => {
      events.push("review");
      return onlineResult;
    });

    const result = await gradeCardWithOutbox({
      cardId: card.id,
      rating: 4,
      elapsedMs: 700,
      now: T0,
      repo,
      online: true,
    });
    expect(result).toBe(onlineResult);
    expect(events).toEqual([`flush:${queued.logId}`, "review"]);
    expect(reviewCard).toHaveBeenCalledWith(card.id, 4, {
      elapsedMs: 700,
      now: T0,
    });
    expect(getCard).not.toHaveBeenCalled();
    expect(await listOutboxEntries()).toHaveLength(0);
  });

  it("falls back to the outbox on a transient hosted failure", async () => {
    const card = makeCard();
    const { repo, reviewCard, getCard } = stubRepo(card);
    reviewCard.mockRejectedValue(
      new HostedRepositoryError("network", "review_logs", "Hosted RPC failed."),
    );
    const result = await gradeCardWithOutbox({
      cardId: card.id,
      rating: 4,
      elapsedMs: 500,
      now: T0,
      repo,
      online: true,
    });
    expect(result).not.toBeNull();
    expect(getCard).toHaveBeenCalledWith(card.id);
    const entries = await listOutboxEntries(REVIEW_OUTBOX_KIND);
    expect(entries).toHaveLength(1);
    expect(result?.log.id).toBe(
      (entries[0].payload as { logId: string }).logId,
    );
  });

  it("rethrows non-transient hosted errors without queueing", async () => {
    const card = makeCard();
    const { repo, reviewCard, getCard } = stubRepo(card);
    reviewCard.mockRejectedValue(
      new HostedRepositoryError("invalid_input", null, "Invalid rating."),
    );
    await expect(
      gradeCardWithOutbox({
        cardId: card.id,
        rating: 3,
        now: T0,
        repo,
        online: true,
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(getCard).not.toHaveBeenCalled();
    expect(await listOutboxEntries()).toHaveLength(0);
  });

  it("returns null when offline and the card is missing", async () => {
    const { repo, getCard } = stubRepo(makeCard());
    const result = await gradeCardWithOutbox({
      cardId: "missing",
      rating: 3,
      now: T0,
      repo,
      online: false,
    });
    expect(result).toBeNull();
    expect(getCard).toHaveBeenCalledWith("missing");
    expect(await listOutboxEntries()).toHaveLength(0);
  });

  it("throws instead of falling back to Dexie when hosted is configured but signed out", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    await expect(
      gradeCardWithOutbox({ cardId: "card-1", rating: 3, now: T0 }),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
  });

  it("keeps the local/demo Dexie path when Supabase is not configured", async () => {
    const now = Date.now();
    const course = await addCourse({
      code: "biology",
      title: "Biology",
      nesaCode: null,
      preliminaryCode: null,
      color: "moss",
      syllabusVersionId: null,
      topics: [],
    });
    const [card] = await addCards([
      { courseId: course.id, front: "Q", back: "A" },
    ]);
    const result = await gradeCardWithOutbox({
      cardId: card.id,
      rating: 3,
      elapsedMs: 100,
      now,
    });
    expect(result).not.toBeNull();
    expect(result?.log.cardId).toBe(card.id);
    expect(await listDueCards({ now })).toHaveLength(0);
    expect(await listOutboxEntries()).toHaveLength(0);
  });
});
