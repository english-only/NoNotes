# NoNotes — Architecture Decision Register

**Status:** Proposed with the PRD v3. These decisions become binding when the PRD is approved. Each has a safe default; owner-only choices are marked.

| ADR | Decision | Status |
| --- | --- | --- |
| ADR-01 | Dependency and framework patch policy | Proposed |
| ADR-02 | Runtime and deployment model | Proposed |
| ADR-03 | CSP with BYOK AI endpoints | Proposed |
| ADR-04 | SSRF-safe outbound fetching | Proposed |
| ADR-05 | Rate limiting and trusted client identity | Proposed |
| ADR-06 | Provider-key storage | Proposed |
| ADR-07 | Service-worker strategy and update lifecycle | Proposed |
| ADR-08 | Static route shells for client-generated IDs | Proposed |
| ADR-09 | Database atomicity, migrations and multi-tab | Proposed |
| ADR-10 | Import/export format and recovery | Proposed |
| ADR-11 | AI budgets, cancellation and fallback | Proposed |
| ADR-12 | Search architecture | Proposed |
| ADR-13 | Fonts and reproducible builds | Proposed |
| ADR-14 | Diagnostics and privacy | Proposed |
| ADR-15 | Browser/device support | Proposed |
| ADR-16 | Internal style-tile route | Proposed |
| ADR-17 | Product naming | Deferred / owner |
| ADR-18 | Glass blur cap | Proposed |

---

## ADR-01 — Dependency and framework patch policy

**Context:** Next 16.3.5 is inside the affected range for critical/high advisories (RCE in `next/og`, SSRF in Image Optimization, cache/metadata issues). The app does not currently use the vulnerable paths (`next/image`, `next/og`, ISR/`use cache`), but it is one import away. `sharp@0.35.4` (via Next) and a critical `proxy-addr@2.0.7` (via `@google/genai` → MCP SDK → express) exist in the tree.

**Options:**

1. Pin 16.3.5 and rely on non-reachability — rejected: policy risk and future drift.
2. Upgrade only to the first fix (16.3.6 for the `next/og` RCE; 16.3.8 for the Image Optimization SSRF) — safe but may miss later fixes.
3. Upgrade to latest stable 16.x and enforce a runtime audit gate — chosen.

**Decision:** At implementation, upgrade to the latest stable 16.x (16.4.3 verified available), at minimum the advisory-fixed line. Pin exact, update the lockfile, re-run audit and all gates. Runtime tree (`--omit=dev`) must have **zero un-triaged** critical/high against a checked-in triage table with owner/expiry; there is no blanket suppression. Dev-only findings are triaged and fixed unless demonstrably unreachable and documented. Update vulnerable `overrides` (`fast-uri`, `markdown-it`) and do not pin known-vulnerable versions.

**Consequences:** Possible Next breaking changes; a dedicated upgrade commit; `sharp`/transitive fixes. Reachability analysis is documented, not used to defer the upgrade.

**Verification:** `npm audit --omit=dev` clean of critical/high; build/typecheck/unit/E2E; no vulnerable override.

---

## ADR-02 — Runtime and deployment model

**Context:** No Dockerfile/`vercel.json`/deploy workflow. `/courses/[id]` and `/study/[id]` are dynamic and `no-store`; the API route needs a server; the rate limiter is a module-local `Map`. Hosting is unknown.

**Options:** (a) single long-lived Node process (`next start`); (b) serverless/multi-instance; (c) static export.

**Decision:** Default to **one Node 22 LTS instance** running `next start`. Static export is incompatible with the API route as written. If the owner deploys serverless/multi-instance, `/api/extract-url` is disabled until a shared rate-limit store and pinned egress are in place. Trusted proxy configuration is explicit; client-supplied `X-Forwarded-For` is ignored unless configured.

**Consequences:** In-memory limiting is valid for single-instance only. The deployment ADR must be revisited before horizontal scaling.

**Verification:** Deployment checklist; two-instance test rejected/disabled; spoofed-header test.

---

## ADR-03 — CSP with BYOK AI endpoints

