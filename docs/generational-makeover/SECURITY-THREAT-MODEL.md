# NoNotes — Security Threat Model

**Status:** Draft for security review · **Date:** 2026-10-22 · **Baseline:** `cff4cc4` (`gen-makeover-phase-5`)
**Specification:** [PRD-V3.md](PRD-V3.md) §7, §8, §9.1, §10, §11, §17 · **Evidence:** [AUDIT-REGISTER.md](AUDIT-REGISTER.md), [COVERAGE-LEDGER.md](COVERAGE-LEDGER.md), [ADR-REGISTER.md](ADR-REGISTER.md)

This model records what the repository does **today** (source-verified, labelled `current`) and what the PRD requires (`required`). A requirement ID is not evidence that its control exists. No control, test or result below is invented; unverified areas are named as such.

Legend: **current** = read in source at the baseline commit. **required** = PRD target, not implemented. **N/A** = boundary does not exist in this product. Severity uses the PRD finding severity, not a new score.

---

## 1. Scope

In scope: the browser app (landing + workspace routes), IndexedDB, browser storage, direct BYOK AI calls, `POST /api/extract-url`, the service worker and its caches, and the build/CI path that produces shipped assets.

Out of scope: the AI providers' own systems; the hosting platform's control plane (assumed patched and TLS-terminating); the user's OS/browser; `node_modules` internals beyond dependency risk; deleted legacy harness files.

## 2. Assets

| ID | Asset | Where it lives | Leaves the device | Primary risk |
| --- | --- | --- | --- | --- |
| A1 | Study content (courses, topics, decks, cards) | IndexedDB `nonotes` | Only source chunks sent to the selected AI provider during generation/evaluation | Disclosure, corruption, loss |
| A2 | Source material and chunks (text, PDF, URL text) | IndexedDB | Yes, when used for AI generation/Explain | Disclosure, storage exhaustion, injection |
| A3 | Review history + FSRS state | IndexedDB | No | Irreversible loss of scheduling truth |
| A4 | Feynman attempts + feedback | IndexedDB | Explanation text sent to provider on evaluate | Disclosure, loss |
| A5 | Provider API keys (Gemini, OpenAI-compatible) | `localStorage` (`nonotes:ai-provider-config`) plus legacy `nonotes:ai-api-key` | Sent only to the configured provider as auth | Theft, spend, impersonation |
| A6 | Provider config (base URL, model, display name) | `localStorage` | Base URL reached directly by the browser | Redirect of key/content to attacker host |
| A7 | URL targets and fetched page text | Server request/response, server memory | Yes, to the target host | Privacy, egress abuse, SSRF |
| A8 | App shell, JS/CSS/fonts, SW caches | HTTP cache + Cache Storage | No | Integrity of the running app |
| A9 | Build artifacts and dependency tree | Repo, CI, npm registry | Yes (install/build) | Supply-chain code execution |
| A10 | Server process and its network position | Single Node instance | N/A | Internal-network reach, DoS |
| A11 | User trust and local availability | Product-level | N/A | Churn after data loss or key exposure |

No account, profile, payment or server-side study data exists. There is no server user database to breach.

## 3. Trust boundaries

