# Manan — Decision Log

Status: **decisions recorded, eight await owner approval**

One entry per choice that constrains the build. Newest decisions go at the top
of their section. A decision is not real until the owner approves it; until
then it is a recommendation, marked `[PENDING OWNER]`.

The agent recommends. The owner approves. The agent does not approve its own
recommendations.

---

## Approved

These were settled during planning and are already written into `SPEC.md`.

| # | Decision | Reason | Cost |
| --- | --- | --- | --- |
| A-01 | Name **Manan** (मनन), tagline *Learn. Reflect. Master.* | Reflection is the product's core act; the name is short, ownable, and Devanagari gives the wordmark a mark no Latin-only name has. | Learners may mispronounce it at first; the tagline carries the meaning. |
| A-02 | **1.0.0** on the same codebase as NoNotes | One repository, one build, no fork to maintain. | The old brand must be removed from every surface, not just the header. |
| A-03 | **Clean break.** New database `manan`. No import, no migration, no read of `nonotes`. | Migration code would carry old assumptions into a new design, and old data has no courses, topics, notes or papers. | A learner loses their NoNotes cards. Accepted; the owner asked for a successor, not an upgrade path. |
| A-04 | **Nine areas**, in the rail order in SPEC §6. Review is a flow. | The nine cover a full study day; a tenth item would not fit the mobile bar. | Fewer places for a feature to live; some features must nest. |
| A-05 | **Light first.** Dark is a full second theme. | The manuscript page is the identity, and light is what a learner reads a syllabus in. | Two themes must be maintained and measured. |
| A-06 | **Palette**: manuscript indigo `#2F4A78` and saffron `#B45309` on paper `#FAF4E8`. Saffron is accent only. | Measured, not chosen by eye: 8.08:1 and 4.58:1 on paper. Saffron fails on cream, so it cannot carry text. | The accent is less flexible than a free colour would be. |
| A-07 | **Fractions over gamification.** No points, badges or leaderboards. | The learner is preparing for an exam, not a game. | Less "engagement" surface, more honesty. |
| A-08 | **Review uses ts-fsrs** with fixed parameters and an injected clock. | Proven algorithm, small library, deterministic tests. | No per-learner tuning in 1.0. |
| A-09 | **Practice from imported papers and generated questions only.** No authored bank. | An authored bank is a content product with copyright and maintenance cost. | A learner with no papers and no key has only self-marking from notes. |
| A-10 | **Six error kinds, closed list.** | A fixed list makes the error-mix metric comparable across time. | Adding a seventh is a migration, not a setting. |
| A-11 | **13 metrics, closed list**, including revision coverage and syllabus completion. | "Everything measurable" produces charts nobody reads and numbers nobody trusts. | Some interesting questions stay unanswerable in 1.0. |
| A-12 | **Exams submit at the end**, one submission per attempt. | It matches the real exam and prevents question-by-question grinding. | A crash mid-paper must be survivable; the timer is stored. |
| A-13 | **Plan proposes; the scheduler decides.** Moving a block never changes due dates. | Two sources of truth for "when is this due" would corrupt Insights. | The plan can suggest work that the queue does not need yet. |
| A-14 | **AI marking is always labelled an estimate**, in the interface and in the record. | A school mark is official; this is not, and pretending otherwise is dishonest. | Every mark carries a caveat, which costs visual space. |
| A-15 | **BYOK in 1.0, app credit in 1.1.** | A$0 budget now; a credit later removes the key as a barrier. | 1.0 excludes learners without a key from AI features; non-AI paths must be real. |
| A-16 | **NESA text is not shipped.** Own words, link out, parse locally. | NESA material is all rights reserved and the free teacher licence excludes products. | No bundled syllabus content; first-run import is optional and imperfect. |

---

## Pending owner approval

These eight decisions are required before R-1 starts. Each has a recommendation
and a stated cost. The owner approves or rejects each one. D-09 to D-11 are
already approved, below.

### D-01 — Theme default and storage key `[PENDING OWNER]`

**Recommendation:** `DEFAULT_THEME = "light"`. Storage key `manan-theme`.
Options: Light (default) · Dark · Follow system. The stored choice wins; with no
choice, follow the system preference.

