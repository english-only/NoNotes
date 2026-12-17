import Link from "next/link";
import type { ReactNode } from "react";

const POINTS = [
  "Courses, notes and sources in one library",
  "FSRS review, practice marking and timed papers",
  "An AI tutor and agent that act inside your workspace",
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-backdrop min-h-dvh bg-background text-foreground">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-card focus:px-4 focus:text-sm focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
        href="#main"
      >
        Skip to main content
      </a>
      <div className="mx-auto grid min-h-dvh max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        <aside
          aria-label="About Manan"
          className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex"
        >
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-3 rounded-lg text-primary-foreground focus-visible:ring-2 focus-visible:ring-primary-foreground/70 focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
          >
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 font-devanagari text-xl leading-none"
            >
              म
            </span>
            <span className="font-heading text-2xl tracking-tight">Manan</span>
          </Link>

          <div className="max-w-md space-y-5">
            <p className="text-xs font-medium tracking-eyebrow text-primary-foreground/70 uppercase">
              Learn · Reflect · Master
            </p>
            <p className="font-heading text-4xl leading-[1.1] tracking-tight">
              A calmer way to master the HSC.
            </p>
            <p className="text-sm leading-relaxed text-primary-foreground/90">
              Manan brings your syllabus, notes, review and practice into one
              focused workspace, with an AI tutor that helps you understand
              rather than just answer.
            </p>
            <ul className="divide-y divide-primary-foreground/15 pt-2 text-sm text-primary-foreground/90">
              {POINTS.map((point) => (
                <li key={point} className="py-2.5 first:pt-0 last:pb-0">
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-primary-foreground/70">
            Built for HSC students in New South Wales.
          </p>
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="flex items-center justify-between px-5 py-5 sm:px-8 lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-lg font-heading text-xl text-foreground"
            >
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-lg bg-primary font-devanagari text-base leading-none text-primary-foreground"
              >
                म
              </span>
              Manan
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Home
            </Link>
          </header>

          <main
            className="flex flex-1 items-center justify-center px-4 py-6 sm:px-8 sm:py-10"
            id="main"
            tabIndex={-1}
          >
            <div className="w-full max-w-md">{children}</div>
          </main>

          <footer className="flex items-center justify-center gap-1 px-5 pb-6 text-center text-xs text-muted-foreground sm:px-8">
            <Link
              href="/legal/privacy"
              className="inline-flex min-h-11 items-center px-1 underline-offset-4 hover:underline"
            >
              Privacy
            </Link>
            <span aria-hidden="true"> · </span>
            <Link
              href="/legal/terms"
              className="inline-flex min-h-11 items-center px-1 underline-offset-4 hover:underline"
            >
              Terms
            </Link>
            <span aria-hidden="true"> · </span>
            <Link
              href="/legal/ai"
              className="inline-flex min-h-11 items-center px-1 underline-offset-4 hover:underline"
            >
              AI notice
            </Link>
          </footer>
        </div>
      </div>
    </div>
  );
}
