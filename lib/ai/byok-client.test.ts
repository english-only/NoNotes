// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BYOK_DAILY_CHAT_LIMIT,
  BYOK_DAILY_MARKING_LIMIT,
  byokDayKey,
} from "./byok-policy";
import {
  BYOK_USAGE_STORAGE_KEY,
  checkAndConsumeByokRequest,
  checkByokClientRequest,
  loadByokUsage,
  recordByokClientUse,
  resetByokClientUsage,
} from "./byok-client";

const NOW = Date.parse("2026-12-17T10:00:00Z");

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

let local: Storage;

beforeEach(() => {
  local = memoryStorage();
  vi.stubGlobal("localStorage", local);
  resetByokClientUsage();
});

afterEach(() => {
  resetByokClientUsage();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("BYOK client usage store", () => {
  it("starts empty for the current UTC day and persists only counters", () => {
    expect(loadByokUsage(NOW)).toEqual({
      day: byokDayKey(NOW),
      chatCount: 0,
      markingCount: 0,
    });

    recordByokClientUse("basic_chat", NOW);
    const raw = local.getItem(BYOK_USAGE_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? "{}")).toEqual({
      day: byokDayKey(NOW),
      chatCount: 1,
      markingCount: 0,
    });
    // No key-shaped or secret-shaped fields in the usage record.
    expect(raw).not.toMatch(/key|token|sk-|secret|prompt/i);
  });

  it("keeps chat and marking counters separate and checks before consuming", () => {
    const check = checkByokClientRequest({ feature: "basic_chat", now: NOW });
    expect(check.allowed).toBe(true);
    // Checking does not consume.
    expect(loadByokUsage(NOW).chatCount).toBe(0);

    recordByokClientUse("basic_marking", NOW);
    const usage = loadByokUsage(NOW);
    expect(usage.chatCount).toBe(0);
    expect(usage.markingCount).toBe(1);
  });

  it("enforces the daily chat cap and resets on UTC rollover", () => {
    for (let i = 0; i < BYOK_DAILY_CHAT_LIMIT; i += 1) {
      expect(checkByokClientRequest({ feature: "basic_chat", now: NOW }).allowed).toBe(true);
      recordByokClientUse("basic_chat", NOW);
    }
    const capped = checkByokClientRequest({ feature: "basic_chat", now: NOW });
    expect(capped.allowed).toBe(false);
    if (!capped.allowed) {
      expect(capped.reason).toBe("daily_cap_reached");
      expect(capped.message).toMatch(/Daily BYO chat limit/i);
    }

    const nextDay = NOW + 24 * 60 * 60 * 1000;
    const fresh = loadByokUsage(nextDay);
    expect(fresh.chatCount).toBe(0);
    expect(checkByokClientRequest({ feature: "basic_chat", now: nextDay }).allowed).toBe(true);
  });

  it("enforces the daily marking cap and refuses multi-item marking", () => {
    const batch = checkByokClientRequest({
      feature: "basic_marking",
      itemCount: 2,
      now: NOW,
    });
    expect(batch.allowed).toBe(false);
    if (!batch.allowed) expect(batch.reason).toBe("single_item_only");

    for (let i = 0; i < BYOK_DAILY_MARKING_LIMIT; i += 1) {
      const consumed = checkAndConsumeByokRequest({
        feature: "basic_marking",
        itemCount: 1,
        now: NOW,
      });
      expect(consumed.allowed).toBe(true);
    }
    const capped = checkByokClientRequest({
      feature: "basic_marking",
      itemCount: 1,
      now: NOW,
    });
    expect(capped.allowed).toBe(false);
    if (!capped.allowed) expect(capped.reason).toBe("daily_cap_reached");
    expect(loadByokUsage(NOW).markingCount).toBe(BYOK_DAILY_MARKING_LIMIT);
    expect(loadByokUsage(NOW).chatCount).toBe(0);
  });

  it("refuses hosted-only features without consuming anything", () => {
    for (const feature of [
      "bulk_generation",
      "full_paper_generation",
      "cross_feature_actions",
      "agent_tools",
    ]) {
      const result = checkByokClientRequest({ feature, now: NOW });
      expect(result.allowed).toBe(false);
      if (!result.allowed) {
        expect(result.reason).toBe("feature_locked");
        expect(result.message).toMatch(/hosted credits/i);
      }
    }
    expect(loadByokUsage(NOW).chatCount).toBe(0);
    expect(loadByokUsage(NOW).markingCount).toBe(0);
  });

  it("treats corrupt or malformed stored usage as a fresh day", () => {
    local.setItem(BYOK_USAGE_STORAGE_KEY, "{not json");
    expect(loadByokUsage(NOW)).toEqual({
      day: byokDayKey(NOW),
      chatCount: 0,
      markingCount: 0,
    });

    local.setItem(
      BYOK_USAGE_STORAGE_KEY,
      JSON.stringify({ day: byokDayKey(NOW), chatCount: "lots", markingCount: -5 }),
    );
    expect(loadByokUsage(NOW)).toEqual({
      day: byokDayKey(NOW),
      chatCount: 0,
      markingCount: 0,
    });
  });

  it("still enforces the cap in memory when localStorage throws", () => {
    vi.spyOn(local, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(local, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });

    for (let i = 0; i < BYOK_DAILY_CHAT_LIMIT; i += 1) {
      recordByokClientUse("basic_chat", NOW);
    }
    const capped = checkByokClientRequest({ feature: "basic_chat", now: NOW });
    expect(capped.allowed).toBe(false);
    if (!capped.allowed) expect(capped.reason).toBe("daily_cap_reached");
  });
});
