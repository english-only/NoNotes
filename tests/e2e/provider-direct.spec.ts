import { expect, test } from "@playwright/test";

const MODELS = {
  data: [
    { id: "openrouter/alpha", name: "Alpha" },
    { id: "openrouter/beta", name: "Beta" },
  ],
};

test.describe("browser-direct provider flow", () => {
  test("key, model discovery and model selection persist without a NoNotes AI route", async ({
    page,
  }) => {
    const providerRequests: string[] = [];
    const appApiRequests: { url: string; body: string | null }[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("openrouter.ai")) providerRequests.push(url);
      if (url.includes("/api/")) appApiRequests.push({ url, body: request.postData() });
    });
    await page.route("https://openrouter.ai/**", async (route) => {
      const method = route.request().method();
      if (method === "OPTIONS") {
        await route.fulfill({
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "authorization,content-type",
            "access-control-allow-methods": "GET,POST,OPTIONS",
          },
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify(MODELS),
      });
    });

    await page.goto("/settings");
    await page.getByRole("radio", { name: /Provider catalog/i }).click();
    await page.getByLabel("Provider", { exact: true }).selectOption("openrouter");
    await page.locator("#oac-key").fill("sk-or-test-secret");
    await expect(page.getByText("2 models")).toBeVisible({ timeout: 5000 });
    await expect(page.getByLabel("Model")).toHaveValue("openrouter/alpha");

    expect(providerRequests.some((url) => url.endsWith("/models"))).toBe(true);
    expect(providerRequests.filter((url) => url.endsWith("/models"))).toHaveLength(1);
    expect(appApiRequests.filter(({ url }) => url.includes("/api/ai"))).toEqual([]);
    expect(appApiRequests.filter(({ body }) => body?.includes("sk-or-test-secret"))).toEqual([]);

    // The key is not in plaintext localStorage; the encrypted vault is in IDB.
    const storage = await page.evaluate(() => ({ ...localStorage }));
    expect(JSON.stringify(storage)).not.toContain("sk-or-test-secret");
    const vaultText = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("nonotes-ai-vault");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const tx = db.transaction("secrets", "readonly");
      const value = await new Promise<unknown>((resolve, reject) => {
        const request = tx.objectStore("secrets").get("provider-config");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      return JSON.stringify(value);
    });
    expect(vaultText).not.toContain("sk-or-test-secret");

    await page.reload();
    await page.getByRole("radio", { name: /Provider catalog/i }).click();
    await expect(page.getByText("2 models")).toBeVisible({ timeout: 5000 });
    await expect(page.getByLabel("Model")).toHaveValue("openrouter/alpha");
    await expect(page.locator("#oac-key")).toHaveAttribute("type", "password");
  });
});
