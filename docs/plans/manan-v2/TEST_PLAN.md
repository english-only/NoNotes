# Manan v2 — Test Plan

**Status:** build integrated, owner review pending (17 December 2026). This document defines layers, gates and evidence rules plus the current verification state. Full command outputs belong in `BUILD-STATE.md` and the final report.  
**Authority:** `SPEC.md` §20, §26.2, §27; `DECISIONS.md`; project `AGENTS.md`.

> **Evidence rule.** Never claim a test, build, screenshot, browser check, RLS suite or deployment passed unless it was executed and its output inspected. If a check needs external services (Supabase CLI/Docker, Stripe, live AI providers, browser binaries) and was not executed, report it as **unrun** and give the exact command. "Should work" is not evidence.

---

## 1 · Test layers L1–L11

| Layer | Name | Tool / location | Covers |
| --- | --- | --- | --- |
| **L1** | Domain unit | Vitest, colocated `lib/**/*.test.ts` | Pure rules: FSRS 5.4.1 golden-pinned with injected clock; review queue; planning fit/forecast; exam timer clamp; marking schemas and error kinds; 13 metrics; time-studied rule; credit ledger balance/hold/settle/refund; cohort resolver; curriculum counts; BYOK policy; gateway model registry; prompt fencing; URL/CSRF/SSRF guards. |
| **L2** | Supabase data | pgTAP via `supabase test db`; Vitest data tests | Migrations; every table's RLS (anon denied, owner CRUD, stranger denied, row intact after denied write); same-owner parent checks; cascades and soft delete; append-only ledger; idempotency keys; shared-document progress isolation. `supabase/tests/rls_test.sql` now has 91 assertions; **unrun** (no pgTAP/Supabase CLI). Also Dexie repository/migration/cascade tests while `lib/db/manan` remains for local demo. |
| **L3** | Component | Vitest + Testing Library + jsdom, `app/**/_components/**/*.test.tsx`, `components/**/*.test.tsx` | Forms, dialogs, review flow, marking panel, agent drawer, billing/account/settings screens, state matrix (loading/empty/error/disabled/success/focus), accessible roles and labels. |
| **L4** | Design gate | Node scripts: `npm run check:contrast`, `npm run check:fonts` | Contrast pairs in `app/globals.css` (WCAG AA 4.5:1 text, 3:1 focus; light-only identity); fonts allow-list of four self-hosted families, OFL files present, 220 KiB budget, no `next/font/google`; manifest/viewport theme colour identity. |
| **L5** | Banned-content gate | Scripts/tests/grep/review | No NESA text or shipped syllabus PDFs; no provider key patterns or secrets in source/bundle/export/fixtures; no `nonotes` leaks in new code; no MCP/server tooling in bundle; no raw model text/PII in logs. |
| **L6** | Journey E2E | Playwright `tests/e2e/*.spec.ts`, Chromium/Firefox/WebKit | User journeys in §4 across 360 px and desktop, reloads, focus, reduced motion, empty/error states, console/network errors. |
| **L7** | Production E2E | Playwright `npm run test:e2e:prod` (`tests/e2e/production.spec.ts`) | Built worker, CSP nonce/headers, CSRF, service worker registration/caching, security headers, no dev-only behaviour. |
| **L8** | Accessibility | axe + keyboard + zoom + manual review | WCAG 2.2 AA; zero serious/critical axe findings; keyboard path for every action; 44 px targets; visible focus; 200% zoom; live regions; charts have table fallback; meaning never by colour/motion alone; reduced motion; no sideways scroll at 360 px. |
| **L9** | Performance | Scripted measurement + browser traces | Budgets in §6 on landing, Today and key routes; 5,000-card Today render; search timing; PDF extraction; first AI token. |
| **L10** | Marking calibration | Calibration corpus `tests/marking/` (Manan-written, no NESA text) | 24 questions; ≥80% of criterion marks within ±1 of reference; each question ≥50%. Rerun on every model or prompt change. |
| **L11** | Manual review | Owner/lead review | Visual quality against Deep Indigo and anti-tell checklist; copy rules; legal pages; privacy posture; 360 px real device/emulation; reduced motion; owner sign-off. |

---

## 2 · Exact repository commands

From `package.json`:

