import { test, expect } from "@playwright/test";
import { gotoAndClear, seedCourse } from "./helpers";

test.describe("Navigation", () => {
  test("desktop sidebar is visible", async ({ page }) => {
    await gotoAndClear(page, "/dashboard");
    await expect(page.locator("nav[aria-label='Main navigation']")).toBeVisible();
  });

  test("all navigation links are present", async ({ page }) => {
    await gotoAndClear(page, "/dashboard");
    const nav = page.locator("nav[aria-label='Main navigation']");
    // §5.2/§7.2 (PRD §12.2 sanctioned): nav label renamed Feynman → Explain
    // and the hierarchy now leads with Study — both deliberate changes.
    // Scoped to links: the "Study" group heading shares its text with the
    // Study link, so getByText would be ambiguous (strict-mode violation).
    await expect(nav.getByRole("link", { name: "Study" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Courses" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Explain" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Analytics" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Settings" })).toBeVisible();
  });

  test("Study leads the hierarchy (PRD §7.2)", async ({ page }) => {
    await gotoAndClear(page, "/dashboard");
    const nav = page.locator("nav[aria-label='Main navigation']");
    const studyLink = nav.getByRole("link", { name: "Study", exact: true });
    const dashLink = nav.getByRole("link", { name: "Dashboard", exact: true });
    await expect(studyLink).toBeVisible();
    await expect(dashLink).toBeVisible();
    // Study appears before Dashboard in DOM order — hierarchy, not just
    // colour, communicates priority.
    const studyTop = (await studyLink.boundingBox())?.y ?? Infinity;
    const dashTop = (await dashLink.boundingBox())?.y ?? -Infinity;
    expect(studyTop).toBeLessThan(dashTop);
  });

  test("navigation links go to correct routes", async ({ page }) => {
    await gotoAndClear(page, "/dashboard");

    await page.getByRole("link", { name: /Courses/i }).first().click();
    await expect(page).toHaveURL(/courses/);

    await page.getByRole("link", { name: /Study/i }).first().click();
    await expect(page).toHaveURL(/study/);

    await page.getByRole("link", { name: /Explain/i }).first().click();
    await expect(page).toHaveURL(/feynman/);

    await page.getByRole("link", { name: /Analytics/i }).first().click();
    await expect(page).toHaveURL(/analytics/);

    await page.getByRole("link", { name: /Settings/i }).first().click();
    await expect(page).toHaveURL(/settings/);

    await page.getByRole("link", { name: /Dashboard/i }).first().click();
    await expect(page).toHaveURL(/dashboard/);
  });

  test("current page is indicated in navigation", async ({ page }) => {
    await gotoAndClear(page, "/courses");
    const coursesLink = page.locator("nav[aria-label='Main navigation']").getByRole("link", { name: /Courses/i });
    await expect(coursesLink).toHaveAttribute("aria-current", "page");
  });

  test("nested course routes keep Courses active", async ({ page }) => {
    await gotoAndClear(page, "/courses");
    const courseId = await seedCourse(page, "Nested course");
    await page.goto(`/courses/${courseId}`);
    await expect(page.locator("nav[aria-label='Main navigation']").getByRole("link", { name: /Courses/i })).toHaveAttribute("aria-current", "page");
  });

  test("mobile navigation marks the current nested route", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoAndClear(page, "/courses");
    const courseId = await seedCourse(page, "Mobile nested course");
    await page.goto(`/courses/${courseId}`);
    await page.getByRole("button", { name: "Open navigation" }).click();
    const coursesLink = page.locator("nav[aria-label='Mobile navigation']").getByRole("link", { name: /Courses/i });
    await expect(coursesLink).toHaveAttribute("aria-current", "page");
  });
});
