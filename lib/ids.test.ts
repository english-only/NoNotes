import { describe, expect, it } from "vitest";

import { fixedClock, minutesBetween, steppingClock } from "./clock";
import { compositeId, isId, newId, timeOfId } from "./ids";

describe("ids", () => {
  it("makes a version 7 uuid with the right shape and variant", () => {
    const id = newId(fixedClock(1_766_000_000_000));

    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(isId(id)).toBe(true);
  });

  it("sorts in creation order", () => {
    const clock = steppingClock(1_766_000_000_000, 1);
    const ids = Array.from({ length: 200 }, () => newId(clock));

    expect(ids).toEqual([...ids].sort());
  });

  it("stays unique and ordered within one millisecond", () => {
    const clock = fixedClock(1_766_000_000_000);
    const ids = Array.from({ length: 1_000 }, () => newId(clock));

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...ids].sort());
  });

  it("encodes the clock in the first bits", () => {
    const at = 1_766_000_000_123;
    expect(timeOfId(newId(fixedClock(at)))).toBe(at);
  });

  it("rejects a value that is not a uuid", () => {
    expect(isId("not-an-id")).toBe(false);
    expect(isId(42)).toBe(false);
  });

  it("joins composite ids with a colon", () => {
    expect(compositeId("course-1", "point-9")).toBe("course-1:point-9");
  });
});

describe("clock", () => {
  it("freezes on a fixed instant", () => {
    const clock = fixedClock(1234);
    expect([clock(), clock()]).toEqual([1234, 1234]);
  });

  it("steps by a fixed amount", () => {
    const clock = steppingClock(0, 5);
    expect([clock(), clock(), clock()]).toEqual([0, 5, 10]);
  });

  it("counts whole minutes and never goes negative", () => {
    expect(minutesBetween(0, 59_999)).toBe(0);
    expect(minutesBetween(0, 60_000)).toBe(1);
    expect(minutesBetween(60_000, 0)).toBe(0);
  });
});