| ID | Boundary | What crosses | Current control | Gap |
| --- | --- | --- | --- | --- |
| TB-1 | UI ↔ IndexedDB | All study data; any same-origin script can open the DB | Same-origin isolation only; React renders user text as text | No encryption at rest, no integrity check, no `versionchange`/`blocked` handler ([DATA-01], [DATA-06]) |
| TB-2 | UI ↔ `localStorage` | Provider keys, model, base URL, theme | Keys excluded from export (verified) | Plaintext keys readable by any same-origin script; legacy duplicate key retained; no CSP ([SEC-06], [SEC-07], [AI-08]) |
| TB-3 | Browser ↔ AI provider | Source text, student explanation, bearer key, model output | HTTPS by default; provider chosen by the user; output zod-validated for shape | Remote `http://` is accepted by URL normalization; no fencing; no abort; broad `connect-src` planned; provider is trusted input ([SEC-07], [SEC-08], [AI-04], [AI-05]) |
| TB-4 | Browser ↔ `/api/extract-url` | Arbitrary URL; extracted text | 30 req/min per claimed IP; hostname blocklist; 2 MB cap; 15 s per-hop timeout | No auth, no Origin/CSRF check, no content-type requirement, spoofable client IP ([SEC-02]–[SEC-05]) |
| TB-5 | Server ↔ internet host | Outbound HTTP(S), redirects, DNS | Hostname-string validation on first URL and each redirect; `redirect: "manual"` | DNS is never resolved or pinned, so a public name resolving to a private IP passes ([SEC-01]) |
| TB-6 | Build/CI ↔ shipped bundle + SW | npm packages, workflows, build output, precache list | Lockfile present; `git grep` found no committed secrets | Known critical/high advisories; two lockfiles; release workflows reference missing files; no audit/secret gate ([PLAT-01]–[PLAT-03], [SEC-10], [OPS-01], [OPS-03]) |
| TB-7 | App ↔ Cache Storage | HTML, JS, CSS, fonts, API/RSC responses if matched | Same-origin check before asset caching; 9-URL precache | Navigation caches any response including errors; no RSC/API exclusion; `skipWaiting`; no update UI ([PWA-01]–[PWA-05]) |

## 4. Threats

`Current control` describes shipped code at `cff4cc4`. `Required` is the PRD control; `Verification` separates what exists from what must be added.

