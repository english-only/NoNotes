# Manan — मनन

**Learn. Reflect. Master.**

Manan is a hosted-first, AI-assisted study workspace for the NSW Higher School
Certificate. It brings courses and cohort-resolved syllabus documents, notes
and sources, FSRS review, practice marking, timed papers, an always-available
agent, a study plan and honest evidence into one workspace.

The v2 build uses a deep indigo, light-only palette and is designed around a
hosted stack (Vercel in Sydney + Supabase in Sydney + Stripe AU). When hosted
credentials are absent, the repository runs in a clearly labelled **local demo
mode** backed by IndexedDB so the app and tests work without secrets. No hosted
or live provider call is faked.

## What it does

- **Marketing site** — landing page with the approved hero copy, real workspace
  preview, subject demos, continuity scenes, compliance/privacy sections,
  pricing, FAQ, legal drafts, help centre and static help guides, install helper,
  sitemap, robots and Open Graph image.
- **Auth** — Supabase email/password, magic link and Google OAuth adapters,
  age gate and guardian-consent validation for under-16s, password reset,
  email verification and an honest demo-mode path when Supabase is unconfigured.
- **Today** — briefing, exam countdown, day proposal from goal/due work, one
  next action with a reason, material pane (Note/Sources/Questions/Syllabus),
  done-today counts and the persistent agent drawer.
- **Courses** — 24 HSC course identities, 23 selectable, 30 seeded syllabus
  versions (interim v1 own-words catalogue), cohort resolver, revision coverage
  and syllabus completion.
- **Library** — pasted text, Markdown, PDF (on-device parse) and URL sources;
  block note editor with autosave, revisions, image downscale and “Make a card”.
  Hosted uploads use signed URLs, a private bucket, Pro quota checks and
  magic-byte verification.
- **Review** — FSRS 5.4.1 pinned parameters, keyboard-first, undo, leech prompt,
  resumable sessions and time-studied accounting.
- **Practice** — MC, short-answer and extended-response questions; streaming
  generation; rubric marking with quoted evidence and a closed six-kind error
  mix; self-marking with the same record shape and an additive override trail.
- **Exams** — paper import, timed attempt computed from `startedAt` + duration,
  reload-safe auto-submit, one submission, section timing, results and
  comparison. AI is refused during an open timed attempt.
- **Agent** — persistent desktop drawer (resizable 360–560 px) and mobile bottom
  sheet (`⌘J`/`Ctrl+J`), streaming with Stop, context chip, credit estimate and
  receipts, plus a focused `/agent` thread. Hosted credits unlock the agent;
  BYO key is intentionally limited to basic chat and single-item basic marking.
- **Plan & Insights** — week grid, 14-day forecast, fit and spread; exactly 13
  metrics with window/denominator, “not enough data yet” states, table
  fallbacks, JSON export and lazy Apache ECharts on metric detail.
- **Billing & credits** — Free (30 credits/month), Pro (A$20/month or A$199/year,
  2,000 credits/month), top-ups (100 credits per A$1, never expire), 14-day
  no-card trial (500 credits). Stripe Checkout, Billing Portal and signed,
  idempotent webhooks with paid/AUD/amount validation.
- **Account & privacy** — export, typed-confirmation deletion, hosted private
  storage, Sydney hosting posture, no third-party analytics, no sale or training
  on student data. Optional Turnstile CAPTCHA wiring and a server-side
  `before_user_created` Auth hook enforce age/guardian consent and block
  disposable email domains.
- **Hosted durability & data facade** — durable Postgres credit-ledger RPCs,
  Stripe webhook persistence, AI run/idempotency/rate-limit RPCs, hosted
  workspace repository layer with row mappers, and an IndexedDB offline review
  outbox that replays ratings idempotently through
  `apply_review_log_idempotent`; the repository facade routes workspace reads,
  writes, undo, exams store, plan store and review source lookup through hosted
  repositories when Supabase is configured and signed in, with local Dexie
  fallback only in demo mode.
