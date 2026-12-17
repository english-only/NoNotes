## Part 8 — Insights, settings and onboarding

This part specifies the two surfaces a learner visits least often and trusts most: **Insights**, which must never lie about a number, and **Settings**, which must never hide a control that changes what the app does. It also covers the first run, because a learner who cannot reach Today in under a minute never sees either surface.

Authorities: `SPEC.md` §16 (the 13 metrics), §17 (settings), §7 (first run), `DECISIONS.md` A-11 (closed metric list), A-14 (marks are estimates), A-15 (BYOK), D-01 (theme), D-07 (keys), `DATA_MODEL.md` §3 (the tables named here). Lines marked `[PROPOSED]` are additions this PRD recommends; they need owner approval before code.

R-1 built the route shells and the appearance control only. **No metric in this part draws a real number yet**, because the `manan` schema lands in R-2. Every table row that names a Dexie table is a contract for R-7 to fill.

---

### 8.1 Insights — the 13 metrics

Thirteen is a closed list (A-11). If a number is not in this table, it is not shown as a metric. The list exists because "everything measurable" produces charts nobody reads and numbers nobody trusts.

#### 8.1.1 The rules that apply to all thirteen

- [8.1.1] Every metric states its **window** and its **denominator** on screen, not in a tooltip. `[16.4]`
- [8.1.2] A metric with fewer than **five** data points prints "Not enough data yet" and draws no line, bar or ring. `[16.5]`
- [8.1.3] Every chart is **hand-built SVG**. No chart library, no canvas chart, no third-party embed. `[16.2]`
- [8.1.4] Insights is **read-only**. No control here changes a due date, a plan block or an interval. `[16.6]`
- [8.1.5] Comparison is always against **the learner's own earlier baseline**. Manan never ranks a learner against other learners, a cohort, a school or a "typical" student. There is no percentile, no league table, no "you are in the top 10%".
- [8.1.6] Every metric has a **plain-English definition** available in place, opened by a "What is this?" disclosure. The copy is the Definition column below, verbatim.
- [8.1.7] Date grouping is the learner's **local** day, not UTC. A session that starts at 23:50 and ends at 00:10 contributes to two local days by its minute split.
- [8.1.8] A metric whose data source is empty shows the empty state, not a zero. Zero is a real value ("you studied 0 minutes today"); "no data" is a different sentence.
- [8.1.9] Numbers are formatted with the learner's locale, but units are fixed: minutes, per cent, count. No abbreviations below 10,000 ("1.2k" is banned).
- [8.1.10] A metric row is a link to its detail view `/insights/[metricId]` and is reachable by keyboard as one link, not by tabbing through its chart parts.
- [8.1.11] The page states the last data point's timestamp ("as of 14:32 today") when a metric is not live.
- [8.1.12] No metric is shown on Today except the four "done today" numbers in SPEC [8.6]. Insights owns the history; Today owns the day.

#### 8.1.2 Metric summary table

| # | Metric | Window | Unit | Primary source | Chart | Detail route |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | Time studied | 7 / 30 / 90 days | minutes | `studySessions` | bar per day, line per course | `/insights/time` |
| M2 | Cards reviewed | 7 / 30 / 90 days | count | `reviewLogs` | bar per day | `/insights/reviews` |
| M3 | Retention | 30 days | % | `reviewLogs` | line, 7-day moving average | `/insights/retention` |
| M4 | Questions answered | 7 / 30 / 90 days | count | `answers` | bar per day, stacked by course | `/insights/questions` |
| M5 | Mean mark | 30 / 90 days, per course | % | `answers` | line per course | `/insights/marks` |
| M6 | Mark trend | last 10 vs previous 10 | percentage points | `answers` | delta card plus two dots | `/insights/marks` |
| M7 | Revision coverage | current, per course | % | `progress` + `topics` | ring per course | `/insights/coverage` |
| M8 | Syllabus completion | current, per course | % | `progress` + `contentPoints` | stacked bar per module | `/insights/syllabus` |
| M9 | Error mix | 30 / 90 days | count and share | `answers.errorKind` | horizontal bars | `/insights/errors` |
| M10 | Error trend | 30 days, split 15/15 | percentage points | `answers.errorKind` | diverging bar | `/insights/errors` |
| M11 | Study streak | current and longest | days | `studySessions` | heat strip, last 12 weeks | `/insights/streak` |
| M12 | Plan adherence | last 7 days | % | `planBlocks` | bar per day plus total | `/insights/plan` |
| M13 | Exam readiness | current, per exam | four numbers | `progress`, `answers`, `exams` | four-part row | `/insights/readiness` |

#### 8.1.3 M1 — Time studied

