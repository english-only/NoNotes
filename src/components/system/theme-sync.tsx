"use client";

/**
 * Deep Indigo is light-only in v2. Keep the document locked to light so legacy
 * stored dark choices or an OS dark preference cannot reintroduce a theme we
 * do not ship.
 */

import { useEffect } from "react";

import { applyTheme, readPreference } from "@/lib/theme";

export function ThemeSync() {
  useEffect(() => {
    applyTheme("light");
    const onStoredChange = () => applyTheme("light");
    window.addEventListener("manan:theme-changed", onStoredChange);
    window.addEventListener("storage", onStoredChange);
    return () => {
      window.removeEventListener("manan:theme-changed", onStoredChange);
      window.removeEventListener("storage", onStoredChange);
    };
  }, []);

  void readPreference;
  return null;
}
