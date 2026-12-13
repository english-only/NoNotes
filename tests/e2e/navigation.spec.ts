import { expect, test } from "@playwright/test";

import { gotoAndClear } from "./helpers";

/** The nine areas, in rail order (D-05). Review is a flow, not an area. */
const AREAS = [
  { label: "Today", href: "/" },
  { label: "Courses", href: "/courses" },
  { label: "Library", href: "/library" },
  { label: "Practice", href: "/practice" },
  { label: "Exams", href: "/exams" },
  { label: "Tutor", href: "/tutor" },
  { label: "Plan", href: "/plan" },
  { label: "Insights", href: "/insights" },
  { label: "Settings", href: "/settings" },
] as const;

test.describe("Navigation", () => {
  test("desktop rail is visible and lists all nine areas", async ({ page }) => {
    await gotoAndClear(page, "/");
    const nav = page.getByRole("navigation", { name: "Main navigation" }).first();
    await expect(nav).toBeVisible();

    for (const area of AREAS) {
      await expect(
        nav.getByRole("link", { name: area.label, exact: true }),
        area.label,
      ).toBeVisible();
    }
  });

  test("each rail link goes to its area", async ({ page }) => {
    await gotoAndClear(page, "/");

    for (const area of AREAS) {
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .first()
        .getByRole("link", { name: area.label, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`${area.href === "/" ? "/$" : area.href}$`));
    }
  });

  test("the current page is marked with aria-current", async ({ page }) => {
    await gotoAndClear(page, "/courses");
    await expect(
      page
        .getByRole("navigation", { name: "Main navigation" })
        .first()
        .getByRole("link", { name: "Courses", exact: true }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("Today is current only on the root route", async ({ page }) => {
    await gotoAndClear(page, "/library");
    const today = page
      .getByRole("navigation", { name: "Main navigation" })
      .first()
      .getByRole("link", { name: "Today", exact: true });
    await expect(today).not.toHaveAttribute("aria-current", "page");
  });

  test("the phone bar reaches every area through More", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoAndClear(page, "/");

    const bar = page.getByRole("navigation", { name: "Main navigation" }).first();
    await expect(bar).toBeVisible();
    await expect(bar.getByRole("link", { name: "Today", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "More areas" }).click();
    const sheet = page.getByRole("navigation", { name: "All areas" });
    await expect(sheet).toBeVisible();
    for (const area of AREAS) {
      await expect(sheet.getByRole("link", { name: area.label, exact: true })).toBeVisible();
    }
  });
});
