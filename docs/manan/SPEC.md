# Manan — Product Specification

Version 1.0.0 · Status: **approved spec, build pending** · Owner: repository owner

This document says what Manan is and what it must do. Numbers in brackets are
requirement identifiers. `TESTS` refers to `TEST_PLAN.md`.

---

## 1. The promise

Manan is the place a Year 11 or Year 12 student in NSW keeps their study day.

It answers four questions on one screen:

1. What should I do now?
2. Where is my material?
3. How am I actually going?
4. Am I on track for the exam?

[1.1] Every study action the learner takes — reading, note writing, practice,
paper attempt, tutor question, review — writes to one record. The record is
local, owned by the learner, and readable without a network.

[1.2] Nothing in the app is gated behind a payment, a trial, or an account. The
learner opens the app and studies.

[1.3] Where the app uses AI, it says so at the point of use, and it labels the
output as an estimate. [1.4] Where the app cannot work without AI, it offers a
non-AI path that produces a real result, not a stub.

## 2. What Manan is not

- **Not a NoNotes update.** No data is imported, migrated, or read from the
  `nonotes` database. [2.1]
- **Not a social product.** No feeds, no leaderboards, no sharing of answers.
- **Not a content marketplace.** Manan ships no NESA text and no question bank.
- **Not a chat app with a study theme.** The tutor is scoped to the learner's
  courses and material.
- **Not a cloud app with an offline mode.** It is an offline app. The network is
  optional for every non-AI feature.

## 3. Who it is for

[3.1] Primary user: a NSW student in Year 11 or Year 12, studying four to six
courses, preparing for the HSC, usually on a laptop, often offline or on a
metered connection.

[3.2] Secondary user: the same student on a phone, for a five-minute review or
to check today's plan.

[3.3] The app assumes one learner per browser profile. It does not assume a
shared device.

[3.4] Reading level of the interface: plain English, short sentences. Syllabus
terms keep their official wording because the exam uses that wording.

## 4. Design principles

1. **Light first.** The manuscript page is the default. Dark is a full second
   theme, not an inversion. [4.1]
2. **Saffron is an accent.** It marks the next action, the current selection,
   and the current time. It is never a page background and never body text on a
   light surface. [4.2]
3. **One next action.** Every area names the single next thing to do.
4. **No dead ends.** A screen with nothing to show says why, and offers the
   action that fills it.
5. **Numbers are typeset.** Marks, clocks, counts and dates use the mono face
   and tabular figures, so columns line up. [4.3]
6. **Motion explains, never decorates.** 120–220 ms, ease-out, and reduced to
   none under `prefers-reduced-motion`. [4.4]
7. **The learner owns the data.** Export is one action and produces a complete
   file.

## 5. Visual identity

### 5.1 Palette

Measured with the repository's own contrast maths (`scripts/check-contrast.mjs`),
WCAG 2.2 relative luminance.

| Token | Value | On paper `#FAF4E8` | Use |
| --- | --- | --- | --- |
| `--paper` | `#FAF4E8` | — | Page canvas |
| `--cream` | `#F3E9D6` | — | Recessed panel, table stripe |
| `--ink` | `#1E1B16` | 16.15:1 | Body text |
| `--ink-soft` | `#4A4238` | passes 4.5:1 | Secondary text |
| `--indigo` | `#2F4A78` | 8.08:1 | Primary action, links, focus ring |
| `--indigo-deep` | `#22375C` | higher | Pressed state, headings |
| `--saffron` | `#B45309` | 4.58:1 | Accent fill, rule, marker |
| `--saffron-soft` | `#F6D9A8` | — | Accent tint behind text |
| `--rule` | `#D9CBB2` | — | Hairline divider (decorative) |

Rules:

- [5.1] Saffron on `--cream` measures **4.24:1** and fails the 4.5:1 text
  target. Saffron is therefore a **fill and rule colour only**. Text that must
  read as accent uses `--indigo` or `--saffron-ink` (a darkened saffron chosen
  to pass on cream).
- [5.2] No colour pairing ships unless `npm run check:contrast` passes it.
- [5.3] Semantic state colours (success, warning, danger, info) are separate
  tokens, measured on paper and on cream. Saffron is not the warning colour.
- [5.4] Identity colours (browser chrome, manifest) match `--paper` in light.

### 5.2 Typography

Four families, all SIL Open Font License, all self-hosted as WOFF2, all loaded
with `next/font/local`. `next/font/google` is forbidden. [5.5]

