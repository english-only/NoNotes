# NoNotes — Generational Makeover PRD

| Field | Value |
| --- | --- |
| **Status** | Draft v1.0 — for review before implementation |
| **Project** | NoNotes (`package.json` v2.2.1, `AGENTS.md` v2.2.1) |
| **Date** | 2026-10-07 |
| **Scope** | Whole-experience UI/UX redesign: brand, design system, all screens, study loop, PWA identity |
| **Target cohort** | Gen Z university students, 18–24 |
| **Harness** | ECC (Everything Claude Code) — skills, agents, commands, hooks, rules, MCP |
| **MCP** | Context7, shadcn, Radix UI (defined by ECC in `~/.agents/mcp.json`) |

---

## 0. How to read this document

Every requirement carries a provenance label, so no reader has to guess what was decided versus what was inferred:

- **DECIDED** — stated by the project owner in the scoping interview. Not up for silent reinterpretation.
- **ASSUMED** — my inference from the repository or from the direction. Must be confirmed or overturned before the phase that depends on it ships.
- **OPEN** — genuinely undecided; listed again in §14 with a blocking status.

There was no prior strategy document, backlog item, or design brief for this work. This PRD is the first artifact: the direction comes from the interview, and the current-state analysis comes from the repository, not from invented research. Nothing here cites a user study that does not exist.

---

## 1. Summary

NoNotes is a local-first study app — AI flashcards generated from the user's own material, FSRS scheduling, Feynman evaluation, global search, analytics, offline PWA. Its engineering is stronger than its surface: the product reads as a well-built 2024 developer tool rather than a 2026 study companion for university students.

This makeover rewrites the visual language and interaction feel from the token layer up: a **calm/frosted glass** register, **sharp and direct** voice, and **pervasive motion** gated behind reduced-motion preferences — applied across the shell, every screen, the study loop, the landing page, and the installable app identity, with the name open for change.

**DECIDED** the scope is the whole experience including the core study loop. **DECIDED** there are no sacred cows where a component, layout, token, or flow is not serving the modern target. **ASSUMED** two invariants survive anyway, because they are product promises rather than legacy — the app stays local-first (no accounts, no server-side copy of user data) and AI keys stay in browser `localStorage`. Both are currently stated as selling points on the landing page and must be treated as requirements the redesign is built around, not obstacles it works around.

The work is delivered under the ECC harness: every phase names the skills to load before writing code, the agents to review with, the commands that gate the phase, and the MCP tools that supply component sources and documentation.

---

## 2. Problem statement and evidence

### 2.1 Why the current surface under-serves the cohort

Evidence below is from this repository. Where a claim is a judgement rather than an observation, it is marked.

| Observation | Where | Why it matters for 18–24 |
| --- | --- | --- |
| The hero is a centred headline over a gradient accent ("Study with **intention** not repetition.") with a violet→accent gradient and two radial "glow" blobs behind the page | [app/page.tsx:168](../../../app/page.tsx), `.app-backdrop` in [app/globals.css:178](../../../app/globals.css) | The cohort reads this pattern as generic AI-SaaS marketing; it is the exact composition the repo's own rules ban (§2.2) |
| Violet is the identity colour: `--primary: oklch(0.72 0.16 287)` in dark, `oklch(0.48 0.2 287)` in light, `--glow-violet`, plus `#a78bfa` in all three icon assets | [app/globals.css:103](../../../app/globals.css), `public/favicon.svg`, `public/icons/icon-192.svg`, `public/icons/icon-512.svg` | "Dark purple" is the current entire brand, and it is the single most saturated signal of the previous generation of AI products (ASSUMED judgement) |
| Type is Geist + Geist Mono + Space Grotesk headings | [app/layout.tsx:2](../../../app/layout.tsx) | A 2024 dev-tool pairing; it carries no editorial or product character for a study audience (ASSUMED judgement) |
| Only 9 UI primitives exist, and surfaces are near-uniform: the same `rounded-xl border border-border/60 bg-card/40 p-6 transition-colors hover:bg-card/60` shell repeats across settings, analytics and dashboard | [components/ui](../../../components/ui), [app/(workspace)/settings/_components/settings-page.tsx:156](../../../app/%28workspace%29/settings/_components/settings-page.tsx) | Uniform radius/spacing/shadow across every component is a named anti-pattern in [rules/web/design-quality.md](../../../rules/web/design-quality.md) ("no hierarchy") |
| Glass today is incidental — a few `backdrop-blur-xs/sm/xl` on the header, landing nav, dialog and sheet overlays | [components/layout/app-shell.tsx:46](../../../components/layout/app-shell.tsx), [components/search/command-palette.tsx:205](../../../components/search/command-palette.tsx) | Depth exists but is ungoverned: no material spec, no fallback, no contrast rule |
| Motion is centralised and disciplined, but mostly small: fade/slide variants, a 0.15–0.5 s scale, one page transition | [lib/motion.ts](../../../lib/motion.ts), [app/(workspace)/layout.tsx:24](../../../app/%28workspace%29/layout.tsx) | The infrastructure is good, the expressive range is narrow — `cardFlip`, `ratingPulse` and `progressFill` are defined in `lib/motion.ts` but not wired into the study loop (ASSUMED — verify usage during Phase 2) |
| The app is locked to dark: `class="dark"` is hard-coded and viewport `colorScheme: "dark"`, while light tokens exist and are unused | [app/layout.tsx:41](../../../app/layout.tsx), [app/globals.css:55](../../../app/globals.css) | Half the token system is dead weight; and "do not default to dark mode automatically" is an explicit rule in [rules/web/design-quality.md](../../../rules/web/design-quality.md) |
| First-run has no onboarding: the landing page is the only entry, then `/dashboard` | [app/page.tsx](../../../app/page.tsx), `manifest.json` `start_url: "/dashboard"` | A student arriving cold gets a dashboard, not a first win — the activation moment is unguarded (ASSUMED) |
| Six top-level destinations are all equally weighted: Dashboard, Courses, Study, Feynman, Analytics, Settings | [components/layout/navigation.ts](../../../components/layout/navigation.ts) | "Feynman" is unexplained jargon in a primary nav; "Study" and "Courses" overlap as verbs (ASSUMED) |
| Visible strings are editorial and em-dash heavy: "Cards that come from your material — not a model's imagination.", "Your material remembers you.", "No accounts, no lock-in." | [app/page.tsx](../../../app/page.tsx) | Good craft, wrong register for the DECIDED voice (§5.2) |
| Docs contradict each other on test counts: `AGENTS.md`/`.agents/FRONTEND.md` say 268 tests, `README.md` says 378 | [AGENTS.md:148](../../../AGENTS.md), [.agents/FRONTEND.md:63](../../../.agents/FRONTEND.md), [README.md](../../../README.md) | Any "no regression" claim needs a measured baseline, not a document's number (§12.1) |

### 2.2 The rulebook conflict — resolve this before writing a line of UI

Two existing governance files constrain this redesign, and one of them contradicts the direction:

- [.agents/FRONTEND.md:84](../../../.agents/FRONTEND.md) — **Prohibited (EXPLICIT BAN):** "Generic AI-SaaS UI patterns (violet-on-white gradient hero, **random glassmorphism**)" and "Random gradients, glows, or decorative animation in the app surface". The current landing hero and `.app-backdrop` glows are violations of this rule *today*.
- [rules/web/design-quality.md](../../../rules/web/design-quality.md) — lists **"Glassmorphism with real depth"** as a *worthwhile* style direction, bans the "stock hero section with centered headline, gradient blob", and requires depth/layering and intentional rhythm.

These are reconcilable, and the reconciliation is the design thesis of this PRD:

> **Random glass is banned; systematic glass is the direction.** The difference is that every frosted surface is justified by layering, has a named material token, a specified blur/tint/border recipe, a contrast-tested text pairing, and a solid fallback. Decorative glow blobs are removed; depth comes from material, layering, and motion instead.

**DECIDED** the v1 conflict resolution is to amend [.agents/FRONTEND.md](../../../.agents/FRONTEND.md) as part of Phase 1 rather than leave a rule that contradicts the shipped design (§10.6). Leaving both would guarantee that ECC agents fight the redesign on its own terms.

### 2.3 Harness state — a hard prerequisite

The ECC surfaces this PRD depends on are **tracked in git but deleted from the working tree** (932 uncommitted deletions, all of them deletions and nothing else — verified with `git status` and `git diff --diff-filter=D`). Verified inventory in `HEAD`:

| Surface | In `HEAD` | In working tree now |
| --- | --- | --- |
| `skills/` | 464 files, 286 `SKILL.md` | **deleted** |
| `agents/` | 68 agent files | **deleted** |
| `.claude/commands/` | 3 commands | **deleted** (root `commands/`: 0 files) |
| `.agents/skills/` | includes the project's own `nonotes-product-design` ruleset | **deleted** |
| `.opencode/commands/` | 35 commands | present |
| `rules/` | 122 files | present |
| `hooks/` | 5 files | **deleted** |
| Global pack `~/.agents/skills` | 308 skills (design/brand/a11y set present) | present |