**Context:** Keys and provider origins live in `localStorage`; the server cannot enumerate arbitrary user endpoints. A strict `connect-src` and arbitrary OpenAI-compatible endpoints are mutually exclusive without a proxy. No CSP currently exists; keys in localStorage make XSS exfiltration high-impact.

**Options:**

- **A. Direct calls + strict script CSP, broad `connect-src`** (`https:` + loopback HTTP) — preserves local-first/Ollama; `connect-src` is not an exfiltration boundary.
- **B. Same-origin AI proxy + `connect-src 'self'`** — strong egress control; keys/content transit the server; breaks local Ollama/offline.
- **C. Hybrid** — direct for self-hosted/local, proxy for hosted; two code paths.

**Decision:** **A** for this release: nonce-based `script-src 'self' 'nonce-…' 'strict-dynamic'`, `worker-src 'self' blob:`, `font-src 'self'`, `img-src 'self' data: blob:`, `manifest-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `style-src 'self' 'unsafe-inline'` (documented), `connect-src 'self' https: http://localhost:* http://127.0.0.1:*`. A Next 16 `proxy.ts` mints the nonce; cached HTML must be served with the matching CSP header. Nonces require dynamic rendering for the shell; hashed static assets remain CDN-cacheable. Document that `connect-src` breadth is a residual risk and that strict script execution is the primary control. Offer an opt-in proxy mode later if hosted.

**Consequences:** Landing/app HTML becomes dynamic where nonce is used; loss of full-page static CDN caching for that HTML. Custom endpoints keep working. No `unsafe-eval`. Deliberate inline scripts must be nonce'd or hashed.

**Verification:** Header inspection; browser console no CSP violations on dashboard, generation, settings; a deliberate un-nonced inline script is blocked; Gemini + OpenAI-compatible + loopback requests succeed.

---

## ADR-04 — SSRF-safe outbound fetching

**Context:** The route validates the **hostname string** only. A public DNS name resolving to loopback/RFC1918/link-local/metadata passes. Resolving DNS in a helper and then calling `fetch` with the hostname is **not** pinning: the separate connection can resolve differently (DNS rebinding).

**Options:** (a) hostname blocklist (current) — insufficient; (b) resolve and validate, then rely on fetch — insufficient; (c) resolve, validate, and pin the IP in the connection via a custom dispatcher — chosen; (d) allowlist destinations only — strongest but changes the product.

**Decision:** Normalize hostnames; resolve all A/AAAA; validate with a maintained classifier (`net.BlockList`/`ipaddr.js`) including IPv4/IPv6 special-use, mapped, NAT64/6to4; then use an `undici` `Agent` whose `connect.lookup` returns only the validated address (or connect to the IP with correct Host/TLS servername). Revalidate every redirect. Enforce http/https, no userinfo, default ports, total wall-clock timeout covering body, redirect cap, exact content type, decompressed 2 MB cap, and CSRF/Origin/content-type checks.

**Consequences:** New `undici` usage or an equivalent pinned connector; more tests; a deployed instance remains an egress proxy, so keep the rate limit and consider an allowlist later.

**Verification:** SSRF corpus (`localhost.`, `nip.io`, `sslip.io`, `localtest.me`, IPv4-mapped, NAT64, 6to4, redirect-to-private); connect-time test proves the pinned IP; slow-body timeout; wrong content type; cross-origin rejection.

---

## ADR-05 — Rate limiting and trusted client identity

**Context:** The limiter exists but keys on the first `X-Forwarded-For`, which a direct client can spoof. The map only prunes when all timestamps are expired and size >1000, so unique spoofed IPs grow memory.

**Decision:** Derive identity from the socket or a platform header only after an explicit trusted-proxy configuration. Reject/ignore client-supplied forwarded headers otherwise. Cap map entries with oldest-expiry eviction and add a global endpoint budget. In-memory only for single-instance; multi-instance requires a shared store or the route is disabled.

**Consequences:** Hosting configuration becomes part of correctness. No new infrastructure for the default single-instance deployment.

