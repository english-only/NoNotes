# NoNotes — Traceability Matrix

**Purpose:** connect findings, repository surfaces, decisions, requirements and verification. Every material finding and every P0/P1 requirement must appear here.

**Source documents:** `PRD-V3.md`, `AUDIT-REGISTER.md`, `COVERAGE-LEDGER.md`, `ADR-REGISTER.md`.

---

## A. Findings → requirements → verification

| Finding | Requirement(s) | Verification | Evidence status |
| --- | --- | --- | --- |
| F-01 Search rebuild loop | DATA-08 | Instrument `toArray`; assert ≤1 build per action; regression test | Confirmed 4,720 reads/2 s |
| F-02 Cold offline/scripts | PWA-01, PWA-02 | Clean cache + CDP offline; 100% scripts cached; shell controls work | Confirmed 0/22 scripts |
| F-03 v1 import missing FSRS | DATA-02, DATA-10 | v1 fixture import → review succeeds; `reps=1` | Source + independent runtime |
| F-04 Multi-tab lost update/versionchange | DATA-06 | Concurrent review test; two-tab upgrade; resurrection test | Source; race narrow |
| F-05 DNS SSRF | SEC-01 | SSRF corpus incl. `nip.io`, `localtest.me`, NAT64, IPv6, redirects | Source + probes |
| F-06 Spoofable rate limit | SEC-03 | Spoofed `X-Forwarded-For`; map cap; global budget | Source |
| F-07 Body timeout/redirect/`*/*` | SEC-05 | Slow-body server; redirect chain; wrong content type | Source |
| F-08 CSRF/Origin/content-type | SEC-04 | Cross-site no-cors POST rejected; token required | Source |
| F-09 Missing CSP/HSTS/frame | SEC-06 | Header test; no CSP violations; inline script blocked | Confirmed headers |
| F-10 Keys localStorage/http | SEC-07, AI-08 | Export/source scan; URL validation; session-only test | Source |
| F-11 Prompt injection/unbounded output | AI-05, AI-04 | Injection corpus; max-length schema; malformed output | Source |
| F-12 AI batch/cancel/fallback | AI-01, AI-02, AI-03 | Mock call count; abort; 400 no fallback | Source + independent mock |
| F-13 Contrast | DS-01, A11Y-01/02 | axe 0 serious; computed contrast; manual | 4 nodes dashboard/settings, both themes |
| F-14 Hydration #418 | UX-08 | Reload with key; console clean; key count stable | React #418 |
| F-15 PWA icons/iOS/theme | PWA-06 | Lighthouse install; iOS home screen; manifest | 404 Apple icon; SVG only |
| F-16 SW update skew | PWA-04 | Two-build test; N-1 cache; update prompt | Source |
| F-17 Dynamic no-store routes | PWA-07 | Build manifest; offline deep link | Source + headers |
| F-18 Analytics scans | DATA-07 | 100k-log benchmark; aggregates match | Source |
| F-19 Search scale/i18n | DATA-09 | 10k benchmark; Unicode tests | Source + independent benchmark |
| F-20 CI dev-only | TEST-02/03/04 | Production E2E; offline/axe/audit gates | CI source |
| F-21 Broken release workflows | OPS-03 | Actionlint/path check; workflows green | Missing scripts |
| F-22 Fonts build network | PLAT-04, PERF-04 | Offline `next build` | Fail then pass |
| F-23 Layout remount | PERF-05, MOT-04 | Mount counter; back/forward; nav timing | Source |
| F-24 Prod DB hook | HYG-01 | Production chunk grep; E2E helper | Source |
| F-25 Export version/50 MB | DATA-04 | Round trip >50 MB; version assertion | Source |
| F-26 Next advisories | PLAT-01 | Audit + full gates | Range confirmed; reachability low |
| F-27 Transitive critical/high | PLAT-03 | `npm audit --omit=dev`; `npm ls` | Confirmed |
| F-28 Import unbounded/duplication | DATA-03, DATA-05 | Malformed/huge fixtures; quota; dedupe | Source |
| F-29 No multi-tab live sync | DATA-12 | Two-context live update | Source |
| F-30 No `/offline` | PWA-02 | Offline deep link shows fallback | Source |
| F-31 Icon 404 offline | PWA-06 | Offline console clean; icon cached | Console |
| F-32 `transition-all` | MOT-02 | Grep; review | 4 instances |
| F-33 Unused motion tokens | MOT-01, DS-08 | Usage grep | Confirmed |
| F-34 Stale env example | HYG-02 | File review | Confirmed |
| F-35 `/style-tile` in prod | HYG-03, DS-09 | Production route manifest | Confirmed |
| F-36 Landing client-only/no OG | PERF-03, SEO-01 | Bundle/RSC; metadata inspection | Confirmed |
| F-37 Scroll warning | HYG-04 | Console/build clean | Build log |
| F-38 Input name/autocomplete | A11Y-05 | axe/HTML review | Confirmed |
| F-39 Copy punctuation | COPY-01 | Copy review/lint | Confirmed |
| F-40 Deployment contract | API-03, OPS-04 | ADR + checklist | Confirmed absence |