**DECIDED (owner):** the deletions stay. **CONSEQUENCE:** Phases 1–5 cannot load `design-system`, `liquid-glass-design`, `motion-ui`, `brand-discovery`, `taste` and similar project skills from this checkout, and `nonotes-product-design` — the 410-rule master ruleset this repo's own frontend guide tells agents to load — is reachable only as a blob in git history. Phase 0 resolves this by re-materialising the surfaces this work needs; see §9.1 and §14 (Q1).

---

## 3. Target user

**DECIDED** — Gen Z university students, 18–24.

### 3.1 Context of use

| Dimension | Description |
| --- | --- |
| **Context** | Undergrad courses with dense source material: lecture PDFs, textbook chapters, slide decks, readings. Study happens in short, frequent, mobile-first bursts plus a few long laptop sessions before assessments. |
| **Jobs to be done** | 1) Turn this week's material into something I can actually drill. 2) Tell me what to review today so I stop guessing. 3) Let me explain a topic out loud and find out whether I really know it. 4) Make progress feel visible enough to keep going. |
| **Environment** | Shared and unreliable connectivity (libraries, transit, lecture halls); a laptop plus a phone; sessions that start on one device and continue on the other *only if nothing leaves the browser* (ASSUMED — cross-device sync is deliberately out of scope, see §4). |
| **Existing habits** | Anki (powerful, visually hostile), Quizlet (friendly, paywalled, cloud-bound), Notion (flexible, no scheduling), generic AI chat (fast, no memory, no scheduling). |
| **Bounce moments** | Landing page reads as another AI wrapper → never installs. Reaches dashboard with zero content → does not know the first action. Card generation is slow with no visible progress → assumes a hang. Study loop feels like a form → does not return for session two. |

### 3.2 What "generational" must mean here (and must not)

**DECIDED** generational means *native to this cohort's taste and expectations*, not *loud*. The chosen register is calm glass with sharp copy — precision and restraint, not neon maximalism. Three consequences:

1. **Depth over decoration.** Frosted layering, real elevation, considered motion. Not gradient blobs and not "more purple".
2. **Speed is a feature.** This cohort abandons slow surfaces. Motion must be fast, interruptible, and honest about latency; progress must be visible for anything over ~1s (already a binding rule in [AGENTS.md](../../../AGENTS.md) §Performance Rules).
3. **Ownership is a selling point.** "Your data never leaves this browser" is a credible differentiator against cloud-locked competitors and must survive the redesign intact.

---

## 4. Goals, non-goals, and invariants

### 4.1 Goals

| # | Goal | Measure of success |
| --- | --- | --- |
| G1 | A visual language with a point of view: calm/frosted glass, systematic, contrast-tested, and unmistakably not a template | Style tile signed off; `rules/web/design-quality.md` "Required Qualities" satisfied (≥4) on every surface |
| G2 | The study loop becomes the flagship experience it should be | Activation and session metrics (§8.1); motion and a11y gates pass |
| G3 | Depth and layering are governed by named material tokens rather than ad-hoc `backdrop-blur-*` | Every frosted surface references a token; zero raw blur values in component code |
| G4 | Motion is pervasive, fast, and fully reversible by user preference | No motion path bypasses `prefersReducedMotion()`; reduced-motion e2e run passes |
| G5 | Copy speaks in the DECIDED voice across every user-visible string | String inventory reviewed; zero em-dash editorial hedges in product UI |
| G6 | Installable identity matches the product: name, icons, theme colour, splash | `manifest.json` + icon set + e2e PWA spec updated and green |
| G7 | Accessibility is a first-class gate, not a post-pass | WCAG 2.2 AA on all touched surfaces; keyboard-only and reduced-motion runs green |
| G8 | No regression in behaviour, tests, coverage, or offline capability | Baseline captured in Phase 0; suites green at every phase exit |

### 4.2 Non-goals

- **No accounts, no backend, no server-side user data.** Local-first is an invariant, not legacy.
- **No cross-device sync.** Explicitly out of scope (would require the backend this product refuses).
- **No server-side telemetry.** Metrics must be computable in the browser (§8.1).
- **No second primitive library** in the component tree (see §11.4 for how Radix UI MCP is used without violating this).
- **No weakening of tests to make a phase pass.** Tests may be *deliberately updated* where the redesign intentionally changes behaviour or identity; see §12.2.
- **No re-litigating FSRS scheduling semantics** — the algorithm's behaviour and pinned outputs are a correctness surface, not a styling surface. Its *presentation* is fully in scope; its *scheduling decisions* are not (ASSUMED — confirm; see §14 Q4).
- **No removal of focus rings, no emoji-as-icons, no dead buttons, no horizontal scroll on mobile** — all already banned by [.agents/FRONTEND.md:84](../../../.agents/FRONTEND.md).

### 4.3 Invariants (binding on every phase)

1. Data stays in the browser: IndexedDB/Dexie, `localStorage` for provider keys. No new network calls to our own infrastructure.
2. Offline PWA keeps working: service worker, `manifest.json`, install + offline study.
3. AI provider flexibility is preserved: user-supplied Gemini key or any OpenAI-compatible endpoint.
4. Bulk write discipline: no per-row writes in loops; batch via `createChunks` / `bulkAdd` / `bulkPut` inside a transaction ([AGENTS.md](../../../AGENTS.md) §Performance Rules: 1,000 chunks measured 4,067 ms per-row vs 76 ms batched).
5. Any operation over ~1s surfaces progress to the UI.
6. Coverage ratchet on `lib/**` and `app/_components` holds; ECC minimum is 80%.
7. Immutability, error handling, and file-size rules in `rules/` remain binding.

---

## 5. Experience direction

### 5.1 Visual register — **DECIDED: calm / frosted glass**

Built for 90-minute study sessions rather than the landing-page click. Concretely:

| Axis | Direction |
| --- | --- |
| **Canvas** | Deep, low-fatigue base. Retain the current deep canvas idea but remove the two decorative radial glows (`.app-backdrop`) and replace them with a single governed ambient layer that can be disabled. |
| **Material** | Frosted glass as a *system*: 3 elevation levels (raised / floating / overlay), each with defined blur radius, tint, border, inner highlight, and shadow. |
| **Colour** | Violet stops being the identity. A restrained neutral-forward palette with one semantic accent family; colour carries meaning (due, again, mastered) rather than decoration. |
| **Depth** | Layering does the work: surfaces overlap, float, and respond. No glow blobs, no gradient hero. |
| **Personality carrier** | Typography, spacing rhythm, and motion — not saturation. |
| **Texture** | Optional subtle grain/noise on large empty surfaces to avoid "flat glass" (ASSUMED — evaluate in the style tile). |

**ASSUMED / OPEN:** the app is currently dark-locked. Preferred resolution is a deliberate dark-primary identity *plus* a real, intentional light theme, since `rules/web/design-quality.md` forbids defaulting to dark automatically and half the token system is already written for light. If light is not worth the cost, the light tokens must be deleted rather than left as dead code (§14 Q3).

### 5.2 Voice — **DECIDED: sharp and direct**

Short. Confident. Product-led. No hedging, no em-dash editorialising, no corporate warmth, no hype adjectives. Verb-first labels; concrete nouns; say what happens.

| Surface | Current | Target |
| --- | --- | --- |
| Landing H1 | "Study with intention not repetition." | "Know it. Not just read it." |
| Landing badge | "Local-first · No account · Works offline" | "No account. Works offline. Your data stays on your device." |
| Feature H2 | "Cards that come from your material — not a model's imagination." | "Cards built from your own source. Nothing invented." |
| Feature H2 | "The best test of understanding is explaining it simply." | "Explain it out loud. See what you actually know." |
| Privacy H2 | "Your study data stays yours." | "Your data never leaves this browser." |
| CTA H2 | "Your material remembers you." | "Start with one course. Two minutes." |
| Rating label | "Again / Hard / Good / Easy" + hints "Forgot it / Took effort / Remembered / Too easy" | Keep the four ratings; sharpen hints to state consequences: "Show again today" / "Soon" / "On schedule" / "Push it out" (ASSUMED — validate in Phase 2) |
| Nav label | "Feynman" | "Explain" (ASSUMED — naming jargon must not survive into primary nav) |

**Rules of the voice:** no exclamation marks; no "unleash/supercharge/seamless/powerful"; no claims the product cannot make (already banned: "Fake metrics or fabricated product claims"); one idea per sentence; measure or delete.

### 5.3 Motion — **DECIDED: everywhere, gated**

Motion is a primary carrier of the generational feel, applied within the existing discipline in [lib/motion.ts](../../../lib/motion.ts):

