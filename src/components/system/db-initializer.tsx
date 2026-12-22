"use client";

/**
 * Opens the `manan` database once, installs versionchange handling, asks for
 * persistent storage, and seeds the syllabus metadata. Mounted once in the
 * workspace shell.
 */
import { useEffect } from "react";

import { isSupabaseConfigured } from "@/lib/auth/config";
import { getMananDatabase, installDatabaseHandlers } from "@/lib/database/manan/client";
import { requestPersistentStorage } from "@/lib/database/manan/repositories";

export function DbInitializer() {
  useEffect(() => {
    // Hosted mode must not open, seed or instrument the local Dexie database.
    if (!isSupabaseConfigured()) {
      installDatabaseHandlers();
      const db = getMananDatabase();
      // Seed after first paint so the catalogue metadata does not sit on
      // the workspace's hydration path. `seedSyllabusVersions` is idempotent.
      const runSeed = () => {
        void import("@/lib/database/manan/seed")
          .then(({ seedSyllabusVersions }) => seedSyllabusVersions())
          .catch(() => {
            // A blocked upgrade is surfaced by the versionchange event.
          });
      };
      db.open()
        .then(() => {
          if (typeof window.requestIdleCallback === "function") {
            // Let the first screen load its own data before fetching the
            // syllabus metadata chunk; it is only needed on later screens.
            const scheduleSeed = () => {
              window.setTimeout(() => {
                window.requestIdleCallback(runSeed, { timeout: 2000 });
              }, 1200);
            };
            if (document.readyState === "complete") scheduleSeed();
            else window.addEventListener("load", scheduleSeed, { once: true });
          } else {
            window.setTimeout(runSeed, 0);
          }
        })
        .catch(() => {
          // A blocked upgrade is surfaced by the versionchange event.
        });
    }
    void requestPersistentStorage();
  }, []);
  return null;
}
