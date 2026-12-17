# Manan — Documentation Reconciliation

Status: **round 4 complete; owner decisions recorded (§12.1, §17)** · Date:
13 December 2026 · Scope: documentation and the lockfile.

This report records every change made to the Manan documentation package, the
reason for it, and whether it needs the owner's approval. No application code,
dependency, lockfile or application configuration was changed. One documentation
tool, `scripts/docs/build-prd.mjs`, was edited; it assembles the PRD and is not
shipped. §13 and §14 list it. No feature was added.

The agent recommends. The owner approves. Nothing in this report is approved by
the agent on the owner's behalf.

---

## 1. Result in one page

| # | Priority | Result |
| --- | --- | --- |
| 1 | Syllabus years | The table was rebuilt with two separate years: `Implemented` and `First HSC`. All 24 rows were re-checked against NESA on 13 December 2026. 17 rows were wrong. |
| 2 | Enterprise Computing and Software Engineering | Corrected: two separate 2022 documents, two records, two course numbers. The wrong shared-document claim is gone from SPEC, DECISIONS, REVIEW and DATA_MODEL. |
| 3 | Counts | 24 identities; 23 selectable; 30 seeded syllabus versions (21 current, 7 superseded, 2 future). Round 4 changed this: the owner added the 2017 cohort and the future documents to the seed (§17). |
| 4 | R-1 status | Corrected in six places. R-1 is **implemented, gates passed, acceptance unverified, uncommitted**. It is not "green" and not "shipped". |
| 5 | D-08 | One answer everywhere: `[PROPOSED]`. The owner approved an earlier text with a factual error. SPEC §19.4, DATA_MODEL §8 and REVIEW F-19.1 all say the corrected entry awaits owner confirmation (O-R10). |
| 6 | DATA_MODEL and NESA metadata | Added `nesaCode`, `preliminaryCode`, `implementationYear`, `implementationNote`, `firstHscYear`, `lastHscYear`, `status`, `sourceUrl`, `checkedAt`; the specified `nesaCodes` object, `lastVerifiedAt` and official URL field map one-to-one (§7.4). |
| 7 | Offline and AI boundary | SPEC [6.4] now names five network actions, including URL extraction and AI topic suggestions. The AI coach is outside 1.0 and marked `[PENDING OWNER]`. |
| 8 | Scope changes | Listed in §9. Every unapproved addition is marked and needs the owner's yes. |
| 9 | Calibration fixtures | A rights rule now forbids NESA, past-paper and school-paper text in `tests/marking/`. |
| 10 | Precedence and duplication | README precedence now names PRD.md and its position; the generated-file rule is stated; the PRD part count is 11 everywhere. |
| 11 | HSC cohorts | SPEC [19.1c]–[19.1d] state the supported cohorts and the unsupported 2026 cohort. README repeats the limit in one line. |
| 12 | URL import privacy | SPEC [10.12]–[10.17] give server-side exposure, retention, request restrictions and SSRF rules. ARCHITECTURE, DECISIONS, PRD and TEST_PLAN point to them. |

---

## 2. Syllabus years (priority 1)

### 2.1 What was wrong

The old table had one column called `First HSC`. In most rows it held the
**implementation year**, not the first examination year. That is why English,
Mathematics, Biology, Physics, Chemistry, Modern History, Legal Studies,
Economics, Business Studies and the three TAS courses were all one or two years
early. The table also said "Syllabus 2024" and "First HSC 2026" for English,
which is impossible: a Year 11 cohort taught in 2026 sits the HSC in 2027.

A second error: the document year in a NESA title (2024, 2025, 2026) is the
year of endorsement, not the year teaching starts. The old table used it as if
it were a teaching year.

### 2.2 The corrected table

`SPEC.md` §19.2 now has six columns: Course, Syllabus, Implemented, First HSC,
Src, Notes. Every row carries a source id. §19.3a holds 30 official URLs with
one check date, **13 December 2026**.

| Course | Implemented | First HSC | Old value | Change |
| --- | --- | --- | --- | --- |
| English Standard | 2026 | 2027 | 2026 | +1 |
| English Advanced | 2026 | 2027 | 2026 | +1 |
| English Extension 1 | 2026 | 2027 | 2026 | +1 |
| English Extension 2 | 2027 | 2027 | 2027 | unchanged |
| Mathematics Standard 1 | 2026 | 2027 | 2026 | +1 |
| Mathematics Standard 2 | 2026 | 2027 | 2026 | +1 |
| Mathematics Advanced | 2026 | 2027 | 2026 | +1 |
| Mathematics Extension 1 | 2026 | 2027 | 2026 | +1 |
| Mathematics Extension 2 | 2027 | 2027 | 2027 | unchanged |
| Biology | 2027 | 2028 | 2027 | +1 |
| Physics | 2027 | 2028 | 2027 | +1 |
| Chemistry | 2028 | 2029 | 2028 | +1 |
| Modern History | 2027 | 2028 | 2027 | +1 |
| History Extension | Term 4 2026 | 2027 | 2026 | +1 |
| Legal Studies | 2027 | 2028 | 2027 | +1 |
| Economics | 2027 | 2028 | 2027 | +1 |
| Business Studies | 2028 | 2029 | 2028 | +1 |
| Engineering Studies | 2012 (2011 syllabus) | 2013 | 2028 (2026 syllabus) | corrected course |
| Graphics and Multimedia Technology | 2028 | 2029 | 2028 | +1 |
| Enterprise Computing | 2024 | 2025 | 2025 | first HSC kept |
| Software Engineering | 2024 | 2025 | 2025 | first HSC kept |
| Science Extension | Term 4 2018 | 2019 | 2019 | unchanged |
| Food Technology | not stated | 2014 `[DERIVED]` | 2014 | unchanged, label added |
| Industrial Technology | not stated | 2014 `[DERIVED]` | 2014 | unchanged, label added |