- Extend the timing scale into a **named motion language** (duration + easing + purpose), consumed only via tokens — no hardcoded durations in components.
- Interaction motion: press, hover, focus, toggle, rating select, list stagger, section reveal, page transition.
- **Flagship motion:** the card reveal becomes a real 3D flip (the `cardFlip` variant already exists unused), rating selection pulses (`ratingPulse`), session progress fills (`progressFill`), and completion earns a short, tasteful celebration — all interruptible and skippable.
- **Hard gate:** every animated path must degrade to a static, still-comprehensible state under `prefers-reduced-motion: reduce`. The runtime helper `prefersReducedMotion()` / `motionForPreference()` in [lib/motion.ts:136](../../../lib/motion.ts) is the only sanctioned entry point.
- **Budget:** motion must never block input; no entry animation longer than 300 ms on a route change; no animation on the critical path of the study loop.

---

## 6. Design system specification

Target specification for [app/globals.css](../../../app/globals.css) (Tailwind 4 `@theme inline` + CSS variables) and [components.json](../../../components.json) (style `base-nova`, `baseColor: neutral`, icons `lucide`). Values below are the contract the implementation must satisfy; exact numbers are finalised in the style tile (Phase 1) but the *structure* is fixed here.

### 6.1 Token structure (required shape)

| Group | Tokens | Notes |
| --- | --- | --- |
| Canvas | `--background`, `--canvas-ambient` | Replaces `.app-backdrop` glows with one governed layer |
| Material | `--glass-raised-*`, `--glass-floating-*`, `--glass-overlay-*` → `{bg, blur, border, highlight, shadow}` | Three elevations, not ad-hoc `backdrop-blur-*` |
| Surface | `--surface-2`, `--surface-3` (exist) | Keep; ensure they are used consistently |
| Text | `--foreground`, `--muted-foreground`, `--card-foreground`, `--glass-*-foreground` | Glass needs its own tested foreground pairs |
| Accent | `--primary` family, `--accent`, plus semantic `--success`, `--warning`, `--destructive`, `--info` (exist) | Accent family replaces violet-as-identity |
| Structure | `--border`, `--input`, `--ring`, radii scale | Radii scale must stop being uniform across components |
| Motion | `--motion-{instant,micro,short,medium,slow}` + easings (exist) | Extend with spring presets for framer-motion parity |
| Charts | `--chart-1..5` (exist) | Re-derive from the new palette so analytics matches the system |

### 6.2 Glass material contract

Every frosted surface must specify, via tokens:

1. **Blur radius** — capped (ASSUMED ≤ 20px) for mobile GPU cost; never stacked more than two deep.
2. **Tint + alpha** — darkening or lightening tint per elevation, with a measured floor: tiers that carry text need tint alpha ≥ 0.94, because muted text falls below 4.5:1 at anything under ~0.935 against a bright backdrop. Decorative tiers cap at 0.72 and carry no text. Measured tables in [STYLE-TILE.md](STYLE-TILE.md).
3. **Border** — hairline highlight border, so edges read without shadow.
4. **Inner highlight** — top edge catch-light for material realism.
5. **Shadow** — elevation-appropriate, not the same shadow everywhere.
6. **Solid fallback** — `@supports not (backdrop-filter: blur())` and low-power paths render a solid surface with identical contrast.
7. **Text pairing** — the foreground token tested against the **worst-case backdrop pixel**, not the average.

### 6.3 Accessibility constraints (binding)

| Constraint | Target |
| --- | --- |
| Standard | WCAG 2.2 AA on every touched surface |
| Text contrast | ≥ 4.5:1 body, ≥ 3:1 large — measured against worst-case backdrop under glass |
| Non-text contrast | ≥ 3:1 for focus rings, borders, icons, and state indicators |
| Target size | ≥ 24×24 CSS px minimum (AA); existing 44px touch expansion for coarse pointers in [app/globals.css:205](../../../app/globals.css) is retained |
| Keyboard | Every control reachable; dialogs trap focus and close on Escape; study loop keeps Space-reveal and 1–4 rating |
| Reduced motion | All motion gated; the flow remains fully comprehensible |
| Non-colour signalling | Status never conveyed by colour alone (already in [.agents/FRONTEND_QA_CHECKLIST.md](../../../.agents/FRONTEND_QA_CHECKLIST.md)) |
| Transparency preference | Honor `prefers-reduced-transparency` where supported as progressive enhancement (ASSUMED) |

---

## 7. Screen-by-screen scope

Every screen below is in scope. "Files" lists the implementation surface; page-level `_components/` directories hold the real work.

### 7.1 Flagship — Study loop

| | |
| --- | --- |
| **Current** | `rounded-2xl` card in a muted shell, linear progress bar, four rating buttons with a keyboard hint line, `Space` to reveal, `1–4` to rate, several distinct loading/empty/error branches rendered inline |
| **Target** | The product's signature moment: material card that flips in 3D, rating row that responds with weight and colour meaning, progress that reads as distance travelled, session completion that lands as a reward, and a session header that shows what is due and why |
| **Files** | [app/(workspace)/study/_components/study-session.tsx](../../../app/%28workspace%29/study/_components/study-session.tsx), [study-picker.tsx](../../../app/%28workspace%29/study/_components/study-picker.tsx), [study/[deckId]/page.tsx](../../../app/%28workspace%29/study/[deckId]/page.tsx) |
| **Acceptance criteria** | 1) Reveal, rate, and completion all animated via tokens and fully reduced-motion-safe. 2) Keyboard path (`Space`, `1–4`, `Escape`) unchanged and covered by e2e. 3) Under 100 ms from rating tap to next card rendered on a mid-tier device profile. 4) Contrast measured against worst-case glass backdrop. 5) No layout shift when the card content length varies. 6) Existing study-session unit tests still pass (updated only for intentional markup change). |

### 7.2 Shell and navigation

| | |
| --- | --- |
| **Current** | Header with `backdrop-blur-sm`, desktop sidebar, mobile sheet nav, 6 equal-weight destinations ([navigation.ts](../../../components/layout/navigation.ts)) |
| **Target** | A material shell: floating glass surfaces that reveal depth on scroll, a hierarchy that puts **Study** first, clearer grouping (Study/Courses primary; Dashboard/Explain/Analytics secondary; Settings utility), and mobile navigation that feels native |
| **Files** | [app/(workspace)/layout.tsx](../../../app/%28workspace%29/layout.tsx), [components/layout/app-shell.tsx](../../../components/layout/app-shell.tsx), [desktop-sidebar.tsx](../../../components/layout/desktop-sidebar.tsx), [mobile-navigation.tsx](../../../components/layout/mobile-navigation.tsx), [sidebar-nav.tsx](../../../components/layout/sidebar-nav.tsx), [navigation.ts](../../../components/layout/navigation.ts) |
| **Acceptance criteria** | 1) No horizontal overflow at 390×844 (asserted in the responsive e2e spec). 2) `nav[aria-label='Main navigation']` / `Main navigation` / `Mobile navigation` semantics preserved or updated deliberately and consistently across e2e. 3) Active state communicated by more than colour. 4) Scroll-linked material change runs at 60fps on the mid-tier profile. |

### 7.3 Dashboard

**Target:** the "what should I do now" screen — due-today as the single dominant action, momentum (streak/retention) treated as designed data visualisation rather than stat cards, and a first-run state that leads to the first course.
Files: [app/(workspace)/dashboard/page.tsx](../../../app/%28workspace%29/dashboard/page.tsx), [dashboard-stats.tsx](../../../app/%28workspace%29/dashboard/_components/dashboard-stats.tsx).
Acceptance: due-count primary action above the fold at 390×844; one declared empty state per data condition; charts use `--chart-*` from the new palette; skeleton → content transition uses tokens.

### 7.4 Courses / decks / generation

**Target:** progressive disclosure for a genuinely complex hierarchy (course → topic → deck → card) with a material breadcrumb; the generation dialog becomes a confident, progress-first experience where the "no truncation, source-grounded" promise is visible while it runs.
Files: [app/(workspace)/courses/page.tsx](../../../app/%28workspace%29/courses/page.tsx), [course-list.tsx](../../../app/%28workspace%29/courses/_components/course-list.tsx), [course-workspace.tsx](../../../app/%28workspace%29/courses/_components/course-workspace.tsx), [deck-workspace.tsx](../../../app/%28workspace%29/courses/_components/deck-workspace.tsx), `create-*-dialog.tsx`, [generate-from-source-dialog.tsx](../../../app/%28workspace%29/courses/_components/generate-from-source-dialog.tsx), [create-source-dialog.tsx](../../../app/%28workspace%29/courses/_components/create-source-dialog.tsx).
Acceptance: dialogs open/close with material motion and trap focus; extraction and generation show progress (invariant 5) with cancel semantics; review/edit/reject states of generated cards are visually distinct; destructive actions confirm.

### 7.5 Explain (Feynman)