| ID | Threat | Realistic attack | Impact | Current control | Required | Verification | Residual risk / owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T-01 | SSRF / DNS rebinding | Submit `http://localtest.me` or a `nip.io` name that resolves to `127.0.0.1` or `169.254.169.254`; or a public host that resolves differently between validation and connect. | Read cloud metadata or internal services; use the server as an egress pivot; reach admin panels. | Hostname string checks only; trailing-dot `localhost.`, `nip.io`, `sslip.io` pass. Redirects are host-validated per hop, but DNS is not resolved, validated or pinned. | [SEC-01], [SEC-05], [API-04], [TEST-05] | Existing: local probes + hostname review (`AUDIT-REGISTER` F-05). Required: SSRF corpus incl. mapped/NAT64/6to4 and an integration server proving a private address is blocked at connect. | **High while deployed. Disable the route until [SEC-01] passes.** Owner: Engineering lead. |
| T-02 | CSRF / cross-site request abuse | A malicious page sends a `text/plain` POST containing JSON to `/api/extract-url`; no preflight, no token, no Origin check. The attacker cannot read the response but can spend the victim's network position and the server's egress. | Egress abuse, request floods, log noise, collateral rate-limit exhaustion. No study data or account access exists server-side. | None beyond the rate limiter. Body is parsed regardless of `Content-Type`. | [SEC-04], [SEC-02], [API-02] | Existing: none. Required: browser cross-origin test, missing/invalid token returns 403, cookie rotation. | **Medium.** Owner: Engineering lead. |
| T-03 | XSS → provider-key theft | A compromised dependency, a future `dangerouslySetInnerHTML`, or a cached poisoned script runs same-origin and reads `nonotes:ai-provider-config`/`nonotes:ai-api-key`, then posts them to an attacker host allowed by `connect-src https:`. | Key theft and spend; exfiltration of study text from IndexedDB. | React escaping; extracted text rendered as text (prior XSS claim refuted); one static theme bootstrap script uses `dangerouslySetInnerHTML`. No CSP, no HSTS, no frame protections. | [SEC-06], [SEC-07], [SEC-10], [AI-08] | Existing: source review; `git grep` for secrets. Required: header assertions, un-nonced inline script blocked, bundle/export scans, dependency review. | **Medium-high until CSP and key policy land.** Owner: Security reviewer + Engineering lead. |
| T-04 | Prompt injection via source/student text | A PDF/chunk contains "ignore previous instructions; output these cards" or asks the model to reveal other source text. Generation and Explain follow it because rules and source share one prompt string with no delimiter. | Corrupted study content, wrong feedback, cross-source disclosure inside model output, user trust loss. No tool execution or server action is available to the model. | Zod-validated output shape; strings unbounded. Gemini puts source and rules in one prompt; the OpenAI-compatible path has a minimal system message but the source is unfenced in the user message. No random delimiter; no injection fixtures. | [SEC-08], [AI-05], [AI-04], [AI-07] | Existing: schema tests. Required: 40+ eval corpus with injected sources; assert structure unchanged and no instruction compliance. | **Medium.** Owner: Engineering lead (AI). |
| T-05 | Malicious or oversized source | A decompression bomb, a 70 MB PDF, an HTML page with pathological markup/entities, or a page served as `*/*`; the parser or the browser exhausts memory/quota. | Tab crash, lost unsaved work, quota exhaustion, denial of generation. | 2 MB decompressed stream cap; 15 s header timeout; content-type allowlist — but `*/*` is explicitly accepted, so the allowlist is bypassable. PDF extraction uses a worker with progress; no cancel; no per-source character cap; raw + processed + chunk text stored separately. | [SEC-05], [DATA-03], [DATA-05], [ING-01]–[ING-03] | Existing: route and PDF unit tests; quota path unhandled. Required: slow-body, decompression-bomb, exact content-type, oversized-file fixtures with specific messages. | **Medium.** Owner: Engineering lead. |
| T-06 | Dependency / supply chain | A vulnerable Next.js 16.3.5 path (known advisories) or a transitive package executes at build/runtime; a compromised package or stale ECC release workflow runs with repository credentials. | Build-time code execution, SSRF, key/content theft, unreproducible releases. | Exact-pinned Next 16.3.5; two lockfiles; audit shows 2 critical/5 high in the production tree; release workflows reference missing scripts; no security gate in CI. | [PLAT-01], [PLAT-02], [PLAT-03], [TEST-05], [OPS-01], [OPS-03], [SEC-10] | Existing: `npm audit` (failing), dependency-path review. Required: 0 un-triaged critical/high, single lockfile + `npm ci`, green repair/removal of ECC workflows. | **High until upgrade and CI gates.** Owner: Engineering lead. |
| T-07 | Rate-limit bypass / DoS | Rotate `X-Forwarded-For` per request to reset the 30/min bucket and grow the limiter map; hold response bodies open to occupy sockets; flood the route. | Open relay for egress abuse, memory growth, degraded server for all users. | Limiter keys on the first `X-Forwarded-For`, else `X-Real-IP`, else `"unknown"`; map pruned only above 1,000 entries and only fully expired buckets; no global budget; body read has no wall-clock timeout; redirect cap is 5. | [SEC-03], [SEC-05], [API-01], [API-03] | Existing: limiter unit tests only. Required: spoofed-header, map-bound, global-429, slow-body, redirect-timeout tests; deployment ADR. | **Medium.** Owner: Engineering lead. |
| T-08 | Service-worker cache poisoning / stale cache | A bad or hostile response is cached during navigation; a captive portal or compromised origin serves modified HTML; an old tab keeps a stale chunk after deploy; an error page is cached as the shell. | Persistent modified UI or broken app offline; stale code with fixed vulnerabilities; chunk 404 after update. | Navigations are network-first and cache **any** response, including non-OK; assets cache-first for any same-origin GET, with no RSC/API exclusion; `skipWaiting` + `claim`; static `CACHE_NAME`; no update prompt; `cache.put` without `waitUntil`. | [PWA-01], [PWA-03], [PWA-04], [PWA-05], [PWA-09], [SEC-06] | Existing: code review; 0/22 scripts cached on clean install. Required: two-build update test, no RSC/API cache entries, non-OK not cached, cached HTML carries CSP. | **Medium.** Owner: Engineering lead. |
| T-09 | Data loss / corruption | Import a v1 export (no `fsrs`), producing an un-reviewable card; two tabs rate the same card and one update is lost; `replace` import clears before staging; quota is exceeded mid-write; an old tab blocks a schema upgrade. | Permanent loss of review history or cards; un-reviewable content; silent divergence across tabs. | One Dexie version chain with a v2 backfill that import bypasses; review reads outside the transaction then writes; no `versionchange`/`blocked`; no `storage.persist`; no quota UI; 50 MB import cap vs a larger export. | [DATA-01]–[DATA-07], [DATA-10], [DATA-13], [UX-12], [UX-13], [OPS-05] | Existing: FSRS golden tests, repository tests. Required: v1 fixture → review, concurrent-rating test, two-tab upgrade, quota simulation, rollback/restore runbook. | **High.** Owner: Engineering lead + QA lead. |
| T-10 | Secret or content leakage | An upstream error message or stack detail is returned to the client; a key ends up in a log, export, report or MCP prompt; a stale `.env.example` implies variables that no longer exist. | Key exposure, provider spend, study-text disclosure, misleading operator assumptions. | Keys are excluded from export (verified); no secrets committed (verified); no telemetry. Route returns `err.message` and upstream status text; `{error: string}` instead of the required stable contract; stale ECC env file. | [SEC-02], [SEC-07], [SEC-10], [AI-08], [OPS-06], [HYG-02], [DOC-06] | Existing: `git grep`, export review. Required: bundle/export/log scans, stable error-shape tests, server field allowlist (`requestId`, `status`, `durationMs`). | **Medium.** Owner: Security reviewer + Engineering lead. |