Two rows need care:

- **Engineering Studies.** NESA still examines the 2011 amended syllabus. The
  2026 syllabus is published but is not taught until 2028. Round 1 put the
  future syllabus in the present tense, then named it only in a note. The table
  now has two rows: the 2011 document, which is current and seeded, and the
  2026 document, which is `status: future` with its own source id, S23, and is
  not seeded.
- **Food Technology and Industrial Technology.** NESA does not publish a first
  cohort for these 2013 documents. The 2014 value stays `[DERIVED]`, which the
  label rules define as worked out, not copied. Industrial Technology's final
  HSC cohort is 2028.

### 2.3 Reasons and approval

| Change | Reason | Approval |
| --- | --- | --- |
| Split `Implemented` from `First HSC` | The old column held the wrong fact in most rows | No — factual correction |
| Correct 17 year values | NESA pages checked 13 Dec 2026 | No — factual correction |
| Add 23 source rows with check date | SPEC [19.3] requires a URL and a date per row; the old table had neither | No — closes a defect |
| Replace the Engineering row | The row described a syllabus that is not taught yet | No — factual correction |
| Add Engineering Studies 2026 as its own future record | The 2026 replacement is a distinct NESA document; a note did not make it a version record | No — corrects the record |
| Keep `[DERIVED]` on two rows | NESA does not state the year; hiding that would be a guess | No — honesty label |
| Add `[19.3]` rule that First HSC cannot precede Implemented | Stops the same error returning | No — defect prevention |

The complete 24-row table is in `SPEC.md` §19.2. It is not repeated here.

---

## 3. The Enterprise Computing / Software Engineering error (priority 2)

**Was:** "Enterprise Computing and Software Engineering share a syllabus
document." That claim appeared in `SPEC.md` §19.1 and §19.4, `DECISIONS.md`
D-08, and `REVIEW.md` F-19.1.

**Is:** They are two separate courses with two separate 2022 syllabus documents,
two separate version records and two separate HSC exams.

| Fact | Enterprise Computing | Software Engineering |
| --- | --- | --- |
| Syllabus | Enterprise Computing 11–12 (2022) | Software Engineering 11–12 (2022) |
| Year 11 number | 11175 | 11345 |
| HSC number | 15175 | 15365 |
| Implemented | Term 1 2024 | Term 1 2024 |
| First HSC | 2025 | 2025 |

**Why the join table survives.** D-08 is still right, for a different reason:
English Extension 1 and 2 share one document, and Mathematics Standard 1 and 2
share one document. The join table expresses those two pairs. It is not needed
for Enterprise Computing and Software Engineering.

| Change | File | Approval |
| --- | --- | --- |
| Separate-document statement and course numbers | `SPEC.md` §19.1 | No — factual correction |
| Correction note under D-08; check now tests two shared pairs and two separate rows | `DECISIONS.md` D-08 | No — correction to a recorded example; the decision is unchanged |
| F-19.1 closed; shared pairs named correctly | `REVIEW.md` | No — factual correction |
| 3.4.1 count table names both courses and their numbers | `DATA_MODEL.md` | No — factual correction |
| Test row `[19.2a]` asserts two distinct version rows | `TEST_PLAN.md` | No — factual correction |

The D-08 correction does **not** change the recommendation. A join table is
still the model. Only the example changed. The status change to `[PROPOSED]`
is O-R10 and is separate from the factual corrections above.

---

## 4. The counts (priority 3)

The old numbers could not all be true at once. With three shared documents the
arithmetic gave 21, not 22. Round 1 then used 22 as if it were a seed count,
while SPEC said the future Graphics document is not seeded. That mixed a
documented record with a seeded record. The corrected rule separates them:

| Count | Value | Rule |
| --- | --- | --- |
| Course identities | 24 | One per NESA course in the catalogue, including Graphics and Multimedia Technology; all 24 course rows are seeded |
| Selectable courses | 23 | An identity is selectable when NESA has published its course number and the syllabus is implemented |
| Seeded syllabus versions | 30 | 21 `current`, 7 `superseded` (the 2017 English and Mathematics set), 2 `future` (Engineering Studies 2026, Graphics 2026) |