**Target:** treat the explain-and-evaluate loop as a crafted writing experience — a real editor surface, evaluation revealed progressively as a graded response, not a spinner followed by a wall of text.
Files: [app/(workspace)/feynman/page.tsx](../../../app/%28workspace%29/feynman/page.tsx), [feynman-evaluation.tsx](../../../app/%28workspace%29/feynman/_components/feynman-evaluation.tsx).
Acceptance: `role="status"` / `role="alert"` semantics preserved; scoring animation is reduced-motion-safe; long evaluations remain readable (max-width reading measure per [.agents/FRONTEND.md](../../../.agents/FRONTEND.md) §3).

### 7.6 Analytics

**Target:** data visualisation as part of the design system (a named requirement in [rules/web/design-quality.md](../../../rules/web/design-quality.md)): retention curves, workload forecast, and review heatmap built from the new palette, with clear hierarchy rather than uniform metric cards.
Files: [app/(workspace)/analytics/page.tsx](../../../app/%28workspace%29/analytics/page.tsx), [analytics-dashboard.tsx](../../../app/%28workspace%29/analytics/_components/analytics-dashboard.tsx).
Acceptance: charts keyboard/tooltip accessible; numbers use tabular figures; empty and loading states declared.

### 7.7 Settings

**Target:** provider setup is the highest-stakes first-run task (no key ⇒ no product). Make it a guided, verifiable step with clear success/failure, while keeping import/export and data controls calm and unambiguous.
Files: [app/(workspace)/settings/page.tsx](../../../app/%28workspace%29/settings/page.tsx), [settings-page.tsx](../../../app/%28workspace%29/settings/_components/settings-page.tsx), [ai-provider-section.tsx](../../../app/%28workspace%29/settings/_components/ai-provider-section.tsx).
Acceptance: labels bound with `htmlFor`; secret reveal/hide keeps `aria-label`; import/export flows unchanged behaviourally; destructive data actions confirmed twice.

### 7.8 Landing page

**Target:** a page that proves the product in the first viewport instead of asserting it — replacing the centred gradient hero with the sharp-and-direct headline, a real product surface rendered in the new material language, and proof (offline, local-first, source-grounded) presented as fact rather than badge copy.
Files: [app/page.tsx](../../../app/page.tsx), [components/landing/product-preview.tsx](../../../components/landing/product-preview.tsx).
Acceptance: no gradient-blob hero; `app-backdrop` glows removed; Lighthouse performance and a11y not regressed vs baseline; every claim on the page is true of the product.

### 7.9 Global search

**Target:** command palette re-skinned as the fastest path to anything, with material overlay, keyboard-first states, and result grouping that reads at a glance.
Files: [components/search/command-palette.tsx](../../../components/search/command-palette.tsx), `lib/search/**`.
Acceptance: `role="dialog"`, `aria-modal`, `aria-selected`, `aria-activedescendant` semantics preserved (the search e2e spec asserts these); Escape closes; focus returns.

### 7.10 States, errors, and PWA identity

**Target:** skeleton, empty, error, and offline states redesigned as first-class surfaces (`components/ui/skeleton.tsx`, `components/shared/section-placeholder.tsx`, [app/(workspace)/error.tsx](../../../app/%28workspace%29/error.tsx), [app/global-error.tsx](../../../app/global-error.tsx)); app identity regenerated — name, `short_name`, `theme_color`, `background_color`, icons (192/512, maskable), favicon, splash.
Files: [public/manifest.json](../../../public/manifest.json), `public/icons/*`, [public/favicon.svg](../../../public/favicon.svg), [public/sw.js](../../../public/sw.js), [app/layout.tsx](../../../app/layout.tsx).
Acceptance: install works on mobile; icons render correctly as maskable; `theme_color` matches the new canvas; the PWA e2e spec updated for the new name and `start_url`.

---

## 8. Success metrics

### 8.1 Metric set — **DECIDED (owner delegated selection to the PRD)**

NoNotes has no server analytics and cannot add any (invariant). Metrics are therefore computed **in the browser** from data already in IndexedDB, surfaced in a local-only panel, and exportable with the existing export flow.

| # | Metric | Definition | Source | Target |
| --- | --- | --- | --- | --- |
| M1 | **Activation** | New user reaches a first FSRS review within 24h of first visit | `review` repository + local first-seen marker | ≥ 45% (ASSUMED baseline to be measured in Phase 0) |
| M2 | **Time to first card** | Median minutes from first course created to first generated card | Course/deck/flashcard timestamps | ≤ 5 min |
| M3 | **Return rate** | Fraction of activated users with a session on D1 and D7 | Session records in IndexedDB | D1 ≥ 30%, D7 ≥ 15% (ASSUMED) |
| M4 | **Session completion** | Fraction of started study sessions that reach the end of the due queue | Review session state | ≥ 70% |
| M5 | **Interaction feel** | INP p75 on the study loop; route-transition main-thread blocking | Local performance marks | INP p75 ≤ 200 ms; no blocking > 50 ms on rating |
| M6 | **Motion compliance** | % of animated paths that degrade correctly | Automated reduced-motion e2e run | 100% |
| M7 | **Contrast compliance** | % of text/UI pairs meeting §6.3 | Automated contrast assertions on the token matrix | 100% |
| M8 | **Shareability (qualitative)** | Would this screen be worth screenshotting? | Owner review per phase, against [rules/web/design-quality.md](../../../rules/web/design-quality.md) component checklist | Pass on every touched surface |

**Constraints:** M1–M4 require no new dependencies and no network. If a user clears their browser, they are a new user again — that is an accepted limitation of a local-first metric set and must be stated wherever M1–M4 are reported. Any metric panel is opt-in, local, and never transmits.

### 8.2 What is deliberately not a metric

Vanity counts (total cards generated, total minutes), fabricated retention claims, and anything requiring an account. `AGENTS.md` bans fabricated product claims; the same standard applies to this document's own numbers. Every figure marked ASSUMED above is a hypothesis to be replaced by a Phase 0 measurement.

---

## 9. Delivery plan

Six phases. Phase 0 is a prerequisite; Phase 2 carries the mandatory sign-off gate (**DECIDED**: style tile + flagship screen first). Each phase ends with a `/verify`-style gate: tests, typecheck, lint, build, e2e, plus the phase-specific a11y and motion checks.

### 9.1 Phase 0 — Harness and baseline prerequisites

**Goal:** make the ECC surfaces this work needs available, and capture real baselines so "no regression" is measurable.

#### Phase 0 deliverables

1. Re-materialise the required ECC surfaces (subject to §14 Q1): `git restore skills agents .claude .agents/skills` restores the tracked inventory exactly, or selectively restore the subsets consumed by Phases 1–5 — design/brand/motion/a11y skills, `nonotes-product-design`, the review agents, and the command set.
2. Verify the global pack remains usable as a fallback: `~/.agents/skills` (308 skills) carries `accessibility`, `brand-discovery`, `brand-voice`, `design-system`, `frontend-design-direction`, `liquid-glass-design`, `make-interfaces-feel-better`, `marketing-campaign`, `motion-patterns`, `product-lens`, `seo`, `taste`, `ios-icon-gen`.
3. Capture baselines: unit count, e2e count, coverage percentages on `lib/**` + `app/_components`, bundle sizes, Lighthouse scores for `/` and `/dashboard`, and the M1–M4 starting values from seeded local data.
4. Reconcile the test-count contradiction in [.agents/FRONTEND.md](../../../.agents/FRONTEND.md) (268) against [README.md](../../../README.md) (378) with measured numbers.
5. Confirm MCP availability for the three servers and, if `chrome-devtools` is wanted for visual QA, connect it (declared in [.mcp.json](../../../.mcp.json), not currently connected).

**ECC** — skills: `configure-ecc`, `ecc-guide`, `ecc-recipes`, `skill-stocktake`, `skill-scout`, `repo-scan`, `codebase-onboarding`, `git-workflow`. Agents: `spec-miner` (extract the real product spec before rewriting it), `harness-optimizer`, `code-explorer`. Commands: `/harness-audit`, `/checkpoint`, `/learn`, `/skill-create`.
**MCP:** `context7` → nothing yet; `shadcn` → `get_project_registries` to confirm the registry set ([components.json](../../../components.json) currently has `registries: {}`); `radix-ui` → `primitives_list_components` / `themes_list_components` to inventory reference material.
**Exit criteria:** baseline recorded in `docs/archive/generational-makeover/BASELINE.md`; every skill/agent/command referenced by Phases 1–5 resolves; suites green at the captured baseline.

### 9.2 Phase 1 — Design system foundation

**Goal:** the token layer, material system, motion language, and governance change that everything else composes from.

#### Phase 1 deliverables

