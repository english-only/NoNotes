## Part 6 — Study surfaces

This part covers the four places a learner spends study time: **Today**,
**Plan**, **Courses** and **Library**. Review, Practice, Exams and Tutor are in
Part 7; Insights and Settings are in Part 8. Every rule below assumes `SPEC.md`
and `DATA_MODEL.md` are authoritative. Where this part adds detail the SPEC does
not fix, the addition is marked `[PROPOSED]`. Where the SPEC and an earlier draft
disagree, §6.7 records the conflict and the resolution.

Every feature is written in the same shape:

- **Seen** — what is on screen, in order, with the exact controls.
- **States** — every state the surface can be in, including empty, error and
  first run.
- **Accept** — what must be true for the feature to pass review.
- **AI** — whether a key is needed. `No` means the feature returns a real result
  with no network.
- **Offline** — what happens with no connection.
- **Touches** — the files or areas that carry the work.

---

## 6.1 Today — the split workspace

Today is the home route, `/`, and the only screen that shows the day and the
material at once. It is two panes: the plan on the left, the material on the
right. `[8.1]`

### 6.1.1 The frame

**Seen.** A page header with the greeting and the date on the left, and the
sample-state badge only while the app is in its R-1 shell state. Below the
header, the split: left column `minmax(0, 0.95fr)`, right column
`minmax(0, 1.05fr)`, separated by a 1 px rule, 32 px gap, both starting at the
same top line. The left column scrolls independently of the right column above
1024 px. The whole page keeps the 68-character measure for prose inside the
right pane. `[5.9]`

**States.**

| State | What shows |
| --- | --- |
| First run, step 1 done | Greeting, date, no courses card with "Pick your courses" |
| Normal day | Both panes, proposal, next action, blocks |
| Exam inside 14 days | Exam countdown is the first item under the header `[13.5]` |
| All work done | Proposal says the day is clear, one card offers "Look ahead" |
| No key | Inline note on the blocks that need one `[8.9]` |
| Offline | Everything except the AI-gated actions; no banner if the shell is cached |
| Error in the note pane | The note pane shows a retry control; the day pane stays usable |

**Accept.** The two panes share a top edge at 1024 px and up. Below 1024 px
there is one column, plan first. No horizontal scroll at 390, 1024 and 1440 px.
The route renders its shell before data resolves, so a slow database never
shows a blank page.

**AI.** No.

**Offline.** Yes, fully, after one visit `[8.9]`.

**Touches.** `app/(workspace)/page.tsx`, `app/(workspace)/_components/`,
`components/ui/`, `lib/db/repositories/`, `lib/domain/today.ts` `[PROPOSED]`.

### 6.1.2 Greeting, date and exam countdown

**Seen.** A greeting that uses the local time of day (morning, afternoon,
evening, late), the learner's first name only if one was set in first run, and
the full weekday and date, for example "Good evening, Priya · Saturday 13
December". The date is set in mono with tabular figures `[4.3]`. To its right,
the nearest exam: "Biology · 24 days", or, when there is no exam, "No exam
added — add one". Inside 14 days the line becomes a saffron-ruled card that sits
above the session proposal `[13.5]`.

**States.**

| State | What shows |
| --- | --- |
| No exam records | "No exam added" with an "Add an exam" link to `/exams` |
| Exam today | "Biology · today" and the paper name |
| Exam passed, not archived | Hidden from the countdown; the exam list keeps it |
| Several exams | The nearest one only; the rest are in Plan and Exams |
| Clock changed | The date re-derives on focus; no stale day label |

**Accept.** The countdown uses the local calendar date, not UTC. The date and
the countdown never disagree after midnight. The line reads in under 2 seconds
without a network.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/_components/today-header.tsx` `[PROPOSED]`,
`lib/domain/today.ts`, `exams` table reads.

### 6.1.3 Session proposal

**Seen.** One card, one sentence, two buttons. The sentence names the length and
the reason: "A 90-minute day fits one review block and one study block. Two
papers are due before the next exam." The buttons are **Shorter** and
**Longer**. The proposed length starts from the daily goal, subtracts minutes
already studied today, and is bounded by what is actually due `[8.3]`. The
card never shows a percentage ring or a target the learner did not set.

**Rules.**

1. `base = dailyGoalMinutes - minutesStudiedToday`, floored at 0.
2. `dueWork = dueReviews × 8 s + duePracticeQuestions × 90 s + suggestedTopic
   minutes`, capped at 4 hours `[PROPOSED]`.
3. `proposal = clamp(min(base, max(dueWork, 15)), 15, 480)`.
4. **Shorter** subtracts 25%, in 15-minute steps, floor 15 `[PROPOSED]`.
5. **Longer** adds 25%, in 15-minute steps, ceiling 480 `[PROPOSED]`.
6. A manual change lasts for the day only. It does not rewrite the goal.
7. With nothing due and no courses, the card says so and links to `/courses`.

**States.**

| State | What shows |
| --- | --- |
| Default | Proposal at the goal, both buttons enabled |
| At floor | Shorter disabled, with a title explaining why |
| At ceiling | Longer disabled |
| No courses | "Nothing to plan yet" and the picker link |
| All done | "You have finished today's plan" and the finished time |
| Goal changed elsewhere | Proposal recomputes on return; a note says it did |

**Accept.** The sentence always matches the number shown. Buttons are 44 px
minimum `[5.11]`. The proposal is computed with the injected clock, so a test at
a fixed time gets one answer.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/domain/session-proposal.ts` `[PROPOSED]`,
`app/(workspace)/_components/session-proposal.tsx` `[PROPOSED]`, `meta` reads
for the goal.

### 6.1.4 Next action

**Seen.** One card with an eyebrow ("Next action"), a heading of at most eight
words, one sentence of why, and one primary button. The card is the highest
ranked item from the fixed five-step order `[8.4]`; the rest of the order is not
listed, so the learner is never asked to choose between five good options.

**Ranking order.** Stop at the first rule that yields an item.

| Rank | Rule | Source |
| --- | --- | --- |
| 1 | Overdue review: any card with `dueAt < now` | `cards` |
| 2 | Exam in 7 days or fewer with an unmarked imported paper | `exams`, `papers`, `answers` |
| 3 | New topic in the course with the lowest revision coverage | `topics`, `progress` |
| 4 | Practice on the weakest error kind | `answers.errorKinds` |
| 5 | Read the next syllabus point not yet covered | `progress`, `contentPoints` |

**Tie-breakers** `[PROPOSED]`, applied in this order so the answer is stable:

1. Higher count of due items wins (overdue cards, unmarked papers).
2. Sooner deadline wins.
3. Lower coverage percentage wins, to the nearest whole percent.
4. Higher count of the error kind in the last 30 days wins.
5. Lower syllabus order wins.
6. Lower course `order`, then lower id, as the final deterministic tie-break.

**States.**

| State | What shows |
| --- | --- |
| Rank 1 | "Review 18 cards that are due" + "Start review" |
| Rank 2 | "Attempt Biology 2023 Paper 2 — unmarked" + "Open paper" |
| Rank 3 | "Start Reproduction, your least-revised topic" + "Open topic" |
| Rank 4 | "Practise missing-cause answers" + "Start practice" |
| Rank 5 | "Read Energy transformations" + "Open syllabus" |
| Nothing qualifies | "Add a course or a source to get a next action" |

**Accept.** The card never offers an action that needs a key without saying so
`[1.4]`. The chosen item opens in one click, in the same tab. The ranking is a
pure function over stored rows, with a unit test per rank and per tie-breaker.

**AI.** No.

**Offline.** Yes. Ranks 1, 2, 3 and 5 need no network; rank 4 uses stored answers.

**Touches.** `lib/domain/next-action.ts` `[PROPOSED]`, card component,
repository reads for `cards`, `exams`, `papers`, `answers`, `topics`,
`progress`.

### 6.1.5 Today's blocks

**Seen.** Up to four rows: **Review**, **Practice**, **Study a topic**, **Paper**.
Each row shows an icon, the kind, a one-line reason, a time estimate in mono, and
its own start button. Rows are ordered by the next-action rank, not by a fixed
order `[8.5]`. A row that cannot run today is absent, not disabled. The total of
the estimates never exceeds the proposal by more than 15 minutes `[PROPOSED]`.

**States.**

| State | What shows |
| --- | --- |
| Due review | Review row with count and estimate |
| No cards | Review row absent; no "0 cards" row |
| No papers | Paper row absent, with a small "Import a paper" link in its place |
| Topic suggested | Study a topic row with the topic name |
| Weak error kind | Practice row naming the kind |
| Suggestion needs a key | A key icon and "needs your key" inside the row |
| Block started | The row shows a running state and a stop control |

**Accept.** Every start button opens the right flow with its context, not a
generic area. Starting a block writes a `studySessions` row only when the block
ends `[DATA_MODEL 3.23]`. Estimates are whole minutes.

**AI.** Practice generation rows and paper marking say when a key is needed; the
row itself is built without AI.

**Offline.** Review, study and imported-paper practice work. Generated practice
and AI marking do not; the row says so.

**Touches.** `app/(workspace)/_components/today-blocks.tsx` `[PROPOSED]`,
`lib/domain/today.ts`, review and practice entry points (Part 7).

### 6.1.6 Done today

**Seen.** Four numbers in a single row, each with a label: minutes studied, cards
reviewed, questions answered, topics touched `[8.6]`. Numbers are mono and
tabular. No ring, no streak flame, no confetti. A learner with no activity sees
zeros, not an empty state.

**Rules.**

1. Minutes use the single definition in `SPEC [17.5]`, summed from
   `studySessions.minutes` for the local day.
2. Cards reviewed counts `reviewLogs` rows with `reviewedAt` inside the day.
3. Questions answered counts `answers` rows created in the day, marked or not.
4. Topics touched counts distinct `topicId` values with any study action today.
5. The block updates on return from a flow, not on a timer.

**States.** Zero day, partial day, goal met (the number turns indigo, no badge),
day rolled over at local midnight (resets on focus).

**Accept.** Each number is checkable against one query, and its window is on
screen as "today" `[16.4]`. No animation when the number changes, only a 120 ms
colour transition `[4.4]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/_components/done-today.tsx` `[PROPOSED]`,
`lib/domain/time-studied.ts` `[PROPOSED]`, `lib/study-metrics.ts` (CHANGE).

### 6.1.7 The material pane

**Seen.** A panel with a title row (topic name, course name, a "Open in Library"
link) and four tabs: **Note**, **Sources**, **Questions**, **Syllabus** `[8.8]`.
The note tab is the Library editor, in place and editable `[8.7]`. The tab
choice is remembered per learner, not per URL `[PROPOSED]`.

**Tabs.**

| Tab | Content |
| --- | --- |
| Note | The topic's note in the editor; creates one on first keystroke |
| Sources | Sources attached to the topic, each with page count and type |
| Questions | Questions for the topic, with mark value and last result |
| Syllabus | The topic's content points with a covered checkbox |

**Fallback when no topic is open.** The most recent note; if none, the course
touched last; if none, the course picker card `[8.7]`. The pane always names
which rule chose its content, in small text, so the learner is not surprised
`[PROPOSED]`.

**States.**

| State | What shows |
| --- | --- |
| Topic chosen, empty note | Editor with the placeholder "Start writing" |
| No note yet | "Write the first note for this topic" |
| No sources | "Add a source" with the three import routes |
| No questions | "Questions appear after you import a paper" |
| Save pending | "Saving…" in the title row |
| Save failed | "Not saved — retry" with the last good time |
| Offline | Same as online, except image upload if the blob is missing |

**Accept.** Typing in the pane and reloading keeps the text. The tabs keep
keyboard focus order. Switching tabs never discards an edit; an unsaved edit is
flushed on tab change `[PROPOSED]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/_components/material-pane.tsx` `[PROPOSED]`,
`components/editor/` `[PROPOSED]`, `lib/db/repositories/notes.ts`.

### 6.1.8 First run on Today

**Seen.** Until the first run is complete, the day pane shows the steps that
remain as one dismissible card on Today, not a modal `[7.3]`: "Add your exams"
and "Import a syllabus", each with a link. The card disappears when both are
done or dismissed, and never returns `[PROPOSED]`. Step 1 (courses) and step 2
(goal) block Today and are their own screen.

**States.** Courses picked, exams missing; exams added, syllabus missing; all
done; card dismissed.

**Accept.** Dismissing writes `meta.onboarding.dismissedAt` and the card stays
gone after reload `[PROPOSED]`. No card appears before step 2 is done.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/_components/first-run-card.tsx` `[PROPOSED]`,
`meta` reads and writes.

### 6.1.9 Today and keys

**Seen.** A single line in the session proposal when a key is absent: "Review,
reading and imported-paper practice work without a key." A key icon marks the
blocks that need one `[8.9]`. There is no banner, no modal, no repeating prompt.

**Rules.** The line appears only when a proposal includes an AI-gated block. It
links to `/settings#key` `[PROPOSED]`. It does not appear on every visit.