The arithmetic:

```
24 identities
 −1  English Extension 1 and 2 share the 2024 English Extension document
 −1  Mathematics Standard 1 and 2 share the 2024 Mathematics Standard document
=22 documents for the current and next cohort
 +1  Engineering Studies 2026 replacement, implemented 2028, first HSC 2029
 +7  2017 English and Mathematics documents, final HSC 2026
=30 seeded syllabus versions
  =21 current + 7 superseded + 2 future

24 identities
 −1  Graphics and Multimedia Technology is not selectable
=23 selectable courses
```

Round 4 replaced the earlier documented/seeded split. Every row is now seeded,
and `status` decides what the picker offers: `current` for its cohorts,
`superseded` only under "Previous syllabus", `future` only from its
implementation year. Engineering Studies therefore has two seeded versions: the
2011 document is `current` and the 2026 replacement is `future`.

Graphics and Multimedia Technology is stored with `status: future` and
`nesaCode: null`. `DATA_MODEL.md` derives selectability from `nesaCode`. The
seed test asserts all three counts and the status split, so a
documented record cannot be reported as a seeded one.

**Not counted:** the 2017 English and Mathematics syllabuses that the 2026 Year
12 cohort still sits, and the 2026 Engineering and Industrial Technology
syllabuses that start in 2028. They are recorded but not seeded. This is an
owner decision in §11.

| Change | File | Approval |
| --- | --- | --- |
| Four counts stated with their rules | `SPEC.md` §19.1 | No — resolves an arithmetic contradiction |
| Count table with the subtraction shown | `DATA_MODEL.md` §3.4.1 | No — same |
| Derive selectable from `nesaCode` | `DATA_MODEL.md` §3.2 | No — removes a second source of truth |
| Add the seeded count and the rule that a future row is not seeded | `DATA_MODEL.md` §3.3, §3.4.1 | No — resolves the documented/seeded conflation |
| Seed row and test row updated to four counts | `TEST_PLAN.md`, `prd/10-phases.md`, `prd/11-quality.md` | No — same |
| Catalogue wording | `prd/01-vision.md`, `prd/05-data.md`, `prd/06-study.md` | No — same |

---

## 5. R-1 status (priority 4)

### 5.1 What the documents said

| File | Old claim |
| --- | --- |
| `README.md` | "planning complete, build not started" |
| `DECISIONS.md` R-1 | "The build starts at T1" |
| `REVIEW.md` result | "Build rounds blocked until approval: 1 (R-1)" |
| `TEST_PLAN.md` §10 | R-1 acceptance listed as if it were evidence |
| `prd/10-phases.md` | "R-1 shipped" |
| `PRD.md` front matter | "R-1 built and green" |

### 5.2 What is true

| Item | State | Evidence |
| --- | --- | --- |
| T1–T9 implementation | Complete | Files exist; uncommitted |
| `npm run typecheck` | Passed | 13 Dec 2026 |
| `npm run lint` | Passed | 13 Dec 2026 |
| `npm run check:contrast` | Passed | 13 Dec 2026 |
| `npm run check:fonts` | Passed, 106,772 B of 225,280 B | 13 Dec 2026 |
| `npm run build` | Passed | 13 Dec 2026 |
| `npx vitest run` | 463 tests passed | 13 Dec 2026 |
| `tests/e2e/r1-shell.spec.ts` | **Never run** | Spec exists, unexecuted |
| Offline reload after one visit | **Unverified** | Not tested |
| Axe on nine routes | **Unverified** | Not run |
| 1024 px layout | **Unverified** | Browser checks covered 1440 and 390 only |
| Commit | **None** | Working tree only |

R-1 is therefore **implemented with its build gates passing, but its acceptance
unverified**. It is not green, because "green" implies the acceptance tests ran.
It is not shipped, because nothing is released or committed.

### 5.3 Where the correction is written

| File | Change |
| --- | --- |
| `SPEC.md` header | Status line says "R-1 built, acceptance unverified" |
| `DECISIONS.md` R-1 | New "Implementation state" subsection with the table above |
| `REVIEW.md` | Result table row added; verdict says acceptance has not run |
| `TEST_PLAN.md` §10 | Retitled "planned, not yet verified", with a gate status table |
| `README.md` | Status bullet rewritten |
| `prd/10-phases.md` | "shipped" replaced with built/unverified in every R-1 mention |
| `prd/11-quality.md` | Baseline labelled "reported", acceptance row marked unverified |
| `PRD.md` front matter and summary | Regenerated from the corrected source |

Approval: **No** for the correction. The owner may want to confirm the wording
in §11 (O-R1).

---

## 6. D-08 (priority 5)

The contradiction had four parts:

| File | Round 1 state | State now |
| --- | --- | --- |
| `DECISIONS.md` D-08 | `[DECIDED]`, but named the wrong shared pair | `[PROPOSED]`, correct pairs, correction note, status note |
| `SPEC.md` §19.4 | `[OPEN]` cardinality question, pointing nowhere | `[PROPOSED]`, points to D-08 and O-R10 |
| `REVIEW.md` F-19.1 | "Still `[OPEN]`... awaiting D-08" | Corrected text; awaiting owner confirmation (O-R10) |
| `DATA_MODEL.md` §8 | "`[OPEN]` D-08 ... no code may create `courseSyllabus`" | `[PROPOSED]`; no code may create `courseSyllabus` until confirmed |

**Round 1 error.** It marked D-08 `[DECIDED]` and said no approval was needed.
That was wrong. The owner approved an earlier entry that contained a factual
error, and the corrected entry was never put to the owner. An agent cannot
restore `[DECIDED]` on its own. `REVIEW.md` now counts findings 33, closed 29,
open or awaiting owner confirmation 2.

Approval: **Yes** — O-R10. The decision is still recommended, but only the
owner can mark it decided.

---

## 7. DATA_MODEL and NESA metadata (priority 6)

`DATA_MODEL.md` now stores what the syllabus table needs.

### 7.1 `courses`

| Field added | Type | Rule |
| --- | --- | --- |
| `nesaCode` | string, unique index | The NESA HSC course number, for example `15130` |
| `preliminaryCode` | string \| null | The Year 11 number, for example `11130` |

`code` is now defined as Manan's internal stable slug and explicitly **not** the
NESA number. A course without `nesaCode` cannot be selected. That is how the
23-of-24 rule is enforced in data, not in a screen.

### 7.2 `syllabusVersions`

| Field added | Type | Rule |
| --- | --- | --- |
| `implementationYear` | number | Year the syllabus is first taught to Year 11 |
| `implementationNote` | string \| null | For example "Term 4 2018" |
| `lastHscYear` | number \| null | For a superseded document |
| `status` | `"current" \| "future" \| "superseded"` | Future rows are not seeded |
| `sourceUrl` | string | Official NESA URL |
| `checkedAt` | number | Date the row was checked |
| `isDerived` | boolean | True where NESA states no value |

`year` now means the document year in the title, and nothing else.
`firstHscYear < implementationYear` is a defect.

### 7.3 Integrity rules added

- `nesaCode` is unique.
- Two courses may share one version; one course has one active version in 1.0.
- The seed test asserts 24 identities, 23 selectable and 30 seeded versions,
  with the 21 / 7 / 2 status split.
- The seed test asserts Enterprise Computing and Software Engineering have
  different version ids.

### 7.4 Specified names and stored names

The earlier specification named a `nesaCodes` object, `lastVerifiedAt` and an
official URL field. Round 1 introduced different stored names without saying
why. The mapping is now explicit in `SPEC.md` [19.3b], `DATA_MODEL.md` §3.2.1
and `prd/05` §5.2:

| Specified name | Stored name | Why |
| --- | --- | --- |
| `nesaCodes.hsc` | `nesaCode` | Deliberate flattening; Dexie can index `nesaCodes.hsc` |
| `nesaCodes.preliminary` | `preliminaryCode` | Same choice; not indexed |
| `lastVerifiedAt` | `checkedAt` | Row-level check date |
| official URL field | `sourceUrl` | The official NESA page |

No value is stored twice. The flattening is a storage choice, not a Dexie
requirement. The alternative is to store `nesaCodes` as an object and index
`nesaCodes.hsc`, which Dexie supports. That is O-R9.

Approval: **Yes, for the mapping (O-R9)** — a field name is a design choice. The
fields themselves implement requirements that already existed ([19.1], [19.3],
[19.4]).

---

## 8. Offline and AI boundary (priority 7)

**Was:** SPEC [6.4] said only Tutor, Practice generation and marking need a
network. That was already wrong: URL import uses the one server route
(`/api/extract-url`), and Plan already names AI topic suggestions.

**Is:** five named network actions:

1. Tutor messages.
2. Question generation from the learner's key.
3. AI marking.
4. AI topic suggestions on Plan.
5. URL import through `/api/extract-url`.

Everything else works with no network: Today, Courses, Library except URL fetch,
Practice from imported papers, Review, Plan without AI suggestions, Insights.
SPEC §20 acceptance now names the same five.

**AI Insights coach.** This is not in the approved SPEC. It is now outside 1.0
and marked `[PENDING OWNER]` in SPEC [16.7] and `prd/08` §8.2.3. If the owner
approves it, it becomes a sixth network action and [6.4] must be updated in the
same change.

**AI planning suggestions.** Already in the approved SPEC as [15.6]. It stays in
1.0 and is action 4. No new approval is needed. If a richer "coach" form is
meant, that is a separate addition and needs approval.

| Change | File | Approval |
| --- | --- | --- |
| Five named network actions | `SPEC.md` [6.4], §20 | **Yes** — the boundary changed (URL import was missing) |
| AI coach outside 1.0 | `SPEC.md` [16.7], `prd/08` | **Yes** — scope decision |
| Coach marked as an addition | `prd/08` heading and line | No — labelling |

