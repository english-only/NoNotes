import { ArrowLink } from "@/components/marketing/motion-link";
import { Section, SectionIntro } from "@/components/marketing/section";

function DataPathDiagram() {
  return (
    <figure className="min-w-0">
      <div className="rounded-2xl border border-border bg-card p-5">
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
        Hosted AI sends the material needed for that action to the provider. It
        is not used by Manan to train models.
      </figcaption>
    </figure>
  );
}

const PRIVACY_POINTS = [
  "Your workspace is stored in a Sydney-hosted database and served from Sydney functions, so you can pick up the same notes and cards on another device.",
  "Manan does not sell student data and does not use it to train AI models. Export and account deletion live in settings.",
  "Hosted AI sends only the material needed for the action you run. A bring-your-own-key key stays in your browser and never reaches Manan's servers.",
  "Offline support is deliberately narrow: the app shell, last-read pages and review ratings work offline and sync through an outbox.",
];

export function PrivacyHosting() {
  return (
    <Section labelledBy="privacy-heading" tone="recessed">
      <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-14">
        <div className="min-w-0">
          <SectionIntro
            id="privacy-heading"
            lede="A hosted workspace should be clear about where your work lives and where it goes."
            title="Hosted in Sydney. Not sold. Not used for training."
          />
          <ul className="mt-6 space-y-4">
            {PRIVACY_POINTS.map((point) => (
              <li
                className="border-t border-border pt-4 text-base leading-7 text-ink-soft"
                key={point}
              >
                {point}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
            <ArrowLink href="/legal/privacy">Read the Privacy Policy</ArrowLink>
            <ArrowLink href="/legal/ai">Read the AI Notice</ArrowLink>
          </div>
        </div>
        <DataPathDiagram />
      </div>
    </Section>
  );
}
