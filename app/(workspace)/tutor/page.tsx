import Link from "next/link";
import { MessageCircle } from "lucide-react";

import {
  EmptyPanel,
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Tutor" };

export default function TutorPage() {
  return (
    <PageFrame>
      <PageHeader
        area="Tutor"
        title="Tutor"
        description="Two modes, one course: Grounded answers from your material, or Socratic questions back."
      />

      <EmptyPanel
        icon={MessageCircle}
        title="No tutor threads yet"
        description="A thread is scoped to one course and, optionally, one topic. Grounded mode answers only from your notes and sources, and says so when the answer is not there."
        note="Without a key, Tutor shows the material it would use and the question it would ask. It never fakes an answer."
        action={
          <Link className={buttonVariants({ variant: "outline" })} href="/">
            Back to Today
          </Link>
        }
      />
    </PageFrame>
  );
}
