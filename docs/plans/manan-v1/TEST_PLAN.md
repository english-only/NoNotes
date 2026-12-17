# Manan — Test Plan

Status: **plan only**

This document says how each requirement is checked and what must pass before a
release. It follows `SPEC.md` numbering.

## 1. Principles

1. Test the rule, not the widget. Every product rule lives in a pure function
   and is tested there first.
2. A check that can pass with the wrong data is not a check. Assert the number,
   not that something rendered.
3. No test is removed to make a build green.
4. Determinism: no test reads the wall clock. Time is injected.
5. The gates that protect the design system (contrast, fonts) are scripts, not
   reviews.

## 2. Layers

| Layer | Tool | What it covers | Where |
| --- | --- | --- | --- |
| Unit | Vitest | domain rules, metrics, scheduler adapter, time clamp | `lib/**/*.test.ts` |
| Data | Vitest + `fake-indexeddb` | repositories, transactions, migrations, export round trip | `lib/db/*.test.ts` |
| Component | Testing Library | forms, editor states, error states, a11y roles | `components/**/*.test.tsx` |
| Gate scripts | Node | contrast, fonts, banned strings | `scripts/` |
| End-to-end | Playwright | first run, a full study day, offline, reload safety | `tests/e2e/` |
| Calibration | Vitest + real provider | marking accuracy | `tests/marking/` |

Command order for a release candidate:

```
npm run typecheck
npm run lint
npm run check:contrast
npm run check:fonts
npm run test
npm run build
npm run test:e2e
```

Each must exit 0. A piped command keeps its exit status; no `| tail` that hides
a failure.

## 3. Design-system gates

### 3.1 Contrast — `npm run check:contrast`

- Parses `:root` (light) and `.dark` (dark) from `app/globals.css`.
- Fails on any non-informational pairing below target: 4.5:1 for text, 3:1 for
  the focus ring.
- Must include, at minimum: ink on paper, ink-soft on paper, indigo on paper,
  indigo on cream, saffron-ink on cream, each semantic colour on paper and
  cream, focus ring against paper, and primary-foreground on indigo.

Added checks for Manan:

- [3.1.1] `--saffron` on `--cream` is measured and **must be reported**, not
  silently pass. It is 4.17:1, below text target, and is allowed only because it
  is not a text pairing. If a view uses it for text, that is a bug the gate
  cannot see; the component test must assert the token.
- [3.1.2] The identity section prints the paper hex and the ink hex, and they
  must match `viewport.themeColor` and `manifest.json`.
- [3.1.3] A failure message names the token pair and the measured ratio.

### 3.2 Fonts — `npm run check:fonts`

Extend the existing script (currently it only rejects `next/font/google`):

- [3.2.1] Fails on any `next/font/google` import.
- [3.2.2] Fails if a `localFont` family is not in the allowed list
  (Fraunces, Public Sans, JetBrains Mono, Tiro Devanagari Hindi).
- [3.2.3] Fails if `styles/fonts` totals more than **220 KB** of WOFF2.
- [3.2.4] Fails if a family has no matching OFL licence file beside it.
- [3.2.5] Prints the byte total, so drift is visible.

### 3.3 Banned strings

- [3.3.1] No "NoNotes" in `app/`, `components/`, `lib/`, `public/`, or route
  metadata, except in a history note that names the successor relationship.
- [3.3.2] No `nonotes` database name, storage key or event name in new code.
- [3.3.3] No provider key pattern (`sk-`, `AIza`) in the repository, in an
  export, or in a snapshot.

### 3.4 Build tools stay out of the bundle

- [3.4.1] No MCP client, server URL or tool token in `app/`, `components/`,
  `lib/`, `public/` or `.next/static/`. [SPEC 21.8]
- [3.4.2] `npm run build` passes with every MCP server disconnected. The build
  never fetches a tool at build time.
- [3.4.3] No environment variable names a tool. The only secret the build
  knows is the learner's own provider key, and it is never `NEXT_PUBLIC_*`.
