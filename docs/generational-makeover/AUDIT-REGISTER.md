# NoNotes — Audit and Evidence Register

**Date:** 2026-10-22
**Repository:** `/home/raghav/Raghav/NoNotes`
**Commit:** `cff4cc4` on `gen-makeover-phase-5`
**PRD:** `PRD-V3.md`
**Method:** primary source inspection, fresh commands, production browser runs, axe-core, Playwright, independent read-only security/architecture reviews.
**No application source was modified.**

---

## 1. Baseline measurements

| Check | Command / method | Result | Status |
| --- | --- | --- | --- |
| Git state | `git status --porcelain` | 37 modified, 1,163 deleted, 7 untracked; 1,588 tracked | Pre-existing; preserved |
| Typecheck | `npm run typecheck` | exit 0 | Pass |
| Lint | `npm run lint` | exit 0 | Pass |
| Unit | `npm run test:coverage` | 39 files, 388 tests, exit 0 | Pass |
| Coverage | `npm run test:coverage` | 55.41 lines / 48.42 functions / 48.48 branches / 55.89 statements | Passes ratchet; thin |
| Token contrast | `npm run check:contrast` | exit 0, "all pairings meet target" | Passes tokens; misses rendered opacity |
| Build (first) | `npm run build` | **exit 1** — `next/font` failed to fetch Geist, Geist Mono, Space Grotesk | Fail (network) |
| Build (retry) | `npm run build` | exit 0, compiled | Pass |
| Build (current, 2026-10-23) | `npm run build` | exit 0; normal build reproducible now | Pass now; the 2026-10-22 failure was not reproduced |
| E2E | `npm run test:e2e` | 133/133, 2.9 min, Chromium 1234 | Pass; dev server only |
| Audit (prod) | `npm audit --omit=dev` | 2 critical, 5 high, 4 moderate, 11 total | Fail gate |
| Audit (full) | `npm audit` | 2 critical, 13 high, 10 moderate, 3 low, 28 total | Triage required |
| axe dashboard light | axe 4.10.2, WCAG 2.1/2.2 A/AA | 4 serious `color-contrast` nodes | Fail |
| axe dashboard dark | same | 4 serious `color-contrast` nodes | Fail |
| axe settings light | same | 4 serious `color-contrast` nodes | Fail |
| axe settings dark | same | 4 serious `color-contrast` nodes | Fail |
| Touch targets | better-design `inspect-spacing` at 390 px (prior audit) | 32-36 px controls, below the 44 px target | Prior-audit evidence; confidence medium — A11Y-03 must re-measure |
| Search loop | monkey-patch `db.chunks.toArray`/`flashcards.toArray` for 2 s | 4,720 rebuilds in 2 s -> 4,720 reads per table, 9,440 total | P0 |
| Cold cache | unregister SW, delete caches, reload, inspect scripts | SW cache 0/22 required scripts measured; browser HTTP cache still served scripts, so the full cold-install outcome is unverified | P0; PWA-02 must isolate with CDP/profile clearing |
| Offline reload | same, `context.setOffline(true)` | shell/title loaded; RSC requests and `icon-192.svg` failed; palette opened only via HTTP cache | P0 risk; PWA-02 must isolate with CDP/profile clearing |
| Hydration | localStorage key present, reload `/settings`, console | React error #418; "API keys (1)"; `useState(() => getProviderConfig())` cause suspected, not established | P0 (F-14) |
| Route JS gzip | build HTML parse | landing 238 KB; dashboard 299; courses 307; study 300; feynman 309; analytics 300; settings 310 | Baseline |
| Production transfer | prior browser run | 356.8 KB total, DCL 101 ms, load 319 ms, CLS 0.000 | Lab, single run |
| Toolchain precision | `ls ~/.agents/skills`; Superpowers manifest; MCP config | Superpowers v7.0.0 ships **15 skills**; `~/.agents/skills` holds **37 skill directories**; **8 MCP servers connected**. Counts are different scopes, not a contradiction: 15 = Superpowers package skills, 37 = every installed skill directory | Reference; reconciled |
| Next latest | `npm view next version` | 16.4.3 | Reference |

---

## 2. Findings

Legend — **Evidence:** P = primary run, I = independent read-only review, S = source inspection. **Confidence:** high/medium/low.

