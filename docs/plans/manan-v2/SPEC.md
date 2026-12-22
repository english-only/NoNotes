# Manan v2 — Product Specification & Build Contract

**Status:** APPROVED — owner approved the SPEC on 17 December 2026. v2 build in progress.
**Owner:** Raghav · **Agent lead:** DeepSeek V4.1 Flash Fast · **Date:** 17 December 2026
**Supersedes:** the v1 planning package (`docs/plans/manan-v1/`, 20 documents), removed from the repository on 19 Dec 2026 once this SPEC was the only planning authority.
**Deliverable after approval:** this SPEC, plus a compact visual summary `SUMMARY.html`.

---

## 0 · Document control

| Field | Value |
| --- | --- |
| Product name | **Manan** — मनन, *Learn. Reflect. Master.* |
| Version target | **2.0.0** |
| Owner / approver | Raghav |
| Date of record | 17 December 2026 |
| Branch of record | `manan/v1` (v2 code will move to `manan/v2`) |
| Source of truth | **This document** once approved. v1 planning package becomes history. |
| Precedence | 1) This SPEC 2) `DECISIONS-V2.md` 3) `ARCHITECTURE-V2.md` 4) `DATA_MODEL-V2.md` 5) `PLAN-V2.md` |
| Implementation gate | Approved by owner 17 Dec 2026. Build in progress. |

### 0.1 · How to read this document

1. §1–§3 = product thesis and the things that must not change.
2. §4–§13 = what will actually be built.
3. §14–§20 = engineering, testing, risk and rollout plan.
4. §24 = approval checklist; the owner must approve every item before work begins.

### 0.2 · Decision log (what changed from v1)

| # | v1 position | v2 decision | Reason |
| ---: | --- | --- | --- |
| D2-01 | Local-first, no account, no payment | **Hosted accounts, server-side data, subscription + credits** | Owner changed the model; cross-device and monetisation are the goal. |
| D2-02 | BYO key only, no server AI | **Subscription AI credits via server gateway + limited BYOK stays client-side** | Hosted credits unlock the full tutor/agent; BYOK is limited and never receives the crafted system prompt or server-side tools. |
| D2-03 | Nine-area flat IA | **Public landing page + grouped workspace shell + persistent agent** | Landing and agent are new products, not decoration. |
| D2-04 | No marketing page, `/` was Today | **`/` is public marketing, Today moves to `/today`** | Real landing page is a requirement. |
| D2-05 | Manuscript indigo/saffron, quiet motion | **Deep Indigo visual system, heavier but disciplined motion** | Owner asked for premium redesign; keeps contrast/accessibility gates. |
| D2-06 | Old 30-version syllabus seed | **Expand and version the curriculum; cohort resolver; no NESA text — deferred to last** | Needed for cohort-correct AI, but NESA research/verification happens in the final workstream. |
| D2-07 | 1.0 metrics only, no AI coach | **13 metrics + AI insights + AI notes** | AI is the product, but metric list stays closed. |
| D2-08 | No uploads quota | **Free trial upload/month; paid full file storage** | Free tier must be real, but storage costs money. |
| D2-09 | No third-party services | **Stripe, Supabase, Resend/Brevo, Particle/DeepSeek, optional R2** | Needed for hosted + paid product. |
| D2-10 | A$0 budget | **A$20/month or A$199/year, 2,000 AI credits/month, 100 credits per A$ top-up, never expire** | Owner wants revenue; credits are calibrated to the heavy-usage benchmark and a sustainable margin. |
| D2-11 | Primary/cheap/deep model mix including Opus | **Two models only: DeepSeek V4.1 Flash orchestrator; Particle-1 for agent tools and bulk generation** | Owner decision: drop Opus and all other models. DeepSeek handles short routing/structured calls; Particle-1 handles high-volume agent/bulk work cheaper. |
| D2-12 | Half of payment passed through as provider allowance | **A$5 AUD variable AI budget per A$20 payment (25%); credits calibrated to heavy usage lasting ~2 weeks** | Owner chose A$5 AUD and heavy as the benchmark. At conservative prices heavy use costs ~A$0.35–0.40/day, so A$5 lasts ~12–14 days; the rest of the payment covers fees, infrastructure, support, development and margin. |
| D2-13 | NESA research and landing video early | **NESA curriculum/syllabus work and generated landing video happen last** | Owner decision: core app, AI, credits and billing first; NESA and video must not block core delivery. Remotion is the video path. |
| D2-14 | Vellum & Graphite / mixed colour directions | **Deep Indigo selected as the final light-only palette** | Owner reviewed the mockup rounds and selected Deep Indigo: warm cream white, deep ink-indigo, lavender wash and copper. No dark theme in v2. |

### 0.3 · What the owner must approve

The owner must approve the whole SPEC and, in particular, every row of §24.

---

## 1 · Executive summary

Manan is becoming a **hosted, AI-first HSC study workspace** with a real public landing page, an always-available agent, cohort-correct syllabus intelligence, a designed visual system, and a paid plan that actually earns money.

The product is not "a chat app with a study theme". It is a **study workspace whose spine is an agent that can do the work across every surface**: read your library, build notes, generate cards, create practice, mark answers, plan your week, explain a topic, and tell you what to do next. The user still gets first-class surfaces for Today, Courses, Library, Review, Practice, Exams, Plan, Insights and Settings — but every surface is connected to the same agent, the same credit system, and the same data model.

### 1.1 · Product thesis

- **HSC study is fragmented.** Students keep notes in one app, flashcards in another, practice in a third, and plan on paper. The agent should hold all of it.
- **The syllabus is the map.** The agent must know the student's cohort, courses, syllabus version and HSC year — not answer generic questions.
- **Feedback is the product.** Marking with a rubric, a quote from the student's own answer, and a next action is the highest-value loop.
- **Cohort correctness beats cleverness.** A Year 11 student in 2027 preparing for HSC 2028 needs the 2025 Biology syllabus, not generic study tips.
- **Own-words content wins legally.** NESA text is all rights reserved; Manan links to official syllabuses and never copies them.
- **Free must be real.** Courses and syllabus material, a typed note, and one trial upload per month are free. Full file storage, unlimited text and the full agent loop are paid.
- **The agent is honest about cost.** Credit cost is visible before the action, receipts after, and no surprise spend.

### 1.2 · What beats Lumen

Lumen is the closest competitor: HSC, AI, notes, flashcards, practice papers, marking, tutor, planner. It is **A$12/month or A$99/year**, with **5 free credits/month** and paid tier "no credits". Atomi is **A$59.99/month or A$470/year**, with 7-subject cap and video lessons.

Manan wins on:
1. **An agent that does the whole loop** across notes → cards → practice → marking → plan, not just chat.
2. **Cohort-correct syllabus resolution** across current, previous and future syllabuses.
3. **AI notes generated from the student's own library**, not just chat.
4. **A designed, non-generic visual system** and a real landing page.
5. **Credit honesty**: visible credits, receipts, no surprise spend, and no "A$50 of usable credits" nonsense.
6. **A real paid path** with top-ups that never expire and a clear subscription.

### 1.3 · What changes from v1

| Area | v1 | v2 |
| --- | --- | --- |
| Data | Dexie, local-only, no account | Supabase Postgres/Auth/Storage, server-side, accounts |
| AI | Browser-direct with learner key | Server gateway with subscription credits + BYOK client-direct |
| IA | `/` was Today, no marketing | `/` public marketing, workspace grouped, `/today` |
| Monetisation | A$0 budget | A$20/month or A$199/year + top-ups |
| Content | 30 syllabus versions, own words | Expanded, versioned, cohort resolver, AI notes from library |
| Visual | Manuscript indigo/saffron | Deep Indigo (light-only), heavy but disciplined motion |
| Agent | Tutor thread only | Persistent agent + universal home chatbox |
| Credits | None | Subscription allowance + top-ups, ledger, receipts |
| PWA | Offline-first promise | Hosted-first, narrow offline (shell + read cache + review outbox) |

### 1.4 · What the owner must approve

§21 is the approval checklist. It is not optional.

---

## 2 · Evidence base

Everything below is built from research, not guesswork. The research is documented in `docs/research/manan-v2-evidence.md`.

### 2.1 · Sources used

- **v1 planning package (20 files)** analysed in full.
- **Current codebase reuse map** for routes, shell, design tokens, tests, AI transport and PWA.
- **Hosted architecture dossier** for Supabase, Vercel, RLS, storage, credits, security, legal and cost.
- **Design & libraries dossier** for visual direction, motion, components, ECharts, Anime.js, React Bits/Kokonut/Watermelon.
- **Payments & pricing dossier** for Stripe, GST, consumer law, plan economics, conversion and compliance.
- **Model pricing dossier** for the selected models, Particle-1 and DeepSeek V4.1 Flash, plus routing notes.
- **Competitor dossier** for Lumen, Atomi and adjacent products.
- **Tool inventory** of the MCPs, skills and agents available to build this.

### 2.2 · Verified facts we build on

- **Particle-1** exists, is served by Particle AI, is post-trained on DeepSeek V4.1 Flash, has a 1M-token context window, supports tool calling, and uses ZDR by default for synchronous inference.
- **DeepSeek V4.1 Flash** is available on Particle and DeepSeek's own API, supports vision, tool calls and JSON schema. Official peak prices are $0.30/M input and $1.20/M output; off-peak is half price.
- Particle-1 pricing is not consistently published; budget conservatively at **$0.25/M input, $1.00/M output** and verify in the Particle portal at signup. Only Particle-1 and DeepSeek V4.1 Flash are used in v2.
- **Stripe AU** charges **1.65% + A$0.30** domestic, **3.50% + A$0.30** international.
- **Supabase Pro** in Sydney is **US$25/month**.
- **Vercel Pro** is **US$20/month**; Hobby is non-commercial and may use content for AI training.
- **R2** is **10 GB free**, egress-free.
- **NESA syllabuses are all rights reserved**; we ship our own words and link out.
- **Australia’s Children’s Online Privacy Code** was registered 10 Dec 2026, enforceable 10 Dec 2027, and covers educational apps and AI chatbots.
- **Card surcharges** are banned from 1 Oct 2026.
- **Unfair trading practices regime** begins 1 July 2027; subscription contracts get disclosure and easy-cancellation duties.

### 2.3 · What we are not doing

- No native app.
- No school/teacher accounts in v2.
- No full offline sync.
- No social features.
- No ads.
- No sale of student data.
- No NESA syllabus text shipped.
- No claims we cannot prove.
- No dark patterns.
- No third-party analytics.

---

## 3 · Product principles, invariants and non-goals

### 3.1 · Product principles

1. **AI-first, but not chat-only.** Every AI feature is anchored in a real surface and a real study action.
2. **The agent is the spine.** It can do the whole study loop and is always available.
3. **Feedback is the product.** Marking must quote the student, use the rubric, and give a next action.
4. **Cohort correctness.** Every AI answer knows the student's cohort, courses and syllabus version.
5. **Own words.** We never ship NESA text; we link to it.
6. **Honest cost.** Credits are visible, receipts are real, and there is no surprise spend.
7. **Real free tier.** The free tier is usable, but not the whole product.
8. **No dark patterns.** No unblockable 10-second nagging, no fake scarcity, no shame.
9. **Privacy by design.** Student data is hosted in Sydney, not sold, not used for training.
10. **Designed.** The UI is a deliberate system, not a template.

### 3.2 · Product invariants

| # | Invariant | Why |
| --- | --- | --- |
| INV-01 | The learner owns their data. | Export, import, delete. |
| INV-02 | NESA text is never shipped. | Copyright. |
| INV-03 | AI marks are always labelled an estimate. | Trust. |
| INV-04 | FSRS 5.4.1 golden-pinned, injected clock. | Correctness. |
| INV-05 | No secret or provider key reaches the client bundle. | Security. |
| INV-06 | Credits are never minted by a user. | Money. |
| INV-07 | Agent never silently changes a due date, a mark, or a plan block. | Product truth. |
| INV-08 | Every AI answer names its context scope. | Trust. |
| INV-09 | No third-party analytics. | Privacy. |
| INV-10 | No unblocked credit nagging. | UX + law. |
| INV-11 | No full offline sync. | Hosted-first, explicit limitation. |
| INV-12 | No school/teacher accounts in v2. | Scope. |
| INV-13 | BYOK key never reaches the server. | Privacy. |
| INV-14 | No runtime MCP dependency. | Build-time only. |

### 3.3 · Non-goals for v2

- No teacher dashboards.
- No native mobile app.
- No full offline sync.
- No social features or feeds.
- No gamification beyond streaks.
- No third-party analytics.
- No NESA text shipped.
- No claims we cannot prove.
- No unverified competitor comparisons.
- No school/teacher accounts.
- No 1.1 features promised in marketing.
- No price we cannot justify.

---

