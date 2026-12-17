## Part 11 — Quality, benchmarks, risks and review

Status: **plan** · Written for Manan 1.0.0 · Branch `manan/v1`

This part says how Manan is proved good, what an outside reviewer must check, and
which features are cut rather than shipped weak. It does not restate the product.
It assumes Parts 1 to 10 and `SPEC.md`.

Two words are used precisely:

- **Gate** — an automated check that exits non-zero. A gate cannot be waived.
- **Evidence** — a recorded run: command, date, machine, build, output.

A claim without evidence is a plan, not a fact. Every such line is marked
`[UNVERIFIED]` or `[TARGET]`.

### 11.1 Test strategy per layer

Eleven layers. Each has one job. When a layer starts doing another layer's job,
the test gets slow, brittle or dishonest.

| # | Layer | Tool and command | What it covers | What it must not cover | Where |
| --- | --- | --- | --- | --- | --- |
| L1 | Domain unit | `npx vitest run lib/**/*.test.ts` | Pure rules: next-action order, session arithmetic, metric definitions, topic state, time clamp, scheduler adapter | Rendering, IndexedDB, network | `lib/**/*.test.ts` |
| L2 | Data | `npx vitest run lib/db/**/*.test.ts` | Repositories, transactions, cascades, migrations, export round trip | UI state, HTTP | `lib/db/*.test.ts` with `fake-indexeddb` |
| L3 | Component | `npx vitest run 'app/**/*.test.tsx'` | Forms, editor states, error states, roles, focus, disabled logic | Whole-page layout, styling | `app/**/_components/*.test.tsx` |
| L4 | Design gate | `npm run check:contrast`, `npm run check:fonts` | Token contrast, font budget, families, licences | Visual taste | `scripts/` |
| L5 | Banned-content gate | `node scripts/check-brand.mjs` (to add) | Old brand, old database name, key patterns | Behaviour | `scripts/` |
| L6 | Journey E2E | `npm run test:e2e` | First run to first value, a full study day, reload safety, offline | Pixel layout | `tests/e2e/*.spec.ts`, dev server on `127.0.0.1:3800` |
| L7 | Production E2E | `npm run test:e2e:prod` | CSP, CSRF, service worker, headers, real build | Feature logic | `tests/e2e/production.spec.ts`, `playwright.prod.config.ts` |
| L8 | Accessibility | axe in Playwright + keyboard-only specs | Zero critical and serious violations, complete tasks with no pointer, focus order | Colour taste | `tests/e2e/a11y-keyboard.spec.ts` and a new `axe` spec |
| L9 | Performance | Scripted measurement, production build | Budgets in §11.6 | Correctness | `scripts/measure-perf.mjs` (to add) |
| L10 | Marking calibration | `npx tsx tests/marking/run.ts --yes` | Marking agreement against human marks | General model quality | `tests/marking/` |
| L11 | Manual review | Human, by checklist | Composition, feel, first-run speed, offline by pulling the network, print | Anything a gate can check | §11.5 item 10 |

Rules that hold for every layer:

1. A test asserts a number, a record or a role. "Rendered without crashing" is
   not an assertion.
2. No test reads the wall clock. Time, randomness and ids are injected.
3. No test is deleted or weakened to make a build green. A failing test is a
   product decision, not a chore.
4. A flaky test is fixed or removed with a recorded reason, never retried into
   green. `retries: 0` in `playwright.config.ts` is deliberate.
5. Playwright runs single-worker (`workers: 1`, `fullyParallel: false`) because
   the app is a single local database. Parallel browsers would race on IndexedDB.

**Reported baseline, 13 December 2026** (run in this workspace with
`npm run test:coverage`; reported, not re-run for this document):

| Fact | Value |
| --- | --- |
| Unit test files | 48 passing |
| Unit tests | 463 passing |
| Aggregate lines | 63.74% |
| Aggregate functions | 53.63% |
| Aggregate branches | 57.91% |
| Aggregate statements | 65.07% |
| Ratchet thresholds | 55 / 47 / 47 / 54 |
| Exit code | 0 |
| R-1 acceptance (Playwright, offline reload, axe, 1024 px) | **Unverified.** The spec has never run and the three manual checks were not made. |

