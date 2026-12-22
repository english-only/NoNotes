import { describe, expect, it } from "vitest";

import { describeAuthError } from "./messages";

describe("describeAuthError", () => {
  it("maps provider errors to one actionable sentence without raw payloads", () => {
    expect(describeAuthError("Invalid login credentials")).toBe(
      "That email and password don't match an account.",
    );
    expect(describeAuthError("Email not confirmed")).toContain("Confirm your email");
    expect(describeAuthError("User already registered")).toContain("already exists");
    expect(describeAuthError("Email rate limit exceeded")).toContain("Too many attempts");
    expect(describeAuthError("Auth session missing!")).toContain("invalid or has expired");
    expect(describeAuthError("Provider is not enabled")).toContain("isn't enabled");
    expect(describeAuthError("Failed to fetch")).toContain("Couldn't reach");
    expect(describeAuthError("")).toBe("We couldn't complete that request. Please try again.");
    expect(describeAuthError("some raw upstream detail")).not.toContain("upstream");
  });
});