- [3.4.4] Renaming the CSRF cookie touches `lib/security/constants.ts`,
  `proxy.ts` and `lib/ingestion/url-extractor.ts` in one commit. A missed
  rename fails `npm run build` or the extract-url route test, not just review.

## 4. Requirement coverage

| Requirement | Check | Layer |
| --- | --- | --- |
| [1.2] no account, no paywall | e2e: fresh profile reaches Today with no network | e2e |
| [1.4] non-AI path exists | component: each AI feature renders its manual path with no key | component |
| [2.1] no `nonotes` read | unit: database opened is `manan`; grep gate 3.3.2 | unit + gate |
| [3.3] shared device | manual: delete-all leaves no readable learner content | manual |
| [5.2] contrast | gate 3.1 | script |
| [5.5] self-hosted fonts | gate 3.2 | script |
| [5.7] 220 KB budget | gate 3.2.3 | script |
| [5.12] focus visible | component: focus ring on every interactive role | component |
| [6.3] reload safety | e2e: reload on each of nine routes keeps the view | e2e |
| [7.2] cancel first run writes nothing | unit: repository call count is zero | unit |
| [7.4] under 60 s to Today | manual stopwatch, 3 runs, median | manual |
| [8.3] session proposal inputs | unit: goal + studied + due → proposal | unit |
| [8.4] next-action order | unit: table of 6 cases, exact order | unit |
| [8.9] Today offline | e2e: offline context, Today loads, proposals labelled | e2e |
| [9.4] course removal keeps records | unit: remove with keep, notes still present | unit |
| [10.7] image downscale | unit: 4000×3000 → long edge ≤1600 | unit |
| [10.8] 20 revisions | unit: 21 saves → 20 rows, oldest gone | unit |
| [10.10] no overwrite on import | unit: same name twice → two rows, suffixed | unit |
| [10.12] URL import exposure | unit: the route receives no cookie, no `Authorization` header and no learner field; the response is text plus the final URL | unit |
| [10.13] URL import retention | unit + grep: no database write, no cache, no temp file; no log line holds the URL, the body or the IP | unit |
| [10.14] URL import request restrictions | unit: POST, a request body, credentials in the URL, port other than 80/443, bad CSRF, 2 MB+ body and a disallowed content type are refused | unit |
| [10.15] URL import SSRF | unit: private IPv4 and IPv6, `169.254.169.254`, a redirect to a private address, a changed DNS answer and an address literal are refused | unit |
| [10.16] URL import disclosure | component: the import screen states that the page host sees the request and the learner's IP | component |
| [11.5] marking quotes the answer | unit: schema rejects a response with no quote | unit |
| [11.7] self-mark path | component: no key → criteria form, same record shape | component |
| [11.8] six error kinds | unit: closed union, unknown value rejected by Zod | unit |
| [12.1] fixed scheduler params | unit: constants asserted; no implicit defaults | unit |
| [12.4] exit keeps ratings | e2e: rate 3, exit, reopen, 3 logs present | e2e |
| [13.2] submit at end only | component: no per-question submit control | component |
| [13.5] timer survives reload | e2e: reload mid-paper, remaining time unchanged | e2e |
| [14.2] mode switch in a thread | component: switch mid-thread, both messages keep their mode | component |
| [14.5] tutor without key | component: shows material and question, no fake answer | component |
| [15.3] skip asks destination | component: skip opens three choices, block not deleted | component |
| [15.5] plan never reschedules | unit: move a block, `cards.dueAt` unchanged | unit |
| [16.1] exactly 13 metrics | unit: registry length is 13 | unit |
| [16.5] small samples | unit: 4 points → "not enough data" | unit |
| [17.5] time studied rule | unit: 120 s idle, navigate, 3 h cap, each ends the session | unit |
| [17.6] clock change | unit: backwards clock → 0 or 1 minute, never negative | unit |
| [18.3] no key on disk | unit + gate: database and export contain no key | unit |
| [18.4] direct provider call | unit: no same-origin fetch in the client | unit |
| [18.9] calibration | §6 below | calibration |
| [19.1] counts and status split | unit: catalogue has 24 identities, 23 selectable and 30 seeded versions, split 21 `current` / 7 `superseded` / 2 `future`; the default picker offers no `future` row and no `superseded` row appears outside "Previous syllabus" | unit |
| [19.1c] cohort to version | unit: HSC 2026 resolves English and Mathematics to the 2017 documents, HSC 2027 to the 2024 documents, and HSC 2029 Engineering Studies to the 2026 document | unit |
| [19.2] implementation vs first HSC | unit: every seeded row has `implementationYear` and `firstHscYear`; English 2024 is 2026/2027 and Enterprise Computing 2022 is 2024/2025, so one value is never copied into the other field | unit |
| [19.2a] separate computing records | unit: Enterprise Computing and Software Engineering resolve to two different `syllabusVersions` rows; English Extension 1 and 2 share one; Mathematics Standard 1 and 2 share one | unit |
| [19.3] source and date on every row | unit: no row without `sourceUrl` and `checkedAt` | unit |
| [19.5] no NESA text shipped | manual + grep: no syllabus body text in `public/` or seed | manual |