| Role | Family | Weights | Notes |
| --- | --- | --- | --- |
| Display and headings | **Fraunces** | 300, 400, 600, 700 (opsz variable) | Course titles, area titles, wordmark. Soft optical size at large sizes. |
| Interface and body | **Public Sans** | 400, 500, 600, 700 | Everything readable. Tight tracking at small sizes. |
| Numbers, clocks, code | **JetBrains Mono** | 400, 500, 700 | Marks, timers, counts, dates, formulas in code blocks. Tabular by default. |
| Wordmark only | **Tiro Devanagari Hindi** | 400 | The word मनन in the wordmark. Not used for Hindi content. |

- [5.6] No system-ui, Arial, Helvetica, or Inter fallback is used as a design
  font. The fallback stack is a metrics-matched local stack, declared once.
- [5.7] Total WOFF2 budget: **220 KB** for the whole app, subset to Latin,
  Latin-1 Supplement, and the Devanagari wordmark glyphs only. `check:fonts`
  fails the build above budget.
- [5.8] Every family is recorded in `DECISIONS.md` with its licence file path
  and source URL.

### 5.3 Layout

- [5.9] Desktop: left rail (72 px collapsed, 240 px expanded), content column
  with a maximum measure of 68 characters for prose, right context panel on
  Today and Practice.
- [5.10] Below 1024 px: the rail becomes a bottom bar with five items, and the
  rest live under "More".
- [5.11] Below 640 px: one column, 16 px gutters, 44 px minimum touch target.
- [5.12] Focus is always visible: 2 px indigo ring, 2 px offset, never removed.

## 6. Information architecture

Nine areas, in this order in the rail. [6.1]

| # | Area | Route | Job |
| --- | --- | --- | --- |
| 1 | Today | `/` | The day's workspace |
| 2 | Courses | `/courses` | Course, topic, syllabus and note structure |
| 3 | Library | `/library` | Sources, papers, imported documents |
| 4 | Practice | `/practice` | Questions by topic, marked |
| 5 | Exams | `/exams` | Timed papers and countdowns |
| 6 | Tutor | `/tutor` | Grounded and Socratic help |
| 7 | Plan | `/plan` | Dates, week grid, 14-day forecast |
| 8 | Insights | `/insights` | The 13 metrics |
| 9 | Settings | `/settings` | Theme, fonts, key, data, export |

- [6.2] **Review is a flow, not an area.** It opens from Today, from a topic, or
  from a due count, and returns the learner where they started.
- [6.3] Every area has a stable URL, works on reload, and restores its own
  state from the URL where the state is a filter.
- [6.4] No area requires a network connection except Tutor, Practice
  generation, and marking.

## 7. First run

Four steps, skippable after step 2. [7.1]

1. **Pick courses.** A searchable list of the 23 selectable courses, grouped by
   key learning area. Multi-select. Each shows its syllabus version year.
2. **Set a daily goal.** Minutes per day. Default **90**. Range 15–480, in
   15-minute steps.
3. **Add exams** (optional). Course, paper, date. Feeds the countdown.
4. **Import syllabus** (optional). A file the learner has. Parsed locally.

- [7.2] The first run writes only what the learner confirms. Cancelling at step
  1 leaves no course records.
- [7.3] After step 2, a "Start with today" button goes to Today. The remaining
  steps sit on Today as one dismissible card, not a modal.
- [7.4] Total time to first Today screen: under 60 seconds for a learner who
  picks courses and accepts the default goal.

## 8. Today — the split workspace

Today is two panes: **the plan** on the left, **the material** on the right.
[8.1]

### Left pane — the day

- Greeting, date, and days to the nearest exam. [8.2]
- **Session proposal.** The app proposes a day's length from the learner's goal,
  the time already studied today, and what is due. It states the proposal in one
  sentence and offers "shorter" and "longer". [8.3]
- **Next action card.** One primary action, chosen by this order: overdue review
  → exam in 7 days with an unmarked paper → new topic in a course with the least
  revision coverage → practice on the weakest error kind → read the next
  syllabus point. [8.4]
- **Today's blocks.** Up to four: Review, Practice, Study a topic, Paper. Each
  shows its own time estimate and its own start button. [8.5]
- **Done today.** Minutes studied, cards reviewed, questions answered, topics
  touched. Real numbers, no gamification. [8.6]

### Right pane — the material

