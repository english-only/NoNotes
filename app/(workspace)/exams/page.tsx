import Link from "next/link";
import { FileText } from "lucide-react";

import {
  EmptyPanel,
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Exams" };

export default function ExamsPage() {
  return (
    <PageFrame>
      <PageHeader
        area="Exams"
        title="Exams"
        description="Papers, timed attempts and the countdown to each exam."
      />

      <EmptyPanel
        icon={FileText}
        title="No exams yet"
        description="Add an exam with its course, paper and date. The countdown then appears here and on Today, and becomes the first item inside 14 days."
        note="A timed attempt is marked at the end, once, like the real paper."
        action={
          <Link className={buttonVariants({ variant: "outline" })} href="/">
            Back to Today
          </Link>
        }
      />
    </PageFrame>
  );
}