## 5. Data tests

1. **Transaction atomicity.** A course write that fails on its third topic
   leaves no course. Simulate by throwing in the third insert.
2. **Rating atomicity.** If the log write fails, `fsrs` is unchanged.
3. **Migration.** A v1 fixture with one row per table opens at v2 and every row
   is still readable, with new fields at their defaults.
4. **Export round trip.** Export, wipe, restore; compare every table by id,
   ignoring `updatedAt`. Blobs compare by byte size and hash.
5. **Bad export.** A JSON file with one invalid record changes nothing and
   names the record.
6. **Orphan report.** A card pointing at a missing course is reported, not
   deleted.
7. **Unique link.** Inserting the same `courseId` + `syllabusVersionId` twice
   fails at the database, not only in validation.
8. **Shared syllabus.** Two courses, one version: mark a point in course A, and
   course B's syllabus completion is unchanged.

## 6. Marking calibration

The quality bar for SPEC [18.9].

**Set.** 24 questions in `tests/marking/`, each with: course, type, marks,
criteria, a model answer, and 2–3 learner answers with an agreed criterion mark
from a human. Coverage: 6 multiple choice, 10 short answer, 8 extended
response; at least one per error kind; at least one each from the English,
Mathematics, Science, HSIE and Technology families.

**Rights.** Every question, stimulus, mark and model answer in `tests/marking/`
is written by us. The set contains no NESA syllabus text, no past-paper text
and no school paper. A past-paper question may be paraphrased into a new
question in new words, never copied. `tests/marking/BRIEF.md` holds, for each
question, the sentence that proves it is original and the name of the person
who signed it.

**Rights check.** A gate greps `tests/marking/` for a quoted passage longer
than 12 words and for NESA's outcome phrasing ("students develop knowledge and
understanding of"), and fails on a match. A human reads every fixture and signs
`tests/marking/BRIEF.md`. A fixture without a source note and a signature is a
defect, not a test.

**Run.** For each answer: call the marking prompt, parse with Zod, compare each
criterion mark with the agreed mark. Count a criterion as passing when
`|awarded − agreed| ≤ 1`.

**Pass.** At least **80%** of all criterion marks pass. A per-question result
below 50% fails the run even if the total passes, because one systematically
mis-marked question type is worse than scattered error.

**Record.** `tests/marking/RESULTS.md` holds: date, model id, prompt version,
total pass rate, per-question table, and every answer that failed with the
reason. A prompt or model change requires a new row.

**Cost control.** Calibration uses the developer's key. A full run is 24 calls
plus retries; the script must print the number of calls before it starts and
refuse to run without `--yes`.

