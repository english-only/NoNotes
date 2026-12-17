import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

/**
 * Axe over every area, light and dark, at desktop and phone width.
 * Serious and critical violations fail the test. Contrast is measured on the
 * rendered page, not only in the token gate.
 */

const AXE_PATH = path.resolve("node_modules/axe-core/axe.min.js");

type AxeResult = {
  violations: Array<{
    id: string;
    impact: string | null;
    help: string;
    nodes: Array<{ target: string[]; failureSummary?: string }>;
  }>;
};

async function firstRun(page: Page): Promise<void> {
  await page.goto("/welcome");
  await page.getByText("Mathematics Advanced", { exact: true }).click();
  await page.getByRole("button", { name: /continue/i }).click();
  await page.getByRole("button", { name: /start with today/i }).click();
  await expect(page).toHaveURL("/today");
}

async function scan(page: Page): Promise<AxeResult> {
  await page.addScriptTag({ path: AXE_PATH });
  return page.evaluate(async () => {
    const axe = (window as unknown as {
      axe: { run: (root: Document, options: unknown) => Promise<AxeResult> };
    }).axe;
    return axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
  });
}

function formatViolations(result: AxeResult): string {
  return result.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.help}\n  ${violation.nodes
          .map((node) => node.target.join(" "))
          .join("\n  ")}`,
    )
    .join("\n");
}

test("every area has no serious or critical axe violation", async ({ page }) => {
  await firstRun(page);
  await page.goto("/courses");
  await page.getByRole("link", { name: /mathematics advanced/i }).first().click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]+/);
  const courseUrl = page.url();

  const routes = [
    "/today",
    "/courses",
    courseUrl,
    "/library",
    "/practice",
    "/exams",
    "/tutor",
    "/plan",
    "/insights",
    "/settings",
    "/review",
    "/welcome",
  ];

  for (const route of routes) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const result = await scan(page);
    const serious = formatViolations(result);
    expect(serious, `${route}\n${serious}`).toBe("");
  }
});

test("OS dark preference stays light-only with no serious axe violations", async ({
  page,
}) => {
  await firstRun(page);
  await page.emulateMedia({ colorScheme: "dark" });
  for (const route of ["/today", "/courses", "/library", "/insights", "/settings"]) {
    await page.goto(route);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.evaluate(() => document.fonts.ready);
    const result = await scan(page);
    const serious = formatViolations(result);
    expect(serious, `${route} (light-only)\n${serious}`).toBe("");
  }
});

test("a 390 px phone has no serious or critical axe violation on Today", async ({
  page,
}) => {
  await firstRun(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/today");
  await page.evaluate(() => document.fonts.ready);
  const result = await scan(page);
  const serious = formatViolations(result);
  expect(serious, serious).toBe("");
});
