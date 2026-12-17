"use client";

import { useEffect } from "react";

import {
  flushReviewOutbox,
  resolveHostedRepository,
} from "@/lib/offline/review-outbox";

/**
 * Mounts one browser online listener (and an initial flush) that replays the
 * review outbox when the hosted backend is configured and a user is signed in.
 * It renders nothing. No window access happens during render/SSR.
 */

let mountCount = 0;
let detach: (() => void) | null = null;
let activeFlush: Promise<void> | null = null;

function runFlush(): Promise<void> {
  if (activeFlush) return activeFlush;
  const task = (async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    const repo = await resolveHostedRepository();
    if (!repo) return;
    await flushReviewOutbox(repo);
  })()
    .catch(() => {
      // Entries remain in the outbox for the next online/reload attempt.
    })
    .finally(() => {
      activeFlush = null;
    });
  activeFlush = task;
  return task;
}

function subscribe(): () => void {
  mountCount += 1;
  if (!detach) {
    const onOnline = () => {
      void runFlush();
    };
    window.addEventListener("online", onOnline);
    detach = () => {
      window.removeEventListener("online", onOnline);
    };
    void runFlush();
  }
  return () => {
    mountCount = Math.max(0, mountCount - 1);
    if (mountCount === 0 && detach) {
      detach();
      detach = null;
    }
  };
}

export function OfflineOutboxSync(): null {
  useEffect(() => subscribe(), []);
  return null;
}