**Verification:** Spoofed header cannot reset; map stays bounded; global budget enforced; deployment matrix.

---

## ADR-06 — Provider-key storage

**Context:** Keys are plaintext in `localStorage`, plus a legacy duplicate key. Any same-origin script can read them; no CSP currently exists. Remote `http://` provider URLs send the bearer token in clear.

**Options:** (a) keep persistent localStorage; (b) session-only in memory/sessionStorage; (c) encrypt at rest in IndexedDB. Encryption with a same-origin key does not stop XSS; it protects at-rest disk exposure only.

**Decision:** New users default to **session-only** keys; “Remember on this device” is an explicit opt-in that uses `localStorage`. Remove the legacy duplicate on load. Never export or log keys. Reject remote `http://`; allow loopback HTTP for local models. Pair with ADR-03 CSP. Encryption at rest is optional, not a substitute for XSS protection.

**Consequences:** Some users must re-enter keys after a browser restart; clearer trust. Existing users keep persistence until they change the setting, with a one-time notice.

**Verification:** Source/export/console scans; URL validation tests; session-only reload behaviour; CSP.

---

## ADR-07 — Service-worker strategy and update lifecycle

**Context:** The worker precaches 9 HTML routes only; hashed scripts are not cached. Navigation is network-first; any response (including errors) is cached; assets cache-first for any same-origin GET; `skipWaiting` + `claim`; no update UI; `cache.put` without `waitUntil`.

**Options:** (a) hand-written worker + build-time manifest injection; (b) Serwist/Workbox; (c) no worker (rejected: product promise).

**Decision:** (a) hand-written worker plus a build script that generates a precache manifest from the build (all `_next/static` chunks/CSS/fonts, shell routes, `/offline`, icons). `CACHE_NAME` = build ID. Navigations: cache-first for known shells with background revalidation; assets: cache-first/immutable; exclude `?_rsc`, `RSC`, `/api/*`, `no-store`. Do not auto-`skipWaiting`; install waiting, show “Update available — reload”, activate on user action, keep N-1, purge N-2, wrap writes in `waitUntil`. No caching of non-OK responses.

**Consequences:** Build script and CI tests; slight complexity; no new runtime dependency. The previous cache is preserved for open tabs.

**Verification:** Clean install cache contains 100% of scripts; cold/slow offline passes; two-build update test; no RSC/API cache entries; old tab survives an update.

---

## ADR-08 — Static route shells for client-generated IDs

**Context:** `/courses/[id]` and `/study/[id]` are dynamic and return `no-store`; IDs are generated in IndexedDB, so `generateStaticParams` cannot enumerate them. Offline deep links fail; every navigation needs a server round trip for a page with no server data.

**Options:** (a) keep dynamic routes + designed offline fallback; (b) query-param static shells (`/courses?courseId=…`, `/study?deckId=…`) + legacy redirects; (c) hash routing.

**Decision:** (b). Static route patterns read the ID from the query string; legacy dynamic URLs redirect for one release. This makes the route response cacheable with its CSP header and removes the server round trip for a page with no server data. URLs are less pretty; the offline/performance win is structural.

**Consequences:** Link/search/E2E updates; redirects; analytics/URL conventions. Revisit only if the owner rejects the URL trade-off, in which case PWA-07 must provide an explicit offline fallback and the `no-store`/round-trip cost stays.

**Verification:** Build manifest marks routes static; `Cache-Control` no longer `no-store`; offline deep link works; legacy redirect test.

---

## ADR-09 — Database atomicity, migrations and multi-tab

**Context:** `recordReview` reads the card outside the transaction, computes FSRS, then writes log+card; concurrent tabs can both read the same `reps` and lose an update. Edits use read-merge-`put`, which can resurrect a deleted row. No `versionchange`/`blocked` handler; an old tab can block an upgrade. No live sync.