**Accept.** With no key, every visible button still works or explains itself. No
button opens a key prompt as its only behaviour.

**AI.** This section is about the absence of AI; it needs no key.

**Offline.** Yes. The message is static.

**Touches.** `app/(workspace)/_components/session-proposal.tsx`, `lib/ai/config.ts`
(read-only key presence).

### 6.1.10 Today on a phone

**Seen.** One column: header, exam countdown, proposal, next action, blocks,
done today. The material pane becomes a sticky bar: "Note · Sources ·
Questions · Syllabus" opens a full-height sheet with the chosen tab. Closing the
sheet returns scroll position unchanged `[8.10]`. The bottom navigation from the
shell stays visible and is not covered by the sheet.

**States.** Sheet closed, sheet open, sheet open with unsaved edit, sheet open
offline.

**Accept.** No horizontal scroll at 390 px. The sheet traps focus while open and
returns it to the bar on close. The bar is 44 px minimum tall `[5.11]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/_components/material-sheet.tsx` `[PROPOSED]`,
`components/ui/sheet.tsx`.

---

## 6.2 Plan

Plan is `/plan`. It answers: what is coming, does it fit, and what moves when the
week goes wrong. `[15.1]`

### 6.2.1 The four blocks

**Seen.** In this vertical order: exams and countdown, fit, week grid, 14-day
forecast `[15.1]`. Each block has a heading and one line of explanation; none is
a tab. On a phone the order is the same and the week grid scrolls horizontally
inside its own container, never the page.

**Accept.** All four blocks are present with zero data and each states what
fills it. The page keeps its own scroll; the week grid does not steal wheel
events `[PROPOSED]`.

**AI.** No for the structure; AI topic suggestions in the forecast need a key
`[15.6]`.

**Offline.** Yes.

**Touches.** `app/(workspace)/plan/page.tsx`, `app/(workspace)/plan/_components/`
`[PROPOSED]`.

### 6.2.2 Exams and countdown

**Seen.** A list, one row per upcoming exam: course, paper, date, days
remaining, and a link to the paper if one is imported. Sorted by date. Past
exams are behind a "Past exams" disclosure `[PROPOSED]`. Add and edit sit in the
row menu, not a separate page.

**States.** No exams ("Add your first exam"), one exam, several, exam today,
past exams only, exam without a paper ("No paper imported yet").

**Accept.** Days remaining match Today for the same exam. Editing a date moves
the row without a reload. Deleting an exam asks for confirmation and keeps its
attempts `[PROPOSED]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `plan/_components/exam-list.tsx` `[PROPOSED]`, `exams` table,
repository.

### 6.2.3 Fit

**Seen.** Two dates and one verdict. "Your last study date is 12 October. The
remaining syllabus needs 38 minutes a day; your goal is 90. It fits, with 52
minutes a day of slack." When it does not fit: "It does not fit: the syllabus
needs 140 minutes a day. Move the date or cut a topic." `[15.1]`

**Rules.**

1. Days available = working days between today and the last study date, minus
   blocked days `[PROPOSED]`.
2. Minutes required = uncovered content points × average minutes per point ÷
   days available. Average defaults to 20 minutes and is a named constant
   `[PROPOSED]`.
3. Slack = goal − required. Negative slack is a warning, not an error.
4. The verdict is computed, never stored.

**States.** No exams or dates ("Set an exam date to see the fit"), fits, tight
(slack under 15 minutes), does not fit, no syllabus imported (says the estimate
is a guess).

**Accept.** The arithmetic is shown as one sentence with numbers, not a chart.
Changing a date or goal recomputes without a reload.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/domain/fit.ts` `[PROPOSED]`, `plan/_components/fit.tsx`.

### 6.2.4 Week grid

**Seen.** Seven columns, Monday to Sunday, each with its date. Each column holds
that day's `planBlocks` as small cards showing kind, topic or course, and
minutes. Today's column has a saffron rule at its top. A block can be dragged to
another day or another position in the same day `[15.1]`. The grid shows the
week containing today; arrows move by week `[PROPOSED]`.

**Rules.**

1. Drag updates `date` and `order` in one transaction `[DATA_MODEL 3.26]`.
2. Keyboard move: focus a block, press `Alt+←/→` to move a day and
   `Alt+↑/↓` to reorder `[PROPOSED]`.
3. Dropping on a full day is allowed; the day shows a minutes total that may
   exceed the goal, with a subtle warning `[PROPOSED]`.
4. A moved block keeps `movedFrom` so the history is visible in its menu.
5. Dragging never writes to `cards`, `reviewLogs` or `answers` `[A-13]`.

**States.** Empty week, one block, overloaded day, block done, block skipped,
dragging, drop rejected (off-grid), read-only while offline? No — offline drag is
allowed and saved locally.

**Accept.** Dragging works with pointer and keyboard. A reload restores the new
position. No card due date changes after any drag; a test asserts `cards.dueAt`
is byte-identical before and after `[15.5]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `plan/_components/week-grid.tsx` `[PROPOSED]`, `planBlocks`
repository, `components/ui/` drag primitives or a small local implementation
`[PROPOSED]`.

### 6.2.5 14-day forecast

**Seen.** Fourteen rows or columns, one per day: minutes planned, minutes of
review due, and topics suggested. The due number is computed from `cards.dueAt`.
The suggested topics come from coverage order, or from AI when a key exists
`[15.6]`. Each row has a "Spread" handle `[15.2]`.

**Rules.**

1. Review minutes = due cards × 8 seconds, rounded up to 5 `[PROPOSED]`.
2. Planned minutes = sum of `planBlocks.minutes` for the date.
3. Suggested topics = at most two per day, never the same topic twice in a week
   `[PROPOSED]`.
4. A day over the goal by more than 30 minutes is marked "over" `[PROPOSED]`.

**States.** No cards, no blocks, both, a day with only due work, a day with only
planned work, AI suggestions requested but no key (falls back to coverage order
and says so).

**Accept.** The forecast recomputes after any review, drag or import, because it
is derived. No forecast number is stored.

**AI.** Optional. Without a key the same rows appear from coverage order.

**Offline.** Yes.

**Touches.** `lib/domain/forecast.ts` `[PROPOSED]`,
`plan/_components/forecast.tsx`.

### 6.2.6 Spread

**Seen.** One control beside the forecast: "Spread work over [3 ▾] days". When
changed, the forecast reflows and a line says what moved: "Moved 42 review
minutes from Saturday to Sunday and Monday." `[15.2]`

**Rules.**

1. Range 1 to 14 days `[PROPOSED]`.
2. Spread only moves `planBlocks` it created as suggestions; it never moves a
   block the learner placed by hand `[PROPOSED]`.
3. It never edits `dueAt` of a card `[A-13]`.
4. The move is one transaction and one undo step `[PROPOSED]`.

**States.** Nothing to spread, spread applied, spread with manual blocks
untouched (the sentence says so), undo available for 10 seconds `[PROPOSED]`.

**Accept.** The move is reversible in one action. A test proves manual blocks are
untouched and card due dates are unchanged.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/domain/spread.ts` `[PROPOSED]`, forecast component.