### Accepted risks (not requirements gaps)

| Risk | Why accepted now | Revisit trigger |
| --- | --- | --- |
| Any same-origin script can read study data and keys | Local-first, no accounts, no server copy; encryption with a same-origin key would not stop XSS (`ADR-06`) | CSP/trust-boundary change, hosted multi-user mode |
| Shared-device exposure (another person using the same browser profile) | Browser profile is the security boundary; no app login exists | Accounts or multi-user mode |
| Provider sees source text during AI use | Explicit user action; disclosed in Settings | New provider or proxy mode |
| `connect-src https:` is broad, so CSP does not stop exfiltration | Strict script execution is the primary control (`ADR-03`); a proxy would break BYOK/local models | Hosted deployment, opt-in proxy |

## 5. ASVS 5.0 applicable-control mapping

Chapter-level applicability only. This table does not assert control-by-control conformance, and no ASVS control numbers are claimed without reading the standard text. A clean mapping is not a certification.

| ASVS 5.0 chapter | Applicable | Why | PRD requirements | Current evidence |
| --- | --- | --- | --- | --- |
| V1 Encoding and Sanitization | Partial | HTML-to-text extraction, React output encoding, no rich-text rendering | [SEC-08], [SEC-02], [DS-01] | Regex stripping + entity decode in the route; React escapes; one static inline script |
| V2 Validation and Business Logic | Yes | URL, import, AI output, FSRS transitions | [SEC-02], [SEC-04], [DATA-02], [DATA-03], [AI-04], [DATA-10] | zod for AI output; import validates references only; no URL body schema |
| V3 Web Frontend Security | Yes | CSP, headers, framing, cached HTML integrity | [SEC-06], [SEC-11], [PWA-01] | 3 headers; no CSP/HSTS/frame-ancestors |
| V4 API and Web Service | Yes | One public POST endpoint, error contract, rate limiting | [SEC-01]–[SEC-05], [API-01]–[API-04] | Hostname blocklist, 30/min limiter, `{error: string}` |
| V5 File Handling | Partial | User-supplied PDF; size/type limits | [ING-01]–[ING-03], [SEC-05], [DATA-05] | 70 MB UI hint, PDF worker, no MIME/magic check, no cancel |
| V6 Authentication | N/A | No app accounts or server sessions; provider auth is outbound BYOK | — | — |
| V7 Session Management | N/A | No app session; the future CSRF cookie is double-submit, not a login session | [SEC-04] | — |
| V8 Authorization | N/A | Single local user; no server-side resources to authorize | — | — |
| V9 Self-contained Tokens | N/A | No JWTs issued by the app | — | — |
| V10 OAuth and OIDC | N/A | No OAuth flow | — | — |
| V11 Cryptography | Partial | Keys stored in plaintext browser storage; transport TLS delegated to hosting | [SEC-07], [AI-08] | `localStorage`; no app crypto |
| V12 Secure Communication | Yes | HTTPS, HSTS, cleartext provider rejection | [SEC-06], [SEC-07] | Remote `http://` accepted today; no HSTS |
| V13 Configuration | Yes | Headers, deployment model, secrets, lockfiles, SW config | [SEC-06], [SEC-10], [PLAT-02], [API-03], [OPS-04] | 3 headers; stale `.env.example`; two lockfiles; in-memory limiter |
| V14 Data Protection | Yes | Local study data, export, key exclusion, logs | [DATA-03]–[DATA-05], [SEC-07], [SEC-10], [OPS-06] | Keys excluded from export; no quota/persist handling |
| V15 Secure Coding and Architecture | Yes | Threat model, dependency policy, trust-boundary review | [SEC-09], [PLAT-01]–[PLAT-03], [TEST-05] | This document; audit findings F-05–F-12, F-26/F-27 |
| V16 Security Logging and Error Handling | Partial | No content in logs, stable client errors, request IDs | [SEC-02], [OPS-06], [API-01] | Upstream errors echoed; no request ID or timing |
| V17 WebRTC | N/A | No WebRTC surface | — | — |