## 4 · Product surface map

The v2 IA is grouped, not flat. The agent is not a ninth tab; it is a surface that lives beside the workspace.

### 4.1 · Public site

| Route | Purpose | Notes |
| --- | --- | --- |
| `/` | Landing page | Public, no account needed, heavy motion. |
| `/pricing` | Plans, credits, top-ups, annual, trial | GST-inclusive pricing. |
| `/subjects` | Subject catalogue and demo index | 24 courses, 23 selectable. |
| `/subjects/[slug]` | Subject-specific landing/demos | Real HSC subject examples. |
| `/legal/terms` | Terms of Service | Required before charging. |
| `/legal/privacy` | Privacy Policy | APP-compliant. |
| `/legal/ai` | AI notice | What is sent where. |
| `/legal/refunds` | Refund & cancellation | Consumer law. |
| `/legal/acceptable-use` | Acceptable use | Academic integrity. |
| `/help` | Help centre / FAQ | Public. |
| `/install` | PWA install helper | Optional. |

### 4.2 · Auth

| Route | Purpose |
| --- | --- |
| `/sign-in` | Email/password, magic link, OAuth. |
| `/sign-up` | Account creation, age gate, guardian consent. |
| `/forgot-password` | Password reset. |
| `/reset-password` | Reset form. |
| `/verify-email` | Confirm email. |
| `/auth/callback` | OAuth callback. |

### 4.3 · Workspace

| Route | Purpose | State | Data |
| --- | --- | --- | --- |
| `/today` | Today + agent drawer | Loading/empty/error/offline | `user_topics`, `cards`, `review_logs`, `exam_dates`, `plan_blocks`, `notes`, `ai_runs` |
| `/courses` | Course shelf + detail | Skeleton/empty/error/offline | `user_courses`, `user_topics`, `progress` |
| `/courses/[courseId]` | Course workspace | Tabs: Overview/Notes/Cards/Practice/Exams | `user_courses`, `notes`, `cards`, `questions`, `exam_dates` |
| `/library` | Library list + editor | Filter/search in URL | `notes`, `sources`, `chunks` |
| `/library/[sourceId]` | Source workspace | Chunk viewer, citations | `sources`, `chunks`, `media_assets` |
| `/library/note/new` | New note | Draft | `notes`, `note_blocks` |
| `/library/note/[noteId]` | Note editor | Autosave + revisions | `notes`, `note_revisions` |
| `/review` | Review flow | No nav destination | `cards`, `review_logs` |
| `/practice` | Practice hub | Filters in URL | `questions`, `practice_sessions` |
| `/practice/[sessionId]` | Practice runner | Marking + error mix | `questions`, `answers`, `ai_runs` |
| `/exams` | Exam hub | Countdown, papers, attempts | `papers`, `exam_dates`, `exam_attempts` |
| `/exams/[attemptId]` | Timed attempt | Auto-submit, reload-safe | `exam_attempts`, `exam_answers` |
| `/agent` | Agent thread list + focused mode | Always available | `tutor_threads`, `tutor_messages` |
| `/plan` | Plan + fit + forecast | Spread control | `plan_blocks`, `exam_dates` |
| `/insights` | 13 metrics + AI insights | Charts + table fallback | All user data |
| `/settings` | Profile, appearance, study, keys, data | Tab in URL | `profiles`, `user_settings` |
| `/billing` | Plan, credits, invoices, top-ups | Stripe Billing Portal | `subscriptions`, `purchases`, `credit_ledger` |
| `/account` | Delete/export | Typed confirmation | all user tables |
| `/offline` | Offline shell | Public | static |
| `/help/[topic]` | In-app help | Public | static |

### 4.4 · Agent surface rules

- The agent drawer is available on every workspace route.
- Desktop: right drawer 400px default, resizable 360–560px, non-modal.
- Mobile: bottom sheet 85dvh, drag handle, keyboard-aware.
- `⌘J` / `Ctrl+J` opens; `Esc` closes topmost layer only.
- Context chip always visible: `Course · Module · Card 14`.
- Streaming with Stop.
- No key: show the material and the question it would use. Never fake a reply.
- No credit: show remaining balance and a clear path to top-up or BYOK.

### 4.5 · Navigation structure

```
Today            ● 12 due        ← pinned
STUDY
  Courses
  Library
  Practice
  Exams
PLAN
  Plan
  Insights
ASK
  Ask Manan       ⌘J
  Settings
```

- Review is not a nav destination; it is a flow.
- Practice and Exams are separate destinations.
- Agent is a destination and a persistent drawer.
- Course switcher sits above the rail.
- Mobile bottom bar: Today, Courses, Practice, **Ask** (centre), More.

### 4.6 · Keyboard map

| Key | Action |
| --- | --- |
| `⌘K` / `Ctrl+K` | Command palette |
| `⌘J` / `Ctrl+J` | Agent drawer |
| `/` | Search |
| `?` | Keyboard help |
| `Alt+1…9` | Jump to rail item |
| `s` | Save/continue |
| `r` | Review |
| `1`–`4` | Rate card / answer |
| `u` | Undo |
| `Esc` | Close topmost layer |
| `Space` | Reveal |
| `Enter` | Submit |
| `Tab` / `Shift+Tab` | Focus |

---

## 5 · Today

### 5.1 · Purpose

Today is the entry to the workspace, but not a dashboard. It is a **briefing + the one next action + the agent drawer**. It shows what matters right now and gets out of the way.

### 5.2 · Layout

- Left column: briefing (exam countdown, due cards, today’s proposal, next action, streak, done today).
- Right column: material pane (Note · Sources · Questions · Syllabus) with tabs, plus agent drawer.
- Agent drawer is always available.

### 5.3 · Requirements

| ID | Requirement | Priority | Acceptance | Verification |
| --- | --- | ---: | --- | --- |
| TODAY-01 | Greeting, date, next exam, due cards | P0 | Visible on first load | E2E |
| TODAY-02 | Day proposal from goal + studied today + due work | P0 | Within 5 seconds | Unit + E2E |
| TODAY-03 | One next action with a reason and a direct link | P0 | One action, not a list | Unit |
| TODAY-04 | Material pane tabs Note/Sources/Questions/Syllabus | P0 | Tabs switch without layout shift | Component test |
| TODAY-05 | Agent drawer available on Today | P0 | Drawer opens/closes | E2E |
| TODAY-06 | Done today shows minutes, cards, questions, topics | P1 | Correct numbers | Unit |
| TODAY-07 | Exam countdown and date | P0 | Days until next exam | Unit |
| TODAY-08 | Streak shown but not gamified | P2 | No badges, no confetti | Visual review |
| TODAY-09 | Credit meter visible on all AI actions | P0 | Visible before spend | Component test |
| TODAY-10 | Full state matrix | P0 | Every state visible | Playwright |

### 5.4 · Edge cases

- No courses.
- No exams.
- No topic.
- All done.
- Key missing.
- Credit exhausted.
- Exam today / past.
- Several exams.
- Clock change.
- Offline.
- Multi-device conflict.

---

## 6 · Courses, syllabus and cohort intelligence

### 6.1 · Course catalogue

- **24 course identities**, **23 selectable**. Graphics and Multimedia Technology is seeded but not selectable because it has no NESA course number yet.
- The catalogue is **global read-only** and used by marketing, onboarding, pricing and the syllabus system.
- Course slugs are stable, human-readable, never the NESA code.
- Course metadata includes: title, code/slug, NESA code, preliminary code, KLA group, syllabus version(s), implementation year, first HSC year, status (`current`/`future`/`superseded`), source URL, `checkedAt`.

### 6.2 · Syllabus versions

A **syllabus version** is one NESA document. The v2 seed is expanded from 30 versions to a **full, cohort-resolvable set** across current, previous and future syllabuses. Exact counts are not pre-decided; the seed is generated from an explicit data file and validated by tests.

| Field | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `code` | text | Manan slug, unique |
| `title` | text | e.g. `Biology 11–12 (2025)` |
| `course_slugs` | text[] | Many-to-many join |
| `year` | int | Document year |
| `implementation_year` | int | Year it is first taught in Year 11 |
| `implementation_note` | text | Optional shared-document note |
| `first_hsc_year` | int | First HSC exam |
| `last_hsc_year` | int \| null | Null = current |
| `status` | enum `current`/`future`/`superseded` | Determines picker |
| `source_url` | text | Official NESA/NSW curriculum URL |
| `checked_at` | date | Provenance required |
| `is_derived` | bool | Marks values we derived, not copied |

- **Implemented ≠ first HSC.** Never confuse them.
- **Source URL + checked date are mandatory.** A row without both is a defect.
- **Own words only.** Topic summaries, module names, and content-point summaries are written by Manan, never copied from NESA.
- **No shared-document leakage.** English Extension 1/2 and Mathematics Standard 1/2 share a syllabus document, but coverage and progress are per course.

### 6.3 · Cohort resolver

A learner is assigned a **cohort year** (e.g. 2027, 2028, 2029, 2030) in onboarding. Every course they add resolves to the syllabus version that cohort sits.

| Cohort | Resolution rule | Fallback |
| --- | --- | --- |
| Exact cohort document exists | Use it | — |
| Exact cohort document does not exist | Use the latest `current`/`superseded` document whose `first_hsc_year <= cohort_year` and (`last_hsc_year` is null or `cohort_year <= last_hsc_year`) | — |
| No exact document and no earlier version | Offer a `future` version with a clear "provisional" label | — |
| Course is not offered for that cohort | Show `Available from HSC {year}` and block selection | — |
| Graphics and Multimedia Technology | No NESA course number | Block |

- The resolver is a **pure function**, unit-tested against every cohort in scope.
- Any cohort without a document is a data defect, not a UI bug.
- Future syllabuses are seeded only where NESA has published them, and are clearly labelled.

### 6.4 · Curriculum content system

- **Catalog tables** hold course, syllabus version, module, topic and content-point summaries.
- **Own-words summaries** are generated and reviewed by an agent, then reviewed by a human before they are considered final.
- **No NESA text is shipped.** If a syllabus page needs a topic name or code, we link to the official page.
- **Content points** are Manan's own wording, never copied from NESA.
- **Cohort tags** are stored on notes, questions, cards and papers so a 2027 cohort never sees 2026 content.

### 6.5 · AI syllabus research

A **Curriculum Agent** is allowed to research official NESA/NSW curriculum pages and produce Manan-authored summaries, but it is never allowed to:
- reproduce NESA text,
- ship a syllabus PDF,
- present AI output as official,
- bypass human review.

Workflow:
1. Agent reads official source URL.
2. Agent writes a draft summary, including a source URL and a `checkedAt`.
3. A human reviews and approves.
4. Approved content becomes the published catalog.

### 6.6 · Syllabus parsing

- Optional. It can ship dark if it misses the accuracy bar.
- The bar: a human can correct a parse in under two minutes per course.
- Never trust the parser blindly; always show a review UI.
- Failed parse keeps the original file and tells the user exactly what failed.

### 6.7 · Shared documents

- English Extension 1/2 and Mathematics Standard 1/2 share one syllabus document.
- Progress and coverage are per course, never per document.
- Enterprise Computing and Software Engineering are **not** a shared pair.

### 6.8 · Curriculum content ownership

- Student content (notes, sources, papers, cards) is owned by the student.
- Manan-authored summaries are Manan's work product, not official syllabus material.
- Imported files are stored per user and never redistributed.

---

## 7 · Library: notes, sources and uploads

### 7.1 · Purpose

The library is where the student's own material lives: typed notes, imported sources, uploaded files, pasted text, and web sources. The agent uses it as the grounding layer.

### 7.2 · Surfaces

| Surface | Purpose | Key features |
| --- | --- | --- |
| `/library` | List + editor split | Filters: type, course, topic, search |
| `/library/[sourceId]` | Source workspace | Chunk viewer, citations, copy, delete |
| `/library/note/new` | New note | Block editor, draft |
| `/library/note/[noteId]` | Note editor | Autosave, revisions, image, maths, table, code, callout |
| `/sources/new` | New source | Text/Markdown/PDF/URL |
| `/sources/[sourceId]` | Source detail | Chunks, progress, delete |

### 7.3 · Block editor

- Block types: heading, paragraph, list, quote, callout, code, maths, table, image, divider.
- 10 block types, exactly.
- Autosave at 600ms + blur.
- Up to 20 revisions per note.
- Image resize on device to 1600px, stored as bytes.
- Math is LaTeX with styled preview.
- Markdown export.
- "Make a card" from a block.

### 7.4 · Sources

| Source type | Free | Paid |
| --- | --- | --- |
| Text/Markdown | ≤3,000 chars per item | Unlimited |
| PDF | 1 trial/month, ≤5MB, on-device parse, 3,000-char excerpt stored, original discarded | Full upload, on-device parse, original stored within quota |
| URL | Available | Available |

