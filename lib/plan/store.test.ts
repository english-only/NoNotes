import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import { getMananDatabase } from "@/lib/db/manan/database";
import { addPlanBlocks, listPlanBlocks } from "@/lib/db/manan/repositories";
import {
  canMoveBlock,
  movePlanBlock,
  replacePlannedBlocks,
  restorePlanBlock,
  sendBlockToBacklog,
} from "./store";

const db = getMananDatabase();

beforeEach(async () => {
  await db.planBlocks.clear();
});

describe("plan store", () => {
  it("replaces only planned blocks in the range and keeps done work", async () => {
    const [done] = await addPlanBlocks([
      { date: "2026-03-10", kind: "review", minutes: 20 },
    ]);
    await db.planBlocks.update(done.id, { state: "done" });
    const [planned] = await addPlanBlocks([
      { date: "2026-03-11", kind: "study", minutes: 30 },
    ]);

    const result = await replacePlannedBlocks(
      [{ date: "2026-03-11", kind: "study", courseId: "c1", topicId: "t1", minutes: 40, order: 0 }],
      { from: "2026-03-10", to: "2026-03-12" },
    );
    expect(result).toEqual({ removed: 1, added: 1 });

    const rows = await listPlanBlocks();
    expect(rows.some((row) => row.id === done.id && row.state === "done")).toBe(true);
    expect(rows.some((row) => row.id === planned.id)).toBe(false);
    expect(rows.find((row) => row.state === "planned")?.minutes).toBe(40);
  });

  it("refuses a move outside the spread and allows one inside it", async () => {
    const [block] = await addPlanBlocks([
      { date: "2026-03-10", kind: "practice", minutes: 20 },
    ]);

    const refused = await movePlanBlock(block.id, "2026-03-15", { spread: 2 });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toContain("Spread is 2 days");

    const moved = await movePlanBlock(block.id, "2026-03-11", { spread: 2 });
    expect(moved.ok).toBe(true);
    if (moved.ok) {
      expect(moved.block.date).toBe("2026-03-11");
      expect(moved.block.movedFrom).toBe("2026-03-10");
    }
  });

  it("sends a block to the backlog without deleting it, then restores it", async () => {
    const [block] = await addPlanBlocks([
      { date: "2026-03-10", kind: "paper", minutes: 45 },
    ]);
    await sendBlockToBacklog(block.id);
    expect((await db.planBlocks.get(block.id))?.state).toBe("skipped");

    await restorePlanBlock(block.id, "2026-03-12");
    const restored = await db.planBlocks.get(block.id);
    expect(restored?.state).toBe("planned");
    expect(restored?.date).toBe("2026-03-12");
  });

  it("measures the spread from the original day, not the last move", () => {
    expect(canMoveBlock({ date: "2026-03-11", movedFrom: "2026-03-10" }, "2026-03-12", 2)).toBe(true);
    expect(canMoveBlock({ date: "2026-03-11", movedFrom: "2026-03-10" }, "2026-03-20", 2)).toBe(false);
  });
});
