## Part 7 — Assessment: review, practice, exams and tutor

Scope: everything that schedules, asks, marks or explains. This part covers the
review flow, card types, practice, timed exams, the marking pipeline, the tutor
and the degraded experience without a key. It refines SPEC §11 to §14 and §18
and does not replace them. Where the SPEC is silent, the rule here is marked
`[PROPOSED]` and needs the owner's yes before R-5.

Cross-references: `docs/plans/manan-v1/prd/05-data.md` (tables `answers`, `questions`,
`cards`, `reviewLogs`, `examAttempts`, `tutorThreads`), `docs/plans/manan-v1/prd/06-study.md`
(where Review opens from), `docs/plans/manan-v1/prd/02-ia.md` (routes and states),
`docs/plans/manan-v1/prd/03-design.md` (marking colours), `docs/plans/manan-v1/prd/10-phases.md`
(R-4 and R-5).

Rule ids are `[AS-nn]` and are stable; a later part may cite them.

### 7.1 Review

Review is a flow, not an area. It opens from Today, a course, a topic, the due
badge or `/review`, and it owns the screen until it ends or is exited
[12.3] [12.6].

#### 7.1.1 Scheduler

- [AS-01] The scheduler is **ts-fsrs 5.4.1**, pinned. A version bump is a
  decision, not an install. Parameters live as named constants in
  `lib/fsrs/params.ts`: `request_retention 0.9`, `maximum_interval 36500`,
  `enable_fuzz false`, `enable_short_term true`, `learning_steps 1m, 10m`,
  `relearning_steps 10m` (D-06).
- [AS-02] The clock is injected. Every function that reads "now" takes it as an
  argument; no module calls `Date.now()` directly in a scheduling path.
- [AS-03] Four grades only: Again 1, Hard 2, Good 3, Easy 4. There is no
  "bury" (D-06), no "easy bonus" setting and no per-learner retention.
- [AS-04] `cards.dueAt` must equal `cards.fsrs.due`. A repository assertion
  refuses a write where they disagree (DATA_MODEL [3.21.1]).
- [AS-05] Each rating writes one `reviewLogs` row whose snapshot is the card
  state **before** the review, plus the new `fsrs` on the card, in one
  transaction. A rating that fails to write changes nothing.

#### 7.1.2 Queue build

The queue is built in this order, and the order is visible in the progress text.

| # | Bucket | Rule | Cap |
| --- | --- | --- | --- |
| 1 | Overdue | `dueAt <= now - 1 day`, oldest first | none |
| 2 | Due | `dueAt <= now`, within 1 day, oldest first | none |
| 3 | Learning | `state` in learning or relearning, due within the session | 20 |
| 4 | New | `state = new`, by course order then `createdAt` | learner's new-per-day |

- [AS-06] Cards with `suspendedAt` set are never queued. A suspended card shows
  on the course page with a "Suspended" label and a resume action.
- [AS-07] A card with `deletedAt` is never queued, even if it is due.
- [AS-08] The queue is snapshotted when the session starts. A card that becomes
  due mid-session does not join it `[PROPOSED]`.
- [AS-09] The default session cap is **200 cards** or **30 minutes**, whichever
  comes first, and the learner can change both in Settings. When the cap is
  reached the summary says "Session complete" and offers "Continue" `[PROPOSED]`.
- [AS-10] Building the queue for 5,000 cards must finish in **≤ 300 ms** and
  must not block the main thread for more than 50 ms.

#### 7.1.3 The card face

- [AS-11] Front: the prompt, in the body font at the reading size, with the
  topic name as an overline. Back: the answer, then the source line when the
  card has `sourceChunkIds` [12.5].
- [AS-12] The source line is a link to the source at the chunk's page or
  paragraph. Opening it leaves the review session paused, not ended; returning
  restores the same card `[PROPOSED]`.
- [AS-13] Long content scrolls inside the card area. The grading bar is fixed to
  the bottom of the viewport and never scrolls away.
- [AS-14] Maths renders with KaTeX; code renders in mono. Both must not cause a
  layout jump when they hydrate.

#### 7.1.4 Grading

