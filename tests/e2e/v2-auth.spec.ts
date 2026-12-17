import { expect, test, type Page } from "@playwright/test";

/**
 * Manan v2 auth surfaces (SPEC §4.2, §16.4, §17.7, §20.3, §26 J1/J2).
 *
 * This build has no Supabase env vars, so every auth surface must be honest
 * about demo mode: no fake hosted state, no demo marker written until the
 * learner explicitly chooses demo mode, and under-16 sign-up blocked without
 * guardian consent.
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

function expectClean(errors: ErrorLog): void {
  expect(errors.page, `page errors:\n${errors.page.join("\n")}`).toEqual([]);
  expect(errors.console, `console errors:\n${errors.console.join("\n")}`).toEqual([]);
  expect(errors.http, `HTTP errors:\n${errors.http.join("\n")}`).toEqual([]);
}

async function demoMarker(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    try {
      return window.localStorage.getItem("manan:demo-mode");
    } catch {
      return null;
    }
  });
}

async function indexedDatabaseNames(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const factory = indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string }>>;
    };
    if (typeof factory.databases !== "function") return [];
    const list = await factory.databases();
    return list.map((item) => item.name ?? "");
  });
}

async function fillAdultSignUp(page: Page): Promise<void> {
  await page.getByLabel("Name", { exact: true }).fill("Sam Learner");
  await page.getByLabel("Email", { exact: true }).fill("sam@example.com");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse");
  await page.getByLabel("Date of birth", { exact: true }).fill("2000-01-01");
  await page
    .getByRole("checkbox", { name: /I agree to the Terms of Service/ })
    .check();
}

test.describe("Manan v2 auth", () => {
  test("sign-in renders the hosted demo banner and labelled form", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto("/sign-in");
    await waitForHydrated(page);

    await expect(
      page.getByRole("heading", { level: 1, name: "Welcome back" }),
    ).toBeVisible();
    const banner = page.getByRole("status").filter({ hasText: "Demo mode is active" });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(
      "Hosted accounts aren't configured on this deployment",
    );
    await expect(banner).toContainText("nothing is saved to an account and no emails are sent");
    await expect(
      banner.getByRole("button", { name: "Continue in demo mode" }),
    ).toBeVisible();

    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Email me a sign-in link" }),
    ).toBeVisible();

    const google = page.getByRole("button", { name: "Continue with Google" });
    await expect(google).toBeDisabled();
    await expect(page.getByText(/Google sign-in is unavailable until hosted auth/)).toBeVisible();

    expect(await demoMarker(page)).toBeNull();
    expectClean(errors);
  });

  test("sign-in validates inputs accessibly and reports demo mode honestly", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await waitForHydrated(page);

    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const email = page.locator("#email");
    const password = page.locator("#password");
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(password).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Enter your email address.")).toBeVisible();
    await expect(page.getByText("Enter your password.")).toBeVisible();

    await page.getByLabel("Email", { exact: true }).fill("not-an-email");
    await page.getByLabel("Password", { exact: true }).fill("secret123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(await demoMarker(page)).toBeNull();

    await page.getByLabel("Email", { exact: true }).fill("student@example.com");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const notice = page
      .getByRole("status")
      .filter({ hasText: /Hosted accounts aren't configured on this deployment \(demo mode\)/ });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("nothing was sent or saved");
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(await demoMarker(page)).toBeNull();
  });

  test("sign-up exposes the age gate and blocks under-16 without guardian details", async ({
    page,
  }) => {
    await page.goto("/sign-up");
    await waitForHydrated(page);

    await expect(
      page.getByRole("heading", { level: 1, name: "Create your account" }),
    ).toBeVisible();
    const banner = page.getByRole("status").filter({ hasText: "Demo mode is active" });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Hosted accounts aren't configured on this deployment");

    await expect(page.getByLabel("Name", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Date of birth", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await expect(page.getByText("Enter your email address.")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
    await expect(page.getByText(/Enter your date of birth/)).toBeVisible();
    await expect(
      page.getByText("Please accept the Terms and Privacy Policy."),
    ).toBeVisible();
    await expect(page.locator("#name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#signup-email")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#signup-password")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#dateOfBirth")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#acceptTerms")).toHaveAttribute("aria-invalid", "true");

    const under16Year = new Date().getFullYear() - 10;
    await page.getByLabel("Name", { exact: true }).fill("Sam Learner");
    await page.getByLabel("Email", { exact: true }).fill("sam@example.com");
    await page.getByLabel("Password", { exact: true }).fill("correct-horse");
    await page.getByLabel("Date of birth", { exact: true }).fill(`${under16Year}-06-15`);

    await expect(
      page.getByText("Because you're under 16, we need a parent or guardian's consent below."),
    ).toBeVisible();
    const guardianEmail = page.getByLabel("Parent or guardian email", { exact: true });
    const guardianConsent = page.getByRole("checkbox", {
      name: /My parent or guardian consents/,
    });
    await expect(guardianEmail).toBeVisible();
    await expect(guardianConsent).toBeVisible();

    await page
      .getByRole("checkbox", { name: /I agree to the Terms of Service/ })
      .check();
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(
      page.getByText("A parent or guardian email is required if you are under 16."),
    ).toBeVisible();
    await expect(
      page.getByText("A parent or guardian must consent if you are under 16."),
    ).toBeVisible();
    await expect(guardianEmail).toHaveAttribute("aria-invalid", "true");
    await expect(guardianConsent).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/sign-up$/);
    expect(await demoMarker(page)).toBeNull();
    expect(await indexedDatabaseNames(page)).not.toContain("manan");
  });

  test("leaving sign-up and submitting in demo mode writes no workspace data", async ({
    page,
  }) => {
    await page.goto("/sign-up");
    await waitForHydrated(page);
    await fillAdultSignUp(page);

    // Leave at the form without finishing: nothing may be persisted.
    await page.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(await demoMarker(page)).toBeNull();
    expect(await indexedDatabaseNames(page)).not.toContain("manan");

    await page.goto("/sign-up");
    await waitForHydrated(page);
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("");
    await fillAdultSignUp(page);
    await page.getByRole("button", { name: "Create account" }).click();

    const notice = page
      .getByRole("status")
      .filter({ hasText: /Hosted accounts aren't configured on this deployment \(demo mode\)/ });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("nothing was sent or saved");
    await expect(page).toHaveURL(/\/sign-up$/);
    expect(await demoMarker(page)).toBeNull();
    expect(await indexedDatabaseNames(page)).not.toContain("manan");
  });

  test("forgot, reset and verify pages render h1 and labelled forms without errors", async ({
    page,
  }) => {
    const errors = watchErrors(page);
    const routes = [
      {
        path: "/forgot-password",
        heading: "Reset your password",
        labels: ["Email"],
        button: "Send reset link",
        continueDemo: false,
      },
      {
        path: "/reset-password",
        heading: "Choose a new password",
        labels: ["New password", "Confirm new password"],
        button: "Update password",
        continueDemo: false,
      },
      {
        path: "/verify-email",
        heading: "Check your inbox",
        labels: ["Email"],
        button: "Resend confirmation email",
        continueDemo: true,
      },
    ] as const;

    for (const route of routes) {
      const response = await page.goto(route.path);
      expect(response?.ok(), `${route.path} responds 2xx`).toBeTruthy();
      await waitForHydrated(page);
      await expect(
        page.getByRole("heading", { level: 1, name: route.heading, exact: true }),
      ).toBeVisible();
      await expect(page.locator("h1")).toHaveCount(1);
      for (const label of route.labels) {
        await expect(page.getByLabel(label, { exact: true })).toBeVisible();
      }
      await expect(
        page.getByRole("button", { name: route.button, exact: true }),
      ).toBeVisible();

      const banner = page.getByRole("status").filter({ hasText: "Demo mode is active" });
      await expect(banner).toBeVisible();
      if (route.continueDemo) {
        await expect(
          banner.getByRole("button", { name: "Continue in demo mode" }),
        ).toBeVisible();
      } else {
        await expect(
          page.getByRole("button", { name: "Continue in demo mode" }),
        ).toHaveCount(0);
      }
      expectClean(errors);
    }
  });

  test("Continue in demo mode opens the local workspace and records the demo marker", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await waitForHydrated(page);
    await page.getByRole("button", { name: "Continue in demo mode" }).click();

    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await demoMarker(page)).toBe("1");

    await expect(
      page.getByText("Local demo: study data stays in this browser."),
    ).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: "Demo mode is active" }),
    ).toHaveCount(0);
  });
});