| ID | Finding | Sev | Evidence | Confidence | Disposition | Requirement |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Search index rebuild loop | P0 | P (4,720 rebuilds/2 s; 9,440 reads total), S (`command-palette.tsx:53-59`, `index.ts:174`) | High | Fix before release | DATA-08 |
| F-02 | Cold offline not self-sufficient | P0 | P (0/22 scripts), S (`sw.js:9-19`) | High | Fix | PWA-01/02 |
| F-03 | v1 import bypasses FSRS backfill; data-loss outcome code-confirmed, runtime observed once by independent review, fixture not re-run | P0 | S (`data-import.ts:71-134,281-336`; `db/index.ts:45-58`), I runtime (single observation) | High (code) / medium (runtime) | Fix + migrate; DATA-02 must reproduce with a v1 fixture first | DATA-02 |
| F-04 | Review read-modify-put outside transaction; no versionchange | P0 | S (`review-repository.ts:30-68`), I | High (race narrow) | Fix | DATA-06 |
| F-05 | DNS-based SSRF | P0 if deployed | S (`route.ts:58-110,216-222,303`), I probes | High | Fix | SEC-01 |
| F-06 | Spoofable rate limit/unbounded map | P1 | S (`route.ts:169-177`, `rate-limit.ts`) | High | Fix | SEC-03 |
| F-07 | Body-read timeout, redirect protocol, `*/*` | P1 | S (`route.ts:249-275,303,329-336`) | High | Fix | SEC-05 |
| F-08 | No CSRF/Origin/content-type gate | P1 | S (`route.ts:179-196`) | High | Fix | SEC-04 |
| F-09 | Missing CSP/HSTS/frame | P1 | P headers, S (`next.config.ts:3-19`) | High | Fix | SEC-06 |
| F-10 | Keys in localStorage; remote http | P1 | S (`ai/config.ts:32,59,101`; `openai-compatible.ts:48-53,209`) | High | Policy + CSP | SEC-07/AI-08 |
| F-11 | Prompt injection/unbounded output | P1 | S (`gemini.ts:23-50,117`; `provider.ts:23-30`) | High | Fix | AI-05/04 |
| F-12 | AI cardCount per batch/cancel/fallback | P1 | I (mock), S (`generation.ts:110-188`; `registry.ts`) | High | Fix | AI-01/02/03 |
| F-13 | Contrast failures | P0 | P axe 4×2 themes | High | Fix | DS-01/A11Y-01 |
| F-14 | Settings hydration React #418 (symptom P0); `useState(() => getProviderConfig())` cause **suspected, not established** | P0 | P console #418; S cause hypothesis | High (symptom) / medium (cause) | Fix; UX-08 must add a minimal repro to establish the cause | UX-08 |
| F-15 | SVG-only icons/no Apple icon/dark theme color | P1 | S manifest/layout; P 404 | High | Fix | PWA-06 |
| F-16 | SW update/skipWaiting/N-1 | P1 | S (`sw.js:24-43`) | High | Fix | PWA-04 |
| F-17 | Dynamic routes no-store/no offline deep link | P1 | S routes; P headers/offline | High | ADR + fix | PWA-07 |
| F-18 | Analytics full-table scans | P1 | S (`analytics-dashboard.tsx:25-30`) | High | Fix | DATA-07 |
| F-19 | Search O(D×T), ASCII tokenizer | P1 | S (`search.ts:15,143-156`), I benchmark | High | Fix | DATA-09 |
| F-20 | CI dev-only; no PWA/axe/audit | P1 | S `ci.yml`, `playwright.config.ts` | High | Fix | TEST-02/03/04 |
| F-21 | Broken ECC release workflows | P1 | S missing paths | High | Remove/repair | OPS-03 |
| F-22 | Build depends on Google Fonts | P1 | P fail→retry pass | High | Self-host | PERF-04/PLAT-04 |
| F-23 | Workspace layout remount/animation gate | P1 | S (`layout.tsx:1-28`) | High | Refactor | PERF-05 |
| F-24 | `__nonotes_db__` production hook | P2 | S (`db/index.ts:96-99`) | High | Gate/remove | HYG-01 |
| F-25 | Stale export APP_VERSION; 50 MB mismatch | P1 | S (`data-export.ts:14-17`; `data-import.ts:359`) | High | Fix | DATA-04 |
| F-26 | Next advisories: `next/og` RCE fixed in **16.3.6**; Image Optimization SSRF fixed in **16.3.8**; **16.4.3** is the verified latest target | P0 policy | P audit; S no reachable paths (`next/og`, `next/image`, ISR not used) | High (reachability low) | Upgrade to 16.4.3 | PLAT-01 |
| F-27 | Transitive tree: `npm audit --omit=dev` 11 total (2 critical, 5 high, 4 moderate); full tree `npm audit` 28 total (2 critical, 13 high, 10 moderate, 3 low), including `zod` and `body-parser` | P1 | P `npm audit --omit=dev`; P `npm audit`; P `npm ls` | High | Policy/upgrade | PLAT-03 |
| F-28 | Unbounded import/raw duplication | P1 | S (`data-import.ts`; schema) | High | Fix | DATA-03/05 |
| F-29 | No multi-tab live sync | P2 | S | High | Fix | DATA-12 |
| F-30 | No `/offline` fallback | P0 | S `sw.js` | High | Fix | PWA-02 |
| F-31 | Manifest icon fails offline | P1 | P console | High | Fix | PWA-06 |
| F-32 | `transition-all` ×4 | P1 | S | High | Fix | MOT-02 |
| F-33 | Unused motion tokens | P1 | S grep | High | Wire/remove | MOT-01 |
| F-34 | Stale `.env.example` | P2 | S | High | Replace | HYG-02 |
| F-35 | `/style-tile` in prod | P2 | P build routes | High | Gate | HYG-03 |
| F-36 | Landing client-only/no OG | P1 | S | High | Refactor | PERF-03/SEO-01 |
| F-37 | Scroll warning | P2 | P build log | High | Fix | HYG-04 |
| F-38 | Inputs lack name/autocomplete | P1 | S | High | Fix | A11Y-05 |
| F-39 | `Loading...`/`⌘K` copy | P2 | S | High | Fix | COPY-01 |
| F-40 | Deployment contract absent | P1 | S | High | ADR-04 | API-03/OPS-04 |