- The current topic's note, in the Library editor, editable in place. [8.7]
- Tabs: Note · Sources · Questions · Syllabus. [8.8]
- If no topic is open, the pane shows the most recent note, or the course the
  learner touched last.

- [8.9] Today works fully offline. Without a key it proposes review, reading and
  practice from imported papers, and it says which proposals need a key.
- [8.10] The split collapses to a single column below 1024 px, with the plan
  first and the material one tap away.

## 9. Courses

- [9.1] A course card shows: title, syllabus version year, revision coverage,
  syllabus completion, due count, next exam date.
- [9.2] Inside a course: topics in syllabus order, each with coverage state
  (untouched · studied · revised), note count, question count.
- [9.3] Topics can be renamed, reordered, added, and archived. Archived topics
  keep their notes and questions.
- [9.4] A course can be removed. Removal asks what to do with its topics, notes,
  papers and questions: keep in Library, or delete.
- [9.5] Syllabus view per course: the imported or built-in structure of modules
  and content points, each markable as covered. Coverage feeds syllabus
  completion.
- [9.6] Course colours come from a fixed set of eight identity tints, all
  measured against paper and cream.

## 10. Library

One place for everything the learner brings in or writes. [10.1]

- **Sources.** Pasted text, markdown, PDF, and URL. PDFs are parsed on device.
  [10.2]
- **Papers.** Imported exam papers, as PDF or as a ZIP of PDFs. ZIP is read with
  `fflate`. [10.3]
- **Notes.** Written in the editor, attached to a topic. [10.4]

### Note editor

- Rich blocks: heading, paragraph, list, quote, table, code, callout, image,
  divider, and a maths block. [10.5]
- Maths renders with KaTeX, input as LaTeX. [10.6]
- Images are stored as blobs in the database, resized to a maximum of 1600 px on
  the long edge before storage. [10.7]
- Autosave on a 600 ms idle debounce and on blur. A visible "saved" state.
- Every note keeps a revision history of the last 20 saves. [10.8]
- Export of a note as Markdown, with maths as LaTeX and images as a folder.

- [10.9] The Library list filters by type, course, topic and text. The filter
  lives in the URL.
- [10.10] Import never overwrites. A duplicate file name gets a suffix and both
  are kept.
- [10.11] A failed parse says which page or which file failed and keeps the
  original file.

## 11. Practice

- [11.1] Questions come from two sources only: **imported papers** and
  **generation from the learner's own key**. Manan ships no authored bank.
- [11.2] A question records: course, topic, marks, type (multiple choice, short
  answer, extended response), source, and a model answer or marking guideline
  when one exists.
- [11.3] A practice session is built from a filter: course, topic, marks,
  source, or "weakest error kinds".
- [11.4] Answering: the learner writes in a plain editor with a word count and,
  for maths, inline KaTeX. Timer is optional and shown in mono.
- [11.5] Marking. With a key, the app marks against the question's criteria and
  returns: a mark out of the total, a per-criterion mark, at least one quoted
  sentence from the learner's answer, and at least one specific next step.
  [11.6] The result is labelled **"Estimated mark — not an official HSC mark"**
  at the top and beside the number.
- [11.7] Without a key, the learner self-marks: the app shows the model answer or
  guideline, the learner sets the mark per criterion, and the same record is
  written with `markedBy: "self"`.
- [11.8] Every marked answer is tagged with zero or more of **six error kinds**,
  a closed list: `missing-cause`, `no-evidence`, `term-misuse`, `structure`,
  `unsupported-claim`, `unfinished`.
- [11.9] The learner can override any error tag, and any mark. Overrides are
  kept with a timestamp and never silently replaced. [11.10]

## 12. Review — the flow

- [12.1] Scheduling uses **ts-fsrs** with **fixed parameters**, no per-learner
  tuning in 1.0, and an **injected clock** so tests are deterministic.
- [12.2] Ratings are the four FSRS grades: Again, Hard, Good, Easy, mapped to
  1–4.
- [12.3] Review opens as a full-height flow with a progress count, a keyboard
  path (space to reveal, 1–4 to rate, Esc to exit), and no other navigation
  until it ends.
- [12.4] Exiting mid-flow keeps every rating already given.
- [12.5] A card shows its source when it has one, so the learner can jump to the
  paragraph it came from.
- [12.6] Review is reachable from Today, from a course, from a topic, and from
  the due badge. It is not a rail item.
