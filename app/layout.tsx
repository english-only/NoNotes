import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import localFont from "next/font/local";
import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme";

/**
 * The four Manan faces (D-03). All OFL, all self-hosted, all subsets built at
 * fetch time: Fraunces and Public Sans and JetBrains Mono are latin variable
 * files, Tiro is cut down to the wordmark glyphs only. See app/fonts/ and
 * `npm run check:fonts` for the 220 KB budget.
 */
const fraunces = localFont({
  src: "./fonts/Fraunces-Variable-latin.woff2",
  variable: "--font-fraunces",
  weight: "100 900",
  display: "swap",
});

const publicSans = localFont({
  src: "./fonts/PublicSans-Variable-latin.woff2",
  variable: "--font-public-sans",
  weight: "100 900",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Variable-latin.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

const tiroDevanagari = localFont({
  src: "./fonts/TiroDevanagariHindi-Wordmark.woff2",
  variable: "--font-tiro-devanagari-hindi",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "Manan",
  title: {
    default: "Manan — Learn. Reflect. Master.",
    template: "%s — Manan",
  },
  description:
    "A local-first HSC study workspace: courses, notes, practice papers and spaced review, on your own device.",
};

export const viewport: Viewport = {
  // Light is the primary theme (A-05); dark is a full second theme (D-01).
  // Telling the browser both keeps native UI (scrollbars, form controls) in
  // step with whichever one the pre-paint script selects.
  colorScheme: "light dark",
  // Both match the page canvas: --background in app/globals.css, which is
  // var(--paper) #faf4e8 in light and #15171b in dark. Keep in step.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf4e8" },
    { media: "(prefers-color-scheme: dark)", color: "#15171b" },
  ],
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
      lang="en"
      // The server renders light; the pre-paint script below flips the class
      // before first paint when the stored choice or the OS asks for dark,
      // which is why hydration is expected to disagree about this attribute.
      className={`${fraunces.variable} ${publicSans.variable} ${jetbrainsMono.variable} ${tiroDevanagari.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body className="min-h-dvh">
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
