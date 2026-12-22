import Link from "next/link";

import { InstallHelper } from "@/features/marketing/components/install-helper";
import { ArrowLink } from "@/features/marketing/components/motion-link";
import { pageMetadata } from "@/features/marketing/components/metadata";
import { Section, SectionIntro } from "@/features/marketing/components/section";

export const metadata = pageMetadata({
  title: "Install Manan",
  description:
    "Install Manan as a progressive web app on iOS, Android or desktop. Keep the study shell and last-read pages available offline while your workspace stays synced from Sydney.",
  path: "/install",
});

const PLATFORM_STEPS = [
  {
    id: "ios",
    name: "iPhone and iPad (Safari)",
    steps: [
      "Open manan.app in Safari while connected to the internet.",
      "Tap the Share button in the toolbar.",
      "Scroll the share sheet and choose Add to Home Screen, then tap Add.",
      "Open Manan from the home screen. It launches in its own window.",
    ],
  },
  {
    id: "android",
    name: "Android (Chrome)",
    steps: [
      "Open Manan in Chrome while connected to the internet.",
      "Open the browser menu (three dots) and choose Install app or Add to Home screen.",
      "Confirm the install. Manan appears in your app list and home screen.",
      "Open the installed app and sign in to your account.",
    ],
  },
  {
    id: "desktop",
    name: "Desktop (Chrome or Edge)",
    steps: [
      "Open Manan in Chrome or Edge.",
      "Use the install icon in the address bar, or open the menu and choose Install Manan.",
      "Confirm the install. Manan opens in its own window.",
      "Pin it to your dock or taskbar if you want quick access.",
    ],
  },
];

export default function InstallPage() {
  return (
    <>
      <Section containerClassName="py-14 sm:py-16 lg:py-20">
        <h1 className="max-w-3xl font-heading text-4xl font-semibold tracking-[-0.035em] text-ink text-balance sm:text-5xl">
          Install Manan
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-soft">
          Manan is a progressive web app. Install it from your browser for a
          full-screen window, a home screen icon and a narrow offline shell. Your
          workspace still lives in Sydney and syncs across your devices.
        </p>

        <div className="mt-8 max-w-2xl">
          <InstallHelper />
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PLATFORM_STEPS.map((platform) => (
            <section
              aria-labelledby={`install-${platform.id}`}
              className="min-w-0 rounded-xl border border-border bg-card p-5"
              key={platform.id}
            >
              <h2
                className="font-heading text-xl font-semibold tracking-[-0.02em] text-ink"
                id={`install-${platform.id}`}
              >
                {platform.name}
              </h2>
              <ol className="mt-3 space-y-3">
                {platform.steps.map((step, index) => (
                  <li
                    className="flex gap-2.5 text-base leading-7 text-ink-soft"
                    key={step}
                  >
                    <span className="mk-num w-4 shrink-0 font-mono text-sm font-semibold text-saffron-ink">
                      {index + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </Section>

      <Section
        className="border-t border-border"
        labelledBy="offline-heading"
        tone="recessed"
      >
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div className="min-w-0">
            <SectionIntro
              id="offline-heading"
              title="What works offline, and what does not"
              lede="Manan is hosted-first. Installing the app does not move your database onto your device."
            />
          </div>
          <div className="min-w-0 space-y-4 text-base leading-7 text-ink-soft">
            <p>
              The installed app caches the app shell, fonts and icons. Pages you
              have opened recently stay readable, and review ratings you make
              offline wait in an outbox and sync when you reconnect.
            </p>
            <p>
              Creating courses and cards, uploads, URL imports, billing and AI
              actions need a connection. There is no full offline sync and no
              offline AI.
            </p>
            <p>
              When a new version is ready, the app shows an update banner. It
              does not reload the page while you are typing or in a timed paper.
            </p>
            <p>
              To remove the installed app, uninstall it from your device or
              remove it from the browser&apos;s app list. Your account and
              workspace stay in your Manan account until you delete them in
              Settings.
            </p>
            <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
              <ArrowLink href="/help">Help and FAQ</ArrowLink>
              <ArrowLink href="/legal/privacy">Privacy Policy</ArrowLink>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              Need to sign in first?{" "}
              <Link
                className="font-medium text-primary underline underline-offset-4"
                href="/sign-in"
              >
                Go to sign in
              </Link>
              .
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
