import { expect, test } from "@playwright/test";

test.describe("production security boundary", () => {
  test("serves a nonce CSP and security headers", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    const response = await page.goto("/dashboard");
    expect(response).not.toBeNull();
    const headers = response!.headers();
    const csp = headers["content-security-policy"];

    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(csp).toMatch(/'nonce-[A-Za-z0-9]+'/);

    const csrf = (await page.context().cookies()).find(
      (cookie) => cookie.name === "nonotes-csrf",
    );
    expect(csrf?.value).toBeTruthy();
    expect(errors.filter((message) => /Content Security Policy/i.test(message))).toEqual([]);
  });

  test("cold-offline shell and search work without the HTTP cache", async ({
    page,
    context,
  }) => {
    await page.goto("/dashboard");
    await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    });

    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(async () => {
      const keys = await caches.keys();
      if (keys.length === 0) return false;
      const cache = await caches.open(keys[0]);
      return (await cache.keys()).length > 40;
    });

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page).toHaveTitle(/Dashboard/);
      await page.getByRole("button", { name: "Open search" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });

  test("rejects URL extraction without the CSRF token", async ({ request }) => {
    const response = await request.post("/api/extract-url", {
      data: { url: "https://example.com" },
    });
    expect(response.status()).toBe(403);
  });

  test("rejects a private URL even with a valid CSRF token", async ({
    page,
    request,
  }) => {
    await page.goto("/dashboard");
    const csrf = (await page.context().cookies()).find(
      (cookie) => cookie.name === "nonotes-csrf",
    );
    expect(csrf?.value).toBeTruthy();

    const response = await request.post("/api/extract-url", {
      data: { url: "http://127.0.0.1/admin" },
      headers: {
        Cookie: `nonotes-csrf=${csrf!.value}`,
        "x-nonotes-csrf": csrf!.value,
      },
    });
    expect(response.status()).toBe(403);
    const body = await response.json();
    expect(body.error).toContain("private");
  });
});
