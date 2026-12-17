/**
 * Resolves a card's first source chunk into a title and a page, so the
 * learner can jump to the paragraph the card came from (SPEC [12.5]).
 */

import { getMananDatabase } from "@/lib/db/manan/client";

export type CardSource = {
  sourceId: string;
  title: string;
  page: number | null;
  href: string;
};

export async function resolveCardSource(
  chunkIds: string[],
): Promise<CardSource | null> {
  if (chunkIds.length === 0) return null;
  const db = getMananDatabase();
  const chunk = await db.chunks.get(chunkIds[0]);
  if (!chunk) return null;
  const source = await db.sources.get(chunk.sourceId);
  if (!source || source.deletedAt !== null) return null;
  const page = chunk.page;
  return {
    sourceId: source.id,
    title: source.title,
    page,
    href: `/library/${source.id}${page ? `?page=${page}` : ""}`,
  };
}