- [AS-15] The four buttons show the **next interval** for each grade, computed
  with the same injected clock, e.g. "Again 1m", "Hard 8m", "Good 1d",
  "Easy 4d". Intervals over 30 days show "1.2 mo"; over 365 days show "1.4 yr".
- [AS-16] Keyboard: `Space` reveals, `1`–`4` rate, `Esc` exits, `U` undoes the
  last rating inside the session, `S` suspends the card `[PROPOSED]`.
- [AS-17] Reveal is instant on key press; a 120 ms fade is allowed but must not
  delay the grading buttons becoming focusable.
- [AS-18] Undo restores the card's previous `fsrs` and deletes the last
  `reviewLog`. It is available for the most recent rating only, and it is
  refused after the session ends `[PROPOSED]`.
- [AS-19] Skip advances without a rating and writes nothing. The card stays due.
  There is no bury and no reschedule `[PROPOSED]`.
- [AS-20] The grade buttons show a pressed state in the same frame, and the next
  card replaces the old one with a 160 ms cross-fade. No slide, no flip
  `[PROPOSED]`.
- [AS-21] Rating while offline queues nothing: the write is local and immediate.
  Review never needs the network.

#### 7.1.5 Lapses and leeches

- [AS-22] A lapse is `rating = 1` on a card in review state. The card returns to
  relearning with the 10-minute step (D-06).
- [AS-23] **Leech rule** `[PROPOSED]`: at **8 lapses**, the card is flagged
  `leech: true`, stays in the queue, and the summary shows it under "Cards that
  keep failing" with three actions: edit the card, suspend it, or keep going.
  Suspension is manual; the scheduler never suspends by itself.
- [AS-24] The leech flag does not change scheduling maths. It is a label and a
  prompt to the learner.

#### 7.1.6 Session summary

- [AS-25] The summary shows: cards rated, split by grade, time spent, accuracy
  (Good + Easy share), the number of lapses, the leech list, and one next action
  chosen from the five-step ranking in Part 6 §6.1.
- [AS-26] The summary writes one `studySessions` row with `kind: "review"`,
  `minutes` rounded down, minimum 1, and `endedReason` set to `manual`, `cap`,
  `idle` or `navigate` (DATA_MODEL [3.23]).
- [AS-27] Exiting mid-flow keeps every rating already given [12.4] and writes a
  session row with `endedReason: "navigate"`.
- [AS-28] The summary is reachable again from Insights for 24 hours
  `[PROPOSED]`; after that only aggregate numbers remain.

#### 7.1.7 States

| State | What the learner sees |
| --- | --- |
| Nothing due | "Nothing due. The next card is in 3 hours." plus "Practise instead" and "Study a topic". |
| Empty library | "No cards yet. Write a note and make cards from it." with a link to Library. |
| No course | "Pick a course first." with the course picker. |
| Building queue | A 200 ms skeleton, never a spinner, if the build exceeds one frame. |
| Card failed to write | An inline error on the card, the rating is not advanced, retry offered. |
| Offline | Works; no offline banner inside review, only the global one on exit. |
| Storage full | The rating is refused with "Your browser is out of space. Free space or export, then rate again." The card stays. |

#### 7.1.8 The review screen

- [AS-108] The rail and the mobile bar are hidden. A slim top bar shows the
  course name, the count ("14 of 40"), a progress rule, and Exit. There is no
  search, no settings and no route link inside the flow (SPEC [12.3]).
- [AS-109] Focus starts on the card, moves to the grading bar on reveal, and
  returns to the card on the next card. Focus is trapped in the flow, so `Tab`
  never lands on the page behind it.
- [AS-110] Exit asks once: "Leave review? 14 ratings are saved." with Leave and
  Stay. There is no second confirmation.
- [AS-111] The four grading buttons are 44 px tall, in a row, with the interval
  under the label. On a phone they stay in one row and shorten the interval text
  to "1m", "8m", "1d", "4d".
- [AS-112] A card's topic and course are shown as an overline, not as links. A
  link out of review is a way to lose the session.
- [AS-113] The progress rule is a single 2 px line, filled by completed cards,
  not animated per card.
