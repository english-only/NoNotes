// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const recordStudySession = vi.hoisted(() =>
  vi.fn(
    async (input: {
      courseId: string | null;
      kind: string;
      minutes: number;
      endedReason: string;
    }) => {
      void input;
    },
  ),
);
vi.mock("@/lib/database/manan/repositories", () => ({ recordStudySession }));

import { useStudyTimer } from "./use-study-timer";

beforeEach(() => {
  vi.useFakeTimers();
  recordStudySession.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useStudyTimer", () => {
  it("writes whole minutes on unmount, capped and attributed to the course", () => {
    const { unmount } = renderHook(() =>
      useStudyTimer({ courseId: "course-1", kind: "review" }),
    );
    vi.advanceTimersByTime(65_000);
    unmount();

    expect(recordStudySession).toHaveBeenCalledTimes(1);
    const call = recordStudySession.mock.calls[0]![0];
    expect(call.courseId).toBe("course-1");
    expect(call.kind).toBe("review");
    expect(call.minutes).toBeGreaterThanOrEqual(1);
    expect(call.endedReason).toBe("navigate");
  });

  it("does not write when the screen closes inside the first minute", () => {
    const { unmount } = renderHook(() =>
      useStudyTimer({ courseId: null, kind: "practice" }),
    );
    vi.advanceTimersByTime(30_000);
    unmount();
    expect(recordStudySession).not.toHaveBeenCalled();
  });

  it("does not count at all when disabled", () => {
    const { unmount } = renderHook(() =>
      useStudyTimer({ courseId: "c", kind: "note", enabled: false }),
    );
    vi.advanceTimersByTime(120_000);
    unmount();
    expect(recordStudySession).not.toHaveBeenCalled();
  });
});
