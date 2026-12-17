## Part 10 — Delivery plan

This part turns the product described in Parts 1–9 into nine build rounds. R-1 is
built; its gates pass but its acceptance tests are unverified. R-2 to R-9
remain. Each round has one goal, a scope, a non-scope, an
ordered task list, exit criteria that a stranger can run, a demo script, risks and
an effort range. A round is done when its exit criteria pass and its evidence
file exists — not when the code compiles.

The plan assumes the decisions in `DECISIONS.md` are settled. They are: A-01 to
A-16 and D-01 to D-11 are approved.

### 10.1 The nine rounds at a glance

| Round | Name | Goal in one sentence | Days | Depends on |
| --- | --- | --- | --- | --- |
| R-1 | Foundation | A shell, tokens, type and theme that every later round builds on. **Built; acceptance unverified; uncommitted.** | 8–10 | — |
| R-2 | Data core | The `manan` database, its repositories and a safe export/import, so no feature invents storage. | 6–7 | R-1 |
| R-3 | Courses and syllabus | A learner can pick real NESA courses, see their topics, and see coverage. | 4–5 | R-2 |
| R-4 | Library and sources | A learner can write a note, add a PDF or URL, and find both again. | 9–11 | R-3 |
| R-5 | Review | Cards come back when FSRS says so, and a review session survives a reload. | 5–6 | R-4 |
| R-6 | Practice and exams | Questions are generated from sources, papers run under a timer, marking is honest. | 7–9 | R-4, R-5 |
| R-7 | Tutor and AI | Keys never leave the device, streaming works, and every AI surface degrades to a non-AI path. | 5–7 | R-6 |
| R-8 | Plan and insights | A day is proposed from real data, and the 13 metrics become real numbers. | 6–8 | R-5, R-6, R-7 |
| R-9 | Release 1.0.0 | Offline, installable, measured, accessible, legal, and shipped. | 5–6 | R-2…R-8 |

Total: **47–59 engineer-days**, plus a 3–6 day buffer. The midpoint, 53, fits a
12-week calendar with 7 days of slack (10.6).

Assumption behind every range: one senior engineer who knows Next 16 and Dexie,
5 productive hours a day, the reuse map in `ARCHITECTURE.md` §15 holds (about
3,000 lines are kept, not rewritten), no design churn after R-1, and the owner
answers a blocking question within 2 working days. If two engineers work in
parallel from R-4, the calendar shrinks by 2–3 weeks and the ranges do not
change.

### 10.2 Dependency graph

```
R-1 shell (built, unverified)
  |
R-2 data core ──────────────┬──────────────┐
  |                          |              |
R-3 courses/syllabus         |              |
  |                          |              |
R-4 library + sources ───────┤              |
  |                          |              |
R-5 review (FSRS)            |              |
  |                          |              |
R-6 practice + exams ────────┘              |
  |                                         |
R-7 tutor + AI ─────────────────────────────┤
  |                                         |
R-8 plan + insights ────────────────────────┘
  |
R-9 release 1.0.0
```

Hard edges, and why:

| Edge | Why it is hard |
| --- | --- |
| R-2 → everything | Every later round writes tables. A schema change after R-3 means a migration plus a fixture rewrite. |
| R-3 → R-4 | A note belongs to a topic. Without topics, the Library has one flat list and no coverage. |
| R-4 → R-5 | Cards are made from notes and sources. Review needs something to review. |
| R-5 → R-6 | An exam attempt writes review records on the same card model. Two schedulers would diverge. |
| R-6 → R-7 | The tutor's citations come from sources and question context. Marking rubrics come from papers. |
| R-5, R-6, R-7 → R-8 | The plan needs due counts, attempt history and key state. Insights needs all three. |
| R-8 → R-9 | A release is measured on real numbers, not placeholders. |

Soft edges, usable for parallel work: R-7 can start once R-4 lands its source
model, because tutor context reads sources, not marks. R-8's metric code can be
written against fixtures while R-6 is still in flight.

### 10.3 What must be true before any round starts

| # | Gate | How it is checked |
| --- | --- | --- |
| G-1 | The previous round's exit criteria passed and its evidence file is written. | `docs/evidence/manan-v1/R-<n>.md` exists with command output pasted. |
| G-2 | The branch is clean, or every dirty file is named in the round note. | `git status --porcelain` |
| G-3 | **O-1 is settled: one lockfile.** R-4 adds `tiptap`, `katex` and `fflate`, which `package.json` does not carry today, and two lockfiles make that install ambiguous. | `ls package-lock.json yarn.lock` shows one file, and `package.json` has `packageManager`. |
| G-4 | Node matches the documented engine. The machine used in R-1 ran Node 26.13.1 against `"engines": ">=22"`, and `AGENTS.md` says `>=22 <23`. | `node -v` returns 22.x, or `AGENTS.md` is amended with a recorded reason. |
| G-5 | The design gates pass before any UI task: `check:contrast` and `check:fonts`. | Both exit 0. |
| G-6 | Any new dependency has a decision entry, not a commit message. | `DECISIONS.md` has an entry dated before the install. |
| G-7 | A backup of the working tree exists. | `git bundle create /tmp/manan-<round>.bundle --all` |

If G-3 or G-4 fails, the round does not start. Both are cheap to fix and
expensive to discover later.

### 10.4 Definition of done, used every round

A round is done when all of this is true. This is stricter than "the tests
pass".

1. **Commands.** `npm run typecheck`, `npm run lint`, `npm run check:contrast`,
   `npm run check:fonts`, `npm run test` and `npm run build` all exit 0, run in
   that order, with no piped `tail` that hides an exit status.