- [12.7] Time spent reviewing counts toward time studied under the rule in
  §17.2.

## 13. Exams

- [13.1] A timed paper is a paper plus a duration plus a start time. The timer
  runs in the interface and survives a reload.
- [13.2] The learner answers all sections, then **submits at the end**. There is
  no per-question submission and no partial marking during the attempt.
- [13.3] On submit: marking as in §11.5, or self-marking as in §11.7.
- [13.4] After marking: total, per-question marks, time per section, and the
  error kinds found. Compared with the learner's previous attempt at the same
  paper when one exists.
- [13.5] The countdown to each exam appears on Today and in Plan. Under 14 days
  it becomes the first item on Today.
- [13.6] A paper can be attempted again. Attempts are separate records; the
  best and the latest are both shown.

## 14. Tutor

- [14.1] A tutor thread is scoped to one course and, optionally, one topic.
- [14.2] **Two modes, switchable inside a thread**: **Grounded** (answers only
  from the learner's notes and sources for that course; says "not in your
  material" when the answer is absent) and **Socratic** (asks a question back,
  gives no final answer until the learner attempts one).
- [14.3] Grounded answers cite the note or source they used, by title.
- [14.4] The thread shows the mode on every message.
- [14.5] Without a key, Tutor shows the material it would have used and the
  question it would have asked, and says that the conversational answer needs a
  key. It does not fake an answer. [14.6]
- [14.7] Threads are local records, exportable, and deletable per thread.

## 15. Plan

Plan holds four blocks. [15.1]

1. **Exams and countdown.** Every exam with date, paper and days remaining.
2. **Fit.** Two dates: the exam date and the learner's last study date. The app
   says whether the remaining syllabus fits, with the daily minutes required.
3. **Week grid.** Seven columns, blocks draggable between days.
4. **14-day forecast.** Per day: minutes planned, minutes of review due, topics
   suggested.

- [15.2] **Spread** is the control that moves work across the forecast. The
  learner sets how many days work may move; the forecast reflows and says what
  moved.
- [15.3] Skipping a block does not delete it. The app asks where it goes: to
  another day, to the backlog, or dropped. [15.4]
- [15.5] The plan is a proposal. Moving a block never changes the underlying
  due dates of cards.
- [15.6] Plan works offline. Only AI topic suggestions need a key.

## 16. Insights

[16.1] Thirteen metrics, a closed list. Nothing else is shown as a metric.

| # | Metric | Definition |
| --- | --- | --- |
| 1 | Time studied | Minutes under the rule in §17.2, per day and per course |
| 2 | Cards reviewed | Ratings recorded, per day |
| 3 | Retention | Share of reviews rated Good or Easy, 30-day window |
| 4 | Questions answered | Marked or self-marked answers |
| 5 | Mean mark | Mean percentage across marked answers, per course |
| 6 | Mark trend | Mean mark of the last 10 answers against the previous 10 |
| 7 | **Revision coverage** | Share of a course's topics studied at least once |
| 8 | **Syllabus completion** | Share of syllabus content points marked covered |
| 9 | Error mix | Count per error kind, share of all tagged answers |
| 10 | Error trend | Change in the top error kind over 30 days |
| 11 | Study streak | Consecutive days with at least one study action |
| 12 | Plan adherence | Share of planned blocks completed in the last 7 days |
| 13 | Exam readiness | Per exam: revision coverage, syllabus completion, mean mark, days left |

- [16.2] Every chart is hand-built SVG. No chart library. [16.3]
- [16.4] Every metric states its window and its denominator on screen.
- [16.5] A metric with fewer than five data points says "not enough data yet"
  instead of drawing a line.
- [16.6] Insights is read-only. It never changes the schedule.

## 17. Settings

- [17.1] **Theme**: Light (default), Dark, Follow system. Stored locally.
- **Typography**: base size 15/16/17/18 px; comfortable or compact density.
- **Daily goal**: minutes, and preferred study window. [17.2]
- **Key**: paste a provider key; choose **session only** (default) or **remember
  with a passphrase** (encrypted, WebCrypto AES-GCM, key derived with PBKDF2).
  A "forget key" action always present. [17.3]
- **Data**: export everything as one JSON file plus a Library folder; import a
  Manan export; delete all data with a typed confirmation. [17.4]
- **About**: version, font licences, and the statement that marks are
  estimates.

### 17.2 Time studied — the one definition

