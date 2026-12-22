"use client";

/**
 * Counts active study time under the one definition in SPEC [17.5]: a study
 * screen open, the tab active, no 120-second idle gap, clamped at three hours.
 * Writes whole minutes to `studySessions` when the screen closes and every
 * few minutes while it stays open.
 */

import { useEffect, useRef } from "react";

import { recordStudySession } from "@/lib/database/manan/repositories";
import type { StudySessionEndReason, StudySessionKind } from "@/lib/database/manan/schema";
import { IDLE_LIMIT_MS, SESSION_CAP_MINUTES } from "@/features/study/services/time-rules";

const FLUSH_MS = 5 * 60_000;

export function useStudyTimer(options: {
  courseId: string | null;
  kind: StudySessionKind;
  enabled?: boolean;
}): void {
  const { courseId, kind, enabled = true } = options;
  const startedAt = useRef(0);
  const activeMs = useRef(0);
  const lastTick = useRef(0);
  const lastActivity = useRef(0);
  const flushedMs = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined") return;

    startedAt.current = Date.now();
    activeMs.current = 0;
    lastTick.current = Date.now();
    lastActivity.current = Date.now();
    flushedMs.current = 0;

    const markActivity = () => {
      lastActivity.current = Date.now();
    };
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    events.forEach((event) => window.addEventListener(event, markActivity, { passive: true }));

    const tick = () => {
      const now = Date.now();
      const elapsed = now - lastTick.current;
      lastTick.current = now;
      if (document.visibilityState !== "visible") return;
      if (now - lastActivity.current > IDLE_LIMIT_MS) return;
      if (activeMs.current >= SESSION_CAP_MINUTES * 60_000) return;
      activeMs.current = Math.min(activeMs.current + elapsed, SESSION_CAP_MINUTES * 60_000);
    };
    const interval = window.setInterval(tick, 5000);

    // Flush whole minutes periodically so a crash loses at most five minutes.
    const flushInterval = window.setInterval(() => {
      tick();
      const total = Math.floor(activeMs.current / 60_000);
      const pending = total - flushedMs.current;
      if (pending >= 1) {
        flushedMs.current += pending;
        void recordStudySession({
          courseId,
          kind,
          startedAt: startedAt.current,
          endedAt: Date.now(),
          minutes: pending,
          endedReason: "manual",
        });
      }
    }, FLUSH_MS);

    const finish = (reason: StudySessionEndReason) => {
      tick();
      const total = Math.floor(activeMs.current / 60_000);
      const pending = total - flushedMs.current;
      if (pending >= 1) {
        void recordStudySession({
          courseId,
          kind,
          startedAt: startedAt.current,
          endedAt: Date.now(),
          minutes: pending,
          endedReason: reason,
        });
      }
    };

    const onHide = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onHide);

    return () => {
      events.forEach((event) => window.removeEventListener(event, markActivity));
      window.clearInterval(interval);
      window.clearInterval(flushInterval);
      window.removeEventListener("visibilitychange", onHide);
      finish("navigate");
    };
  }, [courseId, kind, enabled]);
}
