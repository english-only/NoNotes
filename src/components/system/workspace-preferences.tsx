"use client";

/**
 * Applies the two reading preferences from Settings to the document, so the
 * base size and density affect every area, not just the preview on Settings.
 */

import { useEffect } from "react";

import { useSettings } from "@/lib/database/manan/settings";

export function WorkspacePreferences() {
  const { settings } = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = settings.textSize;
    root.dataset.density = settings.density;
  }, [settings.textSize, settings.density]);
  return null;
}