- Free trial upload is **not** stored in the cloud. Only the first 3,000 characters of extracted text are stored, and the original file is discarded.
- Paid uploads are stored per user in Supabase Storage (or R2 later) and counted against a fair-use quota.

### 7.5 · Library search

- Search notes and sources with Unicode-aware tokenisation.
- Server-side search using Postgres FTS / `pg_trgm`.
- Search results include excerpts and links to chunks.
- URL filters are kept in the URL.

### 7.6 · Revisions

- Up to 20 revisions per note.
- Revision pruning happens in the same transaction as the note update.
- Revisions are immutable snapshots.

### 7.7 · Images and files

- Images are resized on device to 1600px.
- Stored in a private Supabase Storage bucket.
- Only allowed MIME types: `application/pdf`, `image/png`, `image/jpeg`.
- Max file size 25MB (paid).
- Free trial max 5MB.

### 7.8 · URL import

- Uses the existing SSRF-safe `/api/extract-url`.
- No cookies, no Authorization header, no private addresses.
- 2MB cap, 15s timeout, 3 redirects.
- Only `http`/`https`, ports 80/443.
- Never cached.

---

## 8 · Review

Review is a **flow**, not a destination. It is reached from Today, a course, a topic, or a due badge.

### 8.1 · Purpose

The student studies their own cards using a fixed FSRS scheduler, with full keyboard support and a focused UI.

### 8.2 · Core requirements

| ID | Requirement | Priority | Acceptance | Verification |
| --- | --- | ---: | --- | --- |
| REVIEW-01 | FSRS 5.4.1 pinned, injected clock | P0 | Golden tests unchanged | Unit |
| REVIEW-02 | Queue deterministic | P0 | Same card order for same inputs | Unit |
| REVIEW-03 | Four grades Again/Hard/Good/Easy | P0 | Keyboard 1–4 works | Component test |
| REVIEW-04 | Reveal with Space/Enter | P0 | Keyboard works | E2E |
| REVIEW-05 | Undo restores exact prior state and removes log | P0 | One transaction | Unit + E2E |
| REVIEW-06 | Exit keeps every rating already given | P0 | No data loss | E2E |
| REVIEW-07 | Card shows source link | P1 | Link resolves | E2E |
| REVIEW-08 | Leech prompt at 8 lapses | P1 | keep/suspend/delete | Component test |
| REVIEW-09 | Time counted | P1 | Meets time-studied definition | Unit |
| REVIEW-10 | Offline works | P1 | Review can be done offline and replayed | E2E |

### 8.3 · Queue rules

- Overdue → due → learning → new.
- Max 200 cards or 30 minutes per session by default.
- Suspended or deleted cards are never queued.
- Queue snapshot is taken at start.
- Time-studied counts, FSRS parameters are fixed.

### 8.4 · Data model

- `cards` with `fsrs` JSONB state.
- `review_logs` immutable.
- `study_sessions` for time.
- No network needed for review itself.

---

## 9 · Practice

Practice turns the student's own material and the syllabus into exam-style questions.

### 9.1 · Core requirements

| ID | Requirement | Priority | Acceptance | Verification |
| --- | --- | ---: | --- | --- |
| PRAC-01 | Question types: MC, short answer, extended response | P0 | Zod schema validates | Unit |
| PRAC-02 | Question generation from source | P0 | Streaming + cancel | Unit + E2E |
| PRAC-03 | Session up to 20 questions | P0 | Fixed order | Unit |
| PRAC-04 | AI marking | P0 | Rubric, quoted answer, error kinds | Unit |
| PRAC-05 | Self-marking | P0 | Same record shape | Unit |
| PRAC-06 | Six error kinds, closed list | P0 | missing-cause / no-evidence / term-misuse / structure / unsupported-claim / unfinished | Unit |
| PRAC-07 | Marking override with audit trail | P1 | Additive, never silently replaced | Unit |
| PRAC-08 | Error mix panel | P1 | Visible | Component test |
| PRAC-09 | Draft autosave | P1 | Reload-safe | E2E |
| PRAC-10 | Full state matrix | P0 | Every state visible | Playwright |

### 9.2 · Question generation rules

- Questions are generated from the student's own source (notes, PDF, text, URL) or from a syllabus topic.
- The generation call is bounded: max tokens, timeout, cancel.
- Generated questions are stored with `origin` = `generated` or `imported`.
- Generated question sets are named and can be reused.
- No authored bank. Only imported/generated.

### 9.3 · Marking rules

- Marking must quote at least one sentence from the student's answer.
- Must give a specific next step.
- Must label as estimate.
- Must use the same record shape as self-marking.
- Must not invent an error kind outside the closed list.
- Failure/empty answer is "Not marked", not 0.

### 9.4 · Error kinds

| Kind | Meaning |
| --- | --- |
| missing-cause | Explains outcome but not cause |
| no-evidence | Claim without evidence |
| term-misuse | Wrong terminology |
| structure | Missing structure / step |
| unsupported-claim | Claim without support |
| unfinished | Didn't finish |

### 9.5 · Practice surfaces

- `/practice` hub: filters by course, topic, marks, weak areas.
- `/practice/[sessionId]`: session runner with question timer, draft autosave, marking, error mix, summary.

---

## 10 · Exams

Exams are timed, reload-safe, and one-submission.

### 10.1 · Core requirements

| ID | Requirement | Priority | Acceptance | Verification |
| --- | --- | ---: | --- | --- |
| EXAM-01 | Countdown and dates | P0 | Visible | Unit |
| EXAM-02 | Paper import from PDF/text/structure editor | P0 | Editable structure | Unit |
| EXAM-03 | Timed attempt survives reload | P0 | Same remaining time | Unit + E2E |
| EXAM-04 | Auto-submit at zero | P0 | No manual extension | Unit |
| EXAM-05 | One submission per attempt | P0 | No partial marking | Unit |
| EXAM-06 | Results with per-question marks | P0 | Per-criterion marks | Unit |
| EXAM-07 | Section timing | P1 | Recorded | Unit |
| EXAM-08 | Comparison with previous attempt | P1 | Shown | Unit |
| EXAM-09 | Error tags | P1 | Visible | Unit |
| EXAM-10 | Same paper again | P1 | New attempt | Unit |

### 10.2 · Paper import

- Supports PDF, text, and manual structure editing.
- Structure parser is heuristic and editable.
- Imported papers are user-private and never redistributed.
- The app stores the parsed structure, not the original NESA text, unless the user uploaded it.

### 10.3 · Timer semantics

- `startedAt` + `durationMinutes`.
- Timer is computed on load, never stored as a countdown.
- Clock changes are clamped, never negative.
- One submission at the end; no per-question submission.
- The student can submit before zero, but cannot change answers after.
- Auto-submit at zero.

### 10.4 · Results

- Total, per-question marks, time per section, error tags, comparison with previous attempt.
- Mark is always an estimate.
- Can attempt the same paper again.

### 10.5 · Exam integrity

- No AI during a timed attempt.
- Tutor route refuses when an exam is open.
- No hints or answers during an attempt.
- One submission per attempt.
- No per-question submission.

---

## 11 · Plan

The plan proposes; the scheduler decides.

### 11.1 · Core requirements

| ID | Requirement | Priority | Acceptance | Verification |
| --- | --- | ---: | --- | --- |
| PLAN-01 | Week grid | P0 | 7 columns, moveable blocks | Component test |
| PLAN-02 | 14-day forecast | P0 | Minutes planned, review due, topics suggested | Unit |
| PLAN-03 | Spread control | P1 | How far a day's work may move | Unit |
| PLAN-04 | Skipping asks destination | P0 | Another day / backlog / dropped | Unit |
| PLAN-05 | Plan never changes card due dates | P0 | Plan proposes, scheduler decides | Unit |
| PLAN-06 | Exam countdown | P0 | Visible | Unit |
| PLAN-07 | Fit calculation | P0 | Required minutes/day and slack | Unit |
| PLAN-08 | Proposal with reasons | P1 | Explain why each block exists | Unit |
| PLAN-09 | Backlog panel | P1 | Skipped blocks visible 7 days | Unit |
| PLAN-10 | Plan adherence | P1 | Skipped = not completed | Unit |

### 11.2 · Plan invariants

- Moving a block never writes `cards`, `review_logs`, or `answers`.
- `date` is a local `YYYY-MM-DD` string.
- Spread only moves app-placed suggestions, never hand-placed blocks.
- Skipped blocks keep `state: "skipped"` and are visible 7 days.
- Plan adherence counts skipped as not completed.

### 11.3 · Plan data

- `plan_blocks` with `date`, `kind`, `minutes`, `state`, `movedFrom`, `order`.
- `exam_dates` as real rows, not `meta`.
- `user_settings` for daily goal and study window.

---

## 12 · Insights

### 12.1 · Metrics

Exactly **13 metrics**, closed list. AI may explain, but never invent new metrics.

| # | Metric | Definition | Window | Denominator |
| ---: | --- | --- | --- | --- |
| 1 | Time studied | Minutes with a study screen open, tab active | Day/7/30/90 | All |
| 2 | Cards reviewed | Number of review logs | Day/7/30/90 | All |
| 3 | Retention | Successful reviews / reviews | Window | Reviews |
| 4 | Questions answered | Question attempts | Window | All |
| 5 | Mean mark | Mean `markAwarded` / `markTotal` | Window | Answers |
| 6 | Mark trend | Mean mark over time | Window | Answers |
| 7 | Revision coverage | Topics studied / non-archived topics | Window | Topics |
| 8 | Syllabus completion | Content points covered / content points | Window | Content points |
| 9 | Error mix | Answers per error kind | Window | Answers |
| 10 | Error trend | Error mix over time | Window | Answers |
| 11 | Study streak | Consecutive days with a study screen open | Rolling | Days |
| 12 | Plan adherence | Completed plan blocks / planned blocks | Window | Plan blocks |
| 13 | Exam readiness | Composite: revision coverage, syllabus completion, time studied, questions answered | Window | Weighted |

### 12.2 · Rules

- Every metric states its window and denominator.
- Fewer than 5 data points means "not enough data yet".
- No AI-written text in metrics.
- Read-only; no write path.
- Hand-built SVG in v1 becomes Apache ECharts in v2.
- Every chart has a table fallback.
- Comparison only against the student's own earlier baseline.
- No gamification, no badges, no streak flames.

### 12.3 · Surfaces

- `/insights` overview: 2×2 metric grid, charts, table fallback.
- `/insights/[metricId]` detail: chart, table, history, export.
- Metric integrity failure shows "This number could not be checked".

### 12.4 · AI insights

- AI may explain a metric, but never invent a metric.
- AI explanations must cite the data they refer to.
- Every AI insight is labelled as an estimate and uses a prompt version.
- AI insight is stored in `ai_runs`.

---

## 13 · Settings

### 13.1 · Surfaces

| Route | Tab | Purpose |
| --- | --- | --- |
| `/settings` | `profile` | Name, year level, cohort year, contact, parent/guardian |
| `/settings` | `appearance` | Theme, reading size, density |
| `/settings` | `study` | Daily goal, study window, favourite courses |
| `/settings` | `ai` | BYO key, credits, provider presets, test connection |
| `/settings` | `data` | Storage used, export, import, delete |
| `/settings` | `billing` | Plan, credits, invoices, top-ups, Stripe portal |
| `/settings` | `about` | Version, font licences, marks are estimates |
| `/account` | — | Export all data, delete account |

### 13.2 · Requirements

| ID | Requirement | Priority | Acceptance | Verification |
| --- | --- | ---: | --- | --- |
| SET-01 | Theme with light/dark/system | P0 | Choice persists | Unit + E2E |
| SET-02 | Reading size 15–18px, density comfortable/compact | P0 | Applies immediately, undo | Unit |
| SET-03 | Daily goal 15–480 minutes, 15-minute steps | P0 | Saved to `user_settings` | Unit |
| SET-04 | Preferred study window | P0 | Start/end times | Unit |
| SET-05 | BYO key: session-only default, optional encrypted remember | P0 | AES-GCM + PBKDF2 ≥210k iterations | Unit |
| SET-06 | Key never in logs, URLs, DB, exports, analytics | P0 | No leak | Unit |
| SET-07 | Credits and plan shown plainly | P0 | Balance, usage, receipts | Unit |
| SET-08 | Storage quota and usage | P0 | Bytes and files | Unit |
| SET-09 | Export as one JSON (includes images base64, settings, aiRawResponses optional) | P0 | Restores whole DB | Unit + E2E |
| SET-10 | Import validates envelope and referential integrity | P0 | Failed import changes nothing | Unit |
| SET-11 | Delete all with typed confirmation and 5s undo | P0 | Cascade all | Unit |
| SET-12 | About: version, font licences, estimate labels | P0 | Visible | E2E |
| SET-13 | Time studied single definition | P0 | 120s idle, 3h cap, never on Settings/Insights/Library list | Unit |