1. Rewrite [app/globals.css](../../../app/globals.css): new palette, glass material tokens (3 elevations), radii, shadows, ambient layer replacing `.app-backdrop`, chart palette, extended motion tokens. Remove dead light-mode tokens or make light real (§14 Q3).
2. Amend [.agents/FRONTEND.md](../../../.agents/FRONTEND.md) §3/§6 to the new direction (§2.2), fix its dead skill references (`ui-ux-pro-max`, `tailwind-css-patterns`, `react-best-practices` are missing everywhere; `verification-before-completion` exists only globally), and re-point it at the restored skills.
3. Primitives pass in [components/ui](../../../components/ui): button, card, badge, input, textarea, dialog, sheet, separator, skeleton — material-aware variants, real hover/focus/pressed/disabled/loading states, no uniform radius/shadow.
4. Build the **style tile**: palette swatches, type scale, material samples, motion samples, and one representative composite screen, rendered in-app. *Status: built — `/style-tile`, with the four candidates, measured contrast tables and the sign-off decisions in [STYLE-TILE.md](STYLE-TILE.md).*
5. Automated contrast assertions over the token matrix; reduced-motion audit of every animated token path.

**ECC** — skills: `design-system`, `liquid-glass-design`, `make-interfaces-feel-better`, `motion-foundations`, `motion-patterns`, `taste`, `frontend-design-direction`, `accessibility`, `frontend-a11y`, `react-patterns`. Agents: `a11y-architect` (contrast/target-size review), `architect` (token architecture), `code-reviewer` + `typescript-reviewer` (token + primitive diffs), `code-simplifier`. Commands: `/plan`, `/tdd`, `/code-review`, `/quality-gate`, `/verify`.
**MCP:** `shadcn` → `search_items_in_registries` + `get_item_examples_from_registries` for material/overlay patterns, `get_add_command_for_items` to add primitives the sanctioned way, `get_audit_checklist` after every add. `radix-ui` → `primitives_get_component_documentation` for overlay/focus/portal behaviour specs (reference only, §11.4). `context7` → `resolve-library-id` then `query-docs` for Tailwind 4 theming, `backdrop-filter` performance, and WCAG contrast on translucent surfaces.
**Exit criteria:** style tile signed off; every token consumed by at least one primitive; contrast and reduced-motion assertions green; primitives pass review with no CRITICAL/HIGH findings.

### 9.3 Phase 2 — Flagship screen: the study loop

**Goal:** prove the direction on the screen that decides whether the cohort returns. **DECIDED:** this is the sign-off gate before the rest of the app is touched.

#### Phase 2 deliverables

1. Rebuild [study-session.tsx](../../../app/%28workspace%29/study/_components/study-session.tsx) on the new system: 3D card reveal (wire `cardFlip`), rated feedback (`ratingPulse`), progress treatment (`progressFill`), completion moment; shell chrome retuned so nothing competes with the card.
2. Wire the voice into every string in the loop.
3. Stale-card and double-interaction behaviour preserved exactly (the existing guards around `didInteract` and same-frame keydown/click are correctness, not styling).
4. Add Playwright coverage for reveal → rate → completion, the keyboard path, and the reduced-motion path.
5. Measurement hooks for M4 and M5 (local only).

**ECC** — skills: `motion-ui`, `motion-advanced`, `react-patterns`, `react-performance`, `frontend-patterns`, `accessibility`, `tdd-workflow`, `react-testing`, `e2e-testing`, `verification-loop`. Agents: `e2e-runner`, `performance-optimizer` (INP on the loop), `a11y-architect`, `react-reviewer` + `typescript-reviewer`, `silent-failure-hunter` (the loop has many branches; a swallowed error here is invisible). Commands: `/tdd`, `/e2e`, `/code-review`, `/verify`, `/quality-gate`.
**MCP:** `shadcn` → `get_item_examples_from_registries` for card/flip/progress patterns; `get_audit_checklist` post-build. `radix-ui` → reference behaviour for focus management during reveal/rate. `context7` → `query-docs` on framer-motion 13 layout/spring APIs, and on `preserve-3d`/backface compositing performance.
**Exit criteria:** owner sign-off on the flagship; INP p75 ≤ 200 ms on the mid-tier profile; keyboard, contrast, and reduced-motion gates green; existing study unit tests pass (updated only for intentional markup).

### 9.4 Phase 3 — Shell, navigation, dashboard, courses

**Goal:** carry the language through the app's structural surfaces.

**Deliverables:** material shell and navigation hierarchy (§7.2), dashboard as the "now" screen (§7.3), courses/decks/generation flows (§7.4), plus the shared state components (skeleton/empty/error) they depend on.
**ECC** — skills: `frontend-patterns`, `react-patterns`, `motion-patterns`, `browser-qa`, `click-path-audit`, `workspace-surface-audit`, `e2e-testing`, `verification-loop`. Agents: `react-reviewer`, `code-reviewer`, `e2e-runner`, `refactor-cleaner` (remove superseded styles), `doc-updater`. Commands: `/tdd`, `/e2e`, `/code-review`, `/refactor-clean`, `/verify`.
**MCP:** `shadcn` → registry search for nav/dialog/sheet/breadcrumb patterns + `get_add_command_for_items`; `radix-ui` → documentation for navigation-menu/dialog/sheet accessibility contracts; `context7` → `query-docs` on Next.js 16 App Router patterns and Tailwind 4 responsive composition.

### 9.5 Phase 4 — Landing page, naming, and PWA identity

**Goal:** the outward identity, including the rename workstream.

#### Phase 4 deliverables

1. Landing rebuild (§7.8): sharp headline, real product surface in the new material language, proof as fact.
2. **Naming workstream** (**DECIDED** open). Required: criteria, candidate exploration, and validation. Criteria (ASSUMED): ≤ 3 syllables and ≤ 12 chars for `short_name`; unambiguous in speech; no collision with existing study tools; local-first connotation welcome but not required; domain and trademark checks before commitment; works with the calm/sharp direction. Candidate axes to explore: (a) keep-and-sharpen (a descriptive name that states the promise), (b) recall/memory vocabulary, (c) neutral single-word. **No name may be adopted without availability checks** — this PRD deliberately does not select one.
3. PWA identity: `manifest.json`, icons (incl. maskable), favicon, splash, `theme_color`/`background_color`, metadata title/description in [app/layout.tsx](../../../app/layout.tsx).
4. Update the PWA e2e spec, which currently asserts `manifest.name === "NoNotes"` and `start_url === "/dashboard"` — deliberate change, documented (§12.2).

**ECC** — skills: `brand-discovery`, `brand-voice`, `article-writing`, `content-engine`, `seo`, `market-research`, `competitive-platform-analysis`, `ios-icon-gen`, `marketing-campaign`, `frontend-slides` (if a shareable direction deck is wanted), `search-first`, `deep-research` (only for verifiable public references), `iterative-retrieval`. Agents: `marketing-agent`, `seo-specialist`, `doc-updater`, `code-reviewer`. Commands: `/plan`, `/code-review`, `/verify`, `/update-docs`.
**MCP:** `context7` → `query-docs` for Next.js 16 metadata/manifest and PWA installability requirements; `radix-ui` → reference for any overlay used on the landing surface.
**Note:** naming, domain, and trademark checks are external facts this PRD cannot verify; they are listed in §12.3 as unverifiable-by-repo.

### 9.6 Phase 5 — Remaining surfaces, hardening, and documentation

**Goal:** finish the app, harden it, and leave the harness coherent.

**Deliverables:** Explain (§7.5), Analytics (§7.6), Settings (§7.7), search (§7.9), states and error surfaces (§7.10); full a11y sweep; performance budget pass; offline verification; doc updates ([README.md](../../../README.md), [AGENTS.md](../../../AGENTS.md), `.agents/FRONTEND.md`, codemaps); coverage ratchet confirmation.
**ECC** — skills: `production-audit`, `delivery-gate`, `eval-harness`, `browser-qa`, `verification-loop`, `accessibility`, `frontend-a11y`, `react-performance`, `error-handling`, `safety-guard`, `living-docs-governance`, `documentation-lookup`, `strategic-compact`. Agents: `a11y-architect`, `performance-optimizer`, `security-reviewer`, `silent-failure-hunter`, `type-design-analyzer`, `comment-analyzer`, `pr-test-analyzer`, `doc-updater`, `agent-evaluator`, `conversation-analyzer`. Commands: `/test-coverage`, `/eval`, `/security-scan`, `/update-docs`, `/update-codemaps`, `/quality-gate`, `/verify`, `/checkpoint`.
**MCP:** `shadcn` → `get_audit_checklist` as a final gate; `context7` → `query-docs` for the specific library behaviours being verified; `radix-ui` → reference for any dialog/popover behaviour under audit.
**Exit criteria:** all suites green; coverage ratchet held; Lighthouse a11y ≥ baseline and performance within budget; install + offline study verified; docs updated.

---

## 10. ECC integration map

### 10.1 What ECC is, in this repository