- [AS-114] The screen works at 320 px width with no horizontal scroll and no cut
  grading button.

#### 7.1.9 Interval examples

Checked against the fixed parameters in D-06. These are the numbers the
buttons must show for a new card and for a card that is already in review.

| Card state | Again | Hard | Good | Easy |
| --- | --- | --- | --- | --- |
| New, first sight | 1m | 6m | 10m | 4d |
| Learning, second step | 10m | 11m | 1d | 5d |
| Review, stability 10d | 10m | 6d | 11d | 26d |
| Review, stability 60d | 10m | 32d | 67d | 160d |
| Relearning after lapse | 10m | 11m | 1d | 5d |

- [AS-115] The table is a test fixture, not a promise. `lib/fsrs` tests pin
  these values and a change to the library or parameters updates the table in
  the same commit.
- [AS-116] An interval of 0 or a negative value is a defect and must be shown as
  "1m" with an error logged locally.

### 7.2 Card types and their quality rules

A card records `front`, `back`, an optional `topicId`, and `sourceChunkIds`.
The origin is inferred from the source fields, not stored, so a card can be
re-pointed without a migration `[PROPOSED]`.

| # | Type | Where it comes from | Quality rule |
| --- | --- | --- | --- |
| C1 | Note card | A learner selects text in a note and chooses "Make card" | Front ≤ 200 characters; back may be longer; source chunk required when the note has one |
| C2 | Source card | A highlighted passage in a source | The back must be the learner's own wording; the quoted passage sits in the source line |
| C3 | Generated card | AI from a note or chunk, with a key | The learner reviews and edits before it is stored; nothing is stored silently |
| C4 | Imported card | A JSON import in 1.1 | Validated by zod; unknown fields dropped with a report |
| C5 | Handwritten card | Typed from scratch | Allowed only with a course and a topic |

- [AS-29] No card is created without a course. A card without a topic is
  allowed and groups under "Unsorted" `[PROPOSED]`.
- [AS-30] Generated cards are capped at **20 per action** and the cap is stated
  before generation `[PROPOSED]`.
- [AS-31] A card with an empty front or back cannot be saved. Whitespace-only
  counts as empty.
- [AS-32] Editing a card that has review history keeps its `fsrs` state. Editing
  the front of a card due today does not reset it `[PROPOSED]`.
- [AS-33] A card that cites a deleted chunk keeps the last known source title and
  marks the line "Source removed" `[PROPOSED]`.

### 7.3 Practice

Practice asks questions. It never reschedules cards.

#### 7.3.1 Question sources

- [AS-34] Two origins only: `imported` from a paper, and `generated` with the
  learner's key (SPEC [11.1]). Manan ships no question bank.
- [AS-35] A question stores course, optional topic, optional paper, prompt, type,
  marks, criteria, optional model answer, origin (DATA_MODEL [3.15]).
- [AS-36] A generated question is stored only after the learner accepts it. The
  accept screen shows the prompt, the criteria and the model answer, and allows
  edits.
- [AS-37] Three types in the schema: `mc`, `short`, `extended`. A calculation
  question is a `short` question; it is not a fourth type, because the union is
  closed `[PROPOSED]`.
- [AS-38] Criteria are `{id, text, marks}` and their marks must sum to the
  question's marks. A question with a mismatch cannot be saved.

#### 7.3.2 Building a session

- [AS-39] The filter is one of: course, topic, marks range, source, or "weakest
  error kinds" (SPEC [11.3]). Filters combine; the result count is shown before
  the session starts.
- [AS-40] A session is **10 questions by default**, adjustable 5 to 40, and the
  app says how long it expects it to take at 1.5 minutes per mark
  `[PROPOSED]`.
- [AS-41] "Weakest error kinds" ranks the six kinds by tagged answers in the
  last 30 days and picks questions whose topic carries the top kind
  `[PROPOSED]`. With fewer than five tagged answers it says so and offers a
  normal filter instead.
- [AS-42] If the filter returns fewer questions than the session size, the app
  says "Only 4 questions match" and offers to widen the filter or start with 4.
  It never pads with unrelated questions.

#### 7.3.3 Answering

