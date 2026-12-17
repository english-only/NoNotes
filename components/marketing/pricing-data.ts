/** Pricing facts for the public site. These mirror SPEC §17 exactly. */

export type Plan = {
  id: "free" | "pro";
  name: string;
  price: string;
  priceNote: string;
  credits: string;
  summary: string;
  includes: string[];
  ctaLabel: string;
  ctaHref: string;
  featured?: boolean;
};

export const TRIAL = {
  length: "14 days",
  price: "No card required",
  credits: "500 credits",
  note: "One trial per account. There is no automatic charge at the end because no card is collected to start it.",
};

export const PRO_ANNUAL_SAVING = "A$41 less than paying monthly";

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: "A$0",
    priceNote: "forever",
    credits: "30 credits each month",
    summary:
      "A real study workspace for one course load, with manual notes and review.",
    includes: [
      "Courses and syllabus for your cohort",
      "Manual notes and review cards",
      "One trial upload per month",
      "Manual review and study sessions",
      "Limited bring-your-own-key chat and single-item marking, capped",
    ],
    ctaLabel: "Start free",
    ctaHref: "/sign-up",
  },
  {
    id: "pro",
    name: "Pro",
    price: "A$20",
    priceNote: "per month, or A$199 per year",
    credits: "2,000 credits each month",
    summary:
      "Unlimited notes, full file uploads and hosted AI credits for the full tutor and agent loop.",
    includes: [
      "Everything in Free",
      "Unlimited notes",
      "File uploads within your storage quota",
      "Hosted AI credits for the full tutor and agent",
      "Practice, marking feedback and timed papers",
      "Top-up credits whenever you need them",
    ],
    ctaLabel: "Start 14-day trial",
    ctaHref: "/sign-up?plan=pro",
    featured: true,
  },
];

export const TOP_UPS = [
  { price: "A$1", credits: "100 credits" },
  { price: "A$5", credits: "500 credits" },
  { price: "A$10", credits: "1,000 credits" },
  { price: "A$20", credits: "2,000 credits" },
  { price: "A$50", credits: "5,000 credits" },
  { price: "A$100", credits: "10,000 credits" },
] as const;

export const CREDIT_EXAMPLES = [
  { credits: "2,000", action: "quick tutor hints" },
  { credits: "400", action: "extended-response markings" },
  { credits: "200", action: "source note and card batches" },
  { credits: "80", action: "full timed papers" },
] as const;

export const AI_BUDGET_NOTE =
  "From each A$20 monthly payment, A$5 AUD is set aside as a hard ceiling for variable AI and provider costs. The remaining A$15 covers payment processing, hosting, support, development and margin. On our heavy-use benchmark, a heavy day is about 169 credits and roughly A$0.35 to A$0.40 in provider cost, so 2,000 credits and the A$5 budget both last about 12 to 14 days at conservative model rates. Credit prices are calibrated against measured usage before launch and reviewed if provider costs fall.";

export const PRICING_FACTS = [
  "Prices are in Australian dollars. If Manan is registered for GST, displayed prices include GST; the tax treatment is shown at checkout.",
  "No card surcharge.",
  "Monthly subscription credits reset each month and do not roll over. Top-up credits never expire.",
  "Credits are service units, not cash. The credit cost of an action is shown before it runs and a receipt is saved after it completes.",
  "Cancel in two clicks from the billing portal. A renewal reminder is sent 7 days before each renewal.",
] as const;