**Skipped, not passing:** seven Playwright specs are parked as `*.r2.ts` because
they drive data surfaces that R-1 removed: `courses`, `course-workspace`,
`deck-detail`, `generation`, `ingestion`, `search`, `study`. They are not
counted as evidence. Each returns in the round named in Part 10, with its
`/dashboard` start replaced.

#### 11.1.1 Test obligations per round

A round is not done because its screens exist. It is done when the obligations
below exist and pass. A round may add tests; it may not borrow the next round's.

| Round | Must add to L1/L2 | Must add to L3 | Must add or restore to L6 | Gate change |
| --- | --- | --- | --- | --- |
| R-2 | `manan` database v1, repositories, migration fixture, export round trip | Theme control, storage warning | `portability.spec.ts` (export half) | None |
| R-3 | 24-identity seed with NESA codes and version metadata, syllabus source rule, first-run writes | First-run steps, course removal dialog | `first-run.spec.ts` (J1, J2) | Coverage rung 58 |
| R-4 | Chunk write transaction, note revisions, import validation | Editor states, ingestion progress, dropzone | `library.spec.ts` (J3–J5) | Brand gate `check-brand.mjs` |
| R-5 | FSRS adapter, queue order, session end rules | Grade buttons, empty queue, leech prompt | `review.spec.ts` (J6), `practice.spec.ts` (J7) | Coverage rung 62 |
| R-6 | Marking schema, error kinds, exam timer | Mark reveal, timer, submit guard, tutor modes | `exam.spec.ts` (J9), `tutor.spec.ts` (J10), `practice.spec.ts` (J8) | Calibration run recorded |
| R-7 | All 13 metric functions, plan move rules | Metric empty states, chart table fallback | `portability.spec.ts` (J11, J14) | Coverage rung 68 |
| R-8 | Offline queue rules, quota behaviour | Offline banners, retry | `offline.spec.ts` (J12) | axe gate, perf script |
| R-9 | None new | None new | Full suite, no skips | Release rung 75 |

### 11.2 Journeys that must pass before 1.0

Fourteen journeys. A journey is a sequence of learner actions with an asserted
end state. Each has an owner round and a spec.

| # | Journey | Steps | Asserted end state | Round | Spec |
| --- | --- | --- | --- | --- | --- |
| J1 | First run | Open `/`, pick 2 courses, accept 90 min | `/` shows Today with a real proposal; 2 course rows; no exam rows | R-3 | `first-run.spec.ts` |
| J2 | First run cancelled | Open first run, cancel at step 1 | Zero course rows written | R-3 | `first-run.spec.ts` |
| J3 | Add a PDF source | Import a 40-page PDF into a course topic | Source row, chunks written in one transaction, note anchored to page 1 | R-4 | `library.spec.ts` |
| J4 | Add a URL source | Paste a public page | Text extracted server-side, stored locally, citation jumps to paragraph | R-4 | `library.spec.ts` |
| J5 | Write a note | Type 300 words, add a heading and a formula, reload | Text intact, autosaved within 2 s, revision row exists | R-4 | `library.spec.ts` |
| J6 | Review session | Start review, grade 3 cards, exit, reopen | 3 log rows, FSRS state advanced, queue resumes | R-5 | `review.spec.ts` |
| J7 | Practice with no key | Open practice, self-mark 3 questions | Same record shape as AI marking, `markedBy: "self"` | R-5 | `practice.spec.ts` |
| J8 | Practice with a key | Mark 3 questions with a real provider | Each mark quotes the answer and names a next step | R-5 | `practice.spec.ts` |
| J9 | Exam sitting | Start a paper, reload mid-paper, submit at the end | Timer survives reload, one submission, marks recorded | R-6 | `exam.spec.ts` |
| J10 | Tutor thread | Ask two questions, switch mode, reload | Both messages keep their mode; citations resolve to stored sources | R-6 | `tutor.spec.ts` |
| J11 | Export and restore | Export JSON, delete all, import | Every table matches by id; keys absent; bad file changes nothing | R-7 | `portability.spec.ts` |
| J12 | Offline day | Visit online, go offline, open all nine routes, review | All routes load; review works; AI actions explain why they are off | R-8 | `offline.spec.ts` |
| J13 | Theme change | Choose Dark, reload; choose System, change OS | No flash; stored choice wins; system follows the OS both ways | R-2 | `r1-shell.spec.ts`, `settings.spec.ts` |
| J14 | Delete all data | Delete all, reload, open every route | No learner content readable; first run returns | R-7 | `portability.spec.ts` |