- [AS-43] The answer editor is plain text with a word count, optional inline
  KaTeX, autosave every 3 seconds while typing, and a visible saved state
  (SPEC [11.4]).
- [AS-44] A timer is optional per session. When on, it counts up in mono and is
  never a hard stop in practice. In exams it counts down and is a hard stop
  (§7.4).
- [AS-45] Leaving a question keeps the draft. The session list shows which
  questions are answered, which are drafted and which are untouched.
- [AS-46] The answer is written to `answers` with `markedBy: "none"` before any
  marking starts, so a failed model call cannot lose it (SPEC [18.7]).

#### 7.3.4 Marking and feedback

- [AS-47] With a key, marking returns: total out of total marks, a mark per
  criterion, at least one quoted sentence from the learner's answer, and at
  least one specific next step (SPEC [11.5]). A response missing any of the four
  is treated as a failed mark, not a poor one.
- [AS-48] The result is labelled **"Estimated mark — not an official HSC mark"**
  at the top and beside the number (SPEC [11.6]), and the stored row has
  `isEstimate: true`.
- [AS-49] Without a key, self-marking shows the model answer or the guideline,
  asks for a mark per criterion, and writes the same record with
  `markedBy: "self"` (SPEC [11.7]).
- [AS-50] Error kinds are the closed list of six: `missing-cause`,
  `no-evidence`, `term-misuse`, `structure`, `unsupported-claim`,
  `unfinished` (SPEC [11.8]). The learner can remove any tag and add any tag;
  each change writes an `errorOverrides` row and never edits `answers.errorKinds`
  (DATA_MODEL [3.18]).
- [AS-51] Mark overrides are stored with `updatedAt` and the previous value is
  kept in the audit trail shown under "History". Nothing is silently replaced
  (SPEC [11.9] [11.10]).
- [AS-52] The feedback screen shows: the mark, the criteria table, the quoted
  evidence highlighted in the answer, the next step, the error tags, and
  "Mark again" (AI only, once) / "Edit my mark" / "Done".
- [AS-53] "Mark again" is allowed once per answer and replaces the estimate; the
  previous raw response stays until the learner deletes it `[PROPOSED]`.
- [AS-54] Marking a 10-mark extended response must show progress within one
  second and must be cancellable. Cancel keeps the answer and the draft mark
  `[PROPOSED]`.

#### 7.3.5 Practice screen sequence

1. **Setup.** Filter chips, a count ("18 questions match"), a size stepper and
   a Start button. The estimate ("about 34 minutes") sits under the button.
2. **Question.** Prompt, marks, type, a plain answer editor, a word count, an
   optional timer, and two actions: Next and Mark this answer. The question list
   is a drawer, not a sidebar, below 1024 px.
3. **Marking.** A progress line with the criterion being worked on, then the
   result.
4. **Feedback.** Mark, criteria table, quoted evidence, next step, error tags,
   and actions.
5. **Session end.** Marks per question, mean, error mix for the session, and one
   next action.

- [AS-117] The learner can mark question by question or answer all and mark at
  the end; both write one `answers` row per question and one
  `practiceSessions` row per session.
- [AS-118] A session with no marked answers still writes a `practiceSessions`
  row with `endedAt` set; it is not a study session until at least one answer is
  marked.
- [AS-119] The question drawer marks answered, drafted, flagged and untouched
  states with text, not colour alone.

### 7.4 Exams

An exam is a paper plus a duration plus a start time (SPEC [13.1]). It is the
only surface where the app refuses help.

#### 7.4.1 Papers

- [AS-55] A paper is imported from a PDF in Library or created empty. It stores
  course, title, year, source, page count (DATA_MODEL [3.14]).
- [AS-56] Questions in a paper are ordered by `paperId` and a `position` field
  `[PROPOSED]`; without it, ordering falls back to `createdAt`, which is not
  good enough for a real paper.
- [AS-57] A paper can be edited before a first attempt: add, remove, reorder,
  change marks. After an attempt exists, edits are allowed but the attempt keeps
  the marks it was marked against `[PROPOSED]`.
- [AS-58] A paper shows its total marks and its section structure when the
  import found one.

