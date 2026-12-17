"use client";

import Link from "next/link";
import { FileQuestion } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { useMananQuery } from "@/lib/db/manan/client";
import { loadAttemptBundle, type AttemptBundle } from "../../_components/exams-data";
import { EmptyState } from "../../_components/exam-ui";
import { AttemptResults } from "./attempt-results";
import { AttemptSitting } from "./attempt-sitting";
import { AttemptSkeleton } from "./attempt-skeleton";

export function AttemptScreen({ attemptId }: { attemptId: string }) {
  const query = useMananQuery<AttemptBundle | null>(
    () => loadAttemptBundle(attemptId),
    [attemptId],
    null,
  );

  if (!query.data) return <AttemptSkeleton />;

  if (!query.data.attempt || !query.data.paper) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <EmptyState
          actions={
            <Link className={buttonVariants({ variant: "outline" })} href="/exams">
              Back to Exams
            </Link>
          }
          body="This attempt is not in this browser. It may have been removed with its course."
          icon={<FileQuestion aria-hidden="true" className="size-5" />}
          title="Attempt not found"
        />
      </div>
    );
  }

  if (query.data.attempt.submittedAt) {
    return <AttemptResults bundle={query.data} onReload={query.reload} />;
  }

  return (
    <AttemptSitting
      attempt={query.data.attempt}
      course={query.data.course}
      onReload={query.reload}
      paper={query.data.paper}
      questions={query.data.questions}
      savedAnswers={query.data.answers}
      structure={query.data.structure}
    />
  );
}
