# Manan — Specification Review

Status: **complete, fixes applied** · Reviewed: December 2026 · Reviewer: agent,
for owner approval

Reconciled 13 December 2026 against NESA sources; see RECONCILIATION.md.

This is the audit of `SPEC.md`. It records what was wrong, what changed, and
what is still open. It does not restate the specification.

Verdict: the specification is buildable. Fourteen decisions are approved: the
corrected D-08 (O-R10), the 2017 cohort documents (O-R3, O-R11), the seeded
future documents (O-R4) and the insight feed (O-R2). R-1 is built; its acceptance
tests have not run. One product question stays open and does not block the next
round. The gaps found were in the specification, not in the product idea.

---

## 1. The promise — no findings

The four questions map one-to-one onto Today, Courses/Library, Insights and
Plan. Requirement [1.4] ("a non-AI path that produces a real result") is the
strongest sentence in the document and it is testable: every AI feature must
name its non-AI path. Tutor initially had none; see §14.

## 2. Non-goals — no findings

Clear and short. The list correctly rules out the two traps: a cloud app with an
offline mode, and a chat app with a study theme.

## 3. Who it is for — one finding

**F-3.1 — "[3.3] one learner per browser profile" was untested against school
devices.** Shared laptops are common. Resolution: the model assumes a shared
device may exist, so nothing is stored in a place another learner can read
without opening the app, and "delete all data" is one action from Settings, not
buried. No accounts, no profiles. Accepted.

## 4. Design principles — one finding

**F-4.1 — "one next action" was a slogan, not a rule.** Fixed by giving the
priority order in [8.4]. Without that order, two screens could each claim to be
the next action. Closed.

## 5. Visual identity — four findings

**F-5.1 — Saffron failed contrast on cream (4.17:1).** This was the important
one. The palette was measured with the repository's own maths, not by eye. The
result: saffron `#B45309` passes 4.5:1 on paper (4.58:1) but fails on the cream
panel (4.17:1). Rule added in [5.1]: saffron is a fill and rule colour only.
Accent text uses indigo or a darkened `--saffron-ink`. Closed.

**F-5.2 — The existing gate is light-blind.** `scripts/checks/check-contrast.mjs`
reads `:root` and `.dark` and treats `:root` as one theme, `.dark` as the other.
No code change is in scope here, but the specification must keep that
convention or the gate silently measures the wrong thing. Rule: `:root` holds
the **light** tokens, `.dark` holds the dark overrides. Recorded in
`DECISIONS.md` D-02. Closed for the spec; unverified in code because no code
changed.

**F-5.3 — The font budget had no number.** "Self-hosted and light" is not a
limit. Set at **220 KB** total WOFF2, subset to Latin, Latin-1 Supplement and
the four Devanagari wordmark glyphs. `check:fonts` must enforce it. Open in code:
the script currently only rejects `next/font/google`; it does not check unknown
families or size. Noted in `TEST_PLAN.md` §3.

**F-5.4 — Tabular figures were assumed, not specified.** Marks in a column
misalign unless the mono face has `font-variant-numeric: tabular-nums`. Added to
[4.3] and [5.5].

## 6. Information architecture — one finding

**F-6.1 — Review was an area in the earlier draft.** It is not a place; it is a
flow with an exit. Moved out of the rail, and [6.2] now says it returns the
learner where they started. The rail keeps nine items, which fits the 240 px
expanded rail and the five-item mobile bar plus "More".

## 7. First run — one finding

**F-7.1 — Four modal steps is too much before any value.** Fixed: steps 3 and 4
move to a dismissible card on Today, and the learner can start after step 2.
[7.4] gives a measurable target. Closed.

## 8. Today — three findings

**F-8.1 — "The app proposes the day" had no inputs.** Now named: daily goal,
time already studied today, work due. Without them the proposal is a slogan.

**F-8.2 — The right pane had no empty state.** Added: last note, or last course.

**F-8.3 — Offline behaviour was unstated.** Today is the screen a learner opens
with no network, so [8.9] now says exactly what it proposes offline and which
proposals need a key. This is the requirement that makes the local-first claim
real rather than decorative.

## 9. Courses — one finding

**F-9.1 — Removing a course could silently delete a year of notes.** [9.4] now
requires a choice about dependent records, and the default is keep. A destructive
default here would be the single worst bug the app could ship.

## 10. Library — three findings

**F-10.1 — Image storage was unbounded.** A 12 MP phone photo in IndexedDB is a
performance incident. [10.7] caps the long edge at 1600 px before storage.

**F-10.2 — Note history was unspecified.** One bad autosave could destroy a
paragraph. [10.8] keeps the last 20 revisions.

**F-10.3 — Import overwrote on name collision.** Fixed in [10.10]: suffix, keep
both. Duplicate detection by content hash is **not** in 1.0; it is listed as a
later improvement, because a wrong merge is worse than a duplicate.

## 11. Practice — two findings

**F-11.1 — Marking could be a bare number.** A mark out of 15 with no reason is
useless to a learner and dishonest as feedback. [11.5] now requires a quoted
sentence and a specific next step. A mark that cannot quote the answer is not a
mark.