- **PWA** — installable shell, public-only service-worker caching (never
  authenticated HTML/RSC/API), manifest shortcuts and screenshots, offline
  fallback page and update notice.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js **16.4.6** (App Router), React **19.2.8**, TypeScript strict |
| Styling | Tailwind CSS v4, `@base-ui/react`, `class-variance-authority` |
| Motion | `framer-motion` v13 in-app; CSS motion tokens in `app/globals.css`; catalogue in `lib/motion.ts` |
| Local/demo data | Dexie 4 / IndexedDB (`lib/db/manan/**`) |
| Hosted data & auth | Supabase (`@supabase/supabase-js`, `@supabase/ssr`), SQL migration with RLS (`supabase/migrations/0001_init.sql`) |
| Payments | Stripe Checkout + Billing Portal + signed webhooks (`stripe` v23) |
| AI | Hosted gateway with DeepSeek V4.1 Flash + Particle-1 only; BYO key client-direct (OpenAI-compatible/Gemini) with limited policy and PBKDF2/AES-GCM vault |
| Charts | Lazy Apache ECharts on Insights metric detail; hand-built SVG + tables elsewhere |
| Scheduling | `ts-fsrs` 5.4.1, fixed parameters, injected clock |
| PDF | `pdfjs-dist`, parsed on device |
| Validation | `zod` v4 |
| Tests | Vitest + Testing Library + `fake-indexeddb`; Playwright |

## Repository layout

The full map, including plans, research, database docs and archives, is in
[`docs/README.md`](docs/README.md).

| Path | What lives there |
| --- | --- |
| `app/(marketing)/**` | Public landing, pricing, subjects, legal drafts, help + guides, install, OG/sitemap/robots |
| `app/(auth)/**`, `app/auth/**` | Sign-in/up/reset/verify pages and PKCE/OTP callback |
| `app/(workspace)/**` | Workspace shell, Today, Courses, Library, Review, Practice, Exams, Agent, Plan, Insights, Settings, Billing, Account, Welcome |
| `app/api/**` | AI stream/tools/confirm, Stripe checkout/portal/webhook, account export/delete, uploads sign/complete, SSRF-safe URL extraction, health |
| `components/` | UI primitives, layout, agent drawer, marketing sections, editor, search |
| `lib/` | Auth, billing, AI gateway/BYOK, agent tools, curriculum, domain logic, repositories, security, storage |
| `supabase/` | Migration, pgTAP RLS tests, config, seed |
| `tests/` | Playwright journeys, shared fixtures, marking calibration corpus |
| `docs/plans/manan-v2/` | Approved SPEC, summary, architecture, data model, curriculum, decision log, privacy, landing, test plan, build state |

## Run it

Node **22** is the supported runtime (`>=22 <23`).

```bash
npm ci
npm run dev            # http://localhost:3000
```

With no environment variables, the app starts in **local demo mode**:
- study data uses IndexedDB (`manan` database) and the demo balance is shown as
  a clearly labelled local demo balance, not a purchase;
- the AI gateway returns an honest `provider_not_configured` response and never
  fabricates a model reply;
- Stripe checkout/portal/webhooks return `503 billing_not_configured` and never
  mint credits;
- hosted account export/delete routes fail closed; the Account page offers a
  local JSON export and local delete confirmation instead.

Start from `/welcome` or `/today`. In local mode, the only server route that
handles your study material is `/api/extract-url` (SSRF-hardened URL-to-text
extraction), which stores nothing. AI and billing routes exist but report that
they are not configured rather than inventing a response.

### Hosted configuration

All variables are optional in local/demo mode and live only in the deployment's
server/secret store. Names are grouped in [`.env.example`](.env.example) (empty
values, never commit real keys):

- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` (server-only).
- **Stripe:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_ANNUAL`,
  `STRIPE_PRICE_TOPUP_1/5/10/20/50/100`.
