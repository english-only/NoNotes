// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_THEME,
  THEME_BOOTSTRAP_SCRIPT,
  THEME_OPTIONS,
  applyTheme,
  getStoredPreference,
  readPreference,
  resolveTheme,
  setTheme,
  systemTheme,
} from "@/lib/theme";

function makeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, String(value)),
  } as Storage;
}

beforeEach(() => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: makeStorage(),
  });
  document.documentElement.className = "";
  delete document.documentElement.dataset.theme;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Deep Indigo light-only theme", () => {
  it("defaults to light regardless of OS preference", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(DEFAULT_THEME).toBe("light");
    expect(systemTheme()).toBe("light");
    expect(resolveTheme()).toBe("light");
  });

  it("offers only the light choice", () => {
    expect(THEME_OPTIONS).toEqual([{ value: "light", label: "Light" }]);
    expect(readPreference()).toBe("light");
  });

  it("always removes the dark class", () => {
    document.documentElement.classList.add("dark");
    applyTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("ignores legacy dark storage and persists light", () => {
    window.localStorage.setItem("manan-theme", "dark");
    expect(getStoredPreference()).toBe("light");
    setTheme("dark");
    expect(window.localStorage.getItem("manan-theme")).toBe("light");
    expect(resolveTheme()).toBe("light");
  });

  it("does not throw when storage is blocked", () => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        ...makeStorage(),
        setItem: () => {
          throw new Error("quota");
        },
        getItem: () => {
          throw new Error("blocked");
        },
      } as Storage,
    });
    expect(() => setTheme("light")).not.toThrow();
  });

  it("bootstrap script forces light and never adds dark", () => {
    expect(THEME_BOOTSTRAP_SCRIPT).toContain("light");
    expect(THEME_BOOTSTRAP_SCRIPT).toContain("classList.remove");
    expect(THEME_BOOTSTRAP_SCRIPT).not.toContain("prefers-color-scheme");
  });
});
