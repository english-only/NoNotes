/**
 * Optional CAPTCHA configuration (Cloudflare Turnstile).
 *
 * The site key is public and ships in the browser bundle. Direct
 * `process.env.NEXT_PUBLIC_*` property access is intentional so Next can inline
 * the value. The provider secret lives only in Supabase Auth configuration and
 * never reaches this app.
 */
export function getCaptchaSiteKey(): string | null {
  const trimmed = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  return trimmed ? trimmed : null;
}

export function isCaptchaEnabled(): boolean {
  return getCaptchaSiteKey() !== null;
}
