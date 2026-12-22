"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import type { FaqItem } from "@/features/marketing/components/content";

type FaqAccordionProps = {
  items: FaqItem[];
  className?: string;
};

/**
 * Keyboard-native disclosure list: each question is a button inside an h3,
 * with aria-expanded/controls and a labelled region. Panels toggle instantly
 * (no height animation) so reduced motion and 200% zoom stay predictable.
 */
export function FaqAccordion({ items, className }: FaqAccordionProps) {
  const baseId = useId().replace(/:/g, "");
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className={className}>
      {items.map((item, index) => {
        const isOpen = open === index;
        const buttonId = `${baseId}-question-${index}`;
        const panelId = `${baseId}-answer-${index}`;
        return (
          <div className="border-b border-border" key={item.question}>
            <h3 className="m-0">
              <button
                aria-controls={panelId}
                aria-expanded={isOpen}
                className="flex min-h-11 w-full items-center justify-between gap-4 rounded-md py-4 text-left text-base font-medium text-ink hover:text-primary sm:text-lg"
                id={buttonId}
                onClick={() => setOpen(isOpen ? null : index)}
                type="button"
              >
                <span>{item.question}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={
                    isOpen
                      ? "size-5 shrink-0 rotate-180 text-primary transition-transform duration-(--motion-micro) ease-(--ease-out-quart)"
                      : "size-5 shrink-0 text-muted-foreground transition-transform duration-(--motion-micro) ease-(--ease-out-quart)"
                  }
                />
              </button>
            </h3>
            <div
              aria-labelledby={buttonId}
              className="pb-4 pr-8 text-base leading-7 text-ink-soft"
              hidden={!isOpen}
              id={panelId}
              role="region"
            >
              {item.answer}
            </div>
          </div>
        );
      })}
    </div>
  );
}
