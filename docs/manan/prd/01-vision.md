## Part 1 — Vision, market and success

Part 1 states why Manan exists, who it is for, what it must beat, and how the
build will know it has won. It is the top of the PRD. Every later part inherits
the claims and the numbers set here, and no later part may quietly soften them.

Requirement tags `[1.x]` belong to this part. `[PROPOSED]` marks a line that is
an agent recommendation and needs the owner's yes. `[OPEN]` marks a question
with no answer yet. `[VERIFY]` marks a claim about a competitor that has not been
checked against the product itself.

---

### 1.1 The product in one page

Manan is a local-first study platform for the NSW Higher School Certificate. A
Year 11 or Year 12 student opens it and sees one day: what to do now, the
material for it, and the evidence of how the term is going. The app holds the
whole study loop — course structure, syllabus coverage, notes, sources, papers,
practice, review, tutor, plan, and metrics — in one place, on one device, for
one learner.

[1.1.1] Manan answers four questions on one screen: what should I do now, where
is my material, how am I actually going, and am I on track for the exam.

[1.1.2] Manan is offline by default. Every non-AI action works with the network
off. The three AI-gated actions (tutoring, generation, marking) say that they
need a key and offer a real non-AI result instead.

[1.1.3] Manan is honest about marks. An AI mark is labelled **"Estimated mark —
not an official HSC mark"** at the top of the result and beside the number.
Self-marked answers carry the same record shape with `markedBy: "self"`.

[1.1.4] Manan ships no NESA text. It ships its own topic names and structures,
links out to the official documents, and parses documents the learner supplies,
on the learner's own device.

| Question | Answer |
| --- | --- |
| What is it? | A local-first HSC study workspace: nine areas, one daily screen |
| Who is it for? | NSW Year 11 and 12 students, four to six courses, one device |
| Where does it run? | A browser on the learner's laptop or phone, installed as a PWA |
| What does it cost? | Nothing for the app; AI runs on the learner's own provider key in 1.0 |
| What does it refuse? | Accounts, feeds, streaks that punish, NESA text, fake social proof |
| What makes it different? | The whole study day, offline, with measured honesty about marks |

**The wedge.** Lumen is sold as an AI study assistant. Manan is sold as the place
the study day happens, with AI as one labelled tool inside it. The difference is
not a feature count. It is that Manan still works when the model is down, the
key is gone, the train enters a tunnel, or the learner's free trial ended.

**The bet.** [PROPOSED] A learner who keeps a term of coursework, practice marks
and revision coverage in one record will not move it to a product that keeps
only the chat history. Data gravity, honestly earned, is the moat. It is only
honest if export is complete and one action away.

---

### 1.2 Who it is for

The SPEC fixes the primary user in [3.1] and the phone as the second device in
[3.2]. This part names three real learners and one secondary adult, because a
feature that does not help one of these four people is not in scope.

#### Persona 1 — Priya, Year 12, the heavy load

- **Courses:** English Advanced, Mathematics Advanced, Chemistry, Legal Studies,
  Modern History. Five courses, four with major written components.
- **Devices:** A shared family laptop in the living room, Chrome. A phone she
  uses on the bus, mostly for messages.
- **Constraints:** The laptop is shared with her brother, so she logs out of
  things. Home wi-fi drops during storms. She prints practice papers at the
  local library because she revises better on paper.
- **A day:** School 8:40–3:20. Netball on Tuesdays. Study 5–7 pm at the kitchen
  table, then 9–10:30 pm in her room. She writes notes by hand in class and
  retypes the important parts at night, which she resents.
- **What she does today:** Notes in Word, past papers in a folder called
  `HSC stuff`, a paper planner with exam dates, and a chat app for asking about
  concepts. Nothing connects.
- **What breaks:** She cannot say how much of Legal Studies she has actually
  revised. She finds out a topic is weak when she loses marks on it.
- **What she needs from Manan:** One screen at 9 pm that says what to do, the note
  for it already open, and a mark on last week's paper with the reason.

#### Persona 2 — Daniel, Year 11, the phone-first starter

- **Courses:** Software Engineering, Mathematics Extension 1, English Standard,
  Physics, Engineering Studies, plus one more he is still choosing.
- **Devices:** A mid-range Android phone as his main computer. A school laptop he
  cannot install on.
- **Constraints:** 40 minutes on a train each way, with patchy signal. Data is
  metered at 30 GB a month. He will not use anything that asks for a card.