- **Definition.** Minutes with a study screen open and the tab active, under the single rule in SPEC [17.5]: the count ends at the first of 120 seconds idle, navigation away from a study screen, or 3 hours of continuous counting. It never runs on Settings, Insights or the Library list.
- **Formula.** `sum(studySessions.minutes)` grouped by `studySessions.localDate`, where a session is one row per (day, course, surface). Clock changes and sleeping devices are clamped, never split into negative or absurd durations. `[17.6]`
- **Source.** `studySessions` (`localDate`, `courseId`, `surface`, `minutes`, `startedAt`, `endedAt`).
- **Window and granularity.** Day for bars; 7, 30 or 90 days for the summary; per course for the breakdown.
- **Chart.** Vertical bars, one per local day, ink at 100% for studied days and `--rule` for zero days. A course breakdown is one line per course, capped at five lines plus "Other".
- **Hover.** "Tue 9 Dec · 72 min · Review 40, Practice 32". On keyboard focus the same string is read by `aria-describedby`.
- **Empty state.** "No study time yet. Minutes count while a review, practice, exam or note editor is open." One action: "Start a review".
- **Healthy.** Rising to the daily goal over four weeks; a steady 60–120 minutes beats a single 6-hour burst.
- **Warning.** A 7-day total above 40 hours, or a day above 6 hours, is shown with "Long session. Scores fall when you study tired." Never colour it red; it is information, not a scolding.
- **Drives.** The Plan's minutes-required sentence and the "shorter / longer" proposal on Today.

#### 8.1.4 M2 — Cards reviewed

- **Definition.** The count of review ratings recorded, per day. One card rated once is one review, whatever the grade.
- **Formula.** `count(reviewLogs)` where `reviewLogs.reviewedAt` falls in the window, grouped by local day. Deleted cards keep their logs for history but are excluded from the *current* queue count, not from this metric.
- **Source.** `reviewLogs`.
- **Window and granularity.** Day, with 7/30/90-day totals.
- **Chart.** Bars per day, with a 7-day moving-average line.
- **Hover.** "Wed 10 Dec · 48 reviews · 41 cards, 7 repeats".
- **Empty state.** "No reviews yet. Cards you import or create appear here after the first review."
- **Healthy.** 30–120 per day for an HSC learner with a 90-minute goal.
- **Warning.** A day above 400 is flagged "Very large review day. Retention is likely to fall." No streak pressure.
- **Drives.** The review block length on Today and the next-day forecast on Plan.

#### 8.1.5 M3 — Retention

- **Definition.** The share of reviews rated **Good** or **Easy** in the last 30 days. This is the learner's recall success, not the app's accuracy.
- **Formula.** `count(reviewLogs.grade in {good, easy}) / count(reviewLogs)` over 30 days. Reviews of deleted cards are included only if they happened before the delete.
- **Source.** `reviewLogs.grade`.
- **Window and granularity.** 30 days, plotted as a 7-day moving average so one bad evening does not look like a collapse.
- **Chart.** Line, 40–100% y-axis, with the FSRS target of 90% as a dashed `--rule` line and the value labelled "target 90%".
- **Hover.** "Week of 1 Dec · 87% · 212 reviews".
- **Empty state.** "Retention appears after your first 20 reviews."
- **Healthy.** 85–95%. Above 98% means the intervals are too short; below 80% means they are too long or the material is not understood.
- **Warning.** Two consecutive weeks below 85% with more than 100 reviews triggers the feed item "Your intervals may be too long" (see 8.2).
- **Drives.** The Guide's interval advice and the session proposal's review share. It never changes `request_retention` by itself.

#### 8.1.6 M4 — Questions answered

- **Definition.** Answers that were marked by AI or self-marked, in practice and in exams. Drafts and abandoned answers do not count.
- **Formula.** `count(answers)` where `answers.markedAt != null` in the window, grouped by day and by course.
- **Source.** `answers`.
- **Window and granularity.** Day, with 7/30/90-day totals; stacked by course.
- **Chart.** Stacked bars per day, one colour per course (maximum five plus "Other").
- **Hover.** "Thu 11 Dec · 6 answers · Chemistry 4, Mathematics 2".
- **Empty state.** "No marked answers yet. Answers appear here once they are marked or you mark them yourself."
- **Healthy.** 10–40 marked answers a week in the four weeks before an exam.
- **Warning.** A high count with a falling mean mark is flagged: volume without feedback is not progress.
- **Drives.** Practice block suggestions and the exam-readiness composite.

#### 8.1.7 M5 — Mean mark