**Why:** Manan is light first (A-05). The current app has
`DEFAULT_THEME = "dark"` and the key `nonotes-theme`; both must change, and the
new key prevents an old NoNotes choice from leaking into Manan.

**Cost:** A learner who preferred NoNotes dark gets light on first open and must
switch once. Accepted if the first-run screen offers the switch.

**Check:** theme test loads with `manan-theme=dark` and gets dark; with no value
and a light OS, gets light; with no value and `prefers-color-scheme: dark`, gets
dark.

### D-02 — Token structure in `app/globals.css` `[PENDING OWNER]`

**Recommendation:** `:root` holds the **light** tokens; `.dark` holds only the
overrides. Keep the existing gate in `scripts/check-contrast.mjs` reading those
two selectors.

**Why:** The contrast gate already reads `:root` and `.dark` and measures each
as a theme. If Manan inverts the convention (light in `.dark`, dark in `:root`),
the gate still passes but measures the wrong thing, and the failure is silent.
That is the worst kind of design-system bug.

**Cost:** Any third theme (for example high contrast) needs its own selector and
a gate entry; it cannot be a tweak to `:root`.

**Check:** `npm run check:contrast` prints LIGHT THEME and DARK THEME with the
Manan canvas values, and exits 0.

### D-03 — Type system `[PENDING OWNER]`

**Recommendation:** Fraunces (display), Public Sans (interface and body),
JetBrains Mono (numbers, clocks, code), Tiro Devanagari Hindi (wordmark only).
All OFL, all self-hosted WOFF2 through `next/font/local`. Total budget
**220 KB**. `next/font/google` forbidden.

**Why:** No default fonts, as the owner required. Fraunces gives the manuscript
character at display sizes; Public Sans stays quiet at 15–16 px; JetBrains Mono
makes marks and clocks align; Tiro renders मनन correctly instead of a fallback.

**Cost:** Four families need four licences and a subsetting step. The 220 KB
budget forces subsetting to Latin, Latin-1 Supplement and four Devanagari
glyphs.

**Check:** `npm run check:fonts` fails on `next/font/google`, on an unknown
family, and above 220 KB.

### D-04 — Database identity and identifiers `[PENDING OWNER]`

**Recommendation:** Dexie database **`manan`**, schema **version 1**, string
primary keys from `crypto.randomUUID()` (UUIDv7 preferred where available, v4
otherwise), and `createdAt`/`updatedAt`/`deletedAt` on every syncable table.

**Why:** A new name is the clean break. UUIDs mean two devices can create
records offline without colliding, which is what makes a later sync possible
without re-keying. Soft delete means a sync can propagate a deletion.

**Cost:** UUIDs are longer than integers and sort worse; every list query needs
an explicit index on the sort field. Slightly more bytes per row.

**Check:** the database is named `manan`; no code path opens `nonotes`; a fresh
profile creates version 1 only.

### D-05 — Route shape `[PENDING OWNER]`

**Recommendation:** One route per area: `/`, `/courses`, `/library`, `/practice`,
`/exams`, `/tutor`, `/plan`, `/insights`, `/settings`. Detail pages nest one
level: `/courses/[courseId]`, `/library/[sourceId]`, `/practice/[sessionId]`,
`/exams/[attemptId]`, `/tutor/[threadId]`. Review is `/review`, a flow, not a
rail item.

**Why:** Stable URLs make reload, back, and bookmark work, and keep state in
the URL where it is a filter. Nine rail items need nine routes anyway.

**Cost:** A nested route needs its own loading and empty state. More files than
a single-page shell.

**Check:** every route reloads to the same view; `/review` exists and is not in
the rail.

### D-06 — Scheduler parameters `[PENDING OWNER]`

**Recommendation:** `ts-fsrs` pinned, parameters declared as named constants in
one module, clock injected. Defaults: `request_retention 0.9`,
`maximum_interval 36500`, `enable_fuzz false`, `enable_short_term true`,
learning steps `1m, 10m`, relearning steps `10m`. Four grades, no "bury".

