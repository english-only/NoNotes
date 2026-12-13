/**
 * Theme selection.
 *
 * Manan is light first (SPEC [4.1]). Light is the manuscript page and the
 * default; dark is a full second theme, not an inversion.
 *
 * Three choices are offered: Light, Dark and Follow system. The stored choice
 * wins. "Follow system" is stored as the absence of a key, so a learner who
 * never touched the control follows the OS and the page can be prerendered
 * without knowing the answer.
 *
 * The key is `manan-theme`. The old `nonotes-theme` key is deliberately not
 * read: a NoNotes choice must not leak into Manan.
 */

export type Theme = "light" | "dark";

/** What the learner chose. "system" means the OS decides. */
export type ThemePreference = Theme | "system";

export const THEME_STORAGE_KEY = "manan-theme";

/**
 * The theme used when nothing is stored and the OS cannot be asked — the
 * server render, and any environment without `matchMedia`.
 */
export const DEFAULT_THEME: Theme = "light";

export const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
}> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Follow system" },
];

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || isTheme(value);
}

/** The stored choice, or null when the learner follows the system. */
export function getStoredPreference(): Theme | null {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    // Storage can throw in private mode or when disabled; treat as unset.
    return null;
  }
}

/** The system theme, or the default when there is no `matchMedia`. */
export function systemTheme(): Theme {
  try {
    if (typeof window === "undefined" || !window.matchMedia) {
      return DEFAULT_THEME;
    }
    return window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  } catch {
    return DEFAULT_THEME;
  }
}

/** The theme that should be showing right now. */
export function resolveTheme(): Theme {
  return getStoredPreference() ?? systemTheme();
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

/**
 * Persist a choice and apply it. "system" clears the stored key, so the OS
 * decides again; the resolved theme is applied straight away either way.
 */
export function setTheme(preference: ThemePreference): void {
  try {
    if (preference === "system") {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Non-fatal: the choice simply will not survive a reload.
  }
  applyTheme(preference === "system" ? systemTheme() : preference);
}

/** The stored choice, or "system" when there is none. For the control. */
export function readPreference(): ThemePreference {
  return getStoredPreference() ?? "system";
}

/**
 * Runs inline in <head>, before first paint, so there is no flash of the wrong
 * theme. It is a string rather than a call into the functions above because
 * those live in a module that would load after paint, and the whole point is
 * to run before it. Keep the two in sync.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var s=null;try{s=window.localStorage.getItem(k)}catch(e){}var m=window.matchMedia?window.matchMedia("(prefers-color-scheme: light)"):null;var t=s==="dark"||s==="light"?s:(m&&m.matches?"light":"${DEFAULT_THEME}");var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.dataset.theme=t;r.style.colorScheme=t}catch(e){}})();`;