### 6.2.7 What the scheduler decides and what the learner decides

**Seen.** A short line under the forecast: "Due dates come from your reviews. The
plan never changes them." `[15.5]` Block menus say "Move" and "Skip", not "Reschedule".

**Rules.**

| Question | Who decides |
| --- | --- |
| When a card is due | FSRS only `[A-08]`, `[D-06]` |
| Which day a study block sits on | The learner, or Spread on their behalf |
| How long a block is | The learner, defaulted from the proposal |
| What is suggested next | The ranking in §6.1.4, then the plan |
| Whether a block is done | The learner, or the flow it starts |

**Accept.** No plan action writes to `cards`, `reviewLogs` or `answers`. That is
one test with a wide assertion over those three tables.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/domain/plan.ts` `[PROPOSED]`, repository guardrails.

### 6.2.8 Goal and study window

**Seen.** In Plan, a small "Goal" row: minutes per day and preferred window
(for example 16:00–21:00), both editable inline. The same values live in Settings
`[17.2]`.

**Rules.**

1. Goal 15–480 minutes, 15-minute steps, default 90 `[7.1]`.
2. Window is optional; with no window, Fit uses a flat per-day divisor
   `[PROPOSED]`.
3. A change updates the proposal on Today immediately on return.

**States.** Default goal, custom goal, window set, window cleared.

**Accept.** The value survives reload and matches Settings. There is one stored
value, not two.

**AI.** No.

**Offline.** Yes.

**Touches.** `meta` keys `dailyGoalMinutes`, `studyWindow`; Plan header component.

### 6.2.9 Deadlines, exam periods and holidays

**Seen.** `[PROPOSED]` A "Blocked days" list: exam dates, school assessment
periods, and holidays the learner adds. Blocked days show in the week grid with a
muted stripe and in Fit as zero available minutes. Each entry has a label and a
date range.

**States.** None blocked, single date, range, overlapping ranges (merged for
display), range covering the last study date (Fit says it cannot fit).

**Accept.** A blocked day cannot receive a spread move. Removing a block restores
its minutes to Fit without a reload.

**AI.** No.

**Offline.** Yes.

**Touches.** `meta` key `blockedDays` `[PROPOSED]`, week grid, Fit.

### 6.2.10 Missed days and skipping

**Seen.** When yesterday had blocks that were not started, the first card in Plan
says: "Yesterday had two blocks you did not start." Three choices: **Move to
today**, **Move to backlog**, **Drop** `[15.3]`. Skipping a block from its menu
asks the same question. Dropped blocks keep `state: "skipped"` and are listed
under "Skipped" for 7 days `[PROPOSED]`.

**Rules.**

1. Moving creates a new block with `movedFrom` set to the old id, or updates the
   date and records the move in the menu history `[PROPOSED]`.
2. Backlog is not a place in the rail; it is a filter on Plan `[PROPOSED]`.
3. Dropping never deletes the row; it sets `state` and `updatedAt` `[15.3]`.
4. Missed review work is not a plan problem; the due queue already holds it.

**States.** No missed blocks, one, several, backlog empty, backlog non-empty.

**Accept.** A skipped block is visible for 7 days then hidden, not deleted. Plan
adherence counts a skipped block as not completed `[16.1 #12]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/domain/missed.ts` `[PROPOSED]`, block menu, backlog filter.

---

## 6.3 Courses

Courses is `/courses`. It holds the learner's courses, their topics and their
syllabus. `[9]`

### 6.3.1 The course list

**Seen.** A grid of course cards, one per active course, in the learner's order.
Each card shows title, syllabus version year, revision coverage as a bar with a
number, syllabus completion as a second number, due count, and next exam date
`[9.1]`. Above the grid: search, a filter by key learning area, and an "Add
course" button. Archived courses are behind a filter chip `[PROPOSED]`.

**States.**

| State | What shows |
| --- | --- |
| No courses | "Pick your first course" and the 23-course picker |
| Courses, no data | Cards with 0% and "no exam yet" |
| Some archived | Cards plus "Show archived" chip |
| Filter with no match | "No course matches" and a clear-filter action |
| Loading | Three skeleton cards, no spinner |

**Accept.** Cards are the same height when the title wraps to two lines. The
coverage number and bar agree. Card order survives reload.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/courses/page.tsx`,
`courses/_components/course-card.tsx` `[PROPOSED]`,
`lib/db/repositories/courses.ts`.

### 6.3.2 The 23 selectable courses

**Seen.** A picker grouped by key learning area, searchable, each row showing
course name, syllabus document year, implementation year and first HSC year
`[7.1]`, `[19.4]`. Rows already added are marked "Added" and cannot be added
twice `[PROPOSED]`.

**Rules.**

1. The catalogue holds **24 course identities**, **23 selectable courses** and
   **30 seeded syllabus versions**: 21 current, 7 superseded and 2 future
   `[19.1]`. The numbers differ for named reasons, and the picker never explains
   them with a different number.
2. **Two documents are shared**, each by two courses: English Extension 1 and 2,
   and Mathematics Standard 1 and 2. The picker says "shared syllabus" on those
   four rows only `[19.1]`.
3. **Enterprise Computing and Software Engineering have separate documents and
   separate version records.** Both were implemented in 2024 and are first
   examined in 2025; they are different courses with different exams `[19.1]`.
4. **Implementation year is not the first HSC year.** A 2025 syllabus
   implemented in 2027 is first examined in 2028 or later. Both years are shown
   on the card and in the picker, never one in place of the other `[19.4]`.
5. **Graphics and Multimedia Technology** has no NESA course number and is not
   taught before 2028. It is seeded as an identity but is **not selectable** in
   1.0, so the count of selectable rows stays 23 `[19.1]`.
6. **A syllabus not yet taught is seeded but not offered.** Engineering Studies
   2026 and Graphics and Multimedia Technology 2026 are seeded with
   `status: "future"` and appear in the picker only from their implementation
   year `[19.1b.2]`. The 2017 English and Mathematics documents are seeded with
   `status: "superseded"` and appear only under "Previous syllabus" `[19.1c]`.
7. Every course and version row has a source URL and a checked date, or it is a
   defect `[19.3]`.

**States.** Empty picker search, all added, some added, shared-syllabus course,
course with a later first HSC year, future course that cannot be selected.

**Accept.** The picker never shows a course without both years. Adding the same
course twice is impossible by unique `nesaCode`. A test opens the picker with a
fixture and asserts 24 identity rows, 23 selectable rows and 30 seeded versions,
with the 21 / 7 / 2 status split;
the same test asserts that Enterprise Computing and Software Engineering have
different `syllabusVersionId` values, and that each shared document maps two
courses.

**AI.** No.

**Offline.** Yes; the catalogue ships with the app.

**Touches.** `lib/courses/catalogue.ts` `[PROPOSED]`, `courses/_components/`,
`courses` and `courseSyllabus` repositories.

### 6.3.3 Course detail

**Seen.** A header (title, colour tint, syllabus year, coverage, completion, due
count, next exam) and then topics in syllabus order `[9.2]`. Each topic row
shows name, state, note count, question count, and a coverage dot. Above the
list: "Add topic", "Syllabus view", and a course menu with rename, colour,
reorder and remove `[PROPOSED]`.

**States.** No topics ("Add the first topic"), topics all untouched, topics with
notes, topic archived, course archived (read-only banner with restore).

**Accept.** The topic order matches the syllabus order until the learner
reorders, and then survives reload. The header numbers recompute on return from a
topic.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/courses/[courseId]/page.tsx` (REPLACE),
`courses/_components/topic-list.tsx` `[PROPOSED]`.

### 6.3.4 Topic state machine

**Seen.** Each topic row has one state word and a small dot. Hovering or focusing
shows the evidence behind the word `[PROPOSED]`.

**Resolution.** The SPEC and `DATA_MODEL.md` store three states
(`untouched`, `studied`, `revised`). This part shows five words, two derived, so
the interface says what the evidence is without adding stored values.

| Shown state | Stored | Derivation |
| --- | --- | --- |
| Not started | `untouched` | No note, no answer, no review |
| Reading | `untouched` | A note exists or the topic was opened today |
| Studied | `studied` | Learner marked studied, or a note plus one review |
| Practised | `studied` | At least one marked or self-marked answer |
| Revised | `revised` | Learner marked revised |
| Mastered | `revised` | Revised, 10+ reviews at 80% retention, mean mark ≥ 70% |

**Rules.** Only the three stored values are written. The five words are a pure
function in `lib/domain/topic-state.ts` `[PROPOSED]`. Downgrades never happen
silently: un-marking "revised" returns the word to Studied or Practised.

**States.** All six words, plus archived (no word; "Archived" badge).

**Accept.** One test per word, built from rows only. Changing an answer or a
review changes the word on next render without a stored migration.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/domain/topic-state.ts` `[PROPOSED]`, topic row.

### 6.3.5 Coverage and completion

**Seen.** Revision coverage is a percentage and a 4 px bar on the course card and
header `[9.1]`, `[16.1 #7]`. Syllabus completion is a percentage on the header
and in the syllabus view `[16.1 #8]`.

**Rules.** Coverage = topics with stored state ≠ `untouched`, excluding archived,
over all non-archived topics. Completion = `progress` rows with `coveredAt` set
for the course over all content points in its syllabus version, counted per
course, not per syllabus document `[DATA_MODEL 3.8]`. Both are computed, never
stored `[DATA_MODEL 1.6]`.

**States.** 0%, partial, 100%, no topics (shows "—", not 0%).

**Accept.** The two percentages use different denominators and the interface
says which is which on hover and in Insights `[16.4]`. A shared syllabus marked
in one course does not change the other course's completion `[D-08]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/domain/coverage.ts` `[PROPOSED]`, `progress` repository.

### 6.3.6 Syllabus view

**Seen.** Modules as sections, content points as rows with a checkbox, a code and
Manan's own wording. A module header shows how many points are covered. The view
is read-mostly: only the checkbox and an optional note per point are editable
`[9.5]`.

**States.** No syllabus imported (built-in structure shown and labelled
"built-in", `[PROPOSED]`), imported structure, mixed, a point marked covered,
everything covered.

**Accept.** Marking a point writes one `progress` row in one transaction and
updates completion on return. The view never shows NESA text; it shows Manan's
wording and a link to the official document `[19.5]`.

**AI.** No.

**Offline.** Yes.

**Touches.** `courses/_components/syllabus-view.tsx` `[PROPOSED]`,
`syllabusModules`, `contentPoints`, `progress` repositories.

### 6.3.7 Adding, renaming, reordering, archiving topics

**Seen.** Row menu with **Rename**, **Move up**, **Move down**, **Archive**.
"Add topic" opens an inline row at the end of its module. Archived topics move to
"Archived" at the bottom of the course, with their notes and questions intact
`[9.3]`.

**Rules.**

1. Rename is inline, saves on blur, and never changes the id.
2. Reorder writes `order` values in one transaction `[DATA_MODEL 1.8]`.
3. Archive sets `archivedAt`; it never deletes notes, cards or questions `[9.3]`.
4. A topic can be restored from Archived in one action.

**Accept.** Archiving hides the topic from Today suggestions and from coverage,
keeps its notes reachable, and is reversible. Reorder survives reload and does not
renumber other courses.

**AI.** No.

**Offline.** Yes.

**Touches.** topic repository, `courses/_components/topic-menu.tsx` `[PROPOSED]`.

### 6.3.8 Removing a course

**Seen.** A dialog with one question and two choices: "Keep the notes, papers and
questions in the Library" or "Delete everything in this course". The dialog names
the counts it will affect: topics, notes, sources, questions, cards `[9.4]`.

**Rules.**

1. Keeping writes the course as removed, keeps `sources`, `notes`, `papers` and
   `questions` reachable in the Library, and sets `courseId` to a retained
   placeholder or clears the link `[PROPOSED]`. No row is deleted silently.
2. Deleting uses one transaction and cascades to topics, notes, cards, reviews,
   sources, chunks, papers, questions and answers for that course
   `[AGENTS invariant 8]`.
3. Either path removes the course from the rail list and from Today.
4. A typed confirmation is required only for the delete path `[PROPOSED]`.

**States.** Course with no content, course with content, delete path, keep path,
cancel.

**Accept.** The dialog counts match the rows actually affected. Delete leaves no
orphan rows; a cascade test asserts that `[DATA_MODEL §4]`. Cancel writes
nothing.

**AI.** No.

**Offline.** Yes.

**Touches.** `courses/_components/remove-course-dialog.tsx` `[PROPOSED]`,
cascade repositories, `lib/db/repositories/cascades.test.ts` (CHANGE).

### 6.3.9 Course colours

**Seen.** Eight identity tints, chosen from a swatch row in the course menu, each
shown on its own card `[9.6]`. The tint is used for the course dot, the card
edge and the course chip in the Library; never for body text.

**Rules.** Fixed set of eight, all measured against paper and cream, all
recorded in `globals.css` as `--course-1` … `--course-8` `[PROPOSED]` and all
passing `check:contrast` as non-text surfaces `[5.2]`. A ninth tint is a design
change, not a setting `[PROPOSED]`.

**States.** Default tint on creation (next unused), chosen tint, two courses with
the same tint (allowed, with a warning in the menu `[PROPOSED]`).

**Accept.** Every tint is visible on paper, cream and dark. The course dot is not
the only carrier of the course identity on a card; the title is always present.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/globals.css`, course menu, `scripts/checks/check-contrast.mjs`.

### 6.3.10 Archived courses

**Seen.** A filter chip "Archived" in the course list. Archived courses appear
muted, with "Restore" and "Delete permanently" `[PROPOSED]`. They do not appear
in Today, in Plan suggestions or in the rail.

**Accept.** Archiving (a course with `deletedAt` set) keeps every child row and
removes the course from every computed surface. Restoring puts it back in its old
order.

**AI.** No.

**Offline.** Yes.

**Touches.** courses repository, course list filter.

---

## 6.4 Library

Library is `/library`: everything the learner writes or brings in. Three kinds
live here: notes, sources and papers `[10.1]`.

### 6.4.1 The Library list

**Seen.** A list with a type filter (All · Notes · Sources · Papers), a course
filter, a topic filter and a search field `[10.9]`. Each row shows type icon,
title, course chip, updated time, and, for sources, page count and type. Rows
are dense on desktop and two-line on mobile. A toolbar above offers **New note**
and **Add source**.

**Rules.**

1. Every filter is in the URL, so a filtered view can be reloaded and linked
   `[10.9]`.
2. Default sort is updated descending; alternatives are title and created
   `[PROPOSED]`.
3. Favourites sort to the top when the star filter is on `[PROPOSED]`.
4. Search covers title and plain text; results highlight the matching phrase
   `[PROPOSED]`.

**States.** Empty library ("Add your first source or write a note"), filtered to
nothing ("No note matches — clear filters"), loading (skeleton rows), error
("Could not read the library" with retry), offline (same list).

**Accept.** Changing a filter updates the URL without a full navigation. Reload
restores the same filter and scroll position `[PROPOSED]`. A row opens in one
click.

**AI.** No.

**Offline.** Yes.

**Touches.** `app/(workspace)/library/page.tsx`,
`library/_components/library-list.tsx` `[PROPOSED]`, `lib/search/*` (CHANGE).

### 6.4.2 The note editor

**Seen.** A title field, then a block editor. The slash menu opens on `/` or on
an empty block and offers: heading 1–3, paragraph, bulleted list, numbered list,
to-do, quote, table, code, callout, image, divider, maths `[10.5]`. Formatting is
also on a small toolbar that appears on selection. The editor fills the material
pane on Today and the full width in Library.

**Blocks.**

| Block | Behaviour |
| --- | --- |
| Heading 1–3 | Fraunces, 3 sizes, `#` shortcuts |
| Paragraph | Public Sans, 68-character measure |
| Bullet, numbered, to-do | Enter continues, Tab indents, checkbox persists |
| Quote | Left rule, no italics |
| Table | Header row, add/remove row and column, no merged cells in 1.0 |
| Code | Mono, no syntax colouring in 1.0 `[PROPOSED]` |
| Callout | Note, tip, warning; uses state tokens, never saffron as warning |
| Image | Paste, drop or pick; downscaled to 1600 px long edge `[10.7]` |
| Divider | 1 px rule token |
| Maths | KaTeX, inline `$…$` and block `$$…$$` `[10.6]` |

**Rules.**

1. Markdown shortcuts work on input: `# `, `- `, `1. `, `> `, ` ``` `.
2. Paste from a web page keeps text and links, drops styling and remote images
   `[PROPOSED]`.
3. Undo and redo cover text, blocks, and image insertion, 100 steps per session
   `[PROPOSED]`.
4. The editor never blocks typing while saving.
5. Maths renders as it is typed, with a plain-text fallback in the source.

**States.** Empty note, saved, saving, save failed, offline edit, unsupported
paste, image too large (over 10 MB refused with a reason), KaTeX parse error
(inline message, text kept).

**Accept.** A note with a heading, a table, a callout, an image and a maths block
round-trips through save, reload and export `[20.4]`. Typing at 60 wpm never
loses a keystroke. A KaTeX error never deletes the block.

**AI.** No.

**Offline.** Yes. Images are local blobs.

**Touches.** `components/editor/` `[PROPOSED]`, `lib/db/repositories/notes.ts`,
`lib/blobs/image.ts` `[PROPOSED]`, KaTeX, `components/ui/`.

### 6.4.3 Autosave, revisions and export

**Seen.** A small status in the note header: "Saved", "Saving…", "Not saved".
Choosing **History** opens a list of the last 20 saves with time and a preview;
any one can be restored `[10.8]`. **Export** produces a Markdown file with maths
as LaTeX and images in a folder `[10.8]`.

**Rules.**

1. Save on a 600 ms idle debounce and on blur `[10.8]`.
2. Each save writes `notes` and one `noteRevisions` row in one transaction; the
   oldest revision beyond 20 is deleted in the same transaction.
3. A restore writes a new revision; it never deletes history.
4. Export is one file plus one folder; the file references images by relative
   path `[PROPOSED]`.
5. A failed save keeps the edit in memory and retries on the next change
   `[PROPOSED]`.

**States.** Never saved, saved once, saving, failed, offline, history empty,
history full, restore in progress, export in progress.

**Accept.** Killing the tab within 600 ms of the last keystroke loses at most
those keystrokes and the previous save survives `[PROPOSED]`. The 20-revision cap
is exact. Export opens without a network.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/db/repositories/notes.ts`, `lib/data-export.ts` (REPLACE),
`library/_components/note-history.tsx` `[PROPOSED]`.

### 6.4.4 Sources: PDF, URL and text

**Seen.** **Add source** offers three routes: **Upload a PDF**, **Paste a link**,
**Paste text** `[10.2]`. Markdown text is detected, not chosen `[PROPOSED]`. Each
route names its own constraint before the learner starts: PDF up to 50 MB and 500
pages `[PROPOSED]`; URL fetched by the app's own server route, 2 MB, 3
redirects, 15 s `[15.4]`; text up to 2 MB `[PROPOSED]`. A fourth route, **Image**,
is out of 1.0 and marked "later" `[PROPOSED]`.

**Rules.**

1. PDFs parse on device in a worker pool of 8 `[AGENTS invariant 2]`.
2. URL import calls `/api/extract-url` with the CSRF header; it is the only
   server hop `[15.4]`.
3. Import never overwrites; a repeated file name gets a suffix and both are kept
   `[10.10]`.
4. Duplicate content is detected by `contentHash` and flagged, not blocked
   `[DATA_MODEL 3.12]`.
5. A failed parse names the page or the file and keeps the original
   `[10.11]`.

**States.** Idle, file chosen, parsing, chunking, indexing, saved, cancelled,
failed with page number, duplicate found, URL blocked by SSRF guard, URL too
large, offline (URL route unavailable, PDF and text still work).

**Accept.** A 40-page PDF extracts in under 5 s in a worker with no main-thread
block over 50 ms `[TEST_PLAN]`. A private URL is refused with a clear reason
`[15.4]`. Cancel leaves no partial source row `[PROPOSED]`.

**AI.** No.

**Offline.** PDF, text and markdown yes. URL no, with a message that says why.

**Touches.** `lib/ingestion/pdf-extractor.ts` (CHANGE),
`lib/ingestion/url-extractor.ts` (CHANGE), `app/api/extract-url/` (KEEP),
`library/_components/add-source.tsx` `[PROPOSED]`.

### 6.4.5 Ingestion progress and cancel

**Seen.** A progress panel per import: five named stages, a bar, the current page
or chunk, and **Cancel**. The panel stays visible when the learner navigates away
and returns, because the job is in the database, not in the component `[PROPOSED]`.
On completion the panel becomes a one-line result with a link to the source.

**Stages.**

| # | Stage | Reports |
| --- | --- | --- |
| 1 | Read the file | bytes read of total |
| 2 | Extract text | page i of n |
| 3 | Build chunks | chunk i of n |
| 4 | Index for search | documents indexed |
| 5 | Save | one transaction, then done |

**Rules.**

1. Anything over 1 s reports progress `[AGENTS invariant 3]`.
2. Cancel stops at a stage boundary; the completed stages are discarded in one
   rollback `[PROPOSED]`.
3. Chunks are written with one `bulkAdd` inside one transaction; never a row per
   loop `[AGENTS invariant 1]`.
4. A retry starts from stage 1; there is no partial resume in 1.0 `[PROPOSED]`.

**States.** Queued, running, paused by a hidden tab (continues, slower), cancelled,
failed at stage 2 with a page, saved, duplicate.

**Accept.** 1,000 chunks save in under 200 ms on a mid-range laptop. Cancel
within 2 s leaves no rows. The progress bar never jumps backwards.

**AI.** No.

**Offline.** Yes, for local files.

**Touches.** `lib/ingestion/processor.ts` (CHANGE), `lib/domain/ingest-jobs.ts`
`[PROPOSED]`, `library/_components/import-progress.tsx` `[PROPOSED]`.

### 6.4.6 Source viewer and citation jumps

**Seen.** A source opens in a reader: title row, page navigation for PDFs, the
extracted text with page dividers, and a "Find in source" field. A chunk cited by
a card, a question or a tutor answer opens with that paragraph highlighted and
scrolled into view `[12.5]`, `[14.3]`. "Open original PDF" is one action, at the
cited page `[PROPOSED]`.

**States.** Text only, PDF with pages, URL text, missing blob (says the file is
gone and keeps the text), citation not found (opens at top with a note).

**Accept.** A citation from a review card lands on the right paragraph in under
one action. Page anchors survive a reload. The viewer never edits source text in
1.0 `[PROPOSED]`.

**AI.** No.

**Offline.** Yes, if the blob is stored.

**Touches.** `library/_components/source-viewer.tsx` `[PROPOSED]`,
`chunks` and `sources` repositories.

### 6.4.7 Papers

**Seen.** A paper row shows course, title, year, page count and question count.
Adding a paper accepts a PDF or a ZIP of PDFs; the ZIP is unpacked with `fflate`
and each file becomes one paper `[10.3]`. A paper page lists its questions with
marks and lets the learner start an attempt or edit the question list
`[PROPOSED]`.

**Rules.**

1. A ZIP entry that is not a PDF is skipped and named in the result
   `[PROPOSED]`.
2. A paper belongs to one course.
3. Deleting a paper asks whether to keep its questions and attempts
   `[PROPOSED]`.
4. A paper with no parsed questions offers "Split into questions" manually
   `[PROPOSED]`.

**States.** No papers, papers without questions, papers with questions, ZIP with
one bad entry, duplicate year and title (both kept).

**Accept.** A ZIP of 10 papers produces 10 rows and one progress panel. Every
question points back to its paper and page.

**AI.** No.

**Offline.** Yes.

**Touches.** `library/_components/papers/` `[PROPOSED]`, `lib/ingestion/` (ZIP),
`papers` and `questions` repositories.

### 6.4.8 Tags, favourites, backlinks

**Seen.** `[PROPOSED]` Tags on notes and sources, free-form, shown as chips under
the title and filterable from the list. A star marks a favourite. A "Linked
from" section lists notes and questions that reference this item, when the
learner inserted a link to it.

**Rules.**

1. Tags are lowercase, trimmed, at most 24 characters, at most 12 per item
   `[PROPOSED]`.
2. Favourites are a filter and a sort, not a folder.
3. Backlinks are computed from a links table written when a note saves
   `[PROPOSED]`.
4. Deleting an item removes its backlinks in the same transaction.

**States.** No tags, one tag, many tags, tag filter with no match, no backlinks.

**Accept.** Tag rename merges into the existing tag. Backlinks survive reload and
are removed on delete.

**AI.** No.

**Offline.** Yes.

**Touches.** `meta` or `tags` table `[PROPOSED]`, `links` table `[PROPOSED]`,
Library list, note header.

### 6.4.9 Bulk actions

**Seen.** `[PROPOSED]` With the list in selection mode, rows gain checkboxes. A
bar shows the count and offers **Tag**, **Add to topic**, **Favourite**,
**Delete**. Delete asks once, names the count, and requires a typed confirmation
above 20 items.

**States.** No selection, some selected, all selected, action running, action
failed partway (reports which rows failed).

**Accept.** Bulk actions run in one transaction per item type and never leave a
half-tagged set. Undo is available for 10 seconds for tag and favourite, not for
delete `[PROPOSED]`.

**AI.** No.

**Offline.** Yes.

**Touches.** Library list, repositories with batch methods.

### 6.4.10 Search across notes and sources

**Seen.** The search field filters as the learner types, with a 120 ms debounce
`[PROPOSED]`. Results are grouped by type and show a two-line excerpt with the
match highlighted. `Enter` opens the first result; `⌘K`/`Ctrl+K` opens the
command palette with the same query `[PROPOSED]`.

**Rules.**

1. The index covers note title and plain text, source title and text, question
   prompts, and topic names `[ARCHITECTURE 15.5]`.
2. Ranking favours title matches, then phrase matches, then recency
   `[PROPOSED]`.
3. 1,000 notes search in under 100 ms `[TEST_PLAN]`.
4. Search works with no network and no AI.

**States.** Empty query (recent items), no results with a clear-filters action,
results, index still building (says so, shows partial).

**Accept.** A phrase inside a note body is found. The excerpt shows the phrase
with context, not the note's start.

**AI.** No.

**Offline.** Yes.

**Touches.** `lib/search/index.ts` (CHANGE), `lib/search/search.ts` (CHANGE),
Library list, command palette.

### 6.4.11 Offline capture and sync of the Library

**Seen.** `[PROPOSED]` With no connection, URL import is disabled with one line
of explanation; PDF, text and notes still work. A small "Saved on this device"
line appears in the note header when the learner edits offline. Nothing is
queued for upload, because there is no server.

**Rules.**

1. There is no upload queue and no background sync in 1.0 `[1.2]`.
2. The only network action in the Library is URL extraction, and it is optional.
3. The service worker never caches `/api/extract-url` responses `[AGENTS
   invariant 7]`.

**States.** Offline with no cached page (offline route), offline in Library,
offline URL attempt (refused before the request `[PROPOSED]`), back online.

**Accept.** Every Library action except URL import completes offline. No request
to the URL route is made while offline.

**AI.** No.

**Offline.** Yes, by definition.

**Touches.** service worker template, `library/page.tsx`, URL route client guard.

---

## 6.5 Cross-surface rules

These apply to every feature in this part, and to Parts 7 and 8 as well.

1. **Everything created is editable and deletable.** A note, topic, source,
   paper, question, block, tag, exam or course can be changed or removed from the
   surface that shows it, without a hidden admin screen `[PROPOSED]`.
2. **Every list has an empty state with a next action.** The empty state names
   the reason and offers exactly one button that fixes it. "No data" alone is a
   defect `[4]`.
3. **Every action over 1 s reports progress.** Extraction, chunking, import,
   export, marking, generation and search indexing show a stage and a count
   `[AGENTS invariant 3]`.
4. **No action loses work.** A failure keeps the input, offers retry, and names
   what failed `[18.7]`.
5. **Numbers are typeset.** Counts, clocks, marks and dates use the mono face
   with tabular figures `[4.3]`.
6. **Destructive actions confirm and name the count.** Delete of more than one
   row asks once and says what will go `[PROPOSED]`.
7. **State lives in the URL when it is a filter.** Course, topic, type and search
   filters survive reload `[6.3]`.
8. **Every surface works offline except the three AI-gated actions** `[1.4]`,
   `[6.4]`.
9. **One writer per file.** Two features never edit the same module in one
   change `[AGENTS invariant 10]`.
10. **No dead links.** A removed route or row is removed from every link, menu
    and service-worker precache list.

---

## 6.6 Acceptance for Part 6

A reviewer can sign off this part when all of these hold.

1. `/`, `/plan`, `/courses`, `/courses/[id]`, `/library` and a note open,
   reload, and work offline.
2. Today's next action is deterministic and covered by a test per rank and per
   tie-breaker.
3. The proposal's sentence always matches its number at 15, 90 and 480 minutes.
4. No plan action changes any card due date.
5. A skipped block is kept, visible for 7 days, and counted as not completed.
6. The course picker shows 24 identities / 23 selectable courses / 30 seeded
   versions, each row carrying syllabus, implementation, first HSC year and
   status, and
   Enterprise Computing and Software Engineering holding separate records.
7. Coverage and completion are computed per course, including for a shared
   syllabus document.
8. A note with maths, an image, a table and a callout survives save, reload and
   Markdown export.
9. A 40-page PDF imports with visible progress, in a worker, under 5 s, and a
   cancel leaves no rows.
10. Library filters live in the URL and survive reload.
11. Every list in this part has an empty state with one next action.
12. No surface in this part names the old brand.

---

## 6.7 Additions and conflicts

Additions made here, all marked `[PROPOSED]` above and open to review:

- The five-step ranking tie-breakers in §6.1.4.
- The proposal arithmetic and the ±25% buttons in §6.1.3.
- The five-word topic state machine with two derived words in §6.3.4.
- Blocked days, backlog, and the 7-day skipped window in §6.2.9–6.2.10.
- Tags, favourites, backlinks, bulk actions and the links table in §6.4.8–6.4.9.
- A `library` note-history panel and a source viewer with page-anchored jumps.
- Upload limits: 50 MB and 500 pages per PDF, 2 MB per text source, 10 MB per
  image before downscale.

Conflicts found and resolved in favour of the SPEC:

1. **Topic states.** The assignment asked for five stored states. `SPEC [9.2]`
   and `DATA_MODEL 3.7` store three. Resolution: three stored, five shown, with
   the two extra words derived in `lib/domain/topic-state.ts`.
2. **Plan's "spread" scope.** `SPEC [15.2]` says the control moves work across the
   forecast. It does not say whose work. Resolution: only blocks the app placed,
   never a hand-placed block, so a drag is never undone by a spread.
3. **Library images.** `SPEC [10.7]` fixes image size but not the upload limit.
   Resolution: 10 MB refused before downscale, with a named reason.

Still undefined, and better decided before R-4:

- Whether a removed course keeps its rows with a null `courseId` or a retained
  placeholder course. The data model allows both; the UI copy differs.
- Whether a note can exist without a topic. `notes.topicId` is nullable, but the
  Library copy in §6.4.1 assumes a topic for every note.
- Whether the 20-revision cap is per note or per note per day. Per note is
  simpler; per day loses less history on a long editing day.