#### 7.4.2 Conditions

| Condition | Rule |
| --- | --- |
| Time | `startedAt + durationMinutes`, recomputed on load, never a stored countdown |
| Start | One confirmation screen: duration, total marks, "no hints, no feedback until you submit" |
| Hints | None. No tutor, no note peek, no model answer |
| Navigation | Free between questions; flags allowed |
| Submission | Once, at the end, with a confirmation |
| Autosave | Every 3 s and on every question change |
| Recovery | A reload resumes the same attempt with the timer still running |

- [AS-59] Starting an attempt writes the row before the first question renders.
  A crash between start and first render still leaves a resumable attempt.
- [AS-60] The timer is visible at all times in mono, with a warning at 5 minutes
  and at 1 minute. At zero the attempt submits itself with what is written
  `[PROPOSED]`.
- [AS-61] Flags are per question, stored locally in the attempt draft, and shown
  in the question list as a marker.
- [AS-62] The attempt cannot be paused. Leaving the page keeps the timer running
  and shows a warning on return. This is stated before start `[PROPOSED]`.
- [AS-63] No AI call is allowed while the attempt is in progress. The tutor route
  refuses with "Not during an exam" `[PROPOSED]`.
- [AS-64] Submitting with unanswered questions asks once: "3 questions have no
  answer. Submit anyway?" and lists them.

#### 7.4.3 After submission

- [AS-65] Marking runs question by question with a progress count and a cancel
  that keeps the answers and allows self-marking.
- [AS-66] The result shows the total, per-question marks, time per section, the
  error kinds found, and a comparison with the previous attempt at the same
  paper when one exists (SPEC [13.4]).
- [AS-67] The band estimate appears only when the paper has a known total and
  the learner has at least two marked attempts on that paper. It is labelled
  "Estimated band — not an official result" `[PROPOSED]`.
- [AS-68] A marked paper can be exported as a PDF with the questions, the
  learner's answers, the marks, the criteria and the estimate label. Export is
  client-side and needs no server `[PROPOSED]`.
- [AS-69] Attempts are separate records. The best and the latest are both shown,
  and neither is deleted by starting another (SPEC [13.6]).

#### 7.4.4 Exam countdown

- [AS-70] Each exam appears on Today and in Plan with days remaining (SPEC
  [13.5]). Under 14 days it is the first item on Today.
- [AS-71] Within 7 days, the next-action ranking puts an unmarked paper first
  (Part 6 §6.1).
- [AS-72] The countdown uses local calendar days, not 24-hour periods, so an
  exam tomorrow at 9 a.m. reads "1 day" all evening.

#### 7.4.5 The attempt screen

- [AS-120] A two-column layout at 1024 px and up: the question list on the left
  (numbers, flags, answered state), the question and editor on the right. Below
  1024 px the list is a drawer.
- [AS-121] The timer sits in the top bar, in mono, tabular numerals, with a
  warning colour at 5 minutes and 1 minute. It never turns into a modal.
- [AS-122] The answer editor has no KaTeX toolbar in an exam unless the paper
  says the real exam allows it; the default is plain text plus inline maths
  `[PROPOSED]`.
- [AS-123] No spell-check underline, no autocomplete from notes, no AI button.
  The browser's own spell-check is left on because the real exam is handwritten
  `[PROPOSED]`.
- [AS-124] Submitting shows a summary: answered, unanswered, flagged, time used.
  Then one confirmation, then marking.
- [AS-125] After submission the attempt is read-only. Editing an answer is not
  offered, because a marked record must match what was marked (SPEC [13.2]).
- [AS-126] A resumed attempt after a reload shows a single notice: "Resumed. 48
  minutes remain." It does not reset the timer or the answers.

### 7.5 Marking

Marking is the feature that decides whether Manan is honest or a toy. It is
graded, versioned and measured.

#### 7.5.1 The request

- [AS-73] The prompt contains: the course, the topic, the question, the marks,
  the criteria, the learner's answer, and the year level. It contains no other
  course, no profile, no history (SPEC [18.6]).
