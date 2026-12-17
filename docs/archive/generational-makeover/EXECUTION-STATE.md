# NoNotes — Execution State

**Updated:** 2026-10-29  
**Branch:** `gen-makeover-phase-5` at `cff4cc4`  
**Working tree:** uncommitted; pre-existing deletions preserved (1,163 `D`), plus the makeover/M1 edits and new files. No commits, pushes or deploys.  
**Current phase:** M1 P0 complete; browser-direct AI provider and Settings UI review implemented; M1 closeout remaining.

## Resume point

The M1 P0 implementation is complete and the evidence is in
`docs/archive/generational-makeover/M1-EVIDENCE.md`. The next work is the explicitly
listed closeout/owner items, then M2. Do not re-run the upgrade from scratch.

## Completed

- **T01** dependency/security baseline: Next 16.4.3, zod 4.6.7, `@google/genai`
  2.31.0, MCP SDK 1.32.2, Playwright 1.62.1, `fast-uri` 3.1.9 override.
  Runtime audit was **0** at M1 verification; the 2026-10-29 advisory refresh reports **1 moderate `qs`**, triaged in `docs/archive/overnight/REPORT.md`.
- **T02** self-hosted Geist/Geist Mono/Space Grotesk WOFF2; no
  `next/font/google`; OFL licences; `scripts/checks/check-fonts.mjs`.
- **T04** search loop/freshness: no rebuild notification loop, generation-guarded
  cache, repository invalidation; regression test.
- **T05** import v1→v2: migrated data is written; FSRS equivalence and v2 export.
- **T06** atomic review transaction, no lost update/resurrection, versionchange.
- **T07** contrast tokens; axe 0 on all tested routes/themes; computed contrast
  script passes.
- **T08** settings hydration (#418) deterministic repro and fix.
- **T09a/T09b** generated versioned service worker, 53 precache entries, cold
  offline shell/search, `/offline`, update banner, stale cache limiting.
- **T10a/T10b** DNS validation + pinned connections, redirect/port/size/time
  limits, rate limiting, CSRF, production default-off URL route.
- **T11a/T11b** nonce CSP via Next 16 `proxy.ts`, HSTS/XFO/nosniff, double-submit
  CSRF cookie/header wired through the URL extractor.
- **T03/T12** production Playwright config/spec (CSP, CSRF, private URL, cold
  offline); CI job added. Dev E2E config ignores production-only spec.
- **T13/T15** axe plus keyboard skip-link/modal checks; existing study E2E green.
- **AI providers** encrypted browser vault, 20 presets, measured CORS statuses,
  browser-direct discovery/chat, no server AI route.
- **Settings UI review** taste-skill app gate clean at 1440/768/390; AI panel
  comprehension passes; Better Design spacing blocked by free-query quota.
- **Visual closure** LCP now measured (lab medians: 104/188 desktop, 84/56 mobile);
  token sweep reduced arbitrary utilities to 5 justified exceptions; bundle
  remains +11.5 KB gzip over the ~8 KB effect budget; hover sweep partial.
- **AI-01** total card budget allocated across batches; 12-call guard.
- **AI-02 partial** abort signal/Stop control between map calls; provider-level
  abort still pending.

## Verified gates

- `npm run typecheck` — 0
- `npm run lint` — 0
- `npm test` — **450 passed / 47 files**
- `npm run test:coverage` — statements 59.73, branches 49.57, functions 53.70,
  lines 60.76 (above ratchet)
- `npm run build` — 0; postbuild generated 56-entry worker
- Dev E2E — **137 passed**
- Production E2E — **4 passed**
- Keyboard checks — included in the 136 dev E2E
- `npm audit --omit=dev` — **1 moderate** (`qs`, advisory refreshed 2026-10-29; earlier 0)
- `npm run check:contrast` — OK

## Remaining closeout

1. Owner confirms hosting/reverse-proxy mode; keep URL extraction disabled until
   then. If enabling, set `EXTRACT_URL_ENABLED=true` only with `TRUST_PROXY`
   verified and outbound egress policy tested.
2. Manual assistive-technology pass (NVDA/VoiceOver) and 200% zoom review.
3. Two-server service-worker update drill (old tab → waiting worker → reload).
4. Decide M2 items: cross-provider AI fallback consent, session-only keys,
   Dexie DATA-13, WebKit/iOS, CSP `connect-src` per-provider allowlist.
5. Re-run full-tree audit before release; do not weaken the runtime gate.

## Known limitations

- CSP `connect-src` is broad (`http:`/`https:`) because provider origins are
  user-configured; `style-src` keeps `'unsafe-inline'` for style attributes.
- Local Node 26 triggers the declared Node 22 engine warning; CI/target is 22.
- `public/sw.js`/`sw-manifest.json` are generated artifacts.
- No production deployment or analytics proof exists.
