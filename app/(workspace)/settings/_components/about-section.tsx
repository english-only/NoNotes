"use client";

import { BookOpenCheck, ExternalLink, Type } from "lucide-react";

import {
  InlineNote,
  Panel,
  SettingsSection,
} from "@/app/(workspace)/settings/_components/section";

const FONTS = [
  {
    name: "Fraunces",
    role: "Display and headings",
    licence: "SIL Open Font License 1.1",
    file: "app/fonts/OFL-fraunces.txt",
  },
  {
    name: "Public Sans",
    role: "Interface and body",
    licence: "SIL Open Font License 1.1",
    file: "app/fonts/OFL-publicsans.txt",
  },
  {
    name: "JetBrains Mono",
    role: "Numbers, clocks and code",
    licence: "SIL Open Font License 1.1",
    file: "app/fonts/OFL-jetbrainsmono.txt",
  },
  {
    name: "Tiro Devanagari Hindi",
    role: "Wordmark only",
    licence: "SIL Open Font License 1.1",
    file: "app/fonts/OFL-tirodevanagarihindi.txt",
  },
] as const;

export function AboutSection() {
  return (
    <SettingsSection
      description="What this version is, which fonts it ships, and the promises it does not break."
      id="about"
      index="07"
      title="About"
    >
      <Panel>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-heading text-lg font-semibold tracking-[-0.02em]">
            Manan 1.0.0
          </p>
          <p className="font-mono text-2xs text-muted-foreground">
            Learn. Reflect. Master.
          </p>
        </div>
        <p className="mt-2 max-w-prose text-sm leading-6 text-muted-foreground">
          An HSC study workspace. In this local demo the database is named{" "}
          <span className="font-mono text-xs">manan</span>, holds one learner per
          browser, and never reads another app&apos;s database. Hosted accounts
          and sync are configured by deployment and are not connected here.
        </p>
      </Panel>

      <Panel>
        <p className="flex items-center gap-2 text-sm font-medium">
          <Type aria-hidden="true" className="size-4 text-primary" />
          Typefaces
        </p>
        <ul className="mt-3 divide-y divide-border/50">
          {FONTS.map((font) => (
            <li
              className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              key={font.name}
            >
              <div>
                <p className="text-sm font-medium" style={{ fontFamily: `var(--font-${font.name.toLowerCase().replace(/\s+/g, "-")})` }}>
                  {font.name}
                </p>
                <p className="text-2xs text-muted-foreground">{font.role}</p>
              </div>
              <p className="text-2xs text-muted-foreground">
                {font.licence} ·{" "}
                <span className="font-mono">{font.file}</span>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-2xs leading-5 text-muted-foreground">
          All four are self-hosted WOFF2 with <span className="font-mono">next/font/local</span>.
          The licence files ship with the app source.{" "}
          <a
            className="text-primary underline-offset-2 hover:underline"
            href="https://openfontlicense.org"
            rel="noreferrer"
            target="_blank"
          >
            Read the OFL
            <ExternalLink aria-hidden="true" className="ml-0.5 inline size-3" />
          </a>
        </p>
      </Panel>

      <Panel>
        <p className="flex items-center gap-2 text-sm font-medium">
          <BookOpenCheck aria-hidden="true" className="size-4 text-primary" />
          Syllabus and copyright
        </p>
        <div className="mt-2 flex flex-col gap-2 text-sm leading-6 text-muted-foreground">
          <p>
            NESA syllabus and past-paper text is all rights reserved. Manan ships
            no NESA text. It writes its own topic names and summaries, links out
            to the official documents, and parses only files the learner
            supplies, on the learner’s own device.
          </p>
          <p>
            The catalogue records 24 course identities, 23 selectable, and 30
            syllabus documents. Graphics and Multimedia Technology has no NESA
            course number and cannot be selected in 1.0. Cohorts before HSC 2026
            are not supported, and a course that begins after the learner’s
            cohort says so in the picker.
          </p>
        </div>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-2xs">
          <a
            className="text-primary underline-offset-2 hover:underline"
            href="https://curriculum.nsw.edu.au"
            rel="noreferrer"
            target="_blank"
          >
            NSW Curriculum
            <ExternalLink aria-hidden="true" className="ml-0.5 inline size-3" />
          </a>
          <a
            className="text-primary underline-offset-2 hover:underline"
            href="https://educationstandards.nsw.edu.au"
            rel="noreferrer"
            target="_blank"
          >
            NESA
            <ExternalLink aria-hidden="true" className="ml-0.5 inline size-3" />
          </a>
        </p>
      </Panel>

      <InlineNote>
        Every AI mark is an estimate, not an official HSC mark. Marks are labelled
        in the interface and stored with{" "}
        <span className="font-mono text-2xs">isEstimate: true</span>. Self-marking
        is always available and produces a real result.
      </InlineNote>
    </SettingsSection>
  );
}
