import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getCaptchaSiteKey, isCaptchaEnabled } from "./captcha";

describe("captcha configuration", () => {
  let original: string | undefined;

  beforeEach(() => {
    original = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  });

  afterEach(() => {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    } else {
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = original;
    }
  });

  it("is disabled when the site key is unset, empty, or whitespace", () => {
    expect(getCaptchaSiteKey()).toBeNull();
    expect(isCaptchaEnabled()).toBe(false);

    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "   ";
    expect(getCaptchaSiteKey()).toBeNull();
    expect(isCaptchaEnabled()).toBe(false);
  });

  it("returns the trimmed site key and enables captcha when configured", () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "  0x4AAAAAA-site-key  ";
    expect(getCaptchaSiteKey()).toBe("0x4AAAAAA-site-key");
    expect(isCaptchaEnabled()).toBe(true);
  });
});