---

## 3. Refuted, narrowed or uncertain findings

| Prior claim | Result | Evidence |
| --- | --- | --- |
| “Redirects are followed without revalidation” | **False** — `redirect: "manual"` + per-hop hostname validation; the gap is DNS, not redirects | `route.ts:260,284-310`; tests |
| “No response-size limit” | **False** — 2 MB streaming cap | `route.ts:354`; tests |
| “No request timeout” | **Narrowed** — 15 s covers DNS/connect/headers; body read is unbounded | `route.ts:249-275,349-361` |
| “No rate limiting” | **Narrowed** — limiter exists but is spoofable | `rate-limit.ts` |
| “Keys are exported” | **False** — export enumerates data tables only | `data-export.ts` |
| “Secrets committed” | **False** — no key patterns in tree/HEAD | `git grep`; security review |
| “XSS via extracted content” | **False** — rendered as text; only static theme script uses `dangerouslySetInnerHTML` | `layout.tsx:59` |
| “Next RCE/SSRF exploitable now” | **Not confirmed** — no `next/image`, `next/og`, ISR/`use cache`; upgrade still required | source review |
| “Proxy-addr/MCP SDK affects running app” | **Not confirmed** — path present via `@google/genai`, not imported into app chunks | `npm ls`; bundle grep |
| “SW caches private study data” | **Not confirmed** — Dexie not intercepted; latent hazard for future GET APIs | `sw.js`; no GET API |
| “10 light contrast nodes” (v2) | **Not reproduced** on dashboard/settings; current axe finds 4 per page/theme at 4.21:1. Finding remains | axe runs |
| “No security headers at all” | **False** — 3 present; CSP/HSTS/frame missing | `next.config.ts`; headers |

---

## 4. Independent review artifacts (read-only)

Two specialist reviews were run in separate contexts and did not modify the repository:

- **Security review:** confirmed F-05/F-06/F-07/F-08/F-09/F-10/F-11/F-26/F-27, plus import validation and SW caching hazards; listed prior findings it could not confirm.
- **Architecture review:** confirmed F-01/F-02/F-03/F-04/F-17/F-18/F-19/F-20/F-21/F-22/F-23, AI batch/cancel/fallback, search loop, and cold-offline cache counts. It ran a production server and a mock provider, then stopped them.

Their raw outputs are not copied into this repository; the claims above were re-checked against source and fresh commands where marked P. Independent-only runtime observations are marked I.

---

## 5. Limitations and unverified areas