- **A day:** Train at 7:10. School. Sport twice a week. Study in 20-minute blocks
  on the train and one long block on Sunday.
- **What he does today:** Flashcards on his phone, a folder of PDFs, and a notes
  app that syncs to a service he does not trust. He starts strong each term and
  stops by week four.
- **What breaks:** Twenty minutes is too short to open five apps. Without a
  visible plan he drifts, and nobody tells him he has drifted until the exam.
- **What he needs from Manan:** A five-minute review that works in a tunnel, and
  a next action that is already chosen when he sits down.

#### Persona 3 — Amara, Year 12, the careful budget

- **Courses:** Biology, Food Technology, English Standard, Mathematics Standard 2.
- **Devices:** A five-year-old laptop and a phone, on a rural connection with a
  60 GB cap. Video is expensive; text is cheap.
- **Constraints:** Studies at the kitchen table after dinner. Shares the
  connection with two siblings. Cannot pay for a subscription and would not
  trust one that hides its price.
- **A day:** Bus at 7:30, home at 4:40. Helps with dinner. Studies 7:30–9:30.
  Weekend: a full paper on Saturday morning.
- **What she does today:** A printed syllabus with highlighter, a notebook per
  subject, and a folder of teacher-provided papers. Her mother asks how it is
  going and she answers "fine".
- **What breaks:** She cannot prove progress to herself, so "fine" is the only
  answer. She has no way to see that Food Technology is further behind than
  Biology.
- **What she needs from Manan:** Numbers she can trust, computed on her device,
  that do not need a connection or a subscription to appear.

#### Persona 4 — Mr Tran, head teacher, and the parent — the secondary adult

- **Role:** Head teacher of a large HSIE faculty. Also a parent of a Year 11
  student in a different school.
- **Devices:** A school-managed laptop with a locked-down browser profile.
- **Constraints:** Cannot install software, cannot create accounts for students,
  cannot ask a family to buy a subscription, and cannot send student work to a
  third-party server without approval.
- **What he wants:** Evidence that a study tool is honest about marks, does not
  ship copyrighted syllabus text, does not require an account, and does not
  collect student data.
- **What the parent wants:** To know the study is happening, without reading
  every note. A weekly summary, not surveillance.
- **What they need from Manan:** A privacy page that is true, a one-action
  export, no accounts, no telemetry, and marks labelled as estimates.

[1.2.1] A feature must help Priya, Daniel, Amara, Mr Tran, or the parent. If it
helps none of them, it is not in 1.0.

[1.2.2] [PROPOSED] Amara's connection is the design constraint for every network
call: nothing downloads in the background, and nothing repeats a request the
learner did not ask for.

[1.2.3] [PROPOSED] Mr Tran's constraints are the test for the privacy claims:
if a school-managed browser blocks it, or a policy forbids it, the claim is
false and the copy must change.

---

### 1.3 The job each persona hires it for

| Persona | The job | Today's workaround | Manan's answer | Done when |
| --- | --- | --- | --- | --- |
| Priya | "Tell me what to do tonight, and show me the note." | Planner, Word, folders | Today with one next action and the note in the right pane | She starts in under 60 seconds without deciding anything |
| Priya | "Tell me if this answer would get the marks." | Asking a friend, guessing | Practice with criterion marking and an error kind | She can name the mistake in one sentence |
| Priya | "Show me how much Legal Studies I have actually revised." | Highlighter on a printed syllabus | Revision coverage and syllabus completion per course | The number changes after she studies a topic |
| Daniel | "Give me something useful for 20 minutes, offline." | Flashcards, PDFs, nothing | Review flow, 5-minute sessions, offline by default | A full review session finishes with the network off |
| Daniel | "Stop me drifting without nagging me." | None | Plan adherence and next action, no streaks that punish | He sees a gap before it is a week old |
| Amara | "Prove progress without costing data or money." | Printed syllabus, notebook | Local metrics, no account, BYOK optional | Every metric resolves with the network off |
| Amara | "Show which course is furthest behind." | Intuition | Per-course readiness on Insights and Plan | The weakest course is visible in one screen |
| Mr Tran | "Give me a tool I can recommend without a privacy problem." | None he trusts | No accounts, no telemetry, no NESA text, export | The privacy page matches the network panel |
| Parent | "Tell me study happened, not what was written." | Asking | Weekly local summary the learner chooses to show | The learner can show one screen and nothing more |

