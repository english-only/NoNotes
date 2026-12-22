import { getLandingDemos } from "@/features/marketing/components/subject-demos";

/**
 * The course ribbon: every demo course, drifting past as a printed rule of
 * names. Presentational only, so it stays out of the accessibility tree.
 */
export function SubjectMarquee() {
  const names = getLandingDemos().map((demo) => demo.courseTitle);
  const run = [...names, ...names];

  return (
    <div className="mk-marquee border-y border-rule/60 bg-secondary/30 py-3" role="presentation">
      {[0, 1].map((copy) => (
        <div aria-hidden="true" className="mk-marquee__track" key={copy}>
          {run.map((name, index) => (
            <span
              className="flex shrink-0 items-center gap-10 font-mono text-[11px] tracking-[0.18em] text-ink-soft uppercase"
              key={`${copy}-${name}-${index}`}
            >
              {name}
              <span className="text-saffron-ink/70">·</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
