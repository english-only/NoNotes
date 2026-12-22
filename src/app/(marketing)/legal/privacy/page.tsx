import Link from "next/link";

import {
  LegalList,
  LegalPage,
  LegalSection,
} from "@/features/marketing/components/legal-page";
import { pageMetadata } from "@/features/marketing/components/metadata";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "Draft Privacy Policy for Manan: what student data is collected, how AI providers are used, Sydney hosting, retention, deletion, security and your rights.",
  path: "/legal/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalPage
      summary="This policy explains what personal information Manan collects, why we collect it, where it is hosted and the choices you have. It is written to align with the Australian Privacy Principles and will be finalised before launch."
      title="Privacy Policy"
    >
      <LegalSection id="scope" title="1. Scope and who is responsible">
        <p>
          This policy applies to the Manan hosted study workspace, website and
          related services. Manan is responsible for the personal information
          it handles (the operator legal name and contact details will be
          inserted before launch). If you are under 16, a parent or guardian
          should read this policy with you and can contact us on your behalf.
        </p>
        <p>
          This policy should be read with the{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/ai">AI Notice</Link>{" "}
          and the{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/terms">Terms of Service</Link>.
        </p>
      </LegalSection>

      <LegalSection id="collect" title="2. What we collect">
        <LegalList>
          <li>
            <strong>Account information:</strong> your email address,
            authentication identifiers, display name if you set one, your
            cohort or HSC year, and age band or guardian consent status.
          </li>
          <li>
            <strong>Study content:</strong> the courses and syllabus versions
            you add, notes, sources and uploads, cards, practice answers,
            exam papers and responses, marking feedback, plan items and
            settings.
          </li>
          <li>
            <strong>AI usage records:</strong> the prompts or material sent for
            a hosted AI action, the response, credit cost, the raw response
            kept for audit, and the receipt shown to you.
          </li>
          <li>
            <strong>Billing information:</strong> your plan, credit balance and
            ledger, invoices and the Stripe customer identifier. We do not
            receive or store your full card number.
          </li>
          <li>
            <strong>Technical and security information:</strong> device and
            browser details, IP address, session and security logs, error
            reports and rate-limit records needed to run and protect the
            service.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="use" title="3. How we use information">
        <p>We use personal information to:</p>
        <LegalList>
          <li>provide the workspace, save your work and sync it across your devices;</li>
          <li>run the features you ask for, including marking feedback and AI actions;</li>
          <li>manage credits, subscriptions, invoices and customer support;</li>
          <li>protect the service through authentication, rate limiting, abuse detection and security monitoring;</li>
          <li>meet legal, tax and regulatory obligations; and</li>
          <li>understand reliability and improve the product using aggregated operational data.</li>
        </LegalList>
        <p>
          We do not sell personal information or student data. We do not use
          student content to train AI models, and we do not build advertising
          profiles for students.
        </p>
      </LegalSection>

      <LegalSection id="ai-providers" title="4. AI providers and what is sent">
        <p>
          When you run a hosted AI action, Manan sends the material needed for
          that action to the selected AI provider, such as the relevant course
          and topic context, selected notes or source passages, your question,
          your answer draft and the rubric. We do not send your entire
          workspace when a smaller selection is enough.
        </p>
        <p>
          The providers currently planned are DeepSeek and Particle AI. We do
          not permit providers to use your content to train their models, and
          we use zero or minimal retention options where they are available.
          Providers may process data outside Australia, which is discussed in
          section 5. The{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/ai">AI Notice</Link>{" "}
          explains this in more detail.
        </p>
        <p>
          If you choose bring-your-own-key mode, the key stays in your browser
          and requests go directly from your browser to that provider under
          your own account with them. Manan does not receive your key.
        </p>
      </LegalSection>

      <LegalSection id="hosting" title="5. Hosting, storage and overseas disclosure">
        <p>
          Your workspace is stored in a hosted Postgres database and storage
          bucket in Sydney, Australia (AWS region ap-southeast-2), and
          application functions run in Sydney (Vercel region syd1). This means
          your study data is normally stored and processed in Australia.
        </p>
        <p>
          Some providers, including AI providers and email delivery services,
          may process data in other countries. Under the Australian Privacy
          Principles we take reasonable steps to ensure overseas recipients
          handle personal information in line with Australian requirements,
          and we only disclose what is needed for the relevant service. Where
          an AI provider is overseas, the material described in section 4 and
          the AI Notice may be sent to it when you choose to run that action.
        </p>
      </LegalSection>

      <LegalSection id="retention" title="6. Retention, export and deletion">
        <p>
          We keep your account and study content while your account is active.
          We keep billing and tax records for as long as the law requires. We
          keep security and operational logs for a limited period needed for
          security, troubleshooting and abuse prevention.
        </p>
        <p>
          You can export your workspace and ask to delete your account from
          settings once accounts open. Deleting your account removes your
          active workspace, notes, cards, practice, papers and AI history from
          our live systems, and backups are purged on our normal backup
          rotation. Where we cannot delete a record immediately because of a
          legal obligation, we will tell you what is retained and why.
        </p>
      </LegalSection>

      <LegalSection id="security" title="7. Security and data breaches">
        <p>
          We use encryption in transit, access controls, row-level authorisation
          so one account cannot read another account’s rows, scoped service
          credentials and audit logging for sensitive actions. No service can
          promise perfect security. If a data breach is likely to result in
          serious harm, we will assess it and notify affected individuals and
          the Office of the Australian Information Commissioner as required by
          the Notifiable Data Breaches scheme.
        </p>
      </LegalSection>

      <LegalSection id="children" title="8. Students under 16 and guardians">
        <p>
          Manan is designed for secondary students, including students under
          16. We require guardian consent during sign-up for users under 16,
          limit what we collect to what the service needs, and do not use
          student data for advertising or AI training. We are designing our
          practices with the Australian Privacy Principles and the Children’s
          Online Privacy Code (from 10 December 2027) in mind. A parent or
          guardian can ask to access, correct or delete a child’s account by
          contacting support.
        </p>
      </LegalSection>

      <LegalSection id="rights" title="9. Your privacy rights and complaints">
        <p>
          You can ask to access the personal information we hold about you,
          ask us to correct it, request deletion, or raise a concern about how
          we have handled it. We will respond within a reasonable time and
          normally within 30 days. We may need to verify your identity before
          acting on a request.
        </p>
        <p>
          If you are not satisfied with our response, you can contact the
          Office of the Australian Information Commissioner (OAIC). You can
          also ask a parent or guardian to make a request on your behalf. The
          privacy contact details will be published before launch.
        </p>
      </LegalSection>

      <LegalSection id="cookies" title="10. Cookies, changes and contact">
        <p>
          Manan uses essential cookies for sign-in sessions and security, and
          browser storage for preferences and the narrow offline cache. We do
          not use advertising cookies. If we add privacy-friendly product
          analytics later, we will describe it here and give you a choice
          where required.
        </p>
        <p>
          We may update this policy as the service develops. We will post the
          updated version here, update the date above, and give reasonable
          notice of material changes. Privacy questions and requests can be
          sent to the contact published on the Help page once it is live.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