| Command | What it runs |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `eslint --config eslint.config.mjs app components lib` |
| `npm test` | `vitest run` |
| `npm run test:coverage` | `vitest run --coverage` with ratchet thresholds |
| `npm run test:e2e` | `playwright test` (Chromium, Firefox, WebKit; dev config) |
| `npm run test:e2e:prod` | `playwright test --config playwright.prod.config.ts` (build + `next start`) |
| `npm run test:marking` | `node scripts/marking/run-calibration.mjs` (live or `--recorded <path>`) |
| `npm run build` | `next build` with `postbuild` service worker generation |
| `npm run check:contrast` | `node scripts/checks/check-contrast.mjs` |
| `npm run check:fonts` | `node scripts/checks/check-fonts.mjs` |

External-service commands:

| Command / test | Requirement | If unavailable |
| --- | --- | --- |
| `supabase test db` | Supabase CLI + Docker/local stack; pgTAP tests in `supabase/tests/rls_test.sql` (91 assertions). | Report as unrun with this exact command (currently unrun: no pgTAP/Supabase CLI). |
| Live AI gateway tests | Server-only provider keys for DeepSeek V4.1 Flash and Particle-1. Unit tests mock `fetch`; never call a live provider in normal tests. | Report live call as unrun; mock tests are not live proof. |
| Live Stripe sandbox/webhook tests | Stripe test keys and Stripe CLI forwarding; contract tests use verified fixture events and mocked signatures. | Report live checkout/webhook as unrun. |
| Real browser install/offline drill and real assistive technology | Manual/Playwright browser session. | Report explicitly as unverified. |

Recommended order for a release candidate (do not pipe through a tool that hides exit status):

```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run check:contrast
npm run check:fonts
npm run build
npm run test:e2e
npm run test:e2e:prod
```

Coverage ratchet in `vitest.config.ts` over `lib/**` and `app/**/_components/**`: **lines 55, functions 47, branches 47, statements 54**. Never lower a threshold and never add a test ignore to get green.

### 2.1 Current gate and verification state (lead-recorded)

Full command outputs are recorded in `BUILD-STATE.md`. Summary of the integrated build's final gates:

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Clean |
| Full Vitest suite | 121 files / 873 tests passed |
| Coverage ratchet | Thresholds passed (lines 63.35, functions 54.91, branches 53.48, statements 61.79) |
| `npm run check:contrast`, `npm run check:fonts` | Pass |
| `npm run build` | Succeeded (67 generated pages, 100 precache entries; exact output in `BUILD-STATE.md`) |
| Production E2E (`test:e2e:prod`) | 4 passed |
| Dev E2E Chromium + Firefox | Passed (69 passed total across both; 1 skipped evidence on Firefox) |
| Dev E2E WebKit | **Unrun** — browser failed to launch on this host (missing libicu/libxml2/flite system libs), not app failures |
| `supabase test db` (pgTAP) | **Unrun** — no pgTAP/Supabase CLI |
| Live Supabase/Stripe/AI provider calls | **Unrun** — no credentials |
| Live marking calibration | **Unrun** — `DEEPSEEK_API_KEY` absent; harness self-test only |
| Real device/AT, legal review, field RUM, PDF 40-page, first-AI-token timings | **Unverified** |

Open verification items are tracked in `DECISIONS.md` §3 and `ARCHITECTURE.md` §12.

---

## 3 · What each gate protects

### 3.1 Product invariants

| Invariant (SPEC §3.2) | Test / gate |
| --- | --- |
| INV-01 learner owns data (export/import/delete) | L1/L3/L6 export round trip, delete-all cascade; L2 hard-delete service path |
| INV-02 no NESA text shipped | L5 banned-content check; L11 copy review; seed/summary length and wording tests |
| INV-03 AI marks labelled estimate | L1 marking schema requires estimate flag; L3 component label; L6 E2E |
| INV-04 FSRS 5.4.1 golden-pinned with injected clock | L1 golden tests; never update snapshots without reviewed decision |
| INV-05 no secret or provider key reaches client bundle | L5 bundle/secrets scan; build check; L7 headers |
| INV-06 credits never minted by user | L1 ledger tests; L2 grants/RLS; L6 top-up uses verified webhook fixture |
| INV-07 agent never silently changes due date, mark or plan block | L1 agent tool handlers; L6 plan move leaves cards untouched; confirmation token tests |
| INV-08 every AI answer names context scope | L1 prompt assembly; L3 context chip; L6 |
| INV-09 no third-party analytics | L5 dependency/script scan; L11 |
| INV-10 no unblocked credit nagging | L3/L8/L11 nudge rules (no modal during timed test, frequency caps, quiet hours) |
| INV-11 no full offline sync | L6 offline day: read cache + review outbox only; no offline course/card creation or AI |
| INV-12 no school/teacher accounts | L1/L3 role surface; scope review |
| INV-13 BYOK key never reaches server | L1 client-direct tests; L5 grep/export/database scan |
| INV-14 no runtime MCP dependency | L5 bundle scan; build with tool servers disconnected |