J1 to J12 are release gates. J13 and J14 are gates from their rounds onward.

### 11.3 Fixtures and golden data

| Fixture | Size and content | Rule |
| --- | --- | --- |
| FSRS golden | Fixed deck, fixed grades, expected `due` and `stability` per card, pinned to `ts-fsrs` 5.4.1 | A change to the library or its parameters changes this file in the same commit and needs a decision entry. Never update a snapshot to make a change pass. |
| Marking set | 24 questions: 6 multiple choice, 10 short answer, 8 extended; 2–3 learner answers each; human criterion marks | Every question, stimulus, model answer and learner answer is written by us. No NESA text, no past-paper text, no school paper, no real learner text. A fixture-rights check asserts that no NESA sentence or past-paper excerpt is present. At least one per error kind and one per course family. |
| PDF set | Three synthetic PDFs (text, scanned-image, 40 pages) and one real public paper | Synthetic files are generated by a script, committed, under 1 MB each. The real paper is public and licence-checked. |
| Syllabus seed | 24 course identities, 23 selectable courses and 30 seeded syllabus versions: 21 current, 7 superseded, 2 future. Every seeded version carries `implementationYear`, `firstHscYear`, `lastHscYear`, `sourceUrl`, `checkedAt` and `status` | No NESA body text. Enterprise Computing and Software Engineering have separate version records. The shared documents are English Extension 1/2 and Mathematics Standard 1/2, on both the 2024 and the 2017 sets. The 2017 English and Mathematics set is `superseded`; Engineering Studies 2026 and Graphics 2026 are `future`. The seed test asserts the counts, the status split and that no row lacks a source URL or checked date. |
| Export files | v1 valid, v1 with one invalid record, v2 from the future | Invalid and future files must change nothing and name the problem. |
| Theme and key states | Preloaded `manan-theme` values; a fake key vault | Keys in fixtures are obviously fake (`sk-test-…`) and the banned-pattern gate must ignore the fixture folder. |

Rules:

1. Fixtures are committed, small, and deterministic. No fixture depends on
   network, time or locale.
2. No personal data, no school, no student name, no real API key. A fixture with
   a key-shaped string is a defect.
3. A fixture that encodes a product rule names the requirement it protects in a
   comment, for example `// [8.4] next-action order`.
4. Golden files are read-only to feature work. Changing one is a decision, and
   the reason goes in the commit body.

### 11.4 Coverage policy and the ratchet

Coverage is a diagnostic, not a goal. The plan forbids a percentage target for a
feature and requires a floor for the repository.

- The measured set is `lib/**` and `app/**/_components/**`
  (`vitest.config.ts`). Routes and pages join only as they gain tests, so the
  number stays honest instead of being diluted by untested JSX.
- Thresholds sit just below the measured baseline and never fall:
  **lines 55, functions 47, branches 47, statements 54**.
- New code arrives with its tests in the same change. A change that lowers any
  figure is rejected at review even if the threshold still passes.
- Exclusions are named in `vitest.config.ts` with a reason. A broad exclude
  pattern is a defect.
- Coverage of a pure rule must be 100%. A branch in `lib/study`, `lib/fsrs` or a
  metric function that no test reaches is either dead code or a missing case.