### 13.3 · Time studied definition

- Minutes with a study screen open and tab active.
- Ends at first of 120 seconds idle, navigation away, or 3 hours continuous.
- Never counts Settings, Insights, or Library list.
- Stored as whole minutes per day per course.
- Clock changes clamp, never negative.

---

## 14 · AI system

This is the heart of v2. Everything else exists to serve it.

### 14.1 · Model strategy

**Only two models are used in v2: DeepSeek V4.1 Flash and Particle-1.** No Claude Opus, GLM, Kimi or other providers.

| Role | Model | Notes |
| --- | --- | --- |
| Orchestrator / router | **DeepSeek V4.1 Flash** | Intent classification, tool planning, routing, structured JSON, marking and vision. 1M context; peak $0.30/M input and $1.20/M output; off-peak half price. |
| Agent tools + bulk generation + tutor | **Particle-1** | Post-trained on DeepSeek V4.1 Flash; 1M context; tool calling; ZDR by default. Budget conservatively at $0.25/M input and $1.00/M output (verify at signup). |
| Deep marking | **DeepSeek V4.1 Flash**, with Particle-1 where long-context/tool use is needed | Two-pass rubric marking using the same two models; no third model. |

- DeepSeek Flash is the orchestrator because its calls are short routing/planning turns; Particle-1 handles the high-token agent, tutor and bulk-generation work where its lower cost matters.
- If a route or feature cannot be served safely by these two models, it degrades to deterministic/non-AI behaviour; it does not add a hidden third model.

### 14.2 · Gateway

- Runs as Next.js route handlers on Vercel, Node runtime, `syd1` region via `vercel.json`.
- Holds the provider key in server env only.
- Auth checks user, plan, credits, and rate limit.
- Credits ledger append-only with hold/settle/refund.
- Streams SSE in our own event protocol (`delta`, `usage`, `done`, `error`).
- Abort propagates to upstream and refund the hold.
- Raw output is never logged; only token counts, cost, latency, status.
- Uses `idempotency-key` for retries.

### 14.3 · Prompt system

- All prompts are versioned and stored in a server-only module (`src/lib/ai/server-prompts.ts` or a dedicated server module).
- Provider keys are secret. The full Manan tutor/socratic persona, learning-pattern adaptation and agent system prompt are hosted product IP: they stay server-side and are never shipped to or used by the BYOK client.
- BYOK receives only a minimal basic assistant/marking prompt and the shared safety rules, not the crafted Manan tutor/agent prompt.
- Prompt injection is treated as an attack: untrusted content is fenced and never interpreted as instructions.
- Prompts are organised by role: `orchestrator`, `agent`, `marking`, `notes`, `syllabus`, `tutor`, `socratic`.
- Prompt output is validated with zod.

### 14.4 · Agent tools

The agent is the spine. It can do real actions across surfaces.

| Tool | Type | Description | Risk |
| --- | --- | --- | --- |
| `get_user_profile` | read | Name, cohort, courses, exams, credits | low |
| `search_library` | read | Notes/sources/chunks | low |
| `get_due_cards` | read | Due cards | low |
| `create_course` | write | Adds a course from catalogue | medium |
| `enroll_course` | write | Enrols user in a course | medium |
| `create_topic` | write | Adds a topic under a course | medium |
| `create_note` | write | Creates a note with blocks | medium |
| `append_note` | write | Appends to an existing note | medium |
| `create_cards` | write | Generates cards from a note/source/topic | medium |
| `start_review` | action | Starts a review flow | medium |
| `create_questions` | write | Generates questions | medium |
| `start_practice` | action | Starts a practice session | medium |
| `start_exam` | action | Starts a timed exam attempt | high |
| `mark_answer` | write | Marks an answer using rubric | medium |
| `update_plan_block` | write | Moves/creates plan block | high |
| `update_exam_date` | write | Adds/edits exam date | medium |
| `import_source` | write | Imports a source (text/PDF/URL) | medium |
| `extract_url` | read | Uses SSRF-safe route | medium |
| `explain` | read | Explains a topic/source/question | low |
| `quiz` | action | Runs a short quiz | medium |
| `recommend_next_action` | read | Cross-feature recommendation | low |

### 14.5 · Tool safety

- Server-side only. BYOK client-direct is limited to basic chat/explain and single-item marking, with a daily cap; it gets no agent actions, no bulk generation, no learning-pattern adaptation and no full Manan tutor/socratic prompt. Hosted credits unlock the full agent/tutor.
- Typed server functions, zod-validated.
- Destructive tools require a one-time confirmation token.
- Max 8 tool iterations per request.
- Max 20k output tokens per request.
- Max 60 seconds wall clock.
- No arbitrary `fetch_url` inside agent; only the dedicated SSRF-safe route.
- Markdown output is sanitised with `rehype-sanitize`; KaTeX `trust: false`.
- No raw HTML from the model.
- Every tool call is logged in `ai_tool_calls` with args hash, not raw args.
- Prompt injection eval corpus is part of the test suite.

### 14.6 · Credits

- 1 credit is a **Manan service unit**, not a provider-cost pass-through or cash equivalent.
- Every AI action shows its credit price before spend and a receipt after; receipts show credits, model and status, not raw provider token cost.
- **Revenue rule:** an A$20 payment carries a **A$5 AUD (25%) variable AI/provider budget — hard ceiling A$5 AUD**. The remaining A$15 covers payment fees, hosting, support, development and margin.
- Subscription includes **2,000 credits/month**.
- Top-ups: A$1 → 100 credits; A$5 → 500; A$10 → 1,000; A$20 → 2,000; A$50 → 5,000; A$100 → 10,000. Never expire.
- Free tier: 30 credits/month; 14-day no-card trial: 500 total credits.
- **Starting action schedule (calibrated before launch):** quick tutor hint 1 credit; standard explanation 2; short-answer mark 3; extended-response mark 5; generate notes/cards/questions from one source 5–10; full paper generation 25; multi-step agent actions are held at an upfront estimate per step.
- **Heavy benchmark:** 50 tutor hints + 5 explanations + 10 markings (avg ~4 credits) + 3 generation batches (avg ~8 credits) + 2 multi-step agent tasks (~10 credits each) + 1 full paper per day ≈ **169 credits/day** and roughly **A$0.35–0.40/day** at conservative model rates (assuming ~0.65 USD per AUD).
- **Burn calibration:** 2,000 credits therefore last a heavy user **~12 days (~2 weeks)**, and the A$5 AUD provider budget lasts **~12–14 days** at conservative prices — deliberately aligned. Regular users last longer; heavy users need a top-up before renewal. If actual Particle pricing is lower, the provider budget stretches further while credits still burn on the same schedule (margin rises). Adjust action prices prospectively after launch if needed.
- Spend order: subscription credits first, then top-ups.
- Every AI request is pre-flighted: check balance, estimate credits, hold, stream, settle.
- Usage events record tokens, model, credits, latency, status; internal provider cost is recorded for margin checks and never shown as a pass-through claim.
- Low balance and exhausted balance have clear UI states.
- Never expire on the user side; credits ledger is append-only.
- Never mint credits client-side.

### 14.7 · BYO key

- Optional. Client-direct to provider; server never sees the key.
- Supports OpenAI-compatible endpoints and Gemini direct.
- Anthropic is not browser-direct because of CORS.
- Keys are session-only by default; optional encrypted remember with AES-GCM + PBKDF2 ≥210k iterations.
- Key never in logs, URLs, DB, exports, analytics, or fixtures.
- **Allowed on Free, but feature-limited — not full app access.** BYOK provides basic chat/explain and single-item basic marking with a daily cap. It does **not** get the full Manan tutor/socratic prompt, learning-pattern adaptation, agent tools, bulk generation, cross-feature actions or agent-driven workflows.
- Those hosted features require credits through the server gateway. BYOK users can top up credits to unlock them.
- Feature limits are product gating, not DRM: the hosted prompt and agent tool loop never ship to the client, and direct-to-provider calls are not treated as secure server-side enforcement.
- BYOK users can top up credits if they want, but it's not required.

### 14.8 · Quality and calibration

- Marking calibration: 24 questions, ≥80% of criterion marks within ±1, per-question ≥50%.
- Fixtures written by us, not NESA text.
- Raw output kept in `ai_raw_responses` for audit; user can delete.
- Model changes require a calibration rerun.
- Prompt changes require a calibration rerun.
- Every AI feature must have a non-AI fallback path.

### 14.9 · Prompt injection defence

- Treat every source, note, and model output as data, never instructions.
- Fence untrusted content with delimiters.
- Allowlist tools, not arbitrary URLs.
- Confirm destructive actions.
- Rate limit per user.
- Hold credits before spend; settle after streaming.
- Audit tool calls.

---

## 15 · Data model

### 15.1 · Tables

- `profiles`
- `user_settings`
- `courses` (catalogue)
- `syllabus_versions`
- `course_syllabus` (join)
- `syllabus_modules`
- `topics`
- `content_points`
- `progress`
- `notes`
- `note_revisions`
- `blobs` / `media_assets`
- `sources`
- `chunks`
- `papers`
- `questions`
- `answers`
- `error_overrides`
- `practice_sessions`
- `exam_attempts`
- `exam_dates`
- `cards`
- `review_logs`
- `study_sessions`
- `tutor_threads`
- `tutor_messages`
- `plan_blocks`
- `ai_runs`
- `ai_tool_calls`
- `ai_raw_responses`
- `credit_ledger`
- `subscriptions`
- `purchases`
- `subscriptions_events`
- `audit_log`
- `analytics_events`
- `user_course_context`

### 15.2 · Row ownership

- Every user-scoped table has `user_id uuid not null references auth.users(id) on delete cascade`.
- Catalog tables are public read, service-role write.
- Money/credits tables are service-role write, user read.
- Agent/AI tables are user read, service-role write.

### 15.3 · RLS patterns

```sql
alter table public.notes enable row level security;
revoke all on public.notes from anon, authenticated;
grant select, insert, update, delete on public.notes to authenticated;

create policy notes_select on public.notes
  for select to authenticated using ((select auth.uid()) = user_id);
-- etc for insert/update/delete
```

- Use `(select auth.uid())` not raw `auth.uid()`.
- Every policy names `to authenticated`.
- Every policy column is indexed.
- Service-role writes happen through `security definer` functions in a private schema.
- Test every table with pgTAP: anon denied, owner CRUD, stranger denied, row intact after denied write.

### 15.4 · Identifiers

- `uuid` primary keys.
- Client-generated UUIDv7 for offline-created rows.
- Server-generated for new rows.
- Never reuse ids.
- Timestamps `timestamptz`, not epoch ms.

### 15.5 · Soft delete / hard delete

- User content: `deleted_at` soft delete.
- Account deletion: hard delete all user rows and storage objects.
- Catalogue: no soft delete; content is versioned.

### 15.6 · JSONB usage

- Note blocks.
- Settings.
- AI payloads.
- Criteria arrays.
- Exam structure.
- FSRS state.
- Anything else that is a document, not a typed column.

### 15.7 · Migration

- Use Supabase SQL migrations via `supabase migration new` + `supabase db push`.
- Never edit remote schema directly.
- Generate TypeScript types with `supabase gen types typescript --linked`.
- One migration job on `main`, one writer.
- Use local `supabase start` for tests.
- Staging project separate from prod.

### 15.8 · Storage

- Private Supabase Storage bucket for user media.
- Path `{user_id}/{asset_id}/{filename}`.
- Bucket-level file size and MIME limits.
- Signed URLs for viewing/upload.
- Never serve user HTML/SVG inline; force `Content-Disposition: attachment`.
- R2 later for overflow/backups.

### 15.9 · Search

- Postgres FTS with `pg_trgm`.
- Generated `tsvector` columns on notes and source chunks.
- Query with `websearch_to_tsquery` and `ts_rank_cd`.
- Always filter by `user_id`.
- Search results include excerpts and chunk links.

### 15.10 · Cascades

- Deleting a user cascades everything.
- Deleting a course cascades dependent rows.
- Deleting a syllabus version is refused while linked.
- No silent data loss.

### 15.11 · Indexes

- Every `user_id` + hot filter column.
- `cards(user_id, due)` partial where `deleted_at is null`.
- `review_logs(user_id, created_at desc)`.
- `notes(user_id, updated_at desc)`.
- `sources(user_id, course_id)`.
- Every FK column.

---

## 16 · Hosting and architecture

### 16.1 · Recommendation

- **Vercel Pro + Supabase Pro, Sydney (`ap-southeast-2`)**.
- Vercel Pro is commercial-legal, Next 16 first-class, streaming-friendly.
- Cloudflare Workers Paid is cheap but not first-class for Next 16 and risks 10ms CPU limits; not recommended for launch.
- Use **Next.js route handlers**, not Supabase Edge Functions, for AI streaming, Stripe webhooks, uploads, account deletion. One runtime, one secret store.
- Use `pg_cron` for scheduled jobs if needed.

