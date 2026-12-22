import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import localFont from "next/font/local";
import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/system/service-worker-registration";
import { ThemeSync } from "@/components/system/theme-sync";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme";

/**
 * The four Manan faces (D-03). All OFL, all self-hosted, all subsets built at
 * fetch time: Figtree and JetBrains Mono are latin variable
 * files, Tiro is cut down to the wordmark glyphs only. See app/fonts/ and
 * `npm run check:fonts` for the 220 KB budget.
 */
const instrumentSerif = localFont({
  src: "./fonts/InstrumentSerif-Regular-latin.ttf",
  variable: "--font-instrument-serif",
  weight: "400",
  display: "swap",
  preload: true,
});

const figtree = localFont({
  src: "./fonts/Figtree-Variable-latin.woff2",
  variable: "--font-figtree",
  weight: "300 900",
  display: "swap",
  preload: true,
});

// Mono and wordmark glyphs are secondary to the first screen: they still load
// through @font-face when used, but do not compete with the initial JS for
// bandwidth on a throttled connection.
const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Variable-latin.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
  preload: false,
});

const tiroDevanagari = localFont({
  src: "./fonts/TiroDevanagariHindi-Wordmark.woff2",
  variable: "--font-tiro-devanagari-hindi",
  weight: "400",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://manan.app"),
  applicationName: "Manan",
  title: {
    default: "Manan — Learn. Reflect. Master.",
    template: "%s — Manan",
  },
  description:
    "A hosted, AI-first HSC study workspace: courses, notes, practice papers, marking feedback and an always-available tutor.",
};

export const viewport: Viewport = {
  // Deep Indigo is light-only in v2 (SPEC §18.1).
  colorScheme: "light",
  // The bottom bar uses env(safe-area-inset-bottom); it only resolves with
  // viewport-fit=cover on a notched phone.
  viewportFit: "cover",
  // Matches --background in app/globals.css: Deep Indigo canvas #FAF7F0.
  themeColor: "#FAF7F0",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // A nonce requires per-request rendering; reading headers/connection makes
  // that explicit instead of silently serving a stale static shell.
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en-AU"
      // The server renders light; the pre-paint script below flips the class
      // before first paint when the stored choice or the OS asks for dark,
      // which is why hydration is expected to disagree about this attribute.
      className={`${instrumentSerif.variable} ${figtree.variable} ${jetbrainsMono.variable} ${tiroDevanagari.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" sizes="180x180" />
        <meta name="apple-mobile-web-app-title" content="Manan" />
        <meta name="application-name" content="Manan" />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body className="min-h-dvh">
        <ThemeSync />
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
