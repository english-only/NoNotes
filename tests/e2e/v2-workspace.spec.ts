import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/**
 * Manan v2 workspace journeys (SPEC §4.3–4.6, §18.10, §20.3, §26).
 *
 * Covers first run, light-only shell and navigation, the persistent Ask Manan
 * drawer, billing/account honesty, Insights, Settings, the command palette,
 * and the Today material tabs. Each test uses a fresh context, so deleting
 * local data inside one test cannot affect another.
 */

type ErrorLog = {
  console: string[];
  page: string[];
  http: string[];
};

function watchErrors(page: Page): ErrorLog {
  const errors: ErrorLog = { console: [], page: [], http: [] };
  page.on("console", (message) => {
    if (message.type() === "error") errors.console.push(message.text());
  });
  page.on("pageerror", (error) => errors.page.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.http.push(`${response.status()} ${response.url()}`);
    }
  });
  return errors;
}


async function waitForHydrated(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const candidates = Array.from(
        document.querySelectorAll("button, input, textarea, select"),
      );
      if (candidates.length === 0) return true;
      return candidates.every((node) =>
        Object.keys(node).some(
          (key) => key.startsWith("__reactFiber$") || key.startsWith("__reactProps$"),
        ),
      );
    },
    undefined,
    { timeout: 20_000 },
  );
}

async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
}