- **Hosted AI (server-only):** `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`,
  `DEEPSEEK_MODEL`, `PARTICLE_API_KEY`, `PARTICLE_BASE_URL`, `PARTICLE_MODEL`.
- **Other:** `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`,
  `EXTRACT_URL_ENABLED`, optional `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (CAPTCHA
  widget; Supabase captcha must also be enabled in the hosted project).

`vercel.json` pins functions to `syd1`. Supabase should be created in Sydney
(`ap-southeast-2`). Apply `supabase/migrations/0001_init.sql` only to a
development/staging/production project with owner approval; never push from a
preview deployment.

## Commands

```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage   # ratchet: lines 55, functions 47, branches 47, statements 54
npm run test:e2e        # Chromium + Firefox + WebKit; dev server
npm run test:e2e:webkit # WebKit in the Playwright Noble Docker image (host WebKit libs not required)
npm run test:e2e:prod   # build + next start; production security/worker checks
npm run build           # also runs postbuild to generate public/sw.js
npm run check:contrast
npm run check:fonts
npm run test:marking    # live calibration; needs DEEPSEEK_API_KEY (unrun without it)
npm run test:rls        # Postgres 16 + pgTAP in Docker; migrations + 159 assertions
```

## Design

**Deep Indigo**, light-only. No dark theme ships in v2.

| Role | Token |
| --- | --- |
| Canvas | `#FAF7F0` |
| Surface | `#FFFDF8` |
| Ink | `#191827` |
| Accent | `#1F1D52` |
| Accent wash | `#E7E4F5` |
| Copper attention | `#96572C` |
| Border | `#E4DBCB` |

Typography: Fraunces for display, Public Sans for interface, JetBrains Mono for
numbers/code, Tiro Devanagari Hindi for the wordmark. All fonts are self-hosted
OFL files under `app/fonts/` with a 220 KiB budget.

Motion follows the approved reel-study checklist: book/page flip, constrained
liquid glass, optional landing ink/pour, 0.97 scale entrances, press feedback,
error shake, directional steppers and transform-only transitions; noisy
effects such as shatter, silk, flashlight and cursor trails are deliberately
skipped. Reduced motion disables entrances and scroll effects.

## Data, privacy and security

- Local/demo study data lives in IndexedDB (`manan`). A `nonotes` database is
  never opened, read or migrated. Hosted mode uses Supabase with RLS on all 37
  tables, same-owner parent checks and an append-only credit ledger.
- Export is one JSON file; bad imports change nothing. Provider keys never
  enter exports, logs, URLs or analytics. Remembered BYO keys are device-bound:
  PBKDF2-SHA-256 (210,000 iterations) + AES-GCM-256 with a random salt/IV;
  Gemini keys travel in the `x-goog-api-key` header, never the URL.
- AI marks are labelled estimates in the UI and stored data. Raw model output
  can be stored for audit and deleted by the user; logs carry token/cost/latency
  data, not prompts or outputs.
- Agent tool calls are allowlisted (21 tools, no arbitrary `fetch_url`),
  zod-validated, budgeted (8 iterations / 20k tokens / 60s), CSRF-protected,
  credit-gated, audited by args hash and require one-time confirmation tokens for
  high-risk actions.
- URL import uses `/api/extract-url`: http/https only, standard ports, private/
  metadata address refusal, re-validation on redirects, size/time caps, no
  caching or credential forwarding.
- No third-party analytics or trackers are included.

## Verification

Latest run on 17 December 2026 (full details and open items in
[`docs/plans/manan-v2/BUILD-STATE.md`](docs/plans/manan-v2/BUILD-STATE.md)):