`[PROPOSED]` ladder, raised only after the round's tests land and the measured
figure is above the new floor:

| Round | Lines | Functions | Branches | Statements |
| --- | --- | --- | --- | --- |
| R-1 (current) | 55 | 47 | 47 | 54 |
| R-3 | 58 | 50 | 50 | 57 |
| R-5 | 62 | 54 | 54 | 61 |
| R-7 | 68 | 60 | 60 | 67 |
| R-8 (release) | 75 | 68 | 68 | 74 |

A round that cannot reach its rung ships at the old rung and records why. It
does not lower one.

### 11.5 Release checklist

Run in this order, from a clean tree, on the release commit. Each command must
exit 0. Do not pipe into `head` or `tail`; the exit status is the check.

| # | Command | Expected |
| --- | --- | --- |
| 1 | `git status --porcelain` | Empty output |
| 2 | `npm ci` | `added N packages`, exit 0 |
| 3 | `npm run typecheck` | Exit 0, no output |
| 4 | `npm run lint` | Exit 0, no warnings above the configured level |
| 5 | `npm run check:contrast` | `OK — all pairings meet target`, light `#faf4e8`, dark `#15171b` |
| 6 | `npm run check:fonts` | Four families, total under `225280 B`, exit 0 |
| 7 | `npm run test` | All tests pass, 0 skipped in the release set |
| 8 | `npm run test:coverage` | All thresholds pass, exit 0 |
| 9 | `npm run build` | Exit 0, service worker generated |
| 10 | `npm run test:e2e` | All specs pass, 0 skipped |
| 11 | `npm run test:e2e:prod` | All specs pass against the production build |
| 12 | Manual pass | §11.5.1 below, recorded with a date and an observer |
| 13 | Docs | `docs/plans/manan-v1/PRD.md`, `TEST_PLAN.md` and `DECISIONS.md` match the build |
| 14 | Tag | `1.0.0` on the release commit, only after 1–13 |

#### 11.5.1 Manual pass (15 minutes)

1. First run on a fresh profile, stopwatch: under 60 s to a real Today.
2. Pull the network cable, reload every route, start a review. Nothing hangs.
3. Change theme to Dark, reload, look for a white flash. None.
4. 200% zoom at 1280 px: every control reachable, no clipped text.
5. Keyboard only: first run, one review, one question, one paper submit.
6. Print `Insights` and one note: readable, no black blocks.
7. Resize to 390 px: no horizontal scroll, mobile bar never covers content.
8. Open two tabs, write in both, reload: no lost row, no duplicate.
9. Clear storage mid-session: the app says data will not persist and keeps going.
10. Read every visible string once. No old brand, no placeholder, no lorem.

#### 11.5.2 Release record

Every release writes one block into `docs/plans/manan-v1/BENCHMARKS.md`. No block, no
release.

```
version:      1.0.0
commit:       <sha>
date:         <YYYY-MM-DD>
machine:      <cpu> / <ram> / <os> / <browser>
commands:     typecheck, lint, contrast, fonts, test, coverage, build, e2e, prod-e2e
coverage:     lines / functions / branches / statements
fonts:        <bytes> / 225280
budgets:      B1 <kb>  B2 <s>  B3 <ms>  B4 <ms>  B5 <s>
calibration:  <pass %> on <n> criterion marks, model <id>, prompt <v>
manual pass:  <observer>, 15 minutes, items 1-10
known cuts:   <feature>: <reason>
```

### 11.6 Benchmarks against Lumen

The competitor claim is settled by numbers, not adjectives. `[VERIFY]` marks a
Lumen figure nobody on this project has measured.

Protocol:

1. One machine, one build, cold cache, production output, 4× CPU throttle for
   the interaction rows.
2. Three runs per row. Report the median and the worst.
3. Record machine, OS, browser version, commit hash and date in
   `docs/plans/manan-v1/BENCHMARKS.md`.