async function firstRun(page: Page): Promise<void> {
  await page.goto("/welcome");
  await waitForHydrated(page);
  await expect(
    page.getByRole("heading", { name: /which courses are you studying/i }),
  ).toBeVisible();

  await page.getByText("Mathematics Advanced", { exact: true }).click();
  await page.getByRole("button", { name: /continue/i }).click();

  await expect(
    page.getByRole("heading", { name: /how long is a normal study day/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /start with today/i }).click();
  await expect(page).toHaveURL(/\/today$/);
  await waitForHydrated(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test.describe("Manan v2 workspace", () => {
  test("first run opens Today light-only with the v2 navigation rail", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await firstRun(page);

    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/today");
    await waitForHydrated(page);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Main navigation" });
    for (const label of [
      "Today",
      "Courses",
      "Library",
      "Practice",
      "Exams",
      "Plan",
      "Insights",
      "Settings",
    ]) {
      await expect(
        nav.getByRole("link", { name: label, exact: true }),
        `nav link ${label}`,
      ).toBeVisible();
    }
    await expect(
      nav.getByRole("link", { name: "Today", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(nav.getByText("Study", { exact: true })).toBeVisible();
    await expect(nav.getByText("Plan", { exact: true }).first()).toBeVisible();
    await expect(nav.getByText("Ask", { exact: true })).toBeVisible();
    await expect(nav.getByRole("button", { name: /Ask Manan/ })).toBeVisible();
    await expect(nav.getByRole("link", { name: /review/i })).toHaveCount(0);

    await expect(
      page.getByText("Local demo: study data stays in this browser."),
    ).toBeVisible();
    expect(errors.page).toEqual([]);
    expect(errors.console).toEqual([]);
  });

  test("Ask Manan drawer opens by button and shortcut, reports no provider honestly, and restores focus", async ({
    page,
  }) => {
    await firstRun(page);

    const headerAsk = page.getByRole("button", { name: "Ask Manan (⌘J)" });
    await headerAsk.click();
    const drawer = page.getByRole("complementary", { name: "Ask Manan" });
    await expect(drawer).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);

    const contextChip = drawer.locator('[aria-label^="Context: "]');
    await expect(contextChip).toBeVisible();
    await expect(contextChip).toHaveAttribute(
      "aria-label",
      /^Context: Mathematics Advanced/,
    );
    await expect(
      drawer.getByRole("link", { name: /2,000 credits · demo/ }),
    ).toBeVisible();

    const suggestions = drawer.getByRole("group", { name: "Prompt suggestions" });
    for (const chip of ["Quiz me", "Explain", "Make cards", "Mark my answer"]) {
      await expect(
        suggestions.getByRole("button", { name: chip, exact: true }),
      ).toBeVisible();
    }

    const composer = drawer.getByLabel("Ask Manan a question");
    await expect(composer).toBeVisible();
    const send = drawer.getByRole("button", { name: "Send", exact: true });
    await expect(send).toBeDisabled();

    await composer.fill("Explain surface area");
    await expect(send).toBeEnabled();

    const [chatResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/api/ai/chat") &&
          response.request().method() === "POST",
      ),
      send.click(),
    ]);
    expect(chatResponse.status()).toBe(503);
    const chatBody = (await chatResponse.json()) as { code?: string };
    expect(chatBody.code).toBe("provider_not_configured");

    const alert = drawer.getByRole("alert");
    await expect(alert).toBeVisible({ timeout: 15_000 });
    await expect(alert).toContainText("The hosted agent isn't configured yet.");
    await expect(alert).toContainText("Your question was not sent to a model.");
    await expect(alert).toContainText("Material");
    await expect(alert).toContainText("Mathematics Advanced");
    await expect(alert).toContainText("Question");
    await expect(alert).toContainText("Explain surface area");
    await expect(alert.getByRole("link", { name: "Add a key in Settings" })).toHaveAttribute(
      "href",
      "/settings#ai",
    );
    await expect(drawer.getByText(/Receipt · failed/)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(headerAsk).toBeFocused();

    await page.keyboard.press("Control+J");
    await expect(drawer).toBeVisible();
    await expect(composer).toBeFocused();

    const resizer = drawer.getByRole("separator", { name: "Resize agent drawer" });
    await expect(resizer).toHaveAttribute("aria-valuenow", "400");
    await resizer.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(resizer).toHaveAttribute("aria-valuenow", "420");
    await page.keyboard.press("End");
    await expect(resizer).toHaveAttribute("aria-valuenow", "560");
    await page.keyboard.press("Home");
    await expect(resizer).toHaveAttribute("aria-valuenow", "360");

    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);

    await page.goto("/courses");
    await waitForHydrated(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.keyboard.press("Control+J");
    await expect(drawer).toBeVisible();
    await expect(
      drawer.locator('[aria-label="Context: No material in context"]'),
    ).toBeVisible();
    await drawer.getByRole("button", { name: "Close Ask Manan" }).click();
    await expect(drawer).toHaveCount(0);

    // Mobile viewport uses the modal bottom-sheet dialog role.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("button", { name: "More areas" })).toBeVisible();
    await page.keyboard.press("Control+J");
    const mobileDrawer = page.getByRole("dialog", { name: "Ask Manan" });
    await expect(mobileDrawer).toBeVisible();
    await expect(mobileDrawer).toHaveAttribute("aria-modal", "true");
    await page.keyboard.press("Escape");
    await expect(mobileDrawer).toHaveCount(0);
  });

  test("billing shows demo facts and reports honest not-configured billing", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto("/billing");
    await waitForHydrated(page);

    await expect(
      page.getByRole("heading", { level: 1, name: "Plan, credits and top-ups." }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText("Local demo mode", { exact: true })).toBeVisible();
    await expect(page.getByText("Free · A$0/month")).toBeVisible();
    await expect(page.getByText("2,000", { exact: true })).toBeVisible();
    await expect(
      page.getByText("It is not a hosted balance and not a purchase."),
    ).toBeVisible();
    await expect(page.getByText("A$20", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/A\$199/).first()).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Top-up packs", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Top up A$5", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Top up A$20", exact: true }),
    ).toBeVisible();

    const upgrade = page.getByRole("button", { name: /Upgrade · A\$20\/month/ });
    const [upgradeResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/api/stripe/checkout") &&
          response.request().method() === "POST",
      ),
      upgrade.click(),
    ]);
    expect(upgradeResponse.status()).toBe(503);
    const upgradeBody = (await upgradeResponse.json()) as {
      code?: string;
      error?: { code?: string };
    };
    expect(upgradeBody.code ?? upgradeBody.error?.code).toBe("billing_not_configured");
    await expect(
      page.getByRole("alert").filter({ hasText: /Billing isn't configured/ }),
    ).toContainText(
      "Billing isn't configured on this deployment. Nothing was charged.",
    );

    const [topUpResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/api/stripe/checkout") &&
          response.request().method() === "POST",
      ),
      page.getByRole("button", { name: "Top up A$5", exact: true }).click(),
    ]);
    expect(topUpResponse.status()).toBe(503);
    await expect(
      page.getByRole("alert").filter({ hasText: /Billing isn't configured/ }),
    ).toContainText(
      "Billing isn't configured on this deployment. Nothing was charged.",
    );
    await expect(
      page.getByText(/Checkout returned|Your plan and credits update/),
    ).toHaveCount(0);

    expect(errors.page).toEqual([]);
  });

  test("account exports local JSON and requires exact DELETE confirmation", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/account");
    await waitForHydrated(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Your account and your data." }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText("Local demo mode", { exact: true })).toBeVisible();
    await expect(page.getByText("Hosted account not connected")).toBeVisible();

    await expect(page.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/legal/privacy",
    );
    await expect(page.getByRole("link", { name: "AI Notice" })).toHaveAttribute(
      "href",
      "/legal/ai",
    );
    await expect(page.getByRole("link", { name: "Terms of Service" })).toHaveAttribute(
      "href",
      "/legal/terms",
    );

    const exportButton = page.getByRole("button", { name: "Export all data" });
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      exportButton.click(),
    ]);
    expect(download.suggestedFilename()).toMatch(
      /^manan-export-\d{4}-\d{2}-\d{2}\.json$/,
    );
    const downloadPath = await download.path();
    expect(downloadPath, "download path").toBeTruthy();
    const raw = await readFile(downloadPath as string, "utf8");
    expect(raw.length).toBeGreaterThan(50);
    const parsed = JSON.parse(raw) as {
      format?: unknown;
      schemaVersion?: unknown;
      appVersion?: unknown;
      exportedAt?: unknown;
      tables?: unknown;
    };
    expect(parsed.format).toBe("manan-export");
    expect(typeof parsed.schemaVersion).toBe("number");
    expect(parsed.appVersion).toBe("1.0.0");
    expect(typeof parsed.exportedAt).toBe("number");
    expect(parsed.tables && typeof parsed.tables === "object").toBeTruthy();
    await expect(
      page
        .locator("#main-content")
        .getByRole("status")
        .filter({ hasText: /Export downloaded from this browser's local demo database/ }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Delete all data" }).click();
    const confirmInput = page.getByLabel("Type DELETE in capitals to confirm");
    await expect(confirmInput).toBeFocused();
    const deleteButton = page.getByRole("button", { name: "Delete everything" });
    await expect(deleteButton).toBeDisabled();
    await confirmInput.fill("delete");
    await expect(deleteButton).toBeDisabled();
    await confirmInput.fill("DELETE ");
    await expect(deleteButton).toBeDisabled();
    await confirmInput.fill("DELETE");
    await expect(deleteButton).toBeEnabled();
    await deleteButton.click();
    await expect(
      page
        .locator("#main-content")
        .getByRole("status")
        .filter({
          hasText:
            "Local study data deleted from this browser. No hosted server account was connected or changed.",
        }),
    ).toBeVisible({ timeout: 15_000 });

    expect(pageErrors).toEqual([]);
  });

  test("Insights shows thirteen metrics, opens a metric detail, and 404s an unknown metric", async ({
    page,
  }) => {
    await firstRun(page);
    await page.goto("/insights");
    await waitForHydrated(page);

    await expect(
      page.getByRole("heading", { level: 1, name: "What the work says." }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText(/Thirteen measures of your own study/)).toBeVisible();
    await expect(page.locator("article")).toHaveCount(13);

    const timeLink = page.getByRole("link", { name: "Time studied", exact: true });
    await expect(timeLink).toBeVisible();
    const timeCard = page.locator("article").filter({ has: timeLink });
    await expect(timeCard).toContainText("Last 30 days");
    await expect(timeCard).toContainText("0 study sessions");
    await expect(timeCard).toContainText("Not enough data yet");

    await timeLink.click();
    await expect(page).toHaveURL(/\/insights\/time-studied$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Time studied", exact: true }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(
      page.getByText("Minutes with a study screen open and the tab active."),
    ).toBeVisible();
    await expect(page.locator("dt", { hasText: "Window" })).toBeVisible();
    await expect(page.locator("dt", { hasText: "Denominator" })).toBeVisible();
    await expect(page.getByText("0 study sessions").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Not enough data yet", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "History and table", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("table").first()).toBeVisible();

    const notFoundResponse = await page.goto("/insights/not-a-metric");
    expect(notFoundResponse?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "This page is missing." }),
    ).toBeVisible();
  });

  test("Settings is light-only, persists reading size and density, and exposes all sections", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await firstRun(page);
    await page.goto("/settings");
    await waitForHydrated(page);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Your workspace, on your terms.",
      }),
    ).toBeVisible();

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.getByText("Light only", { exact: true })).toBeVisible();
    await expect(page.getByRole("radio", { name: /dark/i })).toHaveCount(0);
    await expect(page.getByRole("radio", { name: /follow system/i })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /dark|follow system/i }),
    ).toHaveCount(0);

    for (const section of [
      "Profile",
      "Appearance",
      "Study",
      "AI key and provider",
      "Billing",
      "Data",
      "About",
    ]) {
      await expect(
        page.getByRole("heading", { level: 2, name: section, exact: true }),
        `settings section ${section}`,
      ).toBeVisible();
    }

    const settingsNav = page.getByRole("navigation", { name: "Settings sections" });
    await expect(settingsNav).toBeVisible();
    await settingsNav.getByRole("link", { name: /About/ }).click();
    await expect(page).toHaveURL(/\/settings#about$/);
    await expect(page.getByText("Manan 1.0.0", { exact: true })).toBeVisible();
    await expect(
      page.getByText(/Every AI mark is an estimate, not an official HSC mark/),
    ).toBeVisible();

    // The About anchor scrolls smoothly; reset to the top before clicking the
    // Appearance controls so WebKit cannot race the scroll animation.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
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

    expect(pageErrors).toEqual([]);
  });

  test("command palette opens, filters, and Escape closes only the topmost layer", async ({
    page,
  }) => {
    await firstRun(page);

    await page.keyboard.press("Control+K");
    const dialog = page.getByRole("dialog", { name: "Search Manan" });
    await expect(dialog).toBeVisible();
    const searchInput = dialog.getByRole("combobox", {
      name: "Search courses, notes, sources and areas",
    });
    await expect(searchInput).toBeFocused();
    await expect(dialog.getByRole("listbox", { name: "Results" })).toBeVisible();
    await expect(dialog.getByRole("option").filter({ hasText: "Settings" })).toBeVisible();

    await searchInput.fill("courses");
    await expect(
      dialog.getByRole("option", { name: /Courses/ }).first(),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Open search" })).toBeFocused();

    // Open both layers: Escape must close the palette and leave the drawer.
    await page.keyboard.press("Control+K");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Control+J");
    const drawer = page.getByRole("complementary", { name: "Ask Manan" });
    await expect(drawer).toBeVisible();
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  });

  test("Today material tabs switch content without moving the section header", async ({
    page,
  }) => {
    await page.goto("/subjects/biology");
    await waitForHydrated(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Biology", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Start studying" }),
    ).toHaveAttribute("href", "/sign-up");

    await firstRun(page);

    const tabs = page.getByRole("tablist", { name: "Material tabs" });
    const noteTab = tabs.getByRole("tab", { name: "Note", exact: true });
    const sourcesTab = tabs.getByRole("tab", { name: /^Sources/ });
    const questionsTab = tabs.getByRole("tab", { name: /^Questions/ });
    const syllabusTab = tabs.getByRole("tab", { name: "Syllabus", exact: true });
    const panel = tabs.locator("xpath=following-sibling::div[1]");

    await expect(noteTab).toHaveAttribute("aria-selected", "true");
    await expect(panel).toContainText("The page is blank.");
    const materialHeading = page.getByRole("heading", {
      name: "The material",
      exact: true,
    });
    const documentY = (locator: Locator) =>
      locator.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return rect.top + window.scrollY;
      });
    const waitForStableY = async (locator: Locator): Promise<number> => {
      let last = await documentY(locator);
      for (let attempt = 0; attempt < 20; attempt += 1) {
        await page.waitForTimeout(50);
        const next = await documentY(locator);
        if (Math.abs(next - last) <= 0.5) return next;
        last = next;
      }
      return last;
    };
    const headingBefore = await waitForStableY(materialHeading);
    const tabListBefore = await documentY(tabs);

    await sourcesTab.click();
    await expect(sourcesTab).toHaveAttribute("aria-selected", "true");
    await expect(panel).toContainText("No sources for this course.");

    await questionsTab.click();
    await expect(questionsTab).toHaveAttribute("aria-selected", "true");
    await expect(panel).toContainText("No questions here yet.");

    await syllabusTab.click();
    await expect(syllabusTab).toHaveAttribute("aria-selected", "true");
    await expect(panel).not.toContainText("No questions here yet.");
    await expect(panel.locator("h5").first()).toBeVisible();

    const headingAfter = await waitForStableY(materialHeading);
    const tabListAfter = await documentY(tabs);
    expect(
      Math.abs(headingAfter - headingBefore),
      "material heading moved between tabs",
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(tabListAfter - tabListBefore),
      "tab list moved between tabs",
    ).toBeLessThanOrEqual(1);
  });
});