- **Definition.** The mean percentage across marked answers, per course. AI marks are estimates and are labelled as such everywhere they appear (A-14).
- **Formula.** For each answer, `percent = awardedMarks / totalMarks * 100`, then the arithmetic mean over the window. Answers with no marks are excluded, and the excluded count is shown ("3 unmarked answers not included").
- **Source.** `answers` (`awardedMarks`, `totalMarks`, `markedBy`: ai or self, `courseId`).
- **Window and granularity.** 30 or 90 days; one line per course; a combined line only when the learner has one course.
- **Chart.** Line per course, 0–100% y-axis, banded 0–49, 50–64, 65–79, 80–89, 90–100 with band labels taken from the HSC description, not invented.
- **Hover.** "Week of 2 Dec · Chemistry 68% · 9 answers".
- **Empty state.** "No marks yet. AI marking is an estimate; your teacher's mark is the official one."
- **Healthy.** A rising line, or a flat line near the learner's band target.
- **Warning.** A 15-point drop between windows is flagged once, with the course named.
- **Drives.** The weakest-course suggestion on Plan and the next-action card.

#### 8.1.8 M6 — Mark trend

- **Definition.** The mean mark of the last 10 marked answers minus the mean mark of the 10 before them. This is a **diff**, not a percentage change, so it is reported in percentage points.
- **Formula.** `mean(last 10) − mean(previous 10)`, per course, over marked answers only.
- **Source.** `answers`.
- **Window and granularity.** The most recent 20 marked answers per course; no date window, because the last 10 answers can span weeks.
- **Chart.** One delta card per course, with two dots showing the two means on a 0–100 scale.
- **Hover.** "Chemistry +6.2 points · last 10: 71%, previous 10: 64.8%".
- **Empty state.** "A trend needs 20 marked answers in a course."
- **Healthy.** Any positive value with a sample of 20.
- **Warning.** Below −10 points with 20 answers is flagged "A drop this size usually means a harder paper, not lost ability." The app must not present a harder paper as decline without saying so.
- **Drives.** "Try a paper on the weakest topic" and the next-action card.

#### 8.1.9 M7 — Revision coverage

- **Definition.** The share of a course's topics studied at least once. "Studied" means at least one of: a note opened and edited on the topic, a review on a card linked to the topic, or a marked answer on a question linked to the topic.
- **Formula.** `count(topics with any study event) / count(topics in the course)` × 100. Topics with no content points are excluded from the denominator and listed as "no syllabus mapping".
- **Source.** `topics`, `progress`, `reviewLogs`, `answers`.
- **Window and granularity.** Current, per course, with the course's module structure underneath.
- **Chart.** One ring per course, 0–100%, with the count beside it ("14 of 19 topics").
- **Hover.** Ring: "Chemistry · 14 of 19 topics studied · 5 untouched". Module bar: module name, topics studied, share.
- **Empty state.** "No topics yet. Topics come from the syllabus you import or the course you add."
- **Healthy.** Above 70% eight weeks before the exam.
- **Warning.** A topic untouched 21 days before the exam is flagged, once, by name.
- **Drives.** Today's next action ("new topic in a course with the least revision coverage").

#### 8.1.10 M8 — Syllabus completion

- **Definition.** The share of syllabus content points marked covered. A content point is covered when the learner marks it, or when a note is linked to it and has more than 40 words.
- **Formula.** `count(progress.covered = true) / count(contentPoints for the course's syllabus version)` × 100, per course. The join is the D-08 `courseSyllabus` table, so the two courses that share a syllabus document can have different completion.
- **Source.** `contentPoints`, `progress`, `courseSyllabus`.
- **Window and granularity.** Current, per course and per module.
- **Chart.** Stacked horizontal bar per module, with the course total above it.
- **Hover.** "Module B · 12 of 16 points covered · 75%".
- **Empty state.** "No syllabus imported. Completion needs a syllabus document." Action: "Import syllabus".
- **Healthy.** Above 80% two weeks before the exam.
- **Warning.** A module at 0% with an exam inside 14 days is flagged by name.
- **Drives.** The "Fit" sentence on Plan: required minutes per day to finish.

#### 8.1.11 M9 — Error mix

- **Definition.** The count per error kind, and each kind's share of all tagged answers. The six kinds are closed (A-10): knowledge, method, reading, careless, timing, language.
- **Formula.** `count(answers)` grouped by `answers.errorKind`; share = count / all tagged answers. Untagged answers are counted separately as "untagged", never folded into a kind.
- **Source.** `answers.errorKind`, with `errorOverrides` applied where the learner corrected a kind.
- **Window and granularity.** 30 or 90 days; per course filter; per kind.
- **Chart.** Horizontal bars sorted by count, one ink hue per kind at fixed lightness, with counts at the end of each bar.
- **Hover.** "Method · 24 answers · 31% of tagged answers".
- **Empty state.** "No errors tagged yet. Tag an error when you review a marked answer."
- **Healthy.** No single kind above 40% of tagged errors.
- **Warning.** The same kind three answers in a row is flagged, linking to the practice filter for that kind.
- **Drives.** Practice sessions filtered to the top error kind ("practice on the weakest error kind" on Today).

