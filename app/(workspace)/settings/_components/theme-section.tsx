"use client";

import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  THEME_OPTIONS,
  readPreference,
  setTheme,
  type ThemePreference,
} from "@/lib/theme";

/** Keep every tab and every control in step with the stored choice. */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/**
 * Appearance control. Light is the default (D-01); "Follow system" is stored as
 * the absence of a key, so the OS decides on the next load.
 */
export function ThemeSection() {
  // The server cannot know the stored choice, so it renders "system" and React
  // switches to the real value after hydration without a mismatch.
  const preference = useSyncExternalStore(
    subscribe,
    readPreference,
    () => "system" as ThemePreference,
  );

  function choose(value: ThemePreference) {
    setTheme(value);
    // The store lives in localStorage; tell the other tabs, and ourselves.
    window.dispatchEvent(new Event("storage"));
  }

  return (
    <section aria-labelledby="appearance-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="appearance-heading" className="text-sm font-medium">
          Appearance
        </h2>
        <p className="text-sm text-muted-foreground">
          Light is the default. Dark is a full second theme. Follow system uses
          your device setting, and the page will not flash on reload.
        </p>
      </div>
      <div role="group" aria-label="Theme" className="flex flex-wrap gap-2">
        {THEME_OPTIONS.map((option) => {
          const selected = preference === option.value;
          return (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={selected ? "default" : "outline"}
              aria-pressed={selected}
              onClick={() => choose(option.value)}
            >
              {option.label}
            </Button>
          );
        })}
      </div>
    </section>
  );
}
