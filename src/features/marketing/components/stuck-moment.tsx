import { MarginNote, Section, SectionIntro } from "@/features/marketing/components/section";

const STUCK_MOMENTS = [
  "You know the formula. The question uses different words, and your pen stops.",
  "You wrote a full answer. You do not know which two marks went missing.",
  "You have twenty tabs open. None of them tells you what to do next.",
];

export function StuckMoment() {
  return (
    <Section
      labelledBy="stuck-heading"
      margin={
        <dl>
          <MarginNote term="The fix">
            Manan knows your course, your cohort, your notes and your last attempt.
            Then it offers one next action, not twelve.
          </MarginNote>
          <MarginNote term="Before it runs">
            Every action shows its credit cost first. Nothing spends behind your back.
          </MarginNote>
        </dl>
      }
      numeral="ii"
      tone="paper"
    >
      <SectionIntro
        id="stuck-heading"
        lede="Your notes are open. The practice paper is beside them. You read question four twice and still do not know which step comes first."
        title="The five minutes before you close the laptop."
      />

      <ol className="mt-8 space-y-0">
        {STUCK_MOMENTS.map((moment, index) => (
          <li
            className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-4 border-t border-rule/70 py-4 text-[1.0625rem] leading-8 text-ink"
            key={moment}
          >
            <span aria-hidden="true" className="font-mono text-2xs text-saffron-ink/80">
              {["i", "ii", "iii"][index]}
            </span>
            <span>{moment}</span>
          </li>
        ))}
      </ol>

      <p className="mt-4 border-t border-rule/70 pt-4 text-base leading-7 text-ink-soft">
        Manan is built for that moment. It knows your course, your cohort, your notes
        and your last attempt, then offers one next action: fix a note, try a question,
        mark a paper or review a card. You always see what it will cost before you run it.
      </p>
    </Section>
  );
}
