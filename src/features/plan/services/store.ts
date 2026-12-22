/**
 * Plan writes that need more than one row (SPEC [15.2]–[15.5]).
 *
 * The shared repositories own single-row plan writes. This module owns the
 * two operations that must be atomic and are plan-specific:
 * - replace the proposed blocks in a date range, keeping every done block;
 * - move a block within the spread.
 *
 * It never writes a card, a review log or a due date. Plan proposes; FSRS
 * decides (A-13).
 */

import { resolveRepositoryAccess } from "@/lib/database/backend-access";
import { notifyMananDataChanged } from "@/lib/database/events";
import { getMananDatabase } from "@/lib/database/manan/database";
import type {
  PlanBlock,
  PlanBlockKind,
  PlanBlockState,
} from "@/lib/database/manan/schema";
import { daysUntil, parseDateKey } from "@/utils/dates";
import { newId } from "@/utils/ids";

export type PlannedBlockInput = {
  date: string;
  kind: PlanBlockKind;
  courseId: string | null;
  topicId: string | null;
  minutes: number;
  order: number;
};

export type ReplaceResult = {
  removed: number;
  added: number;
};

/**
 * Deletes only the proposed blocks inside the range, in one transaction. A
 * done or backlogged block is evidence of real work and is never replaced.
 */
export async function replacePlannedBlocks(
  inputs: ReadonlyArray<PlannedBlockInput>,
  range: { from: string; to: string },
  now = Date.now(),
): Promise<ReplaceResult> {
  const minutes = (value: number) =>
    Math.max(5, Math.min(180, Math.round(value)));
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    const repository = access.repository;
    const existing = (await repository.listPlanBlocks(range.from, range.to)).filter(
      (block) =>
        block.date >= range.from &&
        block.date <= range.to &&
        block.state === "planned",
    );
    for (const block of existing) {
      await repository.deletePlanBlock(block.id, () => now);
    }
    const nextInputs = inputs.map((input) => ({
      date: input.date,
      kind: input.kind,
      courseId: input.courseId,
      topicId: input.topicId,
      minutes: minutes(input.minutes),
      order: input.order,
    }));
    if (nextInputs.length) {
      await repository.addPlanBlocks(nextInputs, () => now);
    }
    notifyMananDataChanged();
    return { removed: existing.length, added: nextInputs.length };
  }
  const db = getMananDatabase();
  const rows: PlanBlock[] = inputs.map((input) => ({
    id: newId(() => now),
    date: input.date,
    kind: input.kind,
    courseId: input.courseId,
    topicId: input.topicId,
    minutes: minutes(input.minutes),
    state: "planned",
    movedFrom: null,
    order: input.order,
    createdAt: now,
    updatedAt: now,
  }));

  return db.transaction("rw", db.planBlocks, async () => {
    const existing = await db.planBlocks
      .filter(
        (block) =>
          block.date >= range.from &&
          block.date <= range.to &&
          block.state === "planned",
      )
      .toArray();
    if (existing.length) {
      await db.planBlocks.bulkDelete(existing.map((block) => block.id));
    }
    if (rows.length) await db.planBlocks.bulkAdd(rows);
    return { removed: existing.length, added: rows.length };
  });
}

export type MoveResult =
  | { ok: true; block: PlanBlock }
  | { ok: false; reason: string };

/** True when `toDate` is within `spread` days of the block's origin. */
export function canMoveBlock(
  block: Pick<PlanBlock, "date" | "movedFrom">,
  toDate: string,
  spread: number,
): boolean {
  const origin = block.movedFrom ?? block.date;
  const distance = Math.abs(daysUntil(toDate, parseDateKey(origin)));
  return distance <= Math.max(0, spread);
}

export async function movePlanBlock(
  blockId: string,
  toDate: string,
  options: { spread: number; now?: number },
): Promise<MoveResult> {
  const now = options.now ?? Date.now();
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    const repository = access.repository;
    const blocks = await repository.listPlanBlocks();
    const block = blocks.find((entry) => entry.id === blockId);
    if (!block) return { ok: false, reason: "That block no longer exists." };
    if (!canMoveBlock(block, toDate, options.spread)) {
      return {
        ok: false,
        reason: `Spread is ${options.spread} ${options.spread === 1 ? "day" : "days"}. Raise it to move this block further.`,
      };
    }
    const movedFrom = block.movedFrom ?? block.date;
    await repository.updatePlanBlock(
      blockId,
      { date: toDate, movedFrom },
      () => now,
    );
    notifyMananDataChanged();
    return {
      ok: true,
      block: { ...block, date: toDate, movedFrom, updatedAt: now },
    };
  }
  const db = getMananDatabase();
  return db.transaction("rw", db.planBlocks, async () => {
    const block = await db.planBlocks.get(blockId);
    if (!block) return { ok: false, reason: "That block no longer exists." };
    if (!canMoveBlock(block, toDate, options.spread)) {
      return {
        ok: false,
        reason: `Spread is ${options.spread} ${options.spread === 1 ? "day" : "days"}. Raise it to move this block further.`,
      };
    }
    const updated: PlanBlock = {
      ...block,
      date: toDate,
      movedFrom: block.movedFrom ?? block.date,
      updatedAt: now,
    };
    await db.planBlocks.put(updated);
    return { ok: true, block: updated };
  });
}

export async function setPlanBlockState(
  blockId: string,
  state: PlanBlockState,
  now = Date.now(),
): Promise<void> {
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    await access.repository.updatePlanBlock(blockId, { state }, () => now);
    notifyMananDataChanged();
    return;
  }
  await getMananDatabase().planBlocks.update(blockId, { state, updatedAt: now });
}

/** Backlog is a skip that keeps the row (SPEC [15.3]). */
export async function sendBlockToBacklog(
  blockId: string,
  now = Date.now(),
): Promise<void> {
  await setPlanBlockState(blockId, "skipped", now);
}

/** Restores a backlog or missed block onto a chosen day. */
export async function restorePlanBlock(
  blockId: string,
  date: string,
  now = Date.now(),
): Promise<void> {
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    const repository = access.repository;
    const blocks = await repository.listPlanBlocks();
    const block = blocks.find((entry) => entry.id === blockId);
    if (!block) return;
    await repository.updatePlanBlock(
      blockId,
      {
        date,
        state: "planned",
        movedFrom: block.movedFrom ?? block.date,
      },
      () => now,
    );
    notifyMananDataChanged();
    return;
  }
  const db = getMananDatabase();
  const block = await db.planBlocks.get(blockId);
  if (!block) return;
  await db.planBlocks.put({
    ...block,
    date,
    state: "planned",
    movedFrom: block.movedFrom ?? block.date,
    updatedAt: now,
  });
}

export async function deletePlanBlock(blockId: string): Promise<void> {
  const access = await resolveRepositoryAccess();
  if (access.kind === "hosted") {
    await access.repository.deletePlanBlock(blockId);
    notifyMananDataChanged();
    return;
  }
  await getMananDatabase().planBlocks.delete(blockId);
}