4. Lumen is measured the same way, on the same machine, in the same session. If
   that is impossible, the row is marked `[VERIFY]` and no public claim uses it.
5. No public comparison before a recorded run exists. A claim in marketing
   without a row in `BENCHMARKS.md` is removed, not softened.

| # | Metric | Method | Manan budget | Lumen | Status |
| --- | --- | --- | --- | --- | --- |
| B1 | `/` first load JS | Build output, gzipped | ≤ 200 KB | `[VERIFY]` | `[TARGET]` |
| B2 | Today interactive | Lighthouse/Playwright trace, 4× CPU, throttled 4G | ≤ 2.5 s | `[VERIFY]` | `[TARGET]` |
| B3 | Open 5,000 cards, render Today | Seeded profile, trace | ≤ 300 ms | `[VERIFY]` | `[TARGET]` |
| B4 | Search 1,000 notes | Seeded profile, keystroke to first result | ≤ 100 ms | `[VERIFY]` | `[TARGET]` |
| B5 | PDF text extraction, 40 pages | Worker timing | ≤ 5 s, no main-thread block > 50 ms | `[VERIFY]` | `[TARGET]` |
| B6 | Time to first value | Stopwatch, fresh profile, 3 runs | ≤ 60 s median | `[VERIFY]` | `[TARGET]` |
| B7 | Offline cold open | Offline, reload `/` | ≤ 1.5 s to interactive | `[VERIFY]` | `[TARGET]` |
| B8 | Marking latency | Key to first token, provider-dependent | ≤ 3 s to first token | `[VERIFY]` | `[TARGET]` |
| B9 | Bundle, fonts | `check:fonts` | ≤ 220 KB | `[VERIFY]` | Measured: 106,772 B |
| B10 | Contrast of body text | `check:contrast` | ≥ 4.5:1 | `[VERIFY]` | Measured: 15.67:1 ink on paper |
| B11 | Cost of a full HSC day with AI off | Count of provider calls | 0 | `[VERIFY]` | By design |
| B12 | Data leaving the device | Network log of a study day | Only the learner's chosen provider | `[VERIFY]` | By design |

What we will not claim, ever:

- "Faster than Lumen" without B1–B7 on record.
- "More accurate marking" without §11.6.1 calibration.
- "Best" anything. Superlatives are not measurements.
- A number copied from a vendor page. Only our run counts.

#### 11.6.1 Marking agreement

The calibration run in `TEST_PLAN.md` §6 is the only evidence for marking
quality. Pass: 80% of criterion marks within ±1, no question below 50%. The
record lives in `tests/marking/RESULTS.md` with model, prompt version and date.
The interface says "estimate" because this proves a floor, not accuracy on unseen
questions.

#### 11.6.2 Measurement record

Each row of the B table is one record. A record without a machine and a date is
not evidence, and the related claim leaves the copy.

| Field | Rule |
| --- | --- |
| Metric | Must match a B row or be added as a B row first |
| Value | Median of three runs, plus the worst run |
| Machine | CPU model, RAM, OS, browser version |
| Build | Commit sha, production build, cold cache |
| Method | Command or script path, so anyone can repeat it |
| Lumen value | Same method, same session, or `[VERIFY]` and no public claim |
| Date | ISO date |

### 11.7 Reviewer scoring rubric

An external reviewer scores seven dimensions from 1 to 5. Half points allowed.
The reviewer reads `PRD.md`, the code, and runs the checklist in §11.8.