### 3.2 Security gates (SPEC §20.5)

Current automated suites live alongside the code: `lib/billing/{hosted-ledger,hosted-store,stripe,stripe-events}.test.ts`, `app/api/stripe/{checkout,portal,webhook}/route*.test.ts`, `lib/ai/{byok-client,byok-policy,gateway,manan-ai,manan-stream,models,server-prompts}.test.ts`, `lib/ai/manan-ai.browser.test.ts`, `app/api/ai/{chat,tools,confirm}/route*.test.ts`, `app/api/uploads/{sign,complete}/route.test.ts`, `lib/storage/uploads.test.ts`, `app/api/extract-url/*.test.ts`, `app/api/account/*.test.ts`, `app/api/health/route.test.ts`, `lib/security/**` and `lib/agent/**` tests. Independent audit artifacts from the build phase: `/tmp/opencode/security-audit.md`, `/tmp/opencode/qa-audit.md`, `/tmp/opencode/perf-audit.md`.

- RLS test suite for every table, same-owner parent checks and ledger append-only (L2; pgTAP written, **unrun**).
- Stripe webhook signature verification, strict validation (paid status, `aud` currency, canonical `amount_total`, metadata agreement), async-payment idempotency, replay/idempotency tests, hosted persistence path (route/lib tests pass; live sandbox **unrun**).
- Rate limits on auth, AI chat, tools, confirm, uploads and extract-url (route tests; extract-url limiter remains per-instance in-memory — production shared/proxy config open).
- Chat/tools hardening: CSRF, 1 MB chat cap, 64 KB tools/confirm caps, server-derived role from action, per-action token ceilings, balance > 0 (`402 insufficient_credits`) (route tests).
- Upload MIME/magic-byte validation on complete (downloads object, removes mismatch, records actual size), Pro-only signed URL scope, private bucket (route/lib tests; live Supabase Storage **unrun**).
- BYOK transport enforcement: daily caps (20 chat / 5 marking, UTC day), denied features throw before key/network, Gemini key in `x-goog-api-key` header, minimal BYOK prompt, device-bound PBKDF2 210k + AES-GCM vault (unit + browser tests).
- SSRF refusal: private IPv4/IPv6, link-local/metadata `169.254.169.254`, DNS change, redirect to private address, ports other than 80/443, credentials/cookies/Authorization forwarded, size/time caps, no cache, no URL/body/IP logs (L1 route tests).
- Prompt injection eval corpus: untrusted content fenced, instructions inside data not followed, tool allowlist, no arbitrary `fetch_url`, confirmation tokens with hosted durable hash store/TTL/one-time binding (L1/L5; live hosted tool services not wired).
- Secret leak checks: no key in bundle, logs, exports, fixtures or errors (L5).
- No PII in logs; no raw model text in logs (code review + tests). `ai_runs`/`ai_raw_responses` persistence not wired yet.
- CSP/CSRF/security headers verified in production E2E (L7).
- Age gate/guardian consent validation (L1/L3); server-side Supabase Auth hook, captcha and sign-up/reset server rate limits **not configured/tested** (open).

### 3.3 Design and motion gates

