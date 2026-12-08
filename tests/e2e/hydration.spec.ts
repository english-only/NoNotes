import { expect, test } from "@playwright/test";

/**
 * UX-08 / T08 — production hydration regression for /settings.
 *
 * The server has no localStorage, so it must render a stable placeholder for
 * the provider section. A browser that already holds one key hydrates that
 * markup, then loads the key in an effect. Before the fix the server rendered
 * "API keys (0)" and the first client render produced "API keys (1)", which
 * made React discard the server tree and log error #418.
 */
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

const HYDRATION_ERROR = /hydration|did ?n[o']t match|#418/i;

test.describe("Settings hydration", () => {
  test("shows the stored key count after hydration with no console error", async ({
    page,
    request,
  }) => {
    // 1. Inspect the raw server response (no browser storage, no client JS).
    const response = await request.get("/settings");
    expect(response.ok()).toBeTruthy();
    const serverHtml = await response.text();

    // The server and first client render both use the stable default form;
    // the stored key appears only after the vault effect resolves.
    expect(serverHtml).toContain("AI Provider");
    expect(serverHtml).toContain("New Gemini API key");
    expect(serverHtml).not.toContain("API keys (1)");

    // 2. The browser already has a stored key before React hydrates.
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));

    await page.addInitScript(
      ({ key, value }) => {
        window.localStorage.setItem(key, value);
      },
      { key: CONFIG_KEY, value: STORED_CONFIG }
    );

    await page.goto("/settings");

    // 3. Hydration keeps the server markup, then the effect loads the key.
    await expect(page.getByText("API keys (1)")).toBeVisible();
    await expect(
      page.getByLabel("Gemini API key", { exact: true })
    ).toHaveValue("••••1234");

    // 4. React reports hydration mismatches as console errors.
    expect(consoleErrors.filter((text) => HYDRATION_ERROR.test(text))).toEqual(
      []
    );
  });
});
