/**
 * Theme selection.
 *
 * Manan v2 is Deep Indigo, light-only (SPEC §18.1). Dark is retained only as
 * an internal type for backwards compatibility with v1 components; it never
 * applies and is not offered in the UI.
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
];

export function isTheme(value: unknown): value is Theme {
  return value === "light";
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return isTheme(value);
}

/** The stored choice; light-only v2 has no other valid theme. */
export function getStoredPreference(): Theme | null {
  return "light";
}

/** Manan v2 is light-only (SPEC §18.1). */
export function systemTheme(): Theme {
  return DEFAULT_THEME;
}

/** The theme that should be showing right now. */
export function resolveTheme(): Theme {
  return DEFAULT_THEME;
}

export function applyTheme(theme?: Theme): void {
  void theme;
  const root = document.documentElement;
  root.classList.remove("dark");
  root.dataset.theme = "light";
  root.style.colorScheme = "light";
}

/**
 * Persist the light default and apply it. Dark/system inputs are coerced to
 * light because v2 ships one theme.
 */
export function setTheme(preference: ThemePreference): void {
  void preference;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
  } catch {
    // Non-fatal: the light default still applies.
  }
  applyTheme("light");
}

/** The stored choice, or "system" when there is none. For the control. */
export function readPreference(): ThemePreference {
  return "light";
}

/**
 * Runs inline in <head>, before first paint, so there is no flash of the wrong
 * theme. It is a string rather than a call into the functions above because
 * those live in a module that would load after paint, and the whole point is
 * to run before it. Keep the two in sync.
 */
/**
 * The stored choice wins; with none, the OS decides (D-01). The server renders
 * light (DEFAULT_THEME), so a no-JS first paint is still the manuscript page.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var r=document.documentElement;r.classList.remove("dark");r.dataset.theme="light";r.style.colorScheme="light"}catch(e){}})();`;