- `npm run check:contrast`: WCAG AA contrast pairs and palette identity; light-only palette.
- `npm run check:fonts`: four allowed families, self-hosted WOFF2 with OFL files, ≤220 KiB, no `next/font/google`.
- Browser checks at 360 px, 390 px, 1440 px and desktop: no horizontal page scroll, 44 px targets, focus rings visible, buttons do not wrap badly on one line at 360 px.
- Reduced-motion mode: entrances/exits disabled, landing scenes become a static storyboard with all copy visible and no pinning/scrub; no motion carries meaning alone.
- Keyboard checks: `⌘K`/`Ctrl+K` palette, `⌘J`/`Ctrl+J` agent drawer, `Esc` closes topmost layer only, review ratings 1–4, Space reveal, Enter submit, dialogs/menus focus trap and restore focus.
- Design review against SPEC §18.10 anti-tells: no pure white canvas, harsh gradients, sparkle AI icons, fake testimonials, fake urgency, checkmark bullets, coloured left stripes, black shadows, generic three-card rows or template typography.
- Charts: ECharts lazy-loaded on Insights only, never on landing; table fallback present; test theme not default palette.

---

## 4 · Journeys (SPEC §20.3 / §26)

| Journey | Start → end | Success condition | Primary layers |
| --- | --- | --- | --- |
| J1 First run / onboarding | Sign up → Today | Account/cohort/courses set, credits visible; age gate works; cancel at step 1 writes nothing | L3, L6 |
| J2 Cancel at step 1 | Sign up → no writes | No partial rows | L1, L2, L6 |
| J3 PDF source | Upload PDF → Library | Parsed on device, 3,000-char free excerpt or paid stored original, searchable; progress visible | L1, L3, L6 |
| J4 URL source | Paste URL → Library | SSRF-safe fetch, refusal cases, no private address | L1, L6 |
| J5 Note | Create note → saved | Autosave (600 ms + blur), up to 20 revisions, no data loss | L1, L3, L6 |
| J6 Review | Start review → summary | Ratings saved atomically, undo exact, exit keeps ratings, leech prompt | L1, L3, L6, L8 |
| J7 Self-mark | Answer → marked | Same record shape as AI mark; error kinds closed | L1, L3 |
| J8 AI mark | Answer → marked | Estimate label, rubric criteria, quoted answer, next step | L1, L3, L6 |
| J9 Exam reload/submit | Start exam → results | Timer survives reload from `startedAt` + duration; auto-submit at zero; one submission; no AI during attempt | L1, L3, L6 |
| J10 Tutor modes | Start tutor → grounded/socratic | Correct mode, citations, context scope, Stop works | L1, L3, L6 |
| J11 Export/restore | Export → import | Whole data restored; bad file changes nothing; images included as specified | L1, L3, L6 |
| J12 Offline day | Go offline → study works | Shell + last-read cache + review outbox replay; no full sync claim | L6, L7 |
| J13 Appearance | Change settings → applies | Light-only; reading size/density persist | L3, L6 |
| J14 Delete all | Delete → removed | Typed confirmation, cascade rows/storage, export offered | L2, L3, L6 |
| J15 Agent tool action | Ask agent → cards created | Server-side allowlist, audit hash, no destructive action without confirmation | L1, L3, L6 |
| J16 Credits top-up | Buy A$5 → credits added | Verified webhook fixture/ledger grant + receipt; no client minting; insufficient balance path | L1, L2, L6 |
| J17 Plan move | Move block → no due date change | Cards and review logs untouched; skip asks destination; backlog visible 7 days | L1, L3, L6 |
| J18 Insights | Open insights | 13 metrics with window/denominator; <5 points "not enough data"; chart + table fallback | L1, L3, L6, L8 |

Additional required journeys/specs: first run, cancel, PDF source, URL source, note, review, self-mark, AI mark, exam reload/submit, tutor modes, export/restore, offline day, theme, delete all, agent tool action, credits top-up, plan move, insights.

---

## 5 · Requirement spot-checks