[1.3.1] The job statement is the acceptance test for an area. If a screen does
not move one of these rows, it is decoration.

---

### 1.4 What Lumen is and does

**This section is our reading of a competitor, not an audit.** It is written
from public positioning, marketing pages, screenshots and second-hand reports as
of December 2026. We have not installed it, not reverse-engineered it, and not
tested it feature-for-feature. Every claim in the Lumen column is marked
`[VERIFY]` and must be checked against the live product before it is repeated in
marketing, a pitch, or a review. A wrong claim about a competitor is a
credibility defect, not a debating point.

**What Lumen appears to be.** [VERIFY] An AI-first study workspace: a chat and
notes surface that turns material into summaries, explanations and question
sets, sold as a subscription with a free tier. Its public story is about the
model, not about the study record.

**What we credit it for.** [VERIFY] It made AI study assistance feel normal for
this age group. It is fast to try. Its answers are confident and its interface
is friendly. Those are real strengths and the PRD does not pretend otherwise.

**Where the gap is.** Lumen's centre is the conversation. Manan's centre is the
day. A conversation has no revision coverage, no exam countdown, no error mix,
no plan that survives a missed week, and no record that outlives a subscription.
Manan's claim is not "better chat". It is "the study day, kept".

| # | Dimension | Lumen (public reading, `[VERIFY]`) | Manan | Why ours wins |
| --- | --- | --- | --- | --- |
| 1 | Centre of gravity | Conversation and generated content | The day, with one next action | A learner with 30 minutes needs a decision, not a blank prompt |
| 2 | Breadth of the study loop | Notes, chat, generation | Courses, syllabus, notes, sources, papers, practice, review, tutor, plan, insights | One record instead of five apps |
| 3 | Local-first | Cloud account implied | IndexedDB on the learner's device, no account | Works on a school laptop and a locked-down browser |
| 4 | Offline | No offline story visible | Every non-AI action works offline | The train, the storm and the metered plan are normal, not edge cases |
| 5 | Account | Sign-up is the entry | No account, no email, no profile | A learner can start in 60 seconds and can leave with a file |
| 6 | Cost model | Subscription with a free tier | Free app; AI on the learner's own key, app credit in 1.1 | A$0 is a real price, not a trial |
| 7 | Marking honesty | Marks presented as scores | Every AI mark labelled an estimate, in the UI and the record | A wrong mark presented as official is worse than no mark |
| 8 | Marking evidence | Feedback text | Per-criterion marks, a quoted sentence, one next step | Feedback a learner can act on, not a paragraph to skim |
| 9 | Self-marking | Not visible | Model answer, learner sets the mark, same record | Works without a key, and without pretending |
| 10 | NESA fidelity | Generic curriculum support | 24 course identities, 23 selectable, 30 seeded syllabus versions (21 current, 7 superseded, 2 future), source URL and check date per row | The HSC is specific; generic content misses the exam |
| 11 | Syllabus structure | Not visible | Modules and content points, markable as covered | "Completion" means something a learner can defend |
| 12 | Error model | Not visible | Six fixed error kinds with override and timestamp | A learner can see the same mistake twice and name it |
| 13 | Exam simulation | Questions and chat | Timed paper, one submission at the end, stored timer | Practising the real constraint, not a quiz |
| 14 | Plan | Not visible | Exams, fit, week grid, 14-day forecast, spread | A term is longer than a chat |
| 15 | Insights | Usage and progress hints | 13 closed metrics with window and denominator | Numbers a teacher would accept as evidence |
| 16 | Typography | Product-sans default look | Fraunces, Public Sans, JetBrains Mono, Tiro Devanagari | Type is the identity; marks and clocks align |
| 17 | Gamification | Streaks and nudges visible in category norms `[VERIFY]` | None: no points, badges, leaderboards or punishing streaks | Exam preparation is not a game, and a broken streak is not a failure |
| 18 | Data ownership | Export unclear | One JSON file plus a Library folder, complete restore | Leaving is one action, which is why staying is a choice |
| 19 | Privacy | Cloud processing implied | No telemetry, keys client-side, no Manan server in the data path | A defensible answer to a head teacher and a parent |
| 20 | Search | Chat search | Local index over notes, sources and questions, filters in the URL | Finding the paragraph is the common task |
| 21 | Tabs and recents | Chat history | Nine stable URLs that reload and restore state | The browser is a real part of the workflow |
| 22 | Speed | Network-bound | Local reads, first-load JS ≤200 KB gzip, Today interactive ≤2.5 s | A local app should feel local |
| 23 | Accessibility | Not verified | WCAG 2.2 AA target, keyboard path for every flow, measured contrast | A tool a school can deploy and a learner can use |
| 24 | Mobile | Web app | Installable PWA, 44 px targets, safe-area aware | The five-minute session is the phone's job |
| 25 | Longevity | Tied to a subscription and a service | A file the learner keeps, and a build that runs offline | Study records should outlive a startup |
| 26 | Content rights | Unclear | No NESA text shipped, no paper redistribution | A school can recommend it without a legal question |

