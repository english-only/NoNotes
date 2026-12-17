import { LANDING_FAQS } from "@/components/marketing/content";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { ArrowLink } from "@/components/marketing/motion-link";
import { Section, SectionIntro } from "@/components/marketing/section";

export function LandingFaq() {
  return (
    <Section labelledBy="faq-heading" tone="recessed">
      <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-14">
        <div>
          <SectionIntro
            id="faq-heading"
            lede="Plain answers about the workspace, credits, data and what happens when school rules meet AI."
            title="Questions before you start."
          />
          <div className="mt-4">
            <ArrowLink href="/help">Read the help centre</ArrowLink>
          </div>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card px-5 sm:px-6">
          <FaqAccordion items={LANDING_FAQS} />
        </div>
      </div>
    </Section>
  );
}
