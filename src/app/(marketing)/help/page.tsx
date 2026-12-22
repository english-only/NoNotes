import Link from "next/link";

import { HELP_FAQS } from "@/features/marketing/components/content";
import { FaqAccordion } from "@/features/marketing/components/faq-accordion";
import { JsonLd } from "@/features/marketing/components/json-ld";
import { ArrowLink } from "@/features/marketing/components/motion-link";
import { pageMetadata } from "@/features/marketing/components/metadata";
import { Section } from "@/features/marketing/components/section";

export const metadata = pageMetadata({
  title: "Help and FAQ",
  description:
    "Help for Manan: getting started, credits and plans, uploads and offline use, academic integrity, account export and deletion, and common questions.",
  path: "/help",
});

const helpFaqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HELP_FAQS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

const START_STEPS = [
  "Create an account and choose your HSC cohort year. If you are under 16, a parent or guardian confirms consent.",
  "Add the courses you are studying. Manan resolves the syllabus document that applies to your cohort.",
  "Write a note or add a source. Free includes one trial upload per month; Pro includes uploads within your storage quota.",
  "Ask the agent to turn a note into cards, or to explain a topic using your material. You see an estimate before it runs.",
  "Review due cards, try practice questions, mark a timed paper and check the receipt for the credits you spent.",
  "Open Plan to see the next block of study fitted around your exam dates.",
];

export default function HelpPage() {
  return (
    <>
      <JsonLd data={helpFaqLd} />

      <Section containerClassName="py-14 sm:py-16 lg:py-20">
        <h1 className="max-w-3xl font-heading text-4xl font-semibold tracking-[-0.035em] text-ink text-balance sm:text-5xl">
          Help and FAQ
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-soft">
          Everything you need to start, understand credits and use Manan
          honestly at school. If something is still unclear, the contact
          details below explain where to ask.
        </p>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div className="min-w-0">
            <section aria-labelledby="start-heading">
              <h2
                className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl"
                id="start-heading"
              >
                Start here
              </h2>
              <ol className="mt-5 space-y-4">
                {START_STEPS.map((step, index) => (
                  <li
                    className="flex gap-3 border-t border-border pt-4 text-base leading-7 text-ink-soft"
                    key={step}
                  >
                    <span className="mk-num w-5 shrink-0 font-mono text-sm font-semibold text-saffron-ink">
                      {index + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4">
                <ArrowLink href="/help/getting-started">Getting started guide</ArrowLink>
              </div>
            </section>

            <section aria-labelledby="billing-help-heading" className="mt-12">
              <h2
                className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl"
                id="billing-help-heading"
              >
                Credits, plans and billing
              </h2>
              <p className="mt-3 text-base leading-7 text-ink-soft">
                Free includes 30 credits each month. Pro is A$20 a month or
                A$199 a year with 2,000 credits each month. Top-up credits never
                expire, and the 14-day trial includes 500 credits with no card.
                Every action shows its credit cost before it runs and saves a
                receipt after it completes.
              </p>
              <p className="mt-3 text-base leading-7 text-ink-soft">
                Cancel in two clicks from the billing portal. A renewal reminder
                is sent 7 days before each renewal, and no card surcharge
                applies.
              </p>
              <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
                <ArrowLink href="/help/credits-billing">
                  Credits and billing guide
                </ArrowLink>
                <ArrowLink href="/pricing">Pricing and top-ups</ArrowLink>
                <ArrowLink href="/legal/refunds">
                  Refunds and cancellation
                </ArrowLink>
              </div>
            </section>
          </div>

          <div className="min-w-0 space-y-10">
            <section aria-labelledby="uploads-help-heading">
              <h2
                className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink"
                id="uploads-help-heading"
              >
                Uploads, sources and offline use
              </h2>
              <p className="mt-3 text-base leading-7 text-ink-soft">
                Add notes directly in the Library, or upload text and PDF files
                within your plan quota. Extraction shows progress while it
                runs. Importing a web page uses the URL extractor, which refuses
                unsafe destinations.
              </p>
              <p className="mt-3 text-base leading-7 text-ink-soft">
                Manan is hosted-first. The installed app keeps the shell,
                last-read pages and review ratings available offline, and syncs
                ratings through an outbox when you reconnect. Uploads, new
                courses and AI actions need a connection.
              </p>
              <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
                <ArrowLink href="/help/uploads-offline">
                  Uploads and offline guide
                </ArrowLink>
                <ArrowLink href="/install">Install Manan</ArrowLink>
              </div>
            </section>

            <section aria-labelledby="integrity-help-heading">
              <h2
                className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink"
                id="integrity-help-heading"
              >
                AI, marks and academic integrity
              </h2>
              <p className="mt-3 text-base leading-7 text-ink-soft">
                AI marks are estimates built from a rubric, quotes from your
                answer and a next step. Treat them as feedback to check with
                your teacher. Follow your school&apos;s rules for assessed work
                and do not use Manan during an exam unless your school allows
                it.
              </p>
              <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
                <ArrowLink href="/help/integrity">
                  AI and integrity guide
                </ArrowLink>
                <ArrowLink href="/legal/ai">AI Notice</ArrowLink>
                <ArrowLink href="/legal/acceptable-use">
                  Acceptable Use
                </ArrowLink>
              </div>
            </section>

            <section aria-labelledby="account-help-heading">
              <h2
                className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink"
                id="account-help-heading"
              >
                Account, privacy and your data
              </h2>
              <p className="mt-3 text-base leading-7 text-ink-soft">
                Your workspace is hosted in Sydney. Manan does not sell student
                data and does not use it to train AI models. Export and account
                deletion live in Settings once accounts open. Under 16s need
                guardian consent during sign-up.
              </p>
              <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
                <ArrowLink href="/help/account-privacy">
                  Account and privacy guide
                </ArrowLink>
                <ArrowLink href="/legal/privacy">Read the Privacy Policy</ArrowLink>
              </div>
            </section>
          </div>
        </div>
      </Section>

      <Section
        className="border-t border-border"
        labelledBy="help-faq-heading"
        tone="recessed"
      >
        <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-14">
          <div>
            <h2
              className="font-heading text-3xl font-semibold tracking-[-0.03em] text-ink text-balance sm:text-4xl"
              id="help-faq-heading"
            >
              Common questions
            </h2>
            <p className="mt-4 text-lg leading-8 text-ink-soft">
              Short answers about starting, credits, subjects, offline use and
              data.
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-border bg-card px-5 sm:px-6">
            <FaqAccordion items={HELP_FAQS} />
          </div>
        </div>
      </Section>

      <Section containerClassName="py-12 sm:py-14" labelledBy="contact-heading">
        <h2
          className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink"
          id="contact-heading"
        >
          Contact support
        </h2>
        <p className="mt-3 max-w-2xl text-base leading-7 text-ink-soft">
          Manan is pre-launch. Support contact details and response times will
          be published on this page before accounts open. For legal or privacy
          requests, use the same contact once it is listed. Read the{" "}
          <Link
            className="font-medium text-primary underline underline-offset-4"
            href="/legal/terms"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            className="font-medium text-primary underline underline-offset-4"
            href="/legal/privacy"
          >
            Privacy Policy
          </Link>{" "}
          for how requests are handled.
        </p>
      </Section>
    </>
  );
}
