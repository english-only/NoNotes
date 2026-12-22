import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ArrowLink } from "@/features/marketing/components/motion-link";
import { pageMetadata } from "@/features/marketing/components/metadata";
import { Section } from "@/features/marketing/components/section";

type HelpTopic = {
  slug: string;
  title: string;
  description: string;
  lede: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
  links: Array<{ href: string; label: string }>;
};

const TOPICS: readonly HelpTopic[] = [
  {
    slug: "getting-started",
    title: "Getting started",
    description:
      "Create a Manan account, choose your HSC cohort and courses, and open Today for the first time.",
    lede: "Set up your study year in a few minutes, then let Today propose the next useful action.",
    sections: [
      {
        heading: "Create an account and choose your cohort",
        paragraphs: [
          "Sign up with an email and password, a magic link or Google. If you are under 16, a parent or guardian confirms consent before your account is created.",
          "Choose your HSC cohort year. Manan resolves the syllabus document that applies to that cohort for every course you add, and tells you when a course starts in a later year.",
        ],
      },
      {
        heading: "Add your courses",
        paragraphs: [
          "Pick your courses from the catalogue. Twenty-three of the twenty-four listed courses are selectable in 1.0; Graphics and Multimedia Technology is listed for a future cohort because it does not yet have a published course number.",
          "Each course opens into notes, cards, practice, exams and coverage for that cohort. Enterprise Computing and Software Engineering remain separate courses.",
        ],
      },
      {
        heading: "Start on Today",
        paragraphs: [
          "Today shows your next exam, due cards, a proposed study length and one next action with a reason and a direct link. It also opens the agent drawer beside your material.",
          "You can study without an AI key: manual notes, review, imported papers, Plan and Insights all work without one.",
        ],
      },
    ],
    links: [
      { href: "/subjects", label: "Browse subjects" },
      { href: "/pricing", label: "See plans and credits" },
    ],
  },
  {
    slug: "credits-billing",
    title: "Credits and billing",
    description:
      "How Manan credits work, what each action costs, how top-ups and subscriptions are billed, and how to cancel.",
    lede: "Credits are Manan service units. Every AI action shows its price before it starts and saves a receipt after.",
    sections: [
      {
        heading: "Plans and credits",
        paragraphs: [
          "Free is A$0 and includes 30 credits each month, courses and syllabus for your cohort, manual notes and review, and one trial upload each month. Pro is A$20 a month or A$199 a year and includes 2,000 credits each month.",
          "The 14-day trial includes 500 credits and does not ask for a card. Top-ups are A$1 for 100 credits, up to A$100 for 10,000 credits, and never expire. Monthly subscription credits reset each month.",
        ],
      },
      {
        heading: "What actions cost",
        paragraphs: [
          "A quick tutor hint costs 1 credit, a standard explanation 2, a short-answer estimate 3, an extended-response estimate 5, note, card or question generation from one source 5 to 10, a full paper 25, and a multi-step agent action is held at an upfront estimate per step.",
          "An A$20 payment carries a hard A$5 AUD provider budget. At conservative rates, a heavy day uses about 169 credits and A$0.35 to A$0.40 of provider cost, so 2,000 credits and the A$5 budget last roughly 12 to 14 days of heavy use.",
        ],
      },
      {
        heading: "Billing, receipts and cancellation",
        paragraphs: [
          "Stripe handles card details, invoices and the billing portal. Manan never sees your full card number. Prices are shown in Australian dollars, and any GST treatment is stated at checkout.",
          "You can cancel in two clicks from the billing portal. Cancellation stops the next renewal; you keep access until the end of the period you paid for. A renewal reminder is sent seven days before each renewal. Nothing is charged while billing is not configured on a deployment.",
        ],
      },
    ],
    links: [
      { href: "/pricing", label: "Pricing and top-ups" },
      { href: "/legal/refunds", label: "Refunds and cancellation" },
    ],
  },
  {
    slug: "uploads-offline",
    title: "Uploads, sources and offline use",
    description:
      "How Manan handles text, PDF and URL sources, what stays on your device, and what works offline.",
    lede: "Your notes and sources stay yours. Extraction shows progress, and the app is honest about what needs a connection.",
    sections: [
      {
        heading: "Sources and uploads",
        paragraphs: [
          "Paste text or Markdown, add a web page with the URL extractor, or upload a PDF. PDFs are parsed on your device and extraction reports progress while it works.",
          "On Free, one trial PDF upload a month is parsed on your device; only a 3,000-character excerpt is stored and the original file is discarded. Pro uploads are stored privately per user within your storage quota, with limits of 25 MB and PDF, PNG or JPEG files only.",
          "Uploads are checked for their real file type, not just the name the browser reports. Invalid files are removed and never kept.",
        ],
      },
      {
        heading: "Offline behaviour",
        paragraphs: [
          "Manan is hosted-first with a narrow offline contract. The installed app keeps the public shell, fonts and icons available, and local drafts autosave while you type.",
          "Authenticated pages and private API responses are never cached by the service worker. Uploads, new courses, account changes and AI actions need a connection; you will see a clear message instead of a silent failure when you are offline.",
        ],
      },
      {
        heading: "Web page imports",
        paragraphs: [
          "The URL extractor fetches only public http and https addresses on standard ports. It refuses private network addresses and metadata endpoints, caps the response size, limits redirects and stores nothing.",
          "The page host sees the request and your IP address while it is fetched. Manan does not cache the page or keep your request details in logs.",
        ],
      },
    ],
    links: [
      { href: "/install", label: "Install Manan" },
      { href: "/legal/privacy", label: "Privacy Policy" },
    ],
  },
  {
    slug: "integrity",
    title: "AI, marks and academic integrity",
    description:
      "How Manan labels AI feedback, what AI marks can and cannot tell you, and how to use the app honestly at school.",
    lede: "AI marks are estimates to check with your teacher. Manan helps you understand your material; it does not do the assessed work for you.",
    sections: [
      {
        heading: "Marks are always estimates",
        paragraphs: [
          "Every AI marking response uses a rubric, quotes from your answer and gives a specific next step. The mark is stored as an estimate, labelled in the interface, and can be overridden with an audit trail.",
          "If a marking call fails or your answer is empty, Manan says it was not marked rather than recording a zero. Use self-marking whenever you want your own judgement to stand on its own.",
        ],
      },
      {
        heading: "What the AI and agent can do",
        paragraphs: [
          "The hosted agent can read your workspace, create notes, cards, questions and plan blocks, and start study flows with your confirmation for high-risk actions. Every tool call is allowlisted, validated, bounded and recorded by hash.",
          "Bring-your-own-key access is deliberately limited to basic chat and single-item basic marking, with daily caps. It does not unlock agent actions, bulk generation or the hosted tutor prompt.",
        ],
      },
      {
        heading: "Using Manan at school",
        paragraphs: [
          "Follow your school's rules for assessed work and exams. Do not use Manan during a timed exam or assessment unless your school explicitly allows it. Manan refuses AI during an open timed attempt and gives no hints or answers while the timer runs.",
          "AI output can be wrong. Check quoted material, numbers and rubric wording against your own notes and your teacher's feedback before relying on them.",
        ],
      },
    ],
    links: [
      { href: "/legal/acceptable-use", label: "Acceptable Use" },
      { href: "/legal/ai", label: "AI Notice" },
    ],
  },
  {
    slug: "account-privacy",
    title: "Account, privacy and your data",
    description:
      "Where Manan hosts your data, how to export or delete it, and how privacy works for students under 18.",
    lede: "Your workspace is hosted in Sydney. Manan does not sell student data and does not use it to train AI models.",
    sections: [
      {
        heading: "Where your data lives",
        paragraphs: [
          "Hosted accounts use Supabase in Sydney and app functions run in Sydney on Vercel. Notes, sources, cards, papers and progress belong to you and are protected per user at the database level.",
          "Manan uses no third-party analytics or tracking scripts. Provider keys you supply for bring-your-own-key access never reach Manan's servers, exports or logs.",
        ],
      },
      {
        heading: "Export and delete",
        paragraphs: [
          "Export gives you one JSON file with your study data and settings. In the local demo, export reads the browser database directly; with hosted accounts configured, the server exports only your own rows.",
          "Account deletion requires a typed confirmation and removes your rows and stored files through a server-side path. Export first if you want a copy. Billing and tax records are kept only where the law requires it.",
        ],
      },
      {
        heading: "Students under 18",
        paragraphs: [
          "If you are under 16, a parent or guardian confirms consent during sign-up. Manan collects the minimum needed to run your study workspace: account details, cohort year, courses and the content you add.",
          "You can ask for access, correction or deletion through the contact details published on the Help page before launch. Read the Privacy Policy for the full handling and complaint details.",
        ],
      },
    ],
    links: [
      { href: "/legal/privacy", label: "Privacy Policy" },
      { href: "/legal/terms", label: "Terms of Service" },
    ],
  },
];