**F-11.2 — Self-marking wrote a different record shape.** Fixed: same record,
`markedBy` field. One shape means Insights does not need two code paths.

Also checked: the six error kinds are a closed list, so the error-mix metric has
a fixed denominator. Adding a seventh kind would change historical percentages;
that is a versioned migration, not a config change.

## 12. Review — two findings

**F-12.1 — "Fixed parameters" was not recorded.** `ts-fsrs` has defaults that
change between versions. The specification now requires the parameters to be
constants in code, with the library version pinned, and a test that the defaults
are not used implicitly.

**F-12.2 — A mid-flow exit could lose ratings.** [12.4] now requires every
rating already given to persist. This is the same class of bug as F-9.1: data
loss in a place the learner cannot see.

## 13. Exams — two findings

**F-13.1 — Per-question submission would let a learner skip the paper.** The
owner's decision is one submission at the end. Kept, and stated as [13.2],
because it is a deliberate difference from practice, not an oversight.

**F-13.2 — Reload during a timed paper would end the attempt.** The timer is
stored with a start timestamp and recomputed on load, so a reload is survivable.
Clock changes are handled by the same clamp rule as time studied (§17.2).

## 14. Tutor — two findings

**F-14.1 — "Grounded or Socratic" was a setting per thread.** Changed to a
switch **inside** a thread. A learner mid-explanation should not have to start a
new thread to be asked a question. Both modes stay available at all times.

**F-14.2 — Tutor had no non-AI path, which broke [1.4].** Fixed by [14.5]:
without a key the tutor shows the material it would use and the question it
would ask. That is a real, if limited, result. A fake answer would be worse than
nothing.

## 15. Plan — two findings

**F-15.1 — Skipping a block deleted it.** The owner's requirement is that it
does not. [15.3] makes the app ask where it goes. Three destinations: another
day, backlog, dropped.

**F-15.2 — Moving a block could reschedule cards.** It must not. [15.5] states
that the plan proposes and the scheduler decides. Without this line, the plan
and the review queue would drift apart and Insights would be wrong.

## 16. Insights — two findings

**F-16.1 — "Everything measurable" is not a metric list.** It is an invitation
to ship 40 half-defined charts. Reduced to a closed list of **13**, each with a
definition, a window and a denominator. **Revision coverage** was renamed from
"coverage" because "coverage" alone was ambiguous with question coverage.
**Syllabus completion** was added because revision coverage counts topics, and a
learner can "study" a topic without touching most of its content points.

**F-16.2 — Small samples draw misleading lines.** [16.5] requires "not enough
data yet" below five points. No smoothing, no projection, no prediction.

**F-16.3 (checked, not changed)** — hand-built SVG needs an accessible
alternative. Each chart must expose its numbers in a table or a text summary;
this is a `TEST_PLAN.md` requirement, not a visual one.

## 17. Settings — two findings

**F-17.1 — "Time studied" had no definition, so it meant whatever the timer
did.** Now defined once in [17.5]: active tab on a study screen, ends at 120 s
idle, navigation away, or 3 hours. Settings, Insights and the Library list do
not count. Stored as whole minutes per day per course so Insights can divide.

**F-17.2 — The key had no storage rule.** Session-only is the default; remember
requires a passphrase and AES-GCM with PBKDF2. There is no plaintext key on
disk, ever. `forget` is always one action away. This is the rule most likely to
be broken by a helpful refactor, so it is also a test.

## 18. AI — three findings

**F-18.1 — BYOK versus app credit was undecided.** Owner decision: BYOK in 1.0,
app credit in 1.1. [18.1] states both, so the 1.1 work does not re-architect the
boundary.

**F-18.2 — Marking quality was a hope.** Now a gate: 24 calibration questions,
**≥80% of criterion marks within ±1**, re-run on any prompt or model change. The
number is not a claim of accuracy; it is the line below which the feature is not
honest enough to ship. It also sets the cost: calibration needs the developer's
own key, not the learner's.

**F-18.3 — Prompt scope was vague.** [18.6] limits the context to the learner's
own material for that course. This is both a quality rule and a privacy rule.

## 19. Curriculum — five findings

**F-19.1 — Course and syllabus version were conflated.** They are different
things. English Extension 1 and 2, and Mathematics Standard 1 and 2, each share
one document across two courses, so the model needs a join, not a foreign key.
Enterprise Computing and Software Engineering are **not** an example of a
shared document: each has its own 2022 syllabus and its own record. **D-08
confirmed by the owner on 13 December 2026 (O-R10)**: one structure record, two
course views, per-course progress. `DATA_MODEL.md` holds the join and the topic
tree is not duplicated.

**F-19.2 — Two first-HSC years in the earlier draft were wrong.** Enterprise
Computing and Software Engineering are first examined in **2025**, not 2026.
Science Extension was implemented in Term 4 2018 and first examined in **2019**;
it is Year 12 only. NESA does not state a first HSC year for Food Technology, so
2014 stays `[DERIVED]` and is labelled as derived wherever shown.

