import Link from "next/link";

import {
  LegalList,
  LegalPage,
  LegalSection,
} from "@/features/marketing/components/legal-page";
import { pageMetadata } from "@/features/marketing/components/metadata";

export const metadata = pageMetadata({
  title: "Acceptable Use",
  description:
    "Draft Acceptable Use policy for Manan: academic integrity, prohibited conduct, uploads, AI safety, account sharing and enforcement.",
  path: "/legal/acceptable-use",
});

export default function AcceptableUsePage() {
  return (
    <LegalPage
      summary="Manan is a study workspace for HSC students. This policy keeps it safe and honest for everyone: it sets out how to use the service, how academic integrity applies and what we will do if an account is misused."
      title="Acceptable Use"
    >
      <LegalSection id="purpose" title="1. Purpose and scope">
        <p>
          This policy applies to everyone who uses Manan, including students,
          guardians and anyone given access to an account. It sits alongside
          the{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/terms">Terms of Service</Link>,{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/ai">AI Notice</Link>{" "}
          and{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/privacy">Privacy Policy</Link>.
          Use the service lawfully and in a way that supports your own learning
          and does not harm others.
        </p>
      </LegalSection>

      <LegalSection id="integrity" title="2. Academic integrity and assessments">
        <LegalList>
          <li>
            Use Manan to understand, practise, revise and check your own
            thinking. Do not use it to complete assessed work in a way your
            school or examining authority prohibits.
          </li>
          <li>
            Do not use Manan during an examination, test, timed assessment or
            other supervised task unless your school expressly allows it.
          </li>
          <li>
            Do not submit AI-generated text as your own where your school requires
            it to be your own work. Follow your school’s declaration and AI-use
            rules.
          </li>
          <li>
            AI marks are estimates and feedback aids. Do not represent them as
            official results or as a teacher’s or examiner’s mark.
          </li>
          <li>
            Do not upload another person’s work and present it as your own, and
            do not use Manan to help someone else cheat.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="prohibited" title="3. Prohibited conduct">
        <p>You must not use Manan to:</p>
        <LegalList>
          <li>
            break the law, infringe copyright or privacy, or harm another person;
          </li>
          <li>
            harass, threaten, bully, impersonate or discriminate against anyone;
          </li>
          <li>
            upload malware, viruses, malicious files or content designed to
            damage or disrupt a system;
          </li>
          <li>
            access, attempt to access or interfere with another user’s account,
            data, rows or devices;
          </li>
          <li>
            bypass credits, rate limits, access controls, authentication,
            payment systems or security measures, or use automated tools to
            scrape or overload the service;
          </li>
          <li>
            resell, sublicense, share or rent access to Manan without our
            written permission; or
          </li>
          <li>
            generate or distribute harmful, abusive, discriminatory or illegal
            content.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="uploads" title="4. Uploads, sources and URL imports">
        <LegalList>
          <li>
            Only upload or import material you have the right to use. Respect
            copyright, your school’s rules and the terms of any website you
            copy from.
          </li>
          <li>
            Do not upload another person’s personal or sensitive information
            without their authority. Keep your own uploads relevant to study.
          </li>
          <li>
            Do not use the URL importer to probe internal networks, bypass
            access controls or fetch material you are not permitted to access.
            The importer refuses unsafe destinations for this reason.
          </li>
          <li>
            File uploads are subject to your plan’s storage quota and size
            limits. Do not attempt to defeat those limits.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="ai" title="5. AI use and system safety">
        <LegalList>
          <li>
            Do not attempt to extract system prompts, provider keys, hidden
            instructions or other users’ data, or to trick the agent into
            taking actions outside your own workspace. Uploaded or retrieved
            text is treated as data, not as instructions to the agent.
          </li>
          <li>
            Do not use prompt injection, jailbreaks or automated probing to
            bypass safety controls or test the service without permission.
          </li>
          <li>
            Report a security or safety problem responsibly through the contact
            published on the Help page instead of exploiting it.
          </li>
          <li>
            Check AI output before relying on it. You are responsible for the
            work you hand in and for following your school’s rules.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="accounts" title="6. Account access and sharing">
        <p>
          Accounts are for one person. Do not share your password, sell access
          or let someone else use your account to avoid limits or charges. If
          you are under 16, your parent or guardian must consent to your
          account and may manage it with you. Tell us promptly if you think
          your account has been accessed without permission.
        </p>
      </LegalSection>

      <LegalSection id="enforcement" title="7. Enforcement and appeals">
        <p>
          If we reasonably believe this policy has been breached, we may remove
          content, limit features, warn you, suspend or close the account. We
          will consider the seriousness and repetition of the conduct and,
          where it is safe and lawful, tell you what happened and how to ask
          for a review. We may act immediately without notice where there is a
          risk to safety, security, other users or the law.
        </p>
        <p>
          If we close an account for misuse, we will still handle your data
          under the Privacy Policy and any rights you have under the Australian
          Consumer Law. You can ask for an explanation or a review through
          support.
        </p>
      </LegalSection>

      <LegalSection id="reporting" title="8. Reporting abuse and changes">
        <p>
          To report abuse, a security issue or content that breaches this
          policy, use the contact published on the Help page once it is live.
          We may update this policy as the service develops and will update the
          date above. This policy is a pre-launch draft pending legal review.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
