# NoNotes M1 — Verification Evidence

**Date:** 2026-10-24  
**Branch:** `gen-makeover-phase-5` at `cff4cc4`  
**State:** M1 P0 implementation complete except the explicitly listed manual/owner gaps.

This file records commands actually run and their inspected results. It is not a
substitute for a deployment sign-off.

## Gate results

| Gate | Command | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0, 0 warnings |
| Unit | `npm test` | 47 files, **450 passed** |
| Coverage | `npm run test:coverage` | statements 59.73, branches 49.57, functions 53.70, lines 60.76 — above the ratchet |
| Build | `npm run build` | exit 0; postbuild generated the worker |
| Dev E2E | `npm run test:e2e` | **137 passed** (production-only spec excluded by config) |
| Production E2E | `npm run test:e2e:prod` | **4 passed** |
| Keyboard E2E | included in `npm run test:e2e` (`a11y-keyboard.spec.ts`) | 2 passed |
| Runtime audit | `npm audit --omit=dev` | **1 moderate** (`qs`, advisory added 2026-10-29); 0 high/critical. Earlier M1 run was 0; this is a current advisory refresh, not a regression in source. |
| Full audit | `npm audit` | 15 (0 critical, 7 high, 5 moderate, 3 low) — dev tooling; triaged below |

## What changed, by P0

| P0 | Evidence |
| --- | --- |
| PLAT-01 | Next **16.4.3**, zod **4.6.7**, `@google/genai` **2.31.0**, MCP SDK **1.32.2**, Playwright **1.62.1**; runtime audit 0 after `fast-uri` 3.1.9 override. |
| SEC-01 / SEC-10 | `lib/security/ip.ts` separates IPv4/IPv6 block lists, validates **every** DNS answer, and pins `http(s).request` through `pinnedLookup`; `safe-fetch.ts` limits to HTTP(S), standard ports, 3 redirects, 15 s, 2 MB, identity encoding, and exact text content types. Route requires JSON, CSRF double-submit token, rate limits, and is disabled in production unless `EXTRACT_URL_ENABLED=true`. |
| DATA-02 / DATA-10 | `migrateExport()` writes migrated v2 data (not the raw v1 payload); v1→v2 FSRS equivalence is tested against the Dexie upgrade fixture; export version is 2. |
| DATA-06 | `recordReview()` reads, schedules and writes inside one Dexie transaction; `update()` prevents resurrection; `versionchange` closes the connection. 15 repository tests pass. |
| DATA-08 | Removed notify-on-rebuild and the palette rebuild subscription; one cached build plus generation guard and repository invalidation. |
| PWA-01 / PWA-02 | Generated versioned `public/sw.js` (build ID in bytes), 53 precache entries, all 21 page scripts cached, RSC/API excluded, stale generation cleanup, `/offline`, explicit update banner (`skipWaiting` on user action). Cold-cache offline reload + search proven in production E2E. |
| DS-01 / A11Y-01 | Replaced opacity-reduced muted/sidebar text with full contrast tokens. Axe: **0 violations** on `/dashboard`, `/courses`, `/study`, `/feynman`, `/analytics`, `/settings`, `/` in both themes; `npm run check:contrast` passes. Keyboard skip link and modal focus/restore proven by E2E. |
| UX-05 | Existing study keyboard flow remains green in the full E2E suite (reveal, 1–4 ratings, completion, reduced motion). |
| UX-08 | Settings hydration root cause fixed by default-state + post-mount load; deterministic `renderToString`/`hydrateRoot` test and production hydration E2E. |
| TEST-06 | Failing-first tests added for search loop, import FSRS, review transaction, hydration, contrast, SSRF, CSP/CSRF, offline and update. |

## Security audit triage

- Runtime `npm audit --omit=dev`: **1 moderate** (`qs`) as of 2026-10-29; earlier verification was 0. Triage is recorded in `docs/archive/overnight/REPORT.md`.
- Full tree: 7 high / 5 moderate / 3 low remain in development/build tooling.
  They are not shipped in the runtime dependency graph. Re-check before the next
  release; do not lower the runtime gate.

## Post-M1: browser-direct AI providers

- Encrypted AES-256-GCM provider vault (WebCrypto + IndexedDB) with legacy
  migration, fresh nonces, authenticated format and non-extractable device key.
- 20-provider catalogue: **15 direct**, **3 chat-direct/manual-model**, **2
  connector-only**; exact CORS matrix in `docs/research/ai-provider-browser-direct.md`.
- Debounced, cancellable browser-direct model discovery; direct chat; no
  `/api/ai` route and no keys in NoNotes server requests.
- E2E `provider-direct.spec.ts` proves the provider request URL, no `/api/ai`
  call, no key in localStorage/ciphertext, and reload persistence.
- Settings UI review: taste-skill app gate **0 FAIL/0 WARN** at 1440/768/390;
  AI Provider comprehension passes; full details in
  `docs/archive/generational-makeover/UI-REVIEW-AI-PROVIDER.md`. Better Design
  `inspect-spacing` is unmeasured because the free-query quota was exhausted.

## Known gaps / limits

1. **Hosting mode is unconfirmed.** The safe default is a single Node 22 process
   with URL extraction disabled. `TRUST_PROXY=true` must only be set behind a
   proxy that overwrites `x-forwarded-for`.
2. **CSP exception:** `connect-src` allows `http:`/`https:` because users can
   configure arbitrary AI provider origins; `style-src` allows `'unsafe-inline'`
   for component style attributes. Scripts use nonce + `strict-dynamic`. This is
   documented rather than pretending the policy is stricter than it is.
3. **Service-worker update banner** is unit-tested and worker bytes are proven
   to change between builds, but the two-server “old tab → waiting worker →
   reload” path has not been driven end-to-end in Playwright.
4. **Manual assistive-technology pass** (VoiceOver/NVDA) has not been run.
   Automated axe + keyboard checks pass.
5. Local Node is 26.7.0, which triggers the declared `>=22 <23` engine warning;
   CI and the target runtime use Node 22.
6. Cross-provider AI fallback and session-only API keys remain product-owner
   decisions deferred by the M1 plan; existing provider settings were preserved.
7. `public/sw.js` is a generated artifact from `scripts/build/build-sw.mjs`. Rebuild
   after changing the shell; do not hand-edit it.

## Reproduce the P0-critical checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run test:e2e:prod
npm run check:contrast
npm audit --omit=dev
```
