/**
 * Theme selection.
 *
 * Dark is the primary theme. Light is a fully designed second theme that now
 * ships, so it has to be selectable rather than sitting in the token file
 * unused — which is exactly how it rotted before.
 *
 * The stored choice wins; with no stored choice we follow the OS. That keeps
 * the app from forcing dark on someone whose system asks for light, while
 * still landing on dark for the cohort this was designed for.
 */

export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "nonotes-theme";

/** The theme the server renders, and the fallback when storage is unusable. */
export const DEFAULT_THEME: Theme = "dark";

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}

export function getStoredTheme(): Theme | null {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    // Storage can throw in private mode or when disabled; treat as unset.
    return null;
  }
}

/** The theme that should be showing right now. */
export function resolveTheme(): Theme {
  const stored = getStoredTheme();
  if (stored) return stored;
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : DEFAULT_THEME;
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

/** Persist a choice and apply it. Used by the Phase 2 settings control. */
export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Non-fatal: the choice simply will not survive a reload.
  }
  applyTheme(theme);
}

/**
 * Runs inline in <head>, before first paint, so there is no flash of the wrong
 * theme. It is a string rather than a call into the functions above because
 * those live in a module that would load after paint, and the whole point is
 * to run before it. Keep the two in sync.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var s=null;try{s=window.localStorage.getItem(k)}catch(e){}var t=s==="dark"||s==="light"?s:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.dataset.theme=t;r.style.colorScheme=t}catch(e){}})();`;