#### 8.1.12 M10 — Error trend

- **Definition.** The change in the share of the **top error kind** over 30 days, split into the first 15 and the last 15.
- **Formula.** `share(last 15 days) − share(first 15 days)` for the kind with the highest 30-day count; reported in percentage points with the kind named.
- **Source.** `answers`.
- **Window and granularity.** 30 days, fixed; per course.
- **Chart.** One diverging bar: positive is improving (the error shrank), negative is worse, labelled "share of Method errors: 31% → 19%".
- **Hover.** "Method · first 15 days 31% · last 15 days 19% · −12 points".
- **Empty state.** "A trend needs tagged errors in both halves of the month."
- **Healthy.** Any shrinking top error.
- **Warning.** A growing top error across two windows is flagged once.
- **Drives.** The error-mix section of Today's plan and the practice suggestion.

#### 8.1.13 M11 — Study streak

- **Definition.** Consecutive local days with at least one study action: a review, a marked answer, or five minutes of study time. Opening the app is not a study action.
- **Formula.** Walk local dates backwards from today; stop at the first day with no action. Longest streak is the maximum run in the record.
- **Source.** `studySessions`, `reviewLogs`, `answers`.
- **Window and granularity.** Current streak, longest streak, and a 12-week heat strip.
- **Chart.** Twelve columns of seven cells; four intensity steps of the indigo tint, plus `--rule` for no action. A legend states the steps.
- **Hover.** "Tue 9 Dec · 72 min · review and practice".
- **Empty state.** "No streak yet. One review today starts it."
- **Healthy.** A streak that matches the learner's real capacity; breaks are not punished.
- **Warning.** **None.** A broken streak is not a warning, not a modal, and never a loss. This is the anti-gamification rule (A-07) applied to the one metric that looks like a game.
- **Drives.** Nothing. It is the only metric with no action attached, on purpose.

#### 8.1.14 M12 — Plan adherence

- **Definition.** The share of planned blocks completed in the last 7 days. A block is completed when its start button led to a session of at least five minutes, or the learner marked it done.
- **Formula.** `count(planBlocks.completedAt in last 7 days) / count(planBlocks scheduled in last 7 days)` × 100. Blocks moved to a future day count in the day they land, not the day they left. Dropped blocks count as not completed.
- **Source.** `planBlocks`.
- **Window and granularity.** 7 days, per day and total.
- **Chart.** Seven bars, completed portion in indigo, missed portion in `--rule`, with the total above.
- **Hover.** "Wed 10 Dec · 3 of 4 blocks · Review, Practice, Topic".
- **Empty state.** "No plan yet. Blocks appear once Plan proposes a week."
- **Healthy.** 70–90%. Above 95% may mean the plan is too easy, and the app says so once.
- **Warning.** Two weeks below 50% triggers the feed item "Your plan may be too ambitious", linking to goal settings.
- **Drives.** The daily-goal suggestion and the plan's block count.

#### 8.1.15 M13 — Exam readiness

- **Definition.** Per exam, four numbers that answer "can I sit this?" — revision coverage, syllabus completion, mean mark, and days left. There is **no single readiness score**, because one number would hide which part is weak.
- **Formula.** Four values: M7 and M8 for the exam's course; M5 restricted to that course; `examDate − today` in days. A fifth line states the required minutes per day to finish the syllabus, from Plan's Fit calculation.
- **Source.** `exams`, `progress`, `contentPoints`, `answers`.
- **Window and granularity.** Current, per exam, soonest first.
- **Chart.** A four-cell row per exam with a small progress bar per cell; the days cell is a number, not a bar.
- **Hover.** "Chemistry Paper 2 · coverage 78% · syllabus 64% · mean mark 71% · 23 days".
- **Empty state.** "No exams yet. Add an exam date to see readiness." Action: "Add exam".
- **Healthy.** Coverage and completion above 70%, mean mark in the learner's band, days left above 14.
- **Warning.** Any cell below 50% inside 21 days is named on Today as well, once per day.
- **Drives.** Today's countdown, the exam block suggestion, and the "Fit" sentence on Plan.

#### 8.1.16 Integrity checks per metric

Every metric must be checkable against its own source. These are the invariants a test suite asserts on seeded data, so a wrong number is a failing test and not a slow discovery.

