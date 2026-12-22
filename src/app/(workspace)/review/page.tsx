import { Suspense } from "react";

import { ReviewFlow } from "@/features/review/components/review-flow";
import { ReviewSkeleton } from "@/features/review/components/review-skeleton";

/**
 * `/review` is a flow, not a rail item (SPEC [6.2]). It opens from Today, a
 * course, a topic or a due count, and returns the learner where they started.
 * `useSearchParams` needs a Suspense boundary in the App Router.
 */
export default function ReviewPage() {
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <ReviewFlow />
    </Suspense>
  );
}