- **Field Core Web Vitals are unavailable.** No CrUX/RUM/telemetry; all performance numbers are lab or local. Do not claim p75 field.
- **Cold offline is only partly verified.** The SW cache held 0/22 required scripts, but the browser HTTP cache still served scripts, so a full cold-install failure is not proven. PWA-02 must isolate it with CDP or a fresh browser profile that clears the HTTP cache as well.
- **SSRF exploit** was confirmed by filter logic and local probes (`localtest.me`, `nip.io`), but no cloud metadata endpoint or external attack was exercised.
- **Multi-tab lost update** is confirmed by code; the precise interleaving was not deterministically reproduced in a browser.
- **Import v1 data loss** is code-confirmed; the runtime failure was observed once by the independent architecture review, and this register did not re-run the fixture. DATA-02 must reproduce it before the fix is accepted.
- **Hydration #418** is a confirmed console symptom; the `useState(() => getProviderConfig())` cause is suspected from source inspection, not established. UX-08 requires a minimal repro that isolates it.
- **Touch targets** rest on prior-audit better-design `inspect-spacing` evidence (32-36 px controls at 390 px); they were not re-measured in this run. A11Y-03 must re-measure.
- **iOS installation** was not tested on a physical device; Chrome installability was not re-queried in this run.
- **Screen-reader testing** was not performed; axe and keyboard checks only. WCAG conformance is not claimed.
- **WebKit/Firefox** were not run; E2E is Chromium only.
- **Build** failed once on font fetch and passed on retry; a normal build on 2026-10-23 exited 0. This proves build-time network dependence, not a deterministic code failure. Exact error: `next/font: error: Failed to fetch Geist/Geist Mono/Space Grotesk from Google Fonts. If you are offline or behind a proxy, self-host the font with next/font/local...` Next 16.4.3 contains an extensionless Google-font URL fix (#100277), but the observed failure is a fetch failure; 16.4.3 is **not proven** to fix it. Self-hosting is the deterministic remedy.
- **Multi-instance/serverless** rate limiting was not tested; the deployment platform is unknown.
- **Search benchmark** on a mid-range phone is extrapolated from desktop Node; not measured on device.
- **Production transfer** is one local run; not a field measurement.

---

## 6. Research references

| Topic | Source | Accessed |
| --- | --- | --- |
| Next advisories / versions | `npm audit`, `npm view next version`, GitHub advisories | 2026-10-22 |
| SSRF prevention | OWASP SSRF Prevention Cheat Sheet; OWASP ASVS 5.0 | 2026-10-22 |
| CSP / headers | MDN CSP `connect-src`; Next.js 16 `proxy.ts` docs | 2026-10-22 |
| WCAG 2.2 | W3C SC 2.5.8 Understanding | 2026-10-22 |
| Core Web Vitals | web.dev Web Vitals | 2026-10-22 |
| Service workers/caching | MDN Service Worker API; offline-first PWA skill | 2026-10-22 |
| Dexie migrations/transactions | Dexie docs (versioning, transactions, quota) | 2026-10-22 |
| Playwright CI/offline | Playwright docs | 2026-10-22 |
| PRD practice | Atlassian, Parallel, Heretto guides | 2026-10-22 |

---

## 7. Reproduction commands

```bash
git status --porcelain=v1
npm run typecheck
npm run lint
npm run test:coverage
npm run check:contrast
npm run build
npm run test:e2e
npm audit --omit=dev
npm audit
```

Browser evidence: Playwright MCP/Chromium against `next start`; axe injected at runtime; search loop measured by monkey-patching `db.chunks.toArray` and `db.flashcards.toArray` for 2 seconds; cold cache measured after unregistering the worker and deleting caches.

### Mechanical verification

The consistency check is reproducible as follows: count requirement IDs and priority tiers once each across `PRD-V3.md`; match every finding ID against `TRACEABILITY-MATRIX.md` §A and every P0/P1 requirement ID against §B; lint the registers.

- **135 requirements** — 14 P0, 99 P1, 22 P2 (requirement tables in `PRD-V3.md`, excluding finding IDs).
- **0 duplicate IDs** across `PRD-V3.md`, `AUDIT-REGISTER.md`, `TRACEABILITY-MATRIX.md`, `ADR-REGISTER.md`, `COVERAGE-LEDGER.md`.
- **Every P0/P1 requirement appears in the matrix** (§B); **0 missing traceability references**.
- **Severity alignment:** F-04 and F-14 are P0; F-23, F-32, F-33, F-36 and F-38 are P1.
- **Lint:** `markdownlint -c /tmp/opencode/mdlint.json` over `PRD-V3.md`, `AUDIT-REGISTER.md`, `COVERAGE-LEDGER.md`, `TRACEABILITY-MATRIX.md`, `ADR-REGISTER.md`, `SECURITY-THREAT-MODEL.md`, `STATES-MATRIX.md` exits 0 (MD013 line length disabled).

**No application source, schema, environment, dependency or database was modified during this audit.**
