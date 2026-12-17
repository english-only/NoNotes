import { expect, test, type Page } from "@playwright/test";

/**
 * Keyboard-only and 200% zoom evidence on every route (SPEC [20.4]).
 * Browser zoom at 200% halves the CSS viewport, so the zoom test resizes the
 * viewport to 640 px; media queries then respond as they do under real zoom.
 */

const ROUTES = [
  "/today",
  "/courses",
  "/library",
  "/practice",
  "/exams",
  "/tutor",
  "/plan",
  "/insights",
  "/settings",
  "/review",
  "/welcome",
] as const;

async function firstRun(page: Page): Promise<void> {
  await page.goto("/welcome");
  await page.getByText("Mathematics Advanced", { exact: true }).click();
  await page.getByRole("button", { name: /continue/i }).click();
  await page.getByRole("button", { name: /start with today/i }).click();
  await expect(page).toHaveURL("/today");
}

async function focused(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element) return null;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      tag: element.tagName,
      id: element.id,
      className: typeof element.className === "string" ? element.className.slice(0, 120) : "",
      // Next.js injects a focusable dev-tools portal. It is not part of the
      // shipped app, so the keyboard walk skips it rather than treating it as
      // a focus stop.
      devOverlay: Boolean(element.closest("nextjs-portal")),
      text: (element.innerText || element.getAttribute("aria-label") || "").trim().slice(0, 60),
      outlineWidth: style.outlineWidth,
      outlineStyle: style.outlineStyle,
      boxShadow: style.boxShadow,
      visible: rect.width > 0 && rect.height > 0,
    };
  });
}

test("every route works with the keyboard and shows focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await firstRun(page);

  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator("#main-content")).toBeVisible({ timeout: 15_000 });
    // Next.js dev tools add a focusable portal. It is not shipped, and on
    // Firefox it traps Tab, so remove it before walking the app's focus order.
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip, `${route}: first Tab must reach the skip link`).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content"), `${route}: skip link`).toBeFocused();

    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Search Manan" });
    await expect(dialog, `${route}: Control+K opens search`).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog, `${route}: Escape closes search`).toHaveCount(0);

    let stops = 0;
    let attempts = 0;
    while (stops < 8 && attempts < 16) {
      attempts += 1;
      await page.keyboard.press("Tab");
      const state = await focused(page);
      expect(state, `${route}: focus ${stops + 1} exists`).not.toBeNull();
      if (state?.devOverlay || state?.tag === "BODY") continue;
      stops += 1;
      expect(
        state?.visible,
        `${route}: focus ${stops} is visible (${state?.tag} ${state?.id} ${state?.className} ${state?.text})`,
      ).toBe(true);
      const hasRing =
        (state?.outlineStyle !== "none" && state?.outlineWidth !== "0px") ||
        state?.boxShadow !== "none";
      expect(hasRing, `${route}: focus ${stops} (${state?.tag} ${state?.text}) has a ring`).toBe(
        true,
      );
    }
    expect(stops, `${route}: enough app focus stops`).toBe(8);
  }
});

test("every route reflows at 200% zoom with no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await firstRun(page);
  // Browser zoom at 200% halves the CSS viewport (1280 -> 640) and media
  // queries respond to that width. Resizing the viewport is the faithful
  // simulation; CSS zoom would leave the media queries at 1280.
  await page.setViewportSize({ width: 640, height: 450 });

  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator("#main-content")).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(150);

    const viewport = await page.evaluate(() => {
      const root = document.documentElement;
      return {
        scrollWidth: Math.max(root.scrollWidth, document.body.scrollWidth),
        clientWidth: root.clientWidth,
      };
    });
    expect(
      viewport.scrollWidth,
      `${route}: horizontal overflow at 200% zoom (${viewport.scrollWidth} > ${viewport.clientWidth})`,
    ).toBeLessThanOrEqual(viewport.clientWidth + 1);

    await expect(
      page.getByRole("button", { name: "Open search" }),
      `${route}: search stays usable at 200%`,
    ).toBeVisible();
  }
});