[17.5] Time studied is minutes with a study screen open and the tab active. The
count ends at the first of: 120 seconds idle, navigation away from a study
screen, or 3 hours of continuous counting. The count never runs on Settings,
Insights, or the Library list. It is stored as whole minutes per day per course.

- [17.6] Clock changes and sleeping devices must not create negative or absurd
  durations. A session longer than 3 hours is clamped, not split.

## 18. AI behaviour

- [18.1] **1.0 uses the learner's own key** (BYOK): the learner's provider
  account, the learner's cost. **1.1 adds an app credit** for learners without a
  key. [18.2]
- [18.3] The key is held in memory by default. It is never written to the
  database, logs, URLs, error reports, or analytics. If "remember" is chosen it
  is stored only as ciphertext with a salt and IV, decryptable only with the
  passphrase.
- [18.4] All model calls go directly from the browser to the provider. There is
  no Manan server in the path in 1.0.
- [18.5] Every AI output that scores work is labelled an estimate, in the
  interface and in the stored record (`isEstimate: true`).
- [18.6] Prompts include only the learner's own material for that course, the
  question, the criteria, and the answer. No other course, no profile data.
- [18.7] A failed or refused call leaves the answer intact and offers retry,
  self-mark, or exit. It never loses work.
- [18.8] AI output is never the only copy of anything. Marks and feedback are
  stored as data; the raw response is kept for audit and can be deleted.

### 18.9 Marking quality bar

[18.9] Marking ships only if, on 24 calibration questions in `tests/marking/`,
at least **80% of criterion marks** fall within **±1** of the agreed mark. The
set covers each question type, each course family, and each of the six error
kinds. [18.10] The set is versioned; a change to prompts or model requires a
re-run and a recorded result.

## 19. Curriculum, syllabus and copyright

### 19.1 Coverage

[19.1] Manan 1.0 knows **23 selectable courses** across **24 course identities**
and **22 syllabus-version records**. Course identity and syllabus version are
separate: Enterprise Computing and Software Engineering share a syllabus
document but are different courses; English Extension 1 and 2, and Mathematics
Standard 1 and 2, each share one document across two courses. [19.2]

### 19.2 Syllabus versions

| Course | Syllabus | First HSC | Notes |
| --- | --- | --- | --- |
| English Standard | 2024 | 2026 | |
| English Advanced | 2024 | 2026 | |
| English Extension 1 | 2024 | 2026 | Shared document |
| English Extension 2 | 2024 | 2027 | Shared document |
| Mathematics Standard 1 | 2024 | 2026 | Shared document |
| Mathematics Standard 2 | 2024 | 2026 | Shared document |
| Mathematics Advanced | 2024 | 2026 | |
| Mathematics Extension 1 | 2024 | 2026 | |
| Mathematics Extension 2 | 2024 | 2027 | Year 12 only |
| Biology | 2025 | 2027 | |
| Physics | 2025 | 2027 | |
| Chemistry | 2025 | 2028 | |
| Modern History | 2024 | 2027 | |
| History Extension | 2024 | 2026 | |
| Legal Studies | 2025 | 2027 | |
| Economics | 2025 | 2027 | |
| Business Studies | 2026 | 2028 | |
| Engineering Studies | 2026 | 2028 | |
| Graphics and Multimedia Technology | 2026 | 2028 | |
| Enterprise Computing | 2022 | 2025 | First HSC 2025, not 2026 |
| Software Engineering | 2022 | 2025 | First HSC 2025 |
| Science Extension | 2017 | 2019 | Implemented Term 4 2018; Year 12 only |
| Food Technology | 2013 | 2014 | Current; first HSC year `[DERIVED]` |
| Industrial Technology | 2013 | 2014 | Current through the final 2028 HSC cohort |

- [19.3] Every row carries the source URL it was checked against and the date
  it was checked. A row without both is a defect.
- [19.4] A course shows its syllabus year in the picker and on its card, so a
  learner on an older cohort is not silently given the wrong structure.

### 19.3 Copyright

[19.5] NESA syllabus and paper text is **all rights reserved**. The free
teacher licence does not extend to products or organisations. Therefore Manan:

- ships its own topic names, descriptions and structures, written from scratch;
- links out to official NESA documents rather than embedding them;
- parses documents the learner supplies, on the learner's device, and stores
  the result only in the learner's own database;
- never redistributes an imported paper or syllabus file to another learner.

[19.6] The app states this in Settings → About and at the point of import.

### 19.4 Open questions

