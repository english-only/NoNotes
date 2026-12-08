import { expect, test } from "@playwright/test";

import { gotoAndClear } from "./helpers";

test.describe("Keyboard accessibility", () => {
  test("the skip link is the first tab stop and targets main content", async ({
    page,
  }) => {
    await gotoAndClear(page, "/dashboard");

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toHaveAttribute("href", "#main-content");

    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeVisible();
  });

  test("search opens from the keyboard, is modal, and restores focus", async ({
    page,
  }) => {
    await gotoAndClear(page, "/dashboard");
    const trigger = page.getByRole("button", { name: "Open search" });

    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Search" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("combobox")).toBeFocused();
    await expect(dialog).toHaveAttribute("aria-modal", "true");

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
  });
});
