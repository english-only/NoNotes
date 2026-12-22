import Link from "next/link";

import {
  LegalList,
  LegalPage,
  LegalSection,
} from "@/features/marketing/components/legal-page";
import { pageMetadata } from "@/features/marketing/components/metadata";

export const metadata = pageMetadata({
  title: "Refunds and cancellation",
  description:
    "Draft refund and cancellation policy for Manan: two-click cancellation, 7-day renewal reminders, top-up credits and your rights under Australian Consumer Law.",
  path: "/legal/refunds",
});

export default function RefundsPage() {
  return (
    <LegalPage
      summary="This policy explains how trials, subscriptions, top-up credits and cancellations work, and how the consumer guarantees in the Australian Consumer Law apply to Manan."
      title="Refunds and cancellation"
    >
      <LegalSection id="trial" title="1. The 14-day trial">
        <p>
          The Pro trial lasts 14 days and includes 500 credits. It is limited
          to one trial per account and does not ask for a card. Because no card
          is collected to start it, there is no automatic charge when the trial
          ends. You choose whether to subscribe.
        </p>
      </LegalSection>

      <LegalSection id="subscriptions" title="2. Subscriptions, renewals and reminders">
        <p>
          Pro is A$20 per month or A$199 per year, with 2,000 credits each
          month. Subscriptions renew automatically for the same period unless
          you cancel before the renewal date. We send a renewal reminder 7 days
          before each renewal. Monthly subscription credits reset each month
          and do not roll over.
        </p>
        <p>
          Prices are in Australian dollars. If Manan is registered for GST,
          displayed prices include GST; if not, no GST is added. There is no
          card surcharge.
        </p>
      </LegalSection>

      <LegalSection id="cancel" title="3. How to cancel in two clicks">
        <p>
          You can cancel without a phone call, an email or a conversation with
          a retention team:
        </p>
        <LegalList>
          <li>Open your account and go to the billing portal.</li>
          <li>
            Choose Cancel subscription and confirm. That is the second click.
          </li>
        </LegalList>
        <p>
          We will show a confirmation and send a receipt by email. You keep
          access to the features you paid for until the end of the current
          billing period, and your account then continues on the Free plan.
          We do not use confirm-shaming, hidden buttons or retention offers
          that block cancellation.
        </p>
      </LegalSection>

      <LegalSection id="topups" title="4. Top-up credits">
        <p>
          Top-up credits are one-time purchases on Pro, from A$1 for 100
          credits to A$100 for 10,000 credits. They never expire and stay in
          your account until used. Because they are service units with no
          expiry, we do not offer change-of-mind refunds for top-up credits,
          except where the Australian Consumer Law requires a remedy. This
          does not affect your rights if the service is faulty or not as
          described.
        </p>
      </LegalSection>

      <LegalSection id="change-of-mind" title="5. Change of mind">
        <p>
          If you change your mind about a subscription, cancel it before the
          next renewal. Cancelling stops future charges, and you keep access
          until the end of the period you have already paid for. We do not
          provide refunds for a period you have already used, except where the
          Australian Consumer Law requires one.
        </p>
      </LegalSection>

      <LegalSection id="consumer-law" title="6. Faulty or misdescribed service: your consumer guarantees">
        <p>
          Our services come with guarantees that cannot be excluded under the
          Australian Consumer Law. You are entitled to a remedy if the service
          is not provided with acceptable care and skill, is not fit for its
          purpose, or does not match its description.
        </p>
        <p>
          For a major failure, you are entitled to cancel the service and get
          a refund for the unused portion, or to compensation for its reduced
          value. If the failure is not major, you are entitled to have the
          problem fixed within a reasonable time, and if it is not fixed you
          may cancel and get a refund for the unused portion.
        </p>
        <p>
          Nothing in this policy or our Terms of Service excludes, restricts or
          modifies any of these guarantees. We will never ask you to agree that
          all sales are final or that you waive your consumer rights.
        </p>
      </LegalSection>

      <LegalSection id="how-to-ask" title="7. How to ask for a remedy">
        <p>
          Contact support through the Help page with your account email, what
          you bought and what went wrong. We will acknowledge your request
          promptly, investigate it honestly and tell you the outcome and the
          remedy we propose. If you are not satisfied, you can contact the
          ACCC or the consumer protection agency in your state or territory.
          Seeking a remedy from us does not affect your right to contact a
          regulator.
        </p>
        <p>
          The Help page currently shows placeholder contact details pending
          launch. This policy is a pre-launch draft pending legal review and
          will be updated before any payment is taken.
        </p>
      </LegalSection>

      <LegalSection id="related" title="8. Related pages">
        <p>
          Read the{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/legal/terms">Terms of Service</Link>,{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/pricing">pricing page</Link>{" "}
          and{" "}
          <Link className="font-medium text-primary underline underline-offset-4" href="/help">Help centre</Link>{" "}
          for the full picture of plans, credits and support.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
