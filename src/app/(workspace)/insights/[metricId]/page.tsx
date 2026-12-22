import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { MetricDetail } from "@/features/insights/components/metric-detail";
import { findMetricMeta, isClosedMetricId } from "@/features/insights/services/detail";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ metricId: string }>;
}): Promise<Metadata> {
  const { metricId } = await params;
  const meta = findMetricMeta(metricId);
  return { title: meta ? `${meta.label} · Insights` : "Insights" };
}

export default async function InsightMetricPage({
  params,
}: {
  params: Promise<{ metricId: string }>;
}) {
  const { metricId } = await params;
  if (!isClosedMetricId(metricId)) notFound();
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm text-muted-foreground">Reading your records…</p>
        </div>
      }
    >
      <MetricDetail metricId={metricId} />
    </Suspense>
  );
}