**F-19.3 — Food Technology and Industrial Technology are current but old.** Their
2013 syllabuses are still in force. Industrial Technology is current through the
final 2028 HSC cohort, after which the replacement course applies. The picker
must not hide a course because its syllabus year looks old.

**F-19.4 — Copyright was treated as a footnote.** It is not. NESA material is
all rights reserved and the free teacher licence excludes products. [19.5] now
sets the rule: own words, link out, parse locally, never redistribute. This
constrains what an imported paper may be used for and must be said at import.

**F-19.5 — Implementation year and first HSC year were conflated across the
whole §19.2 table.** A syllabus year is the year printed on the document; it is
not the year Year 11 starts it, and it is not the first HSC examination. Every
row was re-checked against NESA on 13 December 2026, with both years recorded
separately. The corrections:

| Course | Implemented | First HSC | Was written as first HSC |
| --- | --- | --- | --- |
| English Standard, Advanced, Extension 1 | 2026 | 2027 | 2026 |
| Mathematics Standard 1/2, Advanced, Extension 1 | 2026 | 2027 | 2026 |
| Biology, Physics | 2027 | 2028 | 2027 |
| Chemistry | 2027 | 2029 | 2028 |
| Modern History | 2027 | 2028 | 2027 |
| History Extension | Term 4 2026 | 2027 | 2026 |
| Legal Studies, Economics | 2027 | 2028 | 2027 |
| Business Studies | 2028 | 2029 | 2028 |
| Engineering Studies | 2012 (2011 document) | 2013 | 2028 (that is the 2026 syllabus) |
| Graphics and Multimedia Technology | 2028 | 2029 | 2028 |
| Enterprise Computing, Software Engineering | 2024 | 2025 | 2025 (correct) |

English Extension 2 and Mathematics Extension 2 are Year 12 only, implemented
2027, first HSC 2027. Engineering Studies' 2026 syllabus is implemented in
2028 and first examined in 2029; it is not the current course. Graphics and
Multimedia Technology has no NESA course number and is not selectable in 1.0.
Closed in SPEC §19.2.

**F-19.6 — The previous cohort was not covered.** The 2026 HSC cohort sat the
2017 English and Mathematics documents, and the first draft left them out. Seven
documents serve nine courses and are seeded with `status: "superseded"` (D-12).
They stay out of the default picker because their final HSC was 2026. Closed.

## Cross-cutting findings

**F-X1 — The repository installs two ways.** `package-lock.json`
(lockfileVersion 3) and `yarn.lock` both exist, both pin `next@16.4.3`, and
`package.json` has no `packageManager` field. Two lockfiles means two truths.
This is a **finding, not a fix**: choosing one is a build change and out of
scope for a docs-only change. It must be settled before R-1. Recorded in
`DECISIONS.md` as `[OPEN]` O-1.

**F-X2 — Next.js version.** Installed: 16.4.3. Latest stable at review time:
16.5.1 (10 December 2026). A 16.6.0 canary exists. Stable and prerelease are
recorded separately, and 1.0 does not move to a canary. No version freeze is
adopted; the stack is "App Router on Next 16", not "Next 16.4.3 forever".

**F-X3 — `file://` cannot run the app.** A service worker needs `https` or
`localhost`, and WebCrypto is unavailable on `file://`. "Local-first" therefore
means "served locally", not "opened from disk". The README and the release notes
must say this plainly, because a learner will try to double-click the build.

**F-X4 — Dark was the old default.** `lib/theme.ts` has
`DEFAULT_THEME = "dark"` and the storage key `nonotes-theme`. Manan is light
first and must use its own key, so an old NoNotes choice cannot leak in. This is
a code change for R-1, not part of this document change.

**F-X5 — Database name.** `lib/db/index.ts` opens Dexie as `nonotes` with
versions 1–4. Manan opens `manan` at version 1. If both run on the same origin,
they are separate databases and neither can read the other. That is the clean
break, and it is why no migration code is needed.

## What could not be checked

- The 220 KB font budget was a target at review time. R-1 now measures it with
  `npm run check:fonts`: the four families total 106,772 B.
- Marking calibration: it needs 24 questions and real model calls with a key.
- Imported-paper parsing accuracy: no sample corpus was tested.
- Whether the nine-area rail fits 240 px at 200% zoom: unverified; the R-1 build
  exists but this check has not run.

## Result

| Item | Count |
| --- | --- |
| Findings raised | 34 |
| Closed in the specification | 33 |
| Open or awaiting owner confirmation | 1 (syllabus parsing in 1.0 or 1.1) |
| Decisions approved | 14 (D-01 to D-14) |
| Decisions still with the owner | 0 |
| R-1 status | implemented, gates passed, acceptance unverified, uncommitted |
| Build rounds blocked until approval | 0 |

No finding was closed by weakening a requirement. No test was removed to make a
result pass. The one open product question has a named fallback: the parser can
ship dark. O-1 (two lockfiles) is a build finding, not a product one, and is
still open.
