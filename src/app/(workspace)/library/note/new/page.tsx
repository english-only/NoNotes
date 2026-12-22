import { Suspense } from "react";

import { NewNote } from "@/features/library/components/new-note/new-note";

export const metadata = { title: "New note" };

export default function NewNotePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
          <div className="h-8 w-40 animate-pulse rounded-md bg-muted" />
          <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted/60" />
        </div>
      }
    >
      <NewNote />
    </Suspense>
  );
}
