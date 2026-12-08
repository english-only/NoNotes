// @vitest-environment jsdom
/**
 * Hydration regression test for AiProviderSection (UX-08 / T08).
 *
 * The bug: the component read localStorage inside `useState(() => …)` (and
 * again through `isProviderConfigured()`), so the server rendered
 * "API keys (0)" while the first client render produced "API keys (1)" for a
 * user with a stored key. React discarded the server tree and reported
 * recoverable error #418 ("Hydration failed because the server rendered HTML
 * didn't match the client").
 *
 * This test reproduces the real sequence deterministically:
 *   1. server render while no storage is reachable (SSR has no localStorage),
 *   2. seed the stored key the browser already has,
 *   3. hydrate that exact HTML and require zero recoverable errors.
 *
 * Before the fix this fails with the #418 recoverable error.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";

import { AiProviderSection } from "./ai-provider-section";
import { __resetProviderConfigForTests } from "@/lib/ai/config";
import { clearVault } from "@/lib/ai/vault";

// Mirrors the persistence contract in lib/ai/config.ts. Kept as a literal so
// the test proves the real stored shape, not an implementation detail import.
const CONFIG_KEY = "nonotes:ai-provider-config";

const STORED_CONFIG = JSON.stringify({
  activeProviderId: "gemini",
  gemini: {
    apiKeys: ["AIza-test-key-1234"],
    model: "gemini-2.0-flash",
  },
  openAiCompatible: {
    displayName: "OpenAI-compatible",
    baseUrl: "",
    model: "",
    apiKey: "",
  },
});

let container: HTMLDivElement;
let root: Root | undefined;

// This jsdom environment inherits Node's experimental localStorage getter,
// which resolves to undefined without --localstorage-file. Install a
// Map-backed stub (same pattern as lib/study-metrics.test.ts) so the test
// controls exactly what the browser has stored.
const storage = new Map<string, string>();

function installStorage() {
  storage.clear();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
      clear: () => storage.clear(),
    },
  });
}

beforeEach(async () => {
  __resetProviderConfigForTests();
  await clearVault();
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  installStorage();
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root?.unmount();
    });
    root = undefined;
  }
  container.remove();
  storage.clear();
});

describe("AiProviderSection vault-load gating", () => {
  it("keeps provider controls disabled until the vault resolves", () => {
    // First paint shows the stable form, but every control is inside a
    // disabled fieldset: a click before `loaded` must not commit the default
    // config over the stored provider/keys.
    const html = renderToString(<AiProviderSection />);
    expect(html).toMatch(/<fieldset[^>]*disabled/);
    expect(html).toContain("Provider catalog");
  });
});

describe("AiProviderSection hydration", () => {
  it("hydrates a stored key without a recoverable hydration error", async () => {
    // 1. Server render: the server has no window.localStorage, so the safe
    //    first paint never claims the user's key count.
    const serverHtml = renderToString(<AiProviderSection />);
    expect(serverHtml).toContain("AI Provider");
    expect(serverHtml).toContain("New Gemini API key");
    expect(serverHtml).not.toContain("API keys (1)");

    // 2. The browser already holds a key when React takes over.
    window.localStorage.setItem(CONFIG_KEY, STORED_CONFIG);

    // 3. Hydrate the exact server markup and collect React's report.
    container.innerHTML = serverHtml;
    const recoverableErrors: unknown[] = [];

    await act(async () => {
      root = hydrateRoot(container, <AiProviderSection />, {
        onRecoverableError: (error) => {
          recoverableErrors.push(error);
        },
      });
    });

    // The pre-fix component produces error #418 here.
    expect(recoverableErrors).toEqual([]);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });

    // The post-mount effect loads and migrates the legacy config exactly once.
    expect(container.textContent).toContain("API keys (1)");
    // Once loaded resolves, interaction is enabled again.
    expect(container.querySelector("fieldset")?.disabled).toBe(false);
    const keyInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Gemini API key"]'
    );
    expect(keyInput).not.toBeNull();
    expect(keyInput?.value).toBe("••••1234");
    // The raw secret is never rendered while the row is masked.
    expect(container.innerHTML).not.toContain("AIza-test-key-1234");
  });
});