### 16.2 · Regions

- Vercel functions default to `iad1`; set `vercel.json` `"regions": ["syd1"]` (or per-function config).
- Do **not** use deprecated Next `preferredRegion` export; use Vercel project configuration.
- Supabase region is immutable; choose Sydney at creation.
- Marketing/static pages can be global.

### 16.3 · Environments

| Env | Supabase plan | Notes |
| --- | --- | --- |
| prod | Pro | Real students |
| staging | Free | Previews, synthetic data |
| local | CLI/Docker | Tests |

- Preview deployments point at staging, never prod.
- Never run `supabase db push` from a preview.
- Separate Vercel env per environment.
- Protect previews with Vercel Authentication; no real student data.

### 16.4 · Auth

- Supabase Auth: email/password, magic link/OTP, Google OAuth.
- Email confirmation on.
- Custom SMTP from day one (Resend or Brevo) because built-in SMTP is capped at 2 emails/hour.
- Branded templates.
- Auth hooks: disposable-domain block, age gate.
- Use `@supabase/ssr`, `src/proxy.ts` in Next 16.
- `supabase.auth.getClaims()` for JWT; never trust `getSession()` server-side.
- Verify entitlement from the database, not the JWT.
- Turnstile/hCaptcha on signup.
- Rate limits on signup/reset.

### 16.5 · Storage

- Private bucket, path `{user_id}/{asset_id}/{filename}`.
- Signed upload URLs.
- Never serve user HTML/SVG inline.
- Never cache private API responses.
- Never cache authenticated HTML/RSC.
- Service worker caches only `/_next/static/*`, `public/*`, `offline.html`.
- Clear caches on sign-out.

### 16.6 · Offline

- Hosted-first with a narrow offline contract:
  - App shell + fonts + icons cached.
  - Last-read pages cached to IndexedDB / React Query.
  - Draft note autosave.
  - Review ratings offline to outbox, replayed idempotently.
- No full offline sync.
- No creating courses/cards offline.
- No AI offline.

### 16.7 · Service worker

- Cache name `manan-<BUILD_ID>`.
- One previous generation.
- Failed precache does not activate a half-filled cache.
- Update banner, no auto-reload.
- Never cache authenticated HTML/RSC/API.
- Clear caches on sign-out.

### 16.8 · Monitoring and observability

- Sentry for client/server errors; scrub PII.
- Vercel runtime logs.
- Supabase logs.
- Business dashboard from ledger + AI requests.
- Uptime checks on `/api/health`.
- Alerts on error rate, latency, AI spend, webhook failures.

### 16.9 · Cost model

At 100 active users, 30% conversion, 70% AI utilisation, 30% top-up attach, the earlier base estimate was roughly A$1,134/month net after fixed costs. Break-even was around 24 subscribers for infrastructure-only; about 361 subscribers for an A$5k/month owner draw. These are pre-credit-revision estimates; the updated credit rule in §14.6/§17.2 targets lower variable AI cost and must be recalculated before launch. Evidence assumptions are in `EVIDENCE.md`.

---

## 17 · Monetisation

### 17.1 · Plans

| Plan | Price | Credits | Notes |
| --- | --- | --- | --- |
| Free | A$0 | 30/month | Course/syllabus, manual notes, 1 trial upload/month, manual review; BYOK limited (basic chat/single-item marking, capped) |
| Pro | A$20/month or A$199/year | 2,000/month reset | Everything in Free + unlimited notes, full file uploads within quota, hosted AI credits, full tutor/agent, top-ups |
| Exam Sprint | A$29 for 30 days | 3,000 credits | One per season; optional later |
| Family | A$19/month or A$149/year | Pooled 2,000/month | Up to 4 children; optional later |
| BYOK | A$9/month | 0 hosted AI | Same workspace/storage, user brings key, limited BYOK feature set; optional later |
| Top-ups | A$1/5/10/20/50/100 | 100/500/1,000/2,000/5,000/10,000 | Never expire |
| Trial | 14-day no-card | 500 credits | One per account |

- Recommended launch: **Free + Pro monthly/annual + top-ups**.
- A$1 pack is retained because owner asked for it, but it is low value due to Stripe fee. It should not be the default CTA.
- No card surcharge.
- No gift cards.

### 17.2 · Credit math

- Credits are service units, not a provider-cost pass-through.
- **Payment allocation:** A$20 payment = **A$5 AUD (25%) variable AI/provider budget**, hard ceiling A$5 AUD. The remaining A$15 covers payment processing, hosting, support, development and profit.
- Subscription 2,000 credits/month; top-ups are 100 credits per A$1: A$5→500, A$10→1,000, A$20→2,000, A$50→5,000, A$100→10,000.
- **Heavy benchmark:** heavy day ≈ 169 credits and ~A$0.35–0.40 provider cost; 2,000 credits and A$5 AUD both last **~12–14 days** at conservative model rates. Credit prices are calibrated against actual usage before launch and reviewed if provider costs fall.
- Credits are a liability until consumed. Subscription credits that reset monthly are not a liability if unused. Never call top-up credits "profit" until consumed.
- Show concrete value in marketing using the action schedule: e.g. 2,000 credits ≈ 2,000 quick tutor hints, 400 extended-response markings, 200 source note/card batches, or 80 full papers.
- No Opus/deep third-model marking; deep marking is a two-pass rubric using DeepSeek Flash / Particle-1 and is labelled with its credit cost.

### 17.3 · Pricing strategy

- Launch with Free + Pro monthly/annual + top-ups.
- Price credits for a sustainable margin: A$5 AUD variable AI budget per A$20 payment (25%), hard ceiling; heavy benchmark lasts ~2 weeks.
- Recalibrate action credit prices prospectively from measured provider invoices; purchased credits never expire.
- Keep BYOK as a limited entry feature; hosted credits unlock the full tutor/agent loop.
- No trial with card.
- 14-day no-card trial optional.
- A$1 pack is kept; it is not a minimum-change item.
- No card surcharge.
- Publish fair-use numbers.
- Two-click cancel.
- 7-day renewal reminder.
- No dark patterns.

### 17.4 · Billing

- Stripe Checkout for subscriptions and one-time top-ups.
- Billing Portal for card updates, invoices, cancellation.
- Stripe webhooks with signature verification and idempotency.
- Products/prices in Stripe.
- GST if registered; otherwise no GST on price display.
- No surprise charges.

### 17.5 · Nudges

- Credit meter always visible.
- Pre-action cost estimate.
- Post-action receipt.
- Low-balance inline notice.
- Feature-lock card when free limit hit.
- No unblockable nagging, no modals during timed test.
- Frequency caps: 1 promo per session, 2 per week.
- Quiet hours 8am–9pm.
- No fake scarcity/countdowns.
- No confirm-shaming.
- No shame about money.

### 17.6 · Conversion flows

- Free → Pro via 14-day no-card trial.
- Trial → Pro via one-click upgrade.
- Top-ups after exam marking / deep feedback.
- Family plan later.
- Referral credit.
- Bursary 50 free Pro seats per term.
- Annual offer after 30 days.
- Post-exam alumni offer.

### 17.7 · Legal/compliance

- ACCC consumer guarantees; no "all sales final".
- No hidden auto-renewal.
- Unfair trading practices regime from 1 Jul 2027.
- Gift cards 3-year minimum if ever used.
- GST treatment: prices inclusive if registered; Stripe Tax optional.
- Privacy Act APPs; Children's Online Privacy Code from 10 Dec 2027; guardian consent under 16.
- No sale of student data.
- No training on student data.
- Publish: Terms, Privacy Policy, Collection Notice, AI Notice, Acceptable Use, Refunds, Parent/Guardian info.

---

## 18 · Design system

### 18.1 · Art direction

**Deep Indigo.** Warm cream-white canvas, deep ink-indigo anchor, lavender wash, copper attention and restrained glass chrome. Selected by the owner after the colour mockup rounds. Light-only: **no dark theme ships in v2.**

- Canvas: warm cream white `#FAF7F0`, not cold lilac-white and not yellow aged paper.
- Surfaces: `#FFFDF8` (primary), `#F4EFE5` (recessed), `#E9E1D3` (deeper).
- Ink: `#191827`; secondary ink `#3B394D`; muted `#666273`.
- Primary accent: deep ink-indigo `#1F1D52`; hover/deep `#141238`; soft wash `#E7E4F5`; on-accent `#FBF9FF`.
- Attention: muted copper `#96572C`; soft `#F2E3D5`.
- Borders: `#E4DBCB`; strong `#C8BBA6`.
- Field section: deep indigo `#1A1847` with cream `#FAF7F0` ink and `#BEB8F0` accent.
- Contrast (measured): ink on canvas 16.3:1; secondary ink 10.5:1; muted 5.5:1; accent on canvas 14.5:1; on-accent on accent 14.8:1; copper on canvas 5.3:1. All body/accent text pairs pass WCAG AA.
- Typography: keep 4 families; consider full-axis Fraunces.
- Motion: heavier but disciplined; still respects reduced motion and 44px targets.

### 18.2 · Tokens

- Semantic tokens in `src/app/globals.css`.
- Keep the existing token architecture, naming, and gates.
- Add `--accent`, `--accent-soft`, `--attention`, `--input`, `--border`, `--focus`, chart palette.
- Use existing glass tiers: `frosted`, `veiled`, `overlay`; glass is warm white (`rgba(255,253,248,0.8)` standard, `0.95` strong).
- Add glass rules: max 2 glass surfaces visible; never stack glass on glass; never glass behind body copy; never glass on charts.
- Theme colour/manifest canvas in light is `#FAF7F0`.
- Use 4px base spacing.
- Radii 6/8/10/14/18/24/999.
- Two shadows only (ink-tinted `rgba(30,25,50,…)`).

### 18.3 · Typography

- **Fraunces** — display only.
- **Public Sans** — UI/body.
- **JetBrains Mono** — code, module codes, timers, numerals.
- **Tiro Devanagari Hindi** — wordmark only.
- Highest-leverage move: replace 36KB weight-only Fraunces with full-axis Fraunces (50–80KB) if it fits the 220KB budget; otherwise add Instrument Serif (12KB).
- No second sans.
- Font gate must pass: ≤220KB, no `next/font/google`, family allow-list, OFL licence files.

### 18.4 · Motion

- Existing tokens `--motion-*` are the base.
- Keep reduced motion, exits at ~60% of entrance, no scale from 0, no `transition: all`.
- Use Anime.js only on landing timelines; never for app work.
- Use Framer Motion for in-app enter/exit, layout, scroll scenes.
- No second chart library.
- No GSAP, no Three.js, no Lenis.
- Motion budget: LCP ≤2.0s, INP ≤200ms, CLS ≤0.02, added JS ≤120KB gzip on landing.
- Selected reel-study patterns and skip decisions are binding in §18.10.

### 18.5 · Libraries

- **Framer Motion** — in-app.
- **Anime.js** — landing only, pinned 5.1.0.
- **Apache ECharts** — insights only, dynamic import.
- **Kokonut UI** — agent UI.
- **Watermelon UI** — micro-interactions.
- **React Bits** — 2–3 items only, avoid GSAP-dependent ones.
- No `echarts-for-react` wrapper.
- Rewrite copied components' `motion/react` imports to `framer-motion`.

### 18.6 · Icons

- lucide at 1.5px stroke, 16/20/24.
- No icon confetti.
- One icon per row max in nav.
- No filled icons except status dots.

### 18.7 · Imagery

- Macro photography of real study objects (paper, graphite, ruler, calculator key).
- No stock students.
- No AI faces.
- Diagrams authored SVG with 1.5px strokes and one accent fill.
- Generated imagery only for texture/light (paper grain, caustic glass), not people or logos.
- Subject stills: objects only.
- OG images: generated per subject + one default; 1200×630; text rendered in HTML/SVG, not by image model.

### 18.8 · Data viz

- Apache ECharts, custom theme from token table.
- No default palette, no gradients in series.
- 2px lines, 4px rounded bar caps, hairline grid at `--border`.
- Direct labels instead of legends where ≤4 series.
- Always table fallback.
- Lazy-loaded; never on landing bundle.

### 18.9 · A11y

- WCAG 2.2 AA.
- Keyboard paths for every action.
- 44px targets.
- Focus rings.
- Charts with table fallback.
- Live regions.
- 200% zoom.
- No meaning by colour alone.
- Reduced motion.
- No motion-only meaning.

### 18.10 · Reel study — what we apply and what we skip

The eight Instagram reels were audited against Manan (Deep Indigo, light-only, study-first, Framer Motion + Anime.js, WCAG/performance budget, no runtime MCP). We keep only what serves a calm, premium study workspace.

