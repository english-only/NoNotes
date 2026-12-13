"use client";

/**
 * Side-effect component that ensures the Dexie instance is exposed on
 * the test global for Playwright helpers. Mount once in the workspace shell so
 * every page has it available. The global keeps its old name until R-2, when the
 * database itself is renamed.
 */
import "@/lib/db/client";

export function DbInitializer() {
  return null;
}
