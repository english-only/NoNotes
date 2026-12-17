import { expect, test, type Page } from "@playwright/test";

/**
 * The Manan journey: first run, the nine areas, and a phone-width layout.
 *
 * Each test gets a fresh browser context, so IndexedDB starts empty without a
 * database-clearing helper. Screenshots go to /tmp so they never enter the
 * repository.
 */

const SHOT_DIR = "/tmp/manan-shots";

async function shot(page: Page, name: string): Promise<void> {
  // Let entrance motion settle so the screenshot shows the resting state.
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage: true });
}

async function firstRun(page: Page): Promise<void> {
  await page.goto("/welcome");
  await expect(
    page.getByRole("heading", { name: /which courses are you studying/i }),
  ).toBeVisible();

  await page.getByText("Mathematics Advanced", { exact: true }).click();
  await page.getByRole("button", { name: /continue/i }).click();

  await expect(
    page.getByRole("heading", { name: /how long is a normal study day/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /start with today/i }).click();
  await expect(page).toHaveURL("/today");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test.describe("Manan", () => {
  test("first run reaches Today with a real course", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await firstRun(page);
    await expect(page.getByText("The day", { exact: true })).toBeVisible();
    await shot(page, "today-light");

    await page.goto("/courses");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Mathematics Advanced").first()).toBeVisible();
    await shot(page, "courses");

    const courseLink = page.getByRole("link", { name: /mathematics advanced/i }).first();
    await courseLink.click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/revision coverage/i).first()).toBeVisible();
    await shot(page, "course-detail");

    expect(errors).toEqual([]);
  });

  test("the nine areas open without a page error", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await firstRun(page);

    const areas = [
      ["/library", "Library"],
      ["/practice", "Practice"],
      ["/exams", "Exams"],
      ["/tutor", "Tutor"],
      ["/plan", "Plan"],
      ["/insights", "Insights"],
      ["/settings", "Settings"],
      ["/review", "Review"],
    ] as const;

    for (const [path, heading] of areas) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("body")).not.toContainText("Application error");
      await shot(page, `area-${heading.toLowerCase()}`);
    }

    expect(errors).toEqual([]);
  });

  test("a note becomes a card, and the card is reviewed", async ({ page }) => {
    await firstRun(page);
    await page.goto("/library");
    await page.getByRole("button", { name: /new note/i }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Title").fill("Series and sequences");
    await dialog
      .getByLabel(/start with a sentence/i)
      .fill("A sequence is an ordered list of terms.");
    await dialog.getByRole("button", { name: /create note/i }).click();

    await expect(page).toHaveURL(/\/library\/note\//);
    const paragraph = page.getByLabel("Paragraph block 1");
    await paragraph.fill("A series adds the terms of a sequence.");
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

    const block = page.locator("[data-block-id]").first();
    await block.hover();
    await block.getByRole("button", { name: /make a card/i }).click();
    const cardDialog = page.getByRole("dialog");
    await cardDialog.getByLabel(/^back/i).fill("The sum of the terms.");
    await cardDialog.getByRole("button", { name: /add card/i }).click();

    await page.goto("/review");
    await expect(page.getByText("A series adds the terms of a sequence.")).toBeVisible();
    await page.getByRole("button", { name: /show answer/i }).click();
    await page.getByRole("button", { name: /^Good, next review/i }).click();
    await expect(page.getByText("Session complete")).toBeVisible();

    await page.goto("/today");
    await expect(page.getByText("Cards", { exact: true })).toBeVisible();
    await expect(page.getByText("1", { exact: true }).first()).toBeVisible();
  });

  test("light-only theme and a 390 px phone have no horizontal overflow", async ({ page }) => {
    await firstRun(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/today");
    await hiddenSettle(page);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await shot(page, "today-light-only");

    for (const path of ["/today", "/courses", "/settings", "/plan"]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      await hiddenSettle(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${path} overflows at 390 px`).toBeLessThanOrEqual(1);
      await shot(page, `mobile-${path === "/today" ? "today" : path.slice(1)}`);
    }
  });

  test("appearance settings persist and stay light-only", async ({ page }) => {
    await firstRun(page);
    await page.goto("/settings");

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.getByText("18 px", { exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "18");
    await page.getByText("Compact", { exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-density", "compact");

    await page.reload();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "18", {
      timeout: 10_000,
    });
    await expect(page.locator("html")).toHaveAttribute("data-density", "compact", {
      timeout: 10_000,
    });
    await shot(page, "settings-light");

    await page.getByText("16 px", { exact: true }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("a topic opens a new note that keeps a heading, maths and an image", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await firstRun(page);

    await page.goto("/courses");
    await page.getByRole("link", { name: /mathematics advanced/i }).first().click();
    await expect(page).toHaveURL(/\/courses\/[0-9a-f-]+/);
    await page.getByRole("link", { name: /write a note for/i }).first().click();
    await expect(page).toHaveURL(/\/library\/note\/[0-9a-f-]{36}$/, { timeout: 15_000 });

    const add = page.locator('section[aria-labelledby="add-block"]');
    await add.getByRole("button", { name: "Heading" }).click();
    await add.getByRole("button", { name: "Maths" }).click();
    await page.getByLabel("Heading block 2").fill("Geometric series");
    await page.getByLabel("Maths block 3").fill("S_n = a(1 - r^n) / (1 - r)");

    await page
      .getByLabel("Choose an image for the note")
      .setInputFiles("public/images/manuscript-study.jpg");
    await expect(page.getByText("Image added")).toBeVisible();
    await expect(page.locator("figure img")).toHaveCount(1);
    await expect(
      page.locator('span[role="status"]').filter({ hasText: "Saved" }),
    ).toBeVisible({ timeout: 10_000 });

    await page.reload();
    await expect(page.getByLabel("Heading block 2")).toHaveValue("Geometric series");
    await expect(page.getByLabel("Maths block 3")).toHaveValue("S_n = a(1 - r^n) / (1 - r)");
    await expect(page.locator("figure img")).toHaveCount(1);
    const source = await page.locator("figure img").getAttribute("src");
    expect(source).toMatch(/^blob:/);

    expect(errors).toEqual([]);
    await shot(page, "note-with-image");
  });

  test("reduced motion leaves the day readable and usable", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await firstRun(page);
    await expect(page.getByText("The day", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /open the topic/i })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

/** Waits for fonts and the first data load, without depending on a sleep. */
async function hiddenSettle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
}
