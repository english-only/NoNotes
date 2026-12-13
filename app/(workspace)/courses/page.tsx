import Link from "next/link";
import { BookOpen } from "lucide-react";

import {
  EmptyPanel,
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Courses" };

export default function CoursesPage() {
  return (
    <PageFrame>
      <PageHeader
        area="Courses"
        title="Courses"
        description="Each subject keeps its own syllabus, notes, papers and progress."
      />

      <EmptyPanel
        icon={BookOpen}
        title="No courses yet"
        description="Courses come from your HSC subjects. You pick them in one list, grouped by key learning area, and each one shows its syllabus version year."
        note="Nothing is written until you confirm the list."
        action={
          <Link className={buttonVariants({ variant: "outline" })} href="/">
            Back to Today
            <BookOpen aria-hidden="true" />
          </Link>
        }
      />
    </PageFrame>
  );
}