| # | Invariant | Check |
| --- | --- | --- |
| M1 | Daily bars sum to the period total | `sum(daily) == total` for every window |
| M1 | A day with no session shows 0, not an empty cell | every local day in the window has a bar |
| M2 | Reviews equal graded logs | `count(bars) == count(reviewLogs in window)` |
| M3 | Denominator is stated and equals the window count | detail view prints both numbers |
| M3 | Rating filter is exact | only `good` and `easy` count in the numerator |
| M4 | Untagged and unmarked answers are excluded | marked-at filter applied before counting |
| M5 | Excluded answers are reported | "N unmarked not included" equals `count(answers) - count(marked)` |
| M6 | The two samples are disjoint | the last 10 and the previous 10 share no answer id |
| M7 | Coverage denominator equals the course's topic count | `count(topics)` for the course, minus unmapped |
| M8 | Completion uses the joined syllabus version | `courseSyllabus` lookup, not the newest document |
| M9 | Shares sum to 100% of tagged answers | `sum(kinds) + untagged == count(answers)` |
| M10 | Halves are the same length | both halves are 15 local days |
| M11 | Streak dates are contiguous local days | no gap inside the run |
| M12 | Moved blocks count once | a block id appears in exactly one day's denominator |
| M13 | Every cell names its own window | four labels, never one date range |

If any invariant fails, the metric shows the error state in its tile ("This number could not be checked") rather than a possibly wrong value. A wrong number on this page costs more trust than a missing one.

#### 8.1.17 Metric detail view

- `/insights/[metricId]` shows one metric, its definition, its window control (7/30/90 days where the metric supports it), its full chart, its table of values, and its data-source note ("from 212 reviews between 1 Nov and 30 Nov").
- The route validates `metricId` against the closed list and returns `notFound()` otherwise.
- Detail views add no new numbers. If a value cannot be computed from the same source, it does not appear here either.
- Each detail view has "Export this table" (CSV) and "Copy summary" (plain text of the definition, window and current value).

---

### 8.2 The Insight feed

Insights is not only charts. Above the grid sits a short feed of observations. Ten cards at most, newest first, each with one sentence, one number, and one action.

#### 8.2.1 Rules

- [8.2.1] **Rule-based first.** Every observation comes from a named rule over the 13 metrics. No key is needed to see any of them.
- [8.2.2] **No invented numbers.** An observation repeats a value the metric already shows, with its window.
- [8.2.3] **One action each.** The action is a link that opens the surface where the learner can do something: Review, Practice with a filter, Plan, Settings, or a specific topic.
- [8.2.4] **Quiet by default.** No observation appears twice for the same cause in 14 days. Dismissed observations stay dismissed.
- [8.2.5] **No celebration.** There is no confetti, no "great job", no badge. Evidence and a next step only.
- [8.2.6] **One per cause.** If two rules fire on the same cause, the higher-priority rule wins.

#### 8.2.2 The rule catalogue for 1.0

| ID | Rule | Fires when | Sentence | Action |
| --- | --- | --- | --- | --- |
| F1 | Retention falling | M3 below 85% for 2 weeks, ≥ 100 reviews | "Your retention is 82% over 14 days. Intervals may be too long." | "Review the hardest cards" → Practice, filter low stability |
| F2 | Retention high, coverage low | M3 above 96%, M7 below 50% | "Reviews are going well, but 9 topics are untouched." | "Study a new topic" → Courses |
| F3 | Error concentration | M9 top kind ≥ 40% | "Method errors are 44% of your tagged answers." | "Practise Method questions" → Practice, filtered |
| F4 | Mark drop | M6 ≤ −10 points, 20 answers | "Marks fell 12 points across your last 20 answers." | "Open the last paper" → Exams |
| F5 | Exam pressure | M13 any cell below 50%, ≤ 21 days | "Chemistry Paper 2 is in 18 days and 3 modules are under 50%." | "See what is left" → Course detail |
| F6 | Plan too ambitious | M12 below 50% for 14 days | "You completed 46% of planned blocks in two weeks." | "Adjust the daily goal" → Settings |
| F7 | Study time falling | M1 down 40% week on week | "Study time fell from 6h to 3.5h this week." | "Plan the week" → Plan |
| F8 | Untagged answers | untagged answers ≥ 10 | "12 marked answers have no error tag." | "Tag errors" → Practice, untagged filter |
| F9 | Coverage milestone | M7 crosses 75% for a course | "Chemistry coverage is now 76%." | "Continue Chemistry" → Course detail |
| F10 | Syllabus unfinished | M8 below 60%, ≤ 30 days to exam | "61% of the Chemistry syllabus is covered with 27 days left." | "Import or open syllabus" → Library |

Rules F9 is the only positive one; it still ends in an action, not applause. Every rule's thresholds live in one module (`lib/insights/rules.ts`, `[PROPOSED]`) so they can be tested and tuned without touching UI.

#### 8.2.3 The optional AI coach `[PENDING OWNER]`