| Dimension | 5 means | 3 means | 1 means |
| --- | --- | --- | --- |
| Spec fidelity | Every requirement in `SPEC.md` maps to shipped behaviour or a recorded cut; the PRD does not contradict the SPEC | Most areas work; two or three requirements are silently missing | The build follows the PRD's mood, not its requirements |
| Design | Tokens, type scale and motion read as one system; every state designed; nothing looks templated | Mostly consistent; some screens borrow stock patterns | Screens disagree with each other; fonts or colours drift |
| Correctness | Rules live in tested pure functions; edge cases named; no data loss path found in an hour of trying | Happy paths correct; edge cases thin | A normal action loses or corrupts data |
| Accessibility | WCAG 2.2 AA met and shown; keyboard-only journeys pass; reduced motion honoured | Some roles or focus problems | Unusable by keyboard or screen reader |
| Performance | Every budget in §11.6 met with a recorded run | Budgets met on the developer machine only | Budgets missed without a number |
| Data safety | Export/restore round trip proven; delete-all proven; no key on disk; migrations tested | Round trip works; corner cases untested | Export or delete can lose data |
| Honesty | Every claim traceable to a run or a requirement; limits stated where the learner sees them | Most claims fair; one overstated | Marketing claims the build cannot support |

Release bands:

- **≥ 4.3 weighted** — ship.
- **3.5 to 4.2** — revise named items, re-score. No new features.
- **< 3.5** — do not ship. Return to the lowest-scoring dimension first.

Weights: spec fidelity 25%, correctness 20%, data safety 15%, design 15%,
accessibility 10%, performance 10%, honesty 5%.

### 11.8 Reviewer checklist (30 questions)

Answer yes or no. A "no" is a finding with a file and a line.

**Spec and scope**

1. Does every `SPEC.md` requirement have shipped behaviour or a recorded cut?
2. Are the nine areas reachable, and is Review a flow rather than a rail item?
3. Is there a working non-AI path for every AI feature?
4. Does the PRD avoid contradicting `DECISIONS.md`?
5. Are R-1 assumptions still true, or does the PRD say what replaced them?

**Design**

6. Does every screen use only token colours, type steps and motion tokens?
7. Is light the default, with dark as a full second theme?
8. Are all states designed: empty, first-run, loading, partial, error, offline,
   quota-full, key-missing?
9. Does the type scale hold at 390, 1024 and 1440 px with no clipped text?
10. Is the wordmark correct in Devanagari, with the Tiro face loaded?

**Correctness**

11. Do all rules live in pure functions with tests?
12. Can any normal action lose data? Try reload, back, two tabs, quota full.
13. Is every multi-row write one transaction?
14. Does deleting a course ask before removing dependent records?
15. Does the timer survive a reload mid-paper?

**Data**

16. Is the database named `manan`, with no read of the old database?
17. Is a migration tested with a v1 fixture, keeping every row?
18. Does export then restore reproduce every table by id?
19. Does a bad export file change nothing and name the record?
20. Is no provider key stored in IndexedDB or an export?

**Accessibility**

21. Does axe report zero critical and serious violations on all nine routes?
22. Can first run, review, one question and one submission be done with keys only?
23. Does every chart expose the same numbers as a table?
24. Does `prefers-reduced-motion` leave no transition longer than one frame?
25. At 200% zoom, is every control reachable?

**Performance and honesty**

26. Is each §11.6 budget met with a recorded run?
27. Does any public claim lack a measured row in `BENCHMARKS.md`?
28. Is marking labelled an estimate wherever a mark appears?
29. Is the calibration result on record, with model and prompt version?
30. Does the app work offline after one visit, verified by going offline?

### 11.9 Risk register

