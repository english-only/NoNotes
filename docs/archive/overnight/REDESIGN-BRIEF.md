# Overnight redesign — execution brief

**You are running unattended. Optimise for verified, reversible progress over coverage.**
A half-redesigned app that builds and passes its tests is a success. A fully redesigned app
with a broken build, lost user work, or unverified claims is a failure.

---

## 0. Safety contract (read before touching anything)

- **Never** run `git reset`, `git clean`, `git restore`, `git stash`, `git checkout -- .`,
  `git add -A`, `git add .`, or `git commit`. The working tree contains ~1,163 intentional
  deletions, ~79 modified files and untracked work that must survive.
- Commit nothing. Instead, record every file you change in `docs/archive/overnight/CHANGES.md` as
  you go, with a one-line reason.
- Never delete a file you did not create in this run.
- Never modify: `lib/db/schema.ts` semantics, `lib/ai/vault.ts`, `lib/security/**`,
  `public/sw.js` cache policy, `tests/fixtures/**`, lockfiles, `package.json` dependencies.
- Do not add a dependency. If something truly needs one, record it as a proposal instead.
- A snapshot exists at `/home/raghav/NoNotes-pre-overnight-20261024-2343.tar.gz`. You may
  **read** it to recover a file's original content if you break it:
  `tar -xOf <snapshot> NoNotes/<path>`.
- The tree is on branch `gen-makeover-phase-5`. Leave the branch alone.
- Do not commit, push, deploy, or run anything destructive outside the repo.

## 1. Mission

Redesign **every user-facing surface** of NoNotes to the project's documented direction,
and make the product feel alive without making it noisy.

Success means, when I wake up:

1. `npm run typecheck`, `lint`, `test`, `test:coverage`, `test:e2e`, `build`,
   `check:contrast` all pass, with real output recorded.
2. Every surface below has a coherent visual language, all required states, and working
   keyboard/focus behaviour.
3. `docs/archive/overnight/REPORT.md` exists and is honest: what changed, what was measured, what
   was skipped, what broke.
4. `docs/archive/overnight/CHANGES.md` lists every touched file.

## 2. Design direction — do not invent a fourth one

Resolve in this order and record which layer governed each major decision:

1. `app/globals.css` — shipped tokens. You may **extend** the token set, but any change to
   an existing token value requires an ADR entry and a `npm run check:contrast` proof.
2. `docs/archive/generational-makeover/STYLE-TILE.md` — the candidate directions. **Decide Q3
   (accent) and Q2 (light theme) using this tile**, pick a winner, and record the decision
   plus the contrast evidence in `docs/archive/generational-makeover/ADR-REGISTER.md`.
3. `docs/archive/generational-makeover/PRD-V3.md` design sections.
4. `docs/archive/generational-makeover/STATES-MATRIX.md`.
5. Better Design MCP — **its free quota is exhausted.** Do not call it and do not block on
   it. Use local screenshots, `check:contrast` and the Playwright suite instead.
6. Generic best practice — last resort; label it.

The ambient `.app-backdrop` wash is a retained brand element. Keep it.

## 3. Skills and process

Load only these, and only when the step needs them:
`design-taste-frontend`, `frontend-design`, `design-engineering`, `motion-ui`,
`web-design-guidelines`, `offline-first-pwa`, `vercel-react-best-practices`, `playwright-cli`.
Superpowers: `brainstorming` (30 min cap) → `writing-plans` → `executing-plans` →
`verification-before-completion`.
Use `prompteneering` MCP only for a critique of the interaction plan; do not let it write
production code.
Subagents available: `planner`, `architect`, `code-reviewer`, `security-reviewer`,
`tdd-guide`, `build-error-resolver`, `e2e-runner`, `docs-lookup`. Nothing else exists.

## 4. Waves — in this order, no skipping

### Wave 0 — baseline (do this first, ~20 min)

- Inventory every route and component under `app/`, `components/`.
- Screenshot every surface at 390 and 1440, light and dark, normal and reduced-motion, into
  `docs/archive/overnight/before/`.
- Record current bundle size, LCP/INP and long tasks for landing and workspace.
- Write the surface checklist into `REPORT.md` so nothing is forgotten.

### Wave 1 — foundation

- Token audit: every hardcoded colour, radius, duration and shadow in `app/` and
  `components/`. Replace with tokens. Record leftovers you cannot fix.
- Reconcile `components/ui/*` (base-ui, not Radix): focus rings, disabled, sizes, radii.
- Light/dark parity for every token.