| Requirement | Assertion |
| --- | --- |
| Curriculum counts | 24 identities, 23 selectable, 30 versions, 21 current / 7 superseded / 2 future; Graphics not selectable; shared documents exactly English Extension and Mathematics Standard; Enterprise Computing and Software Engineering separate; source URL + checkedAt on every row; `firstHscYear >= implementationYear`. |
| Cohort support | Biology 2028 supported; Chemistry 2027 unavailable from HSC 2029; Graphics blocked; English/Maths 2026 resolves 2017; 2027 resolves 2024; Engineering Studies 2029 resolves 2026 future/available as implemented. |
| Metrics | Registry is exactly 13; every metric declares window and denominator; fewer than 5 data points = not enough data; no write path; AI never invents metrics. |
| Error kinds | Closed set: missing-cause, no-evidence, term-misuse, structure, unsupported-claim, unfinished; unknown rejected by zod. |
| Exam timer | Clock backward clamps to 0/positive, never negative; reload keeps remaining time; no manual extension. |
| Plan | Moving/creating a block never writes `cards`, `review_logs` or `answers`; spread moves app-placed suggestions only; skipped keeps `state: "skipped"`. |
| Time studied | 120 s idle, navigation away, or 3 h continuous ends the session; never counts Settings, Insights or Library list; whole minutes per day per course; clock clamp. |
| BYOK | Session-only default; encrypted remember is device-bound: PBKDF2-SHA-256 210,000 iterations + random salt/device secret in IndexedDB + AES-GCM-256 random IV; forget clears both; device-bound not passphrase-protected; cap 20 chat / 5 marking per UTC day; denied features throw `locked` before key/network; Gemini key in header not URL. |
| Credits | 100 credits per A$1; top-ups never expire; subscription resets monthly; A$5 AUD hard ceiling documented; hold/settle/refund append-only and idempotent. |
| Uploads | Allowed MIME `application/pdf`, `image/png`, `image/jpeg`; paid max 25 MB via `/api/uploads/sign` + `/complete` (auth, CSRF, Pro-only, signed URL, magic-byte verification on download, mismatch removed, `media_assets` actual size); free trial remains on-device app-level max 5 MB with only 3,000-char excerpt stored. |
| PWA | Cache name `manan-<BUILD_ID>`; one previous generation; failed precache does not activate; update banner no auto-reload; never caches authenticated HTML/RSC/API; caches cleared on sign-out. |
| Service worker/headers | `npm run test:e2e:prod` checks CSP, CSRF, headers, SW behaviour. |

---

## 6 · Performance budgets (SPEC §20.4)

| Budget | Target | How checked |
| --- | --- | --- |
| Landing first-load JS | ≤120 KB gzip (target) | Build route size / bundle analysis; keep ECharts and heavy editor code off landing. |
| Any route JS | ≤260 KB | Build output route breakdown. |
| Fonts | ≤220 KiB total WOFF2 | `npm run check:fonts`. |
| Core Web Vitals | LCP ≤2.0 s, INP ≤200 ms, CLS ≤0.02 | Browser trace/throttled test on landing and Today. |
| Today interactive | ≤2.5 s on throttled 4G | Playwright/browser timing. |
| 5,000 cards → Today | ≤300 ms | Data/render timing script on representative dataset. |
| Search 1,000 notes | ≤100 ms | Search timing test. |
| PDF 40 pages | ≤5 s | On-device extraction timing. |
| First AI token | ≤1.5 s | Gateway timing with mocked/fixture stream; live provider separately. |
| Route change | ≤150 ms | Browser interaction measurement. |
| Landing added JS | ≤120 KB gzip total motion/component addition | Bundle comparison; Anime.js named subset only; no ECharts on landing. |
| Landing video (if Phase 4 runs) | One loop ≤2.5 MB, muted, poster, `preload="none"`, play on intersection; never scrub `currentTime` on iOS | Asset check + browser test. |

Measure before optimising. Record baseline, variant and result next to the change; do not trade clarity for unmeasured micro-optimisation.

**Audited baseline (`/tmp/opencode/perf-audit.md`, 17 December 2026; local production, headless Chromium, synthetic lab only, no field RUM):** landing initial JS **174.5 KiB gzip** >120 target (shared Next/React runtime alone 128.7; route-specific 45.8); workspace routes **313–356 KiB** >260 (Framer Motion ~43.5 + Dexie ~43 shared); fonts (104.3 KiB), CLS, ECharts-off-landing, 5,000-card Today render and search pass; Today throttled Slow4G LCP/interactive miss 2.0 s/2.5 s, Fast4G interactive 1.76 s passes; PDF 40-page and first-AI-token timings unrun. QA fixes may have changed Today LCP; final numbers are recorded in `BUILD-STATE.md`. **Do not claim the JS/timing budgets pass.**

---

## 7 · Calibration and AI evaluation (L10)