**Decision:** Put read + schedule + writes in one `rw` transaction; use `Table.update`/existence checks (no resurrection); add `versionchange` → close and `blocked` → user message. Live cross-tab refresh is a P2 follow-up (DATA-12) via `BroadcastChannel`; keep FSRS semantics frozen. Migrations are forward-only with fixtures; require the DATA-13 pre-upgrade backup; no downgrade claim.

**Consequences:** Small repository refactors; a test for concurrent review; no new dependency (BroadcastChannel) rather than `dexie-react-hooks`. Extra refetch on remote changes.

**Verification:** Concurrent review advances exactly once; delete/edit race does not resurrect; two-tab upgrade shows a clear state; live update test.

---

## ADR-10 — Import/export format and recovery

**Context:** Export schema is 1, app version is stale `1.0.0-rc.2`, import validates IDs only, v1 exports lack `fsrs`, and an export can exceed the 50 MB import cap.

**Decision:** Export schema v2 with `schemaVersion`, `appVersion` from `package.json`, `exportedAt`; migrate v1 on import (`fsrs = createInitialState(dueAt)`); zod per entity; cap arrays/strings; atomic staging for `replace`; Blob-part streaming that works in WebKit; 100 MB cap with progress; auto-download a pre-replace backup; pre-upgrade backup (DATA-13); exclude keys. Keep v1/v2 fixtures.

**Consequences:** More code and fixtures; restores remain portable. Old app cannot read v2 exports; document.

**Verification:** v1 fixture → review; malformed/huge/duplicate; >50 MB round trip; version assertion; atomic rollback.

---

## ADR-11 — AI budgets, cancellation and fallback

**Context:** `cardCount` is sent to each batch; a 2 MB source can trigger dozens of calls and hundreds of cards. No abort; closing the dialog does not cancel. Provider chain falls back across providers automatically. 400/403 are classified as auth.

**Decision:** `cardCount` is a **total**; allocate across ≤12 batches or use proportional prompting; cap input/tokens/cards; show estimated calls. Thread `AbortSignal`; cancel on close/unmount; progress per batch; guard duplicate submits. Rotate keys **within** the selected provider; cross-provider fallback is off by default and requires explicit consent/disclosure. 400/403 are request errors; only 401 is auth. Use native structured output; one repair retry; bound output strings; user-safe errors.

**Consequences:** Slightly less exhaustive coverage for huge sources; predictable cost; explicit consent; fewer silent recoveries.

**Verification:** Mock call counts; abort; 400 no fallback; progress; eval corpus.

---

## ADR-12 — Search architecture

**Context:** The palette effect rebuilds on every `notify`, creating an infinite loop (4,720 reads/2 s). The index loads all tables, duplicates source raw text, uses ASCII-only tokenization, and scores all docs with per-query tokenization (179–260 ms at 6k docs desktop).

**Decision:** Build lazily once per session/open; `notify` invalidates only; guard concurrent builds. Index chunk text + card prompt/answer + titles (not raw source), precompute tokens/lengths, use inverted candidates, Unicode normalization/segmentation, move search to a worker, add 10k benchmarks. No new search dependency initially; revisit if the inverted index exceeds complexity.

**Consequences:** New index code and worker; bounded UX; incremental invalidation needed.

**Verification:** Loop regression; 10k build <300 ms/query <50 ms; Devanagari/CJK/accented searches; no rebuild on mount.

---

## ADR-13 — Fonts and reproducible builds

**Context:** `next build` failed once fetching Geist/Geist Mono/Space Grotesk; retry passed. Build depends on fonts.googleapis.com.

**Decision:** Self-host fonts with `next/font/local` (or vendor the font files) and subset them. Keep the two text families (Geist Sans, Space Grotesk) plus the functional monospace (Geist Mono, code/data only); evaluate reducing weights during M3. No build-time network dependency.

**Consequences:** Font assets in the repo/bundle; license notices; deterministic CI/offline builds; possible type change only if the owner approves.

**Verification:** `next build` with network disabled; font loading/CLS; visual regression.

---

## ADR-14 — Diagnostics and privacy

**Context:** Local-first, no telemetry. Server route can still log errors.