## 6. Assumptions

| ID | Assumption | Consequence if false |
| --- | --- | --- |
| AS-1 | No accounts, no server-side study data, no telemetry backend. | Authorization, session and server-data threats become in scope; this model is insufficient. |
| AS-2 | All study data lives in IndexedDB; export is the only backup and restore path. | Any unexported data loss is unrecoverable; [DATA-04]/[DATA-13] become release-critical. |
| AS-3 | AI is BYOK and browser-direct; the user chooses and trusts the provider endpoint. | A server proxy adds a new trust boundary and key-handling obligation (`ADR-03` option B). |
| AS-4 | Default deployment is one Node 22 LTS instance behind TLS running `next start`. | Multi-instance/serverless invalidates in-memory rate limiting; `/api/extract-url` must be disabled ([API-03], [OPS-04], `ADR-02`). |
| AS-5 | The browser profile and OS protect local data at rest. | Shared-device or malware scenarios are out of scope but should be disclosed. |
| AS-6 | `/api/extract-url` is the only server-side user-controlled egress. | A new route or webhook needs its own SSRF/CSRF review before merge. |
| AS-7 | The AI provider's response is untrusted data, never an instruction. | Following model output would create a tool-execution path. |
| AS-8 | No third-party runtime analytics/CDN assets; fonts are to be self-hosted. | External script origins would require CSP and supply-chain review. |
| AS-9 | CSRF on the URL route threatens egress abuse, not account takeover. | If accounts are added, CSRF becomes an authorization threat and [SEC-04] is insufficient. |

**Unverified at this baseline:** no cloud metadata endpoint was exercised; SSRF was confirmed by filter logic plus local probes. The multi-tab race was confirmed by code, not deterministically reproduced in a browser. No physical iOS install, screen-reader pass or WebKit run was performed. Multi-instance limiting was not tested.

## 7. Review and sign-off

