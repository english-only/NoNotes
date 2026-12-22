import { Suspense } from "react";

import { InsightsScreen } from "@/features/insights/components/insights-screen";

export const metadata = { title: "Insights" };

export default function InsightsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm text-muted-foreground">Reading your records…</p>
        </div>
      }
    >
      <InsightsScreen />
    </Suspense>
  );
}
