import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { SourceWorkspace } from "@/features/library/components/source-workspace";

export const metadata = { title: "Source" };

export default async function SourcePage({
  params,
}: {
  params: Promise<{ sourceId: string }>;
}) {
  const { sourceId } = await params;
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="mt-4 h-28 w-full" />
        </div>
      }
    >
      <SourceWorkspace sourceId={sourceId} />
    </Suspense>
  );
}
