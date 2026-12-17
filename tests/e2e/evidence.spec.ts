import { expect, test, type Page } from "@playwright/test";
import { rm } from "node:fs/promises";

/**
 * The screenshot set quoted by docs/evidence/manan-v1/IMPLEMENTATION-STATUS.md.
 * A fresh context gets a real course, a note with an image, and the nine areas
 * in their resting state. Output: /tmp/manan-shots/evidence.
 */

const OUT = "/tmp/manan-shots/evidence";

async function shot(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(600);
  // The Next.js dev-tools pill is not part of the shipped app; keep it out of
  // the evidence set. Production has no such element.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
}

async function firstRun(page: Page): Promise<void> {
  await page.goto("/welcome");
  await page.getByText("Mathematics Advanced", { exact: true }).click();
  await page.getByRole("button", { name: /continue/i }).click();
  await page.getByRole("button", { name: /start with today/i }).click();
  await expect(page).toHaveURL("/today");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test("capture the shipped areas at desktop and 390 px", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Evidence is captured once, in Chromium.");
  // Never let a partial earlier run leave screenshots that look current.
  await rm(OUT, { recursive: true, force: true });
  await page.setViewportSize({ width: 1440, height: 960 });
  await firstRun(page);
  await page.evaluate(() => document.fonts.ready);
  await shot(page, "today-light");

  for (const [route, name] of [
    ["/courses", "courses"],
    ["/library", "library"],
    ["/practice", "practice"],
    ["/exams", "exams"],
    ["/tutor", "tutor"],
    ["/plan", "plan"],
    ["/insights", "insights"],
    ["/settings", "settings"],
    ["/review", "review"],
  ] as const) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await shot(page, name);
  }

  await page.goto("/courses");
  await page.getByRole("link", { name: /mathematics advanced/i }).first().click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]+/);
  await page.getByRole("link", { name: /write a note for/i }).first().click();
  await expect(page).toHaveURL(/\/library\/note\/[0-9a-f-]{36}$/, { timeout: 15_000 });
  await page.getByLabel("Choose an image for the note").setInputFiles(
    "public/images/manuscript-study.jpg",
  );
  await expect(page.getByText("Image added")).toBeVisible();
  await expect(
    page.locator('span[role="status"]').filter({ hasText: "Saved" }),
  ).toBeVisible({ timeout: 10_000 });
  await shot(page, "note-editor");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await shot(page, "today-390");
});
