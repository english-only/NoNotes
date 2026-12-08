# NoNotes — Generational Makeover PRD v3

**Canonical, implementation-ready specification for the next release.**

| Field | Value |
| --- | --- |
| **Status** | Final draft for owner sign-off |
| **Version** | 3.0 |
| **Date** | 2026-10-23 (audit/research snapshot 2026-10-22) |
| **Supersedes** | `PRD.md` (v1) and `PRD-V2.md` (v2) as the canonical specification; v1/v2 remain as history |
| **Product** | NoNotes v2.2.1, local-first study PWA |
| **Repository** | `gen-makeover-phase-5` at `cff4cc4`; 1,588 tracked files; 37 modified, 1,163 deleted, 7 untracked (pre-existing) |
| **Verified stack** | Next.js 16.3.5, React 19.2.8, TypeScript 5.9.3, Node 26.7.0 local / Node 22 CI, npm 12.0.2 |
| **Evidence** | `AUDIT-REGISTER.md`, `COVERAGE-LEDGER.md`, `TRACEABILITY-MATRIX.md`, `ADR-REGISTER.md` |
| **Owner** | Project owner (product + engineering); named approvers in §28 |
| **Research snapshot** | 2026-10-22 |

> This is a specification, not an implementation. No application source was changed during its production. Companion registers are binding parts of the specification.

---

## 0. Authority and reading guide

- **PRD (this file):** product outcomes, binding requirements, decisions, release gates.
- **`AUDIT-REGISTER.md`:** reproducible evidence, finding status, confidence, limitations.
- **`COVERAGE-LEDGER.md`:** every inspected surface/module, disposition, requirement mapping, exclusions.
- **`TRACEABILITY-MATRIX.md`:** finding → requirement → verification; route/subsystem → requirements; journey → tests.
- **`ADR-REGISTER.md`:** architecture decisions, options, rationale, consequences.
- **`SECURITY-THREAT-MODEL.md`:** assets, trust boundaries, threats, controls, residual risk, sign-off.
- **`STATES-MATRIX.md`:** surface × empty/loading/error/offline/partial behavior and test evidence.

Labels: **MEASURED** (observed by command/source), **DECIDED** (owner or prior approved direction), **TARGET** (committed goal), **ASSUMED** (must be validated), **OPEN_OWNER** (requires owner input; recommended default given).

Priorities: **P0** blocks release; **P1** required for makeover completion; **P2** may defer with a recorded reason.

A requirement is done only with the evidence named in its row. No “done” claim from prose, a passing lint, a test count, or an axe scan alone.

---

## 1. Executive summary

NoNotes works. It has a coherent teal/glass identity, designed light and dark themes, transactional bulk writes, deterministic FSRS with golden tests, source-grounded AI with schema validation, and a warm offline path. The audit also found defects that invalidate the product promise and create real risk:

- **Search rebuilds the full index continuously** — 4,720 rebuilds in 2 seconds, i.e. 4,720 reads per table and 9,440 total reads in a controlled run (P0).
- **Cold offline is not self-sufficient** — the service worker cache holds 0 of 22 required scripts after a clean install; offline RSC requests and the manifest icon failed. The cold-install outcome is not fully isolated from the browser HTTP cache and must be proven in PWA-02 (P0).
- **Importing a v1-era backup is code-confirmed to bypass the Dexie backfill** and was observed once to create an un-reviewable card; the fixture has not been re-run (P0 data integrity).
- **Multi-tab review writes can lose a scheduling update** (read-modify-`put` outside the transaction) and schema upgrades can block on an old tab (P0/P1).
- **SSRF remains DNS-bypassable**, the rate limit is spoofable, the body read has no total timeout, and the endpoint lacks CSRF/Origin/content-type gates (P0 if deployed).
- **Contrast still fails** axe on dashboard and settings, both themes (4 serious nodes; 4.21:1 against a 4.5:1 requirement) (P0).
- **Settings hydrates with a different key count** (React #418) (P1, release-blocking for trust).
- **AI card count multiplies per batch**, is uncancellable, and can silently fall back to another provider (P1).
- **CI never tests the production service worker/offline path**, and the ECC-era release workflows reference files that no longer exist (P1).
- **Builds are not deterministic offline** — a `next/font` fetch failure broke `next build`; a retry passed (P1).

This release is therefore **Harden → Correct → Elevate → Prove**: fix integrity, security and offline truth first; then finish the product surface; then make performance, accessibility and release evidence reproducible.

---

## 2. Product context, users and jobs

### 2.1 Product promise

A local-first study instrument: turn your material into source-grounded practice, review it on a schedule, explain it in your own words, and keep working when the network does not. No account, no server copy of study data, no telemetry.

### 2.2 Users

| Persona | Context | Primary need |
| --- | --- | --- |
| Course-crammer (18–24) | Dense PDFs, unreliable campus Wi-Fi, phone-first | Material → drillable cards quickly; know what is due |
| Commuter | Transit, intermittent connectivity | Instant launch from cache; resume without spinners |
| Deep reviser | Laptop, long sessions, keyboard | Explain a concept; grounded feedback; visible progress |
| Accessibility user | Keyboard, screen reader, reduced motion, low vision | Every control reachable; readable contrast; no motion dependency |
| Privacy-conscious learner | No account, no cloud | Data and keys stay local; exports are complete and restorable |

### 2.3 Jobs to be done

1. Turn this week's material into something I can drill.
2. Tell me what to review today.
3. Let me explain a topic and test my understanding.
4. Let me keep studying when the connection drops.
5. Let me trust that my data and keys are mine, and recover them.

### 2.4 Critical journeys and failure states

`Landing → install (optional) → first run → create course → add source (text/PDF/URL) → generate → review/accept → study → explain → analytics → return`

Each journey must define: success, empty, loading, error, offline, partial data, cancelled, and recovery. The journey→test map is in `TRACEABILITY-MATRIX.md`.

---

## 3. Verified current state

### 3.1 Repository and runtime

- Branch `gen-makeover-phase-5`, commit `cff4cc4` (2026-09-21). Working tree: 37 modified, 1,163 deleted, 7 untracked. The deletions are the pre-existing ECC harness removal; preserve them.
- 1,588 tracked files. Source: `app` (39), `lib` (66), `components` (19), `tests` (16), `rules` (122), `.opencode` (81), `.agents` (96 tracked), plus legacy `.claude`/`.cursor`/`.kiro`/`skills` files that are deleted in the worktree.
- Node 26.7.0 locally; CI Node 22; npm 12.0.2; both `package-lock.json` and `yarn.lock` exist (PLAT-02 resolves to one lockfile).
- Scripts: `dev`, `build`, `start`, `lint`, `check:contrast`, `typecheck`, `test`, `test:e2e`, `test:coverage`. No `format`, no `analyze`, no `security:*` scripts.

### 3.2 Routes and surfaces

| Route | Kind | Notes |
| --- | --- | --- |
| `/` | static, client component | Landing; ships framer-motion; no OG metadata |
| `/dashboard` | static workspace | Due/courses/time stats; client data |
| `/courses` | static workspace | Course list; create/delete |
| `/courses/[courseId]` | dynamic, `no-store` | Client-only data resolved in a Suspense shell |
| `/courses/[courseId]/decks/[deckId]` | dynamic | Cards, generation, sources |
| `/study` | static | Deck picker |
| `/study/[deckId]` | dynamic | Study session |
| `/feynman` | static | Explain workflow |
| `/analytics` | static | Full-table analytics read |
| `/settings` | static | AI provider, import/export, danger zone |
| `/style-tile` | static | Internal design route; ships in production |
| `/api/extract-url` | route handler | Unauthenticated URL fetch proxy |

Canonical post-ADR-08 URLs are `/courses?courseId=…` and `/study?deckId=…`; the bracketed forms above are legacy redirects for one release.

Global error, workspace error, no `loading.tsx`/`not-found.tsx` files; no `middleware.ts`/`proxy.ts`.

### 3.3 Data and domain

- Dexie/IndexedDB `nonotes` at **version 4**; tables: courses, topics, decks, flashcards, reviewLogs, sources, chunks, feynmanAttempts. Compound `[deckId+dueAt]` index. No `versionchange`/`blocked` handler, no `storage.persist`, no quota handling.
- FSRS: deterministic `ts-fsrs` with fuzz off; versioned `FsrsState`; review log + card state written in one transaction **after** reading the card outside it.
- Import/export: `EXPORT_SCHEMA_VERSION = 1`; `APP_VERSION = "1.0.0-rc.2"` (stale); import validates only IDs/references and writes raw records; `replace` clears all tables inside a transaction; 50 MB file cap; no zod entity validation.
- Analytics loads all flashcards and all review logs on every visit; dashboard loads a week of logs; study loads all deck cards and due cards.
- Search builds all tables, indexes source raw text **and** chunks, uses ASCII-only tokenization, and is rebuilt continuously by the palette effect.

### 3.4 AI

- BYOK: Gemini and OpenAI-compatible providers, keys in `localStorage` (plus legacy duplicate key), direct browser calls.
- Generation splits sources into 60k-char batches, sends `cardCount` to **each** batch, runs two batches concurrently, has no abort/progress, and cross-provider fallback is automatic.
- Output is zod-validated but strings are unbounded; no native structured-output mode; malformed output can surface raw model text.
- Prompt text interpolates source chunks and user text without fencing. Feynman evaluation has the same pattern.
- Evaluation code exists; no maintained evaluation corpus/threshold was found.

### 3.5 PWA

- Hand-written `public/sw.js`, `CACHE_NAME = "nonotes-v2"`, 9 precache URLs (HTML routes, manifest, favicon); no `_next/static` chunks/fonts, no `/offline`.
- Navigation: network-first, caches any response (including non-OK); assets: cache-first for any same-origin GET; no RSC/API exclusion; `skipWaiting` + `claim`; no update UI; `cache.put` without `waitUntil`.
- Manifest: SVG-only 192/512, `any maskable`; no Apple touch icon; theme colour dark-only; no `id`.
- Measured: warm offline works; clean install cache has 0/22 scripts; offline RSC navigations and icon fail.

### 3.6 Design and accessibility

- Tokens in `app/globals.css`: teal accent, light/dark, glass tiers frosted 14px/72%, veiled 18px/94%, overlay 22px/96%, motion tokens plus new `--ease-*`/`--duration-*`.
- Axe (WCAG 2.1/2.2 A/AA): **4 serious colour-contrast nodes per page per theme** on dashboard and settings (16 across four runs), at 4.21:1 against 4.5:1; token-only `check:contrast` passes.
- Settings: React #418 with a stored key; the `useState(() => getProviderConfig())` cause is **suspected** and must be isolated by a minimal repro.
- Dialog/palette: focus trap and Escape work; palette does not lock scroll; mobile sheet lacks `aria-modal`.
- Touch targets: prior 390 px audit measured 32–36 px controls; 44 px expansion only covers `[data-slot="button"]`. Re-measure in A11Y-03.

### 3.7 Performance

- Production dashboard: 356.8 KB total transfer, DCL 101 ms, load 319 ms, CLS 0.000 (lab, one run, local server).
- Route JS gzip measured from build HTML (independent): landing 238 KB, dashboard 299 KB, courses 307 KB, study 300 KB, feynman 309 KB, analytics 300 KB, settings 310 KB.
- Search: 4,720 rebuilds in 2 s → 4,720 reads per table / 9,440 total; 6k-doc query 179–260 ms on desktop Node; mid-range phone 5–10× slower.
- Workspace layout is a client component with keyed `AnimatePresence mode="wait"`, remounting every route and delaying navigation on animation.

### 3.8 Tests, CI and operations

- Unit: 39 files/388 tests pass; coverage 55.41/48.42/48.48/55.89.
- E2E: 15 specs/133 tests pass (Chromium 1234); config starts **`next dev`**, so the service worker (production-only) is never exercised.
- CI: typecheck, lint, unit, build, coverage, E2E on Node 22; no axe, contrast, audit, production/offline E2E, bundle budget or release gate.
- Release/supply-chain workflows reference missing scripts/tests (`tests/run-all.js`, `tests/ci/*`, `security:ioc-scan`, `ecc-universal-*.tgz`) and fail by construction.
- Build: first fresh `next build` failed fetching Geist/Geist Mono/Space Grotesk from Google Fonts; retry passed. Build depends on network.
- No Dockerfile, `vercel.json`, or deploy workflow; `next start` is the documented runtime; dynamic routes return `no-store`.

### 3.9 Toolchain (verified)

OpenCode 2.0.32; global AGENTS + project AGENTS; Superpowers v7.0.0 (15 skills); specialist skills incl. `writing-prds`, design, React, PWA, OWASP; 8 MCP servers connected (prompteneering, better-design, playwright, shadcn, context7, 21st, rea, opencode). Full contract in §22.

---

## 4. Findings and dispositions

The complete evidence is in `AUDIT-REGISTER.md`. Summary:

| ID | Finding | Severity | Status | Requirement |
| --- | --- | --- | --- | --- |
| F-01 | Search rebuild loop | P0 | Confirmed (2,360/s) | DATA-08 |
| F-02 | Cold offline not self-sufficient | P0 | SW cache 0/22 scripts; cold outcome unverified | PWA-01/02 |
| F-03 | v1 import bypasses FSRS backfill | P0 | Confirmed by code; reported runtime failure | DATA-02 |
| F-04 | Multi-tab review lost update / versionchange hang | P0 | Confirmed by code; race narrow | DATA-06 |
| F-05 | DNS-based SSRF | P0 (if deployed) | Confirmed by filter logic + review | SEC-01 |
| F-06 | Spoofable rate limit / unbounded map | P1 | Confirmed | SEC-03 |
| F-07 | Body-read timeout gap / redirect protocol / `*/*` | P1 | Confirmed | SEC-05 |
| F-08 | Missing CSRF/Origin/content-type gate | P1 | Confirmed | SEC-04 |
| F-09 | No CSP/HSTS/frame protections | P1 | Confirmed headers | SEC-06 |
| F-10 | Keys in localStorage; remote `http://` key transmission | P1 | Confirmed | SEC-07, AI-08 |
| F-11 | Prompt injection / unbounded output strings | P1 | Confirmed | AI-05/04 |
| F-12 | AI card count per batch / no cancel / fallback consent | P1 | Confirmed | AI-01/02/03 |
| F-13 | Contrast failures | P0 | Confirmed axe 4 nodes, both themes | DS-01, A11Y-01 |
| F-14 | Settings hydration #418 | P0 | Confirmed console | UX-08 |
| F-15 | PWA icons/iOS/theme colour | P1 | Confirmed | PWA-06 |
| F-16 | SW update lifecycle/version skew | P1 | Confirmed code | PWA-04 |
| F-17 | Dynamic routes `no-store`, no offline deep link | P1 | Confirmed | PWA-07 |
| F-18 | Analytics/full-table scans | P1 | Confirmed | DATA-07 |
| F-19 | Search scaling/non-Latin tokenizer | P1 | Confirmed | DATA-09 |
| F-20 | CI dev-only, no PWA/axe/audit gates | P1 | Confirmed CI | TEST-02/03/04 |
| F-21 | Broken ECC release workflows | P1 | Confirmed missing paths | OPS-03 |
| F-22 | Build depends on Google Fonts | P1 | Confirmed fail then pass | PLAT-04 |
| F-23 | Workspace layout remount/animation gate | P1 | Confirmed | PERF-05 |
| F-24 | `__nonotes_db__` test hook in production | P2 | Confirmed | HYG-01 |
| F-25 | Stale export APP_VERSION / 50 MB restore mismatch | P1 | Confirmed | DATA-04 |
| F-26 | Next 16.3.5 advisories | P0 (policy) | Confirmed; not reachable today | PLAT-01 |
| F-27 | Transitive critical/high dependency tree | P1 | Confirmed paths | PLAT-03 |
| F-28 | Unbounded import records / raw content duplication | P1 | Confirmed | DATA-03/05 |
| F-29 | No multi-tab live sync | P2 | Confirmed | DATA-12 |
| F-30 | No `/offline` fallback | P0 | Confirmed | PWA-02 |
| F-31 | Manifest icon 404 offline | P1 | Confirmed console | PWA-06 |
| F-32 | `transition-all` ×4 | P1 | Confirmed | MOT-02 |
| F-33 | Unused motion tokens | P1 | Confirmed | MOT-01 |
| F-34 | Stale `.env.example` ECC variables | P2 | Confirmed | HYG-02 |
| F-35 | `/style-tile` in production | P2 | Confirmed build routes | HYG-03 |
| F-36 | Landing client-only / no OG | P1 | Confirmed | PERF-03, SEO-01 |
| F-37 | `data-scroll-behavior` warning | P2 | Confirmed build log | HYG-04 |
| F-38 | Settings inputs lack name/autocomplete | P1 | Confirmed | A11Y-05 |
| F-39 | `Loading...`/`⌘K` copy | P2 | Confirmed | COPY-01 |
| F-40 | No multi-instance/deployment contract | P1 | Confirmed absence | API-03/OPS-04 |

**Refuted or narrowed** (see register): redirects are revalidated (hostname only); 2 MB body cap exists; rate limiting exists but is bypassable; keys are excluded from exports; no secret is committed; no RSC/XSS from extracted text; `next` advisories are not reachable today (no `next/image`/`next/og`/ISR); SW does not cache private IndexedDB data; only three security headers are missing, not all.

---

## 5. Vision, principles and invariants

### 5.1 Vision

A study instrument that is **fast, legible, private, recoverable and calm** — distinctive without decoration, offline without lies, accessible without a separate mode.

### 5.2 Principles

1. Integrity before polish: a lost review or un-reviewable card is worse than an ugly screen.
2. Offline is a tested contract, not a cache side-effect.
3. Security is a boundary design, not a checklist.
4. Accessibility is the floor: WCAG 2.2 AA, verified on rendered UI.
5. Motion communicates state; it never gates navigation or the study loop.
6. Measure reproducibly; distinguish lab, local and field data.
7. Local-first means no accounts, no server copy, no telemetry.

### 5.3 Inherited decisions (binding unless this PRD changes them)

- Teal accent identity; light and dark themes; named glass tiers; Study-first navigation; "Explain" label; sharp/direct voice.
- No second primitive library; Base UI + source-owned shadcn components.
- FSRS scheduling semantics unchanged; presentation may change.
- BYOK AI; user-controlled provider; no server-side study data.
- Bulk writes/transactions and progress for >1 s operations (project AGENTS).

### 5.4 Non-goals

Accounts, cloud sync, multi-device sync, server-side user data, telemetry backend, native apps, social/payments, framework rewrite, FSRS algorithm change, a second animation library, a rename in this release (unless the owner approves the separate workstream).

---

## 6. Scope and coverage

### 6.1 Surfaces

All routes in §3.2, plus global/workspace errors, shared UI, dialogs/sheets, command palette, navigation, PWA assets, API, data/AI/search modules, tests, CI, docs, scripts, rules, config. The complete inventory with IDs and dispositions is `COVERAGE-LEDGER.md`.

### 6.2 Layers

Rendering/server-client boundaries · design tokens/typography/contrast · motion · accessibility tree · responsive/safe areas · Dexie schema/indexes/migrations · transactions/concurrency · import/export/recovery · search · analytics · AI prompts/output/evaluation · API/outbound networking · rate limiting · caching · CSP/headers · service worker/precache/update · build reproducibility · tests · CI/release · observability · SEO/i18n · developer tooling.

### 6.3 Explicit exclusions

`node_modules`, `.next`, generated coverage, vendored/lockfile internals, and the deleted ECC harness files are not product surfaces; they are excluded from implementation scope but reviewed for configuration/dependency risk. Legacy `rules/` is advisory where it does not conflict with this PRD/AGENTS. No cloud/account work.

---

## 7. Data flow, trust boundaries and privacy contract

```text
User browser
  ├─ IndexedDB (Dexie): courses/topics/decks/cards/logs/sources/chunks/feynman
  ├─ localStorage/sessionStorage: theme, provider config + keys
  ├─ Direct AI calls ──→ Gemini / user-configured OpenAI-compatible endpoint
  └─ POST /api/extract-url ──→ NoNotes server ──→ arbitrary public URL
```

| Data | Where it lives | Leaves the device? | Logged? | In export? |
| --- | --- | --- | --- | --- |
| Study content | IndexedDB | No (except source text sent to the selected AI provider when generating/evaluating) | No | Yes |
| Review history | IndexedDB | No | No | Yes |
| Provider keys | Browser storage (recommended session-only option) | Sent only to the selected provider as auth | No | **No** |
| Theme | localStorage | No | No | No |
| URL target | Server request | Yes, fetched by server | Method/status/duration only; not content | No |
| Local diagnostics | Browser | No by default | Local only | No |

**Contract:** no API keys, study text, or user content in server logs, error messages, MCP queries, analytics, or exports of provider config. AI provider handling is disclosed in Settings; cross-provider fallback requires explicit consent.

---

## 7.1 W0 — Platform and build

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| PLAT-01 | Upgrade Next.js to the latest stable 16.x at implementation time: 16.3.6 closes the `next/og` RCE, 16.3.8 closes the Image Optimization SSRF, and 16.4.3 is the verified target. Document reachability; re-run audit and all gates; pin exact. | P0 | `npm audit --omit=dev` has no un-triaged critical/high and the full-tree triage table is checked in; build/typecheck/unit/E2E pass |
| PLAT-02 | Use Node 22 LTS as the CI/production runtime; document local 26 as unsupported; choose one lockfile (`package-lock.json`) and use `npm ci`. | P1 | CI runtime; clean install; lockfile policy |
| PLAT-03 | Dependency policy: no critical/high in the runtime tree; review transitive paths; fix or document dev-only findings; update vulnerable `overrides`; no blind major upgrades. | P1 | `npm audit --omit=dev`, `npm ls`, ADR-01 |
| PLAT-04 | Builds must be deterministic without network: self-host fonts (`next/font/local`) or equivalent; `next build` succeeds with network disabled. | P1 | Offline build; no Google Fonts fetch |

## 8. Security threat model and requirements

**Assets:** study content, review history, provider keys, local availability, host network, user trust.
**Adversaries:** malicious web page (CSRF/blind SSRF), attacker-controlled hostname (DNS rebinding/metadata), malicious source content (prompt injection), compromised dependency (XSS/key theft), abusive client (egress/DoS), curious operator (logs).

### W1 — Security

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| SEC-01 | Outbound URL fetching must resolve DNS, validate **all** A/AAAA records against private/link-local/loopback/metadata/special-use ranges, normalize hostnames, and **pin the validated IP in the actual connection**. Revalidate each redirect and enforce http/https, no userinfo, default ports. | P0 | Tests: `localhost.`, `nip.io`, `sslip.io`, `localtest.me`, IPv4-mapped, NAT64, 6to4, redirect-to-private; integration server proves private fetch is blocked at connect |
| SEC-02 | Validate the request body with zod; require `application/json`; return a stable error contract `{error:{code,message,retryable,requestId}}`; never echo upstream errors/status. | P1 | Route tests for malformed JSON/schema, oversized body, upstream 4xx/5xx; no stack traces |
| SEC-03 | Derive client IP from a trusted proxy/socket only; reject spoofed `X-Forwarded-For` unless `TRUST_PROXY` is configured; cap the limiter map at 10,000 entries with oldest-expiry eviction; add a global budget of 300 requests/min. Multi-instance deployments require a shared limiter or the route is disabled. | P1 | Spoofed-header test; map-bound test; 429 global test; deployment ADR |
| SEC-04 | Require same-origin `Origin`/`Sec-Fetch-Site` and a double-submit CSRF cookie (`SameSite=Strict`, minted per page load) for `/api/extract-url`; reject cross-site `no-cors` JSON posts. Threat is egress/SSRF abuse, not user-data access (no server account). | P1 | Browser cross-origin test; missing/invalid token returns 403; cookie rotation test |
| SEC-05 | One abort signal must cover DNS + connect + headers + body + redirects; total wall-clock timeout 15 s; max 3 redirects; decompressed size 2 MB; exact allowlist `text/html`, `application/xhtml+xml`, `text/plain`, `text/markdown`; `Content-Length` pre-check. | P1 | Slow-body server test; redirect-chain timeout; `*/*` rejected; decompression bomb rejected |
| SEC-06 | Add CSP, HSTS (HTTPS only), `frame-ancestors 'none'`/`X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`. CSP: nonce-based `script-src 'self' 'nonce-…' 'strict-dynamic'`; `worker-src 'self' blob:`; `font-src 'self'`; `img-src 'self' data: blob:`; `manifest-src 'self'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `connect-src` per ADR-03. Add a `proxy.ts` nonce/header issuer (Next 16; no `middleware.ts`); cached HTML must carry the matching CSP header. | P1 | Headers and CSP verified; dashboard/generation/settings/PDF-extraction/search-worker work; un-nonced inline script blocked; LAN provider blocked with actionable copy |
| SEC-11 | Provider URLs blocked by CSP (e.g. LAN `http://192.168.x.x`) must surface a specific Settings error with remediation, not only a console violation. | P1 | Settings test with a blocked origin; copy review |
| SEC-07 | Provider keys: no logging/export; remove legacy duplicate; reject remote `http://`; allow loopback HTTP for local models; offer session-only storage. | P1 | Source/export scan; URL validation tests; Settings UX |
| SEC-08 | Prompt injection: fence untrusted source with a random delimiter, label as data, put rules in the system message, strip delimiter collisions, cap output lengths, and test injection fixtures. | P1 | Eval corpus with injected source; poisoned instructions do not change structure |
| SEC-09 | Maintain `SECURITY-THREAT-MODEL.md` and map to OWASP ASVS 5.0 applicable controls; security review required for every trust-boundary change. | P1 | Threat model + reviewer sign-off |
| SEC-10 | No secrets in repository, client bundle, logs, errors, reports or MCP prompts. | P0 | `git grep` patterns; bundle scan; export scan |

### W2 — API and outbound performance

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| API-01 | Measure `extract-url` against a fixed-latency mock upstream; report local overhead and total separately; add `Server-Timing`/request IDs. Conditions: 10 concurrent, 60 s, 1 MB payloads. | P1 | p50 overhead ≤1.0 s, p95 overhead ≤2.5 s; benchmark report |
| API-02 | Return `Cache-Control: no-store`; never cache user URLs/content; cache DNS only within policy. | P1 | Header test; cache inspection |
| API-03 | Document the deployment mode. Default: single Node 22 LTS instance. If serverless/multi-instance, disable `/api/extract-url` until a shared limiter and pinned egress exist. | P1 | ADR-04 + deployment checklist |
| API-04 | Contract tests cover success, invalid input, unsupported scheme, private target, redirect, timeout, body cap, rate limit, CSRF and error shape. | P1 | Test suite green |

---

## 9. Data, persistence and recovery

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| DATA-01 | Define schema evolution; every Dexie version has a migration test fixture and a documented forward-only policy. Add `versionchange`/`blocked` handlers with a user-visible “close other tabs” state. | P1 | Migration tests v1→v4→v5; two-tab upgrade test |
| DATA-02 | **Import must migrate v1-era exports**: set `fsrs = createInitialState(dueAt)` while preserving `dueAt`, bump `EXPORT_SCHEMA_VERSION`, validate entity shapes, and prove an imported legacy card can be reviewed. | P0 | v1 fixture → import → rate → `reps=1`; equivalence fixture; Playwright |
| DATA-03 | Import uses zod per entity, caps array/string sizes, rejects unknown prototypes, and stages `replace` before swapping; report new/skipped/conflicting counts. | P1 | Malformed/huge/duplicate fixtures; rollback test |
| DATA-04 | Export includes `schemaVersion`, `appVersion` from `package.json`, `exportedAt`; excludes keys; streams via Blob parts (works in WebKit); 100 MB documented cap; restore accepts every export the app can produce. | P1 | >50 MB round trip in Chromium + WebKit; v1/v2 fixtures; version assertion |
| DATA-05 | Quota/eviction: call `navigator.storage.persist()` on first write; show `estimate()`/persisted state; dedupe raw/processed/chunk text; surface quota errors with export/cleanup actions. | P1 | Simulated `QuotaExceededError`; persisted state in Settings |
| DATA-06 | Review writes and edits are atomic: read + schedule + write inside one `rw` transaction; use `update`/existence checks (no resurrection); add `versionchange`/`blocked` handling. | P0 | Concurrent review test: exactly one state advance per rating; delete/edit race; two-tab upgrade |
| DATA-07 | Analytics/dashboard/study must not load unbounded history: aggregate daily/per-deck counters in the review transaction, use indexed ranges, and cap “next due” without spreading all cards. Add schema v5 aggregates with a backfill from existing `reviewLogs` under DATA-01. | P1 | 100k-log fixture: bounded time/memory; analytics matches computed baseline; migration/backfill fixture |
| DATA-12 | Live cross-tab refresh: BroadcastChannel/change ping so read surfaces update without reload; define conflict messaging. | P2 | Two-context test: create/delete in A updates B; no resurrection |
| DATA-13 | Before any Dexie schema upgrade, prompt the user to download a backup and record whether it succeeded; block the upgrade only if the owner chooses that policy. | P1 | Upgrade flow test; backup artifact; downgrade message names restore path |
| DATA-08 | Remove the search rebuild loop: build lazily once per session/open; `notify` must invalidate, not rebuild; guard concurrent builds. | P0 | Instrumented test: ≤1 full read per table per user action; no rebuild on mount |
| DATA-09 | Search scales: precompute tokens/lengths, inverted candidate lookup, no per-query full re-tokenization, Unicode tokenizer (`\p{L}\p{N}`, NFKC, CJK segmentation), worker/cancellation. | P1 | 10k chunks: build <300 ms, query <50 ms; Devanagari/CJK/accented hits |
| DATA-10 | FSRS semantics frozen: `computeNextReview`, `dueAt`, log snapshot and golden outputs unchanged except intentional presentation. | P0 | Existing golden tests + new import migration equivalence |
| DATA-11 | Replace full-table deck/course loads where lists can grow with indexed/paginated queries. | P2 | 5k-row p95; query review |

**Migration/rollback:** IndexedDB migrations are forward-only. Before any schema release, require a verified export, a migration fixture, and a rollback plan that ships a corrective forward migration (not a downgrade). The previous app version may not open a newer DB; document this and block downgrade with a clear message.

---

## 9.1 W3b — Ingestion (PDF, text, URL)

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| ING-01 | Define and implement a failure taxonomy: encrypted/protected PDF, image-only scan, zero pages, worker crash, invalid/unsupported URL content, oversized file. Every case gets a specific message and next action. | P1 | Fixture per failure; no raw worker errors |
| ING-02 | PDF/URL extraction >1 s reports progress; cancellation aborts the worker/route; partial content is not persisted; retry is safe. | P1 | Slow fixture; cancel; no orphan chunks |
| ING-03 | Deduplicate/limit stored text (raw/processed/chunks), hash sources, and enforce size/page limits; do not store the same text three times. | P1 | 3× storage test; import/export round trip |

## 10. AI architecture and evaluation

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| AI-01 | `cardCount` is a **total** budget: allocate across batches (or use a proportional prompt), cap batches (≤12), cap prompt chars, and show estimated calls/cards before start. | P1 | Mock provider: sum(requested cards) ≤ cardCount; 2 MB fixture call count bounded |
| AI-02 | End-to-end cancellation and progress: `AbortSignal` from dialog→generation→provider (Gemini `abortSignal`, fetch signal); cancel on close/unmount; progress per batch; disable duplicate submits with a ref. | P1 | Held-open mock: close aborts; no further batches; progress events; double-click produces one job |
| AI-03 | Fallback policy is consent-based: rotate keys within the selected provider by default; cross-provider fallback is off unless explicitly enabled and disclosed; never send to an unconfigured provider; 400/403 are not auth. | P1 | Registry tests; UI copy; 400 does not call the second provider |
| AI-04 | Use provider structured output where available (Gemini response schema, OpenAI `response_format`); tolerant extraction; one repair retry; bounded output lengths; user-safe errors (no raw model text). | P1 | Fenced/prefixed/truncated tests; schema rejection; max-length tests |
| AI-05 | Fence untrusted source/student text; system-level rules; strip delimiter collisions; keep zod validation; add injection fixtures to the eval set. | P1 | Injection corpus: no instruction following, no structural escape |
| AI-06 | Budgets: single batch 30 s, Feynman 20 s, 1 repair retry, max 2 concurrent batches, max total generation 120 s, max input 60k chars/batch, max 50 cards, cost estimate. | P1 | Mock latency/failure tests; per-operation timeout table; no unbounded loops |
| AI-07 | 40+ case evaluation corpus (flashcards, Feynman, injection, malformed output, unsupported provider); thresholds: 100% schema-valid, 0 injection-compliant outputs, ≤10% repair retries, ≥90% grounded cards with source chunks, ≤5% near-duplicates. | P1 | Eval report checked in; release gate |
| AI-08 | Key/privacy contract: keys never logged/exported; session-only option; remote cleartext rejected; provider disclosures in Settings. | P1 | Source/export scan; URL tests; copy review |

**Timeout ambiguity:** a provider may have processed a request when the client aborts. The UI must not auto-retry a timed-out generation without a user action; retries create a new request ID and show “may have been billed”. A timeout **never** triggers cross-provider fallback, even when cross-provider fallback is opted in; only a user-initiated retry may select another provider.

---

## 11. PWA and offline

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| PWA-01 | Build a versioned precache manifest containing every emitted `_next/static` script/style/font/worker chunk, icons, shell **responses** (with their CSP headers), and `/offline`; `CACHE_NAME` derives from the build ID. HTML may be dynamically rendered with a nonce; do not rely on full-page CDN caching. | P0 | Clean install cache contains 100% of required assets; build-manifest assertion |
| PWA-02 | Cold offline must work: install online → clear HTTP cache → go offline → launch shell, see data already in IndexedDB, open search, navigate cached routes; unknown/uncached deep links show `/offline`, never `ERR_FAILED`. | P0 | Playwright with CDP cache clear/offline; no RSC failures |
| PWA-10 | Add a build-manifest generator that enumerates every emitted script/style/font/worker chunk and injects a versioned precache list into the worker; CI asserts 100% coverage. | P1 | Generator output + manifest assertion |
| PWA-03 | Navigations: cache-first for known shells with background revalidation; assets: cache-first immutable; `/_next/static` only; no network-first launch. | P1 | Slow-network test: first paint from cache; no hang |
| PWA-04 | Update lifecycle: no unconditional `skipWaiting`; waiting worker + “Update available — reload”; activate on user action; keep N-1 cache for open tabs; purge N-2; `event.waitUntil` for puts. | P1 | Two-build test: update prompt, no chunk 404, old tab survives |
| PWA-05 | Never cache `?_rsc`, `RSC` requests, `/api/*`, or private responses; scope runtime caching to static assets; respect `no-store`. | P1 | Cache inspection after navigation; no RSC/API entries |
| PWA-06 | Icons: PNG 192/512 any, 512 maskable with safe zone, 180 `apple-touch-icon`; manifest `id`, scope, start_url, theme/background, categories; iOS install verified; safe-area padding. | P1 | Lighthouse installability; iOS/Android install screenshots |
| PWA-07 | Make record routes static **route patterns** (`/courses?courseId=…`, `/study?deckId=…`) with legacy redirects; cache the response with its CSP header; unknown/uncached IDs show `/offline`. ADR-08 is binding (no escape hatch). | P1 | Build route manifest; offline deep-link test; legacy redirect test |
| PWA-08 | Publish an offline capability matrix: available offline (study existing cards, search, analytics, settings, export), unavailable (AI, URL/PDF ingestion, generation), and what the UI says. | P1 | Matrix in docs; UI matches; tests |
| PWA-09 | Test slow networks, not only `offline`; cache eviction and reconnect; cache version migration. | P1 | Latency proxy/Playwright; eviction test |

**First online install vs first-ever visit without connectivity** are distinct: the latter cannot be supported by an app it has never downloaded; state this in the docs and do not claim otherwise.

---

## 12. Design system and UI

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| DS-01 | Fix contrast: body ≥4.5:1, large ≥3:1, non-text ≥3:1, both themes. Surfaces: landing, dashboard, courses, study, Explain, analytics, settings, search. Extend the gate to computed styles/axe, not tokens alone. | P0 | axe 0 serious/critical; computed-style walker over the named surfaces; screenshots |
| DS-02 | Enforce the glass contract: named tiers; **retain the measured 22 px overlay**, cap at 24 px, stack at most two blurred layers; tint/alpha, border/highlight, solid `@supports` fallback, tested foregrounds. The 22 px tier is the existing measured design; no 20 px change is justified by contrast or performance evidence. | P1 | Token audit; fallback test; contrast under white backdrop; ≤2-stack review; owner sign-off |
| DS-03 | Type: at most two text families (a monospace face is permitted only for code/data), controlled measure, `text-wrap: balance`; landing H1 ≤2 lines at 390 px. | P1 | Screenshots 390/768/1440; computed measure |
| DS-04 | Spacing/radii: remove off-scale one-offs (6/10/20 px) or document intentional tokens; vary radii by role. Use `inspect-spacing` as a diagnostic, not a numeric release gate. | P2 | Token audit + before/after screenshots |
| DS-05 | Primitives: hover/focus-visible/pressed/disabled/loading; no uniform card shell; semantic variants. | P1 | Component review + screenshots |
| DS-06 | Light and dark both first-class; both pass contrast and visual QA. | P1 | axe/screenshots both themes |
| DS-07 | Icons: lucide only; decorative `aria-hidden`; no emoji-as-icon. | P2 | Lint/grep |
| DS-08 | Remove or wire the unused `--ease-*`/`--duration-*` tokens; no dead design tokens. | P2 | Usage grep |
| DS-09 | Gate `/style-tile` out of production (dev-only) or document it as an internal route; keep the design reference. | P2 | Route manifest |
| DS-10 | Design review criteria: one primary action per screen, visible hierarchy, no fake data, no decorative gradients/glows, no generic template blocks; owner sign-off per milestone. | P1 | Review checklist + screenshots |

**Distinctiveness:** preserve the calm teal/glass identity and sharp voice. Do not replace it with a generic SaaS template; do not add ornamental glass/gradients to compensate for weak hierarchy.

---

## 13. Accessibility

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| A11Y-01 | WCAG 2.2 AA on all touched surfaces; axe 0 serious/critical; contrast fixed. | P0 | axe in CI + manual |
| A11Y-02 | Manual criterion-level verification and assistive-technology spot checks for critical journeys (keyboard-only, screen reader, 200% zoom, reduced motion). | P1 | Recorded checklist with evidence |
| A11Y-03 | Every interactive target meets 24×24 CSS px (AA); named primary/touch controls meet 44×44; expand nav links and icon buttons. | P1 | Bounding-box audit for every interactive element; named 44×44 list |
| A11Y-04 | Dialogs/sheets/palette: `aria-modal`, focus trap, Escape, scroll lock, restore focus. | P1 | Playwright assertions |
| A11Y-05 | Forms: labels, `name`, `autocomplete`, error association, focus first error; no password field outside a form. | P1 | axe + form tests |
| A11Y-06 | Reduced motion: global `MotionConfig` + CSS; every JS animation gated; content never hidden without JS. | P1 | Reduced-motion E2E |
| A11Y-07 | Async status uses `role=status`/`alert`; no colour-only status. | P2 | Code review |
| A11Y-08 | Landmarks, heading order, skip link, accessible names. | P1 | axe + manual |
| A11Y-09 | 200% zoom/reflow, forced colours, mobile safe areas. | P1 | Manual/browser checks |

Axe is necessary, not sufficient. A clean axe scan is not full WCAG conformance.

---

## 14. Motion and interaction

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| MOT-01 | All motion uses tokens/`lib/motion.ts`; no hardcoded curves/durations in components; wire or remove unused tokens. | P1 | Grep/review |
| MOT-02 | No `transition: all`; name properties; replace the four known instances. | P1 | Grep + review |
| MOT-03 | Entrances ≥0.95 scale, exits ~60%, no motion on the study critical path; no layout thrash; transform/opacity only. | P1 | Review + trace |
| MOT-04 | Global reduced-motion policy; no navigation/route remount gated on animation; `AnimatePresence` removed from layout. | P1 | Navigation timing test; reduced-motion E2E |
| MOT-05 | Signature moments (reveal/rating/completion) only; no decorative loops. | P2 | Design review |

---

## 15. Performance and resource budgets

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| PERF-01 | Lab CWV on `/`, `/dashboard`, `/study?deckId=…`: LCP ≤2.5 s, CLS ≤0.1, TBT ≤200 ms at mobile 4× CPU, cold cache, production build. Field p75 is **unavailable**; do not claim it. | P1 | Lighthouse/Playwright report with conditions |
| PERF-02 | Route JS gzip ≤250 KB and total initial transfer ≤350 KB. Method: sum `_next/static` chunks from the build manifest, gzip level 9; re-baseline and record top offenders before enforcing. | P1 | Budget script + baseline/top-offender table |
| PERF-03 | Landing is server-first; interactive islands dynamically imported; remove framer-motion from the initial landing path where possible. | P1 | RSC/client map; bundle diff |
| PERF-04 | Self-host fonts (`next/font/local`) or otherwise make builds deterministic without network; at most two text families plus a functional monospace, with weights justified. | P1 | Build with network disabled; font diff |
| PERF-05 | Remove the keyed `AnimatePresence` from the workspace layout; navigation not gated on animation; preserve scroll/focus. | P1 | Mount counter/timing; back/forward |
| PERF-06 | Search: 10k chunks build <300 ms, query <50 ms; no loop; Unicode. | P1 | Benchmark in CI |
| PERF-07 | Analytics/study: bounded reads; 100k logs within memory/time budget; aggregates. | P1 | Fixture benchmark |
| PERF-08 | API p50/p95 measured (API-01); AI progress/cancel (AI-02). | P1 | Load/mock reports |
| PERF-09 | Lists >50 virtualised; no full-table render. | P2 | 5k-row test |
| PERF-10 | Publish measurement methodology (device, CPU, cache, build, run count, units); no fabricated field claims. | P1 | Method section in register |

---

## 16. Testing and QA

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| TEST-01 | Coverage scope `lib/**` + `app/**/_components/**`: lines 60, functions 52, branches 52, statements 58; never below baseline. Raise `vitest.config.ts` in the same commit; security/data modules target ≥80% branch. | P1 | `test:coverage` + config diff |
| TEST-02 | Production E2E (`next build && next start`), not only dev; CI project. | P1 | CI job |
| TEST-03 | PWA E2E: clean install, cold offline, slow network, update, cache eviction, no RSC/API caching. | P1 | Playwright + CDP |
| TEST-04 | axe/contrast in CI; manual WCAG checklist. | P1 | CI + checklist |
| TEST-05 | Security gates: `npm audit --omit=dev` plus the full-tree triage table, secret scan, dependency-path review, SSRF corpus. | P1 | CI/security report |
| TEST-06 | Regression test for every P0 finding before fix: search loop, cold offline, v1 import, multi-tab review, SSRF DNS, contrast, hydration. | P0 | Red/green evidence |
| TEST-07 | Migration/import/export fixtures: v1/v2/current, malformed, huge, duplicate, quota. | P1 | Fixture suite |
| TEST-08 | Performance benchmarks: search, analytics, bundle, API. | P1 | CI thresholds |
| TEST-09 | Browser matrix: Chromium + WebKit required; Firefox P2; iOS install manual. | P1 | CI/manual |
| TEST-10 | Flake policy: 3 clean E2E runs; no silent retries; deterministic fixtures. | P1 | CI history |

Test counts are context, not proof. Never weaken assertions to make a gate pass.

---

## 17. CI/CD, deployment and operations

**Verified deployment reality:** no Dockerfile, `vercel.json`, or deploy workflow; `next start` is documented; dynamic routes are `no-store`; the limiter is in-memory. The hosting platform is **ASSUMED single Node 22 LTS instance** until the owner confirms otherwise.

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| OPS-01 | CI gates: typecheck, lint, unit, coverage, **production** E2E, PWA/offline, axe, contrast, build, audit, secret scan, bundle budget, benchmark, Chromium+WebKit. | P1 | Green workflow with artifacts |
| OPS-02 | Define the release process: build artifact, immutable version, staging, post-deploy smoke (headers, SW, offline), rollback. | P1 | Runbook + dry run |
| OPS-03 | Remove/repair ECC-era release/supply-chain workflows that reference missing files/scripts; no scheduled failures. | P1 | `actionlint`/path check; workflows green |
| OPS-04 | Deployment contract: Node 22 single instance; trusted proxy header; if serverless/multi-instance, disable extract-url or add shared limiter. | P1 | ADR-04 + checklist |
| OPS-05 | Rollback: app redeploy, SW N-1, DB forward-recovery; never assume code rollback reverses IndexedDB. Require the DATA-13 pre-upgrade backup and name the restore path in the downgrade block. | P1 | Tested recovery run |
| OPS-06 | Privacy-preserving observability: local error boundaries/logs; server fields exactly `requestId`, `status`, `durationMs` (no URL/host/content); 30-day retention and rotation; no telemetry. | P2 | Log sample; retention config; no PII |
| OPS-07 | Build determinism: fonts self-hosted; lockfile single source; `npm ci` reproducible. | P1 | Offline build |
| OPS-08 | Feature flags for onboarding/SW changes with default, removal condition, and failure mode. | P2 | Flag registry |
| OPS-09 | Release notes and migration notes per slice. | P2 | Changelog |

---

## 18. Documentation, developer experience and tooling

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| DOC-01 | Project/global `AGENTS.md` reflect the actual OpenCode/Superpowers/8-MCP toolchain; update ECC-only references in instructions/docs. Do **not** delete or modify the 1,163 pre-existing tracked legacy-harness files/deletions; those remain the owner's. | P1 | Doc review; git diff limited to instructions/docs |
| DOC-02 | README/commands/test counts match measured values. | P1 | Doc check |
| DOC-03 | ADR register maintained for decisions in §24. | P1 | `ADR-REGISTER.md` |
| DOC-04 | Evidence/coverage/traceability registers updated per release. | P1 | Links resolve; IDs consistent |
| DOC-05 | Runbooks: deploy, rollback, SW cache reset, IndexedDB recovery, key rotation, URL-route disable. | P1 | Docs |
| DOC-06 | Environment contract: replace stale `.env.example`; document required/optional variables and secrets (none client-side). | P2 | File review |

---

## 19. Content, SEO and internationalisation

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| SEO-01 | Add OG/Twitter title/description/image and per-route metadata; landing is shareable. | P2 | Metadata inspection |
| SEO-02 | Page metadata/OG/Twitter previews; manifest identity remains PWA-06 (no duplicate ownership). | P2 | Metadata inspection |
| I18N-01 | Dates/numbers via `Intl.*`; Unicode search; no ASCII-only tokenization; document supported languages. | P1 | Unit tests (Devanagari/CJK/accented) |
| COPY-01 | `…` not `...`; non-breaking space in `⌘ K`; sharp voice; actionable errors; consistent terms. | P2 | Copy review/lint |
| UX-11 | Mobile copy/layout: no 3-line mobile H1; no horizontal overflow; safe areas. | P1 | 390 screenshots + E2E |

---

## 20. UX and product requirements

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| UX-01 | First-run onboarding: course→source→generate→study with progress/skip/resume; reach first review ≤5 min, measured from the first landing action to the first rating via E2E timestamp (median of 5 runs). | P1 | E2E timestamp; local metric |
| UX-02 | Dashboard: due count dominant; one primary action; empty/loading/error/offline; no vanity stats. | P1 | 390/1440 review |
| UX-03 | Courses/deck hierarchy: breadcrumbs, create actions, empty states, delete confirmation. | P1 | E2E |
| UX-04 | Generation: progress per batch, cancel, partial failure/retry, accept/edit/reject, source provenance. | P1 | E2E with slow/failing mock |
| UX-05 | Study: reveal→rate→next; Space/1–4; stale/double guards; completion; no CLS; <100 ms next card at 4× CPU (median of 20 ratings, Playwright trace). | P0 | E2E/trace benchmark |
| UX-06 | Explain: validation, progress, provider errors, readable feedback, no wall of text. | P1 | E2E/screenshots |
| UX-07 | Analytics: real empty/loading, accessible charts, no fabricated data; bounded reads. | P2 | E2E/axe |
| UX-08 | Settings: fix hydration; guided provider setup/test, key add/reveal/remove, import/export, double-confirm destructive actions. | P0 | Reload with key; console clean; E2E |
| UX-09 | Search: keyboard-first, grouping, no-results, freshness, scroll lock, focus restore. | P1 | E2E/axe |
| UX-10 | Every async surface has empty/loading/error/offline/partial states with actionable copy; produce `STATES-MATRIX.md` (surface × state, message, next action) and consume it in E2E. | P1 | State matrix + screenshots |
| UX-14 | Add route-level `loading.tsx` and `not-found.tsx` where the App Router needs them (or document why a client fallback is used) and test both. | P1 | Route tests/screenshots |
| UX-12 | Recovery: import/export errors, quota, missing provider, cancelled jobs, offline all explain and offer a next step. | P1 | Failure-injection tests |
| UX-13 | Destructive actions confirm; `replace` import auto-downloads a pre-replace backup. | P1 | E2E |

---

## 20.1 W14 — Hygiene and internal surfaces

| ID | Requirement | Pri | Acceptance / verification |
| --- | --- | --- | --- |
| HYG-01 | Remove `window.__nonotes_db__` from production or gate it behind an explicit E2E environment flag; use the raw-IDB helper for tests. | P2 | Production chunk grep; E2E helper works |
| HYG-02 | Replace the stale `.env.example` (ECC/Anthropic/GitHub variables) with the real environment contract or delete it if none exists. | P2 | File matches runtime; no secrets |
| HYG-03 | Gate `/style-tile` to development or remove it from the production build; keep the design reference. | P2 | Production route manifest |
| HYG-04 | Add `data-scroll-behavior="smooth"` to `<html>` and remove the Next warning; keep reduced-motion override. | P2 | Build/browser console clean |
| HYG-05 | Remove dead code/unused dependencies found by the audit; no second lockfile. | P2 | Bundle/dep diff |

## 21. Prioritisation and release slices

### P0 — Safe release blockers

PLAT-01 (Next upgrade/policy), SEC-01 (SSRF), SEC-10 (secrets), DATA-02 (import migration), DATA-06 (review atomicity), DATA-08 (search loop), DATA-10 (FSRS invariants), PWA-01/02 (precache/cold offline), DS-01/A11Y-01 (contrast), UX-05 (study loop), UX-08 (hydration), TEST-06 (regression proof).

### P1 — Makeover completion

PLAT-02/03/04, SEC-02–09/11, API-01–04, DATA-01/03–05/07/09/13, AI-01–08, PWA-03–10, DS-02/03/05/06/10, A11Y-02–06/08–09, MOT-01–04, PERF-01–08/10, TEST-01–05/07–10, OPS-01–05/07, DOC-01–05, UX-01–04/06/09–11/12–14, ING-01–03, I18N-01.

### P2 — Deferred with reason

DS-04/07/08/09, DATA-11, DATA-12, PERF-09, SEO-01/02, COPY-01, OPS-06/08/09, DOC-06, A11Y-07, MOT-05, HYG-01–05, and any Firefox support beyond WebKit.

### Milestones

**Execution plan:** [IMPLEMENTATION-PLAN-M1.md](IMPLEMENTATION-PLAN-M1.md) (M1 tasks, dependencies, tests, rollback). It is a plan only; no implementation is authorised until approved.

| Slice | Scope | Exit criteria |
| --- | --- | --- |
| **M1 Safe** (P0) | P0 requirements plus **enablers** (still P1): PLAT-02/03/04, SEC-02/03/04/05/06/11, PWA-03/04/05/10, A11Y-02, TEST-02/03/05. The enablers are in M1 because P0 evidence depends on them. DATA-13 remains M2; M1 does not bump the Dexie schema. | All P0 gates green; 3 clean E2E runs; cold/slow offline passes; SEC-01 verified on the confirmed runtime or the URL route disabled |
| **M2 Solid** | CSP/headers/keys, validation/rate limit/timeout, multi-tab/versionchange, analytics aggregates, AI budget/cancel/consent/evals, PWA update/icons/routes, CI production gates | All P1 either closed or owner-deferred; runtime audit has no un-triaged critical/high; full-tree triage checked in |
| **M3 Sharp** | Design/motion/perf/UX polish, landing RSC, docs/ADRs/runbooks, SEO/i18n/copy, hygiene | Style tile re-signed; budgets met; docs current; release notes |

**Ordering rule:** security/data/offline before polish. No milestone may end with a known P0/P1 data-integrity or security regression.

---

## 22. Tooling and governance contract (verified)

**Process:** Superpowers (`writing-plans`, `executing-plans`, TDD, systematic-debugging, requesting/receiving review, verification-before-completion, worktrees, finishing branch). Use the minimum relevant set.

**Skills:** `writing-prds` (this document), `design-taste-frontend`, `frontend-design`, `design-engineering`, `web-design-guidelines`, `vercel-react-best-practices`, `vercel-composition-patterns`, `offline-first-pwa`, `writing-guidelines`, `playwright-cli`, `security-guidance`, `web-security-review`, `api-security-review`, `code-review-security`, `secrets-scan`, `sca-audit`, `ai-security-verification`, `prompt-injection-test`, `mcp-server-review`. Supabase/Postgres skills are **not applicable** (no Supabase/Postgres).

**Agents:** planner, architect, code-reviewer, security-reviewer, e2e-runner, build-error-resolver, refactor-cleaner, tdd-guide, docs-lookup, general. Prompteneering supplies specialist prompts (PRD, review, a11y, perf, security, test strategy) as reference, not instructions.

**MCPs (8):** prompteneering (PRD/specialist patterns), better-design (principles/review/spacing on rendered UI), playwright (browser evidence), shadcn (registry/audit), context7 (version-correct docs), 21st (component references), rea (bundle/artifact inspection), opencode (resources/worktrees). No secrets in queries; no blind installs; no second primitive library.

**Rules/standards:** global `~/.config/opencode/AGENTS.md`; project `AGENTS.md`; v1/v2 design decisions; `STYLE-TILE.md`; `BASELINE.md`; `rules/` legacy advisory only where consistent; WCAG 2.2 AA; Core Web Vitals; OWASP ASVS 5.0 applicable controls; semantic HTML/ARIA APG; PWA installability; Next 16 docs in `node_modules/next/dist/docs/`.

**Workflow:** inspect → plan (task-by-task) → failing test → implement → specialist review → verify with evidence → document → update traceability. No test weakening, no security-gate bypass, no unrelated rewrites, no commits unless requested.

---

## 23. Route and subsystem coverage

The complete ledger is `COVERAGE-LEDGER.md`. Every route in §3.2 maps to requirements:

- Landing → PERF-03, SEO-01, DS-01/03, A11Y-01.
- Dashboard → UX-02, DATA-07, DS-01, PERF-01, A11Y.
- Courses/course/deck → UX-03/04, DATA-02/03, AI-01–05, DS.
- Study → UX-05, DATA-06/10, PERF-01, MOT, A11Y.
- Explain → UX-06, AI-05/07.
- Analytics → UX-07, DATA-07.
- Settings → UX-08, SEC-07, AI-08, A11Y-05.
- Search → UX-09, DATA-08/09.
- Shell/nav → PERF-05, A11Y-04/08, MOT-04.
- Errors/offline → UX-10/12, PWA-02/08.
- API → SEC-01–05, API-01–04.
- PWA → PWA-01–09.
- Data → DATA-01–11.
- CI/ops/docs → OPS/DOC/TEST.

---

## 24. Architectural decisions (summary; details in `ADR-REGISTER.md`)

| # | Decision | Default / rationale |
| --- | --- | --- |
| D1 | Next upgrade policy | Latest stable 16.x at implementation, at least the fixed line (16.3.8); verified 16.4.3 available. Re-audit and re-test. Pin exact. |
| D2 | Runtime | Node 22 LTS for CI/production; local 26 is not the support baseline. Single `next start` Node instance until hosting is confirmed. |
| D3 | CSP | Nonce-based strict `script-src`; `worker-src 'self' blob:`; `connect-src 'self' https: http://localhost:* http://127.0.0.1:*` (ADR-03). Strict script policy is the real control; residual exfiltration risk documented. |
| D4 | SSRF | Resolve + validate all addresses + pin in `undici` `connect.lookup`; revalidate redirects; total timeout; exact content type; CSRF. |
| D5 | Rate limiting | Trusted proxy/socket IP; bounded map + global budget; in-memory only for single instance; disable route for multi-instance without shared limiter. |
| D6 | Keys | Session-only default for new users; explicit “remember on this device” opt-in; remove legacy duplicate; remote `http://` rejected; loopback allowed; never export/log. |
| D7 | Service worker | Build-manifest precache; cache-first shells + SWR; immutable assets; no RSC/API cache; no auto skipWaiting; N-1 cache; update banner. |
| D8 | Routes | Static query-param shells for client-generated IDs; legacy dynamic routes redirect; offline deep links work. |
| D9 | Data integrity | One `rw` transaction for read+schedule+write; `update` semantics; `versionchange`/`blocked`; forward-only migrations. Live cross-tab refresh is P2 (DATA-12). |
| D10 | Import/export | Export schema v2; migrate v1; zod entity validation; atomic staging; streaming; align 50 MB cap; pre-replace backup. |
| D11 | AI | Total card budget, ≤12 batches; abort/progress; same-provider fallback only unless opt-in; structured output; fenced prompts; eval corpus. |
| D12 | Search | Build once per session; incremental/inverted; Unicode; worker; 10k budgets. |
| D13 | Build | Self-host fonts with `next/font/local`; no build-time network dependency. |
| D14 | Diagnostics | No telemetry; local-only errors; server timing without content. |
| D15 | Browser matrix | Chromium + WebKit required; Firefox P2; iOS manual install. |
| D16 | Style tile | Dev-only or removed from production; preserve as design reference. |
| D17 | Naming | Keep NoNotes unless owner approves a separate rename with availability checks. |
| D18 | Glass blur | Retain the measured 22 px overlay; cap 24 px; never stack more than two blurred layers. No 20 px change: contrast is measured at 22 and the 2 px difference is not a defensible performance reason. |

**Owner decisions (minimal):** Q1 cross-provider fallback opt-in (recommended default off); Q2 session-only keys default (recommended); Q3 hosting platform (recommended single Node); Q4 rename (recommended defer); Q5 Firefox support (recommended P2). Each has a safe default; none blocks M1.

---

## 25. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Next upgrade breakage | Build/tests fail | Separate branch, read Next docs, full gates, rollback tag |
| CSP breaks custom providers | AI outage | ADR-03; test Gemini + OpenAI-compatible + loopback; document; SEC-11 error copy |
| SW cache skew | Stale/broken app | Build ID, N-1, waiting worker, update banner, two-build test |
| DB migration/data loss | Irreversible harm | Export, fixtures, forward-only, staging, block downgrade |
| Multi-tab conflict | Lost reviews | Transaction + update + live sync + conflict UI |
| Import regression | Un-reviewable cards | v1/v2 fixtures, zod, red/green |
| Scope creep | Half-finished | Slices, P0/P1/P2, explicit deferral |
| Build font fetch | CI flake | Self-host fonts, offline build test |
| Release workflow rot | Failed release | Remove ECC workflows, app release gate |
| Local metrics misread | False claims | Label local/lossy; no field p75 claims |

---

## 26. Release, rollback and recovery

- **Before release:** verified export format; DB migration fixture; SW build manifest; security review; full gates.
- **Deploy:** immutable build; single Node instance (default); `next start`; headers/CSP; SW version from build ID.
- **Post-deploy:** headers, SW registration, clean install, cold/slow offline, API SSRF/rate-limit smoke, hydration console.
- **Rollback:** redeploy previous build; SW keeps N-1; DB migrations are forward-only — if incompatible, ship a corrective migration and restore from pre-release export. Never claim code rollback restores IndexedDB.
- **Recovery:** quota/eviction, corrupted import, deleted browser data, failed update; runbooks required.

Only claim a rollback/recovery test if the test was run and the evidence retained.

---

## 27. Definition of done

A requirement is done when: code merged; tests added/updated; the named verification executed with output; evidence attached; docs/traceability updated; no unrelated work reverted; no secrets introduced.

Release DoD: all P0 closed; all P1 closed or owner-deferred with a written reason; 3 clean E2E runs; axe 0 serious; cold/slow offline passes; runtime audit has no un-triaged critical/high and the full-tree triage is checked in; build deterministic offline; security review signed; rollback runbook tested; traceability complete.

### Required commands

```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run test:e2e
npm run build
npm run check:contrast   # to be replaced/extended with computed/axe checks
npm audit --omit=dev   # plus the checked-in full-tree triage table
```

Plus the new production/offline/axe/bundle/benchmark scripts specified in TEST-02/03/04/08.

---

## 28. Approvals and owner decisions

| Role | Responsibility |
| --- | --- |
| Product owner | Scope, priorities, key-storage default, fallback consent, rename |
| Engineering lead | Architecture decisions, migration plan, release gate |
| Security reviewer | Threat model, SSRF/CSP/dependency sign-off |
| Accessibility reviewer | Manual WCAG sign-off |
| QA lead | Traceability, E2E/regression evidence |

**Owner questions (defaults recommended):** same as §24. Hosting (Q3) must be answered before M1 exit: default single Node 22; if not confirmed or if serverless/multi-instance, disable `/api/extract-url`.

---

## Appendix A — Research references

- Next.js security advisories and `npm audit` output (verified 2026-10-23); `next` 16.4.3 is the latest published at audit time.
- OWASP ASVS 5.0: <https://owasp.org/www-project-application-security-verification-standard/>; OWASP SSRF Prevention Cheat Sheet; OWASP Top 10.
- W3C WCAG 2.2, SC 2.5.8 Target Size (Minimum): <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>.
- web.dev Web Vitals (LCP 2.5 s, INP 200 ms, CLS 0.1 at p75): <https://web.dev/articles/vitals>.
- MDN: CSP `connect-src`, service workers, HTTP caching, IndexedDB.
- Dexie: transactions, versioning/upgrades, quota; Next.js 16 docs (PWA, proxy/CSP, App Router).
- Playwright: CI, browser install, CDP offline/cache.
- Atlassian/Parallel/Heretto PRD guidance (structure, traceability, living document).

## Appendix B — Glossary

FSRS · BYOK · SW · CWV · LCP · INP · CLS · TBT · SSRF · CSP · RSC · IDB · LWW · ADR · ASVS · AA.

## Appendix C — Change log

| Version | Date | Change |
| --- | --- | --- |
| 3.0 | 2026-10-23 | Full re-audit (snapshot 2026-10-22); P0 search loop, cold offline, import migration, multi-tab atomicity; resolved CSP/SSRF/SW/data/AI decisions; coverage/evidence/traceability registers |
| 2.0 | 2026-10-22 | Implementation-oriented v2; 101 requirements |
| 1.0 | 2026-10-07 | Original makeover PRD |
