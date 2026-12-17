/**
 * Pure helpers for the Insights metric detail route (SPEC §12.3).
 *
 * Nothing here adds a metric. A detail page may only present one of the
 * thirteen closed-list metrics, with its recorded series and its own earlier
 * baseline. No peer comparison and no generated numbers.
 */

import { METRIC_META, type Metric, type SeriesPoint } from "./metrics";

export type MetricMeta = (typeof METRIC_META)[number];

export function findMetricMeta(metricId: string): MetricMeta | null {
  return METRIC_META.find((meta) => meta.id === metricId) ?? null;
}

export function isClosedMetricId(metricId: string): boolean {
  return findMetricMeta(metricId) !== null;
}

/**
 * Guards the trust promise: if the metric returned by the builder does not
 * match the closed definition, the surface says so instead of drawing it.
 */
export function checkMetricIntegrity(metric: Metric | undefined, metricId: string): string | null {
  const meta = findMetricMeta(metricId);
  if (!meta) return "This metric is not in the published list of thirteen.";
  if (!metric) return "The metric could not be built from your records.";
  if (metric.id !== meta.id) return "The metric identity does not match its definition.";
  if (metric.number !== meta.number) return "The metric number does not match its definition.";
  if (metric.label !== meta.label) return "The metric label does not match its definition.";
  if (typeof metric.display !== "string" || metric.display.length === 0) {
    return "The metric has no display value.";
  }
  if (!Number.isFinite(metric.number)) return "The metric number is not valid.";
  if (!metric.definition || !metric.window || !metric.denominator) {
    return "The metric is missing its definition, window or denominator.";
  }
  return null;
}

const PERCENT_METRICS = new Set([
  "retention",
  "mean-mark",
  "revision-coverage",
  "syllabus-completion",
  "plan-adherence",
]);

/** Format one recorded series point without adding precision it does not have. */
export function seriesValueLabel(metricId: string, point: Pick<SeriesPoint, "value">): string {
  if (point.value === null || !Number.isFinite(point.value)) return "No data";
  if (metricId === "time-studied") return `${point.value} min`;
  if (metricId === "mark-trend") return `${point.value} pts`;
  if (PERCENT_METRICS.has(metricId)) return `${point.value}%`;
  if (metricId === "study-streak") return point.value > 0 ? "Studied" : "No study";
  return String(point.value);
}

/**
 * The learner's own earlier recorded point compared with their latest one.
 * Only recorded series points count; no estimate is interpolated.
 */
export function ownBaseline(
  metric: Metric,
): { earlier: SeriesPoint; latest: SeriesPoint } | null {
  const points = metric.series.filter(
    (point) => point.value !== null && Number.isFinite(point.value),
  );
  if (points.length < 2) return null;
  return {
    earlier: points[0],
    latest: points[points.length - 1],
  };
}