2. **Journeys.** `npm run test:e2e` passes for the journeys the round adds. A
   round that adds a screen adds a spec for it in the same round.
3. **Requirement coverage.** Every `SPEC.md` requirement the round claims is
   listed in its evidence file next to the test or gate that proves it. A
   requirement with no test is listed as unproven, not as done.
4. **Progress.** Every action over about 1 s reports progress. This is invariant
   3 in `AGENTS.md` and the most-reported bug in NoNotes.
5. **Data safety.** Any schema change has a migration and a migration test. Any
   write that touches more than one table runs in one transaction.
6. **Design fidelity.** The screens match Part 3 tokens and Part 4 motion
   tokens. No new colour, duration or easing is introduced in a component.
7. **Accessibility.** Keyboard reachable, visible focus, correct roles, and no
   new axe critical violation on the surfaces the round adds.
8. **Docs.** `SPEC.md`, `DATA_MODEL.md` and this part are updated in the same
   change when behaviour differs. A change that makes a document wrong is not
   finished.
9. **Evidence.** `docs/evidence/manan-v1/R-<n>.md` holds the real output: commands,
   exit codes, screenshots or DOM measurements, and a list of what was not
   checked.

### 10.5 Change control when a round slips

1. **Cut, do not squeeze.** When a round runs over, remove work in the order of
   §10.8. Never remove a test, an accessibility check, a data-safety task or the
   "estimate" label on a mark.
2. **A slip of up to 3 days** is absorbed inside the round. Record the new end
   date in the evidence file.
3. **A slip over 3 days** stops the round. Re-plan the remaining rounds with the
   owner; do not start the next round on a broken foundation.
4. **Two missed exit criteria on the same round** triggers a design review, not
   a third attempt. The usual cause is a wrong abstraction, not slow typing.
5. **A changed decision** gets a new `DECISIONS.md` entry with a date, and the
   SPEC changes in the same commit. An undocumented decision is a bug.
6. **A defect found in an earlier round** is fixed in the round that finds it if
   it blocks the round's goal; otherwise it is recorded in the risk register and
   assigned a round.

### 10.6 Indicative 12-week calendar

Assumption: one engineer, 5 productive hours a day, 5 days a week, 60 working
days in total, and the owner answers questions within 2 days. A single missed
owner answer does not extend the calendar; two do.

| Week | Round | Milestone at the end of the week | Demo |
| --- | --- | --- | --- |
| 1 | R-2 | `manan` database v1, repositories, export/import round trip | Export a seeded library, wipe, import, compare counts |
| 2 | R-3 | 23 selectable courses (24 identities, 30 seeded versions), topic tree, coverage, first run | Pick a course, open a topic, see 0% coverage |
| 3–5 | R-4 | Editor, PDF and URL sources, search, tags | Paste a URL, watch progress, write a note, find it by search |
| 6 | R-5 | FSRS queue and a resumable review session | Review 10 cards, reload mid-session, finish |
| 7–8 | R-6 | Generated questions, paper timer, marking, error mix | Sit a 10-minute paper, get a marked result |
| 9 | R-7 | Key vault, providers, streaming, tutor with citations | Add a key, ask the tutor, follow a citation to the source |
| 10–11 | R-8 | Planner, live Today, 13 metrics | Open Today with real data, move a block, read Insights |
| 12 | R-9 | 1.0.0 release candidate, install and offline proof | Install the app, go offline, complete a review |

Buffer: 2 days sit inside week 12. If R-4 takes its full 11 days, week 6 starts
2 days late and the buffer absorbs it. If two rounds overrun, apply §10.5 and
§10.8.

### 10.7 The five most likely failure modes

| # | Failure | Early signal | Mitigation |
| --- | --- | --- | --- |
| F-1 | The editor becomes a product of its own and eats R-4. | Week 4 ends with no source ingestion started. | Freeze the editor at the Part 6 block list. No tables, no embeds, no images in 1.0. Ingestion is the round's real risk, not typing. |
| F-2 | AI marking is not credible at HSC level. | Calibration below 70% agreement with a teacher sample in TEST_PLAN §6. | The estimate label is mandatory, the rubric is fixed, and a non-AI self-mark path ships regardless. Marking never blocks a release. |
| F-3 | Data loss or a silent migration failure. | A migration test skipped, or an import that "mostly" works. | Clean-break database, export before every migration, round-trip equality test, quota test. No destructive migration ever. |
| F-4 | The plan is proposed but ignored, so Today feels decorative. | In usability review the learner cannot say why a block is there. | Every proposal states its reason in one sentence; the learner can shorten, lengthen or move it; the scheduler never changes due dates. |
| F-5 | Performance collapses on a real library. | Today over 300 ms or search over 100 ms at 5,000 cards. | Budgets from TEST_PLAN §9 measured in R-8 on a seeded library, not on an empty one. `bulkAdd`, worker pools and indexes are already the measured design. |

### 10.8 Cut list, in priority order

Remove from the top first. Never cut below the line.

| # | Cut | Moved to | Why it can wait |
| --- | --- | --- | --- |
| 1 | Print theme | 1.1 | A learner prints rarely; the browser's own print view is usable. |
| 2 | High-contrast theme | 1.1 | The light and dark themes meet AA; high contrast is AAA polish. |
| 3 | Coach insights (written summaries in Insights) | 1.1 | The 13 raw metrics carry the value. |
| 4 | Month view in Plan | 1.1 | The week and the 14-day forecast cover the decision. |
| 5 | Bulk actions in the Library | 1.1 | Single-item actions are complete without them. |
| 6 | Backlinks and note version history | 1.1 | Nice to have; not a study loop. |
| 7 | Image sources | 1.1 | PDF, URL and pasted text cover the syllabus workflow. |
| 8 | Tutor threads (keep single-turn) | 1.1 | One answer with citations is the core; history is convenience. |
| 9 | Syllabus parser | dark launch in 1.0, on in 1.1 | O-2 is open. A wrong parse is worse than a missing one. |
| — | **Not cuttable:** data safety, export/import, offline review, accessibility gates, the estimate label, the non-AI path, progress reporting. | — | These are promises, not features. |

