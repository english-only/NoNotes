"use client";

import { useEffect, useState } from "react";

/**
 * Appears only when a new service worker is waiting. Activating it is
 * deliberate: the user's current tab keeps working until they choose reload.
 */
export function ServiceWorkerUpdate() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const onAvailable = () => setAvailable(true);
    window.addEventListener("manan:sw-update", onAvailable);
    return () => window.removeEventListener("manan:sw-update", onAvailable);
  }, []);

  if (!available) return null;

  return (
    <div
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-[60] lg:bottom-3 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-lg sm:inset-x-auto sm:right-4"
      role="status"
    >
      <span className="text-sm font-medium">A new version is available.</span>
      <button
        className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
        type="button"
        onClick={() => {
          window.dispatchEvent(new Event("manan:sw-reload"));
          void navigator.serviceWorker
            .getRegistration()
            .then((registration) => {
              registration?.waiting?.postMessage({ type: "SKIP_WAITING" });
            })
            .catch(() => {});
        }}
      >
        Reload
      </button>
    </div>
  );
}
