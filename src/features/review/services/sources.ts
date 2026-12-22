/**
 * Resolves a card's first source chunk into a title and a page, so the
 * learner can jump to the paragraph the card came from (SPEC [12.5]).
 */

import { resolveRepositoryAccess } from "@/lib/database/backend-access";
import { getMananDatabase } from "@/lib/database/manan/client";

export type CardSource = {
  sourceId: string;
  title: string;
  page: number | null;
  href: string;
};

function toCardSource(
  source: { id: string; title: string },
  page: number | null,
): CardSource {
  return {
    sourceId: source.id,
    title: source.title,
    page,
    href: `/library/${source.id}${page ? `?page=${page}` : ""}`,
  };
}

export async function resolveCardSource(
  chunkIds: string[],
): Promise<CardSource | null> {
  if (chunkIds.length === 0) return null;
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    const repository = access.repository;
    const chunk = await repository.getChunk(chunkIds[0]!);
    if (!chunk) return null;
    const source = await repository.getSource(chunk.sourceId);
    if (!source || source.deletedAt !== null) return null;
    return toCardSource(source, chunk.page);
  }
  const db = getMananDatabase();
  const chunk = await db.chunks.get(chunkIds[0]);
  if (!chunk) return null;
  const source = await db.sources.get(chunk.sourceId);
  if (!source || source.deletedAt !== null) return null;
  return toCardSource(source, chunk.page);
}