- [AS-74] The model must return a JSON object with `criteria[]`, `total`,
  `quoted[]`, `nextStep`, `errorKinds[]` and `confidence`. The app validates it
  with zod and rejects a malformed reply as a failed mark.
- [AS-75] `quoted[]` must contain at least one substring that exists in the
  learner's answer. A quote that is not in the answer invalidates the mark.
- [AS-76] `confidence` is `high`, `medium` or `low`. A `low` result is shown with
  "The model was unsure. Check the criteria yourself." and self-marking is
  offered beside it `[PROPOSED]`.
- [AS-77] If the answer is under 15 words for a question worth 4 marks or more,
  the app asks for confirmation before spending a call: "This answer is very
  short. Mark anyway?" `[PROPOSED]`.
- [AS-78] A refusal or an empty answer from the model is reported as "Not
  marked" with the reason and three actions: retry, self-mark, exit. It is never
  shown as 0 marks.

#### 7.5.2 The standard

- [AS-79] The rubric prompt states the HSC band descriptors for the question
  type, not a generic "grade this" instruction. Band language is quoted from
  the NESA descriptors in the app's own words, never copied wholesale
  (A-16, SPEC §19).
- [AS-80] Marking is criterion-first: each criterion is awarded independently,
  then summed. A holistic mark that is not the sum is rejected by validation.
- [AS-81] The next step must name an action the learner can take on the next
  attempt, not a restatement of the criteria.
- [AS-82] The estimate label is applied by the app, not by the model. A model
  that returns a mark with no label still gets the label in the interface and in
  the record.

#### 7.5.3 Calibration and audit

- [AS-83] The quality bar is the SPEC one: on **24 calibration questions** in
  `tests/marking/`, at least **80% of criterion marks within ±1** of the agreed
  mark (SPEC [18.9]). The set covers each question type, each course family and
  each of the six error kinds.
- [AS-84] A prompt or model change requires a re-run and a recorded result in
  `docs/plans/manan-v1/prd/11-quality.md` §11.6. A run below the bar blocks release.
- [AS-85] Every model call stores `aiRawResponses` with `kind: "marking"`
  (DATA_MODEL [3.17]). The learner can delete the transcript and keep the mark
  `[PROPOSED]`.
- [AS-86] A human override of a criterion mark is stored with the new value and
  the old one in the answer history. The disagreement count is kept for the
  calibration log `[PROPOSED]`.
- [AS-87] No model call ever receives the learner's key in its text, and no key
  appears in `aiRawResponses` (SPEC [18.3]).

#### 7.5.4 Overrides and the disagreement log

- [AS-127] The criteria table on the result screen is editable: each row has a
  mark stepper and a reason field. Saving writes the new marks, keeps the old
  ones in the answer history, and leaves `isEstimate` true with a note "edited
  by you".
