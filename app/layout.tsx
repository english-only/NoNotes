import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import localFont from "next/font/local";
import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme";

const geistSans = localFont({
  src: "./fonts/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "./fonts/SpaceGrotesk-Variable.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "NoNotes",
  title: {
    default: "NoNotes — Study with intention",
    template: "%s — NoNotes",
  },
  description:
    "A focused workspace for turning study material into lasting recall.",
};

export const viewport: Viewport = {
  // Dark is the primary theme; light is a designed second theme. Telling the
  // browser both keeps native UI (scrollbars, form controls) in step with
  // whichever one the bootstrap script selects.
  colorScheme: "dark light",
  // Both match the canvas token for their scheme, so the browser chrome never
  // clashes with the page. Keep in step with --background in app/globals.css.
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#040b0d" },
    { media: "(prefers-color-scheme: light)", color: "#f6fbfd" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // A nonce requires per-request rendering; reading headers/connection makes
  // that explicit instead of silently serving a stale static shell.
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      // `dark` here is the server-rendered default; the bootstrap script below
      // flips it before first paint when the stored choice (or the OS) is light,
      // which is why hydration is expected to disagree about this attribute.
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} dark h-full antialiased`}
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
