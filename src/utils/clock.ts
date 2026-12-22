/**
 * Time is injected, never read directly in a repository. A test can then run
 * a scheduler or an export against a fixed instant (DECISIONS.md D-06).
 */

export type Clock = () => number;

export const systemClock: Clock = () => Date.now();

/** A clock frozen at one instant. */
export function fixedClock(at = 0): Clock {
  return () => at;
}

/** A clock that moves by `step` milliseconds on each read. */
export function steppingClock(start = 0, step = 1): Clock {
  let current = start - step;
  return () => {
    current += step;
    return current;
  };
}

/** Whole minutes between two instants, rounded down, never negative. */
export function minutesBetween(from: number, to: number): number {
  return Math.max(0, Math.floor((to - from) / 60_000));
}
