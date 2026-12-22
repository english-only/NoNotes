/**
 * Shared constants for the public marketing site.
 *
 * The production domain is supplied through NEXT_PUBLIC_SITE_URL at build time;
 * the fallback keeps canonical URLs, sitemap and JSON-LD deterministic locally.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://manan.app"
).replace(/\/$/, "");

export function absoluteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export const MARKETING_NAV = [
  { href: "/subjects", label: "Subjects" },
  { href: "/pricing", label: "Pricing" },
  { href: "/help", label: "Help" },
  { href: "/install", label: "Install" },
] as const;

export const LEGAL_NAV = [
  { href: "/legal/terms", label: "Terms of Service" },
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/ai", label: "AI Notice" },
  { href: "/legal/refunds", label: "Refunds and cancellation" },
  { href: "/legal/acceptable-use", label: "Acceptable Use" },
] as const;

export const SITE_DESCRIPTION =
  "Notes, cards, timed papers and marking feedback for the HSC — hosted, not on-device.";