**What it does not prove.** It does not prove the app is accurate on unseen
questions. It sets a floor and catches regressions. The interface says
"estimate" for that reason.

## 7. Accessibility

- [7.1] Automated: axe on each of the nine routes, zero critical or serious
  violations. A known exception requires a comment and an owner.
- [7.2] Keyboard: complete first run, review a card, answer a question, and
  submit a paper with no pointer. Recorded as a Playwright test with keyboard
  input only.
- [7.3] Charts: every chart exposes a table with the same numbers.
- [7.4] Live regions: save state, mark result, and timer minute do not announce
  more than once per change.
- [7.5] Reduced motion: `prefers-reduced-motion: reduce` leaves no transition
  longer than one frame.
- [7.6] Zoom: 200% on a 1280 px viewport keeps every control reachable and cuts
  no text.

## 8. Offline and failure

- [8.1] First visit online, then offline: all nine routes load, Today proposes
  review and reading, AI actions explain why they are unavailable.
- [8.2] Offline marking attempt: answer text is kept, retry offered, no data
  lost.
- [8.3] Quota exceeded: the write fails with a clear message and the answer is
  copied to a text area the learner can save.
- [8.4] Service worker update: banner appears, reload is manual, an in-progress
  answer is not lost.
- [8.5] Storage disabled (private mode): the app says data will not persist and
  keeps working for the session.

## 9. Performance

Measured once per release on a mid-range laptop, cold cache, production build.

| Check | Budget |
| --- | --- |
| `/` first load JS | ≤ 200 KB gzipped |
| Today interactive | ≤ 2.5 s on a throttled 4G profile |
| Open 5,000 cards, render Today | ≤ 300 ms |
| Search 1,000 notes | ≤ 100 ms |
| PDF, 40 pages, text extraction | ≤ 5 s, in a worker, no main-thread block over 50 ms |

A miss is a defect with a number, not an opinion.

## 10. R-1 acceptance (shell only) — planned, not yet verified

R-1 is the first build round (see `DECISIONS.md`). It has no data features, so
its tests are narrow. This section is the acceptance target, not evidence. The
status table records what has actually run.

1. Typecheck, lint, contrast, fonts, build all exit 0.
2. Nine routes render at 1440, 1024 and 390 px with no horizontal scroll.
3. Light is the default; dark is reachable; both measured.
4. `manan-theme` drives the theme; `nonotes-theme` is ignored.
5. Font gate passes with real files and reports a total under 220 KB.
6. No "NoNotes" in the shell or metadata.
7. The dev server starts on `127.0.0.1`; Today loads after one visit offline.
8. Axe: zero critical violations on all nine routes.

| Gate | Ran? | Result on 13 December 2026 |
| --- | --- | --- |
| `npm run typecheck` | yes | pass, exit 0 |
| `npm run lint` | yes | pass, exit 0 |
| `npm run check:contrast` | yes | pass, exit 0 |
| `npm run check:fonts` | yes | pass, 106,772 B of 220 KB |
| `npm run build` | yes | pass, exit 0 |
| `npm run test` | yes | 463 passed |
| `npm run test:e2e` (`tests/e2e/r1-shell.spec.ts`) | no | never run |
| Offline reload after one visit | no | not verified |
| Axe on nine routes | no | not run |
| 1024 px render | no | not verified |
| R-1 commit | no | working tree uncommitted |

R-1 is therefore implemented, not verified. Do not call it green or shipped
until the four unrun checks pass and the round is committed.

## 11. Not in this plan

- No coverage percentage target. Coverage is a diagnostic, not a goal.
- No snapshot test of a whole page. It passes for the wrong reasons.
- No visual regression service. The design is gated by contrast and fonts, and
  reviewed by eye at R-1.
- No load test. The database is local and single-user.
- No test of the model's knowledge. Only its behaviour against fixed criteria.
- No historical syllabus versions. 1.0 seeds the current catalogue only; a
  superseded document, such as English 2017, is not tested because it is not
  seeded.
