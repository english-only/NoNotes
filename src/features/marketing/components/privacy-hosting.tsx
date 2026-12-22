import { Check } from "lucide-react";

import { ArrowLink } from "@/features/marketing/components/motion-link";
import { MarginNote, Section, SectionIntro } from "@/features/marketing/components/section";

function DataPathDiagram() {
  return (
    <figure className="min-w-0">
      <div className="border-t border-rule/70 pt-4">
        <svg
          aria-labelledby="data-path-title data-path-desc"
          className="mx-auto h-auto w-full max-w-[22rem]"
          role="img"
          viewBox="0 0 360 282"
        >
          <title id="data-path-title">How a hosted request travels</title>
          <desc id="data-path-desc">
            Your browser connects to Manan functions and database in Sydney.
            When you use hosted AI, the relevant material is sent to the AI
            provider for that request.
          </desc>

          <rect
            fill="var(--card)"
            height="56"
            rx="10"
            stroke="var(--indigo)"
            strokeWidth="1.5"
            width="264"
            x="48"
            y="10"
          />
          <text
            fill="var(--ink)"
            fontSize="15"
            fontWeight="600"
            textAnchor="middle"
            x="180"
            y="34"
          >
            Your browser
          </text>
          <text
            fill="var(--ink-soft)"
            fontSize="12"
            textAnchor="middle"
            x="180"
            y="52"
          >
            Notes, cards, answers, plan
          </text>

          <path
            d="M180 66v30"
            fill="none"
            stroke="var(--indigo)"
            strokeWidth="1.5"
          />
          <path
            d="M175 91l5 6 5-6"
            fill="none"
            stroke="var(--indigo)"
            strokeWidth="1.5"
          />

          <rect
            fill="var(--accent)"
            height="62"
            rx="10"
            stroke="var(--indigo)"
            strokeWidth="1.5"
            width="264"
            x="48"
            y="102"
          />
          <text
            fill="var(--ink)"
            fontSize="15"
            fontWeight="600"
            textAnchor="middle"
            x="180"
            y="128"
          >
            Manan in Sydney
          </text>
          <text
            fill="var(--ink-soft)"
            fontSize="12"
            textAnchor="middle"
            x="180"
            y="147"
          >
            Functions syd1 · database ap-southeast-2
          </text>

          <path
            d="M180 164v30"
            fill="none"
            stroke="var(--indigo)"
            strokeDasharray="4 4"
            strokeWidth="1.5"
          />
          <path
            d="M175 189l5 6 5-6"
            fill="none"
            stroke="var(--indigo)"
            strokeWidth="1.5"
          />

          <rect
            fill="var(--card)"
            height="62"
            rx="10"
            stroke="var(--border)"
            strokeWidth="1.5"
            width="264"
            x="48"
            y="200"
          />
          <text
            fill="var(--ink)"
            fontSize="15"
            fontWeight="600"
            textAnchor="middle"
            x="180"
            y="226"
          >
            AI provider, per request
          </text>
          <text
            fill="var(--ink-soft)"
            fontSize="12"
            textAnchor="middle"
            x="180"
            y="245"
          >
            Only when you run a hosted AI action
          </text>
        </svg>
      </div>
      <figcaption className="mt-3 text-sm leading-6 text-muted-foreground">
        Only the material for the action you run leaves your account. Nothing is
        kept by the AI provider beyond that request.
      </figcaption>
    </figure>
  );
}

const PRIVACY_POINTS: Array<{ title: string; body: string }> = [
  {
    title: "Your notes are yours",
    body: "Nothing you write is sold, and nothing is used to train anyone's AI.",
  },
  {
    title: "Kept in Sydney",
    body: "Your workspace lives in an Australian data centre, not in your browser history.",
  },
  {
    title: "You can take it and leave",
    body: "Export everything, or delete the lot, from Settings — no email required.",
  },
];

export function PrivacyHosting() {
  return (
    <Section
      labelledBy="privacy-heading"
      margin={
        <dl>
          <MarginNote term="Privacy Policy">
            <ArrowLink href="/legal/privacy">Read the policy</ArrowLink>
          </MarginNote>
          <MarginNote term="AI Notice">
            <ArrowLink href="/legal/ai">Read the notice</ArrowLink>
          </MarginNote>
        </dl>
      }
      numeral="viii"
      tone="paper"
    >
      <SectionIntro
        id="privacy-heading"
        lede="Short version: it is your work, it stays in Australia, and you can take it with you."
        title="Your work stays yours."
      />

      <ul className="mt-7">
        {PRIVACY_POINTS.map((point) => (
          <li className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 border-t border-rule/60 py-3.5" key={point.title}>
            <Check aria-hidden="true" className="mt-1 size-4 text-saffron-ink" />
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-ink">{point.title}</span>
              <span className="mt-0.5 block text-sm leading-6 text-ink-soft">{point.body}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        <DataPathDiagram />
      </div>
    </Section>
  );
}