**Status.** This is an addition to the approved scope. It is outside 1.0 until
the owner approves it. If approved, it is a network action and must be added to
the offline boundary in SPEC §6.4.

- **What it is.** One card at the top of the feed, "Coach summary", that writes four to six sentences over the same numbers. It is a summary, never a new metric.
- **Input.** A compact JSON of the 13 values, their windows and the learner's goal, plus the last three feed rules. Nothing else: no notes, no questions, no papers, no personal data.
- **Prompt constraints.** It must name the window for every number, must not invent a number, must not compare the learner with anyone else, must end with one action it recommends, and must say "estimate" if it mentions a mark.
- **Without a key.** The card is absent, not disabled-looking. The rule-based feed is complete without it (A-15).
- **With a key.** Cached for 24 hours; regenerating costs a request and says so. The card carries "AI summary · estimate" and a link to turn it off.
- **Failure.** A failed call shows the rule feed only, with one quiet line: "The coach summary is unavailable. Nothing else is affected."
- **Never.** The coach cannot change the plan, the schedule, a due date, a mark or a note. It has no tools.

No AI planning suggestion is specified in this part. If one is added to Plan
later, it is also `[PENDING OWNER]` and also a network action, because it sends
the learner's dates and coverage to a provider.

---

### 8.3 Insights layout, filters and export

#### 8.3.1 Layout

- Header: "Insights", one sentence of scope ("Your own numbers, compared with your own past"), and the as-of timestamp.
- Coach card (if enabled), then the feed (if any), then the metric grid.
- Grid: three columns at 1440 px, two at 1024 px, one at 390 px. Each tile is a link, 150–190 px tall, and shows the metric name, the current value, the window, the chart, and the denominator line.
- Under the grid: "What Manan does not measure" — a short honest list: no time on other apps, no sleep, no attendance, no comparison with classmates.
- Empty account: one panel, "Insights starts after your first review", with two actions: "Start a review" and "Add a course".

#### 8.3.2 Filters

- **Window:** 7, 30, 90 days. Default 30. Remembered per learner.
- **Course:** all courses or one. Remembered. M11, M12 and M13 ignore the course filter and say so, because a streak or a plan is global.
- **Reset:** one control restores "all courses, 30 days".
- Filters live in the URL (`/insights?window=30&course=...`) so a reload keeps them and a link can be shared with yourself. D-05.
- A filtered view states the filter in the tile subtitle ("Chemistry · 30 days"), so a screenshot is never ambiguous.

#### 8.3.3 Baseline comparison

- Each line chart draws the learner's **previous window** as a faint dashed line behind the current one, labelled "previous 30 days".
- The tile states the delta in words: "4 points above your last month", "12 minutes a day below your last month".
- There is no target line except FSRS 90% retention, which is a system parameter, not a judgement about the learner.

#### 8.3.4 Export

- "Export Insights" writes one `.json` with every metric's values and windows, and one `.csv` per metric the learner selects.
- The export includes definitions and windows, so the file is readable without the app.
- The export excludes notes, answers, questions and keys. It is numbers, not content.
- A printed view (`@media print`) shows the 13 tiles in one column, black on white, no chart colour, with the as-of line.

---

### 8.4 Settings — tab by tab

Settings is one route with seven tabs. The tab lives in the URL (`/settings?tab=appearance`) so a link opens the right panel. At 390 px the tabs become a select, not a horizontal scroller.

The rule for every control: **it says what it changes, it changes immediately, and it can be undone.** No "Save" button on this page except where a secret is involved.

#### 8.4.1 Appearance

| Control | Options | Default | Behaviour |
| --- | --- | --- | --- |
| Theme | Light, Dark, Follow system | Light (D-01) | Applies at once, stored under `manan-theme`; "system" stores no key |
| Contrast | Standard, High | Standard | Adds the high-contrast token set `[PROPOSED]` |
| Text size | 15, 16, 17, 18 px | 16 | Sets the root font size; every `rem` follows |
| Density | Comfortable, Compact | Comfortable | Adjusts row height and spacing tokens, never font size |
| Motion | Full, Reduced | Full | Writes the same preference the OS media query reads; reduce is honoured either way |
| Text width | Narrow, Wide | Narrow | Caps the note editor measure at 68 or 82 characters |

- The preview line under each group shows a live sample: body text, a heading, a rule and a link.
- The theme control is built (R-1). Contrast, text size, density, motion and width are `[PROPOSED]` for R-3.
- Changing theme is instant and does not reload. No flash on the next load, because the pre-paint script reads the same key.

#### 8.4.2 Study

