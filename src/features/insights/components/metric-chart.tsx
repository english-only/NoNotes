"use client";

/**
 * Apache ECharts for the metric detail route (SPEC §12.2, §18.5, §18.8).
 * Loaded lazily; if the chart cannot start, the hand-built SVG visual stays.
 * The detail page also renders a visible table fallback for every metric.
 */

import { useEffect, useRef, useState } from "react";

import type { EChartsCoreOption } from "echarts/core";

import type { Metric } from "@/features/insights/services/metrics";
import { cn } from "@/utils/cn";
import type { ECharts } from "./echarts-renderer";
import { MetricVisual } from "./metric-card";

const HORIZONTAL_BARS = new Set(["error-mix", "revision-coverage", "syllabus-completion"]);
const LINE_METRICS = new Set(["retention", "mean-mark"]);

export function canChart(metric: Metric): boolean {
  return metric.enoughData && metric.series.some((point) => point.value !== null);
}

function token(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function buildOption(metric: Metric): EChartsCoreOption {
  const foreground = token("--muted-foreground", "#666273");
  const border = token("--border", "#e4dbcb");
  const chart1 = token("--chart-1", "#1f1d52");
  const attention = token("--saffron", "#96572c");
  const labels = metric.series.map((point) => point.label);
  const horizontal = HORIZONTAL_BARS.has(metric.id);
  const line = LINE_METRICS.has(metric.id);
  const lastIndex = metric.series.length - 1;
  const data = metric.series.map((point, index) => ({
    value: point.value,
    itemStyle: line ? undefined : { color: index === lastIndex ? attention : chart1 },
  }));
  const categoryAxis = {
    type: "category",
    data: labels,
    axisLine: { lineStyle: { color: border } },
    axisTick: { show: false },
    axisLabel: { color: foreground, fontSize: 11, hideOverlap: true },
  };
  const valueAxis = {
    type: "value",
    min: 0,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: border } },
    axisLabel: { color: foreground, fontSize: 11 },
  };
  return {
    animationDuration: 320,
    animationEasing: "cubicOut",
    grid: {
      top: 16,
      right: 16,
      bottom: horizontal ? 16 : 32,
      left: horizontal ? 96 : 40,
      containLabel: false,
    },
    tooltip: { trigger: "axis", confine: true },
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    series: [
      line
        ? {
            type: "line",
            data: data.map((item) => item.value),
            connectNulls: false,
            symbol: "circle",
            symbolSize: 6,
            lineStyle: { color: chart1, width: 2 },
            itemStyle: { color: chart1, borderColor: attention, borderWidth: 1 },
          }
        : {
            type: "bar",
            data,
            barMaxWidth: 28,
            itemStyle: {
              color: chart1,
              borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0],
            },
          },
    ],
  };
}

export function MetricChart({ metric, label }: { metric: Metric; label: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(
    canChart(metric) ? "loading" : "fallback",
  );

  useEffect(() => {
    if (!canChart(metric)) return;
    let cancelled = false;
    let chart: ECharts | null = null;
    let observer: ResizeObserver | null = null;
    const container = containerRef.current;
    if (!container) return;

    const onResize = () => chart?.resize();
    void (async () => {
      try {
        // jsdom and very old browsers have no 2D canvas. Fall back quietly.
        const probe = document.createElement("canvas");
        if (!probe.getContext("2d")) {
          if (!cancelled) setStatus("fallback");
          return;
        }
        const echarts = await import("./echarts-renderer");
        if (cancelled) return;
        chart = echarts.initECharts(container);
        chart.setOption(buildOption(metric));
        setStatus("ready");
        if (typeof ResizeObserver !== "undefined") {
          observer = new ResizeObserver(onResize);
          observer.observe(container);
        } else {
          window.addEventListener("resize", onResize);
        }
      } catch {
        if (!cancelled) setStatus("fallback");
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
      chart?.dispose();
    };
  }, [metric]);

  if (!canChart(metric)) {
    return <MetricVisual metric={metric} />;
  }

  return (
    <div className="relative min-h-60 w-full">
      <div
        aria-hidden={status !== "ready" ? true : undefined}
        aria-label={status === "ready" ? `${label} chart` : undefined}
        className={cn("h-60 w-full", status !== "ready" && "invisible")}
        ref={containerRef}
        role={status === "ready" ? "img" : undefined}
      />
      {status !== "ready" ? (
        <div className="absolute inset-0 flex items-center rounded-lg bg-card">
          <MetricVisual metric={metric} />
        </div>
      ) : null}
      {status === "fallback" ? (
        <p className="sr-only">
          Chart unavailable in this browser. The table below carries the same values.
        </p>
      ) : null}
    </div>
  );
}