---

## B. P0/P1 requirements → verification

| ID | Pri | Verification | Status |
| --- | --- | --- | --- |
| PLAT-01 | P0 | Runtime audit 0; build/typecheck/unit/E2E pass | Verified |
| PLAT-02 | P1 | CI Node 22; `npm ci`; one lockfile | Open |
| PLAT-03 | P1 | `npm audit --omit=dev`; `npm ls`; ADR-01 | Open |
| PLAT-04 | P1 | Self-hosted fonts; local build passes | Verified |
| SEC-01 | P0 | SSRF corpus + connect-time pinning test | Open |
| SEC-02 | P1 | Route schema/error tests | Open |
| SEC-03 | P1 | Spoofed header/map-bound/multi-instance tests | Open |
| SEC-04 | P1 | Cross-origin/CSRF tests | Open |
| SEC-05 | P1 | Slow body/redirect/content-type tests | Open |
| SEC-06 | P1 | Header/CSP/no-violation tests | Open |
| SEC-07 | P1 | URL validation/export/console scans | Open |
| SEC-08 | P1 | Injection corpus | Open |
| SEC-09 | P1 | ASVS mapping + review sign-off | Open |
| SEC-10 | P0 | `git grep`/bundle/export scans | Partial — git grep only |
| SEC-11 | P1 | blocked-provider Settings error | Open |
| API-01 | P1 | Load benchmark; p50/p95 | Not measured |
| API-02 | P1 | Header/cache inspection | Open |
| API-03 | P1 | ADR-04 + deployment checklist | Open |
| API-04 | P1 | Contract suite | Open |
| DATA-01 | P1 | v1–v5 migration fixtures; two-tab upgrade | Open |
| DATA-02 | P0 | v1 fixture import → migrated write → review | Verified |
| DATA-03 | P1 | malformed/huge/duplicate fixtures | Open |
| DATA-04 | P1 | >50 MB round trip; version assertion | Open |
| DATA-05 | P1 | quota simulation; persist/estimate UI | Open |
| DATA-06 | P0 | Atomic review transaction; versionchange close; 15 tests | Verified |
| DATA-07 | P1 | 100k-log benchmark | Open |
| DATA-13 | P1 | pre-upgrade backup + restore path | Open |
| DATA-08 | P0 | Search loop regression; one build per action | Verified |
| DATA-09 | P1 | 10k benchmark; Unicode | Open |
| DATA-10 | P0 | FSRS golden + Dexie/import equivalence | Verified |
| AI-01 | P1 | `allocateCardBudget`; sum requested ≤ total; 15 generation tests | Verified |
| AI-02 | P1 | Abort between map calls; Stop control; progress-per-batch not yet | Partial |
| AI-03 | P1 | Active-provider-only registry; same-provider key rotation; 400 classified auth | Partial |
| AI-04 | P1 | structured/malformed/max-length tests | Open |
| AI-05 | P1 | injection fixtures | Open |
| AI-06 | P1 | timeout/retry/cost tests | Open |
| AI-07 | P1 | 40+ eval report | Open |
| AI-08 | P1 | AES-GCM vault; no server AI route; export scan | Verified |
| PWA-01 | P0 | Versioned worker, 56 entries in current build | Verified |
| PWA-02 | P0 | Clean-cache offline shell/search production E2E | Verified |
| PWA-03 | P1 | slow-network first paint | Open |
| PWA-04 | P1 | two-build update test | Open |
| PWA-05 | P1 | RSC/API cache inspection | Open |
| PWA-06 | P1 | install/iOS/manifest | Fail (icons) |
| PWA-07 | P1 | static route build; offline deep link | Open |
| PWA-08 | P1 | capability matrix + UI | Open |
| PWA-09 | P1 | latency/eviction tests | Open |
| PWA-10 | P1 | manifest generator + 100% assertion | Open |
| DS-01 | P0 | axe 0 route/theme runs; contrast script pass | Verified |
| DS-02 | P1 | token/fallback/contrast | Open |
| DS-03 | P1 | 390/768/1440 screenshots | Open |
| DS-05 | P1 | component states | Open |
| DS-06 | P1 | both themes axe/screens | Open |
| DS-10 | P1 | design review sign-off | Open |
| A11Y-01 | P0 | axe pass; keyboard checks pass; manual AT pending | Partial |
| A11Y-02 | P1 | manual WCAG/AT checklist | Not run |
| A11Y-03 | P1 | coarse-pointer 44px CSS; touch audit partial (inline links exempt) | Partial |
| A11Y-04 | P1 | dialog/palette assertions | Fail — palette scroll lock |
| A11Y-05 | P1 | axe/forms | Open |
| A11Y-06 | P1 | `MotionConfig reducedMotion="user"` in workspace + landing; reduced-motion E2E | Verified |
| A11Y-08 | P1 | axe/manual | Partial — axe pass, manual pending |
| A11Y-09 | P1 | zoom/forced-colors/mobile | Not run |
| MOT-01 | P1 | token usage grep | Open |
| MOT-02 | P1 | transition grep | Fail (4) |
| MOT-03 | P1 | timing/trace | Open |
| MOT-04 | P1 | reduced-motion/nav timing | Open |
| PERF-01 | P1 | Lighthouse/Playwright lab | Partial — lab baseline only |
| PERF-02 | P1 | bundle budget | Fail (299–310 KB JS) |
| PERF-03 | P1 | RSC/bundle diff | Open |
| PERF-04 | P1 | offline build/fonts | Fail (font fetch) |
| PERF-05 | P1 | mount/timing | Open |
| PERF-06 | P1 | 10k search benchmark | Open |
| PERF-07 | P1 | 100k analytics benchmark | Open |
| PERF-08 | P1 | API/AI reports | Open |
| PERF-10 | P1 | method doc | Open |
| TEST-01 | P1 | coverage report | Pass (55.41) |
| TEST-02 | P1 | production E2E CI | Open |
| TEST-03 | P1 | PWA/offline CI | Open |
| TEST-04 | P1 | axe/contrast CI | Open |
| TEST-05 | P1 | audit/secret/SSRF CI | Open |
| TEST-06 | P0 | red/green for P0 findings | Open |
| TEST-07 | P1 | migration fixtures | Open |
| TEST-08 | P1 | benchmark thresholds | Open |
| TEST-09 | P1 | Chromium+WebKit; iOS manual | Not met — Chromium only |
| TEST-10 | P1 | 3 clean runs/flake policy | Not met — 1/3 runs |
| OPS-01 | P1 | CI gates | Open |
| OPS-02 | P1 | release runbook/dry run | Open |
| OPS-03 | P1 | workflow path check | Fail |
| OPS-04 | P1 | deployment ADR | Open |
| OPS-05 | P1 | rollback test | Open |
| OPS-07 | P1 | offline build/lockfile | Open |
| DOC-01 | P1 | doc review | Partial |
| DOC-02 | P1 | README counts | Pass |
| DOC-03 | P1 | ADR register | This delivery |
| DOC-04 | P1 | register links/IDs | This delivery |
| DOC-05 | P1 | runbooks | Open |
| I18N-01 | P1 | Unicode search/Intl | Open |
| UX-01 | P1 | first-run E2E | Open |
| UX-02 | P1 | dashboard E2E | Partial — E2E passes, states review pending |
| UX-03 | P1 | courses E2E | Pass |
| UX-04 | P1 | generation E2E | Open |
| UX-05 | P0 | study E2E/keys | Pass |
| UX-06 | P1 | Explain E2E | Pass |
| UX-08 | P0 | hydration clean | Fail #418 |
| UX-09 | P1 | search E2E/a11y | Open |
| UX-10 | P1 | state inventory | Open |
| UX-11 | P1 | 390 screenshots + E2E | Open |
| UX-12 | P1 | failure injection | Open |
| UX-13 | P1 | destructive/backup | Open |
| UX-14 | P1 | loading/not-found tests | Open |
| ING-01 | P1 | PDF/URL failure fixtures | Open |
| ING-02 | P1 | progress/cancel tests | Open |
| ING-03 | P1 | storage/dedupe tests | Open |

