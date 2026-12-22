import { LANDING_FAQS } from "@/features/marketing/components/content";
import { FaqAccordion } from "@/features/marketing/components/faq-accordion";
import { ArrowLink } from "@/features/marketing/components/motion-link";
import { Section, SectionIntro } from "@/features/marketing/components/section";

export function LandingFaq() {
  return (
    <Section labelledBy="faq-heading" margin={<div>
          <p className="font-mono text-[10px] tracking-[0.16em] text-ink-soft uppercase">Still unsure</p>
          <p className="mt-1.5 text-[13px] leading-5 text-ink-soft">
            The help centre answers the rest, including what the agent will not do.
          </p>
          <div className="mt-3">
            <ArrowLink href="/help">Read the help centre</ArrowLink>
          </div>
        </div>} numeral="x" tone="paper">
      <div className="grid gap-8 lg:grid-cols-1">
        <div>
          <SectionIntro
            id="faq-heading"
            lede="Plain answers about the workspace, credits, data and what happens when school rules meet AI."
            title="Questions before you start."
          />
        </div>
        <div className="min-w-0 border-t border-rule/70">
          <FaqAccordion items={LANDING_FAQS} />
        </div>
      </div>
    </Section>
  );
}
