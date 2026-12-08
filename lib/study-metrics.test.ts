// @vitest-environment jsdom
/**
 * Tests for the local M4/M5 measurement hooks (PRD §8.1, Phase 2 deliverable
 * 5): ring-buffer storage, the completion-rate math including its empty-sample
 * null, and degradation when storage throws.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  SESSION_METRICS_KEY,
  markRatingStart,
  measureRatingToRender,
  readSessionEvents,
  recordSessionEvent,
  sessionCompletionRate,
} from "./study-metrics";

// This jsdom environment ships without window.localStorage (Node requires
// --localstorage-file), so tests install a Map-backed stub — the same pattern
// as lib/ai/config.test.ts. The throwStorage flag lets individual tests make
// setItem fail like a quota error.
const backing = new Map<string, string>();
let throwOnSet = false;

function installStorage() {
  backing.clear();
  throwOnSet = false;
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: vi.fn((k: string) => backing.get(k) ?? null),
      setItem: vi.fn((k: string, v: string) => {
        if (throwOnSet) throw new Error("quota");
        backing.set(k, v);
      }),
      removeItem: vi.fn((k: string) => backing.delete(k)),
      clear: vi.fn(() => backing.clear()),
    },
  });
}

beforeEach(() => {
  installStorage();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("recordSessionEvent / readSessionEvents", () => {
  it("round-trips a started event", () => {
    recordSessionEvent({ type: "session_started", dueCount: 5 });
    const events = readSessionEvents();
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("session_started");
    expect(events[0].dueCount).toBe(5);
    expect(typeof events[0].at).toBe("number");
  });

  it("keeps the buffer bounded at 200 events (ring buffer)", () => {
    for (let i = 0; i < 230; i++) {
      recordSessionEvent({ type: "session_started", dueCount: i });
    }
    const events = readSessionEvents();
    expect(events).toHaveLength(200);
    // Oldest dropped first: the first survivor is event #30.
    expect(events[0].dueCount).toBe(30);
    expect(events[199].dueCount).toBe(229);
  });

  it("ignores corrupt storage instead of throwing", () => {
    window.localStorage.setItem(SESSION_METRICS_KEY, "{not json");
    expect(readSessionEvents()).toEqual([]);
    // And a subsequent record recovers from the corrupt value.
    recordSessionEvent({ type: "session_completed" });
    expect(readSessionEvents()).toHaveLength(1);
  });

  it("drops malformed entries from parsed storage", () => {
    window.localStorage.setItem(
      SESSION_METRICS_KEY,
      JSON.stringify([
        { type: "session_started", at: 1 },
        { type: "bogus", at: 2 },
        null,
        "nonsense",
      ])
    );
    expect(readSessionEvents()).toEqual([{ type: "session_started", at: 1 }]);
  });

  it("survives a throwing localStorage (quota/blocked)", () => {
    throwOnSet = true;
    expect(() =>
      recordSessionEvent({ type: "session_started" })
    ).not.toThrow();
  });
});

describe("sessionCompletionRate", () => {
  it("returns null on an empty sample (never 0% or 100% off nothing)", () => {
    expect(sessionCompletionRate([])).toBeNull();
  });

  it("computes completed / started", () => {
    const rate = sessionCompletionRate([
      { type: "session_started", at: 1 },
      { type: "session_completed", at: 2 },
      { type: "session_started", at: 3 },
      { type: "session_started", at: 4 },
      { type: "session_completed", at: 5 },
    ]);
    expect(rate).toBeCloseTo(2 / 3);
  });

  it("reads from storage by default", () => {
    recordSessionEvent({ type: "session_started" });
    recordSessionEvent({ type: "session_completed" });
    expect(sessionCompletionRate()).toBe(1);
  });
});

describe("M5 rating measure", () => {
  it("returns null when no start mark exists", () => {
    expect(measureRatingToRender()).toBeNull();
  });

  it("measures start → now as a non-negative duration", () => {
    markRatingStart();
    const duration = measureRatingToRender();
    expect(duration).not.toBeNull();
    expect(duration!).toBeGreaterThanOrEqual(0);
    // The mark is consumed; a second measure without a new start is null.
    expect(measureRatingToRender()).toBeNull();
  });
});
