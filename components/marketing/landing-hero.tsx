import { LiquidCta } from "@/components/marketing/motion-link";
import { WorkspacePreview } from "@/components/marketing/workspace-preview";

export function LandingHero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="w-full overflow-hidden border-b border-border bg-background"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.95fr_1.05fr] lg:gap-8 lg:px-8 lg:py-24">
        <div className="min-w-0">
          <h1
            className="mk-enter font-heading text-[2.75rem] leading-[1.03] font-semibold tracking-[-0.04em] text-ink text-balance sm:text-6xl lg:text-[4.25rem]"
            id="hero-heading"
          >
            Learn. Reflect. Master.
          </h1>
          <p className="mk-enter mk-delay-1 mt-6 max-w-xl text-lg leading-8 text-ink-soft sm:text-xl sm:leading-9">
            Notes, cards, timed papers and marking feedback for the HSC —
            hosted, not on-device.
          </p>
          <div className="mk-enter mk-delay-2 mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <LiquidCta href="/sign-up">Start free</LiquidCta>
            <LiquidCta href="/subjects" variant="secondary">
              See subjects
            </LiquidCta>
          </div>
          <p className="mk-enter mk-delay-3 mt-5 max-w-lg text-base leading-7 text-muted-foreground">
            Free includes 30 credits a month. Pro is A$20 a month or A$199 a
            year with 2,000 credits. The 14-day trial takes no card.
          </p>
        </div>

        <div className="mk-enter mk-delay-2 min-w-0 lg:justify-self-end">
          <WorkspacePreview />
        </div>
      </div>
    </section>
  );
}
