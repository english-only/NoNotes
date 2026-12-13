import { expect, test } from "@playwright/test";

/**
 * R-1 acceptance (TEST_PLAN §10). The round has no data features, so these are
 * the shell tests: every area renders at three widths, light is the default,
 * dark comes from `manan-theme` only, and no old brand text is left in the
 * chrome.
 */

const ROUTES = [
  "/",
  "/courses",
  "/library",
  "/practice",
  "/exams",
  "/tutor",
  "/plan",
  "/insights",
  "/settings",
] as const;

const WIDTHS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 1024, height: 768 },
  { name: "phone", width: 390, height: 844 },
] as const;

test.describe("R-1 shell", () => {
  for (const width of WIDTHS) {
    test(`nine routes render without horizontal scroll at ${width.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: width.width, height: width.height });

      for (const route of ROUTES) {
        const response = await page.goto(route);
        expect(response?.status(), `${route} status`).toBe(200);
        await expect(page.locator("h1").first(), `${route} heading`).toBeVisible();

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        // A 1 px slack covers sub-pixel rounding, nothing more.
        expect(overflow, `${route} overflow at ${width.width}px`).toBeLessThanOrEqual(1);
      }
    });
  }

  test("light is the default theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test("manan-theme=dark turns the page dark", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("manan-theme", "dark");
    });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(html).toHaveClass(/\bdark\b/);
  });

  test("the old nonotes-theme key is ignored", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => {
      window.localStorage.setItem("nonotes-theme", "dark");
    });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test("the shell chrome carries no old brand text", async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route);
      const nav = page.getByRole("navigation", { name: "Main navigation" }).first();
      await expect(nav).toBeVisible();
      await expect(nav).not.toContainText(/nonotes/i);

      const header = page.locator("header").first();
      await expect(header).not.toContainText(/nonotes/i);
    }
  });

  test("the page is served from the loopback dev server", async ({ page }) => {
    await page.goto("/");
    const url = new URL(page.url());
    expect(url.hostname).toBe("127.0.0.1");
    expect(url.port).toBe("3800");
  });
});
