import Link from "next/link";
import { PencilLine } from "lucide-react";

import {
  EmptyPanel,
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <PageFrame>
      <PageHeader
        area="Practice"
        title="Practice"
        description="Questions from your imported papers, marked against your own key or by you."
      />

      <EmptyPanel
        icon={PencilLine}
        title="No practice sessions yet"
        description="A session is built from a filter: course, topic, marks or source. Every answer records the six error kinds, so the weakest one is easy to find."
        note="Manan ships no question bank. Questions come from your papers, or from a key you supply."
        action={
          <Link className={buttonVariants({ variant: "outline" })} href="/">
            Back to Today
          </Link>
        }
      />
    </PageFrame>
  );
}