- [AS-128] An override is never mixed into the AI's criterion marks in place.
  The record keeps both: `criterionMarks` (the AI's) and
  `criterionOverrides[]` `[PROPOSED]`.
- [AS-129] The learner can flag an explanation as "unfair", "too generous" or
  "misquoted". The flag is stored with the answer and counted in the
  disagreement log. It is not sent anywhere automatically.
- [AS-130] The disagreement log is local and exportable. It is the evidence a
  teacher or the owner uses to judge the marking, and it never leaves the device
  without an explicit export.

### 7.6 Tutor

The tutor explains and questions. It does not do the assessed work.

#### 7.6.1 Threads and context

- [AS-88] A thread is scoped to one course and optionally one topic (SPEC
  [14.1]). A thread created from a note starts with that note as context.
- [AS-89] Context assembly order: the open note, the topic's syllabus points,
  the source chunks the learner has open, the learner's recent error kinds, and
  the last 10 messages. Nothing from another course (SPEC [18.6]).
- [AS-90] Context is budgeted: at most **6,000 tokens** of learner material per
  turn, trimmed oldest-source-first, and the thread says "Using 3 of your
  sources" so the learner can see what was sent `[PROPOSED]`.
- [AS-91] A thread stores `tutorThreads` and `tutorMessages` with the mode per
  message, so a thread that switched modes still reads correctly
  (DATA_MODEL [3.25]).
- [AS-92] Threads are local, exportable and deletable one by one (SPEC [14.7]).
  Deleting a thread deletes its messages in one transaction.

#### 7.6.2 Modes

| Mode | Behaviour | Refusal rule |
| --- | --- | --- |
| Grounded | Answers only from the learner's material for that course, cites note or source titles (SPEC [14.2] [14.3]) | If absent: "That is not in your material. Do you want to add a source?" |
| Socratic | Asks a question back; gives no final answer until the learner attempts one | If the learner asks for the answer twice: gives a hint, not the answer |
| Exam drill | Poses a question, waits, then marks with the marking pipeline `[PROPOSED]` | Refuses if an exam attempt is open |

- [AS-93] The mode is switchable inside a thread and shown on every message
  (SPEC [14.4]).
- [AS-94] The tutor never writes an answer the learner can submit as their own
  to an assessed task. It may outline, question, correct, and give a worked
  example on a **different** question `[PROPOSED]`.
- [AS-95] Uncertain statements say so. A claim about the syllabus that is not in
  the material is not presented as fact; the tutor says "not in your material"
  and offers to search the syllabus text the learner imported `[PROPOSED]`.
- [AS-96] Every grounded answer ends with its citation line. An answer with no
  citation is shown as "Uncited" and the learner can retry `[PROPOSED]`.
- [AS-97] Streaming shows tokens as they arrive with a stop button. Stopping
  keeps the partial message, marked "stopped" `[PROPOSED]`.
- [AS-98] A failed call keeps the learner's message, shows the failure reason,
  and offers retry. The thread is never left with a half-written turn.

#### 7.6.3 The thread screen

- [AS-131] Messages are full-width blocks, learner right-aligned on desktop and
  full width on a phone, with a mode chip on every tutor message (SPEC [14.4]).
- [AS-132] Citations render as a line under the answer: note or source title,
  tappable, opening the note or the source at the cited chunk. No footnote
  numbering in 1.0 `[PROPOSED]`.
- [AS-133] The composer is a multi-line textarea with Enter to send and
  Shift+Enter for a new line, a mode switch, and a stop button while streaming.
- [AS-134] A thread started from a note shows a pinned context chip: "Note:
  Enzymes". Removing the chip removes the note from later turns but not from the
  stored messages `[PROPOSED]`.
- [AS-135] Code and maths in an answer render as in notes: KaTeX and mono. A
  broken formula shows its source instead of an empty box.
- [AS-136] An empty thread shows three starter questions built from the topic's
  syllabus points, not from the model, so they work with no key `[PROPOSED]`.

### 7.7 Without a key

A learner with no key loses marking and tutoring. Everything else must still be
real. The degraded experience is designed, not accidental.

| Surface | Without a key | The app says |
| --- | --- | --- |
| Review | Full function | Nothing; no key needed |
| Practice, imported questions | Works; self-marking with model answer or guideline | "Self-mark. Add a key to get an estimated mark instead." |
| Practice, generation | Off | "Making questions needs a key. Import a paper instead." |
| Exam, imported paper | Works; self-marking per criterion | Same as practice |
| Exam, mark breakdown | Self-marked only | "You marked this yourself." |
| Tutor, grounded | Shows the material it would use and the question it would ask (SPEC [14.5]) | "A conversational answer needs a key." |
| Tutor, Socratic | Shows the opening question, no follow-up | "A conversation needs a key." |
| Insights, error mix | Full, from self-marked tags | Nothing |
| Insights, mean mark | Self-marked only, labelled | "Self-marked answers only." |

- [AS-99] The app never fakes an AI answer without a key (SPEC [14.5]).
- [AS-100] A key-required action shows the same "Add a key" sheet everywhere,
  with the reason for this action and a link to Settings.
- [AS-101] In 1.1 the app credit replaces the key requirement for a capped
  monthly amount; the degraded path above remains for learners who use up the
  credit `[PROPOSED]`.

#### 7.7.1 What 1.1 changes

- [AS-137] The app credit is a monthly allowance of marking and tutor calls,
  counted in the app, not by the provider. The counter is visible in Settings
  and on the degraded sheet.
- [AS-138] Credit calls still carry no provider key, still go browser-direct or
  through the credit broker decided in O-2, and still produce the same answer
  records with the same estimate label.
- [AS-139] When the credit runs out, the degraded experience of §7.7 is shown,
  with the reset date. No feature is silently removed.
- [AS-140] The calibration bar applies to credit calls too. A cheaper model does
  not get a lower bar (SPEC [18.9]).

### 7.8 Cross-cutting rules

- [AS-102] Any action over one second shows progress with a count ("Marking 3 of
  10"), never an indefinite spinner.
- [AS-103] Every long action is cancellable, and cancel keeps the data already
  written.
- [AS-104] Navigation never loses an answer, a rating or a mark. The write
  happens before the transition.
- [AS-105] Marking and generation are idempotent per answer: retrying after a
  network failure does not create a second marked record; the existing answer
  row is updated with the new result and history.
- [AS-106] The app never starts a paid call without a learner action. No
  background marking, no auto-retry more than once, no pre-generation.
- [AS-107] No surface shows a mark without its label, its denominator and its
  criteria. A bare number is a defect.
- [AS-141] Error kinds, marks and feedback are data. The raw transcript is
  optional and deletable (SPEC [18.8]).
- [AS-142] Every assessment surface names its course and topic set in a header,
  so a learner always knows which exam they are practising for.
- [AS-143] No assessment surface uses red for a low mark. Low marks use ink and
  a neutral panel; red is reserved for destructive actions and errors.
- [AS-144] A mark is stored as a number, never a string. Rounding is to one
  decimal in the interface and stored exact in the record `[PROPOSED]`.
- [AS-145] Every write to `answers`, `examAttempts`, `cards` or `reviewLogs`
  happens through its repository, never directly against Dexie.

### 7.9 Acceptance criteria

1. A fixed clock and fixed parameters produce a byte-identical `FsrsState` for
   the same rating sequence, across 100 runs.
2. Undo after a rating restores the previous `fsrs` and removes exactly one
   `reviewLogs` row.
3. A review session with 200 cards can be completed with the keyboard only, no
   pointer, in under 12 minutes at 3 seconds per card.
4. Exiting at card 40 of 200 and reopening shows 40 ratings kept and 160 due.
5. A suspended card never appears in a queue, and resuming it restores it.
6. Practice with 4 matching questions for a 10-question session says so and
   never pads.
7. A criterion sum that does not equal the question total blocks the save.
8. A malformed model reply produces "Not marked", keeps the answer and offers
   self-marking.
9. Editing the AI's error tags writes `errorOverrides` and leaves
   `answers.errorKinds` untouched.
10. An exam reload at minute 40 of 90 resumes the attempt with 40 minutes gone.
11. Submitting an exam with no answers is possible after one confirmation and
    produces a mark of 0 with all six error kinds untagged.
12. Marking 24 calibration questions reaches 80% criterion agreement within ±1
    before release, and the run is recorded.
13. A grounded tutor answer with no citation is labelled "Uncited".
14. Without a key, no surface ever displays a generated answer or an estimated
    mark.
15. Every marking result carries `isEstimate: true` and the label in the UI.

### 7.10 Open questions

| # | Question | Default if unanswered |
| --- | --- | --- |
| Q1 | Does 1.0 include a `position` field on questions for paper order? | Yes; add it in R-5 as a schema field, not a new version, while the app is pre-release |
| Q2 | Should a review session include cards from a suspended course? | No; a suspended course is out of the queue |
| Q3 | Is "cancel marking" a partial mark or no mark at all? | No mark; the answer stays unmarked |
| Q4 | Does self-marking count toward "mean mark" in Insights? | Yes, labelled "self-marked only" |
| Q5 | Band estimate: per paper, per course, or not in 1.0? | Not in 1.0; show readiness instead |
| Q6 | Should the tutor be able to read a source the learner has not opened? | Yes, within the same course, with the source named in the citation |
| Q7 | Can a learner delete a single review log to "fix" a rating? | No; they can re-rate the card, which writes a new log |
| Q8 | Is the 24-question calibration set used for every model, or one per provider family? | Per provider family, minimum one full run each |