**Why:** `enable_fuzz: false` makes tests and review-count forecasts
reproducible. A fixed retention keeps the 14-day forecast honest. Pinning the
library stops a silent default change.

**Cost:** No fuzz means many cards due on the same day after a bulk import; the
plan's spread must absorb that. No per-learner retention tuning in 1.0.

**Check:** a scheduler test with a fixed clock and fixed parameters produces a
byte-identical `FsrsState` for the same inputs on every run.

### D-07 — Key handling `[PENDING OWNER]`

**Recommendation:** Session only by default, held in memory. Optional
"remember" stores ciphertext only: AES-GCM, key derived from the passphrase with
PBKDF2-SHA-256 (≥210,000 iterations), random 16-byte salt and 12-byte IV, stored
beside the ciphertext. `forget` clears both. The key never enters the database,
logs, URLs, error messages or exports.

**Why:** A learner's key is money. A plaintext key in IndexedDB is one
extension away from being read. Optional remember keeps the common case safe
without forcing a passphrase on every session.

**Cost:** "Remember" adds a passphrase prompt at unlock and a real risk of a
forgotten passphrase (the key is unrecoverable by design). Session-only means
re-pasting on every new session.

**Check:** grep of the export and the database finds no key material; a wrong
passphrase fails closed; `forget` removes both values.

### D-08 — Course and syllabus version are many-to-many `[PENDING OWNER]`

**Recommendation:** A **join table** `courseSyllabus` maps course → syllabus
version. One syllabus structure record per document; per-course progress rows.
Enterprise Computing and Software Engineering both point at the 2022 document;
English Extension 1/2 and Mathematics Standard 1/2 each share one document.

**Why:** This is the `[OPEN]` question in SPEC §19.4. A foreign key cannot
express it, and duplicating the topic tree per course would fork progress and
break syllabus completion.

**Cost:** Every syllabus query needs a join; the UI must decide how to show one
document under two course cards without implying two structures.

**Check:** seed data links two courses to one syllabus; marking a content point
covered in one course does not mark it in the other; deleting a course does not
delete the shared document.

---

## Approved after planning

Approved by the owner on 13 December 2026. These three bind the build.

### D-09 — Reuse the code, not the data `[DECIDED]`

**Recommendation:** Keep and reuse the working code in NoNotes; replace only
what the design changes. The file-level verdicts are in `ARCHITECTURE.md` §15.
The parts that carry over:

- the nine `components/ui/` primitives (599 lines);
- the FSRS adapter and its golden test (110 + 137 lines);
- the AI transport and policy, about 2,300 lines: OpenAI-compatible, Gemini,
  registry, errors, context budget;
- the repository pattern, the PDF worker extraction, and client-side search;
- `app/api/extract-url/` and the SSRF and rate-limit guards that back it;
- `check-contrast`, `sw-template`, `provider-cors-probe` and `overnight/` as
  they are.

The parts that are replaced or removed: the landing components, the old
analytics set, the Feynman flow, every route body for the six old areas, and
`app/style-tile/`.

**Why:** A-03 drops the data because the old records are the wrong shape. It does
not say the code is wrong. Rewriting about 3,000 lines of tested transport,
primitives and scheduling would cost weeks and add no value.

**Cost:** A kept file still carries a `nonotes` string and old assumptions, so
every kept file needs a read, a rename and its test. "Keep" is not "ignore".

**Check:** `git grep -i nonotes -- app components lib public` returns nothing;
the kept-test suites pass; no kept file imports a deleted one.

### D-10 — Build tools are build-time only `[DECIDED]`

**Recommendation:** Eight servers are configured on the build machine
(Context7, shadcn, Radix UI, Playwright, Browse, UTCP, Prompteneering, SkillsMP).
Seven help build Manan today. SkillsMP is configured and **not connected**: it
holds no credential, answers no tool, and this client cannot start a browser
sign-in for it. None of the eight is a runtime dependency, and none appears in
the bundle. `ARCHITECTURE.md` §16 records the job and the true state of each.
`SPEC.md` §21 makes the rule a requirement.

**Why:** The product is local-first and has no server in the data path (A-15,
ARCHITECTURE [1.2]). A tool client in the app would break that promise and add a
credential risk. Recording the tools also stops a later builder from guessing
what was available.

