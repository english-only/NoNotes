import { describe, expect, it } from "vitest";

import {
  accumulateSeconds,
  elapsedMinutes,
  formatCountdown,
  nextSubmitPhase,
  remainingMs,
  shouldAutoSubmit,
  timerSnapshot,
  WARNING_MS,
} from "./timer";

const START = Date.parse("2026-10-01T09:00:00Z");

describe("formatCountdown", () => {
  it("shows minutes under an hour and hours above", () => {
    expect(formatCountdown(9 * 60_000 + 5000)).toBe("9:05");
    expect(formatCountdown(3_725_000)).toBe("1:02:05");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-5000)).toBe("0:00");
  });
});

describe("timerSnapshot", () => {
  it("counts down and reports progress", () => {
    const snapshot = timerSnapshot(START, 120, START + 30 * 60_000);
    expect(snapshot.remainingMs).toBe(90 * 60_000);
    expect(snapshot.elapsedMs).toBe(30 * 60_000);
    expect(snapshot.progress).toBeCloseTo(0.25);
    expect(snapshot.expired).toBe(false);
    expect(snapshot.warning).toBe(false);
  });

  it("warns inside the last five minutes", () => {
    expect(timerSnapshot(START, 120, START + 116 * 60_000).warning).toBe(true);
    expect(timerSnapshot(START, 120, START + 115 * 60_000).warning).toBe(true);
    expect(timerSnapshot(START, 120, START + 114.9 * 60_000).warning).toBe(false);
    expect(WARNING_MS).toBe(300_000);
  });

  it("clamps at zero when the clock runs over", () => {
    const snapshot = timerSnapshot(START, 10, START + 60 * 60_000);
    expect(snapshot.remainingMs).toBe(0);
    expect(snapshot.expired).toBe(true);
    expect(snapshot.progress).toBe(1);
  });

  it("handles a clock that runs backwards without going negative", () => {
    const snapshot = timerSnapshot(START, 60, START - 30_000);
    expect(snapshot.elapsedMs).toBe(0);
    expect(snapshot.progress).toBe(0);
    expect(snapshot.remainingMs).toBe(60 * 60_000);
  });
});

describe("remaining and elapsed minutes", () => {
  it("never returns a negative remaining time", () => {
    expect(remainingMs(START, 60, START + 90 * 60_000)).toBe(0);
  });

  it("caps elapsed minutes at the paper duration", () => {
    expect(elapsedMinutes(START, 60, START + 42 * 60_000)).toBe(42);
    expect(elapsedMinutes(START, 60, START + 24 * 60 * 60_000)).toBe(60);
  });
});

describe("submit transitions", () => {
  it("goes editing → submitting → marking → submitted", () => {
    let phase = nextSubmitPhase("editing", "request");
    expect(phase).toBe("submitting");
    phase = nextSubmitPhase(phase, "mark");
    expect(phase).toBe("marking");
    phase = nextSubmitPhase(phase, "done");
    expect(phase).toBe("submitted");
  });

  it("ignores a second request while submitting or after submit", () => {
    expect(nextSubmitPhase("submitting", "request")).toBe("submitting");
    expect(nextSubmitPhase("submitted", "request")).toBe("submitted");
    expect(nextSubmitPhase("submitted", "fail")).toBe("submitted");
  });

  it("falls back to self-marking when AI marking fails", () => {
    expect(nextSubmitPhase("marking", "fail")).toBe("self");
    expect(nextSubmitPhase("marking", "need-self")).toBe("self");
  });

  it("returns to editing only when the submit itself failed", () => {
    expect(nextSubmitPhase("submitting", "reset")).toBe("editing");
    expect(nextSubmitPhase("marking", "reset")).toBe("marking");
  });
});

describe("auto submit", () => {
  const expired = timerSnapshot(START, 1, START + 2 * 60_000);

  it("fires once, only while editing", () => {
    expect(shouldAutoSubmit(expired, "editing", false)).toBe(true);
    expect(shouldAutoSubmit(expired, "editing", true)).toBe(false);
    expect(shouldAutoSubmit(expired, "marking", false)).toBe(false);
    expect(shouldAutoSubmit(timerSnapshot(START, 60, START + 1000), "editing", false)).toBe(false);
  });
});

describe("accumulateSeconds", () => {
  it("adds focused time and clamps to the paper", () => {
    expect(accumulateSeconds(10, START, START + 5000, 60)).toBe(15);
    expect(accumulateSeconds(10, null, START + 5000, 60)).toBe(10);
    expect(accumulateSeconds(3590, START, START + 60_000, 60)).toBe(3600);
  });
});