**Decision:** No telemetry backend. Local error boundaries and optional local diagnostics; server logs request ID/status/duration only, no URLs' content or user text; never keys. Any future opt-in diagnostics require explicit consent, no content/identifiers, retention policy.

**Consequences:** Less field visibility; privacy preserved. Release evidence comes from CI/lab, not RUM.

**Verification:** Log sample; no content; privacy policy/copy.

---

## ADR-15 — Browser/device support

**Decision:** Chromium and WebKit are required E2E targets; Firefox is P2. iOS install/manual test is required for PWA sign-off. Responsive widths 390/768/1440. This is a support decision, not a claim that all browsers are equal.

**Verification:** Playwright projects; iOS device/simulator; manual matrix.

---

## ADR-16 — Internal style-tile route

**Decision:** `/style-tile` is dev-only (or removed from production) while `STYLE-TILE.md` remains the design reference. It is not a public product screen.

**Verification:** Production route manifest; owner approval.

---

## ADR-17 — Product naming

**Context:** v1 left naming open; no availability checks were performed.

**Decision:** Keep **NoNotes** for this release. A rename is a separate workstream requiring domain/trademark checks, coordinated manifest/icon/test/docs changes, and owner approval. Do not couple it to the makeover.

**Verification:** Owner decision; no manifest/test churn.

---

## ADR-18 — Glass blur cap

**Context:** The shipped `overlay` tier is 22 px blur at 96% tint; `STYLE-TILE.md` measured its contrast. The PRD briefly proposed 20 px without a measurement showing a benefit.

**Decision:** Retain the measured **22 px** overlay, cap all tiers at **24 px**, and never stack more than two blurred layers. A 2 px reduction is not a defensible performance or readability change on its own; the real cost control is stacking and mobile GPU profiling. Revisit only with a measured frame-time or contrast regression.

**Consequences:** No visual regression in M1; DS-02 is amended to 22 px + 24 px cap. A 20 px experiment is optional and must be measured, not assumed.

**Verification:** Contrast at the measured tier, ≤2-stack audit, mobile frame profile if a tier changes.

---

## ADR-19 — Accent and light theme decision (STYLE-TILE Q3/Q2)

**Context:** `STYLE-TILE.md` left Q3 (accent) and Q2 (light theme) open. The
overnight brief requires a documented choice before redesigning surfaces.
Measurements in the tile: Candidate B (cool teal) has the strongest muted-text
contrast (10.34:1 on canvas; 4.69:1 over veiled glass on a white backdrop),
Candidate C has the strongest accent contrast (10.46:1), and the shipped violet
control fails muted text over veiled glass at 4.32:1.

**Decision:** Use **Candidate B, cool teal**, and ship **both dark and light
themes**. The existing `app/globals.css` already encodes teal primary values in
both themes; no existing token value was changed in this decision. The dark
theme remains the default, with a designed light theme selected by stored
preference or OS preference.

**Consequences:** Teal carries action/state, not chrome. The glass tiers keep
their measured alpha/blur values (ADR-18). Light and dark must both clear
`npm run check:contrast`; any future token value change requires an ADR update
and renewed contrast proof.

**Verification:** `npm run check:contrast` (OK), `STYLE-TILE.md` measured table,
light/dark screenshots in `docs/archive/overnight/after/`.

---

## ADR-20 — Landing atmosphere and scroll motion

**Decision:** The landing page uses a pointer-driven hero spotlight, a magnetic
primary action, a CSS scroll-driven product-preview settle, and a slow ambient
wash. All effects are transform/opacity only, respect reduced motion and coarse
pointers, and add no dependency. The ambient `.app-backdrop` wash is retained.

**Consequences:** The scroll settle has no JS cost; browsers without
scroll-driven animations get the static composition. The measured JS delta is
recorded in the overnight report; it is above the brief's approximate 8 KB
effect budget and is reported rather than hidden.

**Verification:** `docs/archive/overnight/after/` screenshots, `prefers-reduced-motion`
captures, build bundle comparison in `docs/archive/overnight/{before,after}/perf.json`.