| # | Risk | Likelihood | Impact | Early signal | Mitigation | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| K1 | Marking below the 80% bar, so AI marking cannot ship | Medium | High | Calibration run below 75% on the first set | Ship self-marking as the 1.0 default; AI marking behind a labelled beta flag | Agent + owner |
| K2 | Syllabus data wrong or stale for a 2027 course | Medium | High | A row without a checked date; a NESA update | Source URL and `checkedAt` on every row; a review date; import is optional | Owner |
| K3 | IndexedDB eviction on a school laptop destroys a term of notes | Low | Critical | Quota warnings; storage not persisted | Persistence request, quota display, export reminder, low-space mode | Agent |
| K4 | One bad migration bricks the database | Low | Critical | Migration test failing on a fixture | Versioned fixtures, upgrade-only, recovery path in `DATA_MODEL.md` | Agent |
| K5 | Scope creep turns nine areas into twenty screens | High | Medium | A new route not in Part 2 | `DECISIONS.md` entry required for a new route | Owner |
| K6 | Font or motion token drift after R-1 | Medium | Medium | A hardcoded duration or hex in review | Gates in CI; review checklist item 6 | Agent |
| K7 | Service worker serves stale shell after a deploy | Medium | High | Two versions reported by the update banner | Cache name bump per build; manual reload; update test | Agent |
| K8 | AI cost surprises a learner on a metered key | Medium | Medium | Provider error 429; long threads | Per-session budget, visible token use, cancel | Agent |
| K9 | Offline is claimed but a route fails offline | Medium | High | J12 fails | Precache the nine routes; offline test every round | Agent |
| K10 | Accessibility regressions as areas land | High | Medium | axe count rises | axe gate per round, keyboard journey each round | Agent |
| K11 | Performance falls as the editor and charts land | Medium | Medium | B2 or B4 miss | Budgets in CI, no chart library, worker for PDF | Agent |
| K12 | Copyright claim over NESA text | Low | High | A syllabus body string in the seed or a fixture | Banned-content gate; own words only; link out | Owner |
| K13 | Key leak through an export, log or error message | Low | Critical | A key-shaped string in a test artifact | Key vault design; banned-pattern gate; redaction in errors | Agent |
| K14 | Shared-device privacy: next learner reads notes | Medium | High | Delete-all not used; no lock | One-action delete, no autofill of names, clear copy | Owner |
| K15 | Reviewer cannot reproduce a claim | Medium | Medium | A budget without a machine or date | Evidence block in every record; `BENCHMARKS.md` | Agent |

### 11.10 Open questions for the owner

Each needs an answer before the named round. Each has a recommendation.

| # | Question | Recommendation | Needed by |
| --- | --- | --- | --- |
| Q1 | Does 1.0 ship AI marking at all if calibration stays under 80%? | Ship self-marking; AI marking labelled beta, off by default | R-6 |
| Q2 | Is the 23-course seed limited to NSW 2026, or does it carry 2027 rows? | One version per course, `checkedAt` visible, 2027 as a data update | R-3 |
| Q3 | Do parents get any view, or is a PDF summary enough? | Learner-initiated PDF only, no login | R-8 |
| Q4 | Is `Lumen` allowed in public comparison copy? | Yes, but only with a `BENCHMARKS.md` row per claim | R-9 |
| Q5 | Which theme is the default on a device set to dark? | Light on first open (A-05); follow system after the learner chooses | Done (D-01) |
| Q6 | Is image import in notes a 1.0 feature? | Yes, one image per note, 1600 px cap, no camera | R-4 |
| Q7 | Does the app ask for storage persistence on first run? | Yes, once, with a plain sentence | R-2 |
| Q8 | Is sync in 1.1, or 2.0? | 2.0. 1.1 ships app credit only | R-9 |
| Q9 | What is the maximum PDF size accepted? | 50 MB and 500 pages, refused with a number | R-4 |
| Q10 | Do we keep the old `/study` route during 1.0? | No; replace with review in R-5, delete the route | R-5 |

### 11.11 Kill criteria

A feature is cut, not degraded. A half-built feature is a defect with a
friendly face.

Rules:

1. **Cut before the round ends.** If a feature cannot meet its acceptance list by
   the round's exit date, it leaves the round and is re-planned. It does not
   ship behind an empty state that promises it.
2. **No silent fallback.** If AI marking is cut, the interface says marks come
   from self-marking. It never shows a fake AI mark.
3. **No placeholder data in a release build.** A sample block exists only on
   Today in R-1 and is removed when real data lands.
4. **No unmeasured performance claim.** A feature that misses a budget twice is
   cut or re-scoped, not excused.
5. **A failed gate blocks the round, not the release.** A round exits when its
   gates pass. A release waits for all rounds.

Per-feature triggers:

