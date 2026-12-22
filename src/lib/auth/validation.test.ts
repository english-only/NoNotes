import { describe, expect, it } from "vitest";

import {
  ageOn,
  isUnder16,
  parseDateOnly,
  safeRedirectPath,
  signInSchema,
  signUpSchema,
} from "./validation";

function dobForAge(age: number, now = new Date()): string {
  const year = now.getUTCFullYear() - age;
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(Math.min(now.getUTCDate(), 28)).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const validAdult = () => ({
  name: "Alex Student",
  email: "Alex@Example.com",
  password: "correct-horse",
  dateOfBirth: "2000-01-01",
  acceptTerms: true,
});

describe("auth validation", () => {
  it("normalises email and validates sign-in", () => {
    const result = signInSchema.safeParse({
      email: "  Learner@Example.COM ",
      password: "secret",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("learner@example.com");
    expect(signInSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });

  it("allows an adult sign-up without guardian fields", () => {
    const parsed = signUpSchema.safeParse(validAdult());
    expect(parsed.success).toBe(true);
  });

  it("requires guardian email and consent for under-16 sign-up", () => {
    const under16 = {
      ...validAdult(),
      dateOfBirth: dobForAge(14),
    };
    const missing = signUpSchema.safeParse(under16);
    expect(missing.success).toBe(false);
    if (!missing.success) {
      const paths = missing.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain("guardianEmail");
      expect(paths).toContain("guardianConsent");
    }

    const complete = signUpSchema.safeParse({
      ...under16,
      guardianEmail: "parent@example.com",
      guardianConsent: true,
    });
    expect(complete.success).toBe(true);

    const invalidGuardian = signUpSchema.safeParse({
      ...under16,
      guardianEmail: "nope",
      guardianConsent: true,
    });
    expect(invalidGuardian.success).toBe(false);
  });

  it("rejects future/invalid dates and missing terms", () => {
    expect(
      signUpSchema.safeParse({ ...validAdult(), dateOfBirth: "2999-01-01" }).success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...validAdult(), dateOfBirth: "2020-02-31" }).success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...validAdult(), acceptTerms: false }).success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...validAdult(), password: "short" }).success,
    ).toBe(false);
  });

  it("computes age and under-16 status", () => {
    const now = new Date("2026-12-17T00:00:00Z");
    expect(ageOn("2010-12-17", now)).toBe(16);
    expect(ageOn("2010-12-18", now)).toBe(15);
    expect(isUnder16("2010-12-18", now)).toBe(true);
    expect(isUnder16("2010-12-17", now)).toBe(false);
    expect(parseDateOnly("2012-02-29")).not.toBeNull();
  });

  it("rejects non-leap Feb 29 and normalises redirects", () => {
    expect(parseDateOnly("2011-02-29")).toBeNull();
    expect(safeRedirectPath("/reset-password")).toBe("/reset-password");
    expect(safeRedirectPath("/today?tab=due")).toBe("/today?tab=due");
    expect(safeRedirectPath("//evil.example")).toBe("/today");
    expect(safeRedirectPath("https://evil.example")).toBe("/today");
    expect(safeRedirectPath("/\\evil")).toBe("/today");
    expect(safeRedirectPath(null)).toBe("/today");
    expect(safeRedirectPath("", "/billing")).toBe("/billing");
  });
});
