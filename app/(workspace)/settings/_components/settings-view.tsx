"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { AiSection } from "@/app/(workspace)/settings/_components/ai-section";
import { AppearanceSection } from "@/app/(workspace)/settings/_components/appearance-section";
import { BillingSection } from "@/app/(workspace)/settings/_components/billing-section";
import { DataSection } from "@/app/(workspace)/settings/_components/data-section";
import { ProfileSection } from "@/app/(workspace)/settings/_components/profile-section";
import { SettingsSection } from "@/app/(workspace)/settings/_components/section";
import { StudySection } from "@/app/(workspace)/settings/_components/study-section";
import { useSettings } from "@/lib/db/manan/settings";

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "appearance", label: "Appearance" },
  { id: "study", label: "Study" },
  { id: "ai", label: "AI key" },
  { id: "billing", label: "Billing" },
  { id: "data", label: "Data" },
  { id: "about", label: "About" },
] as const;

export function SettingsView({ about }: { about?: ReactNode } = {}) {
  const { settings } = useSettings();

  return (
    <div
      className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12"
      data-density={settings.density}
      data-text-size={settings.textSize}
      style={{
        fontSize: `${settings.textSize}px`,
        // Density is a spacing choice, not a type choice.
        ["--settings-row-gap" as string]: settings.density === "compact" ? "0.75rem" : "1rem",
      }}
    >
      <header className="flex flex-col gap-4 border-b border-border/60 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-2xs font-medium tracking-eyebrow text-primary uppercase">
            Settings
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
            Your workspace, on your terms.
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your profile, how Manan looks, how long you plan to study, the AI
            key you supply, your plan and the data you own.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
          <span className="rounded-full border border-border/70 bg-card/40 px-2.5 py-1">
            Hosted workspace
          </span>
          <span className="rounded-full border border-border/70 bg-card/40 px-2.5 py-1">
            Local demo data
          </span>
          <span className="rounded-full border border-border/70 bg-card/40 px-2.5 py-1">
            No telemetry
          </span>
        </div>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-14">
        <aside className="hidden lg:block">
          <nav aria-label="Settings sections" className="sticky top-20">
            <ul className="flex flex-col gap-1 border-l border-border/60">
              {SECTIONS.map((section, index) => (
                <li key={section.id}>
                  <a
                    className="group flex items-baseline gap-2 border-l-2 border-transparent py-1 pl-3 text-sm text-muted-foreground transition-colors duration-(--motion-micro) hover:border-primary/50 hover:text-foreground"
                    href={`#${section.id}`}
                  >
                    <span className="font-mono text-2xs tabular-nums opacity-60">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col gap-2 pl-3 text-xs">
              <Link
                className="text-primary underline-offset-2 hover:underline"
                href="/billing"
              >
                Billing and credits
              </Link>
              <Link
                className="text-primary underline-offset-2 hover:underline"
                href="/account"
              >
                Account and data
              </Link>
              <Link
                className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                href="/today"
              >
                Back to Today
              </Link>
            </div>
          </nav>
        </aside>

        <div className="flex min-w-0 flex-col gap-10">
          <ProfileSection />
          <AppearanceSection />
          <StudySection />
          <AiSection />
          <BillingSection />
          <DataSection />
          {about ?? (
            <SettingsSection
              description="What this version is, which fonts it ships, and the promises it does not break."
              id="about"
              index="07"
              title="About"
            >
              {null}
            </SettingsSection>
          )}
          <p className="border-t border-border/60 pt-6 text-2xs leading-5 text-muted-foreground">
            This build is running as a local demo: study tables stay in this
            browser&apos;s IndexedDB and no hosted account sync is connected.
            Billing and account data use hosted configuration when deployed;
            otherwise they say so plainly. In the browser-direct AI section, the
            provider you choose sees only the material a prompt needs.
          </p>
        </div>
      </div>
    </div>
  );
}
