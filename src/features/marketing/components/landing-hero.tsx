import { ArrowRight } from "lucide-react";

import { MarginNote } from "@/features/marketing/components/section";
import { LiquidCta } from "@/features/marketing/components/motion-link";
import { Aurora } from "@/features/marketing/components/aurora";
import { Notebook } from "@/features/marketing/components/notebook/notebook";

/**
 * The opening folio. One measured column of type on the left, the marginal
 * layer on the right, then an indigo plate where the notebook is the argument:
 * white paper, indigo field, saffron only where marks are counted.
 */
export function LandingHero() {
  return (
    <section aria-labelledby="hero-heading" className="relative isolate w-full overflow-hidden">
      <Aurora />
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-x-10 gap-y-8 pt-12 pb-14 sm:pt-16 lg:grid-cols-[3.5rem_minmax(0,1fr)_16rem] lg:pb-16" data-hero-grid>
          <div aria-hidden="true" className="hidden font-mono text-2xs text-saffron-ink/80 lg:block">
            i
          </div>

          <div className="min-w-0 max-w-[58ch]">
            <p className="font-mono text-[10px] tracking-[0.18em] text-ink-soft uppercase">
              Manan · HSC study workspace · Sydney
            </p>

            <h1
              className="mt-5 font-heading text-[3rem] leading-[0.96] tracking-[-0.02em] text-ink sm:text-[3.9rem] lg:text-[4.3rem]"
              id="hero-heading"
            >
              Learn.
              <br />
              Reflect.
              <br />
              Master.
            </h1>

            <p className="mt-7 max-w-[46ch] text-[1.0625rem] leading-8 text-ink-soft">
              Notes, cards, timed papers and marking feedback for the HSC — hosted, not on-device.
            </p>
            <p className="mt-2 max-w-[46ch] text-[0.9375rem] leading-7 text-ink-soft/85">
              One workspace carries a subject from the first note to the last mark.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
              <LiquidCta href="/sign-up">Start free</LiquidCta>
              <a
                className="mk-link inline-flex items-center gap-1.5 text-sm font-medium text-ink"
                href="#notebook"
              >
                See a page of it
                <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            </div>

            <p className="mt-6 text-sm leading-6 text-muted-foreground">
              Free includes 30 credits a month. Pro is A$20 a month or A$199 a year
              with 2,000 credits. The 14-day trial takes no card.
            </p>
          </div>

          <aside className="min-w-0 lg:border-l lg:border-rule/70 lg:pl-5">
            <dl>
              <MarginNote term="मनन · manana">
                Reflection — the pondering that gives the product its name.
              </MarginNote>
              <MarginNote term="Courses">
                24 HSC subjects, 23 enrolable. Built from the syllabus, not guesswork.
              </MarginNote>
              <MarginNote term="Marking">
                Every answer marked against the paper&apos;s own rubric, with your
                working quoted.
              </MarginNote>
              <MarginNote term="Credits">
                A marked six-marker costs four credits. Every spend is receipted.
              </MarginNote>
            </dl>
          </aside>
        </div>
      </div>

      {/* The plate: the product on indigo, where the colour does the work. */}
      <div className="mk-plate bg-primary" id="notebook">
        <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <p className="mb-8 flex items-baseline justify-between gap-4 font-mono text-[10px] tracking-[0.18em] text-paper/60 uppercase">
            <span>Plate I · One spread of the workspace</span>
          </p>
          <Notebook />
        </div>
      </div>
    </section>
  );
}