[1.4.1] The table is a product argument, not a marketing asset, until every
`[VERIFY]` row is checked. [PROPOSED] The owner or a reviewer verifies rows 3,
4, 5, 6, 7, 16, 17 and 19 before any public comparison is made.

[1.4.2] Manan does not win by adding a feature Lumen lacks. It wins by making the
record complete, honest and portable, then being faster at the one task in front
of the learner.

[1.4.3] No dark pattern is used to beat a competitor: no forced trial, no fake
scarcity, no export fee, no hostage data.

---

### 1.5 What "completely better" means, measured

Better is a set of numbers, each with a target, a method and a window. A target
without a method is a slogan. All targets below apply to **1.0.0** unless a row
says 1.1.

| # | Metric | Target | How measured | Window |
| --- | --- | --- | --- | --- |
| 1 | Time to first value | ≤ 60 s from first paint to a usable Today | Stopwatch on five first-time learners, one device, no help; median recorded | Per session 1 |
| 2 | 90-day retention proxy | ≥ 40% of a 20-learner cohort returns in week 12 | Pilot cohort, local use log the learner consents to show; no telemetry | 90 days |
| 3 | Marking agreement | ≥ 80% of criterion marks within ±1 of a teacher's mark | 24 calibration questions in `tests/marking/`, two independent teacher marks, per criterion | Per model or prompt change |
| 4 | Offline session completion | ≥ 95% of attempted offline sessions finish | Device in airplane mode; scripted journey per study flow; count completions | Per release |
| 5 | Bundle size, `/` first load JS | ≤ 200 KB gzipped | `next build` output, route table, recorded in the release note | Per release |
| 6 | Today interactive | ≤ 2.5 s on throttled 4G, cold cache, mid-range laptop | Lighthouse or Playwright with CDP throttling, three runs, median | Per release |
| 7 | Search latency | ≤ 100 ms for 1,000 notes | Seeded fixture, 20 queries, p95 in a production build | Per release |
| 8 | Cards opened per study day | Median ≥ 30 across an active week | Learner's own database, counted in the pilot with consent | 7 days |
| 9 | Review accuracy | ≥ 85% of mature-card reviews rated Good or Easy | FSRS record: mature cards only, 30-day window, per learner and pooled | 30 days |
| 10 | Error-mix resolution | ≥ 50% of learners change their top error kind within 30 days | Error tags before and after, local record, pilot only | 30 days |
| 11 | NPS-style question | ≥ +40 on "would you recommend it to a Year 11 student" | One question, 0–10, asked at day 30; count promoters minus detractors | Day 30 |
| 12 | Export completeness | 100% of tables and blobs round-trip | Export, wipe, import, compare counts and content hashes per table | Per release |

[1.5.1] Metrics 2, 8, 9, 10 and 11 need people, not code. They are measured in a
pilot of at least 20 learners, with written consent, and the raw numbers are
recorded in the release note. They are not collected by the app.

[1.5.2] [PROPOSED] A metric that misses its target twice in a row blocks the
next release until it is fixed, cut, or the target is changed by the owner with
a recorded reason. Target changes are decisions, not edits.

[1.5.3] No metric is shown to a learner unless it passes the small-sample rule
in SPEC [16.5]: fewer than five data points shows "not enough data yet".

[1.5.4] [PROPOSED] A crash-free session rate of ≥ 99.5% is a gate, not a
metric: one lost session is a trust defect.

---

### 1.6 Product principles

Ten rules. Each has what it means and what it forbids. When two principles
conflict, the lower number wins.