The boundary change is a correction, but it names a server hop in the
local-first promise. The owner should confirm it (O-R7).

---

## 9. Changes from the original product scope (priority 8)

The PRD was written after the SPEC was approved. It contains more detail than
the SPEC, and some of that detail is new scope. The 13-metric list itself is
approved (A-11 and SPEC [16.1]); the additions are around it.

| Addition | Where | In approved SPEC? | Status |
| --- | --- | --- | --- |
| AI coach summary in Insights | `prd/08` §8.2.3 | No | `[PENDING OWNER]`, outside 1.0 |
| Rule-based insight feed, F1–F10 | `prd/08` §8.2 | No | `[PENDING OWNER]` |
| Metric detail route `/insights/[metricId]` | `prd/02`, `prd/08` | No | `[PENDING OWNER]` |
| AI planning suggestions beyond [15.6] | `prd/08` | No | None found; any future one is `[PENDING OWNER]` |
| Exam band estimate | `prd/07` §7.10 | No | `[PROPOSED]`, not in 1.0 |
| Tutor "exam drill" mode | `prd/07` | No | `[PROPOSED]` |
| Practice "mark again" | `prd/07` | No | `[PROPOSED]` |
| Question `position` field | `prd/07` §7.10 | No | `[PROPOSED]`, data change |
| High-contrast theme | `prd/03` | No | `[PROPOSED]` |
| Print theme | `prd/03` | No | `[PROPOSED]` |
| Notifications | `prd/08`, `prd/09` | No | Absent in 1.0; the file says so |

The 13 metrics are unchanged and approved. Revision coverage and syllabus
completion are named in A-11, so they are not new. No metric was added or
removed by this reconciliation.

No item in this table was implemented, and none was quietly moved into 1.0.

---

## 10. Copyright and calibration fixtures (priority 9)

**Was:** the marking calibration set was described as "24 questions ... each
with official criteria". "Official" implied NESA or school material. The SPEC
had no rule about where the fixtures come from.

**Is:**

- All 24 questions, stimuli, model answers and learner answers are written by
  us.
- The set contains no NESA syllabus text, no past-paper text and no school
  paper.
- A quotation longer than eight words from any of those is a fixture defect.
- `tests/marking/BRIEF.md` records provenance and a human sign-off.
- The fixture-rights check runs before a calibration run.

Written in `SPEC.md` [18.11], `TEST_PLAN.md` §6 and `prd/11-quality.md`.

Approval: **No** — A-16 already forbids shipping NESA text; this applies it to
the test fixtures.

---

## 11. Precedence, generated files and duplication (priority 10)

### 11.1 Precedence

`README.md` said "the later one wins", which is ambiguous: later in time, or
later in the list? It now states one order and one rule:

1. `DECISIONS.md`, newest approved entry.
2. `SPEC.md`.
3. `DATA_MODEL.md` and `ARCHITECTURE.md`.
4. `PRD.md`, which is derived and never above `SPEC.md`.
5. `REVIEW.md`.
6. `TEST_PLAN.md`.

A disagreement is a defect in the older document. `PRD.md` front matter uses
the same order.

**Still inconsistent, not changed:** `AGENTS.md` has its own "where the truth
lives" table, and it points at `docs/archive/generational-makeover/` for the product,
state, decisions and style. That is the old project. It does not mention
`docs/plans/manan-v1/`. This is a code-instructions file, so the agent did not edit it.
Owner decision O-R6.

### 11.2 Generated PRD and part count

`PRD.md` is generated from `prd/01…11` by `npm run docs:prd`. The old
`START-HERE.md` inside the review zip said "11 parts ... the nine parts as
separate files". That was wrong; there are eleven.

- `PRD.md` is regenerated after every part edit.
- `node scripts/docs/check-prd.mjs` checks part order, duplicate headings, ragged
  tables and missing anchors.
- The review zip is rebuilt from the current files, and its `START-HERE.md`
  states the true file and part counts.

### 11.3 Duplicated text

| Duplication | Action |
| --- | --- |
| Part headings repeated in the PRD contents list | Fixed: contents entries are bold labels, not headings |
| "R-1 shipped" in six places | Fixed: five say built or implemented; the sixth is a future release line |
| "23 courses" used where 24 identities were meant | Fixed in PRD parts 1, 5, 6, 11 |
| Syllabus counts repeated in SPEC, DATA_MODEL, TEST_PLAN and PRD | Kept, but each now states the same rule and the same number |

---

## 12. Owner decisions required