**Cost:** The build does not get a design tool's opinion; it relies on the repo
tokens and the scripts. The Better Design MCP does not answer on this machine, so
that gap stays open.

**Check:** Gate [3.4.1] finds no tool client or endpoint in the bundle, and
`npm run build` passes with every server disconnected.

### D-11 — One server route stays `[DECIDED]`

**Recommendation:** Keep `/api/extract-url` and its guards. Library sources
include URL [10.2], so 1.0 needs the proxy. `ARCHITECTURE.md` [1.2] is amended
to name it. Every other route handler stays out of 1.0.

**Why:** The route is written, SSRF-guarded and covered by 274 lines of tests.
Removing it would either drop URL import from the specification or force it to
be rebuilt later from nothing. It reads no learner data.

**Cost:** The app keeps one server hop, and the host sees the URL a learner
fetches. The route logs no URL and stores nothing, and this is stated at the
point of import.

**Rejected alternative:** Delete the route and cut URL from [10.2]. Cleaner
network story, but a learner who finds a good page cannot keep it.

**Check:** `[1.1]` holds: no handler reads or writes learner data. A request
with a private address, a 2 MB+ body or a bad CSRF token is refused. The route
writes no log line that contains the URL.

---

## Build round R-1 `[PENDING OWNER]`

**R-1 is the first build round. It is not approved. No code is written until it
is.**

### Scope — ordered tasks

Do these in order. Each task is one commit or fewer, and each names the files it
touches. A later task assumes every earlier task is in place. T1 to T3 block the
rest: every surface reads the fonts and the tokens.

**T1 — Fonts**

- Files: `app/fonts/` (add the four families and their OFL files; remove the
  Geist and Space Grotesk files), `app/layout.tsx`, `app/globals.css`
  (`--font-sans`, `--font-mono`, `--font-heading`), `scripts/check-fonts.mjs`,
  `package.json` (add the `check:fonts` script).
- Done when: `npm run check:fonts` passes with the four-family list, the licence
  files and a total under 220 KB, and the build has no `next/font/google`
  import.

**T2 — Token layer** (D-02)

- Files: `app/globals.css` (`:root` and `.dark`), `scripts/check-contrast.mjs`.
- Done when: `npm run check:contrast` passes, saffron on cream is a required
  pairing, and `--primary-ink` carries the saffron text value.

**T3 — Theme control** (D-01)

- Files: `lib/theme.ts`, `app/layout.tsx` (pre-paint script and `themeColor`),
  `app/(workspace)/settings/page.tsx`.
- Done when: `manan-theme` drives the page, light is the default,
  `nonotes-theme` is ignored, and there is no flash on load.

**T4 — Shell**

- Files: `components/layout/app-shell.tsx`, `desktop-sidebar.tsx`,
  `sidebar-nav.tsx`, `mobile-navigation.tsx`, `navigation.ts`,
  `app/(workspace)/layout.tsx`, `app/(workspace)/error.tsx`,
  `components/search/command-palette.tsx` and its test.
- Done when: one rail lists the nine areas, the mobile drawer replaces the three
  copied link blocks, the skip link and focus ring work, and `npm run test` is
  green.

**T5 — Nine routes**

- Files: `app/(workspace)/page.tsx` (new: Today), `app/(workspace)/courses/`,
  `library/`, `practice/`, `exams/`, `tutor/`, `plan/`, `insights/`,
  `settings/` (all under `app/(workspace)/`), `app/not-found.tsx`,
  `app/offline/page.tsx`; delete `app/page.tsx`.
- Done when: all nine render at 1440, 1024 and 390 px with no horizontal scroll,
  each has an empty state, and `/` shows Today inside the shell.

**T6 — Today split layout**

- Files: `app/(workspace)/page.tsx`, `app/(workspace)/_components/` (Today
  blocks), `components/ui/card.tsx`, `components/ui/skeleton.tsx`.
- Done when: the page shows the split workspace with static blocks and static
  goal numbers. No scheduler, no AI.

**T7 — Brand and PWA**