| # | Principle | Means | Forbids |
| --- | --- | --- | --- |
| 1 | **The day is the unit** | Every area can be reached from Today in one step | A feature that only works if the learner remembers it exists |
| 2 | **One next action** | One card, one order, stated in SPEC [8.4] | Two screens claiming to be the next step |
| 3 | **The network is optional** | Every non-AI action completes offline | A spinner that hides a missing local path |
| 4 | **The learner owns the record** | Export is one action and complete | Hostage data, export fees, hidden tables |
| 5 | **Marks are evidence, not verdicts** | Show the criterion, the quote, the next step | A bare number, or a mark called official |
| 6 | **AI is a labelled tool** | Say it is AI, say it is an estimate, offer a non-AI path | AI as the only way to get a real result |
| 7 | **Type is the interface** | Four families, tabular figures, measured contrast | A default font, a decorative face, a colour-only state |
| 8 | **Motion explains** | 120–220 ms, ease-out, removed under reduced motion | Animation as decoration, or as a gate |
| 9 | **No dead ends** | An empty state says why and offers the fill action | An empty screen with a shrug |
| 10 | **Calm over clever** | Fractions, not gamification; plain words, not jargon | Points, badges, leaderboards, punishing streaks |

[1.6.1] Each principle has a test somewhere in `TEST_PLAN.md`. A principle with
no test is a preference.

---

### 1.7 Non-goals for 1.0 and 1.1

| Non-goal | Why not now | What would change our mind |
| --- | --- | --- |
| Accounts, sign-in, profiles | Local-first is the promise; accounts add a server and a breach surface | A school requires multi-device sync with identity |
| Cloud sync | Needs a server, conflict rules and a privacy story | 1.2, with a local-first sync design and an owner decision |
| Mobile native apps | The PWA covers the five-minute session | Install friction proves fatal in the pilot |
| Social features, sharing, leaderboards | A-07: fractions over gamification | Never as a default; maybe an opt-in study group later |
| Authored question bank | Copyright and maintenance cost | A licensed bank with a clear licence |
| NESA text shipped | All rights reserved | A licence from NESA |
| Full syllabus parser in 1.0 | Accuracy not proven | Parser meets the accuracy bar; it can ship dark |
| AI without a key | A$0 budget in 1.0 | 1.1 app credit, with a cost cap per learner |
| Voice input, OCR of handwriting | Scope and accuracy | A learner pilot shows it is the top blocker |
| Timetable import from a school system | No standard access | A school asks and provides a format |
| Parent dashboard | Surveillance risk | A learner-initiated weekly summary, never a login for a parent |
| Multi-learner profiles on one device | One learner per browser profile | Shared-device demand proven; profiles without accounts |

[1.7.1] A non-goal is not a bug. A request that lands in this table gets the
table's reason, not a silent backlog entry.

---

### 1.8 Risks to being better than Lumen

| # | Risk | Likelihood | Impact | Mitigation | Early signal |
| --- | --- | --- | --- | --- | --- |
| 1 | Lumen ships an offline mode or a local export | Medium | High | Keep the record deeper than the chat: syllabus, errors, plan, marks | Their release notes; a learner mentioning it |
| 2 | Marking is not good enough at HSC level | High | High | The 24-question calibration gate; ship self-marking as the honest fallback | Calibration below 80% twice |
| 3 | The nine-area app feels like five apps | Medium | High | One next action, one record, one navigation list | Pilot confusion in the first 60 seconds |
| 4 | Local-first reads as "no sync, lose your data" | Medium | High | Complete export, install guidance, storage persistence request | Learners asking "where is it saved?" |
| 5 | Four self-hosted fonts cost too much attention | Low | Medium | 220 KB gate, subsetting, one fallback stack | Font gate failure, layout shift reports |
| 6 | Syllabus fidelity is wrong for a cohort | Medium | High | Source URL and check date per row; picker shows the year | A teacher correcting a topic name |
| 7 | Scope: 13 metrics and 9 areas delay 1.0 | High | Medium | Phases with exit criteria; cut a metric's chart, not its definition | A phase slipping twice |
| 8 | BYOK excludes the learners who need help most | High | Medium | Real non-AI paths in 1.0; app credit in 1.1 | Pilot learners without a key |
| 9 | BYOK key handling scares a school | Medium | High | Session-only default, encrypted remember, no server | A school policy question |
| 10 | A competitor bundles NESA content and looks richer | Medium | Medium | Link out, parse locally, state the rule | A learner asking why the syllabus is not included |
| 11 | Performance degrades with 5,000 cards and 1,000 notes | Medium | High | Budgets in SPEC §20 and Part 9; fixture tests | Today over 300 ms |
| 12 | The brand is unfamiliar and hard to say | Medium | Low | Tagline, Devanagari wordmark, plain pronunciation in About | Learners shortening it to "Manan" wrongly |

