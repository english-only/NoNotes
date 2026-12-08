import { db } from "@/lib/db/client";
import type { SearchDocument, SearchIndex } from "./types";
import { buildIndex, search as searchEngine } from "./search";
import type { SearchResult } from "./types";

/** The cached search index. Rebuilt on demand. */
let cachedIndex: SearchIndex | null = null;

/**
 * A build that is currently reading from IndexedDB. Concurrent consumers
 * (palette open + query + invalidation) share this promise instead of each
 * starting their own full-table read.
 */
let inFlightBuild: Promise<SearchIndex> | null = null;

/**
 * Bumped by `invalidateIndex`. A build that started before an invalidation
 * must not repopulate the cache with its stale snapshot.
 */
let generation = 0;

/** Event listeners for index changes. */
type IndexChangeListener = () => void;
const listeners: Set<IndexChangeListener> = new Set();

/**
 * Subscribe to index changes.
 * Returns an unsubscribe function.
 */
export function onIndexChange(listener: IndexChangeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Read every searchable table and build an index snapshot.
 * Pure with respect to cache/listener state: callers decide what to do with
 * the result, which keeps `rebuildIndex` out of the notification loop.
 */
async function buildIndexFromDatabase(): Promise<SearchIndex> {
  const [
    courses,
    topics,
    decks,
    flashcards,
    sources,
    chunks,
  ] = await Promise.all([
    db.courses.toArray(),
    db.topics.toArray(),
    db.decks.toArray(),
    db.flashcards.toArray(),
    db.sources.toArray(),
    db.chunks.toArray(),
  ]);

  // Build lookup maps for parent context
  const courseMap = new Map(courses.map((c) => [c.id, c.title]));

  // Map deck → course for flashcard navigation
  const deckCourseMap = new Map(decks.map((d) => [d.id, d.courseId]));

  const documents: SearchDocument[] = [];

  // Index courses
  for (const course of courses) {
    documents.push({
      id: course.id,
      type: "course",
      text: `${course.title} ${course.description ?? ""}`,
      result: {
        id: course.id,
        type: "course",
        title: course.title,
        excerpt: course.description,
        href: `/courses/${course.id}`,
      },
    });
  }

  // Index topics
  for (const topic of topics) {
    const courseTitle = courseMap.get(topic.courseId);
    documents.push({
      id: topic.id,
      type: "topic",
      text: topic.title,
      result: {
        id: topic.id,
        type: "topic",
        title: topic.title,
        href: `/courses/${topic.courseId}`,
        parent: courseTitle ? { type: "course", title: courseTitle } : undefined,
      },
    });
  }

  // Index decks
  for (const deck of decks) {
    const courseTitle = courseMap.get(deck.courseId);
    documents.push({
      id: deck.id,
      type: "deck",
      text: deck.title,
      result: {
        id: deck.id,
        type: "deck",
        title: deck.title,
        href: `/courses/${deck.courseId}/decks/${deck.id}`,
        parent: courseTitle ? { type: "course", title: courseTitle } : undefined,
      },
    });
  }

  // Index flashcards
  for (const card of flashcards) {
    const courseId = deckCourseMap.get(card.deckId);
    documents.push({
      id: card.id,
      type: "flashcard",
      text: `${card.prompt} ${card.answer}`,
      result: {
        id: card.id,
        type: "flashcard",
        title: card.prompt,
        excerpt: card.answer,
        href: courseId
          ? `/courses/${courseId}/decks/${card.deckId}`
          : `/study/${card.deckId}`,
      },
    });
  }

  // Index sources
  for (const source of sources) {
    documents.push({
      id: source.id,
      type: "source",
      text: `${source.title} ${source.rawContent}`,
      result: {
        id: source.id,
        type: "source",
        title: source.title,
        excerpt: source.rawContent.slice(0, 200),
        href: `/courses/${source.courseId}`,
      },
    });
  }

  // Index chunks
  for (const chunk of chunks) {
    // Find the source for this chunk to get course context
    const source = sources.find((s) => s.id === chunk.sourceId);
    documents.push({
      id: chunk.id,
      type: "chunk",
      text: chunk.content,
      result: {
        id: chunk.id,
        type: "chunk",
        title: chunk.content.slice(0, 80),
        excerpt: chunk.content,
        href: source ? `/courses/${source.courseId}` : "/courses",
        parent: source
          ? { type: "source", title: source.title }
          : undefined,
      },
    });
  }

  return buildIndex(documents);
}

/**
 * Build the search index from all Dexie data.
 *
 * Deliberately does NOT notify listeners: notification means "data changed",
 * and a listener that rebuilds on every notification would loop forever.
 * Concurrent callers share a single in-flight build.
 */
export function rebuildIndex(): Promise<SearchIndex> {
  if (inFlightBuild) return inFlightBuild;

  const buildGeneration = generation;
  const build: Promise<SearchIndex> = buildIndexFromDatabase()
    .then((index) => {
      // An invalidation during the read wins: never cache its stale snapshot.
      if (buildGeneration === generation) {
        cachedIndex = index;
      }
      return index;
    })
    .finally(() => {
      if (inFlightBuild === build) inFlightBuild = null;
    });

  inFlightBuild = build;
  return build;
}

/**
 * Get the current search index, rebuilding if necessary.
 */
export async function getIndex(): Promise<SearchIndex> {
  if (!cachedIndex) {
    return rebuildIndex();
  }
  return cachedIndex;
}

/**
 * Search across all indexed entities.
 * Returns ranked results sorted by relevance.
 */
export async function search(query: string): Promise<SearchResult[]> {
  const index = await getIndex();
  return searchEngine(index, query);
}

/**
 * Invalidate the search index.
 * Call after any CRUD operation that changes searchable data. Clears the
 * cache and tells consumers (e.g. the command palette) that their view is
 * stale; it must never start a rebuild itself, or a listener that reacts by
 * rebuilding would recreate the old infinite loop.
 */
export function invalidateIndex(): void {
  generation += 1;
  cachedIndex = null;
  // Detach from any build started before this invalidation so the next
  // consumer triggers a fresh read instead of joining a stale snapshot.
  inFlightBuild = null;
  notifyListeners();
}