- Files: `app/layout.tsx`, `public/manifest.json`, `public/icons/`,
  `scripts/sw-template.mjs`, `scripts/build-sw.mjs`,
  `components/service-worker-registration.tsx`,
  `components/service-worker-update.tsx`, `components/db-initializer.tsx`,
  `lib/security/constants.ts`, `proxy.ts`, `lib/ingestion/url-extractor.ts`.
- Done when: no "NoNotes" string in the shell, metadata, manifest or icons; the
  cache prefix and the event names say `manan`; the CSRF cookie rename builds;
  and a second visit loads Today offline.

**T8 — Reuse step one** (D-09)

- Files deleted: `components/landing/` (2 files),
  `components/shared/section-placeholder.tsx`, `app/(workspace)/feynman/`
  (2 files), `app/style-tile/` (2 files, after T2 is tuned).
- Files kept: `app/api/extract-url/`, `lib/security/`, `lib/ai/`, `lib/fsrs/`,
  `lib/ingestion/` (D-11). Nothing else in `ARCHITECTURE.md` §15 moves before
  R-2.
- Done when: `git grep -in nonotes -- app components public scripts` returns
  nothing, the kept suites pass, and the build is green. `lib/db/` keeps its
  `nonotes` name until R-2.

**T9 — Round gates and evidence**

- Files: `tests/e2e/r1-shell.spec.ts` (new), `lib/theme.test.ts` (new),
  `docs/manan/DECISIONS.md` (record the run).
- Done when: every exit criterion below is measured and written down, not
  asserted.

### Not in R-1

- No Dexie schema, no `manan` database, no scheduler. `lib/db/` keeps its
  `nonotes` name until R-2.
- No AI calls, no key handling.
- No import, no editor, no marking.
- No dependency changes beyond fonts. No lockfile change (O-1 is still open).
- No change to `/api/extract-url` or `lib/security/` beyond the CSRF rename.

### Exit criteria

- `npm run typecheck`, `npm run lint`, `npm run check:contrast`,
  `npm run check:fonts`, and `npm run build` all pass.
- Nine routes render at 1440 px, 1024 px and 390 px.
- Light is the default; dark is reachable and measured.
- The build contains no `next/font/google` import and no "NoNotes" string in
  the shell.
- The dev server starts on `127.0.0.1` and the Today page loads offline after
  one visit.

### Why R-1 is separate

The foundation can be reviewed by eye and by gate in one sitting. If the
foundation is wrong, everything after it is wrong in the same way. Committing
the shell first keeps that failure cheap.

---

## Open

### O-1 — Two lockfiles `[OPEN]`

`package-lock.json` (lockfileVersion 3) and `yarn.lock` both exist, both pin
`next@16.4.3`, and `package.json` has no `packageManager` field. Two lockfiles
means two possible dependency trees and two install commands that can disagree.

This is a finding, not a fix. Choosing one is a build change and out of scope
for a docs-only change. It must be settled before R-1 installs anything, because
R-1 adds font assets and may add licence files.

Options: keep npm and delete `yarn.lock`; keep yarn and delete
`package-lock.json`; both, with `packageManager` naming the supported one.
Recommendation: keep npm, add `packageManager`, remove the stale yarn lock —
but only with the owner's approval.

### O-2 — Syllabus parsing in 1.0 `[OPEN]`

First run offers optional syllabus import (SPEC §7 step 4). If the parser does
not meet an accuracy bar on real documents, ship it dark in 1.0 and enable it in
1.1. The bar: a human can correct a parse in under two minutes per course.

### O-3 — App credit in 1.1 `[OPEN]`

BYOK is 1.0. A credit for learners without a key needs a metered proxy, which
needs a server and a budget, which the A$0 rule forbids today. The boundary is
designed now (one `AiClient` interface) so 1.1 is a new implementation, not a
rewrite.

---

## How a decision changes

1. Add a new entry at the top of "Approved" with a date and the reason.
2. Never edit an old entry's decision; mark it superseded and link forward.
3. Update `SPEC.md` in the same change, or the change is incomplete.
4. If the decision affects data, add a migration note to `DATA_MODEL.md`.