| Control | Range | Default | Behaviour |
| --- | --- | --- | --- |
| Daily goal | 15–480 min, step 15 | 90 | Feeds Today's proposal and Plan's Fit |
| Preferred study window | Start and end time | 16:00–21:00 | Used only to place blocks, never to nag |
| Session length | 15–90 min, step 5 | 25 | The default block length when Plan proposes |
| Exam dates | Course, paper, date | none | Add, edit, remove; drives countdown and readiness |
| Syllabus year | Per course | newest | Which syllabus version progress is measured against |
| Week start | Monday, Sunday | Monday | Affects Plan and calendar only |

- Every change here shows its effect in one sentence: "A 90-minute goal suggests one review and one study block on a school night."
- Removing an exam asks once and keeps its marks and answers; only the countdown goes.

#### 8.4.3 AI

- **Provider.** Gemini, OpenAI-compatible, or custom endpoint. One active provider at a time (A-15).
- **Key.** Paste, validate with a test call, and see the model list. Three states: no key, key in this session, key remembered (encrypted).
- **Remember.** Off by default (D-07). Turning it on asks for a passphrase, shows its strength, and states that a forgotten passphrase cannot be recovered.
- **Forget key.** Always visible when a key exists; one click, no confirmation dialog, with an undo toast for 10 seconds.
- **Model.** A select from the provider's list, plus a manual field when discovery fails.
- **Budget.** Two settings: a monthly token ceiling and a warning at 80%. The app estimates cost from published prices and says "estimate". There is no app credit in 1.0.
- **Test connection.** One button, one result line: reachable, blocked by CORS, unauthorised, or rate-limited. It never prints the key.
- **What leaves the device.** A short, permanent paragraph: the text you send for marking, the question for the tutor, the numbers for a coach summary. Nothing else.
- **Without a key.** The tab explains which features stop working and links to the non-AI path for each.

#### 8.4.4 Data

| Control | Behaviour |
| --- | --- |
| Export all | One JSON file plus a `library/` folder of sources; progress with a count; filename `manan-export-YYYY-MM-DD.json` |
| Import | Choose a Manan export, validate with zod, dry-run summary (courses, notes, cards, reviews), then merge or replace |
| Backup | `[PROPOSED]` one-click copy of the export to a chosen folder, with a reminder if no backup in 30 days |
| Restore | Replace all data from a backup; requires typing `replace` |
| Storage | Estimated size per table, total, and whether storage is persisted; "Request persistent storage" when not |
| Delete all data | Typed confirmation `delete`, then a 5-second undo window, then deletion; keys are deleted too |

- Import never overwrites silently: merge keeps both and reports duplicates; replace states what will be lost, by count.
- A failed import leaves the database unchanged; the report says which row failed and why.

#### 8.4.5 Notifications

- 1.0 ships **no push notifications**, because a local-first app has no server to push and a fake reminder would need an external service. `[PROPOSED]`
- 1.1 may add **local** reminders, scheduled by the service worker while the app is installed: a review reminder at the learner's study window, one per day maximum, off by default.
- The tab is present in 1.0 only if something ships; otherwise it is absent rather than a teaser. If present, it states plainly: "Reminders only work while Manan is installed and the browser is running. They are not cloud push."

#### 8.4.6 Accessibility

- Reduced motion (mirrors the Appearance control).
- Larger targets: 44 px minimum instead of 32 px for icon buttons.
- Underline links always.
- Screen-reader hints: turn on extra `aria-describedby` text for charts and review buttons.
- Keyboard shortcuts: enable or disable the single-key shortcuts, and show the list.
- "Report an accessibility problem" opens a prefilled local note; it does not send anything.

#### 8.4.7 About

- Version, build date, and the branch of record.
- **Marks are estimates** (A-14), stated here as well as at every mark.
- Font licences: Fraunces, Public Sans, JetBrains Mono and Tiro Devanagari Hindi, each OFL, with the licence text available in place.
- Credits: NESA syllabus structure is learner-imported; no NESA text is shipped (A-16).
- Diagnostics: local only — database version, table counts, last error message, storage estimate. Copy to clipboard. **No telemetry, no analytics, no crash reporting.**
- Links: the source repository, the privacy statement (one page, no cookies), and the changelog.

---

### 8.5 Onboarding and first run

#### 8.5.1 The four steps (SPEC §7)

1. **Pick courses.** Searchable, grouped by key learning area, multi-select, each row shows the syllabus year. Nothing is written until "Continue".
2. **Set a daily goal.** Slider plus number field, 15–480 in 15s, default 90, with the sentence "A 90-minute day suggests one review and one study block."
3. **Add exams** (optional). Course, paper, date; skip is a plain button.
4. **Import syllabus** (optional). A file the learner already has, parsed locally, with a page-count preview before it is saved.