| # | Question | Recommendation | Blocks |
| --- | --- | --- | --- |
| O-R1 | Accept "R-1 implemented, gates passed, acceptance unverified, uncommitted" as the status wording? | Yes | Nothing; it is a record |
| O-R2 | Keep the AI Insights coach and the insight feed out of 1.0? | Yes. They are the only unapproved AI scope. | 1.0 scope |
| O-R3 | Support the replaced 2017 English and Mathematics cohort in 1.0? | No. Ship the current catalogue and state the limit in About. | R-3 seed |
| O-R4 | Seed the 2026 Engineering, Industrial Technology and Graphics syllabuses now, or at implementation? | At implementation. They are `status: future`. | R-3 seed |
| O-R5 | Accept 24 identities / 23 selectable / 23 documented / 21 seeded versions as the seed contract? | Yes. The test asserts all four. | R-3 |
| O-R6 | Point `AGENTS.md` "where the truth lives" at `docs/plans/manan-v1/` for Manan work? | Yes, in a separate change. | Nothing now |
| O-R7 | Confirm the five network actions, including URL import, as the 1.0 boundary? | Yes. D-11 already accepted the route. | 1.0 acceptance |
| O-R8 | Approve or drop the `[PROPOSED]` items in §9 before their round starts. | Decide per item at the round gate. | R-6, R-7, R-8 |
| O-R9 | Keep the stored NESA field names with the one-to-one mapping, or rename them to `nesaCodes`, `lastVerifiedAt` and the official URL field? | Keep the mapping. The flattening is deliberate, and Dexie could index the dotted path either way. | R-3 |
| O-R10 | Confirm the corrected D-08 entry as `[DECIDED]`? | Yes. The join table is still the right model. | R-3 |
| O-R11 | Accept the 1.0 cohort limit in SPEC [19.1c]–[19.1d]? | Yes, for 1.0. It is the same limit as O-R3. | 1.0 scope |

The agent has not approved any of these, except where §12.1 records the owner's
answer.

### 12.1 Owner answers (13 December 2026)

| # | Answer | Effect |
| --- | --- | --- |
| O-R2 | Bring the rule-based insight feed into 1.0; the AI coach stays out | New entry D-14; `prd/08` and R-8 grow |
| O-R3 | Also support the 2017 cohorts | Seven documents seeded as `superseded` (D-12) |
| O-R4 | Seed the future syllabuses now | Engineering Studies 2026 and Graphics 2026 are seeded as `future` (D-13) |
| O-R9 | Keep the flat NESA field names | SPEC [19.3b] and DATA_MODEL §3.2.1 are `[DECIDED]` |
| O-R10 | Confirm the corrected D-08 | D-08 is `[DECIDED]`; R-3 may create `courseSyllabus` |
| O-R11 | Accept the cohort limit | Widened by O-R3: the 2026 cohort is now supported on the 2017 documents |
| O-1 | npm is the lockfile of record | `packageManager` added; `yarn.lock` deleted |

O-R5 is superseded: its four counts became three, because every documented
version is now seeded. O-R1, O-R6, O-R7 and O-R8 were not put to the owner in
this round.

---

## 13. Verification

Run on 13 December 2026, documentation only.

| Check | Command | Result |
| --- | --- | --- |
| PRD assembly | `npm run docs:prd` | 8,049 lines, 11 parts |
| PRD structure | `node scripts/docs/check-prd.mjs` | passed: part order, no duplicate headings, no ragged tables, no placeholders |
| Table shape, all docs | Node one-off over `docs/plans/manan-v1/**/*.md` | 20 files, 0 ragged tables |
| Stale claims | grep for "share a syllabus document", "Still `[OPEN]`", "built and green", "R-1 shipped", "First HSC 2025, not 2026" | 0 live claims; future-release line only |
| NESA rows | 23 pages fetched, titles read | all resolved; 21 direct pages, 2 legacy pages on nsw.gov.au |
| Application code (`app/`, `components/`, `lib/`, `tests/`) | not touched by this change | `git status` also shows the uncommitted R-1 work that was there before |
| Documentation tooling (`scripts/docs/build-prd.mjs`) | **modified** | front-matter status and summary text only; it assembles `PRD.md`, is not shipped, and no build, test or runtime path uses it |
| Dependencies, lockfiles, application configuration | not touched | `package.json`, `package-lock.json`, `yarn.lock`, `next.config.ts` unchanged by this change |

**Not verified:**

- No browser or runtime check was made. This is a documentation change.
- The NESA check date is 13 December 2026 for every row. NESA can change a
  page after that date; the date is the record.
- Food Technology and Industrial Technology first HSC years are `[DERIVED]`,
  because NESA does not state them.
- The R-1 acceptance items remain unverified, as §5 says.

---

## 14. Files changed

| File | Nature |
| --- | --- |
| `docs/plans/manan-v1/SPEC.md` | Years, sources, counts, D-08, boundary, fixture rights, status |
| `docs/plans/manan-v1/DECISIONS.md` | D-08 correction, R-1 implementation state |
| `docs/plans/manan-v1/REVIEW.md` | F-19.1 corrected and reopened for confirmation, F-19.5, counts, R-1 row |
| `docs/plans/manan-v1/DATA_MODEL.md` | NESA codes, name mapping, syllabus metadata, the counts, §8 |
| `docs/plans/manan-v1/ARCHITECTURE.md` | [1.2] points at the URL import privacy contract |
| `docs/plans/manan-v1/TEST_PLAN.md` | Count rows, fixture rights, URL privacy rows, R-1 status |
| `docs/plans/manan-v1/README.md` | Status, precedence, definitions |
| `docs/plans/manan-v1/RECONCILIATION.md` | This report, new |
| `docs/plans/manan-v1/prd/01,03,05,06,08,09,10,11` | Counts, R-1 wording, AI coach label, fixture rules, field names, proxy contract |
| `docs/plans/manan-v1/PRD.md` | Regenerated |
| `scripts/docs/build-prd.mjs` | Front matter corrected to match |
| `manan-plan-review.zip` | Rebuilt from the current files |

