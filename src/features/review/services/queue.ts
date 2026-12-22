/**
 * Review queue construction (SPEC §12, R5-3).
 *
 * Pure functions: same cards and same clock give the same order. The queue is
 * built once per session and then held; it does not reshuffle underneath the
 * learner. Stale ids are pruned on resume, never revisited.
 */

import type { Card } from "@/lib/database/manan/schema";

export type ReviewQueueStats = {
  total: number;
  overdue: number;
  newCards: number;
  learning: number;
};

export function isNewCard(card: Card): boolean {
  return card.fsrs.reps === 0;
}

export function isLearningCard(card: Card): boolean {
  return card.fsrs.state === 1 || card.fsrs.state === 3;
}

/**
 * Overdue reviews first, then reviews due today, then new cards. Inside a
 * group the oldest due date wins; course and id break ties so two runs agree.
 */
export function buildReviewQueue(cards: Card[], now: number): Card[] {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();

  const rank = (card: Card): number => {
    const overdue = card.dueAt < todayStart;
    if (isNewCard(card)) return overdue ? 2 : 3;
    return overdue ? 0 : 1;
  };

  return cards
    .filter((card) => card.deletedAt === null && card.suspendedAt === null)
    .slice()
    .sort((a, b) => {
      const byRank = rank(a) - rank(b);
      if (byRank !== 0) return byRank;
      if (a.dueAt !== b.dueAt) return a.dueAt - b.dueAt;
      if (a.courseId !== b.courseId) return a.courseId.localeCompare(b.courseId);
      return a.id.localeCompare(b.id);
    });
}

export function queueStats(cards: Card[], now: number): ReviewQueueStats {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();
  return {
    total: cards.length,
    overdue: cards.filter((card) => card.dueAt < todayStart).length,
    newCards: cards.filter(isNewCard).length,
    learning: cards.filter(isLearningCard).length,
  };
}

/** The next due instant across all cards, or null when nothing is scheduled. */
export function nextDueAt(cards: Card[], now: number): number | null {
  const future = cards
    .filter(
      (card) =>
        card.deletedAt === null &&
        card.suspendedAt === null &&
        card.dueAt > now,
    )
    .map((card) => card.dueAt)
    .sort((a, b) => a - b);
  return future[0] ?? null;
}

/** Removes duplicates while keeping first appearance order. */
export function uniqueCardIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}