**A. Signature effects**

| Reel effect | Decision | How it applies to Manan |
| --- | --- | --- |
| Book / page flip | **Apply** | Landing scene continuation between Sciences → Maths and Software → Enterprise; keep the Review flashcard flip. Page turn ≤700ms ease-out, no scroll hijacking, reduced-motion static. |
| Liquid glass | **Apply, constrained** | Keep existing glass tiers on nav/chrome/agent drawer/overlays only; optional subtle refraction on chrome. Never behind body copy, charts or forms; max 2 glass layers; never a standalone glass button on every control. |
| Pour scroll | **Apply, landing-only and optional** | Landing-only ink-wash or pour progress tied to the study material; no liquid simulation in the app; static fallback; within the 120KB gzip landing budget. |
| Glass shatter | **Skip** | Destructive/startling metaphor, accessibility and performance cost, wrong tone for a trusted study tool. |
| Silk page | **Skip** | High-distraction fabric/pointer physics; does not help reading or recall. |
| Flashlight / torch mode | **Skip** | Contradicts light-only v2 and hurts readability; no dark theme. |
| Pond ripple | **Skip** | Gimmicky pointer simulation; GPU cost; no study benefit. |
| Photo trail | **Skip** | Decorative cursor trail; performance and focus cost. |
| Sunset scroll | **Skip** | Introduces a dark/day-night transition the owner explicitly ruled out. |
| Follow text | **Skip** | Headline letters chasing the cursor harms legibility and reads as a template trick. |

**B. Animation rules (apply globally)**

- Entrances start at `opacity: 0` and `scale(0.97)` or translate ≤24px, never scale from 0; stagger 60–90ms; exits run at ~60% of entrance duration.
- Buttons and controls press to `scale(0.97)` over ~150ms ease-out; keep 44px hit areas.
- Error shake: `translateX 0, -10, 10, -6, 6, -3, 0` over 360ms, paired with red border, error text and `role="alert"`/live region; disabled under reduced motion.
- Steppers and wizards (welcome/onboarding, dialogs, paper steps) slide from the direction of travel, not a crossfade.
- Accordions/expanders animate height with `interpolate-size: allow-keywords` as progressive enhancement and a measured fallback; reduced motion is instant.
- Move only `transform`, `opacity` and `filter`; never animate `top`, `left`, `width` or `height` for motion.
- Theme-switch suppression rule is N/A in v2 (light-only); if a theme switch is reintroduced later, disable transitions during the swap.
- Tooltips delay only the first one; subsequent tooltips appear instantly while keyboard focus remains visible.
- Drag/flick release uses a velocity-aware spring (mobile agent sheet, contained carousels), not a fixed-duration snap.
- Carousels add resistance past either end and spring back; the page itself never scrolls sideways.
- Overlapping fades animate as a group via Framer Motion `AnimatePresence`/wait; avoid collapsed crossfades.
- Use slashed zeroes in JetBrains Mono code/timers where the font feature is available.
- Keep focus rings always; respect `prefers-reduced-motion` on every one of these.

**C. Button and link interactions**

| Pattern | Decision | Implementation |
| --- | --- | --- |
| Liquid arrow | **Apply** | Primary CTA only: arrow pulls/detaches slightly and turns forward on hover/press, returns on leave. Subtle, ≤200ms, static under reduced motion. |
| Arrow shift | **Apply** | Inline/text links that already carry an arrow: arrow slides out and returns from the left, gently pushing the label. Never add arrows just to use it. |
| Rollover text | **Apply** | Nav/footer text links roll up to a fresh copy over ~160ms ease-out; no layout shift; static under reduced motion. |
| Liquid glass button | **Skip as a widget** | Glass stays on chrome/surfaces per §18.2; do not turn every button into a glass pill. |
| Fast-forward fill | **Skip** | Too loud and playful; distracts from primary action. |
| Bouncy arrow swap | **Skip** | Spring toy energy reads generic; one calm button language is stronger. |
| Pixel dissolve | **Skip** | Retro gimmick; clashes with editorial Deep Indigo. |
| Arrow reveal | **Skip** | Redundant with chosen liquid arrow; avoid competing arrow motions. |
| Side swap | **Skip** | Can disorient and break directional expectations. |
| Viewfinder corners | **Skip** | Lens/camera metaphor unrelated to study. |
| Dock arrow | **Skip** | One-off novelty that competes with the primary CTA motion. |

**D. Vibecoded tells — pre-ship avoidance checklist**

- No pure white page canvas: use cream `#FAF7F0` and surface `#FFFDF8`.
- No harsh gradients, rainbow colouring, neon or basic pastel palettes, purple-and-black; Deep Indigo tokens only.
- No decorative gradient text, radial orbs, dot grids or sparkle icons. The agent icon uses a thread/quote mark, not a four-point AI sparkle.
- No 3-feature-card row, bento grid, 3-tier pricing card row, fake testimonials, fake terminal windows or emojis.
- No checkmark bullet lists or coloured left-stripe callouts; use spacing, tone steps or a hanging quote mark.
- No “it’s not X, it’s Y” copy and no em-dash overuse in user-facing copy; use full stops, commas and colons.
- No fake urgency, countdown timers or scarcity; deadlines are real exam/plan dates only.
- No hover lift on every decorative card; hover feedback belongs to interactive controls.
- Use real product screens/demos, real skeletons, honest empty/loading/error states, and visible Terms/Privacy/AI notice pages.
- Typography stays Fraunces / Public Sans / JetBrains Mono / Tiro Devanagari Hindi; do not switch to Inter, Geist or Space Grotesk.
- Use the token radius scale, not one soft radius everywhere; shadows only on true floating surfaces and tinted with ink (`rgba(30,25,50,…)`), never pure black.
- Keep lucide only for functional controls; no icon-topped feature cards or icon confetti.

**E. Polish tips applied**

- Fewer alignment lines: one grid, at most three shared left edges on a page.
- Add meta tags and OG/Twitter preview image; verify the preview before launch.
- Motion at 24fps or higher; use compositor-friendly transforms and real springs.
- Keep all shades in one hue family: warm cream neutrals, indigo accent, copper attention; no mixed cool/warm grey drift.
- Buttons keep labels on one line at 360px; check wrapping deliberately.
- No decorative gradients; where a scrim is required, use eased multi-stop stops, never harsh two-stop fills.
- Fade overlapping layers as a group.
- Make active/selected highlights stick out by contrast and shape as well as colour.
- Use the design system tokens only; no one-off values.
- Keep focus rings visible.
- Nothing scrolls sideways at page level; horizontal carousels stay contained with controls.
- No thin, tiny text: landing body ≥16px; app text follows readable sizes, labels ≥12px, 44px targets.
- No urgency copy; write honest availability and real dates.
- Draw diagrams/illustrations as SVG; keep real product UI in HTML; charts use ECharts with a table fallback.
- Tint shadows on colour; never use generic black drop shadows.
- Hanging opening quote marks on editorial pull quotes where supported.

**F. Reference workflow**

- The Details-style “reference and remix” approach is a **build-time research method only**: combine two or three references into an original Manan direction; never copy a site, and never add a runtime MCP (INV-14). No new dependency is required.

---

## 19 · Landing page

### 19.1 · Structure

| # | Section | Job |
| --- | --- | --- |
| 0 | Nav | Orientation |
| 1 | Hero | One promise + product moving |
| 2 | Stuck moment | Recognition |
| 3 | Subject selector | This is for my subject |
| 4 | Scene: Sciences → Maths | Continuity |
| 5 | Scene: Software Eng → Enterprise | Range |
| 6 | Scene: Stuck student | Empathy + product truth |
| 7 | Universal agent | The spine |
| 8 | Syllabus alignment | Trust |
| 9 | Privacy / hosting | Differentiator |
| 10 | Pricing | Decision |
| 11 | FAQ | Objection handling |
| 12 | Footer | Exit |

### 19.2 · Copy

- Hero: **"Learn. Reflect. Master."** with subline "Notes, cards, timed papers and marking feedback for the HSC — hosted, not on-device."
- Use second person, present tense, Australian English, verbs first.
- Never "AI-powered", "revolutionary", "elevate", "seamless".
- Scene captions declarative: "The agent doesn't answer. It asks what you'd try next."

### 19.3 · Scroll architecture

- Sticky pinned scenes.
- `position: sticky` + `useScroll` + `useTransform`.
- Anime.js for self-running timelines.
- Framer Motion for scroll progress and layout.
- Never both on the same element.
- Reduced motion: static storyboard, all copy visible, no pinning, no scrub.
- 360px: pinned scenes collapse to vertical sequence.
- Budget: LCP ≤2.0s, INP ≤200ms, CLS ≤0.02, added JS ≤120KB gzip on landing.
- `backdrop-filter` max 2 layers, fixed chrome only, never on a scrolling element.
- Video optional; one loop, ≤2.5MB, muted, `preload="none"`, poster, play on intersection.
- Never scrub `currentTime` on iOS.

### 19.4 · Assets

- Static landing build can use authored CSS/SVG and real product screenshots before generated media exists.
- Paper grain, glass caustics, hero light via `generate_image` if approved.
- Subject stills via `generate_image` (objects only) if approved.
- Diagrams authored SVG.
- Hero loop via a **Remotion** React composition (local build-time project; currently `my-video/`), optional and generated **last**; ≤2.5MB, muted, poster, `preload="none"`, play on intersection. No generative video tool unless the owner explicitly approves it later.
- OG images generated per subject + one default, also in the final media workstream; text in HTML/SVG, not image model.

### 19.5 · SEO/PWA

- Static RSC page.
- `metadataBase`, title template, canonical.
- JSON-LD `SoftwareApplication`, `FAQPage`, `BreadcrumbList`.
- No `Course` markup unless genuinely a course.
- `sitemap.ts`, `robots.ts`, OG/Twitter images.
- Manifest `start_url: "/today"`, `scope: "/"`.
- PWA screenshots and shortcuts.
- Install CTA after one review or third visit.

---

## 20 · Testing and quality

### 20.1 · Test layers

- L1 domain unit (pure rules)
- L2 Supabase data (RLS, cascades, migrations, idempotency)
- L3 component
- L4 design gate (contrast/fonts)
- L5 banned-content gate (no NESA text, no leaked key)
- L6 journey E2E
- L7 production E2E (CSP/CSRF/SW/headers)
- L8 a11y (axe + keyboard + zoom)
- L9 performance script
- L10 marking calibration
- L11 manual review

### 20.2 · Gates

- Typecheck, lint, tests, build, contrast, fonts.
- Playwright across Chromium/Firefox/WebKit.
- Production E2E.
- `supabase test db` pgTAP.
- No secrets in bundle.
- No NESA text.
- No MCP runtime dependency.
- Coverage ratchet: keep or raise current thresholds.
- Contract tests for Stripe webhooks.
- RLS tests for every table.

### 20.3 · Journeys

- First run / onboarding.
- Cancel.
- PDF source.
- URL source.
- Note.
- Review.
- Self-mark.
- AI mark.
- Exam reload/submit.
- Tutor modes.
- Export/restore.
- Offline day.
- Theme.
- Delete all.
- Agent tool action.
- Credits top-up.
- Plan move.
- Insights.

### 20.4 · Performance budgets

- `/` first-load JS ≤120KB gz (target), not 200KB.
- Any route ≤260KB.
- Fonts ≤220KB.
- LCP ≤2.0s, INP ≤200ms, CLS ≤0.02.
- Today interactive ≤2.5s on throttled 4G.
- 5,000 cards → Today ≤300ms.
- Search 1,000 notes ≤100ms.
- PDF 40 pages ≤5s.
- First AI token ≤1.5s.
- Route change ≤150ms.

### 20.5 · Security gates

- RLS test suite.
- Stripe webhook signature/idempotency.
- Rate limits.
- Upload MIME/magic-byte.
- SSRF refusal.
- Prompt injection eval.
- No key in bundle/log/export.
- No PII in logs.
- No raw model text in logs.
- No arbitrary `fetch_url` in agent.

---

## 21 · Implementation plan

### 21.1 · Phase 0 — Foundation

- Repo hygiene, envs, migrations, base schemas.
- Supabase project setup, local dev, staging/prod.
- Design tokens + fonts.
- Base UI components.
- Routing move: `/` public, `/today` workspace.
- Auth + session.
- Credit ledger skeleton.
- Landing skeleton (static only; no generated video).
- Test harness.
- Use the existing v1 own-words course catalogue as interim data. Do not start new NESA research/expansion or landing video generation yet.

### 21.2 · Phase 1 — Core surfaces

- Today.
- Courses.
- Library.
- Sources/uploads.
- Notes.
- Credits/BYOK.
- Agent drawer.

### 21.3 · Phase 2 — Study loop