### 10.9 R-1 carry-over

R-1 is built, not shipped. Gates passed; the Playwright spec, the offline
reload, axe and the 1024 px layout were not checked, and nothing is committed.
It also left defects that a reviewer must see. Each is assigned to the round
that owns the file.

| # | Defect | Evidence | Round |
| --- | --- | --- | --- |
| C-1 | `SampleBadge` uses `text-saffron-ink`, but no `--saffron-ink` token exists, so the badge text has no colour. Part 3 proposes `#7A3A05`. | `app/(workspace)/_components/page-frame.tsx`, `app/globals.css` | R-2 |
| C-2 | Two duration token families live at once (`--duration-*` and `--motion-*`), and the rail hardcodes `duration-200`. | Part 4 §4.9 | R-2 |
| C-3 | Dead landing CSS (`.landing-ambient`, `.preview-settle`) remains after the landing page was deleted. | `app/globals.css` | R-2 |
| C-4 | `SPEC.md` [3.1.1] says saffron on cream is 4.24:1; the gate measures 4.17:1. | `scripts/checks/check-contrast.mjs` output | R-2 |
| C-5 | `/settings` still renders the inherited AI, export, import, storage and danger panels, and the import panel offers an import that A-03 removed. | `app/(workspace)/settings/_components/settings-page.tsx` | R-2 (hide), R-7/R-9 (rebuild) |
| C-6 | `/study`, `/study/[deckId]` and `/courses/[courseId]/decks/[deckId]` still exist and are outside the nine areas. | `npm run build` route list | R-5 (replace), R-9 (delete) |
| C-7 | `tests/e2e/r1-shell.spec.ts` exists but has never run. Several data specs are parked as `*.r2.ts`. | `npx playwright test --list` | R-2 |
| C-8 | The database still opens under the old name until R-2. | `lib/db/index.ts` | R-2 |

---

## R-2 — Data core

**Goal.** Create the `manan` database and the repository layer that every later
round writes through, with a tested export and import, so no feature invents its
own storage.

**Scope**

- Dexie database `manan`, schema version 1, the 26 tables in `DATA_MODEL.md` and
  Part 5.
- UUID identifiers (v7 where the platform has it, v4 otherwise), `createdAt`,
  `updatedAt`, `deletedAt` on syncable tables.
- One repository per table group, with the invariants in `DATA_MODEL.md`:
  `bulkAdd` in one transaction, cascades in one transaction, reads through
  repositories only.
- Versioned JSON export and import with dry-run and rollback.
- Storage lifecycle: quota estimate, persistence request, quota-full state,
  delete all data.
- The R-1 carry-over defects C-1 to C-4, C-7 and C-8.

**Not in scope**

- No UI redesign. The nine routes keep their R-1 empty states.
- No course data yet. Tables exist and stay empty.
- No AI, no editor, no review queue.
- No reading or migrating the old NoNotes database. A-03 is a clean break; the
  old database is left untouched and is never opened.

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R2-1 | Write the schema for all 26 tables and indexes | `lib/db/schema.ts`, `lib/db/index.ts` | A fresh profile creates `manan` v1 with every table and index; a test asserts table and index names. |
| R2-2 | Identifier and clock helpers, injected time | `lib/ids.ts`, `lib/clock.ts` | Unit tests cover UUID shape, monotonic ordering and injected time; no repository reads `Date.now()` directly. |
| R2-3 | Repositories for courses, topics, notes, sources, chunks, links | `lib/db/repositories/*.ts` | Each method has a test; multi-row writes use one transaction; counts match after `bulkAdd`. |
| R2-4 | Repositories for cards, reviews, papers, questions, attempts, marks | `lib/db/repositories/*.ts` | Same rule; a 1,000-row insert test records the timing next to the code. |
| R2-5 | Cascades | `lib/db/repositories/cascades.ts` | Deleting a course removes its topics, notes, cards and reviews in one transaction; a delete of a missing row is a no-op, not a throw. |
| R2-6 | Export: versioned envelope, streaming for large libraries | `lib/export/*.ts` | Export of 5,000 cards finishes under 2 s and the file validates against the schema. |
| R2-7 | Import: zod validation, dry run, merge and replace, rollback | `lib/import/*.ts` | A bad file changes nothing; a merge leaves no duplicate ids; replace restores the exact counts. |
| R2-8 | Storage lifecycle and quota | `lib/storage/*.ts` | A quota-full simulation shows the error state and offers export; persistence is requested once, not per render. |
| R2-9 | Settings: hide the inherited panels until their rounds, keep data controls | `app/(workspace)/settings/**` | Settings shows appearance plus data controls only; no dead import control. |
| R2-10 | Fix C-1 to C-4: saffron-ink token, one duration family, dead CSS, SPEC ratio | `app/globals.css`, `scripts/checks/check-contrast.mjs`, `docs/plans/manan-v1/SPEC.md` | Gates pass; `--saffron-ink` measures 4.5:1 or better on cream; only one duration family remains. |
| R2-11 | Turn on the R-1 evidence: run `r1-shell` and the parked data specs | `tests/e2e/*` | Playwright runs against a build and the spec list is honest about what is skipped. |