- `npm run typecheck` — pass (exit 0)
- `npm run lint` — pass (exit 0)
- `npm test` — **142 test files, 1073 tests passed**
- `npm run test:coverage` — pass; lines 67.15%, functions 59.86%, branches 56.78%, statements 65.36%
- `npm run check:contrast` — all pairings meet target
- `npm run check:fonts` — 106,772 B / 225,280 B budget
- `npm run build` — pass; 67 generated pages; service worker generated (125 precache assets in the latest measured build)
- `npm run test:rls` — **222/222 pgTAP assertions pass** in Docker Postgres 16 (63 atomic-writes + 27 auth-hook + 132 RLS/runtime)
- `npm run test:e2e:prod` — 4/4 pass
- `npm run test:e2e` on Chromium + Firefox — **69 passed, 1 skipped** (evidence spec is Chromium-only)
- `npm run test:e2e:webkit` — **34 passed, 1 skipped** in the Playwright Noble Docker image
- `supabase test db` — **unrun** (Supabase CLI unavailable); equivalent SQL verified via `npm run test:rls`
- `npm run test:marking` — **unrun** (no provider key); 24-question harness and synthetic scoring self-test pass

Independent QA, security and performance audits were run during the build and
their outcomes are recorded in `BUILD-STATE.md`, including open items.

## Limits in this build

- **Hosted cutover residual gaps:** the facade routes workspace reads, writes,
  undo, exam/plan stores, review source lookup, hosted note-image blobs and
  `saveAiRawResponse` through hosted paths when configured; hosted account
  export includes media base64, hosted import and study-content delete-all
  routes exist, and note save/revisions, source+chunks, course delete,
  answer override and undo use atomic SQL RPCs. Residual: hosted import/replace
  is not a single cross-storage transaction (cleanup is best-effort), media
  upload remains sign + PUT + complete, local demo helpers remain for offline
  mode, and no live Supabase smoke test has been run.
- **External services are unverified live:** no Supabase, Stripe, AI provider or
  CAPTCHA call was made from this environment; hosted code, durable RPC adapters
  and the local SQL/RLS behaviour are covered by mocked tests plus local
  Postgres/pgTAP runs. Agent tool handlers still use demo adapters behind the
  allowlist; live marking calibration needs `DEEPSEEK_API_KEY`.
- **Pre-launch auth hardening:** the `before_user_created` hook and optional
  Turnstile wiring exist and pass local tests, but a hosted Supabase project
  must enable them; CAPTCHA keys, SMTP and server-side sign-up/reset rate limits
  are still hosted configuration work.
- **Performance budgets:** every workspace route now meets the 260 KiB initial-JS
  target (`/today` **253.9 KiB**, `/settings` 259.6, `/insights` 251.8, `/plan`
  254.7, `/exams` 245.8, `/practice` 250.2, `/review` 248.6, `/courses` 244.2,
  `/library` 246.1, `/agent` 242.5, `/billing` 245.1, `/account` 249.5 gzip).
  Landing is **152.8 KiB** gzip, still above the 120 KiB target because the
  Next/React shared runtime alone is ~128.7 KiB — an owner decision is needed on
  the framework-baseline budget. Named ECharts imports cut lazy metric-detail
  session JS from ~708.5 KiB to ~493.5 KiB script gzip; PDF/first-token timings
  and field RUM remain unrun. See BUILD-STATE.
- **Phase 4 not started:** NESA syllabus research/expansion and final
  curriculum seed are deferred last; the interim v1 own-words catalogue ships.
  No NESA text is copied. The optional Remotion landing video is not generated.
- Legal pages are drafts pending lawyer review; support contact is pre-launch.
- AI features need hosted credits or a limited BYO key; AI marks are estimates.
- No dark mode, no accounts/sync in local demo, no school/teacher accounts.
- The marking calibration harness exists, but the live ≥80% gate is unrun
  without a provider key.

## Licensing

Code and words are the repository owner's. NESA syllabus and paper text is all
rights reserved and is not redistributed. Fonts are SIL Open Font License; their
licences ship in `app/fonts/`.
