"use client";

/**
 * Opens the `manan` database once, installs versionchange handling, asks for
 * persistent storage, and seeds the syllabus metadata. Mounted once in the
 * workspace shell.
 */
import { useEffect } from "react";

import { isSupabaseConfigured } from "@/lib/auth/config";
import { getMananDatabase, installDatabaseHandlers } from "@/lib/db/manan/client";
import { requestPersistentStorage } from "@/lib/db/manan/repositories";
import { seedSyllabusVersions } from "@/lib/db/manan/seed";

export function DbInitializer() {
  useEffect(() => {
    // Hosted mode must not open, seed or instrument the local Dexie database.
    if (!isSupabaseConfigured()) {
      installDatabaseHandlers();
      const db = getMananDatabase();
      db.open()
        .then(() => seedSyllabusVersions())
        .catch(() => {
          // A blocked upgrade is surfaced by the versionchange event.
        });
    }
    void requestPersistentStorage();
  }, []);
  return null;
}
