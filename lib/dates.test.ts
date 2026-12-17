import { describe, expect, it } from "vitest";

import {
  addDays,
  dateKey,
  daysUntil,
  formatClock,
  formatMinutes,
  parseDateKey,
  relativeDay,
  startOfDay,
} from "./dates";

describe("local dates", () => {
  it("keys and parses a local calendar date without a UTC shift", () => {
    const date = new Date(2026, 2, 10, 23, 45);
    expect(dateKey(date)).toBe("2026-03-10");
    const parsed = parseDateKey("2026-03-10");
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(2);
    expect(parsed.getDate()).toBe(10);
  });

  it("counts days from today, signed", () => {
    const today = new Date(2026, 2, 10, 15, 0);
    expect(daysUntil("2026-03-10", today)).toBe(0);
    expect(daysUntil("2026-03-12", today)).toBe(2);
    expect(daysUntil("2026-03-08", today)).toBe(-2);
  });

  it("adds days across a month boundary and starts the day at midnight", () => {
    expect(dateKey(addDays(new Date(2026, 2, 31), 1))).toBe("2026-04-01");
    const start = startOfDay(new Date(2026, 2, 10, 18, 30));
    expect([start.getHours(), start.getMinutes()]).toEqual([0, 0]);
  });

  it("describes relative days", () => {
    const today = new Date(2026, 2, 10);
    expect(relativeDay("2026-03-10", today)).toBe("Today");
    expect(relativeDay("2026-03-11", today)).toBe("Tomorrow");
    expect(relativeDay("2026-03-09", today)).toBe("Yesterday");
    expect(relativeDay("2026-03-15", today)).toBe("In 5 days");
    expect(relativeDay("2026-03-05", today)).toBe("5 days ago");
  });

  it("formats study minutes and a 24-hour clock", () => {
    expect(formatMinutes(25)).toBe("25 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(135)).toBe("2 h 15 min");
    expect(formatClock("16:05")).toMatch(/4:05\s?pm/i);
  });
});
