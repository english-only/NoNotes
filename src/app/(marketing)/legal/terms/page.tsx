import Link from "next/link";

import {
  LegalList,
  LegalPage,
  LegalSection,
} from "@/features/marketing/components/legal-page";
import { pageMetadata } from "@/features/marketing/components/metadata";

export const metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "Draft Terms of Service for Manan: accounts, plans and credits, cancellation, acceptable use, AI features, consumer guarantees and governing law.",
  path: "/legal/terms",
});

export default function TermsPage() {
  return (
    <LegalPage
      summary="These terms explain the agreement between you and Manan when you use the hosted study workspace. They are written in plain English and sit alongside our Privacy Policy, AI Notice, Refunds policy and Acceptable Use policy."
      title="Terms of Service"
    >
      <LegalSection id="operator" title="1. Who we are and what these terms cover">
        <p>
          Manan is a hosted HSC study workspace operated by the Manan team
          (the operator legal name and Australian Business Number will be
          inserted before accounts open). References to “Manan”, “we”, “us” and
          “our” mean that operator. References to “you” mean the person who
          creates an account or uses the service.
        </p>
        <p>
          By creating an account or using Manan you agree to these terms. If you
          do not agree, do not create an account or use the service. If you are
          under 16, a parent or guardian must agree to these terms on your
          behalf as described in section 2.
        </p>
        <p>
          These terms do not limit any rights you have under the Australian
          Consumer Law or other laws that cannot be excluded by agreement.
        </p>
      </LegalSection>

      <LegalSection id="eligibility" title="2. Eligibility, age and guardian consent">
        <LegalList>
          <li>
            You need an account to use the workspace. You must give accurate
            information when you create it and keep it up to date.
          </li>
          <li>
            If you are under 16, you may only use the service with the consent
            and supervision of a parent or guardian. The sign-up flow records
            that consent and the guardian can contact us to review, export or
            delete the account.
          </li>
          <li>
            You must be capable of entering into a binding agreement, or have a
            parent or guardian do so for you.
          </li>
          <li>
            You may use Manan for your own study. You may not resell access,
            share your account or use the service on behalf of a school without
            a separate written arrangement.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="account" title="3. Your account and security">
        <p>
          Keep your password and sign-in methods secure. You are responsible
          for activity that happens under your account unless it results from
          our failure to take reasonable security steps. Tell us promptly if you
          think someone else has accessed your account.
        </p>
        <p>
          We may suspend or limit an account where we reasonably believe it is
          being misused, is compromised, or is creating a security, legal or
          service-integrity risk. Where it is safe and lawful to do so, we will
          tell you why and how to ask for a review.
        </p>
      </LegalSection>

      <LegalSection id="plans" title="4. Plans, credits, trials and billing">
        <p>
          Manan offers a Free plan and a Pro plan, with optional top-up credits.
          Prices are in Australian dollars and are displayed on the pricing
          page. If Manan is registered for GST, displayed prices include GST; if
          not, no GST is added. The tax treatment is shown at checkout before
          you pay.
        </p>
        <LegalList>
          <li>
            <strong>Free:</strong> A$0 forever, with 30 credits each month and
            the features listed on the pricing page.
          </li>
          <li>
            <strong>Pro:</strong> A$20 per month or A$199 per year, with 2,000
            credits each month. Monthly subscription credits reset each month
            and do not roll over.
          </li>
          <li>
            <strong>Trial:</strong> a 14-day trial with 500 credits, one per
            account, with no card required to start and no automatic charge at
            the end.
          </li>
          <li>
            <strong>Top-ups:</strong> one-time credit packs from A$1 for 100
            credits to A$100 for 10,000 credits. Top-up credits never expire.
          </li>
        </LegalList>
        <p>
          Credits are service units, not cash or stored value. They cannot be
          exchanged for money and are consumed when you run an action. The
          credit cost of an action is shown before you run it, and a receipt is
          saved after it completes. We may change credit prices prospectively
          and will give notice before a change affects credits you already
          hold.
        </p>
        <p>
          Payments are processed by Stripe and appear on your statement as
          Manan or the descriptor shown at checkout. We do not store full card
          details. There is no card surcharge. We will not charge you without
          clear disclosure of the amount and billing period.
        </p>
      </LegalSection>

      <LegalSection id="cancellation" title="5. Renewals, cancellation and refunds">
        <LegalList>
          <li>
            Subscriptions renew automatically for the same period unless you
            cancel before the renewal date.
          </li>
          <li>We send a renewal reminder 7 days before each renewal.</li>
          <li>
            You can cancel in two clicks from the billing portal in your
            account. We do not require a phone call, an email or a retention
            conversation.
          </li>
          <li>
            After you cancel, you keep access to the features you paid for
            until the end of the current billing period. Your account then
            continues on the Free plan.
          </li>
        </LegalList>
        <p>
          Our <Link className="font-medium text-primary underline underline-offset-4" href="/legal/refunds">Refunds and cancellation policy</Link>{" "}
          explains when refunds are available, how the Australian Consumer Law
          applies and how to ask for a remedy. Nothing in these terms excludes
          the consumer guarantees that apply under the Australian Consumer Law.
        </p>
      </LegalSection>

      <LegalSection id="ai" title="6. AI features and academic integrity">
        <p>
          Manan includes AI features for tutoring, notes, cards, practice
          questions, marking feedback and planning. AI output can be wrong or
          incomplete. Marks are estimates based on a rubric and the text you
          provide, not official results and not a substitute for your teacher or
          examiner.
        </p>
        <p>
          You must follow your school, system and examination rules for
          assessed work. Do not use Manan to cheat in an examination, test or
          assessment, and do not present AI-generated work as your own where
          those rules prohibit it. The{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/acceptable-use">Acceptable Use policy</Link>{" "}
          and{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/ai">AI Notice</Link>{" "}
          set out what is sent to AI providers, how marks are produced and what
          you must not do.
        </p>
      </LegalSection>

      <LegalSection id="content" title="7. Your content and our content">
        <p>
          You keep ownership of the notes, sources, answers, cards and other
          material you upload or create (your content). You give us a
          non-exclusive, worldwide licence to host, copy, process and transmit
          your content only as needed to provide, secure and support the
          service, including sending relevant material to an AI provider when
          you run a hosted AI action.
        </p>
        <p>
          We do not sell your content and do not use it to train AI models. You
          can export your workspace and request deletion as described in the
          Privacy Policy.
        </p>
        <p>
          We own the Manan name, interface, software, design system and the
          topic summaries we write. We link to official syllabus documents
          rather than copying their text, and those documents remain subject to
          their own owners’ rights and terms.
        </p>
      </LegalSection>

      <LegalSection id="availability" title="8. Availability, changes and third-party services">
        <p>
          We aim to keep Manan available and reliable, but we do not promise
          uninterrupted access. Maintenance, security work, provider outages and
          events outside our control may interrupt the service. The app includes
          a narrow offline shell; it is not a full offline synchronisation
          product.
        </p>
        <p>
          We may add, change or remove features as the product develops. Where
          a change materially reduces a paid feature you are using, we will
          give reasonable notice and explain your options, including any remedy
          required by law.
        </p>
        <p>
          Some features rely on third parties such as hosting, payment
          processing, email and AI providers. We remain responsible for the
          service we provide to you, but we are not responsible for third-party
          services you choose to access outside Manan.
        </p>
      </LegalSection>

      <LegalSection id="liability" title="9. Consumer guarantees and liability">
        <p>
          Our services come with guarantees that cannot be excluded under the
          Australian Consumer Law. For major failures with a service, you are
          entitled to cancel your service contract with us and get a refund for
          the unused portion, or to compensation for its reduced value. You are
          also entitled to choose a refund or replacement for major failures
          with goods. If a failure with the service does not amount to a major
          failure, you are entitled to have the problem remedied within a
          reasonable time, and if it is not remedied you may cancel and get a
          refund for the unused portion.
        </p>
        <p>
          Nothing in these terms limits or excludes those guarantees. Subject
          to those guarantees and to the extent permitted by law, we are not
          liable for indirect or consequential loss, or for loss caused by your
          use of AI output in a way that breaches these terms or your school’s
          rules.
        </p>
      </LegalSection>

      <LegalSection id="law" title="10. Governing law, changes and contact">
        <p>
          These terms are governed by the laws of New South Wales, Australia,
          and the courts of New South Wales have non-exclusive jurisdiction
          over disputes. Nothing prevents you from raising a complaint with a
          consumer protection regulator in your state or territory.
        </p>
        <p>
          We may update these terms as the service develops. We will post the
          updated version on this page, update the date above, and give
          reasonable notice of material changes that affect your rights. The
          version in force when you use the service applies to that use.
        </p>
        <p>
          Support and legal contact details will be published on the Help page
          before accounts open. The contact method currently listed on the Help
          page is a placeholder pending launch.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