No application source, dependency, lockfile or configuration file was changed.
`scripts/docs/build-prd.mjs` is documentation tooling: it asserts nothing at runtime
and is not part of the app bundle.

---

## 15. Second review corrections (13 December 2026)

Round 1 was checked again. Six defects were found. Each is closed below, except
where the owner must approve.

| # | Finding | Correction | Approval |
| --- | --- | --- | --- |
| 1 | 22 documented versions were reported as 22 seeded versions | Four counts now stated: 24 identities, 23 selectable, 23 documented, 21 seeded. The rule says a `future` row is documented, not seeded, and the seed test asserts all four. | No — removes a conflation |
| 2 | D-08 was `[DECIDED]` without owner approval of the corrected text | D-08 is `[PROPOSED]` in DECISIONS, SPEC, DATA_MODEL and REVIEW. No code may create `courseSyllabus` until confirmed. | **Yes — O-R10** |
| 3 | Stored NESA field names did not match the specified names | Explicit one-to-one mapping in SPEC [19.3b] and DATA_MODEL §3.2.1: `nesaCodes.hsc` → `nesaCode`, `nesaCodes.preliminary` → `preliminaryCode`, `lastVerifiedAt` → `checkedAt`, official URL field → `sourceUrl`. | **Yes — O-R9** |
| 4 | Verification said code was not touched, but `scripts/docs/build-prd.mjs` was edited | The verification table now separates application code, documentation tooling and dependencies/configuration. The tool change is front matter only. | No — disclosure |
| 5 | The supported HSC cohorts were not stated | SPEC [19.1c]–[19.1d] name the supported cohorts, name the unsupported 2026 cohort, and point to O-R3. README repeats the limit. | **Yes — O-R11**, same limit as O-R3 |
| 6 | The URL extraction privacy contract was incomplete | SPEC [10.12]–[10.17] add server-side exposure, retention, request restrictions and SSRF rules. ARCHITECTURE, DECISIONS D-11, `prd/09` and TEST_PLAN point to them. | No — it makes an existing promise explicit |

### 15.1 Why 23 are documented and 21 are seeded

Round 1 used 22 for both. They are different facts. The 24 identities map to 22
current documents, because two documents each serve two courses. A 23rd
document is published for a future cohort: Engineering Studies 2026, implemented
2028, first HSC 2029. Two documented versions are future and unseeded: that one
and Graphics and Multimedia Technology 2026. The seeded count is therefore 21,
and the 23 selectable courses map to those 21 documents. This count was corrected
in §16.1.

### 15.2 Why D-08 is proposed again

The owner approved D-08 before R-1. That approved text said Enterprise Computing
and Software Engineering share a document. That statement is false. The
decision (a join table) still follows, because two other pairs do share a
document. A corrected entry is a new text, and the agent cannot mark its own
text decided. `[PROPOSED]` is the honest label until the owner says yes.

### 15.3 What did not change

The application code, dependencies, lockfiles and application configuration are
untouched. R-1 remains implemented, gates passed, acceptance unverified and
uncommitted. No implementation round was started. The PRD is regenerated from
its parts, not edited by hand.

### 15.4 State

All documentation changes in this round are complete and checked. The package
is **waiting for the owner** on O-R9, O-R10 and O-R11, and on the earlier
O-R1 to O-R8. No further documentation or implementation work starts until the
owner answers at least O-R10 and O-R11, because both block the R-3 seed.

---

## 16. Third review corrections (13 December 2026)

Two defects were found in round 2. Both are closed. Neither changes the product
scope.

| # | Finding | Correction | Approval |
| --- | --- | --- | --- |
| 1 | Engineering Studies 2026 was a note, not a record | It is now a distinct `syllabusVersions` record with `status: future`, implemented 2028 and first HSC 2029. Counts are 24 identities, 23 selectable, 23 documented versions, 21 seeded. The two unseeded versions are Engineering Studies 2026 and Graphics 2026. | No — corrects the data record |
| 2 | O-R9 said Dexie needs a scalar | The flattening of `nesaCodes` is a deliberate storage mapping, not a Dexie requirement. Dexie supports dotted key paths such as `nesaCodes.hsc`. | No — corrects a technical statement; O-R9 itself remains with the owner |

### 16.1 Engineering Studies 2026

`SPEC.md` §19.2 now has two Engineering Studies rows:

