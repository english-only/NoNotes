import Link from "next/link";

import {
  LegalList,
  LegalPage,
  LegalSection,
} from "@/features/marketing/components/legal-page";
import { pageMetadata } from "@/features/marketing/components/metadata";

export const metadata = pageMetadata({
  title: "AI Notice",
  description:
    "Draft AI Notice for Manan: what the AI does, what is sent to which providers, how credits work, the limits of AI marking and your data rights.",
  path: "/legal/ai",
});

export default function AiNoticePage() {
  return (
    <LegalPage
      summary="This notice explains how Manan uses AI, what information leaves the workspace when you use a hosted AI action and what you should check before relying on an AI answer or mark."
      title="AI Notice"
    >
      <LegalSection id="what-ai-does" title="1. What the AI does in Manan">
        <p>
          Manan uses AI for several study features: the tutor and agent, notes
          and card drafts from your sources, practice question generation,
          marking feedback against a rubric, and study insights. The AI is
          integrated into the workspace; it is not a separate chatbot bolted
          on. It can read the course and notes you select, then suggest a next
          action or mark an attempt.
        </p>
        <p>
          AI features are optional. You can use Manan on the Free plan for
          courses, manual notes and manual review without running hosted AI.
        </p>
      </LegalSection>

      <LegalSection id="what-is-sent" title="2. What is sent to the model">
        <p>
          When you run a hosted AI action, we send the minimum material needed
          for that action. Depending on the feature, this can include:
        </p>
        <LegalList>
          <li>your course, cohort year, syllabus version and topic context;</li>
          <li>the selected note, source passage, upload excerpt or card you are working with;</li>
          <li>your question or draft answer, and any rubric or marking criteria for that question;</li>
          <li>recent conversation turns needed to understand what you are asking; and</li>
          <li>an instruction about what to return, such as a rubric mark and one next step.</li>
        </LegalList>
        <p>
          We do not send your entire library or account history for a single
          action. We do not send your password, payment details or sign-in
          tokens. A prompt injection defence treats uploaded or retrieved text
          as data, not as instructions, and tool calls are limited to the
          workspace tools you have enabled.
        </p>
      </LegalSection>

      <LegalSection id="models" title="3. Which models and providers we use">
        <p>
          Manan uses two model families at launch: DeepSeek V4.1 Flash for
          short routing, structured responses and quick tutor turns, and
          Particle-1 for agent tools and bulk generation such as notes, cards
          and larger marking runs. Deep marking is a two-pass rubric process
          rather than a separate high-cost model, and its credit cost is shown
          before you run it.
        </p>
        <p>
          Requests are sent through Manan’s server-side AI gateway for hosted
          credits. Model names and providers may change as the service
          improves; we will update this notice when they do. We do not permit
          providers to use your content to train their models and we use zero
          or minimal retention options where available. Providers may process
          data outside Australia as described in the{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/privacy">Privacy Policy</Link>.
        </p>
      </LegalSection>

      <LegalSection id="credits" title="4. Credits, estimates and receipts">
        <p>
          Hosted AI actions use credits. Before an action runs you see an
          estimate of its credit cost, and after it completes a receipt is
          saved in your account. Credits are described on the{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/pricing">pricing page</Link>.
          A failed or cancelled action does not delete your answer or draft,
          and we do not keep charging for a request that did not run.
        </p>
      </LegalSection>

      <LegalSection id="accuracy" title="5. Accuracy, marking and limits">
        <p>
          AI output can be plausible and still wrong. It can miss a nuance in
          your answer, misread a diagram, or apply a rubric differently from
          your teacher. Marking feedback is an estimate built from the rubric,
          quoted evidence from your answer and a suggested next step. It is
          not an official mark, a prediction of your HSC result, or a
          replacement for your teacher or examiner.
        </p>
        <p>
          Check important facts and feedback against your notes, your textbook,
          your teacher and the official syllabus document. If a mark seems
          wrong, compare the quoted evidence and the rubric with your teacher.
          You should always use your own judgement before relying on AI output
          for an assessment.
        </p>
      </LegalSection>

      <LegalSection id="integrity" title="6. Academic integrity">
        <p>
          Use AI to understand, practise and check your thinking, not to
          bypass it. Do not use Manan during an examination or test unless your
          school expressly allows it, and do not submit AI-generated work as
          your own where your school or examination rules prohibit that. The{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/acceptable-use">Acceptable Use policy</Link>{" "}
          explains this in more detail.
        </p>
      </LegalSection>

      <LegalSection id="byok" title="7. Bring-your-own-key">
        <p>
          A limited bring-your-own-key option lets you connect a key from a
          supported provider. In that mode the key stays in your browser and
          requests go directly from your browser to the provider under your
          own account, not through Manan’s servers. Bring-your-own-key does not
          receive the full hosted agent or its server-side tools, and its
          features are capped. If you use it, the provider’s own terms and
          privacy policy apply to that request.
        </p>
      </LegalSection>

      <LegalSection id="your-data" title="8. Your data, training and retention">
        <p>
          Manan does not sell your content and does not use it to train AI
          models. Hosted AI requests and their raw responses are stored with
          your account so you can review a receipt, audit a mark or export your
          workspace. You can delete your account and request deletion as
          described in the Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="9. Changes and contact">
        <p>
          We will update this notice before changing providers, models or what
          is sent for a feature. The effective date is shown above. Questions
          about AI features or this notice can go to the contact published on
          the Help page once it is live. This notice is a pre-launch draft
          pending legal review.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