**ECC (Everything Claude Code)** is the agent harness that ships with this repo — a plugin (`ecc@ecc`, v2.2.1, registered via [.claude-plugin/plugin.json](../../../.claude-plugin/plugin.json) and [.agents/plugins/marketplace.json](../../../.agents/plugins/marketplace.json), enabled in `HEAD:.claude/settings.json`) that provides workflow surfaces for multiple harnesses. Verified inventory:

| Surface | Count / location | Current state |
| --- | --- | --- |
| Skills (methodology + domain knowledge) | 286 skills (`skills/*/SKILL.md`); 464 tracked files | deleted from tree; in `HEAD` |
| Agents (review/role checklists) | 68 (`agents/*.md`) | deleted from tree; in `HEAD` |
| Commands | 35 in [.opencode/commands](../../../.opencode/commands); 3 in `.claude/commands`; `AGENTS.md` claims 94 across all mirrors | `.opencode` present; `.claude` deleted |
| Rules (binding guidelines) | 122 files in [rules](../../../rules) — `common`, `web`, `react`, `typescript`, and 18 language dirs | present |
| Hooks | 5 files (`hooks/hooks.json`, `hooks/codex-hooks.json`, `hooks/memory-persistence/hooks.json`, + READMEs) | deleted from tree; in `HEAD` |
| Harness mirrors | `.kiro` (66 agent JSONs, skills, settings), `.cursor` (hooks, rules, skills), `.opencode` (plugins incl. `ecc-hooks.ts`), plus `.gemini`, `.qwen`, `.kimi`, `.trae`, `.codebuddy`, `.hermes`, `.openclaw`, `.adal`, `.pi`, `.codex-plugin` | mixed |
| Project-specific design ruleset | `.agents/skills/nonotes-product-design` (the 410-rule master ruleset referenced by [.agents/FRONTEND.md](../../../.agents/FRONTEND.md)) | deleted from tree; in `HEAD` |

**ECC's operating default** ([AGENTS.md](../../../AGENTS.md)) is relevant to how this PRD is executed: methodology from `skills/`, review from `agents/`, binding constraints from `rules/`, and — critically — *"if the runtime cannot spawn subagents, read the agent/skill files directly and apply their checklists inline; never skip a stage because a subagent isn't available."* This PRD's per-phase tables are therefore executable in any harness.

### 10.2 Skills map (verified to exist)

| Phase | Skills | Why |
| --- | --- | --- |
| 0 | `configure-ecc`, `ecc-guide`, `ecc-recipes`, `skill-stocktake`, `skill-scout`, `repo-scan`, `codebase-onboarding`, `git-workflow`, `hookify-rules`, `rules-distill` | Bring surfaces back coherently; know what exists before depending on it |
| 1 | `design-system`, `liquid-glass-design`, `make-interfaces-feel-better`, `motion-foundations`, `motion-patterns`, `taste`, `frontend-design-direction`, `accessibility`, `frontend-a11y`, `react-patterns` | The token layer and material/motion language are the direction |
| 2 | `motion-ui`, `motion-advanced`, `react-patterns`, `react-performance`, `frontend-patterns`, `tdd-workflow`, `react-testing`, `e2e-testing`, `verification-loop` | Flagship screen: expressive motion + measurable performance + tests |
| 3 | `frontend-patterns`, `react-patterns`, `motion-patterns`, `browser-qa`, `click-path-audit`, `workspace-surface-audit` | Structural surfaces and audit of the whole workspace |
| 4 | `brand-discovery`, `brand-voice`, `article-writing`, `content-engine`, `seo`, `market-research`, `competitive-platform-analysis`, `ios-icon-gen`, `marketing-campaign`, `search-first`, `deep-research`, `iterative-retrieval` | Naming, voice, outward identity, iconography |
| 5 | `production-audit`, `delivery-gate`, `eval-harness`, `browser-qa`, `verification-loop`, `error-handling`, `safety-guard`, `living-docs-governance`, `documentation-lookup` | Hardening, gates, and durable documentation |
| All | `strategic-compact`, `context-budget`, `token-budget-advisor`, `cost-aware-llm-pipeline`, `plan-canvas`, `plan-orchestrate`, `orch-pipeline`, `prompt-optimizer`, `product-lens`, `product-capability` | Long multi-phase work: context hygiene, orchestration, cost awareness, and keeping the work product-shaped |

### 10.3 Agents map (verified to exist)

| Role | Agents | Phase |
| --- | --- | --- |
| Planning / architecture | `planner`, `architect`, `code-architect`, `code-explorer`, `spec-miner` | 0, 1 |
| Design / a11y | `a11y-architect` | 1, 2, 5 |
| Frontend review | `code-reviewer`, `typescript-reviewer`, `react-reviewer`, `react-build-resolver`, `code-simplifier`, `refactor-cleaner` | 1–5 |
| Quality / failure modes | `silent-failure-hunter`, `type-design-analyzer`, `comment-analyzer`, `pr-test-analyzer`, `agent-evaluator`, `conversation-analyzer` | 2, 5 |
| Performance | `performance-optimizer` | 2, 5 |
| E2E / build | `e2e-runner`, `build-error-resolver` | 2–5 |
| Security | `security-reviewer` | 5 |
| Marketing / SEO | `marketing-agent`, `seo-specialist` | 4 |
| Docs | `doc-updater` | 3–5 |
| Harness | `harness-optimizer` | 0 |
| Coordination | `chief-of-staff` | All (multi-phase sequencing) |

### 10.4 Commands map (verified)

`/plan` · `/tdd` · `/e2e` · `/code-review` · `/verify` · `/quality-gate` · `/test-coverage` · `/refactor-clean` · `/eval` · `/security` · `/security-scan` · `/update-docs` · `/update-codemaps` · `/checkpoint` · `/harness-audit` · `/orchestrate` · `/evolve` · `/learn` · `/skill-create` · `/build-fix` (all in [.opencode/commands](../../../.opencode/commands)) · `/feature-development`, `/add-language-rules`, `/database-migration` (`.claude/commands`, currently deleted).

### 10.5 Hooks and rules that bind this work

- `HEAD:hooks/hooks.json` — Claude-side hooks, including a consolidated Bash preflight dispatcher, a doc-file warning on `Write`, edit/write compaction suggestions, and continuous-learning observation. When restored, these run during implementation.
- [.cursor/hooks.json](../../../.cursor/hooks.json) — session start/end context persistence, and a guard that blocks shell commands bypassing git hooks.
- `.cursor/hooks/before-mcp-execution.js` / `after-mcp-execution.js` — MCP lifecycle hooks (see §11.1).
- Binding rule files for this work: [rules/web/design-quality.md](../../../rules/web/design-quality.md), [rules/web/performance.md](../../../rules/web/performance.md), [rules/react/testing.md](../../../rules/react/testing.md), [rules/typescript/coding-style.md](../../../rules/typescript/coding-style.md), and [rules/common](../../../rules/common).

### 10.6 Governance deliverables (so the harness does not fight the redesign)

1. **Rewrite [.agents/FRONTEND.md](../../../.agents/FRONTEND.md)** — new token list, new material/motion rules, corrected skill references, and a §6 prohibition list that bans *random* glass while sanctioning *systematic* glass.
2. **Restore and re-point `nonotes-product-design`** — the 410-rule ruleset plus its `COMPONENT_DECISION_MATRIX.md` and `FRONTEND_REVIEW_CHECKLIST.md`, which do not exist anywhere in the working tree.
3. **Add the makeover's quality gates to the checklist** — [.agents/FRONTEND_QA_CHECKLIST.md](../../../.agents/FRONTEND_QA_CHECKLIST.md) already covers functional/visual/a11y/states/regression; add contrast-under-glass, material-token compliance, motion-token compliance, and reduced-transparency entries.
4. **Keep docs honest** — measured test counts and baselines replace the current contradictory numbers (`268` vs `378`).

---

## 11. MCP integration

### 11.1 Does ECC provide MCP settings? Yes — and these are the ones to use

| Where | What it defines | Use in this project |
| --- | --- | --- |
| `~/.agents/mcp.json` (global ECC) | `context7` → `npx -y @upstash/context7-mcp@latest`; `shadcn` → `npx shadcn@latest mcp`; `radix-ui` → `npx -y @gianpieropuleo/radix-mcp-server@latest`, all `type: stdio` | **This is the source of truth for the three servers this PRD uses.** No new MCP config is needed to enable them. |
| [.mcp.json](../../../.mcp.json) (project) | `chrome-devtools` → `npx -y chrome-devtools-mcp@latest` | Optional visual-QA server (screenshots/DOM inspection). Declared but **not currently connected**; connect it for Phase 1–3 visual review if desired. |
| `HEAD:.kiro/settings/mcp.json.example` | Per-server `env`, `disabled`, and `autoApprove` allowlists (e.g. `autoApprove: ["search_docs", "fetch_doc"]`) | The ECC pattern for scoping which MCP tools may run without prompting. Mirror it if the harness supports approval lists. |
| `HEAD:.kiro/agents/*.json` (66 files) | Per-agent `mcpServers`, `allowedTools`, `useLegacyMcpJson`, `hooks` | ECC's mechanism for giving an agent a narrow MCP surface. `code-reviewer` ships with `mcpServers: {}` — i.e. no MCP, by design. |
| `.cursor/hooks/before-mcp-execution.js`, `after-mcp-execution.js` | MCP lifecycle hooks | Audit/log MCP calls if instrumented. |
| `.opencode/plugins/ecc-hooks.ts` | ECC hook wiring for OpenCode | Where hook-level enforcement would live for that harness. |
| Skills `mcp-server-patterns`, agent `docs-lookup` | Building/hardening MCP servers; documentation lookup **via Context7** | `docs-lookup` is the sanctioned ECC↔Context7 bridge — prefer it over ad-hoc doc fetching. |