### Wave 2 — shell

`components/layout/*` and `app/(workspace)/layout.tsx`: sidebar, mobile nav, command
palette, page transition. One `AnimatePresence` layer only. Active/current states visible.

### Wave 3 — landing (`app/page.tsx`, `components/landing/*`)

This is the "life" wave. Implement, in this priority:

1. Cursor-responsive hero atmosphere (spotlight/gradient parallax), `requestAnimationFrame`
   + transform only, no React re-render per mousemove.
2. Magnetic/attract hover on the primary CTA.
3. Scroll-linked product preview (deck/card reveal) using one observer, not per-element
   scroll listeners.
4. Ambient background motion (slow gradient drift or grain) — low CPU, pausable.
5. One lightweight SVG/CSS scene for the "study loop" story; no raster hero image.

Budgets: no added long task >50 ms, 60 fps on the hero, no effect that costs more than
~8 KB JS, all of it disabled under `prefers-reduced-motion` and on coarse pointers.

### Wave 4 — product surfaces

For **each**: dashboard, courses, course workspace, deck workspace, study picker, study
session, Feynman, analytics, settings.

- Apply the chosen direction and the component audit.
- Implement every state from `STATES-MATRIX.md`: loading, empty, error, disabled,
  offline/partial, success, focus.
- Add one deliberate, state-communicating motion per surface. Not decoration: conflict
  feedback, due-count change, card flip, streak, save confirmation.
- **Study/recall is special:** at most one ambient effect; nothing may compete with the
  card while answering; no hover-follow, no autoplay, no layout shift during a session.
- Do not change data semantics, and do not change function signatures used by tests unless
  you also update the tests.

### Wave 5 — polish and PWA

- `/offline`, global error, 404, skeletons, toasts/status regions.
- Touch targets ≥44 px, focus visible everywhere, 360 px layout, 4.5:1 text contrast.
- Service worker: do not change caching; if shell assets change, bump `CACHE_NAME` and
  verify offline by actually going offline.

### Wave 6 — verification and report

Run and paste real output for every command. Then write `REPORT.md`.

## 5. Per-surface loop (mandatory)

For each surface:

1. Read the current code and its tests.
2. Implement the smallest coherent change.
3. Run `npm run typecheck`, `npm run lint`, and the tests for that area.
4. Screenshot at 390/1440, light/dark, reduced motion → `docs/archive/overnight/after/`.
5. Record the surface and files in `CHANGES.md`.
6. If it still fails after two fix attempts: revert **only your** edits for that surface
   (use the snapshot for originals), record it as BLOCKED with the error, and move on.
   Never leave a broken build behind.

## 6. Non-negotiables

- Motion: tokens only; never `transition: all`; animate `transform`/`opacity`/`filter`;
  entrance ≥0.95 scale; exits ≈60% of entrance; hover effects behind
  `@media (hover: hover) and (pointer: fine)`; reduced-motion neutralises everything.
- Accessibility: semantic HTML, one `h1`, accessible names, keyboard path for every
  action, `role="status"`/`role="alert"`, no meaning by colour or motion alone.
- Performance: measure before/after; record numbers next to the code. Do not "optimise"
  without a baseline.
- Tests: never weaken an assertion, skip a test, add a coverage ignore, or lower the
  ratchet (lines 55 / functions 47 / branches 47 / statements 54).
- Copy: short, concrete, no marketing voice inside the app.

## 7. Report format

`docs/archive/overnight/REPORT.md`:

```
# Overnight redesign — report
## Outcome            pass/fail per gate, with the command output
## Direction chosen   which STYLE-TILE candidate, why, contrast evidence
## Surfaces           table: surface | changed | states added | tests | screenshots
## Motion             table: element | trigger | token | cost | reduced-motion path
## Measurements       before → after (bundle, LCP, INP, long tasks)
## Decisions          every judgement call, with the source layer that justified it
## Blocked            surface | what failed | exact error | what I reverted
## Skipped            what I did not do, and why
## Next               the 5 highest-value remaining items
```

If a gate fails and you cannot fix it, the report must say so in the first section. Never
write "should work".

## 8. Stop conditions

Stop and write the report immediately if:

- a destructive command would be needed,
- the build cannot be restored after two attempts,
- you are about to change data semantics, auth, keys or the service worker cache policy,
- or you have spent the run on one surface and the rest are untouched.

Breadth with verification beats perfection on one screen.
