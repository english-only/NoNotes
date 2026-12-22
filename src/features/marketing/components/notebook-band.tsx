import Image from "next/image";

import { Section } from "@/features/marketing/components/section";

const PROMISES: Array<[string, string]> = [
  ["Notes stay yours", "Markdown blocks, revision history, export any time."],
  ["Marks carry a reason", "Six error kinds, quoted working, override audited."],
  ["Review is scheduled", "FSRS decides the day; you decide the grade."],
];

/**
 * The written page as a subject: the manuscript illustration floated into the
 * text the way a printed book sets a plate, so the measure stays readable.
 */
export function NotebookBand() {
  return (
    <Section
      contentClassName="max-w-none"
      labelledBy="notebook-band-heading"
      numeral="iii"
      tone="paper"
    >
      <p className="font-mono text-[10px] tracking-[0.18em] text-ink-soft uppercase">
        The instrument
      </p>

      <figure className="mt-4 mb-2 sm:float-right sm:mt-2 sm:mb-4 sm:ml-8 sm:w-[15rem]">
        <Image
          alt="An open notebook with ruled pages, two saffron ribbons and a fountain pen resting beside it."
          className="h-auto w-full"
          height={600}
          priority={false}
          sizes="(min-width: 640px) 15rem, 90vw"
          src="/images/manuscript-study.jpg"
          width={900}
        />
        <figcaption className="mt-2 border-t border-rule/50 pt-2 font-mono text-[10px] leading-4 tracking-[0.12em] text-ink-soft uppercase">
          Plate II · Where a screen should be quiet
        </figcaption>
      </figure>

      <h2
        className="mt-3 max-w-[20ch] font-heading text-[1.9rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance text-ink sm:text-[2.35rem]"
        id="notebook-band-heading"
      >
        A notebook that marks itself, then remembers what you missed.
      </h2>

      <p className="mt-4 text-[1.0625rem] leading-8 text-ink-soft">
        Manan keeps the things a paper notebook cannot: the mark you lost, the reason
        you lost it, and the day it comes back. Your notes stay in one library, your
        cards follow the schedule, and the agent reads only what you wrote.
      </p>

      <dl className="clear-both mt-8 grid gap-x-8 gap-y-4 border-t border-rule/70 pt-4 sm:grid-cols-3">
        {PROMISES.map(([term, detail]) => (
          <div key={term}>
            <dt className="text-sm font-medium text-ink">{term}</dt>
            <dd className="mt-1 text-sm leading-6 text-ink-soft">{detail}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