**Policy derived from the above:** ECC already declares the three servers; the PRD's job is to specify *what each is used for and what it must not be used for*.

### 11.2 Context7 — authoritative, version-correct documentation

Tools: `resolve-library-id`, `query-docs` (both documented as read-only; **≤ 3 calls per question**, and never include secrets, keys, or proprietary code in queries).

| Need | Call pattern |
| --- | --- |
| Next.js 16 App Router behaviour in this repo (breaking changes flagged in [AGENTS.md](../../../AGENTS.md)) | `resolve-library-id("Next.js")` → `query-docs({libraryId:"/vercel/next.js", query:"..."})`, one concept per call |
| Tailwind CSS 4 theming (`@theme inline`, custom variants) | `resolve-library-id("Tailwind CSS")` → `query-docs` on the specific token/theme concept |
| framer-motion 13 variants, layout, springs, reduced-motion handling | `resolve-library-id("Motion")` / `"framer-motion"` → `query-docs` per concept (variants; layout animations; accessibility) |
| shadcn/Base UI primitive behaviour and composition | `resolve-library-id` → `query-docs` |
| WCAG contrast on translucent surfaces, `backdrop-filter` cost, PWA installability | separate `query-docs` calls — one topic each |

### 11.3 shadcn MCP — component acquisition the sanctioned way

Tools: `get_project_registries`, `list_items_in_registries`, `search_items_in_registries`, `view_items_in_registries`, `get_item_examples_from_registries`, `get_add_command_for_items`, `get_audit_checklist`.

| Step | Call |
| --- | --- |
| Confirm registries | `get_project_registries` — [components.json](../../../components.json) currently has `registries: {}`, so only the default `@shadcn` set is available until third-party registries are registered |
| Find a pattern | `search_items_in_registries({query:"glass card overlay"})` (fuzzy, supports `types: ["ui","block","component"]`) |
| See real usage code | `get_item_examples_from_registries({query:"card-demo"})` — returns full implementation with dependencies |
| Inspect an item | `view_items_in_registries({items:["@shadcn/dialog"]})` |
| Add it | `get_add_command_for_items({items:[...]})` → run the returned `npx shadcn@latest add ...` command (source-owned, matches `style: base-nova`) |
| Verify | `get_audit_checklist` after generating components |

**Bound:** components are added as *source* into [components/ui](../../../components/ui), then adapted to NoNotes material tokens. Installing a second component library as a dependency remains banned ([.agents/FRONTEND.md](../../../.agents/FRONTEND.md) §2/§6).

### 11.4 Radix UI MCP — reference, not a second primitive stack

Available tools: `primitives_list_components`, `primitives_get_component_documentation`, `primitives_get_component_source`, `primitives_get_getting_started`, and the same four for `themes_*` (plus more).

This project's primitives are **Base UI** (`@base-ui/react`) wrapped in shadcn-style components — not Radix. So:

| Use | Don't use |
| --- | --- |
| `primitives_get_component_documentation` for the *accessibility contract* of an overlay/menu/tooltip (focus trapping, escape, `aria` wiring) to validate our behaviour | Adding `radix-ui`/`@radix-ui/*` as a dependency, or shipping a Radix-based component beside a Base UI one in the same tree |
| `primitives_get_component_source` as a readability reference when a pattern is unclear | Copying Radix internals wholesale — the tree already has a primitive layer and one documented source of components |
| `themes_list_components` / `themes_get_getting_started` for naming, spacing, and state-design conventions worth borrowing | Adopting Radix Themes styling on top of our own token system |

Any exception requires an explicit decision recorded in this PRD's open questions — otherwise [.agents/FRONTEND.md](../../../.agents/FRONTEND.md) §6 ("multiple competing UI libraries in one component tree") is violated.

### 11.5 MCP guardrails

1. **No secrets in MCP queries.** Keys live in browser `localStorage` and [.env.example](../../../.env.example); never pass them to a documentation tool.
2. **Respect tool limits.** Context7 is capped at 3 calls per question by its own contract; batch by concept, not by curiosity.
3. **Documentation is not a decision.** A doc tells you how a library behaves; the direction in §5–§6 decides what we build. Conflicts resolve in favour of this PRD, then get raised in §14.
4. **Audit after acquisition.** Any component sourced through shadcn MCP goes through `get_audit_checklist` plus the repo's own [.agents/FRONTEND_QA_CHECKLIST.md](../../../.agents/FRONTEND_QA_CHECKLIST.md) before it is considered done.
5. **MCP output is input, not authority.** Retrieved snippets still have to satisfy the token, contrast, motion, and test rules of this repo.

---

## 12. Verification and QA

### 12.1 Gates per phase

```bash
npm run test          # vitest
npm run test:coverage # vitest + coverage ratchet (lib/**, app/_components)
npm run typecheck     # tsc --noEmit
npm run lint          # eslint app components lib
npm run build         # next build
npm run test:e2e      # playwright
```

Plus phase-specific gates: contrast assertions (Phase 1+), reduced-motion e2e run (Phase 2+), INP measurement on the study loop (Phase 2+), offline/install verification (Phase 4+), keyboard-only pass (every phase).

**Baseline discipline:** every "no regression" claim compares against the Phase 0 baseline file, not against a document's remembered numbers.

### 12.2 Tests that will intentionally change (and why that is not weakening them)

| Test surface | Current assertion | Why it changes |
| --- | --- | --- |
| [tests/e2e/pwa-import-export.spec.ts](../../../tests/e2e/pwa-import-export.spec.ts) | `manifest.name === "NoNotes"`, `start_url === "/dashboard"` | The name is open for rename and the entry point may change to the study/dashboard flow |
| [tests/e2e/navigation.spec.ts](../../../tests/e2e/navigation.spec.ts) | `nav[aria-label='Main navigation']`, link name `/Courses/` | Nav hierarchy and labelling are redesigned |
| [tests/e2e/search.spec.ts](../../../tests/e2e/search.spec.ts) | `aria-modal`, `aria-selected` on the palette | Markup changes, semantics must be *preserved* — these assertions should still pass; if they fail, the fix is the component, not the test |
| [tests/e2e/responsive.spec.ts](../../../tests/e2e/responsive.spec.ts), [dashboard.spec.ts](../../../tests/e2e/dashboard.spec.ts), [smoke.spec.ts](../../../tests/e2e/smoke.spec.ts) | Nav visibility, layout | Structural change |
| Study unit tests | Markup/state expectations | Only where markup intentionally changed; the `didInteract` and same-frame interaction guards are correctness and must survive |

**Rule:** a failing test is fixed by fixing the cause. Test edits are permitted only for deliberate, documented behaviour/identity changes, each listed in the phase's PR summary with the reason. Deleting or loosening an assertion to get green is prohibited by [AGENTS.md](../../../AGENTS.md) and by this PRD.

### 12.3 Checks that cannot be performed in this repository

Named here so nobody claims them falsely: domain availability, trademark clearance, real-user cohort research, and real-user performance on unknown hardware are **external** facts. Metrics marked ASSUMED are hypotheses; final naming requires a human decision outside this repo.

---

## 13. Risks and mitigations