P2 requirements (DS-04/07/08/09, DATA-11/12, PERF-09, SEO-01/02, COPY-01, OPS-06/08/09, DOC-06, A11Y-07, MOT-05, HYG-01–05) are tracked in the PRD and may defer with a written reason; they still have verification named there.

---

## C. Route/subsystem → requirements

Canonical post-ADR-08 URLs are query-param shells: `/courses?courseId=…`, `/study?deckId=…`; the bracketed forms are legacy redirects.

| Route/subsystem | Requirements |
| --- | --- |
| `/` landing | PERF-03, SEO-01, DS-01/03, A11Y-01, UX-10 |
| `/dashboard` | UX-02, DATA-07, DS-01, A11Y, PERF-01 |
| `/courses?courseId=…` (legacy `/courses/[id]`) | UX-03, DATA-02/03, PWA-07, A11Y |
| `/courses?courseId=…&deckId=…` (legacy nested) | UX-04, ING-01–03, AI-01–05, DATA-02/05, PWA-07 |
| `/study?deckId=…` (legacy `/study/[id]`) | UX-05, DATA-06/10, PERF-01, MOT, A11Y |
| `/feynman` | UX-06, AI-05/07, A11Y |
| `/analytics` | UX-07, DATA-07, A11Y |
| `/settings` | UX-08, SEC-07, AI-08, A11Y-05 |
| `/style-tile` | HYG-03, DS-09 |
| Search palette | DATA-08/09, UX-09, A11Y-04 |
| Shell/nav | PERF-05, MOT-04, A11Y-04/08 |
| Errors/offline | UX-10/12, PWA-02/08 |
| `/api/extract-url` | SEC-01–05, API-01–04 |
| PWA assets | PWA-01–09 |
| Data/domain | DATA-01–11, AI-07 |
| CI/ops/docs | OPS-01–09, DOC-01–06, TEST-01–10 |

