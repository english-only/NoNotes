import { ContinuityScenes } from "@/features/marketing/components/continuity-scenes";
import { LANDING_FAQS } from "@/features/marketing/components/content";
import { JsonLd } from "@/features/marketing/components/json-ld";
import { LandingFaq } from "@/features/marketing/components/landing-faq";
import { SubjectMarquee } from "@/features/marketing/components/subject-marquee";
import { LandingHero } from "@/features/marketing/components/landing-hero";
import { NotebookBand } from "@/features/marketing/components/notebook-band";
import { LandingPricing } from "@/features/marketing/components/landing-pricing";
import { pageMetadata } from "@/features/marketing/components/metadata";
import { PageProgress } from "@/features/marketing/components/page-progress";
import { PrivacyHosting } from "@/features/marketing/components/privacy-hosting";
import { StuckMoment } from "@/features/marketing/components/stuck-moment";
import { SubjectSelector } from "@/features/marketing/components/subject-selector";
import { SyllabusAlignment } from "@/features/marketing/components/syllabus-alignment";
import { UniversalAgent } from "@/features/marketing/components/universal-agent";
import { absoluteUrl } from "@/features/marketing/components/site";

export const metadata = pageMetadata({
  title: "Manan — Learn. Reflect. Master.",
  description:
    "Notes, cards, timed papers and marking feedback for the HSC — hosted, not on-device.",
  path: "/",
  absoluteTitle: true,
});

const softwareApplicationLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Manan",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  url: absoluteUrl("/"),
  description:
    "A hosted HSC study workspace for notes, cards, timed papers, marking feedback and an always-available study agent.",
  inLanguage: "en-AU",
  offers: [
    {
      "@type": "Offer",
      name: "Free",
      price: "0",
      priceCurrency: "AUD",
      description: "A$0 forever with 30 credits each month.",
    },
    {
      "@type": "Offer",
      name: "Pro monthly",
      price: "20",
      priceCurrency: "AUD",
      description: "A$20 per month with 2,000 credits each month.",
    },
    {
      "@type": "Offer",
      name: "Pro annual",
      price: "199",
      priceCurrency: "AUD",
      description: "A$199 per year with 2,000 credits each month.",
    },
  ],
};

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: LANDING_FAQS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function LandingPage() {
  return (
    <>
      <JsonLd data={softwareApplicationLd} />
      <JsonLd data={faqLd} />
      <PageProgress />
      <LandingHero />
      <SubjectMarquee />
      <StuckMoment />
      <NotebookBand />
      <SubjectSelector />
      <ContinuityScenes />
      <UniversalAgent />
      <SyllabusAlignment />
      <PrivacyHosting />
      <LandingPricing />
      <LandingFaq />
    </>
  );
}
