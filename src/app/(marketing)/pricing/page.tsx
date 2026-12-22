import { PRICING_FAQS } from "@/features/marketing/components/content";
import { FaqAccordion } from "@/features/marketing/components/faq-accordion";
import { JsonLd } from "@/features/marketing/components/json-ld";
import { ArrowLink, LiquidCta } from "@/features/marketing/components/motion-link";
import { pageMetadata } from "@/features/marketing/components/metadata";
import {
  AI_BUDGET_NOTE,
  CREDIT_EXAMPLES,
  PLANS,
  PRICING_FACTS,
  TOP_UPS,
  TRIAL,
} from "@/features/marketing/components/pricing-data";
import { Section, SectionIntro } from "@/features/marketing/components/section";

export const metadata = pageMetadata({
  title: "Pricing",
  description:
    "Manan pricing: Free A$0 with 30 credits a month, Pro A$20 a month or A$199 a year with 2,000 credits, top-ups that never expire and a 14-day no-card trial.",
  path: "/pricing",
});

const pricingFaqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: PRICING_FAQS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function PricingPage() {
  return (
    <>
      <JsonLd data={pricingFaqLd} />

      <Section containerClassName="py-14 sm:py-16 lg:py-20">
        <h1 className="max-w-3xl font-heading text-4xl font-semibold tracking-[-0.035em] text-ink text-balance sm:text-5xl">
          Pricing that shows its working.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-soft">
          Free is a real study workspace. Pro unlocks limits and hosted AI
          credits. Top-ups never expire. No card surcharge, no surprise
          charges, and cancellation takes two clicks.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <LiquidCta href="/sign-up">Start free</LiquidCta>
          <LiquidCta href="/sign-up?plan=pro" variant="secondary">
            Start 14-day trial
          </LiquidCta>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {PLANS.map((plan) => (
            <div
              className={
                plan.featured
                  ? "mk-hover-card relative flex min-w-0 flex-col rounded-2xl border border-primary bg-accent p-6 sm:p-7"
                  : "mk-hover-card relative flex min-w-0 flex-col rounded-2xl border border-border bg-card p-6 sm:p-7"
              }
              key={plan.id}
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink">
                  {plan.name}
                </h2>
                <span className="rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-ink-soft">
                  {plan.id === "pro" ? "Full tutor and agent" : "Starter workspace"}
                </span>
              </div>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="mk-price font-heading text-4xl text-ink">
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

        <div className="mt-6 flex flex-col gap-2 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p className="text-base leading-7 text-ink-soft">
            <span className="font-semibold text-ink">Trial:</span> {TRIAL.length},{" "}
            {TRIAL.credits}, {TRIAL.price.toLowerCase()}.
          </p>
          <p className="text-base leading-7 text-ink-soft">
            {TRIAL.note}
          </p>
        </div>

        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Pro annual is A$199 a year, A$41 less than paying monthly. Monthly
          credits reset each month and do not roll over.
        </p>
      </Section>

      <Section labelledBy="credits-heading" tone="recessed">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div className="min-w-0">
            <SectionIntro
              id="credits-heading"
              lede="Credits are service units. Every action shows its cost before it runs and saves a receipt when it finishes."
              title="What 2,000 credits looks like."
            />
            <ul className="mt-6 border-t border-border">
              {CREDIT_EXAMPLES.map((example) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-3"
                  key={example.action}
                >
                  <span className="mk-num font-heading text-2xl font-semibold text-ink">
                    {example.credits}
                  </span>
                  <span className="text-base text-ink-soft">{example.action}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              Approximate usage at launch credit prices. The credit cost of an
              action is shown before you run it.
            </p>
          </div>

          <div className="min-w-0">
            <h2
              className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl"
              id="topups-heading"
            >
              Top-ups that never expire
            </h2>
            <p className="mt-3 text-base leading-7 text-ink-soft">
              Buy extra credits for a busy assessment period. Purchased credits
              stay in your account until you use them and are available on Pro.
            </p>
            <div className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">
                  Top-up packs, price in Australian dollars and credits received
                </caption>
                <thead>
                  <tr className="border-b border-border bg-secondary">
                    <th className="px-4 py-3 text-sm font-semibold text-ink" scope="col">
                      Price
                    </th>
                    <th className="px-4 py-3 text-sm font-semibold text-ink" scope="col">
                      Credits
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {TOP_UPS.map((pack) => (
                    <tr className="border-b border-border last:border-b-0" key={pack.price}>
                      <th className="mk-num px-4 py-3 text-base font-medium text-ink" scope="row">
                        {pack.price}
                      </th>
                      <td className="px-4 py-3 text-base text-ink-soft">
                        {pack.credits}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              The A$1 pack is there for a small top-up. Larger packs cost less
              per credit because fixed payment fees take a bigger share of A$1.
              Top-ups are not a default purchase and never expire.
            </p>
          </div>
        </div>
      </Section>

      <Section labelledBy="ai-budget-heading" tone="paper">
        <div className="max-w-3xl">
          <SectionIntro
            id="ai-budget-heading"
            lede="We would rather show the numbers than hide them in a fair-use footnote."
            title="Where the A$20 goes."
          />
          <p className="mt-6 text-base leading-8 text-ink-soft">
            {AI_BUDGET_NOTE}
          </p>
          <div className="mt-6 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
            <ArrowLink href="/legal/refunds">Refunds and cancellation</ArrowLink>
            <ArrowLink href="/legal/ai">AI Notice</ArrowLink>
            <ArrowLink href="/legal/terms">Terms of Service</ArrowLink>
          </div>
        </div>
      </Section>

      <Section labelledBy="billing-facts-heading" tone="recessed">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div className="min-w-0">
            <SectionIntro
              id="billing-facts-heading"
              title="Billing without tricks."
              lede="The plain terms of paying for Manan."
            />
            <ul className="mt-6 space-y-4">
              {PRICING_FACTS.map((fact) => (
                <li
                  className="border-t border-border pt-4 text-base leading-7 text-ink-soft"
                  key={fact}
                >
                  {fact}
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
              Pricing questions
            </h2>
            <div className="mt-4 rounded-2xl border border-border bg-card px-5 sm:px-6">
              <FaqAccordion items={PRICING_FAQS} />
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