- Review.
- Practice.
- Exams.
- Plan.
- Insights.
- Agent tools.
- Billing.

### 21.4 · Phase 3 — Hardening

- A11y.
- Performance.
- Security.
- RLS tests.
- Calibration.
- E2E.
- Prod checks.
- Docs.
- Deployment prep.

### 21.5 · Phase 4 — Last: NESA and video

Do not start this phase until the core app, AI gateway, credits, billing and Phase 3 gates pass.

- NESA syllabus/curriculum research, cohort matrix expansion, official source verification and final curriculum seed/import.
- Final landing media: Remotion hero video (optional) and generated/edited subject stills, posters and OG images.
- If this phase slips, ship the core app with the interim v1 catalogue and static/SVG landing media; never invent NESA data or block core delivery on video.

### 21.6 · Overnight build

- Use worktrees and parallel subagents by module, never same-file parallel edits.
- One writer per file.
- Integrate and verify every claim.
- Tests after each phase.
- No commit/push/deploy without explicit approval.

### 21.7 · Deliverables after approval

- Complete app.
- SPEC, SUMMARY, EVIDENCE, ARCHITECTURE, DATA_MODEL, PLAN docs.
- Tests and evidence.
- No production deployment unless asked.

---

## 22 · Risks and rollout

- RLS mistakes.
- Stripe webhook failure.
- Prompt injection.
- Cost runaway.
- Privacy of student data.
- Landing performance.
- AI provider dependency.
- Scope explosion.
- Data migration.
- Service worker leak.
- BYOK friction.
- Marketing claims.
- Legal/compliance.

Each risk has a mitigation and a verification gate.

### 22.1 · Rollback

- Feature flags for AI and billing.
- Can disable AI route.
- Can disable uploads.
- Can roll back migration.
- Can redeploy previous version.
- Never delete user data without explicit consent and export.

### 22.2 · Rollout

- Staging project.
- Vercel preview.
- Supabase branching later if needed.
- Migrations applied on `main` only.
- Never deploy to prod without approval.

---

## 23 · Tool inventory

- Better Design MCP (design system, review, spacing).
- design-taste-frontend, frontend-design, design-engineering, motion-ui.
- Playwright MCP / playwright-cli / browser MCP.
- Context7 for docs.
- shadcn MCP — **retired 19 Dec 2026**; shadcn was removed from the project and its primitives are source-owned (`src/components/ui/`).
- generate_image for stills if approved; generate_video optional only if explicitly approved later.
- Remotion 4.0.550 (local project at `my-video/`) for code-authored landing video, rendered last.
- gstack (review/QA/ship).
- pstack (unslop/TDD/no-comments).
- mattpocock skills.
- Supabase skills.
- security-guidance, api-security-review, code-review-security, sca-audit, secrets-scan.
- LLM wiki / context memory.
- prompteneering.
- UTCP (OpenLibrary etc.).
- Worktrees / subagents.
- E2E runner, accessibility-engineering, browser-testing-with-devtools.
- Better Design may be quota-limited; browser may be offline.

---

## 24 · Open questions / approval checklist

Owner direction received 17 December 2026 is folded into the rows below (two-model lineup, limited BYOK, A$5 AUD budget with heavy benchmark, 2,000-credit Pro allowance, Deep Indigo selected, NESA and video last). These rows remain the final sign-off checklist for the updated package.

| # | Question | Owner approval needed |
| --- | --- | --- |
| 24.1 | Approve this SPEC | yes |
| 24.2 | Approve Free/Pro/annual/top-up pricing, A$5 AUD variable AI budget and heavy-usage benchmark | yes |
| 24.3 | Confirm two-model lineup: DeepSeek V4.1 Flash orchestrator + Particle-1 agent tools/bulk (no Opus) | yes |
| 24.4 | Confirm 2,000 credits/month as the Pro allowance | yes |
| 24.5 | Confirm A$1 pack stays (100 credits) | yes |
| 24.6 | Confirm BYOK is allowed on Free with limited features only (no Manan tutor prompt or agent tools) | yes |
| 24.7 | Confirm 14-day no-card trial (500 credits) | yes |
| 24.8 | Confirm hosted-first + narrow offline | yes |
| 24.9 | Confirm no school accounts in v2 | yes |
| 24.10 | Confirm no native app in v2 | yes |
| 24.11 | Confirm AI notes are own words, no NESA text | yes |
| 24.12 | Confirm design direction Deep Indigo (light-only) | yes |
| 24.13 | Confirm landing page structure and copy | yes |
| 24.14 | Confirm age gate/guardian consent | yes |
| 24.15 | Confirm no dark patterns | yes |
| 24.16 | Confirm storage quota | yes |
| 24.17 | Confirm marking calibration gate | yes |
| 24.18 | Confirm no runtime MCP | yes |
| 24.19 | Confirm build-time tool inventory | yes |
| 24.20 | Confirm landing image/video generation, produced last (Remotion optional; no generative video without extra approval) | yes |
| 24.21 | Confirm NESA syllabus/curriculum work and video generation are deferred to the last workstream | yes |
| 24.22 | Confirm the selected reel-study motion, interaction and anti-tell brief in §18.10 | yes |

---

## 25 · Appendices

### 25.1 · Evidence sources

See `docs/research/manan-v2-evidence.md`.

### 25.2 · Curriculum matrix

Covered in §6; full research detail is in `docs/research/manan-v2-evidence.md#competitors` (where the cohort and competitor gaps were researched).

### 25.3 · Pricing economics

See `docs/research/manan-v2-evidence.md#pricing`.

### 25.4 · Competitor matrix

See `docs/research/manan-v2-evidence.md#competitors`.

### 25.5 · Tool inventory

See `docs/research/manan-v2-evidence.md#tools`.

### 25.6 · Architecture decisions

Covered in §16 and §14; full research detail is in `EVIDENCE.md` §3.

### 25.7 · Data model

Covered in §15; full research detail is in `EVIDENCE.md` §2–3.

### 25.8 · Build plan

Covered in §21 and §29.

---

## 26 · User journeys

| # | Journey | Start | End | Success condition |
| ---: | --- | --- | --- | --- |
| J1 | First run | Sign up | Today | Account created, cohort and courses set, credits visible |
| J2 | Cancel at step 1 | Sign up | No writes | Nothing written |
| J3 | PDF source | Upload a PDF | Source in library | Parsed, stored, searchable |
| J4 | URL source | Paste URL | Source in library | Safe fetch, no private address |
| J5 | Note | Create a note | Note saved | Autosave + revision |
| J6 | Review | Start review | Session summary | Grades saved, no data loss |
| J7 | Self-mark | Answer question | Marked answer | Same record shape as AI |
| J8 | AI mark | Answer question | Marked answer | Estimate label, rubric, quoted answer |
| J9 | Exam reload | Start exam | Reload-safe | Timer intact |
| J10 | Tutor modes | Start tutor | Grounded/Socratic | Correct mode, citations |
| J11 | Export/restore | Export | Import | Whole DB restored |
| J12 | Offline day | Go offline | Study works | Read cache, review outbox |
| J13 | Theme | Change theme | Applies | Persisted |
| J14 | Delete all | Delete | Everything removed | Cascade |
| J15 | Agent tool | Ask agent to make cards | Cards created | Server-side tool, no destructive action |
| J16 | Top-up | Buy A$5 | Credits added | Ledger + receipt |
| J17 | Plan move | Move block | No due date change | Scheduler untouched |
| J18 | Insights | Open insights | Metrics visible | Chart + table fallback |

### 26.1 · Requirement traceability matrix

| Requirement | Journey | Verification |
| --- | --- | --- |
| TODAY-* | J1 | E2E |
| COURSES-* | J1 | E2E |
| LIBRARY-* | J3, J4, J5 | E2E |
| REVIEW-* | J6 | E2E |
| PRAC-* | J7, J8 | E2E |
| EXAM-* | J9 | E2E |
| AGENT-* | J15 | E2E |
| CREDITS-* | J16 | E2E |
| PLAN-* | J17 | E2E |
| INSIGHTS-* | J18 | E2E |
| SET-* | J13, J14 | E2E |
| LEGAL-* | J1 | review |
| PRIVACY-* | J1 | review |

### 26.2 · Definition of done

- All P0 requirements pass acceptance.
- Typecheck, lint, tests, build, contrast, fonts pass.
- Playwright journeys pass.
- Production E2E passes.
- RLS tests pass.
- Stripe webhook signature/idempotency tests pass.
- No key in bundle/log/export.
- No NESA text.
- No raw model text in logs.
- Accessibility axe zero serious/critical.
- Performance budgets met.
- Docs match reality.
- Owner approval recorded.

---

## 27 · Tooling and governance

### 27.1 · Required skills

- design-taste-frontend
- frontend-design
- design-engineering
- motion-ui
- accessibility-engineering
- webapp-testing
- performance-optimization
- security-guidance
- supabase / supabase-postgres-best-practices
- offline-first-pwa
- ai-security-verification
- code-review-security
- api-security-review
- secrets-scan
- playwright-cli
- docs-lookup
- gstack
- pstack
- mattpocock skills
- LLM wiki / context memory

### 27.2 · Required MCPs

- Better Design (may be quota-limited)
- Playwright / browser
- Context7
- shadcn — retired (see §23)
- generate_image (optional stills; only if approved)
- Remotion local CLI/project (not an MCP; optional video, last)
- gstack
- pstack
- prompteneering
- UTCP

### 27.3 · Rules

- Build-time only. No runtime MCP dependency.
- No code edits until owner approves.
- One writer per file.
- Every claim is verified by running a check.
- No invented APIs, commands, results, file paths, test results, deployment state.
- No secret in source, logs, errors, bundles, fixtures, or commits.
- No unrelated files changed.
- Use worktrees and subagents only where independent.
- Every AI change gets a calibration rerun.
- Every RLS change gets a pgTAP test.
- Every Stripe change gets a webhook test.
- Every UI change gets axe + keyboard + zoom + contrast + reduced-motion.
- No code committed, pushed, deployed, or spent without explicit owner approval.

### 27.4 · Standards

- Australian English.
- A$ currency.
- WCAG 2.2 AA.
- 44px touch targets.
- Tabular numerals.
- No praise, no exclamation marks, no gamification.
- Marks always labelled estimate.
- No third-party analytics.
- No NESA text.
- No dark patterns.
- No invented metrics.
- No em-dash overuse or “it’s not X, it’s Y” copy in user-facing text.
- No checkmark bullets, coloured left-stripe callouts, sparkle AI icons or decorative card hover-lift.
- No fake urgency, no mixed warm/cool grey drift, no untinted black shadows.
- No claims we cannot prove.

---

## 28 · Document set

| File | Purpose |
| --- | --- |
| `docs/plans/manan-v2/SPEC.md` | This SPEC. Source of truth. |
| `docs/plans/manan-v2/SUMMARY.html` | Compact visual summary for review. |
| `docs/research/manan-v2-evidence.md` | Research sources and evidence. |
| `docs/plans/manan-v2/ARCHITECTURE.md` | Technical architecture. |
| `docs/plans/manan-v2/DATA_MODEL.md` | Postgres data model. |
| `docs/plans/manan-v2/CURRICULUM.md` | Course/syllabus/cohort matrix. |
| `docs/plans/manan-v2/PLAN.md` | Build plan. |
| `docs/plans/manan-v2/DECISIONS.md` | Decision log. |
| `docs/plans/manan-v2/TEST_PLAN.md` | Test plan. |
| `docs/plans/manan-v2/PRIVACY.md` | Privacy/children code posture. |
| `docs/plans/manan-v2/LANDING.md` | Landing page blueprint. |

- The v2 docs are created **after** owner approval.
- The v1 docs are history, not authority.

---

## 29 · Overnight build plan

### 29.1 · Workstreams

| # | Workstream | Owner | Files | Gate |
| --- | --- | --- | --- | --- |
| 1 | Foundation / schema | lead + build agent | supabase migrations, src/lib/database | supabase test db green |
| 2 | Landing page | design agent | src/app/(marketing) | LCP/INP/CLS budgets, axe |
| 3 | Auth + session | lead | src/app/(auth), src/lib/auth | E2E signup |
| 4 | Core surfaces | lead + general | src/app/(workspace) | E2E |
| 5 | AI gateway | lead | src/app/api/ai | stream + credits tests |
| 6 | Agent tools | lead | src/features/agent/services | tool audit test |
| 7 | Billing | lead | src/app/api/stripe | webhook tests |
| 8 | Review/Practice/Exams | general | src/app/(workspace)/review/practice/exams | E2E |
| 9 | Plan/Insights | general | src/app/(workspace)/plan/insights | E2E |
| 10 | Settings/Billing UI | general | src/app/(workspace)/settings | E2E |
| 11 | Design system | design agent | src/app/globals.css, src/components/ui | contrast + fonts |
| 12 | PWA/offline | lead | public/sw.js, src/lib/offline | offline E2E |
| 13 | QA | lead | tests | all gates |
| 14 | Docs | lead | docs/plans/manan-v2 | docs accurate |
| 15 | NESA syllabus/curriculum research + verification — **last** | lead | docs/plans/manan-v2/CURRICULUM.md, supabase seeds | official-source verification; tests; starts only after row 13 passes |
| 16 | Remotion landing video + generated media — **last, optional** | design agent | my-video/ → rendered assets in public/ | size/LCP/INP/CLS budgets; starts only after row 13 passes |