- `[OPEN]` Course↔syllabus-version cardinality. At least two clusters (English
  Extension 1/2; Mathematics Standard 1/2) share one document, and Enterprise
  Computing / Software Engineering share one. The model must express
  many-to-many without duplicating topic trees. Until resolved, the data model
  holds a join table and the UI treats a shared document as one structure with
  two course views.
- `[OPEN]` Whether imported syllabus parsing is in 1.0 or 1.1. It is specified
  here as optional in first run, and can ship dark if the parser misses its
  accuracy bar.

---

## 20. Acceptance for 1.0

Manan 1.0 ships when all of these are true.

1. A new learner reaches Today in under 60 seconds and can study without a key.
2. All nine areas exist, reload safely, and work offline except the three
   AI-gated actions.
3. Contrast gate and font gate pass, and the font budget is under 220 KB.
4. A note with maths, an image and a table survives export and re-import.
5. A paper can be imported, attempted under time, marked (AI or self), and
   reviewed afterwards.
6. The 13 metrics each show a real number or an honest "not enough data".
7. Export produces one file that restores the whole database.
8. Marking calibration passes at ≥80% of criterion marks within ±1.
9. No feature reads from the `nonotes` database, and the database is named
   `manan`.
10. The shipped bundle contains no build-tool client, and `next build` passes
    with every build tool disconnected. [21.8]

## 21. Building Manan: tools and services `[PENDING OWNER]`

This section is about the build, not the product. It records what the builder
has available, so that no one has to guess or reinstall it later.

- [21.1] **Manan ships no tool integration.** No MCP server, model tool, or
  remote build service is a runtime dependency. A learner's device talks to the
  provider the learner chose, and nothing else. [1.2]
- [21.2] **Eight servers are configured on the build machine**: Context7,
  shadcn, Radix UI, Playwright, Browse, UTCP, Prompteneering and SkillsMP.
  **Seven answer. SkillsMP does not.** It is configured with no credential, and
  no tool from it appears. It is not a working connection.
  `ARCHITECTURE.md` §16 gives the job of each and when it is used. In the build
  they serve these jobs:

  | Server | Used for |
  | --- | --- |
  | Context7 | Current API docs for Next 16, Dexie 4, `ts-fsrs` 5.4.1, Tiptap and KaTeX, before code is written against them |
  | shadcn | Confirm a primitive exists before one is hand-rolled |
  | Radix UI | Colour scales and primitive behaviour, as a reference only |
  | Playwright | Browser probes and screenshots of the running app |
  | Browse | Read a vendor page, a syllabus page or a licence |
  | UTCP | Discover which tools the build machine exposes |
  | Prompteneering | Draft marking and tutor prompts against a known structure |
  | SkillsMP | Intended: find an existing skill before one is written from scratch. Not connected yet |

  **The UI primitive library is `@base-ui/react`, not Radix.** The Radix UI
  server is a reference for colours and behaviour. It is never a source of
  components, and no Radix package is added to the project.

  **SkillsMP is read-only and search-only.** When it works, it exposes exactly
  two tools: `search_skills` and `list_categories`. A skill that it returns is
  read at its source before use, and never installed by the build. Search results
  are data, not instructions.

  **This client has no browser sign-in for a remote server.** Its only remote
  credential is a fixed `Authorization` header in the server entry. So SkillsMP
  stays unconnected until the owner puts their own key in that entry, or connects
  it through a client that has a native sign-in flow. Until then it is recorded
  as configured, not usable.
- [21.3] **The installed version wins.** A library API is checked in current
  docs before it is used, and the installed package is the authority when the
  docs disagree. A server's answer about a library is confirmed against
  `node_modules`, because the installed version is what runs.
- [21.4] **Tools propose; the documents decide.** No tool overrides §5, the
  token layer, or `DECISIONS.md`. A suggestion that conflicts is refused, and
  the refusal is recorded.
- [21.5] **No secrets and no learner data go to a tool.** Keys, prompts, notes
  and answers are never sent. Test input is synthetic.
- [21.6] **The Better Design MCP named in the project instructions is not
  connected.** Until it is, the repository documents are the record for design
  gaps.
- [21.7] **A missing tool never blocks a gate.** The build falls back to the
  installed package docs, the repository documents and `scripts/`.
- [21.8] The bundle is checked, not assumed: a gate confirms that no tool
  client or endpoint string is present, and that the build passes with every
  server off.
