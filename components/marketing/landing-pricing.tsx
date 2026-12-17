import { ArrowLink, LiquidCta } from "@/components/marketing/motion-link";
import { PLANS, TRIAL } from "@/components/marketing/pricing-data";
import { Section, SectionIntro } from "@/components/marketing/section";

export function LandingPricing() {
  return (
    <Section labelledBy="pricing-preview-heading" tone="paper">
      <SectionIntro
        id="pricing-preview-heading"
        lede="No card to start. No surprise charges. Every action shows its credit cost before it runs, and cancellation takes two clicks."
        title="Start free. Bring in the full agent when you need it."
      />

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {PLANS.map((plan) => (
          <div
            className={
              plan.featured
                ? "flex min-w-0 flex-col rounded-2xl border border-primary bg-accent p-6 sm:p-7"
                : "flex min-w-0 flex-col rounded-2xl border border-border bg-card p-6 sm:p-7"
            }
            key={plan.id}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink">
                {plan.name}
              </h3>
              <span className="mk-num rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-ink-soft">
                {plan.id === "pro" ? "Full agent" : "Starter workspace"}
              </span>
            </div>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="mk-num font-heading text-4xl font-semibold tracking-[-0.03em] text-ink">
                {plan.price}
              </span>
              <span className="text-base text-ink-soft">{plan.priceNote}</span>
            </p>
            <p className="mk-num mt-2 text-base font-medium text-primary">
              {plan.credits}
            </p>
            <p className="mt-3 text-base leading-7 text-ink-soft">
              {plan.summary}
            </p>
            <ul className="mt-4 list-disc space-y-1.5 pl-5 text-base leading-7 text-ink-soft marker:text-saffron">
              {plan.includes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="mt-6 pt-1">
              <LiquidCta
                className="w-full sm:w-auto"
                href={plan.ctaHref}
                variant={plan.featured ? "primary" : "secondary"}
              >
                {plan.ctaLabel}
              </LiquidCta>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-2 rounded-xl border border-border bg-card px-5 py-4 text-base text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <p>
          <span className="font-medium text-ink">14-day trial:</span>{" "}
          {TRIAL.credits}, no card, one per account.
        </p>
        <p>
          <span className="font-medium text-ink">Top-ups:</span> from A$1 for
          100 credits. They never expire.
        </p>
      </div>

      <div className="mt-4">
        <ArrowLink href="/pricing">
          See pricing, top-ups and the AI budget
        </ArrowLink>
      </div>
    </Section>
  );
}