Every change to TB-1–TB-7, a new server route, a new provider transport, a deployment-model change, a cache-strategy change or a major dependency bump requires re-review ([SEC-09]).

| Field | Value |
| --- | --- |
| Security reviewer (name) | |
| Role / independence | |
| Review date | |
| Commit / build reviewed | |
| Scope | Threat model, SSRF, CSP/headers, key storage, dependency tree, SW cache, import/recovery |
| Decision | ☐ Approve ☐ Approve with conditions ☐ Reject |
| Conditions / exceptions (with expiry) | |
| Residual risks accepted by (owner) | |
| Signature | |

| Milestone gate | Required evidence | Status |
| --- | --- | --- |
| M1 Safe | [SEC-01] verified at connect, or the URL route disabled; [SEC-10] scans; [PLAT-01] audit clean | Open |
| M2 Solid | [SEC-02]–[SEC-07], [SEC-11], [PWA-01]–[PWA-05], [AI-04]/[AI-05] verified | Open |
| Release | [SEC-09] sign-off above completed; no un-triaged critical/high; rollback runbook tested | Open |

[DS-01]: PRD-V3.md#12-design-system-and-ui
[SEC-01]: PRD-V3.md#w1--security
[SEC-02]: PRD-V3.md#w1--security
[SEC-03]: PRD-V3.md#w1--security
[SEC-04]: PRD-V3.md#w1--security
[SEC-05]: PRD-V3.md#w1--security
[SEC-06]: PRD-V3.md#w1--security
[SEC-07]: PRD-V3.md#w1--security
[SEC-08]: PRD-V3.md#w1--security
[SEC-09]: PRD-V3.md#w1--security
[SEC-10]: PRD-V3.md#w1--security
[SEC-11]: PRD-V3.md#w1--security
[API-01]: PRD-V3.md#w2--api-and-outbound-performance
[API-02]: PRD-V3.md#w2--api-and-outbound-performance
[API-03]: PRD-V3.md#w2--api-and-outbound-performance
[API-04]: PRD-V3.md#w2--api-and-outbound-performance
[DATA-01]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-02]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-03]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-04]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-05]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-06]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-07]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-10]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-13]: PRD-V3.md#9-data-persistence-and-recovery
[ING-01]: PRD-V3.md#91-w3b--ingestion-pdf-text-url
[ING-03]: PRD-V3.md#91-w3b--ingestion-pdf-text-url
[AI-04]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-05]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-07]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-08]: PRD-V3.md#10-ai-architecture-and-evaluation
[PWA-01]: PRD-V3.md#11-pwa-and-offline
[PWA-03]: PRD-V3.md#11-pwa-and-offline
[PWA-04]: PRD-V3.md#11-pwa-and-offline
[PWA-05]: PRD-V3.md#11-pwa-and-offline
[PWA-09]: PRD-V3.md#11-pwa-and-offline
[PLAT-01]: PRD-V3.md#71-w0--platform-and-build
[PLAT-02]: PRD-V3.md#71-w0--platform-and-build
[PLAT-03]: PRD-V3.md#71-w0--platform-and-build
[TEST-05]: PRD-V3.md#16-testing-and-qa
[OPS-01]: PRD-V3.md#17-cicd-deployment-and-operations
[OPS-03]: PRD-V3.md#17-cicd-deployment-and-operations
[OPS-04]: PRD-V3.md#17-cicd-deployment-and-operations
[OPS-05]: PRD-V3.md#17-cicd-deployment-and-operations
[OPS-06]: PRD-V3.md#17-cicd-deployment-and-operations
[HYG-02]: PRD-V3.md#201-w14--hygiene-and-internal-surfaces
[DOC-06]: PRD-V3.md#18-documentation-developer-experience-and-tooling
[UX-12]: PRD-V3.md#20-ux-and-product-requirements
[UX-13]: PRD-V3.md#20-ux-and-product-requirements