| # | Risk | Impact | Mitigation |
| --- | --- | --- | --- |
| R1 | ECC surfaces stay deleted, so the design skills this work depends on are unavailable | Agents inline-adjust rules and drift from the intended methodology | Phase 0 prerequisite; resolve §14 Q1 before Phase 1 |
| R2 | Glass costs too much on mid/low-end phones (blur is GPU-heavy) | Jank, battery drain, the exact "slow surface" that loses this cohort | Blur caps, ≤2 stacked blurred layers, solid `@supports` fallback, INP budget with a measured gate (M5) |
| R3 | Contrast fails over translucent backgrounds | a11y regression, unreadable text on bright source images | Worst-case-backdrop contrast testing, per-material foreground tokens, automated assertions |
| R4 | "Everything can change" metastasises into rewriting FSRS/data layers | Correctness risk with no visual payoff | Non-goals §4.2, 80% coverage floor, pinned FSRS outputs preserved |
| R5 | Motion overdose harms usability | Cohort perceives it as noise; a11y users blocked | Token-only motion, 300 ms route cap, hard reduced-motion gate, M6 at 100% |
| R6 | Scope is whole-experience with no deadline | Half-migrated UI — worse than either end state | Phase gates with a signed-off flagship (Phase 2) before breadth; each phase independently shippable |
| R7 | Governance files contradict the direction ([.agents/FRONTEND.md](../../../.agents/FRONTEND.md) bans "random glassmorphism") | ECC agents fight the redesign, or the rule is silently ignored | Phase 1 deliverable: amend the rulebook explicitly (§2.2, §10.6) |
| R8 | Rename churn breaks PWA identity, tests, docs, and installed users | Broken installs, stale manifests, misleading docs | Treat naming as its own workstream with validation gates (Phase 4); single coordinated identity change |
| R9 | Local-only metrics can't be trusted as product evidence | False confidence in the makeover's effect | Label M1–M4 as local and lossy; never present them as cohort research (§8.1, §12.3) |
| R10 | MCP-sourced components arrive with foreign assumptions | Token/state inconsistency, or a second primitive stack | §11.3–§11.5: source-owned, adapted to tokens, audited, no new library |

---

## 14. Open questions

| # | Question | Options | Blocking? |
| --- | --- | --- | --- |
| Q1 | ECC surfaces are deleted but this PRD needs their skills. Restore all 932 files, restore a subset, or run from the global pack only? | (a) `git restore .` — full tracked inventory (b) selective restore of design/brand/motion/a11y skills + agents (c) global pack only (`~/.agents/skills`, 308 skills — but `motion-ui` and `nonotes-product-design` exist only in the project pack) | **BLOCKING** Phase 1 |
| Q2 | Is the app dark-primary, or does it ship a real light theme? Light tokens exist but are dead code today | (a) dark-primary + designed light (b) dark-only, delete light tokens (c) light-primary | **BLOCKING** Phase 1 |
| Q3 | Accent identity: what replaces violet? | (a) near-neutral + one semantic accent (b) cool teal/cyan family (c) warm amber family | **BLOCKING** Phase 1 (style tile) |
| Q4 | FSRS scheduling semantics are treated as frozen (presentation is not). Confirm | (a) confirmed frozen (b) presentation-only changes intended | Non-blocking (confirm before Phase 2) |
| Q5 | Naming direction and shortlist — and who runs domain/trademark checks? | (a) keep-and-sharpen descriptive (b) recall-vocabulary (c) neutral single word (d) keep NoNotes | **BLOCKING** Phase 4 only |
| Q6 | Does the cohort story justify a first-run onboarding flow (not in the current app)? | (a) yes — add a designed first-run (b) keep landing → dashboard, improve its empty state | Non-blocking (decide in Phase 3) |
| Q7 | Is `chrome-devtools` MCP wanted for visual QA? It is declared in [.mcp.json](../../../.mcp.json) but not connected | (a) connect it (b) use Playwright screenshots instead | Non-blocking |
| Q8 | Should third-party registries (Aceternity / Magic UI / React Bits, sanctioned in [.agents/FRONTEND.md](../../../.agents/FRONTEND.md) §2) be registered in [components.json](../../../components.json) so shadcn MCP can search them? | (a) register them (b) stay on `@shadcn` only | Non-blocking (Phase 1) |

---

## Appendix A — Current-state file map

| Area | Files |
| --- | --- |
| Design tokens / global CSS | [app/globals.css](../../../app/globals.css) (`@theme inline`, `:root`, `.dark`, utilities, `@media (prefers-reduced-motion)`, touch-target block, motion tokens) |
| Root layout / metadata / fonts | [app/layout.tsx](../../../app/layout.tsx) |
| Landing | [app/page.tsx](../../../app/page.tsx), [components/landing/product-preview.tsx](../../../components/landing/product-preview.tsx) |
| Workspace shell | [app/(workspace)/layout.tsx](../../../app/%28workspace%29/layout.tsx), [components/layout/](../../../components/layout) |
| Screens | `app/(workspace)/{dashboard,courses,study,feynman,analytics,settings}/…` |
| Shared UI | [components/ui/](../../../components/ui) (9 primitives), [components/shared/section-placeholder.tsx](../../../components/shared/section-placeholder.tsx) |
| Search | [components/search/command-palette.tsx](../../../components/search/command-palette.tsx), `lib/search/**` |
| Motion | [lib/motion.ts](../../../lib/motion.ts) |
| Domain logic (out of visual scope) | `lib/ai/**`, `lib/db/**`, `lib/fsrs/**`, `lib/analytics.ts`, [lib/data-export.ts](../../../lib/data-export.ts), [lib/data-import.ts](../../../lib/data-import.ts) |
| PWA | [public/manifest.json](../../../public/manifest.json), [public/sw.js](../../../public/sw.js), `public/icons/*`, [public/favicon.svg](../../../public/favicon.svg), [components/service-worker-registration.tsx](../../../components/service-worker-registration.tsx) |
| Tests | [tests/e2e/](../../../tests/e2e) (smoke, dashboard, navigation, responsive, search, pwa-import-export), colocated `*.test.tsx` |
| Governance | [AGENTS.md](../../../AGENTS.md), [.agents/FRONTEND.md](../../../.agents/FRONTEND.md), [.agents/FRONTEND_QA_CHECKLIST.md](../../../.agents/FRONTEND_QA_CHECKLIST.md), [rules/](../../../rules), [README.md](../../../README.md) |

## Appendix B — ECC inventory used by this PRD

- **Skills referenced (all verified present in `HEAD:skills/` unless noted):** `accessibility`, `frontend-a11y`, `design-system`, `frontend-design-direction`, `liquid-glass-design`, `make-interfaces-feel-better`, `motion-foundations`, `motion-patterns`, `motion-advanced`, `motion-ui`, `taste`, `brand-discovery`, `brand-voice`, `product-lens`, `product-capability`, `frontend-patterns`, `react-patterns`, `react-performance`, `react-testing`, `nextjs-turbopack`, `e2e-testing`, `verification-loop`, `tdd-workflow`, `article-writing`, `content-engine`, `seo`, `market-research`, `competitive-platform-analysis`, `deep-research`, `iterative-retrieval`, `search-first`, `browser-qa`, `click-path-audit`, `workspace-surface-audit`, `production-audit`, `delivery-gate`, `eval-harness`, `strategic-compact`, `context-budget`, `token-budget-advisor`, `cost-aware-llm-pipeline`, `skill-stocktake`, `skill-scout`, `configure-ecc`, `ecc-guide`, `ecc-recipes`, `hookify-rules`, `rules-distill`, `plan-canvas`, `plan-orchestrate`, `orch-pipeline`, `prompt-optimizer`, `repo-scan`, `codebase-onboarding`, `code-tour`, `living-docs-governance`, `error-handling`, `safety-guard`, `git-workflow`, `mcp-server-patterns`, `documentation-lookup`, `ios-icon-gen`, `marketing-campaign`, `frontend-slides`, `ui-demo`, `social-publisher`, `crosspost`. Project-only: `nonotes-product-design` (in `HEAD:.agents/skills`). **Documented as missing everywhere:** `ui-ux-pro-max`, `tailwind-css-patterns`, `react-best-practices`; `verification-before-completion` exists only in the global pack.
- **Agents referenced:** `planner`, `architect`, `code-architect`, `code-explorer`, `spec-miner`, `a11y-architect`, `code-reviewer`, `typescript-reviewer`, `react-reviewer`, `react-build-resolver`, `code-simplifier`, `refactor-cleaner`, `silent-failure-hunter`, `type-design-analyzer`, `comment-analyzer`, `pr-test-analyzer`, `agent-evaluator`, `conversation-analyzer`, `performance-optimizer`, `e2e-runner`, `build-error-resolver`, `security-reviewer`, `marketing-agent`, `seo-specialist`, `doc-updater`, `harness-optimizer`, `chief-of-staff`.
- **Commands referenced:** `/plan`, `/tdd`, `/e2e`, `/code-review`, `/verify`, `/quality-gate`, `/test-coverage`, `/refactor-clean`, `/eval`, `/security`, `/security-scan`, `/update-docs`, `/update-codemaps`, `/checkpoint`, `/harness-audit`, `/orchestrate`, `/evolve`, `/learn`, `/skill-create`, `/build-fix` (opencode surface) and `/feature-development`, `/add-language-rules`, `/database-migration` (`.claude` surface, currently deleted).

## Appendix C — Baselines to capture in Phase 0

Unit test count · e2e test count · coverage % for `lib/**` and `app/_components` · `next build` route/bundle sizes · Lighthouse (performance, accessibility, best-practices) for `/` and `/dashboard` · INP p75 on the study loop (mid-tier emulation) · M1–M4 starting values from seeded local data · current contrast measurements for existing token pairs · current reduced-motion behaviour per animated component.