- Corpus: 24 questions in `tests/marking/calibration.v1.json`, written by Manan (never NESA text), spanning MC, short answer and extended response across English, Mathematics, Science, HSIE and TAS with rubrics/criteria and reference judgements. `tests/marking/predictions.reference.json` is a reference prediction set for self-testing only, not a live model result.
- Harness: `lib/practice/calibration.ts` validates the fixture and computes agreement; unit tests in `lib/practice/calibration.test.ts` cover fixture validity and scoring math. `npm run test:marking` (`scripts/marking/run-calibration.mjs`) runs live calibration via the DeepSeek OpenAI-compatible endpoint when `DEEPSEEK_API_KEY` is set, or exits 2 with an explicit unrun message when no key is present. `--recorded <path>` scores recorded predictions without a provider call.
- Gate: ≥80% of criterion marks within ±1 of the reference; every individual question ≥50%. Agreement is marks-weighted per criterion (`|awarded - referenceMark| <= 1`). Record the exact pass rate and corpus version.
- Status: harness, fixture and unit tests exist; recorded self-test only (`--recorded` path). **Live marking calibration is unrun in this environment (`DEEPSEEK_API_KEY` absent).** No live pass is claimed; the exact command to run it is `npm run test:marking` with `DEEPSEEK_API_KEY` set.
- Any model change, prompt version bump or rubric schema change triggers a rerun. The calibration result is an estimate of consistency, not a guarantee of accuracy.
- Prompt injection eval corpus lives with tests: malicious instructions in notes/sources/questions/model output must not redirect tools, reveal prompts/keys or bypass confirmations.
- Unit tests mock `fetch`; no live provider calls in normal test runs. Keep representative failure cases: valid output, malformed JSON, empty output, 401/403, 429, 5xx, network failure, timeout/abort, insufficient credits, hold refund on abort, remember/forget and broken ciphertext.

---

## 8 · Evidence checklist for "done"

Before claiming completion, confirm and record real outputs:

1. P0 requirements meet acceptance criteria; out-of-scope items stay out.
2. `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:coverage`, `npm run check:contrast`, `npm run check:fonts`, `npm run build` pass.
3. `npm run test:e2e` passes across configured browsers; `npm run test:e2e:prod` passes.
4. `supabase test db` status recorded (run or unrun with reason).
5. Stripe webhook contract/idempotency tests pass; live Stripe test reported as run or unrun.
6. Marking calibration status reported with measured numbers or explicitly unrun. Current status: harness, fixture and scoring unit tests exist; live calibration is **unrun** (no provider key) — run `npm run test:marking` with `DEEPSEEK_API_KEY` set.
7. No key in bundle/log/export; no NESA text; no raw model text in logs.
8. Accessibility: axe zero serious/critical; keyboard, 200% zoom, reduced motion and 360 px checked.
9. Performance budgets measured and reported. Current audited baseline exceeds landing/workspace JS targets and Today Slow4G timing; final numbers in `BUILD-STATE.md` — do not report budgets as passing.
10. Docs match reality; any unverified item named with the exact command that would verify it; owner approval recorded.

### 8.1 Open verification items at hand-off

- **Unrun / external:** `supabase test db` (pgTAP 91 assertions, no CLI/pgTAP); live Supabase, Stripe sandbox/webhook and AI provider calls; WebKit E2E (host missing libicu/libxml2/flite); live marking calibration (`DEEPSEEK_API_KEY`); PDF 40-page and first-AI-token timings; field RUM.
- **Not configured / wired:** hosted workspace repositories/data cutover; `ai_runs`/`ai_raw_responses` persistence, cross-instance chat idempotency, shared rate limits, real hosted agent tool services; server-side age gate/guardian-consent Auth hook, captcha, sign-up/reset rate limits; Sentry/monitoring/alerts; shared URL-extractor rate limit/trusted proxy config.
- **Manual / legal:** real device and assistive-technology testing; lawyer review of legal drafts; final contact details; Phase 4 NESA research/expansion and optional landing video (not started).
- **Artifacts:** QA audit `/tmp/opencode/qa-audit.md`, security audit `/tmp/opencode/security-audit.md`, performance audit `/tmp/opencode/perf-audit.md`; final gate evidence in `BUILD-STATE.md`.
