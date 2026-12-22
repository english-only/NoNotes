import { Suspense } from "react";

import { ExamsHub } from "@/features/exams/components/exams-hub";

export const metadata = { title: "Exams" };

export default function ExamsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm text-muted-foreground">Reading your papers…</p>
        </div>
      }
    >
      <ExamsHub />
    </Suspense>
  );
}
