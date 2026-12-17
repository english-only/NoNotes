import { ContinuityScenes } from "@/components/marketing/continuity-scenes";
import { LANDING_FAQS } from "@/components/marketing/content";
import { JsonLd } from "@/components/marketing/json-ld";
import { LandingFaq } from "@/components/marketing/landing-faq";
import { LandingHero } from "@/components/marketing/landing-hero";
import { LandingPricing } from "@/components/marketing/landing-pricing";
import { pageMetadata } from "@/components/marketing/metadata";
import { PageProgress } from "@/components/marketing/page-progress";
import { PrivacyHosting } from "@/components/marketing/privacy-hosting";
import { StuckMoment } from "@/components/marketing/stuck-moment";
import { SubjectSelector } from "@/components/marketing/subject-selector";
import { SyllabusAlignment } from "@/components/marketing/syllabus-alignment";
import { UniversalAgent } from "@/components/marketing/universal-agent";
import { absoluteUrl } from "@/components/marketing/site";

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
      <StuckMoment />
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
