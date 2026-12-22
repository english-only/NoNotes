import { ArrowLink, LiquidCta } from "@/features/marketing/components/motion-link";
import { PLANS, TOP_UPS, TRIAL } from "@/features/marketing/components/pricing-data";
import { MarginNote, Section, SectionIntro } from "@/features/marketing/components/section";

/**
 * Pricing as a rubric, not as cards: what you get, set against what it costs,
 * in the same table language the product uses to mark an answer.
 */
export function LandingPricing() {
  return (
    <Section
      labelledBy="pricing-preview-heading"
      numeral="ix"
      margin={
        <>
          <dl>
            <MarginNote term="Trial">{TRIAL.credits}, no card, one per account.</MarginNote>
            <MarginNote term="Top-ups">
              {TOP_UPS.slice(0, 3).map((pack: { price: string; credits: string }) => `${pack.price} · ${pack.credits}`).join(" · ")}
            </MarginNote>
            <MarginNote term="Cancelling">
              Cancelling takes two clicks in Settings. Nothing is held back.
            </MarginNote>
          </dl>
          <div className="mt-5">
            <ArrowLink href="/pricing">See pricing, top-ups and the AI budget</ArrowLink>
          </div>
        </>
      }
    >
      <SectionIntro
        id="pricing-preview-heading"
        lede="No card to start. Every action shows its credit cost before it runs, and the receipt lands in your account."
        title="What it costs, marked against what you get."
      />

      <table className="mt-8 w-full border-collapse text-left text-sm">
        <caption className="sr-only">
          Manan plans compared: price, monthly credits and what each includes
        </caption>
        <thead>
          <tr className="border-y border-rule/70">
            <th className="w-[22%] py-2.5 font-mono text-[10px] font-normal tracking-[0.14em] text-ink-soft uppercase" scope="col">
              Criterion
            </th>
            {PLANS.map((plan) => (
              <th
                className="py-2.5 pl-4 font-heading text-xl font-normal text-ink"
                key={plan.id}
                scope="col"
              >
                {plan.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-rule/50 align-top">
            <th className="py-3 font-mono text-[10px] font-normal tracking-[0.14em] text-ink-soft uppercase" scope="row">
              Price
            </th>
            {PLANS.map((plan) => (
              <td className="py-3 pl-4" key={plan.id}>
                <span className="mk-num block font-heading text-[1.6rem] leading-none text-ink">
                  {plan.price}
                </span>
                <span className="mt-1 block text-xs text-ink-soft">{plan.priceNote}</span>
              </td>
            ))}
          </tr>
          <tr className="border-b border-rule/50 align-top">
            <th className="py-3 font-mono text-[10px] font-normal tracking-[0.14em] text-ink-soft uppercase" scope="row">
              Credits
            </th>
            {PLANS.map((plan) => (
              <td className="mk-num py-3 pl-4 text-sm text-ink" key={plan.id}>
                {plan.credits}
              </td>
            ))}
          </tr>
          <tr className="border-b border-rule/50 align-top">
            <th className="py-3 font-mono text-[10px] font-normal tracking-[0.14em] text-ink-soft uppercase" scope="row">
              Included
            </th>
            {PLANS.map((plan) => (
              <td className="py-3 pl-4" key={plan.id}>
                <ul className="space-y-1.5 text-[13px] leading-5 text-ink-soft">
                  {plan.includes.map((item) => (
                    <li className="border-l border-saffron/40 pl-2.5" key={item}>
                      {item}
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <LiquidCta href="/sign-up">Start the trial</LiquidCta>
        <ArrowLink href="/pricing">Compare every line</ArrowLink>
      </div>
    </Section>
  );
}