| Feature | Kill trigger | What ships instead |
| --- | --- | --- |
| AI marking | Calibration below 80% after one prompt iteration | Self-marking only, labelled |
| Tutor | Citations cannot resolve to a stored source | Tutor shows the source text and asks the learner to answer |
| Note images | Storage growth above the quota warning in a normal week | Text and maths only |
| Plan drag | A moved block changes a due date | Read-only plan with a "why" explanation |
| Sync (later) | Any conflict that loses a record | Export and file-based transfer |
| Charts | Any metric without a table equivalent | Numbers and sparkline-free tables |
| Search | B4 missed at 1,000 notes | Filter and sort by course, no full-text |
| Offline | Any of the nine routes fails offline | Online-only build, clearly labelled |

### 11.12 Document map

Read the right source first. This table exists so a reviewer never judges the
PRD against a document it defers to.

| Question | Source |
| --- | --- |
| What are we building and why? | `docs/plans/manan-v1/SPEC.md`, then `prd/01-vision.md` |
| What does a screen contain? | `prd/02-ia.md`, `prd/06-study.md`, `prd/07-assess.md`, `prd/08-insights-settings.md` |
| What does it look like? | `app/globals.css`, `prd/03-design.md` |
| How does it move? | `lib/motion.ts`, `prd/04-motion.md` |
| How is data stored and moved? | `docs/plans/manan-v1/DATA_MODEL.md`, `prd/05-data.md` |
| What is decided, and why? | `docs/plans/manan-v1/DECISIONS.md` |
| How does it run without a server? | `prd/09-platform.md` |
| In what order is it built? | `prd/10-phases.md` |
| How is it proved? | `docs/plans/manan-v1/TEST_PLAN.md`, this part |
| What was audited and fixed? | `docs/plans/manan-v1/REVIEW.md` |
| What does the build reuse? | `docs/plans/manan-v1/ARCHITECTURE.md` §15 |
| Which tools built it? | `docs/plans/manan-v1/ARCHITECTURE.md` §16, `SPEC.md` §21 |
| What is true right now? | `git log`, the gates' own output, `BENCHMARKS.md` |

Precedence when two documents disagree, highest first:

1. `SPEC.md` requirements and `DECISIONS.md` (owner-approved).
2. `PRD.md` parts, which expand but never overrule 1.
3. `DATA_MODEL.md`, `TEST_PLAN.md`, `ARCHITECTURE.md`.
4. This part's targets and ladders.

A disagreement is a defect. It is fixed in the higher document, or the lower one
is marked `[PROPOSED]` until the owner decides.

### 11.13 Defect triage and the bug bar

Severity decides when a fix lands, not who is loudest.

| Severity | Definition | Examples | Action |
| --- | --- | --- | --- |
| S1 | Data loss, key leak, or the app cannot start | Reload loses a note; export writes a key; blank screen after update | Stop the round. Fix before any new work |
| S2 | A core journey is blocked or a mark is wrong | Exam timer resets; marking quotes nothing; offline route 404 | Fix inside the round. No release with one open |
| S3 | A state is missing, mislabelled or unreachable | Empty state missing; wrong error copy; focus lost after modal | Fix before the round's exit, or cut the feature |
| S4 | Polish | Spacing off by a token; icon misaligned; copy slightly cold | Batch into the round's last day |

Rules:

1. Every fixed bug gets a regression test, named for the bug, in the layer that
   can see it. A fix without a test is a promise, not a repair.
2. A bug found by a gate is fixed at the cause, never by changing the gate.
3. A bug in a document is triaged like code: S2 if it would mislead the build.
4. A reviewer's "no" in §11.8 becomes a finding with a severity before it
   becomes a task.
5. A known defect ships only if it is written in the release record under
   `known cuts`, with the learner-facing effect in one sentence.

Bug bar for 1.0: zero S1, zero S2, no S3 that hides a promised feature, and no
S4 in the nine navigation surfaces. A feature with three or more S3 defects is
cut under §11.11 rather than patched.