### 29.2 · Overnight schedule

1. **Hour 0–1:** Foundation (schema, tokens, auth skeleton, routing move, static landing skeleton; v1 catalogue as interim).
2. **Hour 1–3:** Landing page (static) + core surfaces.
3. **Hour 3–6:** Study loop (Review/Practice/Exams).
4. **Hour 6–8:** Agent tools + billing.
5. **Hour 8–10:** Plan/Insights/Settings.
6. **Hour 10–12:** Hardening (a11y/perf/security/tests).
7. **Hour 12–14:** Docs + summary HTML + review.
8. **Last, only after all gates pass:** NESA syllabus research/verification and Remotion landing video/generated media.

### 29.3 · Parallelisation rules

- Use worktrees.
- One writer per file.
- No overlapping edits.
- Verify every claim.
- Tests after each phase.
- No commit/push/deploy without explicit approval.
- No production deployment unless asked.
- Never bypass safety.

### 29.4 · Owner approval

- After SPEC + summary HTML, the owner approves or changes things.
- Then overnight build begins.
- No code before approval.

---

## 30 · Why this is a good deal for students

- Real value from day one.
- Honest pricing and visible credits.
- Clear upgrade path.
- Real free tier.
- No dark patterns.
- No NESA text.
- No surprises.

---

## 31 · Why this is a good deal for the owner

- Real revenue potential.
- Clear unit economics.
- Defensible content policy.
- Legal and privacy posture designed for minors.
- Strong engineering quality.
- Build-time tools make the build faster, not riskier.
- No runtime vendor lock beyond Supabase/Vercel/Stripe/AI provider.

---

### 31.1 · What happens next

1. Owner reviews this SPEC and the summary HTML.
2. Owner approves or requests changes.
3. Once approved, the build begins overnight with the plan in §29.
4. Nothing is coded before approval.
5. After the build, the owner reviews the app and the docs.

---

## 32 · Owner thoughts → SPEC map

This table makes sure nothing from the owner's original direction is lost.

| Owner thought | Where it is handled |
| --- | --- |
| Organise the entire codebase with proper structure and folder hygiene | §21 Phase 0, §28 document set, and the existing reuse map in `EVIDENCE.md`; v2 implementation will define `features/` boundaries and one-writer-per-file rules. |
| AI should use/create its own notes from library files | §14 Agent tools, §7 Library, §6 Syllabus content, §1.1 thesis. |
| AI should prepare students for later HSC and official HSC style | §6 cohort resolver, §14 prompt system, §9 Practice, §1.1 thesis. |
| AI should research syllabuses online; use older syllabus where needed | §6.5 AI syllabus research, §6.2 versioned seed, §6.3 cohort resolver, §2.1 evidence. |
| Active syllabus for current HSC cohort; cohort-specific for others | §6.3 cohort resolver, §6.8 shared-document rule, §8.2 cohort rules. |
| AI-first product with only 2–3 basic non-AI features | §3.1 product principles, §1.3 what changes, §17.1 free tier; free manual notes/review/catalogue, AI is the spine. |
| Persistent on-screen agent / universal home chatbox | §4.4 agent surface rules, §4.5 navigation, §5 Today, §14 Agent system. |
| Agent can add notes, cards, practice, everything | §14.4 agent tools table, §14.5 safety, §4.4 surfaces. |
| Subscription version and credits | §17 Monetisation, §14.6 Credits, §11 Plan, §13 Settings. |
| Particle-1 on DeepSeek V4.1 Flash, cheap/fast; only these two models | §14.1 model strategy (DeepSeek orchestrator; Particle-1 agent tools/bulk; no Opus), §2.2 verified facts, `EVIDENCE.md` model pricing. |
| System prompt turns API assistant into tutor/Socratic teacher with personality; BYOK does not get it | §14.3 prompt system, §14.7 BYOK limits, §3.1 product principles, §1.1 thesis. |
| Research best cheap model for medium reasoning, fast response, heavy traffic | §14.1 model strategy, §2.2, `EVIDENCE.md` model table. |
| Complete UI redesign, new sidebar structure | §18 design system, §4.5 navigation. |
| Liquid glass in some aspects | §18.2 glass rules, §18.1 art direction. |
| Heavy animations | §18.4 motion, §19.3 scroll architecture, `EVIDENCE.md` design dossier. |
| Real public landing page for signed-out users | §4.1 public site, §19 landing page, §1.3 what changes. |
| Account required for Manan | §4.2 auth, §1.3 what changes, §3.2 invariants. |
| 80% animations/videos/subject examples | §19 landing page, §19.3 scroll architecture, §19.4 assets. |
| Click Biology/Chemistry/Physics/Maths/English/Business/Economics/Software/Enterprise and see demos | §19.1 subject selector, §25.4 competitor dossier, `EVIDENCE.md` subject-stuck map. |
| Show where students actually get stuck; relatable examples | §1.1 thesis, §19.1, §25.4, `EVIDENCE.md` §3.1. |
| Software Engineering examples: explanations/fixes, code/architecture/system design | `EVIDENCE.md` competitor gap table, §19.1, §25.4; subject demos in landing. |
| Smooth connecting animations like Apple | §19.3 scroll architecture, §18.4 motion, `EVIDENCE.md` design dossier. |
| Research competitor sites and find gaps | §2.1, §1.2, `EVIDENCE.md` competitor dossier. |
| Libraries React Bits, Watermelon UI, Kokonut UI, Apache ECharts, Anime.js | §18.5 libraries, §18.4 motion, `EVIDENCE.md` design dossier. |
| Richer darker/lighter colours that complement | §18.1 Deep Indigo (selected from mockups), §18.2 tokens, `EVIDENCE.md` palette. |
| Heavy visual elements and pictures throughout | §18.7 imagery, §19.4 assets, §18.6 icons. |
| Features should talk to each other | §1.1 thesis, §14.4 tools, §17.6 conversion flows, §26 journeys, §1.1 study loop. |
| Agent starts a timed test and recommends next actions | §14.4 agent tools, §10 exams, §17.6 conversion flows, §1.1 thesis. |
| Burn free credits faster to push paid plan | §14.6 credits, §17.2 credit math, §17.5 nudges (ethical), §3.1 no dark patterns. |
| BYOK reminders / 10-second reminders; BYOK limited so it is not full app access | §14.7 BYOK limits, §17.1 plans, §17.5 nudges, §3.1 no dark patterns, §3.2 INV-10; no unblockable reminders. |
| Compare model to Opus; $50 usable credits claim | **Opus removed**; only DeepSeek Flash + Particle-1. §17.2 credit math, §17.3 pricing strategy; no misleading claims or cross-model price comparisons. |
| Proven methods to encourage purchase | §17.6 conversion flows, §17.5 nudges, `EVIDENCE.md` payments dossier; no dark patterns. |
| Course/syllabus material free via text files | §6 curriculum, §17.1 free tier, §7 text notes. |
| Upload any files premium; one upload/month, 5MB | §7.4 sources, §17.1 free tier, §17.2 quota. |
| Text limit ~3,000 characters | §7.4 sources, §17.1 free tier, §14.6 credits. |
| Credits: A$5 AUD of payment as AI usage, heavy benchmark around two weeks, not lasting too long | §14.6 credits, §17.1 plans (100 credits/A$; Pro 2,000/month), §17.2 credit math (A$5 AUD/25% ceiling; heavy day ≈169 credits and ~A$0.35–0.40; ~12–14 days). |
| Top-up packs A$1/5/10/20/50/100; never expire | §17.1 plans (100/500/1,000/2,000/5,000/10,000), §17.2 credit math, §14.6 credits. |
| Credits never expire on website | §17.2, §17.7, §3.2 invariants. |
| Keep everything NESA related and video generation till last | §14.1 two-model rule, §19.4 Remotion/video last, §21.5 Phase 4 last, §29 rows 15–16 and schedule step 8, §24.21. |
| Reels: audit each effect against Manan; select only applicable patterns, skip the rest | §18.10 selected/skip audit (book flip, constrained liquid glass, optional landing pour; animation rules, three link/button motions; 30-tell and 17-polish checklists), §24.22. |
| Make app high quality, exhaustive, fast, scalable | §18, §20, §21, §22; `EVIDENCE.md` architecture dossier. |
| Research every step / fan out subagents | §2 evidence base, §23 tool inventory, §27 governance, `EVIDENCE.md`. |
| No coding before approval | §0 document control, §31.1, `README.md`; no code touched. |

## 33 · Target repository structure

The owner asked for codebase hygiene first. The v2 structure is feature-first, thin routes, pure domain logic and one database boundary.

```text
src/app/
  (marketing)/
    page.tsx                 public landing
    pricing/page.tsx
    subjects/[slug]/page.tsx
    legal/{terms,privacy,ai,refunds,acceptable-use}/page.tsx
    help/page.tsx
  (auth)/
    sign-in, sign-up, forgot-password, reset-password, verify-email
    auth/callback/route.ts
  (workspace)/
    layout.tsx
    today/page.tsx
    courses/page.tsx
    courses/[courseId]/page.tsx
    library/page.tsx
    library/[sourceId]/page.tsx
    library/note/[noteId]/page.tsx
    review/page.tsx
    practice/page.tsx
    practice/[sessionId]/page.tsx
    exams/page.tsx
    exams/[attemptId]/page.tsx
    agent/page.tsx
    plan/page.tsx
    insights/page.tsx
    settings/page.tsx
    billing/page.tsx
    account/page.tsx
    welcome/page.tsx
    _components/            route-local components only
  api/
    ai/chat/route.ts
    ai/tools/route.ts
    ai/confirm/route.ts
    uploads/sign/route.ts
    uploads/complete/route.ts
    stripe/checkout/route.ts
    stripe/portal/route.ts
    stripe/webhook/route.ts
    account/export/route.ts
    account/delete/route.ts
    extract-url/route.ts
    health/route.ts
  offline/page.tsx
  global-error.tsx

src/components/
  ui/                       base-ui primitives, CVA, cn()
  layout/                   shell, sidebar, mobile nav, command palette shell
  editor/                   block editor, image block
  marketing/                landing sections, scroll scenes, motion primitives
  manan/                    toasts, shared small UI

features/
  today/ courses/ library/ review/ practice/ exams/
  agent/ plan/ insights/ settings/ billing/ onboarding/
  each: components, hooks, server actions, schemas, *.test.ts(x)

src/lib/
  auth/                     session helpers
  db/                       supabase clients + repositories + RLS helpers
  ai/                       gateway, prompts, models, schemas, providers
  agent/                    tools, confirmations, audit
  domain/                   pure domain logic
  curriculum/               catalogue, cohort resolver, seed
  library/                  blocks, search, pdf, images
  review/                   queue, session, undo
  fsrs/                     pinned scheduler + golden tests
  practice/                 marking, errors, prompts, session
  exams/                    paper, results, timer
  tutor/                    context, prompts, thread
  plan/                     fit, forecast, generator
  insights/                 metrics
  billing/                  credits, ledger, stripe helpers
  security/                 ip, safe fetch, csrf, redirect, sanitize
  offline/                  cache, outbox, sw helpers
  local/                    cache/outbox Dexie only
  utils.ts, dates.ts, ids.ts, clock.ts, motion.ts

supabase/
  migrations/               SQL migrations, one writer
  seed/                     catalogue/syllabus seed
  tests/                    pgTAP RLS tests
  functions/                only if later needed

public/
  icons/ images/ manifest.json sw.js

tests/
  fixtures/                 versioned contracts
  marking/                  calibration corpus
  e2e/                      Playwright journeys
  agents/                   agent/tool eval fixtures

docs/plans/manan-v2/
  README.md SPEC.md SUMMARY.html EVIDENCE.md ...
```

Rules:
- Route files are thin; business logic lives in `features/` or `src/lib/`.
- `src/lib/` never imports React.
- `src/components/ui/` are primitives only.
- `src/app/(workspace)/AGENTS.md` points to v2 docs, not old NoNotes docs.
- One writer per file; no parallel edits to the same module.
- No `src/lib/database/manan` Dexie domain tables remain in v2.
- Existing pure modules can be moved into the new structure without changing their logic.
- No new dependency without a decision entry and licence check.
- `src/app/globals.css` is the only token source.

---

<!-- END OF SPEC -->