| Syllabus | Implemented | First HSC | Src | Status |
| --- | --- | --- | --- | --- |
| 2011 | 2012 | 2013 | S16 | Current, seeded |
| 2026 | 2028 | 2029 | S23 | Future, documented, not seeded |

The counts change in one direction only: documented versions rise from 22 to
23. The seeded count stays 21, because the new record is not seeded.

Updated in `SPEC.md` [19.1], [19.1b.1], [19.1c]–[19.1d], §19.2;
`DATA_MODEL.md` §3.4.1; `TEST_PLAN.md` [19.1]; `README.md`; and the PRD parts 1,
5, 6, 10 and 11. The cohort table gives Engineering Studies 2011 HSC 2026 to
2028, and states that the 2026 document supports no cohort in 1.0.

### 16.2 O-R9 wording

The old text said a Dexie unique index needs a scalar. That is false. Dexie's
schema accepts a dotted key path, and its documentation gives `address.city` and
`meta.ssn` as examples. The flattened names are therefore a design choice: one
flat row and one scalar unique index.

Corrected in `SPEC.md` [19.3b], `DATA_MODEL.md` §3.2.1, `prd/05` §5.2 and this
report §7.4 and §12. The O-R9 question is unchanged: keep the flattened mapping
or store the `nesaCodes` object and index `nesaCodes.hsc`.

### 16.3 State

The documentation is complete and checked. The package waited for the owner on
O-R9, O-R10 and O-R11, and on O-R1 to O-R8. Round 4 records the answers (§17).
No application code, dependency, lockfile or application configuration was
changed in round 3. Nothing was committed at that point.

---

## 17. Owner decisions and round 4 (13 December 2026)

The owner answered six questions at the pre-build review. Round 4 applies them.
One earlier recommendation was reversed, and §17.1 says why that matters.

### 17.1 The 2017 set is the previous cohort

Every NESA 2017 English and Mathematics page carries the same notice: the final
HSC exam for the syllabus is in 2026, and schools must not teach it after Term 3
2026. So on 13 December 2026 the set is `superseded`, not current. It is seeded
because the owner asked for it and because the 2026 papers belong to it (D-12).
It is never the default for a new learner; it appears under Previous syllabus
only.

The set is not uniform inside itself. English and Mathematics Standard were
first examined in 2019; Mathematics Advanced, Extension 1 and Extension 2 in
2020. All of them end in 2026.

### 17.2 Decisions applied

| # | Answer | Change |
| --- | --- | --- |
| O-R2 | Rule-based insight feed in 1.0 | D-14; the AI coach stays out |
| O-R3 | Support the 2017 cohorts | 7 documents over 9 courses, `superseded` |
| O-R4 | Seed the future syllabuses now | Engineering 2026 and Graphics 2026 seeded `future` |
| O-R9 | Keep the flat NESA names | `[DECIDED]` in SPEC [19.3b] and DATA_MODEL §3.2.1 |
| O-R10 | Confirm D-08 | `[DECIDED]`; R-3 may create `courseSyllabus` |
| O-R11 | Accept the cohort table | Widened by O-R3 to include HSC 2026 |
| O-1 | npm only | `packageManager` added; `yarn.lock` deleted |
| R-1 | Commit, then build | Committed on `manan/v1` before R-2 |

### 17.3 The counts after round 4

| Count | Value |
| --- | --- |
| Course identities | 24 |
| Selectable courses | 23 |
| Seeded syllabus versions | 30 |
| Current | 21 |
| Superseded | 7 |
| Future | 2 |

The arithmetic is in §4. O-R5 is superseded: documented and seeded are now the
same number, because every documented row is seeded and `status` decides what
the picker offers.

### 17.4 Effect on the build

- R-2 does not change. The schema already stores `status` as a string, so the
  new `superseded` value needs no schema change.
- R-3 grows by seven topic trees and one picker path (Previous syllabus). The
  owner should expect R-3 to take longer than the five days in `prd/10`.
- R-8 grows by the insight feed (D-14): ten rules, each with a test and a
  not-enough-data case.

### 17.5 Verification

| Check | Command | Result |
| --- | --- | --- |
| PRD assembly | `npm run docs:prd` | 8,052 lines, 11 parts |
| PRD structure | `node scripts/docs/check-prd.mjs` | passed |
| Table shape | per-table scan over `docs/plans/manan-v1/**/*.md` | 20 files, 499 tables, 0 ragged rows |
| Lockfile | `ls package-lock.json yarn.lock` | one file: `package-lock.json` |
| Application code | not touched in round 4 | R-1 is a separate commit: `ef4b7a3` |
| Review zip | rebuilt and compared | matches the repository |

### 17.6 Not verified

- R-1 acceptance is still unrun: Playwright, offline reload, axe and the 1024 px
  layout.
- No browser check was made in round 4. It changes documents, one lockfile and
  no application code.
- The seven 2017 NESA URLs were checked by a web lookup, not by opening each
  page in this session. The check date is 13 December 2026.
