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
import { addPlanBlocks, listPlanBlocks } from "@/lib/database/manan/repositories";
import type { PlanBlock } from "@/lib/database/manan/schema";
import {
  canMoveBlock,
  deletePlanBlock,
  movePlanBlock,
  replacePlannedBlocks,
  restorePlanBlock,
  sendBlockToBacklog,
  setPlanBlockState,
} from "./store";

const db = getMananDatabase();

beforeEach(async () => {
  __resetActiveBackendForTests();
  await db.planBlocks.clear();
});

afterEach(() => {
  __resetActiveBackendForTests();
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

const T0 = 1_760_000_000_000;

function planBlock(overrides: Partial<PlanBlock> = {}): PlanBlock {
  return {
    id: "block-1",
    date: "2026-03-10",
    kind: "review",
    courseId: null,
    topicId: null,
    minutes: 20,
    state: "planned",
    movedFrom: null,
    order: 0,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

describe("plan store — hosted dispatch", () => {
  it("replaces only planned blocks in range, keeping done and skipped rows", async () => {
    const listHosted = vi.fn(async (_from?: string, _to?: string) => {
      void _from;
      void _to;
      return [
        planBlock({ id: "done", date: "2026-03-10", state: "done" }),
        planBlock({ id: "skipped", date: "2026-03-11", state: "skipped" }),
        planBlock({ id: "planned", date: "2026-03-12", state: "planned" }),
        planBlock({ id: "outside", date: "2026-04-01", state: "planned" }),
      ];
    });
    const deleteHosted = vi.fn(async (_id: string, _now?: () => number) => {
      void _id;
      void _now;
    });
    const addHosted = vi.fn(async (_inputs: unknown, _now?: () => number) => {
      void _inputs;
      void _now;
      return [];
    });
    setHostedRepositoryForTests({
      listPlanBlocks: listHosted,
      deletePlanBlock: deleteHosted,
      addPlanBlocks: addHosted,
    } as unknown as HostedRepositories);

    const result = await replacePlannedBlocks(
      [
        {
          date: "2026-03-13",
          kind: "study",
          courseId: "c1",
          topicId: "t1",
          minutes: 999,
          order: 0,
        },
      ],
      { from: "2026-03-10", to: "2026-03-12" },
      T0,
    );
    expect(result).toEqual({ removed: 1, added: 1 });
    expect(listHosted).toHaveBeenCalledWith("2026-03-10", "2026-03-12");
    expect(deleteHosted).toHaveBeenCalledTimes(1);
    expect(deleteHosted.mock.calls[0]?.[0]).toBe("planned");
    expect(deleteHosted.mock.calls[0]?.[1]?.()).toBe(T0);
    expect(addHosted).toHaveBeenCalledWith(
      [
        {
          date: "2026-03-13",
          kind: "study",
          courseId: "c1",
          topicId: "t1",
          minutes: 180,
          order: 0,
        },
      ],
      expect.any(Function),
    );
    expect(addHosted.mock.calls[0]?.[1]?.()).toBe(T0);
    expect(await db.planBlocks.count()).toBe(0);
  });

  it("refuses a spread-breaking move and updates within the spread", async () => {
    const block = planBlock();
    const listHosted = vi.fn(async (_from?: string, _to?: string) => {
      void _from;
      void _to;
      return [block];
    });
    const updateHosted = vi.fn(
      async (_id: string, _patch: unknown, _now?: () => number) => {
        void _id;
        void _patch;
        void _now;
      },
    );
    setHostedRepositoryForTests({
      listPlanBlocks: listHosted,
      updatePlanBlock: updateHosted,
    } as unknown as HostedRepositories);

    const refused = await movePlanBlock("block-1", "2026-03-15", {
      spread: 2,
      now: T0 + 100,
    });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toContain("Spread is 2 days");
    expect(updateHosted).not.toHaveBeenCalled();

    const moved = await movePlanBlock("block-1", "2026-03-11", {
      spread: 2,
      now: T0 + 100,
    });
    expect(moved).toEqual({
      ok: true,
      block: {
        ...block,
        date: "2026-03-11",
        movedFrom: "2026-03-10",
        updatedAt: T0 + 100,
      },
    });
    expect(updateHosted).toHaveBeenCalledWith(
      "block-1",
      { date: "2026-03-11", movedFrom: "2026-03-10" },
      expect.any(Function),
    );
    expect(updateHosted.mock.calls[0]?.[2]?.()).toBe(T0 + 100);

    const missing = await movePlanBlock("missing", "2026-03-11", {
      spread: 2,
      now: T0 + 100,
    });
    expect(missing).toEqual({ ok: false, reason: "That block no longer exists." });
  });

  it("handles state, backlog, restore and delete through plan_blocks only", async () => {
    const block = planBlock({ state: "skipped", date: "2026-03-10" });
    const listHosted = vi.fn(async (_from?: string, _to?: string) => {
      void _from;
      void _to;
      return [block];
    });
    const updateHosted = vi.fn(
      async (_id: string, _patch: unknown, _now?: () => number) => {
        void _id;
        void _patch;
        void _now;
      },
    );
    const deleteHosted = vi.fn(async (_id: string, _now?: () => number) => {
      void _id;
      void _now;
    });
    setHostedRepositoryForTests({
      listPlanBlocks: listHosted,
      updatePlanBlock: updateHosted,
      deletePlanBlock: deleteHosted,
    } as unknown as HostedRepositories);

    await setPlanBlockState("block-1", "done", T0 + 1);
    expect(updateHosted).toHaveBeenLastCalledWith(
      "block-1",
      { state: "done" },
      expect.any(Function),
    );
    await sendBlockToBacklog("block-1", T0 + 2);
    expect(updateHosted).toHaveBeenLastCalledWith(
      "block-1",
      { state: "skipped" },
      expect.any(Function),
    );
    await restorePlanBlock("block-1", "2026-03-12", T0 + 3);
    expect(updateHosted).toHaveBeenLastCalledWith(
      "block-1",
      { date: "2026-03-12", state: "planned", movedFrom: "2026-03-10" },
      expect.any(Function),
    );
    await restorePlanBlock("missing", "2026-03-12", T0 + 4);
    expect(updateHosted).toHaveBeenCalledTimes(3);

    await deletePlanBlock("block-1");
    expect(deleteHosted).toHaveBeenCalledWith("block-1");
    expect(await db.planBlocks.count()).toBe(0);
  });

  it("throws HostedAuthRequiredError when signed out instead of touching Dexie", async () => {
    setActiveBackendForTests({ kind: "unauthenticated" });
    await expect(
      replacePlannedBlocks([], { from: "2026-03-10", to: "2026-03-12" }, T0),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
    await expect(
      movePlanBlock("block-1", "2026-03-11", { spread: 2, now: T0 }),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
    await expect(setPlanBlockState("block-1", "done", T0)).rejects.toBeInstanceOf(
      HostedAuthRequiredError,
    );
    await expect(restorePlanBlock("block-1", "2026-03-11", T0)).rejects.toBeInstanceOf(
      HostedAuthRequiredError,
    );
    await expect(deletePlanBlock("block-1")).rejects.toBeInstanceOf(
      HostedAuthRequiredError,
    );
    expect(await db.planBlocks.count()).toBe(0);
  });
});
