"use client";

import { CalendarRange } from "lucide-react";

import { Field, Section, selectClassName } from "./plan-ui";

export function SpreadPanel({
  spread,
  busy,
  onChange,
}: {
  spread: number;
  busy: boolean;
  onChange: (spread: number) => void;
}) {
  return (
    <Section
      description="How far work can move from the day it was proposed."
      step="05"
      title="Spread"
    >
      <div className="flex flex-col gap-3">
        <Field
          hint="Changing spread reflows the proposed week. Done blocks stay where they are."
          htmlFor="plan-spread"
          label="Days work may move"
        >
          <select
            className={selectClassName}
            disabled={busy}
            id="plan-spread"
            onChange={(event) => onChange(Number(event.target.value))}
            value={spread}
          >
            {[1, 2, 3, 4, 5, 6, 7].map((value) => (
              <option key={value} value={value}>
                {value} {value === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-background/50 px-3 py-2.5">
          <CalendarRange
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
          />
          <p className="text-2xs leading-4 text-muted-foreground">
            A block may move up to{" "}
            <span className="font-mono text-foreground tabular-nums">
              {spread} {spread === 1 ? "day" : "days"}
            </span>{" "}
            from its first day. The plan never changes when a card is due: the
            scheduler owns that date.
          </p>
        </div>
      </div>
    </Section>
  );
}