**Depends on.** R-1. G-3 and G-4 from §10.3.

**Exit criteria**

- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` exit 0.
- A test proves the open database is named `manan` and that no code path opens
  the old name: `git grep -n "indexedDB.open\|new Dexie(" -- lib app` shows one
  name.
- Export → wipe → import returns identical row counts for every table.
- A quota-full simulation produces a visible, actionable error.
- Cascade test: one transaction, no orphans, measured on 1,000 rows.
- The old NoNotes database is never opened: instrumented test or code review
  note.

**Demo script**

1. Open `/settings`, export data.
2. Create a seeded library through a test helper (no UI yet).
3. Export again, compare the two files' table counts.
4. Delete all data, confirm the empty state.
5. Import the file, confirm counts return.
6. Import a corrupted file, confirm nothing changes and an error is shown.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Schema churn after R-3 forces migrations | Spend the extra day in R-2 on review of the schema against Parts 5–8 before writing repositories. |
| UUID v7 support differs by browser | Feature-detect; v4 is the fallback; tests cover both. |
| Export of a large library blocks the tab | Stream in chunks with progress; measure at 5,000 cards. |

**Effort:** 6–7 days. Assumption: the schema is accepted as written in Part 5;
any redesign adds 2 days.

**Deliberately left broken until later:** every route still shows an empty
state; the old `study` routes still exist; AI keys are not handled; the editor
does not write yet.

---

## R-3 — Courses and syllabus

**Goal.** A learner can pick real NESA courses, see their topic tree, and see
honest coverage.

**Scope**

- The 23 selectable courses with key learning area, syllabus version year and
  own-words topic trees. NESA text is not shipped (A-16).
- Course add, remove, rename, reorder, archive, colour.
- Topic state machine and coverage arithmetic.
- First run: pick courses, set the daily goal, optional exam dates.
- `/welcome` route and its resume behaviour.

**Not in scope**

- No notes or sources yet. Coverage is computed from topic state, not study.
- No syllabus parser (O-2). The import step is hidden behind a flag, off.
- No scheduling.

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R3-1 | Curriculum data module: courses, KLAs, versions, topics in own words | `lib/curriculum/*.ts` | 23 selectable courses and 24 identities, each with own-words topic trees; the counts and metadata are asserted by R3-11. |
| R3-2 | Course and topic repositories on the R-2 tables | `lib/db/repositories/courses.ts` | CRUD tests; deleting a course cascades. |
| R3-3 | Topic state machine, derived "reading" and "mastered" | `lib/domain/topic-state.ts` | Pure-function tests for every transition; three stored states, two derived. |
| R3-4 | Coverage and completion arithmetic | `lib/domain/coverage.ts` | Unit tests with fixed fixtures; rounding rules stated. |
| R3-5 | Courses list and detail screens | `app/(workspace)/courses/**` | Add, open, archive, colour; empty state when no course is chosen. |
| R3-6 | First run, step 1 and 2, with resume | `app/(workspace)/welcome/**` | Cancel at step 1 writes nothing; "Start with today" goes to `/`. |
| R3-7 | Optional exam dates from first run | `app/(workspace)/welcome/**`, `lib/db/repositories/exams.ts` | An added exam shows on the course and on Today's countdown slot. |
| R3-8 | Today reads course and countdown data | `app/(workspace)/page.tsx` | Today shows the real course count and days to the nearest exam, or an empty state. |
| R3-9 | Seed NESA identity metadata: HSC course number and Preliminary number per course | `lib/curriculum/courses.ts` | 24 identities carry `nesaCode` and `preliminaryCode`; Graphics and Multimedia Technology has `null` for both and `selectable: false`; the other 23 are selectable. |
| R3-10 | Seed syllabus-version metadata: document year, implementation year, first HSC year, last HSC year, source URL, checked date, status | `lib/curriculum/syllabuses.ts` | 30 seeded rows carry all six fields. 21 are `current`, 7 are `superseded` (the 2017 English and Mathematics set) and 2 are `future` (Engineering Studies 2026, Graphics 2026). The picker offers a `future` row only from its implementation year and a `superseded` row only under "Previous syllabus". |
| R3-11 | Catalogue integrity test | `lib/curriculum/catalogue.test.ts` | Asserts 24 identities, 23 selectable, 30 seeded versions and the 21 / 7 / 2 split; HSC 2026 resolves English and Mathematics to the 2017 documents and HSC 2027 to the 2024 ones; Enterprise Computing and Software Engineering hold different `syllabusVersionId` values; Engineering Studies holds two version rows (2011 current, 2026 future); the shared documents each map two courses; no NESA sentence is present. |

**Depends on.** R-2. The curriculum content is reviewed by a human before
merge; a wrong topic tree is a product defect, not a data issue.

**Exit criteria**

- All 23 selectable courses appear, grouped by KLA, with syllabus, implementation
  and first HSC year on each. The 24th course identity is seeded, has no seeded
  syllabus version, and is not selectable.
- The catalogue test asserts **24 identities, 23 selectable and 30 seeded
  syllabus versions**, with the 21 / 7 / 2 status split; Enterprise Computing and
  Software Engineering hold different version records, each shared document
  serves two courses, and Engineering Studies holds a current and a future
  record (R3-11).
- Coverage for a course with no study is 0%, not blank.
- Deleting a course removes its topics and does not touch notes from other
  courses.
- First run completes in under 60 seconds for a learner who picks one course
  and accepts the default goal (measured with a stopwatch and written down).
- Cancelling first run leaves zero course rows.
- `npm run test` exit 0; new unit tests named in the evidence file.

**Demo script**

1. Fresh profile opens `/welcome`.
2. Search for a course, pick two, set 90 minutes, add one exam.
3. Land on Today; the countdown shows the exam.
4. Open Courses, open a topic, mark it "reading".
5. Show coverage move from 0% to a real number.
6. Archive the course; show it leaves the active list.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Curriculum data has errors | Human review against NESA before merge; a correction path that does not need a migration (topics are rows, not code constants, after import). |
| Copyright | Own words only; no syllabus PDF in the bundle; A-16 check in the gate. |
| First run grows into onboarding theatre | Four steps, all skippable after step 2; no tutorial carousel. |

**Effort:** 4–5 days, plus up to 1 day of content review.

**Deliberately left broken:** no notes behind a topic; Today's blocks still
static; no plan.

---

## R-4 — Library and sources

**Goal.** A learner can write a note, add a PDF or a URL, and find both again —
the largest round, and the one that decides whether the app feels real.

**Scope**

- Block editor with the frozen block set from Part 6 §6.4.2.
- Sources: PDF (worker extraction, 8 workers), URL through `/api/extract-url`,
  pasted text.
- Ingestion pipeline with progress, cancel and resumable stages.
- Chunking, source viewer, citation anchors.
- Tags, favourites, search across notes and sources.
- Offline capture queue for text and notes.

**Not in scope**

- No question generation (R-6), no cards (R-5), no AI (R-7).
- No images in notes and no image sources in 1.0 (§10.8 cut 7).
- No backlinks or version history in 1.0 (cut 6).

**Dependency note.** This round installs `tiptap`, `katex` and `fflate`, which
`package.json` does not carry today. G-3 must be closed first. The reuse map
keeps `lib/ingestion/` and `/api/extract-url`, so the ingestion risk is smaller
than the editor risk.

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R4-1 | Add editor, maths and zip dependencies, with a decision entry | `package.json`, `DECISIONS.md` | One lockfile; `npm ci` clean; bundle delta measured. |
| R4-2 | Note model and repository | `lib/db/repositories/notes.ts` | Create, autosave, delete; a note always belongs to a course or is unfiled. |
| R4-3 | Editor shell with the frozen block set | `components/editor/**` | Headings, paragraphs, list, quote, callout, code, maths, table, divider, link; no block beyond the list. |
| R4-4 | Autosave, conflict and recovery | `components/editor/**`, `lib/db/repositories/notes.ts` | Reload mid-sentence loses no keystroke beyond 2 s; a second tab warns before overwrite. |
| R4-5 | Source upload: PDF pipeline with worker pool | `lib/ingestion/**` | A 40-page PDF extracts in under 5 s; progress is visible; cancel stops the workers. |
| R4-6 | URL source through the existing route | `lib/ingestion/**`, `app/api/extract-url/**` | 2 MB cap, 3 redirects, 15 s timeout honoured; failure shows a retriable message. |
| R4-7 | Pasted text source | `app/(workspace)/library/**` | Text over the limit is refused with the limit stated. |
| R4-8 | Chunking and `bulkAdd` writes | `lib/ingestion/chunking.ts` | 1,000 chunks write in one transaction; timing recorded next to the code. |
| R4-9 | Source viewer and citation anchors | `app/(workspace)/library/[sourceId]/**` | Jump to page and paragraph; back returns to the same scroll position. |
| R4-10 | Tags, favourites, bulk-safe list actions | `app/(workspace)/library/**`, `lib/db/repositories/tags.ts` | Filter and sort survive reload through the URL. |
| R4-11 | Search across notes and sources | `lib/search/**` | 1,000 notes in under 100 ms; empty query shows recent items, not a blank page. |
| R4-12 | Ingestion and editor E2E | `tests/e2e/**` | A full path: upload PDF, wait, open chunk, write note, search the phrase. |

**Depends on.** R-3. G-3.

**Exit criteria**

- Paste a URL, see staged progress, and read the extracted text with page
  anchors.
- Upload a 40-page PDF and keep the tab responsive: no main-thread block over
  50 ms.
- Write a note, reload the tab, and lose no more than 2 s of typing.
- Search for a phrase from a PDF and land on the chunk, not the top of the
  document.
- Quota pressure: a full-storage simulation refuses the upload before it starts.
- `npm run test:e2e` passes the new library journeys.

**Demo script**

1. Open Library, add a pasted source, watch it chunk.
2. Add a PDF; show progress and cancel, then retry to completion.
3. Paste a URL; show the extracted page.
4. Write a note in the editor, use a maths block and a table.
5. Reload the page; show the note intact.
6. Search a phrase; open the source at the match.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Editor scope creep (F-1) | The block list is frozen in Part 6; new blocks need a decision entry. |
| PDF extraction stalls on bad files | Timeout per page, worker restart, and a clear failure state with the file name. |
| New dependencies break the build size budget | Measure `/library` JS after install; lazy-load the editor. |

**Effort:** 9–11 days. Assumption: `lib/ingestion/` and the URL route pass their
existing tests unchanged; if the route needs a rewrite, add 2 days.

**Deliberately left broken:** no cards from notes; no practice; Today's blocks
still sample data; search covers notes and sources only.

---

## R-5 — Review

**Goal.** Cards come back when FSRS says so, and a review session survives a
reload, a crash and a tab close.

**Scope**

- Card creation from a note (manual selection first; generated cards in R-6).
- FSRS adapter on `ts-fsrs` 5.4.1 with fixed parameters (D-06).
- Queue builder: due, new, learning, suspended.
- `/review` session: reveal, grade, undo, keyboard-first.
- Session persistence and resume.
- Leech handling, suspend, bury.
- Review statistics that Insights will later read.

**Not in scope**

- No AI grading, no question generation.
- No exam attempts.
- No scheduler day-planning (R-8).

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R5-1 | Card model and repository | `lib/db/repositories/cards.ts` | Create from a note selection; no card without a source note or question. |
| R5-2 | FSRS adapter with injected clock | `lib/fsrs/**` | Golden tests unchanged from the pinned version; no wall clock. |
| R5-3 | Queue builder with deterministic ordering | `lib/review/queue.ts` | Same inputs give the same order; overdue first, then new by course order. |
| R5-4 | Review session screen and keyboard map | `app/(workspace)/review/**` | Space reveals, 1–4 grade, U undo, Esc exits to the queue summary. |
| R5-5 | Session persistence and resume | `lib/review/session.ts` | Reload mid-session returns to the same card with the same interval preview. |
| R5-6 | Undo with exact scheduling restore | `lib/review/**` | Undo restores the prior due date, stability and difficulty exactly. |
| R5-7 | Leech, suspend, bury | `lib/review/**` | A card that lapses repeatedly is flagged and asks the learner what to do; nothing is deleted silently. |
| R5-8 | Replace `/study` with the review flow; retire deck routes in the nav | `app/(workspace)/**`, `components/layout/**` | `/study` no longer reachable; `/review` is the only review path. |
| R5-9 | Review E2E: ten cards, reload, finish | `tests/e2e/review.spec.ts` | Passes against a production build. |

**Depends on.** R-4. D-06, D-08.

**Exit criteria**

- Ten cards reviewed in under 3 minutes with the keyboard alone.
- Reload mid-session: same card, same grade buttons, same interval previews.
- Undo after a grade restores the exact prior scheduling values, proved by a
  test, not by eye.
- A leech is flagged, not silently rescheduled forever.
- FSRS golden outputs are unchanged; a changed snapshot fails the build.
- No `Date.now()` inside the scheduler; the clock is injected.

**Demo script**

1. Open a note, select two sentences, make two cards.
2. Open Review; show the due count.
3. Grade four cards with the keyboard; undo one and show the restored interval.
4. Reload mid-session; show the same card.
5. Finish; show the session summary.
6. Lapse a card repeatedly; show the leech prompt.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Scheduler parameters feel wrong in use | Fixed in D-06 for 1.0; a settings readout explains the intervals rather than exposing knobs. |
| Resume logic duplicates reviews | Idempotent writes keyed by session and card; a test replays the same grade twice. |
| Old `/study` code lingers | Delete in this round, not later; keep only the FSRS adapter and its tests. |

**Effort:** 5–6 days.

**Deliberately left broken:** cards come only from manual selection; no
practice; Insights still empty; plan still static.

---

## R-6 — Practice and exams

**Goal.** Questions are generated from the learner's own sources, papers run
under a real timer, and marking is useful, honest and labelled an estimate.

**Scope**

- Question generation from sources and topics, with a non-AI fallback (past
  papers only).
- Practice session: question, answer, self-mark or AI mark, feedback, next.
- Paper import (PDF) and paper sitting: timer, sections, marks, submit at end.
- Marking rubric at HSC level, with the estimate label on every mark.
- Six error kinds, assignment, and the error-mix view.
- Exam results and attempt history.

**Not in scope**

- No tutor (R-7).
- No plan integration beyond due counts.
- No authored question bank (A-09).

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R6-1 | Question model and repository | `lib/db/repositories/questions.ts` | A question always has a source or a paper origin and a topic. |
| R6-2 | Generation pipeline with progress and cancel | `lib/practice/generate.ts`, `lib/ai/**` | 10 questions stream in with a visible stage; cancel stops spend. |
| R6-3 | Non-AI path: practice from imported papers | `lib/practice/papers.ts` | With no key, a learner can still practise from a paper; UI says why. |
| R6-4 | Practice session screen | `app/(workspace)/practice/**` | Answer, reveal, mark, next; keyboard and screen reader complete. |
| R6-5 | Paper import and structure | `lib/exams/paper.ts`, `app/(workspace)/exams/**` | Sections, marks and time are parsed or entered; unknown structure is editable, not guessed. |
| R6-6 | Sitting screen: timer, autosave, submit at end | `app/(workspace)/exams/[attemptId]/**` | A reload restores the attempt and the remaining time; submit is once. |
| R6-7 | Marking rubric and prompt contract | `lib/ai/marking/**` | Fixed rubric text, structured output, band and reason; a unit test pins the schema. |
| R6-8 | Estimate label on every mark | `components/**`, `lib/ai/marking/**` | No mark renders without the label; a test fails if the label is absent. |
| R6-9 | Six error kinds and the error mix | `lib/exams/errors.ts`, `app/(workspace)/exams/**` | Error mix totals 100% or states "not enough data". |
| R6-10 | Attempt history and results | `app/(workspace)/exams/**` | Past attempts list with date, marks and error mix. |
| R6-11 | Marking calibration harness | `tests/marking/**` | Runs against a recorded sample; agreement is reported, not asserted as 100%. |

**Depends on.** R-4 (sources), R-5 (card and review writes). R-7 is not needed
for the non-AI path.

**Exit criteria**

- Ten generated questions arrive with progress; cancel leaves no partial rows.
- A 10-minute paper keeps time across a reload and submits once.
- Every mark carries the estimate label, in the UI and in the stored record.
- Error mix renders a real distribution or says it needs more data.
- Calibration script produces a number; the number is in the evidence file.
- With no key, practice from papers still works end to end.

**Demo script**

1. Open Practice; generate five questions from a source; cancel halfway, then
   rerun to completion.
2. Answer two, self-mark one, mark one with AI.
3. Import a past paper; set the time; start.
4. Reload mid-paper; show the timer restored.
5. Submit; show marks, bands and the estimate label.
6. Assign error kinds; open the error mix.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Marking is not credible (F-2) | Fixed rubric, recorded sample, agreement reported; never blocks release, always labelled. |
| Timer drift or double submit | Server-free monotonic timer with stored start; submit guarded by an idempotency key. |
| Paper structure is wrong but confident | Show the parsed structure for editing before the paper is created; never guess silently. |

**Effort:** 7–9 days. Assumption: `lib/ai/` transport is reused as-is, about
2,300 lines per the reuse map.

**Deliberately left broken:** tutor absent; plan still static; Insights still
empty.

---

## R-7 — Tutor and AI

**Goal.** Keys never leave the device, streaming works with the providers the
learner has, and every AI surface has a stated non-AI fallback.

**Scope**

- Key vault with WebCrypto, add, test, remove, never logged.
- Provider registry: OpenAI-compatible, Gemini; model discovery; direct CORS
  and connector paths already in `lib/ai/`.
- Streaming answers with cancel and error mapping.
- Context builder with citations to sources and questions.
- Tutor thread (single-turn in 1.0 if §10.8 cut 8 applies).
- Budgets: per-request token cap, per-day soft cap, visible spend estimate.
- Settings: provider, model, key, test, limits.

**Not in scope**

- No app credit. O-3 stays open for 1.1; the `AiClient` boundary is designed
  here so 1.1 is an implementation, not a rewrite.
- No server-side relay. Nothing in this round adds a server route.

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R7-1 | Key vault | `lib/ai/key-vault.ts` | Encrypted at rest, unlocked per session, no key in logs, tests, or the export. |
| R7-2 | Provider registry and settings UI | `lib/ai/providers/**`, `app/(workspace)/settings/**` | Add, test, switch, remove; a failed key shows the provider's message, without the key. |
| R7-3 | Streaming client with cancel and errors | `lib/ai/client.ts` | Cancel stops tokens and spend; timeout, 401, 429 and CORS each map to one sentence. |
| R7-4 | Context builder with citations | `lib/ai/context/**` | Every cited claim carries a source id; no context exceeds the budget silently. |
| R7-5 | Tutor screen and message states | `app/(workspace)/tutor/**` | Streaming, retry, citation jump, empty state, no-key state. |
| R7-6 | Budgets and spend readout | `lib/ai/budget.ts` | A cap stops the request before spend; the estimate is labelled an estimate. |
| R7-7 | Non-AI fallbacks audited on every surface | `app/(workspace)/**` | Each AI surface, with no key, shows what to do instead. |
| R7-8 | Tutor + key E2E with a mock provider | `tests/e2e/tutor.spec.ts` | Mock streams a cited answer; no key is ever in the DOM or storage in clear text. |

**Depends on.** R-6 (marking), R-4 (sources for citations).

**Exit criteria**

- A key is never present in `localStorage` in clear text, in the export, or in a
  test snapshot.
- Streaming can be cancelled in under 100 ms and stops the spend.
- With no key, tutor and practice show a working non-AI path.
- A 401 shows one clear sentence and a link to the provider, not a stack trace.
- Spend readout matches the token counts from a recorded session.

**Demo script**

1. Open Settings, add a bad key; show the provider's error without the key.
2. Add a good key; test it.
3. Open Tutor, ask a question, cancel mid-stream, retry.
4. Follow a citation into the source.
5. Remove the key; show the no-key fallback.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Key leaks into logs or crash reports | No telemetry; a grep test over the bundle and test output; the vault never stringifies. |
| Provider CORS differs by network | The existing direct/connector probe stays; the connector path is documented, not silently relayed. |
| Tutor becomes a chatbot without a job | It answers from the learner's own sources; without citations, the answer is labelled general. |

**Effort:** 5–7 days. Assumption: the 2,300-line `lib/ai/` transport is kept
with renames only.

**Deliberately left broken:** plan and planner; app credit; cross-device sync.

---

## R-8 — Plan and insights

**Goal.** A day is proposed from real data, and the 13 metrics become real
numbers with honest empty states.

**Scope**

- Planner: goal, study window, week grid, 14-day forecast, spread, deadlines,
  exam periods, blocked days, missed-day recovery.
- Today wired to the planner: session proposal with reasons, next-action
  ranking, today's blocks, done-today numbers, material pane bound to the
  current topic.
- Insights: 13 metrics, each with a definition, a number, a visual and an empty
  state.
- Metric exports and the "not enough data yet" rule.

**Not in scope**

- No coach insights (cut 3), no month view (cut 4) in 1.0.
- No chart library; charts are hand-built SVG following Part 3 §3.8.

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R8-1 | Plan builder: fit, spread, skip, blocked days | `lib/plan/**` | Pure functions with fixture tests; moving a block never changes due dates. |
| R8-2 | Next-action ranking with tie-breakers | `lib/plan/next-action.ts` | Six ordered rules from Part 6 §6.1.4, each with a test. |
| R8-3 | Plan screen: week grid and forecast | `app/(workspace)/plan/**` | Drag to move, keyboard alternative, conflict states. |
| R8-4 | Today wired to real data | `app/(workspace)/page.tsx` | Proposal states its reason; shorter/longer work; done-today is real. |
| R8-5 | Metric definitions as pure functions | `lib/insights/**` | 13 metrics, each with a formula test and a rounding rule. |
| R8-6 | Insights screen with charts and empty states | `app/(workspace)/insights/**` | Every metric renders or says why not; no chart library added. |
| R8-7 | Performance pass on a seeded library | `lib/plan/**`, `lib/insights/**` | 5,000 cards: Today under 300 ms, search under 100 ms; numbers recorded. |
| R8-8 | Plan and Insights E2E | `tests/e2e/plan.spec.ts` | A moved block survives reload; a metric matches a fixture count. |

**Depends on.** R-5 (reviews), R-6 (attempts), R-7 (key state for Today's
key-missing proposals).

**Exit criteria**

- Today's proposals use real due counts and state a reason.
- Moving a block in the plan does not change any due date.
- All 13 metrics either show a number that matches a fixture or an explicit
  "not enough data yet".
- 5,000-card performance numbers are in the evidence file.
- No chart library in `package.json`.

**Demo script**

1. Open Plan; show the week with proposal blocks and a deadline.
2. Move one block; reload; it stays moved; show due dates unchanged.
3. Open Today; show the reason sentence and real numbers.
4. Finish a short review; return; done-today changed.
5. Open Insights; show each metric and one empty state.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Plan and queue disagree (F-4) | One source of truth for due dates: FSRS. The plan only proposes. |
| Metric definitions drift from SPEC | Metric formulas live in one module with tests; Insights reads them, never re-implements. |
| Charts exceed the JS budget | Hand-built SVG, no library, lazy route chunk. |

**Effort:** 6–8 days.

**Deliberately left broken:** app credit, cross-device sync, coach insights.

---

## R-9 — Release 1.0.0

**Goal.** Ship a version that is offline-complete, installable, measured,
accessible, legal and honest about what it does not do.

**Scope**

- Offline: every route cached, review and Library writes queued, offline banner,
  conflict-free replay.
- Service worker update flow, install prompt, manifest and icons final.
- Performance: the five budgets in TEST_PLAN §9, measured on a mid-range laptop.
- Accessibility: axe on all routes, keyboard-only pass, reduced motion, screen
  reader pass on the three core journeys.
- Legal: OFL notices, NESA attribution, privacy page, licence page.
- Delete the last inherited routes and dead code; version 1.0.0.
- 1.1 scope statement for app credit (O-3), no implementation.

**Tasks, in order**

| # | Task | Files | Done when |
| --- | --- | --- | --- |
| R9-1 | Offline route coverage and write queue | `scripts/build/sw-template.mjs`, `lib/offline/**` | Airplane mode: Today, Review, Library read; a review grade queues and replays. |
| R9-2 | SW update and install flow | `components/service-worker-*.tsx` | An update is announced and applied on next visit, never mid-session. |
| R9-3 | Delete `/study`, deck routes and dead code | `app/(workspace)/**`, `lib/**` | Build route list matches Part 2; `git grep` finds no dead import. |
| R9-4 | Performance measurement on seeded data | `docs/evidence/manan-v1/R-9.md` | Five budgets measured; a miss is a named defect, not a note. |
| R9-5 | Accessibility audit and fixes | `app/**`, `components/**` | Zero critical axe violations; keyboard-only pass on the three journeys. |
| R9-6 | Legal pages and notices | `app/(workspace)/settings/**`, `public/` | OFL files shipped, NESA attribution present, privacy page states no telemetry. |
| R9-7 | Full gate run and release evidence | `docs/evidence/manan-v1/R-9.md` | Every command from §10.4 in order, with output, plus a list of what was not checked. |
| R9-8 | Version, changelog, 1.1 scope | `package.json`, `docs/plans/manan-v1/PRD.md` | 1.0.0; changelog names what is deliberately absent. |

**Depends on.** R-2 to R-8.

**Exit criteria**

- Every gate command exits 0, in order, and the output is pasted.
- Airplane mode: a full review session and a note edit complete, then sync.
- Install works on the packaged Chromium and on one phone browser; the icon and
  name are Manan.
- Five performance budgets measured and either met or recorded as defects.
- Axe: zero critical violations on all routes.
- No "NoNotes" string in the shipped bundle.
- 1.0.0 tagged locally; nothing pushed without the owner's word.

**Demo script**

1. Install the app; open Today offline.
2. Complete a review offline; reconnect; show the write replayed once.
3. Update the app; show the update notice.
4. Open Settings; show legal and privacy.
5. Show the performance numbers.
6. Show the changelog and the 1.1 scope.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Offline writes duplicate on reconnect | Idempotency keys per write; replay test with the same payload twice. |
| Last-minute perf regression | Budgets measured in R-8 and again here; the second run is the release number. |
| Legal page claims too much | Plain statements only: what the app stores, what it sends, and to whom. |

**Effort:** 5–6 days.

**Deliberately left broken:** app credit, sync, coach insights, print and
high-contrast themes — all named in the changelog and in §10.8.

---

## 10.10 What a reviewer should check

1. Do the nine rounds cover every feature in Parts 1–9, with no feature landing
   in no round?
2. Is every hard edge in §10.2 justified, and is no round started on an
   incomplete predecessor?
3. Are the exit criteria observable by a stranger with the repo, or do they rely
   on the builder's word?
4. Does the cut list in §10.8 preserve every promise in §10.4?
5. Is the effort range believable against the reuse map, and is the calendar's
   assumption explicit enough to falsify?
6. Are the R-1 carry-overs honest, and does each have an owner round?
7. Would a slip in R-4 or R-6 be detected in time by the signals in §10.7?
