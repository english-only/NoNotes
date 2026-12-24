import { ArrowRight } from "lucide-react";

import { Aurora } from "@/features/marketing/components/aurora";
import { LiveSurface } from "@/features/marketing/components/live-surface";
import { Tilt } from "@/features/marketing/components/motion/tilt";
import { LiquidCta } from "@/features/marketing/components/motion-link";

const HEADLINE = [["Learn.", "Reflect."], ["Master."]];

/**
 * The opening screen: one bold statement on the left, the product itself on the
 * right. The surface is live — every tab, row and button in it is a real branch
 * of the component, which is the whole argument in one screen.
 */
export function LandingHero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative w-full overflow-hidden border-b border-border bg-background"
    >
      <Aurora />
      <div
        aria-hidden="true"
        className="mk-paper-grain pointer-events-none absolute inset-0 opacity-40"
      />

      <div
        className="relative mx-auto w-full max-w-6xl px-4 pt-14 pb-16 sm:px-6 sm:pt-20 lg:px-8 lg:pt-24 lg:pb-24"
        data-hero-grid
      >
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,31rem)] lg:gap-16">
          <div className="min-w-0">
            <p className="mk-enter mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-[11px] font-medium tracking-[0.16em] text-ink-soft uppercase">
              Built for the HSC
            </p>

            <h1
              className="font-heading text-[3.1rem] leading-[0.95] font-normal tracking-[-0.02em] text-ink sm:text-[4.2rem] lg:text-[4.8rem]"
              id="hero-heading"
            >
              {HEADLINE.map((line, index) => (
                <span className="mk-words" key={index}>
                  {index > 0 ? <br /> : null}
                  {line.map((word) => (
                    <span className="mk-word" key={word}>
                      <span className="mk-word__inner">{word}</span>{" "}
                    </span>
                  ))}
                </span>
              ))}
            </h1>

            <p className="mk-rise mk-delay-1 mt-7 max-w-xl text-lg leading-8 text-ink-soft sm:text-xl">
              Notes, cards, timed papers and marking feedback for the HSC.
            </p>

            <div className="mk-enter mk-delay-2 mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <LiquidCta href="/sign-up">Start free</LiquidCta>
              <a
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-ink transition-colors duration-200 hover:border-ink/30 hover:bg-secondary"
                href="#demo"
              >
                See it work
                <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            </div>

            <p className="mk-enter mk-delay-3 mt-5 max-w-md text-sm text-muted-foreground">
              Free includes 30 credits a month. The 14-day trial takes no card.
            </p>
          </div>

          <div className="mk-enter mk-delay-2 min-w-0 scroll-mt-24" id="demo">
            <Tilt max={5}>
              <LiveSurface />
            </Tilt>
          </div>
        </div>
      </div>
    </section>
  );
}