const BY_SLUG = new Map(TOPICS.map((topic) => [topic.slug, topic]));

export function generateStaticParams() {
  return TOPICS.map((topic) => ({ topic: topic.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ topic: string }>;
}): Promise<Metadata> {
  const { topic: slug } = await params;
  const topic = BY_SLUG.get(slug);
  if (!topic) return { title: "Help topic not found" };
  return pageMetadata({
    title: topic.title,
    description: topic.description,
    path: `/help/${topic.slug}`,
  });
}

export default async function HelpTopicPage({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic: slug } = await params;
  const topic = BY_SLUG.get(slug);
  if (!topic) notFound();

  return (
    <Section containerClassName="py-14 sm:py-16 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold tracking-eyebrow text-saffron-ink uppercase">
          Help guide
        </p>
        <h1 className="mt-3 font-heading text-4xl font-semibold tracking-[-0.035em] text-ink text-balance sm:text-5xl">
          {topic.title}
        </h1>
        <p className="mt-5 text-lg leading-8 text-ink-soft">{topic.lede}</p>
        <p className="mt-3 text-sm text-ink-soft">
          <ArrowLink href="/help">All help and FAQ</ArrowLink>
        </p>
      </div>

      <div className="mt-10 max-w-3xl divide-y divide-border border-t border-border">
        {topic.sections.map((section) => (
          <section className="py-7" key={section.heading}>
            <h2 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink">
              {section.heading}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p className="mt-3 text-base leading-8 text-ink-soft" key={paragraph}>
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-6">
        {topic.links.map((link) => (
          <ArrowLink href={link.href} key={link.href}>
            {link.label}
          </ArrowLink>
        ))}
      </div>
    </Section>
  );
}