- [8.5.1] Steps 3 and 4 can be skipped; after step 2, "Start with today" goes straight to Today. `[7.3]`
- [8.5.2] The whole path to Today is under 60 seconds when the learner picks courses and accepts the default goal. `[7.4]`
- [8.5.3] Closing the tab mid-way keeps the completed steps; the next open resumes at the first unfinished one.
- [8.5.4] Cancelling at step 1 leaves no course rows. `[7.2]`
- [8.5.5] After the first run, steps 3 and 4 appear on Today as one dismissible card, never a modal.
- [8.5.6] The first-run screens use the same shell and tokens as the app. There is no separate wizard theme.

#### 8.5.2 The empty Today after first run

- The plan pane says what it will do once there is material: "Add a note or import a source, and Today will propose a review." One action: "Add your first note".
- The material pane is empty with a single button, not a fake note.
- The four "done today" numbers show zeros, not dashes, because zero is true.

#### 8.5.3 The second run

- No wizard. If a learner removes every course, Today shows the course step again but the goal and any exams stay.

---

### 8.6 Help and copy

- **In-place help.** Every metric, every advanced setting and every AI control has a one-paragraph disclosure. There is no separate manual and no external help site in 1.0.
- **Empty states do the teaching.** Each one names the next action and why it matters: "No sources yet. Import a PDF or paste a link, and Manan can cite it while you study."
- **Error copy** states what happened, what was kept, and the next action. It never blames the learner and never shows a raw stack.
- **The one manual page** is `/about` inside Settings: what the app does, what it stores, what it sends, and what it cannot do.
- **No tours, no coach marks, no tooltips that block the UI on first run.** The first-run steps are the tour.

---

### 8.7 Keyboard and screen-reader behaviour

- Settings tabs are a `tablist` with arrow-key navigation; the panel is `role="tabpanel"` and is focused on change.
- Every control is reachable and operable by keyboard; a theme radio group uses arrow keys and Space, not a mouse-only segmented control.
- Sliders (goal, session length) are real `input[type=range]` with `aria-valuetext` in minutes, plus a number field for exact entry.
- Charts expose a text summary as their accessible name and a hidden data table with the same values, reachable by one key ("Show data table").
- Metric tiles announce "Retention, 87 per cent, 30 days, 212 reviews" as one string, then the link.
- The feed's dismiss button is a real button with a label that names the observation.
- Focus returns to the triggering control after any dialog closes. No focus trap outside dialogs.

---

### 8.8 Acceptance criteria

1. Every one of the 13 metrics renders from real data with its window and denominator visible, or the exact "not enough data" copy; none shows a chart below five points.
2. No Insights control writes to `reviewLogs`, `answers`, `planBlocks` or `cards`. A read-only test asserts zero writes on a full page visit.
3. Every feed observation has exactly one action link, and the link opens the right route with the right filter.
4. Dismissing a feed item hides it for 14 days and survives reload.
5. With no key, the coach card is absent and every rule-based item still shows.
6. Settings changes apply without a reload and persist across reload; the theme key is `manan-theme` and `nonotes-theme` is ignored.
7. "Forget key" removes the ciphertext and the in-memory key; a grep of IndexedDB and the export finds neither.
8. Export then import into a fresh profile restores every count in the 13 metrics to the same value.
9. Delete all data leaves no rows in any `manan` table and no key; the app returns to the first-run state.
10. Every control and chart passes keyboard-only operation and reads correctly with a screen reader at 200% zoom.
11. `npm run check:contrast` covers every token used in both themes; no setting creates a failing pairing.
12. Printed Insights fits one column at A4, black on white.

---

### 8.9 Open questions

| # | Question | Why it matters | Proposed answer |
| --- | --- | --- | --- |
| 1 | Should the coach summary exist at all in 1.0? | It is the only AI in Insights, and the page works without it. | Ship it behind a key, off until the learner turns it on. |
| 2 | Does revision coverage count a note opened but not edited? | It changes M7 by several points. | No: opened-only is not studying. |
| 3 | Should the streak break show a repair token? | That is gamification, banned by A-07. | No. |
| 4 | Is `library/` in the export a folder or a ZIP? | Part 5 must decide once. | One JSON plus a folder for 1.0; ZIP only if a folder cannot be written. |
| 5 | Do notifications belong in 1.0 at all? | A teaser tab is worse than no tab. | No tab unless local reminders ship. |
| 6 | Should Settings remember the last tab? | Convenience against predictability. | Yes, but a deep link wins. |
| 7 | What is the default text size for an HSC learner on a laptop? | 16 px is the safe answer; 17 px reads better in the editor. | 16 px globally, 17 px in the note editor. |
| 8 | Does high contrast count as a fifth theme or a modifier? | D-02 warns that a third theme needs its own selector and gate entry. | A modifier that overrides tokens under `[data-contrast="high"]`, gated like a theme. |
