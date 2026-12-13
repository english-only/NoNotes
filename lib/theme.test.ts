// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_THEME,
  THEME_BOOTSTRAP_SCRIPT,
  THEME_STORAGE_KEY,
  applyTheme,
  getStoredPreference,
  readPreference,
  resolveTheme,
  setTheme,
  systemTheme,
} from "@/lib/theme";

/** A tiny in-memory Storage; jsdom here does not provide one. */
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

/** Pretend the OS asks for this theme. */
function setSystemTheme(theme: "light" | "dark") {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: theme === "light" && query.includes("light"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: makeStorage(),
  });
  document.documentElement.className = "";
  delete document.documentElement.dataset.theme;
  setSystemTheme("light");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("resolveTheme (D-01)", () => {
  it("uses a stored dark choice even when the OS asks for light", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(resolveTheme()).toBe("dark");
  });

  it("returns light with no stored choice and a light OS", () => {
    expect(resolveTheme()).toBe("light");
  });

  it("returns dark with no stored choice and a dark OS", () => {
    setSystemTheme("dark");
    expect(resolveTheme()).toBe("dark");
  });

  it("ignores the old nonotes-theme key", () => {
    window.localStorage.setItem("nonotes-theme", "dark");
    expect(resolveTheme()).toBe("light");
    expect(window.localStorage.getItem("nonotes-theme")).toBe("dark");
  });

  it("ignores a stored value that is not a known theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(resolveTheme()).toBe("light");
  });
});

describe("setTheme", () => {
  it("stores a named choice and applies it", () => {
    setTheme("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("clears the key for Follow system and applies the system theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    setSystemTheme("dark");
    setTheme("system");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(readPreference()).toBe("system");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("survives storage that throws", () => {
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
    expect(resolveTheme()).toBe("light");
  });
});

describe("applyTheme", () => {
  it("removes the dark class for light", () => {
    document.documentElement.classList.add("dark");
    applyTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});

describe("defaults and bootstrap", () => {
  it("defaults to light when matchMedia is missing", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(systemTheme()).toBe("light");
    expect(DEFAULT_THEME).toBe("light");
  });

  it("reads manan-theme in the pre-paint script", () => {
    expect(THEME_BOOTSTRAP_SCRIPT).toContain('"manan-theme"');
    expect(THEME_BOOTSTRAP_SCRIPT).not.toContain("nonotes-theme");
    expect(THEME_BOOTSTRAP_SCRIPT).toContain("classList.toggle");
  });

  it("has no stored preference before anything is set", () => {
    expect(getStoredPreference()).toBeNull();
    expect(readPreference()).toBe("system");
  });
});