[1.8.1] [PROPOSED] Risk 1 and risk 2 are reviewed at every phase gate. The rest
are reviewed at release.

---

### 1.9 Tone of voice

Manan speaks like a good teacher at the end of a long day: calm, specific,
never impressed with itself.

Rules:

1. **Short sentences.** One idea each. If a sentence needs a comma to survive,
   split it.
2. **Name the action.** "Start review", not "Continue". "Add a paper", not
   "Get started".
3. **Say the number and its window.** "12 of 18 topics studied this term", not
   "good progress".
4. **Say what is an estimate.** "Estimated mark — not an official HSC mark."
5. **No exclamation marks, no emoji, no hype.** The learner is tired, not a
   marketing segment.
6. **No blame.** "No reviews yet today", not "You have not studied".
7. **Plain English.** Define a syllabus term once, then use the official word.
8. **Australian spelling.** "Organise", "colour", "practise" as a verb.
9. **Second person, active voice.** "You wrote 240 words", not "240 words were
   written".
10. **Never promise a mark.** "This answer would likely earn 4 of 6" is a guess
    dressed as a fact; use "Estimated 4 of 6, on the criteria shown".

| Before | After | Why |
| --- | --- | --- |
| "🎉 Streak broken! You lost your 12-day streak. Start again?" | "No reviews today. The due count is 18." | No punishment, no emoji, a number the learner can act on |
| "AI-powered marking gives you an instant score!" | "Estimated mark: 4 of 6. This is not an official HSC mark." | Honest label, no hype, the caveat is in the same sentence |
| "You're falling behind — 3 topics left!" | "3 topics in Legal Studies are not studied yet. The exam is in 9 days." | States the fact and the deadline, without blame |

[1.9.1] Every string in the app is written to these rules. A string that breaks
them is a defect, listed in the copy review at the end of each phase.

[1.9.2] Empty states use the same voice: what is missing, why it matters, and
the one action that fills it.

---

### 1.10 What we will never ship

| Never | Reason |
| --- | --- |
| Dark patterns: forced trial, fake urgency, hidden cancel | The product is honest about marks; it must be honest about itself |
| Streaks, points, badges or leaderboards that punish a missed day | A-07; exam preparation is not a game |
| Fake social proof: invented reviews, invented user counts | A lie about other learners is still a lie |
| Telemetry, analytics or crash reporting that leaves the device | No server in the data path; the privacy page must be true |
| An account wall, an email requirement, or a paywall in 1.0 | [1.2] in SPEC: the learner opens the app and studies |
| Marks presented as official | A-14; a school mark is official, this is not |
| NESA text or a redistributed paper | All rights reserved; [19.5] |
| A model key written to disk in plaintext | [18.3] |
| Data export that omits tables, blobs or history | Ownership is a file, not a promise |
| A dependency that phones home on load | Offline is the product, not a mode |
| A chart that draws a line from two points | [16.5]; a small sample is not a trend |
| Any feature whose only path needs a key | [1.4] in SPEC; a real non-AI result must exist |

[1.10.1] A proposal that needs one of these rows is refused, and the refusal is
recorded in `DECISIONS.md`, not argued in a pull request.

---

### 1.11 Open items in Part 1

| # | Item | Owner | Status |
| --- | --- | --- | --- |
| P1-1 | Verify the `[VERIFY]` competitor rows before any public comparison | Owner or reviewer | `[OPEN]` |
| P1-2 | Approve the 12 success targets, including the pilot cohort size | Owner | `[PROPOSED]` |
| P1-3 | Confirm the parent summary is learner-initiated only | Owner | `[PROPOSED]` |
| P1-4 | Set the app-credit cap for 1.1 | Owner | `[OPEN]`, needed before 1.1 |
| P1-5 | Name the pilot cohort and consent method | Owner | `[OPEN]`, needed before release |

[1.11.1] None of these items blocks R-2. P1-1 and P1-5 block any public claim
and the release note.
