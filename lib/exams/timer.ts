/**
 * Timed-paper maths. Pure, so the same rules apply to the visible clock, the
 * warning, the auto-submit and the tests.
 */

export const WARNING_MS = 5 * 60_000;

export type TimerSnapshot = {
  remainingMs: number;
  elapsedMs: number;
  totalMs: number;
  expired: boolean;
  warning: boolean;
  /** 0 → 1, clamped. The width of the time bar. */
  progress: number;
  label: string;
};

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const two = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}

export function remainingMs(
  startedAt: number,
  durationMinutes: number,
  now: number,
): number {
  const total = Math.max(0, durationMinutes) * 60_000;
  return Math.max(0, startedAt + total - now);
}

export function timerSnapshot(
  startedAt: number,
  durationMinutes: number,
  now: number,
): TimerSnapshot {
  const totalMs = Math.max(0, durationMinutes) * 60_000;
  const elapsed = Math.max(0, Math.min(totalMs, now - startedAt));
  const remaining = Math.max(0, totalMs - elapsed);
  return {
    remainingMs: remaining,
    elapsedMs: elapsed,
    totalMs,
    expired: remaining === 0,
    warning: remaining > 0 && remaining <= WARNING_MS,
    progress: totalMs === 0 ? 1 : Math.min(1, elapsed / totalMs),
    label: formatCountdown(remaining),
  };
}

/** How long the paper took, in minutes, clamped to the paper's duration. */
export function elapsedMinutes(startedAt: number, durationMinutes: number, submittedAt: number): number {
  const capped = Math.min(submittedAt, startedAt + durationMinutes * 60_000);
  return Math.max(0, Math.round((capped - startedAt) / 60_000));
}

export type SubmitPhase = "editing" | "submitting" | "marking" | "self" | "submitted";

export type SubmitEvent = "request" | "mark" | "need-self" | "done" | "fail" | "reset";

/**
 * A submit is a one-way transition until the attempt is written. A double
 * click cannot create two submissions, and a failure returns to marking, never
 * to editing a submitted paper.
 */
export function nextSubmitPhase(phase: SubmitPhase, event: SubmitEvent): SubmitPhase {
  if (phase === "submitted") return phase;
  switch (event) {
    case "request":
      return phase === "editing" ? "submitting" : phase;
    case "mark":
      return phase === "submitting" ? "marking" : phase;
    case "need-self":
      return phase === "submitting" || phase === "marking" ? "self" : phase;
    case "done":
      return phase === "marking" || phase === "self" ? "submitted" : phase;
    case "fail":
      return phase === "marking" ? "self" : phase;
    case "reset":
      return phase === "submitting" ? "editing" : phase;
    default:
      return phase;
  }
}

/** The clock may auto-submit once, and only while the learner is editing. */
export function shouldAutoSubmit(snapshot: TimerSnapshot, phase: SubmitPhase, alreadyFired: boolean): boolean {
  return snapshot.expired && !alreadyFired && phase === "editing";
}

/** Seconds a question was worked on, clamped to the paper duration. */
export function accumulateSeconds(
  current: number,
  focusedAt: number | null,
  now: number,
  durationMinutes: number,
): number {
  const addition = focusedAt ? Math.max(0, (now - focusedAt) / 1000) : 0;
  return Math.min(durationMinutes * 60, Math.round(current + addition));
}
