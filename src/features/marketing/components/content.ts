/** Public FAQ copy shared by the landing page, help centre and FAQPage JSON-LD. */

export type FaqItem = {
  question: string;
  answer: string;
};

export const LANDING_FAQS: FaqItem[] = [
  {
    question: "What is Manan?",
    answer:
      "Manan is a hosted HSC study workspace. It keeps your courses, notes, cards, practice questions, timed papers, marking feedback and plan in one place, with an agent that can work across all of them.",
  },
  {
    question: "Do I need my own AI key?",
    answer:
      "No. The Free plan includes a small monthly credit allowance and a capped bring-your-own-key option. Pro includes 2,000 hosted AI credits each month for the full tutor and agent loop. A bring-your-own-key key stays in your browser and never reaches Manan's servers.",
  },
  {
    question: "How do credits work?",
    answer:
      "Credits are service units. Every action shows its credit cost before it runs and saves a receipt after it completes. Pro includes 2,000 credits each month, top-ups start at A$1 for 100 credits and never expire, and prices are listed openly on the pricing page.",
  },
  {
    question: "Where is my data stored?",
    answer:
      "Your workspace is hosted in Sydney. Manan does not sell student data and does not use it to train AI models. You can export your workspace and delete your account from settings.",
  },
  {
    question: "Does it work offline?",
    answer:
      "Manan is hosted-first. The app shell, last-read pages and review ratings work offline with a narrow outbox that replays when you reconnect. Full offline syncing, file uploads and AI calls need a connection.",
  },
  {
    question: "Which subjects are covered?",
    answer:
      "Manan lists 24 HSC course identities at launch, with 23 selectable once you choose your cohort. Graphics and Multimedia Technology is listed for a future cohort and is not selectable in 1.0.",
  },
  {
    question: "Are AI marks final?",
    answer:
      "No. AI marking is an estimate built from a rubric, quoted evidence from your answer and a next step. Treat it as feedback to check with your teacher or official material, and always follow your school's rules for assessed work.",
  },
  {
    question: "How do I cancel?",
    answer:
      "Cancel in two clicks from the billing portal. We send a renewal reminder 7 days before each renewal, and nothing in our terms limits the consumer guarantees you have under Australian Consumer Law.",
  },
];

export const PRICING_FAQS: FaqItem[] = [
  {
    question: "Is there a free plan?",
    answer:
      "Yes. Free is A$0 forever and includes 30 credits each month, courses and syllabus for your cohort, manual notes, manual review and one trial upload per month.",
  },
  {
    question: "What does the 14-day trial include?",
    answer:
      "The trial includes 500 credits for 14 days and does not ask for a card. It is limited to one trial per account, so there is no automatic charge to forget about.",
  },
  {
    question: "What happens to my credits if I cancel?",
    answer:
      "Top-up credits never expire. Monthly subscription credits reset each month and do not roll over. After cancellation your account continues on the Free plan, and you can subscribe again at any time.",
  },
  {
    question: "Can I buy extra credits without a subscription?",
    answer:
      "Top-ups are available on Pro, from A$1 for 100 credits up to A$100 for 10,000 credits. They never expire. They exist for busy assessment periods, not as a requirement to use the workspace.",
  },
  {
    question: "Does Manan use dark patterns or surprise charges?",
    answer:
      "No. Every action shows its credit cost before it runs, the credit meter is always visible, a renewal reminder is sent 7 days before each renewal, and cancellation takes two clicks in the billing portal. There are no card surcharges and no fake countdowns.",
  },
  {
    question: "Are prices GST inclusive?",
    answer:
      "Prices are shown in Australian dollars. If Manan is registered for GST, displayed prices include GST; if not, no GST is added. The tax treatment is stated at checkout before you pay.",
  },
];

export const HELP_FAQS: FaqItem[] = [
  {
    question: "How do I start my first course?",
    answer:
      "Create an account, choose your HSC cohort year and add the courses you are studying. Manan resolves the syllabus document that applies to your cohort and opens a Today view with the next action.",
  },
  {
    question: "How do I upload notes or a PDF?",
    answer:
      "Add a source from the Library. Text files and PDFs are extracted on upload within your plan's quota, with progress shown while it runs. Free includes one trial upload per month; Pro includes file uploads within your storage quota.",
  },
  {
    question: "How do I ask the agent for help?",
    answer:
      "Open the agent from any workspace surface. Ask about the course you are in, or ask it to read your notes, build cards, draft practice, mark an answer or plan your week. You see an estimated credit cost before you run it and a receipt after.",
  },
  {
    question: "Why does a subject show as not selectable?",
    answer:
      "Graphics and Multimedia Technology has no published course number yet and is not selectable in 1.0. It is listed so you can see the course identity and its future syllabus document, and it will become selectable for the relevant future cohort.",
  },
  {
    question: "Can I use Manan offline?",
    answer:
      "The installed app keeps the shell, last-read pages and review ratings available offline. Review ratings sync through an outbox when you reconnect. Creating courses, uploads and AI actions need a connection.",
  },
  {
    question: "How do I export or delete my data?",
    answer:
      "Your workspace export and account deletion live in Settings once accounts open. Deleting your account removes your active workspace after a short confirmation step, and the Privacy Policy explains what records we keep for legal and billing reasons.",
  },
];

/** The courses shown in the landing ribbon, in catalogue order. */
export const SUBJECT_RIBBON = [
  "Mathematics Advanced",
  "Biology",
  "Chemistry",
  "Physics",
  "English Advanced",
  "Modern History",
  "Economics",
  "Software Engineering",
  "Enterprise Computing",
  "Visual Arts",
  "Geography",
  "Legal Studies",
  "Business Studies",
  "Design and Technology",
  "Investigating Science",
];
