/** Browser event announcing a committed hosted repository write. */

export const MANAN_DATA_CHANGED_EVENT = "manan:data-changed";

/** Dispatch the live-query invalidation event. No-op during SSR. */
export function notifyMananDataChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(MANAN_DATA_CHANGED_EVENT));
  } catch {
    // CustomEvent can be unavailable in very old test/browser shims.
  }
}
