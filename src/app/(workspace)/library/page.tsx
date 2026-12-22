import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { LibraryScreen } from "@/features/library/components/library-screen";

export const metadata = { title: "Library" };

export default function LibraryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-10 sm:px-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      }
    >
      <LibraryScreen />
    </Suspense>
  );
}