---

## D. Critical journeys → acceptance tests

| Journey | Requirements | Tests |
| --- | --- | --- |
| J1 First run → first review | UX-01/03/04, ING-01–03, AI-01, TEST-06 | New onboarding E2E; local activation metric |
| J2 Returning → dashboard → study/analytics | UX-02/05/07, DATA-06/07/10 | Dashboard/study E2E; FSRS golden; aggregate fixture |
| J3 Install → cold offline → study/search | PWA-01/02/03/08 | Clean-cache Playwright + CDP; script cache assertion |
| J4 Generation slow/cancel/fail | AI-01/02/03, UX-04 | Mock provider held open; abort; partial failure |
| J5 Import old backup → review | DATA-02/03/04 | v1/v2 fixture; round-trip; rate |
| J6 Multi-tab review/delete | DATA-06 | Two contexts concurrent ratings; delete/edit |
| J7 Keyboard/screen-reader study | UX-05, A11Y-01/02/04 | Keyboard E2E; manual AT checklist |
| J8 Settings key setup/hydration | UX-08, AI-08 | Reload with key; console; test connection |
| J9 Update deploy → stale tab | PWA-04/05 | Two-build SW test; open-tab navigation |
| J10 Rollback/migration failure | DATA-01/04/13, OPS-05 | Pre-upgrade backup, migration fixture, corrective migration |

