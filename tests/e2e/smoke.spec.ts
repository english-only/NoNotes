import { expect, test } from "@playwright/test";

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

test("smoke: Today loads with the shell", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(msg.text());
    }
  });

  await page.goto("/");

  await expect(page.locator("h1").first()).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }).first(),
  ).toBeVisible();

  const criticalErrors = errors.filter(
    (e) =>
      !e.includes("favicon") &&
      !e.includes("404") &&
      !e.includes("Download the React DevTools"),
  );
  expect(criticalErrors).toHaveLength(0);
});

test("smoke: all nine areas return 200", async ({ page }) => {
  for (const route of ROUTES) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
  }
});
