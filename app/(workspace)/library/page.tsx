import Link from "next/link";
import { Library } from "lucide-react";

import {
  EmptyPanel,
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Library" };

export default function LibraryPage() {
  return (
    <PageFrame>
      <PageHeader
        area="Library"
        title="Library"
        description="Everything you bring in or write: sources, past papers and notes."
      />

      <EmptyPanel
        icon={Library}
        title="Nothing in the library yet"
        description="Paste text, add a markdown file, drop a PDF, or fetch a page from a URL. PDFs are parsed on this device, not on a server."
        note="Import arrives with the database in the next build round."
        action={
          <Link className={buttonVariants({ variant: "outline" })} href="/">
            Back to Today
          </Link>
        }
      />
    </PageFrame>
  );
}
