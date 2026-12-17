import { Section, SectionIntro } from "@/components/marketing/section";

const STUCK_MOMENTS = [
  "You know the formula. The question uses different words, and your pen stops.",
  "You wrote a full answer. You do not know which two marks went missing.",
  "You have twenty tabs open. None of them tells you what to do next.",
];

export function StuckMoment() {
  return (
    <Section labelledBy="stuck-heading" tone="paper">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <SectionIntro
          id="stuck-heading"
          lede="Your notes are open. The practice paper is beside them. You read question four twice and still do not know which step comes first."
          title="The five minutes before you close the laptop."
        />
        <div className="min-w-0">
          <ul className="space-y-4">
            {STUCK_MOMENTS.map((moment) => (
              <li
                className="border-t border-border pt-4 text-lg leading-8 text-ink"
                key={moment}
              >
                {moment}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-base leading-7 text-ink-soft">
            Manan is built for that moment. It knows your course, your cohort,
            your notes and your last attempt, then offers one next action: fix a
            note, try a question, mark a paper or review a card. You always see
            what it will cost before you run it.
          </p>
        </div>
      </div>
    </Section>
  );
}
