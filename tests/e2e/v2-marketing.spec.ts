import { expect, test, type Page } from "@playwright/test";

/**
 * Manan v2 public marketing site (SPEC §4.1, §18.10, §19).
 *
 * These journeys cover the landing page, subject/catalogue pages, pricing
 * facts, legal/help/install routes and SEO endpoints. Each test receives a
 * fresh browser context and collects console, page and HTTP errors.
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

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const root = document.documentElement;
    return Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
  });
}

function expectClean(errors: ErrorLog): void {
  expect(errors.page, `page errors:\n${errors.page.join("\n")}`).toEqual([]);
  expect(errors.console, `console errors:\n${errors.console.join("\n")}`).toEqual([]);
  expect(errors.http, `HTTP errors:\n${errors.http.join("\n")}`).toEqual([]);
}

const HERO_SUBLINE =
  "Notes, cards, timed papers and marking feedback for the HSC.";

const SECTION_HEADINGS = [
  "The five minutes before you close the laptop.",
  "This is what help looks like in your subject.",
  "One workspace carries the idea across subjects.",
  "One agent across the whole workspace.",
  "The right syllabus for your cohort.",
  "Your work stays yours.",
  "What it costs, marked against what you get.",
  "Questions before you start.",
] as const;

test.describe("Manan v2 marketing", () => {
  test("landing loads cleanly with the approved hero copy and every section", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    const response = await page.goto("/");
    expect(response?.ok(), "landing responds 2xx").toBeTruthy();
    await waitForHydrated(page);

    await expect(
      page.getByRole("heading", { level: 1, name: "Learn. Reflect. Master." }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText(HERO_SUBLINE, { exact: true })).toBeVisible();

    for (const heading of SECTION_HEADINGS) {
      await expect(
        page.getByRole("heading", { level: 2, name: heading, exact: true }),
        `section heading: ${heading}`,
      ).toBeVisible();
    }

    await expect(page.getByText("The stuck moment", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Questions before you start." }),
    ).toBeVisible();

    await settle(page);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    expectClean(errors);
  });

  test("subject selector tabs work by click and keyboard, and FAQ expands", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await waitForHydrated(page);

    const tablist = page.getByRole("tablist", { name: "Choose a subject demo" });
    const biology = tablist.getByRole("tab", { name: "Biology", exact: true });
    const panel = page
      .locator('section[aria-labelledby="subjects-heading"]')
      .getByRole("tabpanel")
      .first();

    await biology.click();
    await expect(biology).toHaveAttribute("aria-selected", "true");
    await expect(panel).toContainText("I can label a villus in the diagram");

    await page.keyboard.press("ArrowRight");
    const maths = tablist.getByRole("tab", {
      name: "Mathematics Advanced",
      exact: true,
    });
    await expect(maths).toHaveAttribute("aria-selected", "true");
    await expect(maths).toBeFocused();
    await expect(panel).toContainText(
      "I can differentiate, but I mix up maximum and minimum",
    );

    await page.keyboard.press("End");
    const modernHistory = tablist.getByRole("tab", {
      name: "Modern History",
      exact: true,
    });
    await expect(modernHistory).toHaveAttribute("aria-selected", "true");
    await expect(modernHistory).toBeFocused();
    await expect(panel).toContainText("my essay paragraphs turn into a list");

    await page.keyboard.press("Home");
    await expect(biology).toHaveAttribute("aria-selected", "true");
    await expect(biology).toBeFocused();
    await expect(panel).toContainText("I can label a villus in the diagram");

    const faqButton = page.getByRole("button", { name: "What is Manan?" });
    const answer = page.getByRole("region", { name: "What is Manan?" });
    await expect(faqButton).toHaveAttribute("aria-expanded", "false");
    await expect(answer).toBeHidden();
    await faqButton.click();
    await expect(faqButton).toHaveAttribute("aria-expanded", "true");
    await expect(answer).toBeVisible();
    await expect(answer).toContainText(
      "It keeps your courses, notes, cards, practice questions",
    );

    expectClean(errors);
  });

  test("landing has no horizontal overflow at 1440, 390 and 360 px", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForHydrated(page);
    await settle(page);

    for (const width of [1440, 390, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(100);
      await page.evaluate(() => window.scrollTo(0, 0));
      const overflow = await horizontalOverflow(page);
      expect(overflow, `landing overflows at ${width} px`).toBeLessThanOrEqual(1);
    }
  });

  test("reduced motion shows all copy without pinning or overflow", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await waitForHydrated(page);
    await settle(page);

    await expect(
      page.getByRole("heading", { level: 1, name: "Learn. Reflect. Master." }),
    ).toBeVisible();
    await expect(page.getByText(HERO_SUBLINE, { exact: true })).toBeVisible();

    for (const heading of SECTION_HEADINGS) {
      await expect(
        page.getByRole("heading", { level: 2, name: heading, exact: true }),
      ).toBeVisible();
    }

    const motionStyles = await page.evaluate(() => {
      const heading = document.querySelector("h1");
      const fade = document.querySelector(".mk-fade-in");
      const surface = document.querySelector("[data-live-surface]");
      if (!heading || !fade || !surface) return null;
      const headingStyle = getComputedStyle(heading);
      return {
        headingOpacity: headingStyle.opacity,
        headingTransform: headingStyle.transform,
        headingAnimation: headingStyle.animationName,
        fadeOpacity: getComputedStyle(fade).opacity,
        fadeAnimation: getComputedStyle(fade).animationName,
        surfacePresent: Boolean(surface),
      };
    });
    expect(motionStyles).not.toBeNull();
    expect(motionStyles?.headingOpacity).toBe("1");
    expect(motionStyles?.headingAnimation).toBe("none");
    expect(motionStyles?.headingTransform).toBe("none");
    expect(motionStyles?.fadeOpacity).toBe("1");
    expect(motionStyles?.fadeAnimation).toBe("none");
    expect(motionStyles?.surfacePresent).toBe(true);

    for (const width of [1440, 390, 360]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await horizontalOverflow(page);
      expect(overflow, `reduced-motion landing overflows at ${width} px`).toBeLessThanOrEqual(
        1,
      );
    }

    expectClean(errors);
  });

  test("pricing states the Australian dollar plans, credits, top-ups and AI budget", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    const response = await page.goto("/pricing");
    expect(response?.ok(), "pricing responds 2xx").toBeTruthy();
    await waitForHydrated(page);

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Pricing that shows its working.",
      }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);

    await expect(page.getByText("A$20", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/A\$199/).first()).toBeVisible();
    await expect(page.getByText("2,000 credits each month").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "What 2,000 credits looks like." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Top-ups that never expire" }),
    ).toBeVisible();
    await expect(page.getByRole("table", { name: /Top-up packs/ })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Where the A$20 goes." }),
    ).toBeVisible();
    await expect(
      page.getByText(/A\$5 AUD is set aside as a hard ceiling for variable AI and provider costs/),
    ).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    const overflow = await horizontalOverflow(page);
    expect(overflow, "pricing overflows at 390 px").toBeLessThanOrEqual(1);

    expectClean(errors);
  });

  test("subjects lists 24 identities with 23 selectable and Graphics not selectable", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    const response = await page.goto("/subjects");
    expect(response?.ok(), "subjects responds 2xx").toBeTruthy();
    await waitForHydrated(page);

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Subjects built for your cohort.",
      }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText(/24 HSC course identities/)).toBeVisible();
    await expect(page.getByText(/23 selectable at launch/)).toBeVisible();

    const graphicsLink = page.getByRole("link", {
      name: "Graphics and Multimedia Technology",
      exact: true,
    });
    await expect(graphicsLink).toBeVisible();
    const graphicsCard = page.locator("article").filter({ has: graphicsLink });
    await expect(graphicsCard).toContainText("Not selectable in 1.0");
    await expect(
      page.getByText(/Not selectable in 1\.0: Graphics and Multimedia Technology/),
    ).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    expect(
      await horizontalOverflow(page),
      "subjects overflows at 390 px",
    ).toBeLessThanOrEqual(1);

    await page.setViewportSize({ width: 1280, height: 900 });
    const biologyResponse = await page.goto("/subjects/biology");
    expect(biologyResponse?.ok(), "biology page responds 2xx").toBeTruthy();
    await waitForHydrated(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Biology", exact: true }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(
      page.getByRole("heading", { name: "How Manan helps in Biology." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Syllabus documents." }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Start studying" }),
    ).toHaveAttribute("href", "/sign-up");
    await expect(
      page.getByRole("link", { name: "Official syllabus document" }).first(),
    ).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    expect(
      await horizontalOverflow(page),
      "biology overflows at 390 px",
    ).toBeLessThanOrEqual(1);

    expectClean(errors);
  });

  test("legal, help and install pages render a heading without errors at 390 px", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });

    const routes = [
      ["/legal/terms", "Terms of Service"],
      ["/legal/privacy", "Privacy Policy"],
      ["/legal/ai", "AI Notice"],
      ["/legal/refunds", "Refunds and cancellation"],
      ["/legal/acceptable-use", "Acceptable Use"],
      ["/help", "Help and FAQ"],
      ["/install", "Install Manan"],
    ] as const;

    for (const [path, title] of routes) {
      const response = await page.goto(path);
      expect(response?.ok(), `${path} responds 2xx`).toBeTruthy();
      await waitForHydrated(page);
      await expect(
        page.getByRole("heading", { level: 1, name: title, exact: true }),
        `${path} has h1 ${title}`,
      ).toBeVisible();
      await expect(page.locator("h1"), `${path} has one h1`).toHaveCount(1);
      await settle(page);
      const overflow = await horizontalOverflow(page);
      expect(overflow, `${path} overflows at 390 px`).toBeLessThanOrEqual(1);
      expectClean(errors);
    }
  });

  test("sitemap, robots and the Open Graph image resolve", async ({ page }) => {
    await page.goto("/");
    await waitForHydrated(page);

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(ogImage, "og:image metadata").toContain("/opengraph-image");
    const twitterImage = await page
      .locator('meta[name="twitter:image"]')
      .getAttribute("content");
    expect(twitterImage, "twitter:image metadata").toContain("/opengraph-image");

    const ogResponse = await page.request.get("/opengraph-image");
    expect(ogResponse.status(), "OG image route responds 200").toBe(200);
    expect(ogResponse.headers()["content-type"]).toContain("image/");

    const sitemapResponse = await page.request.get("/sitemap.xml");
    expect(sitemapResponse.ok(), "sitemap.xml responds 2xx").toBeTruthy();
    const sitemap = await sitemapResponse.text();
    expect(sitemap).toContain("/pricing");
    expect(sitemap).toContain("/subjects");

    const robotsResponse = await page.request.get("/robots.txt");
    expect(robotsResponse.ok(), "robots.txt responds 2xx").toBeTruthy();
    const robots = await robotsResponse.text();
    expect(robots).toMatch(/Disallow:\s*\/today/);
    expect(robots).toMatch(/Disallow:\s*\/api/);
  });
  test("choosing a course leaves the page where it was", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await waitForHydrated(page);

    await page.evaluate(() => window.scrollTo({ top: 1200, behavior: "instant" }));
    await page.waitForTimeout(250);
    const before = await page.evaluate(() => window.scrollY);
    expect(before, "the page is scrolled before the test starts").toBeGreaterThan(0);

    const tablist = page.getByRole("tablist", { name: "Choose a subject demo" });

    // Keyboard: focus moves to the next tab, the page must not follow it.
    await tablist.getByRole("tab", { name: "Biology", exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(
      tablist.getByRole("tab", { name: "Mathematics Advanced", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await expect
      .poll(async () => page.evaluate(() => window.scrollY))
      .toBe(before);

    // Pointer: neither named course may jump the page.
    for (const name of ["Software Engineering", "Enterprise Computing"]) {
      const box = await tablist
        .getByRole("tab", { name, exact: true })
        .boundingBox();
      await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await expect(
        tablist.getByRole("tab", { name, exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      await expect
        .poll(async () => page.evaluate(() => window.scrollY))
        .toBe(before);
    }

    expectClean(errors);
  });

  test("hero surface switches steps and receipts a run", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await waitForHydrated(page);

    const tour = page.getByRole("tablist", { name: "A short tour of the workspace" });
    const panel = page.locator("[data-live-surface] [role=tabpanel]");

    await expect(panel).toContainText("Mark a 6-mark question on exchange surfaces");

    await tour.getByRole("tab", { name: /Marking/ }).click();
    await expect(panel).toContainText("Explain how exchange surfaces stay efficient");
    await expect(panel).toContainText("Names the ratio between surface area and volume");

    await panel.getByRole("button", { name: /Run marking/ }).click();
    await expect(panel).toContainText("Receipted · 4 credits");

    await tour.getByRole("tab", { name: /Cards/ }).click();
    await expect(panel).toContainText("Why does a villus have folds?");
    await panel.getByRole("button", { name: "Good", exact: true }).click();
    await expect(panel).toContainText("Graded Good");

    expectClean(errors);
  });

  test("landing stylesheet actually applies (Tailwind sources resolve)", async ({
    page,
  }) => {
    // Regression guard: marketing.css declares `@source` globs for the marketing
    // components. If one stops resolving, Tailwind emits none of their utilities
    // and the hero collapses into a single narrow column while every copy and
    // overflow assertion above still passes.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await waitForHydrated(page);

    const layout = await page.evaluate(() => {
      const hero = document.querySelector("[data-hero-grid]") as HTMLElement | null;
      const surface = document.querySelector("[data-live-surface]") as HTMLElement | null;
      const aurora = document.querySelector(".mk-aurora__field") as HTMLElement | null;
      if (!hero || !surface || !aurora) return null;
      const grid = hero.firstElementChild as HTMLElement | null;
      return {
        heroTracks: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0,
        maxWidth: getComputedStyle(hero).maxWidth,
        surfaceHeight: Math.round(surface.getBoundingClientRect().height),
        auroraOpacity: getComputedStyle(aurora).opacity,
      };
    });

    expect(layout, "hero, aurora and the live surface exist").not.toBeNull();
    expect(layout!.maxWidth, "hero container width resolved from marketing.css").not.toBe("none");
    expect(layout!.heroTracks, "the hero resolves to the statement and surface columns").toBe(2);
    expect(layout!.surfaceHeight, "the surface fills the hero column").toBeGreaterThan(300);
    expect(Number(layout!.auroraOpacity), "the colour fields paint").toBeGreaterThan(0);
  });
});