---

## E. Decisions → requirements

| Decision | Requirements |
| --- | --- |
| D1 Next policy | PLAT-01 |
| D2 Runtime/lockfile | PLAT-02 |
| D3 CSP | SEC-06 |
| D4 SSRF pinning | SEC-01 |
| D5 Rate limiting | SEC-03 |
| D6 Key storage | SEC-07, AI-08 |
| D7 Service worker | PWA-01–05/09 |
| D8 Static route shells | PWA-07 |
| D9 DB atomicity/multi-tab | DATA-01/06 |
| D10 Import/export | DATA-02/03/04 |
| D11 AI budget/fallback | AI-01/02/03/04 |
| D12 Search | DATA-08/09 |
| D13 Fonts/build | PLAT-04, PERF-04 |
| D14 Diagnostics | OPS-06 |
| D15 Browser matrix | TEST-09 |
| D16 Style tile | DS-09, HYG-03 |
| D17 Naming | — (deferred) |

---

## F. Release gates → criteria

| Gate | Criteria |
| --- | --- |
| M1 Safe | All P0 closed: PLAT-01, SEC-01/10, DATA-02/06/08/10, PWA-01/02, DS-01/A11Y-01, UX-05/08, TEST-06; P1 enablers PLAT-02/03/04, SEC-02/03/04/05/06/11, PWA-03/04/05/10, A11Y-02, TEST-02/03/05; SEC-01 runtime confirmed or URL route disabled; 3 clean E2E runs; cold/slow offline passes. DATA-13 is M2; no Dexie schema bump in M1. |
| M2 Solid | All P1 closed or owner-deferred; runtime audit has no un-triaged critical/high and the full-tree triage is checked in; production/offline/axe CI; AI/API/PWA/data gates |
| M3 Sharp | P2 dispositions recorded; budgets met; docs/ADRs/runbooks current; release notes |

**Consistency check:** every finding in `AUDIT-REGISTER.md` appears in matrix A; every P0/P1 in `PRD-V3.md` appears in matrix B; every route in `COVERAGE-LEDGER.md` maps here. Any future finding must add a row before implementation.

### Mechanical verification

Command (scope: requirement rows in `PRD-V3.md`, excluding finding IDs):

```bash
python3 - <<'EOF'
import re
from collections import Counter
s = open('PRD-V3.md').read()
rows = []
for line in s.splitlines():
    m = re.match(r'^\|\s*([A-Z][A-Z0-9]*-\d+)\s*\|(.*)$', line)
    if m and not m.group(1).startswith('F-'):
        c = [x.strip() for x in line.strip('|').split('|')]
        if len(c) >= 4: rows.append((m.group(1), c[2]))
print(len(rows), len(set(i for i, _ in rows)), Counter(p for _, p in rows))
EOF
```

Result at the 2026-10-22 snapshot: **135 requirements, 135 unique, 0 duplicates; 14 P0 / 99 P1 / 22 P2; every P0/P1 present in matrix B; 0 missing traceability references; markdownlint exit 0 for all seven documents (MD013 disabled).**

Status vocabulary: `Pass`, `Fail`, `Not run`, `Partial — blocking`, `Partial — baseline only`; every status must name its evidence artifact. No "pass-ish" statuses.
