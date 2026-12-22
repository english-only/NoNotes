"use client";

/**
 * Hand-built SVG charts (SPEC [16.2]). No chart library. Every chart carries a
 * text alternative: a <title> for the eye and a visually hidden table for a
 * screen reader. Colour is never the only signal.
 */

import type { SeriesPoint } from "@/features/insights/services/metrics";
import { cn } from "@/utils/cn";

function formatValue(value: number, unit?: string): string {
  if (unit === "%") return `${value}%`;
  if (unit === "min") return `${value} min`;
  return String(value);
}

function DataTable({ points, label, unit }: { points: SeriesPoint[]; label: string; unit?: string }) {
  return (
    <table className="sr-only">
      <caption>{label}</caption>
      <thead>
        <tr>
          <th scope="col">Period</th>
          <th scope="col">Value</th>
        </tr>
      </thead>
      <tbody>
        {points.map((point) => (
          <tr key={point.key}>
            <th scope="row">{point.label}</th>
            <td>
              {point.value === null ? "No data" : formatValue(point.value, unit)}
              {point.detail ? ` — ${point.detail}` : ""}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BarSeries({
  points,
  label,
  unit,
  height = 88,
}: {
  points: SeriesPoint[];
  label: string;
  unit?: "min" | "%" | "count";
  height?: number;
}) {
  const values = points.map((point) => point.value ?? 0);
  const max = Math.max(1, ...values);
  const width = 320;
  const gap = points.length > 40 ? 1 : 3;
  const slot = width / Math.max(1, points.length);
  const barWidth = Math.max(1.5, slot - gap);
  const total = values.reduce((sum, value) => sum + value, 0);
  const lastIndex = points.length - 1;

  return (
    <figure className="w-full">
      <figcaption className="sr-only">{label}</figcaption>
      <svg
        aria-label={`${label}. ${total} in total across ${points.length} periods.`}
        className="h-auto w-full overflow-visible"
        role="img"
        viewBox={`0 0 ${width} ${height}`}
      >
        <line
          stroke="var(--border)"
          strokeWidth="1"
          x1="0"
          x2={width}
          y1={height - 1}
          y2={height - 1}
        />
        {points.map((point, index) => {
          const value = point.value ?? 0;
          const barHeight = value === 0 ? 1 : Math.max(2, (value / max) * (height - 8));
          const fill = value === 0 ? "var(--border)" : index === lastIndex ? "var(--saffron)" : "var(--chart-1)";
          return (
            <rect
              fill={fill}
              height={barHeight}
              key={point.key}
              opacity={value === 0 ? 0.6 : 0.92}
              rx={Math.min(2, barWidth / 2)}
              width={barWidth}
              x={index * slot + (slot - barWidth) / 2}
              y={height - 1 - barHeight}
            >
              <title>{`${point.label}: ${formatValue(value, unit)}${point.detail ? ` — ${point.detail}` : ""}`}</title>
            </rect>
          );
        })}
      </svg>
      <DataTable label={label} points={points} unit={unit} />
    </figure>
  );
}

export function LineSeries({
  points,
  label,
  unit = "%",
  domain,
  target,
  height = 96,
}: {
  points: SeriesPoint[];
  label: string;
  unit?: "%" | "min" | "count";
  domain?: [number, number];
  target?: number;
  height?: number;
}) {
  const width = 320;
  const padY = 8;
  const values = points
    .map((point) => point.value)
    .filter((value): value is number => value !== null);
  const min = domain ? domain[0] : Math.min(0, ...values);
  const max = domain ? domain[1] : Math.max(1, ...values);
  const range = Math.max(1, max - min);
  const x = (index: number) =>
    points.length <= 1 ? width / 2 : (index / (points.length - 1)) * width;
  const y = (value: number) => height - padY - ((value - min) / range) * (height - padY * 2);

  const segments: string[] = [];
  let current: string[] = [];
  points.forEach((point, index) => {
    if (point.value === null) {
      if (current.length) segments.push(current.join(" "));
      current = [];
      return;
    }
    current.push(`${current.length ? "L" : "M"}${x(index).toFixed(1)},${y(point.value).toFixed(1)}`);
  });
  if (current.length) segments.push(current.join(" "));

  return (
    <figure className="w-full">
      <figcaption className="sr-only">{label}</figcaption>
      <svg
        aria-label={`${label}. ${values.length ? `${values.length} points from ${Math.round(Math.min(...values))} to ${Math.round(Math.max(...values))}${unit === "%" ? " per cent" : ""}.` : "No data."}`}
        className="h-auto w-full overflow-visible"
        role="img"
        viewBox={`0 0 ${width} ${height}`}
      >
        {target !== undefined ? (
          <line
            stroke="var(--border)"
            strokeDasharray="4 4"
            strokeWidth="1"
            x1="0"
            x2={width}
            y1={y(target)}
            y2={y(target)}
          />
        ) : null}
        <line
          stroke="var(--border)"
          strokeWidth="1"
          x1="0"
          x2={width}
          y1={height - padY}
          y2={height - padY}
        />
        {segments.map((path, index) => (
          <path
            d={path}
            fill="none"
            key={`${path}-${index}`}
            stroke="var(--chart-1)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        ))}
        {points.map((point, index) =>
          point.value === null ? null : (
            <circle
              cx={x(index)}
              cy={y(point.value)}
              fill={index === points.length - 1 ? "var(--saffron)" : "var(--chart-1)"}
              key={`dot-${point.key}`}
              r={index === points.length - 1 ? 3 : 2}
            >
              <title>{`${point.label}: ${formatValue(point.value, unit)}${point.detail ? ` — ${point.detail}` : ""}`}</title>
            </circle>
          ),
        )}
      </svg>
      <DataTable label={label} points={points} unit={unit} />
    </figure>
  );
}

export function HorizontalBars({
  points,
  label,
}: {
  points: SeriesPoint[];
  label: string;
}) {
  const max = Math.max(1, ...points.map((point) => point.value ?? 0));
  const total = points.reduce((sum, point) => sum + (point.value ?? 0), 0);
  return (
    <div aria-label={label} className="flex flex-col gap-2.5" role="img">
      {points.map((point) => {
        const value = point.value ?? 0;
        const share = total ? Math.round((value / total) * 100) : 0;
        return (
          <div className="flex items-center gap-3" key={point.key}>
            <span className="w-30 shrink-0 text-xs text-muted-foreground">{point.label}</span>
            <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2">
              <span
                className="block h-full rounded-full bg-chart-1"
                style={{ width: `${Math.max(value ? 3 : 0, (value / max) * 100)}%` }}
              />
            </span>
            <span
              className={cn(
                "w-14 shrink-0 text-right font-mono text-xs tabular-nums",
                value === 0 ? "text-muted-foreground/60" : "text-foreground",
              )}
            >
              {value} · {share}%
            </span>
          </div>
        );
      })}
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {points.map((point) => (
            <tr key={point.key}>
              <th scope="row">{point.label}</th>
              <td>
                {point.value ?? 0} — {point.detail ?? ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Ring({
  value,
  label,
  size = 54,
}: {
  value: number | null;
  label: string;
  size?: number;
}) {
  const radius = size / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const filled = value === null ? 0 : (Math.min(100, Math.max(0, value)) / 100) * circumference;
  return (
    <span
      aria-label={`${label}: ${value === null ? "no data" : `${value}%`}`}
      className="relative inline-flex shrink-0 items-center justify-center"
      role="img"
      style={{ width: size, height: size }}
    >
      <svg aria-hidden="true" height={size} viewBox={`0 0 ${size} ${size}`} width={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          stroke="var(--border)"
          strokeWidth="4"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          stroke="var(--chart-1)"
          strokeDasharray={`${filled} ${circumference}`}
          strokeLinecap="round"
          strokeWidth="4"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="absolute font-mono text-3xs tabular-nums text-foreground">
        {value === null ? "—" : value}
      </span>
    </span>
  );
}

export function StreakStrip({ points }: { points: SeriesPoint[] }) {
  const weeks: SeriesPoint[][] = [];
  for (let index = 0; index < points.length; index += 7) {
    weeks.push(points.slice(index, index + 7));
  }
  const active = points.filter((point) => (point.value ?? 0) > 0).length;
  return (
    <div className="flex flex-col gap-2">
      <div
        aria-label={`Study streak heat strip: ${active} active days in the last ${points.length} days.`}
        className="flex gap-1 overflow-hidden"
        role="img"
      >
        {weeks.map((week, index) => (
          <div className="flex flex-col gap-1" key={index}>
            {week.map((point) => (
              <span
                className={cn(
                  "size-2.5 rounded-[2px]",
                  (point.value ?? 0) > 0 ? "bg-primary" : "bg-surface-2",
                )}
                key={point.key}
                title={`${point.label}: ${(point.value ?? 0) > 0 ? "studied" : "no study"}`}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="font-mono text-2xs text-muted-foreground tabular-nums">
        {active} active {active === 1 ? "day" : "days"} in 12 weeks
      </p>
    </div>
  );
}
