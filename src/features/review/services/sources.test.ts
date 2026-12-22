import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  __resetActiveBackendForTests,
  setActiveBackendForTests,
  setHostedRepositoryForTests,
} from "@/lib/database/active-backend";
import { HostedAuthRequiredError } from "@/lib/database/errors";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import { getMananDatabase } from "@/lib/database/manan/database";
import { addSource } from "@/lib/database/manan/repositories";
import type { Chunk, Source } from "@/lib/database/manan/schema";

import { resolveCardSource } from "./sources";

const db = getMananDatabase();
const T0 = 1_760_000_000_000;

beforeEach(async () => {
  __resetActiveBackendForTests();
  await db.sources.clear();
  await db.chunks.clear();
});

afterEach(() => {
  __resetActiveBackendForTests();
});

function hostedSource(overrides: Partial<Source> = {}): Source {
  return {
    id: "source-1",
    courseId: "course-1",
    topicId: null,
    title: "Cells",
    kind: "text",
    originalName: null,
    blobId: null,
    text: "para",
    pageAnchors: [],
    pageCount: 3,
    contentHash: "hash",
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
    ...overrides,
  };
}

function hostedChunk(overrides: Partial<Chunk> = {}): Chunk {
  return {
    id: "chunk-1",
    sourceId: "source-1",
    ordinal: 0,
    text: "para",
    page: 2,
    createdAt: T0,
    ...overrides,
  };
}

describe("resolveCardSource — local mode", () => {
  it("resolves the first chunk and source into a page link", async () => {
    const { source, chunks } = await addSource({
      courseId: "course-1",
      title: "Cells",
      kind: "text",
      text: "para one",
      chunks: [{ text: "para one", page: 2 }],
    });
    const resolved = await resolveCardSource([chunks[0]!.id]);
    expect(resolved).toEqual({
      sourceId: source.id,
      title: "Cells",
      page: 2,
      href: `/library/${source.id}?page=2`,
    });
    expect(await resolveCardSource([])).toBeNull();
    expect(await resolveCardSource(["missing"])).toBeNull();
  });

  it("returns null when the source is deleted", async () => {
    const { source, chunks } = await addSource({
      courseId: "course-1",
      title: "Cells",
      kind: "text",
      text: "para one",
      chunks: [{ text: "para one", page: null }],
    });
    await db.sources.update(source.id, { deletedAt: T0 + 1 });
    expect(await resolveCardSource([chunks[0]!.id])).toBeNull();
  });
});

describe("resolveCardSource — hosted mode", () => {
  it("uses hosted getChunk + getSource and builds the link", async () => {
    const getChunk = vi.fn(async () => hostedChunk());
    const getSource = vi.fn(async () => hostedSource());
    setHostedRepositoryForTests({
      getChunk,
      getSource,
    } as unknown as HostedRepositories);

    expect(await resolveCardSource(["chunk-1"])).toEqual({
      sourceId: "source-1",
      title: "Cells",
      page: 2,
      href: "/library/source-1?page=2",
    });
    expect(getChunk).toHaveBeenCalledWith("chunk-1");
    expect(getSource).toHaveBeenCalledWith("source-1");
    expect(await db.sources.count()).toBe(0);
  });

  it("returns null for a missing chunk without reading a source", async () => {
    const getChunk = vi.fn(async () => null);
    const getSource = vi.fn(async () => hostedSource());
    setHostedRepositoryForTests({
      getChunk,
      getSource,
    } as unknown as HostedRepositories);
    expect(await resolveCardSource(["missing"])).toBeNull();
    expect(getSource).not.toHaveBeenCalled();
  });

  it("returns null for a missing or soft-deleted source", async () => {
    setHostedRepositoryForTests({
      getChunk: vi.fn(async () => hostedChunk()),
      getSource: vi.fn(async () => null),
    } as unknown as HostedRepositories);
    expect(await resolveCardSource(["chunk-1"])).toBeNull();

    setHostedRepositoryForTests({
      getChunk: vi.fn(async () => hostedChunk()),
      getSource: vi.fn(async () => hostedSource({ deletedAt: T0 + 5 })),
    } as unknown as HostedRepositories);
    expect(await resolveCardSource(["chunk-1"])).toBeNull();
  });

  it("throws HostedAuthRequiredError when hosted is signed out", async () => {
    setActiveBackendForTests({ kind: "unauthenticated" });
    await expect(resolveCardSource(["chunk-1"])).rejects.toBeInstanceOf(
      HostedAuthRequiredError,
    );
  });
});
