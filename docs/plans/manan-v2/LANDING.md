# Manan v2 — Landing Page Blueprint

**Status:** static landing integrated, QA-audited and final-build measured (17 December 2026); final gate evidence is in `BUILD-STATE.md`. Workspace route JS budgets now **pass** (all ≤260 KiB); landing initial JS is **152.8 KiB** and still exceeds the 120 KiB target because the shared Next/React runtime alone is ~128.7 KiB — **owner decision required on the framework-baseline budget**. Earlier throttled Today LCP/readiness misses were not re-measured after the JS pass; fonts/CLS/ECharts-off-landing pass. Phase 4 generated video/subject media is not started. Motion and layout follow SPEC §18.10 and §19.  
**Authority:** `SPEC.md` §18, §19, §24.13, §24.20–24.22.  
**Implementation paths:** `src/app/(marketing)/page.tsx`, `src/features/marketing/components/**`, `src/app/(marketing)/marketing.css`.

> **Deferred media rule.** The Remotion hero video and generated subject stills/OG images are **optional and deferred to Phase 4 (last)**. The static landing ships first using authored CSS/SVG and real product UI/screenshots. No generative video tool is used unless the owner explicitly approves it later. No NESA text is used anywhere on the landing.

---

## 1 · Landing sections (SPEC §19.1)

| # | Section | Job | Implementation / notes |
| ---: | --- | --- | --- |
| 0 | **Nav** | Orientation | Wordmark, four links (Subjects, Pricing, Help, Install), sign-in/open Manan. Sticky chrome may use glass within the two-layer rule. |
| 1 | **Hero** | One promise + product moving | Exact approved copy below + real workspace preview (`LandingHero`, `WorkspacePreview`). No fake terminal, no floating gradient cards, no stock students. |
| 2 | **Stuck moment** | Recognition | A real study failure, not a feature list (`StuckMoment`). |
| 3 | **Subject selector** | "This is for my subject" | At least Biology, Mathematics Advanced, Software Engineering, Enterprise Computing, Chemistry, Modern History demos with real stuck moments and agent turns; plus the full 24-identity / 23-selectable catalogue at `/subjects` and `/subjects/[slug]`. (`SubjectSelector`, `subject-demos.ts`). |
| 4 | **Scene: Sciences → Maths** | Continuity | Book/page-flip continuation from a Biology note/card to a Mathematics topic (`ContinuityScenes`). Page turn ≤700 ms ease-out, no scroll hijacking, static under reduced motion. |
| 5 | **Scene: Software Eng → Enterprise** | Range | Flip from tracing a loop boundary to modelling data ownership; shows range beyond science/maths. |
| 6 | **Scene: Stuck student** | Empathy + product truth | Honest stuck-student moment and next action; keep copy declarative and grounded in the product loop. |
| 7 | **Universal agent** | The spine | Agent demo with `explain`, `quiz`, `mark this` chips (`UniversalAgent`). Show context scope, estimate label and non-AI fallback honesty. |
| 8 | **Syllabus alignment** | Trust | Built around NSW HSC syllabuses, cohort selection and version status; own words only, link to official NESA pages, no NESA text (`SyllabusAlignment`). |
| 9 | **Privacy / hosting** | Differentiator | Student data hosted in Sydney, not sold, not trained on; export/delete; no third-party analytics (`PrivacyHosting`). |
| 10 | **Pricing** | Decision | Free + Pro monthly/annual + top-ups + optional no-card trial; A$ currency; credit honesty (`LandingPricing`, `pricing-data.ts`). |
| 11 | **FAQ** | Objection handling | Real answers, no fake claims (`LandingFaq`), shared with `/help` and `FAQPage` JSON-LD. |
| 12 | **Footer** | Exit | Legal links (Terms, Privacy, AI Notice, Refunds, Acceptable Use), help, install, contact/support, version/estimate note. |

Current build state: hero, stuck moment, subject selector, continuity scenes, universal agent, syllabus alignment, privacy/hosting, pricing, FAQ, footer, legal pages (terms, privacy, AI, refunds, acceptable use), help centre and five static help topic guides (`getting-started`, `credits-billing`, `uploads-offline`, `integrity`, `account-privacy`), install page and PWA install CTA exist. Metadata includes `sitemap.ts` (including help topics), `robots.ts`, `opengraph-image.tsx` and OG/Twitter metadata; `public/manifest.json` has Today/Ask/Practice shortcuts and screenshots (`public/screenshots/today-1280x720.png`, `landing-390x844.png`). QA fixes removed Sparkles AI icons, auth desktop checkmark bullets and coloured left-stripe callouts, raised tiny app text tokens to 12 px, and fixed heading order/focus traps. Generated Phase 4 media is not built; final SEO/visual preview review remains with the owner (see `DECISIONS.md` O-08).

---

## 2 · Approved copy and copy rules

### 2.1 Exact hero copy (SPEC §19.2)

- **Heading:** `Learn. Reflect. Master.`
- **Subline:** `Notes, cards, timed papers and marking feedback for the HSC — hosted, not on-device.`

Do not paraphrase the approved heading/subline without owner approval. Use second person, present tense, Australian English, verbs first.

### 2.2 Copy rules (binding)

- **Never say:** "AI-powered", "revolutionary", "elevate", "seamless".
- **Scene captions declarative:** for example "The agent doesn't answer. It asks what you'd try next."
- **No em dash overuse.** The approved hero subline contains one em dash; elsewhere prefer full stops, commas and colons.
- **No "it's not X, it's Y"** sentence construction.
- **No fake urgency, countdown timers, scarcity, fake testimonials, invented proof, fake terminal windows or emojis.** Deadlines are real exam/plan dates only.
- **No NESA text.** Subject examples, topic summaries and stuck moments are Manan-authored own words and link out to official syllabus pages. Never say Manan is official or endorsed by NESA.
- **No unverified competitor claims or price comparisons**; no "A$50 usable credits" claims; no Opus/cross-model price comparison.
- **Pricing honesty:** A$ currency, GST treatment stated at checkout, no card surcharge, credits are service units not cash, A$5 AUD hard-ceiling AI budget per A$20, top-ups never expire, monthly credits reset, no trial with card, two-click cancel, 7-day renewal reminder.
- **No dark patterns:** no confirm-shaming, no shame about money, no fake scarcity, no unblockable modals, quiet hours 8 am–9 pm, frequency caps (1 promo per session, 2 per week).
- **Marks are always labelled estimates** wherever marking is shown or described.
- **No dark theme copy or visuals.** Light-only Deep Indigo.
- **No gamification:** no badges, streaks flames, confetti or leaderboards.

---

## 3 · Subject selector and demos

- At least: **Biology, Mathematics Advanced, Software Engineering, Enterprise Computing, Chemistry, Modern History**. The selector should make every listed subject feel specific, not a generic template.
- Each demo: a concrete stuck moment in the student's words, 4–6 turn agent exchange (student asks for shortcut; agent uses student's own material and asks a question; student reasons; agent gives next step), next step, and credit estimate.
- Subject stills/demos must avoid people, AI faces, stock students and NESA text. Diagrams are authored SVG with 1.5 px strokes and one accent fill.
- `/subjects/[slug]` pages use real HSC subject examples and catalogue topics; 24 identities listed, 23 selectable, Graphics and Multimedia Technology clearly not selectable until it has a published course number. Do not imply availability Manan cannot deliver.
- Current demo slugs in `src/features/marketing/components/subject-demos.ts`: `biology`, `mathematics-advanced`, `software-engineering`, `enterprise-computing`, `chemistry`, `modern-history`, with fallback generation from own-words catalogue topics for other course slugs.

---

## 4 · Motion kit (SPEC §18.10, selected and skipped)

Heavier but disciplined; always reduced-motion safe; never `transition: all`; animate `transform`, `opacity`, `filter`; no layout thrash.

### 4.1 Signature effects

| Reel effect | Decision | Application |
| --- | --- | --- |
| Book / page flip | **Apply** | Landing continuity scenes (Sciences → Maths, Software → Enterprise) and Review flashcard flip. Page turn ≤700 ms ease-out, no scroll hijacking, reduced-motion static. |
| Liquid glass | **Apply, constrained** | Existing glass tiers (`frosted`, `veiled`, `overlay`) on nav, chrome, agent drawer and overlays only. Warm white glass (`rgba(255,253,248,0.8)` standard, `0.95` strong). Max 2 glass surfaces visible; never stack glass on glass; never behind body copy, forms or charts; never every button as a glass pill. |
| Pour scroll | **Apply, landing-only and optional** | Landing-only ink-wash/pour progress tied to study material; no liquid simulation inside the app; static fallback; must fit 120 KB gzip landing budget. |
| Glass shatter | **Skip** | Destructive/startling metaphor, accessibility and performance cost, wrong tone for a trusted study tool. |
| Silk page | **Skip** | High-distraction fabric/pointer physics; no study benefit. |
| Flashlight / torch | **Skip** | Contradicts light-only v2 and hurts readability. |
| Pond ripple | **Skip** | Gimmicky pointer simulation and GPU cost. |
| Photo trail | **Skip** | Decorative cursor trail harms performance and focus. |
| Sunset scroll | **Skip** | Introduces dark/day-night transition explicitly ruled out. |
| Follow text | **Skip** | Cursor-chasing letters harm legibility and read as a template trick. |

### 4.2 Button and link language

| Pattern | Decision | Implementation |
| --- | --- | --- |
| Liquid arrow | **Apply** | Primary CTA only: arrow pulls/detaches slightly and turns forward on hover/press, returns on leave. ≤200 ms, static under reduced motion (`LiquidCta`). |
| Arrow shift | **Apply** | Inline links that already carry an arrow: first arrow slides out, second returns from left, nudging label (`ArrowLink`). Never add arrows just to use it. |
| Rollover text | **Apply** | Nav/footer text links roll up to a fresh copy ~160 ms ease-out, no layout shift, static reduced motion (`RolloverLink`). |
| Liquid glass button widget | **Skip** | Glass stays on surfaces/chrome, not every control. |
| Fast-forward fill | **Skip** | Too loud/playful. |
| Bouncy arrow swap | **Skip** | Spring toy energy reads generic. |
| Pixel dissolve | **Skip** | Retro gimmick clashes with editorial Deep Indigo. |
| Arrow reveal | **Skip** | Redundant with liquid arrow. |
| Side swap | **Skip** | Can disorient and break direction. |
| Viewfinder corners | **Skip** | Camera metaphor unrelated to study. |
| Dock arrow | **Skip** | One-off novelty competing with primary CTA. |

### 4.3 Global animation rules

- Entrances start at `opacity: 0` and `scale(0.97)` or translate ≤24 px, never scale from 0; stagger 60–90 ms; exits run at ~60% of entrance duration.
- Buttons/controls press to `scale(0.97)` over ~150 ms ease-out; keep 44 px hit areas.
- Error shake: `translateX 0, -10, 10, -6, 6, -3, 0` over 360 ms with red border, error text and `role="alert"`/live region; disabled under reduced motion.
- Steppers/wizards slide from the direction of travel, not a crossfade.
- Accordions/expanders animate height with `interpolate-size: allow-keywords` progress enhancement plus measured fallback; reduced motion is instant.
- Move only `transform`, `opacity`, `filter`; never animate `top`, `left`, `width`, `height`.
- First tooltip delayed; subsequent tooltips instant while keyboard focus remains visible.
- Drag/flick release uses velocity-aware spring (mobile agent sheet, contained carousels); carousels add resistance past ends and spring back; page never scrolls sideways.
- Overlapping fades animate as a group with Framer Motion `AnimatePresence`/wait; avoid collapsed crossfades.
- Slashed zeroes in JetBrains Mono code/timers where available.
- Focus rings always visible; `prefers-reduced-motion` respected on every rule.
- **Libraries:** Framer Motion for in-app and scroll progress/layout; Anime.js (pinned 5.1.0) only for self-running landing timelines; **never both on the same element**. ECharts Insights only, dynamic import, never on landing. No GSAP, no Three.js, no Lenis, no `echarts-for-react`. No runtime MCP.
- Reference/remix research is build-time only; combine two or three references into an original Manan direction, never copy a site.

---

## 5 · Scroll architecture and assets

- Static RSC page with client motion islands; `position: sticky` + `useScroll` + `useTransform` for pinned scenes; Anime.js for self-running timelines only.
- Reduced motion: static storyboard, all copy visible, no pinning, no scrub.
- 360 px: pinned scenes collapse to a vertical sequence; nothing scrolls sideways at page level.
- `backdrop-filter` max 2 layers, fixed chrome only, never on a scrolling element.
- Video (Phase 4, optional): one loop ≤2.5 MB, muted, `preload="none"`, poster, play on intersection; never scrub `currentTime` on iOS.
- Assets now: authored CSS/SVG, real product screenshots/UI. Subject stills and textures use objects only (paper, graphite, ruler, calculator key), no stock students, no AI faces; generated imagery only for texture/light (paper grain, glass caustics, hero light) if approved; diagrams authored SVG.
- Default OG/Twitter image: `src/app/opengraph-image.tsx` exists now (referenced by marketing metadata). Phase 4 per-subject generated OG images remain deferred: 1200×630, text rendered in HTML/SVG, not by the image model.
- Hero loop path (Phase 4): Remotion 4.0.550 React composition in local `my-video/`, rendered last; ≤2.5 MB, muted, poster, `preload="none"`, play on intersection; optional and may be omitted without blocking launch.

---

## 6 · SEO, PWA and metadata

- Static RSC landing page.
- `metadataBase`, title template, canonical URL, Open Graph/Twitter metadata (`src/features/marketing/components/metadata.ts`, `site.ts`). Production domain from `NEXT_PUBLIC_SITE_URL`; local fallback keeps deterministic output. Verify OG/Twitter preview before launch.
- JSON-LD: `SoftwareApplication`, `FAQPage`, `BreadcrumbList`. **No `Course` markup unless genuinely a course.** Prices in offers match A$ pricing (Free, Pro monthly A$20, Pro annual A$199).
- `src/app/sitemap.ts` and `src/app/robots.ts` are present; `sitemap.ts` includes `/help` and the five help topics plus marketing/legal routes. Final generated-SEO preview verification remains an owner/pre-ship check.
- Manifest: `start_url: "/today"`, `scope: "/"`, light theme/background `#FAF7F0`, `lang: "en-AU"`, icons 192/512 and maskable, PWA shortcuts (Today `/today`, Ask `/agent`, Practice `/practice`) and screenshots (`public/screenshots/today-1280x720.png`, `landing-390x844.png`) implemented. Install CTA appears only after one review or third visit. Service worker remains public-only caching.
- Language `en-AU`; Australian English and A$ currency throughout.
- No third-party analytics or tracking scripts; no remote font requests.

---

## 7 · Performance budgets (measure, do not assume)

| Budget | Target | Guard |
| --- | --- | --- |
| Landing first-load JS / added JS | **≤120 KB gzip total** (target; added motion budget within this) | Dynamic import heavy pieces; Anime.js named subset (24 KB gzip) not full; no ECharts/editor/PDF on landing; keep Framer Motion usage on landing disciplined. |
| Core Web Vitals | **LCP ≤2.0 s, INP ≤200 ms, CLS ≤0.02** | Fonts self-hosted/preloaded carefully; reserve layout for media; avoid main-thread long tasks; measure with browser trace at mobile/desktop throttling. |
| Any route JS | ≤260 KB gzip | Build route breakdown. |
| Fonts | ≤220 KiB WOFF2 total | `npm run check:fonts`; four families only. |
| Video (if Phase 4) | ≤2.5 MB, muted, poster, `preload="none"`, play on intersection | Asset size check and browser test; no iOS `currentTime` scrubbing. |
| Images | Correct display dimensions, modern formats where produced, lazy below fold | Avoid layout shift; no oversized hero asset. |

Measure before and after motion; long tasks, scroll handlers, backdrop-filter layers and oversized images are the main risks. If a motion effect breaks a budget or accessibility, cut the effect, not the gate.

### 7.1 Final-build measurements (17 December 2026)

Latest final build (lead-measured; fresh production build, service workers blocked, sum JS `encodedBodySize`; exact evidence in `BUILD-STATE.md`). LCP/readiness and 5,000-card timings below come from earlier headless-Chromium synthetic lab runs and were not re-measured after this JS pass; no field RUM.

| Budget | Final-build result | Status |
| --- | --- | --- |
| Landing first-load JS ≤120 KiB gzip | **152.8 KiB** (down from 175.1; marketing mobile Sheet/Base UI replaced by native portal dialog; shared Next/React runtime alone ~128.7 KiB) | **Over target (FAIL) — owner decision required on framework-baseline budget** |
| Other public routes | `/pricing` 156.7, `/subjects` 155.9 KiB gzip | Over 120 target for public routes; workspace budget met |
| Any workspace route JS ≤260 KiB | `/today` 253.9, `/settings` 259.6, `/insights` 251.8, `/plan` 254.7, `/exams` 245.8, `/practice` 250.2, `/review` 248.6, `/courses` 244.2, `/library` 246.1, `/agent` 242.5, `/billing` 245.1, `/account` 249.5 KiB gzip | **Pass** |
| Lazy metric detail | ECharts named-import optimisation cut metric-detail session JS from ~708.5 KiB baseline; retention detail ~493.5 KiB script gzip (23 chunks), still heavy but lazy; 0 ECharts on initial routes | Improved; over 260 on lazy detail only |
| Fonts ≤220 KiB | 106,772 B, 4 self-hosted families, no `next/font/google` | Pass (`check:fonts`) |
| ECharts off landing | 0 ECharts requests on landing, Today, Insights list and initial detail | Pass |
| CLS ≤0.02 | 0 | Pass |
| 5,000-card Today render ≤300 ms / search 1,000 notes ≤100 ms | Earlier host load avg ~4: warm ready 300–468 ms; earlier quieter audit 151 ms median | Depends on host load; borderline under load; not re-measured after JS pass |
| Landing LCP ≤2.0 s | Earlier load avg ~4: 404–556 ms unthrottled; 1252 ms Slow4G | Pass (earlier run) |
| Today LCP/ready targets (LCP ≤2.0 s, interactive ≤2.5 s) | Earlier load avg ~4: unthrottled LCP 608 ms / ready 572 ms; Fast4G ready 2885 ms / LCP 2960 ms; Slow4G ready 4067 ms / LCP 4140 ms; earlier quieter audit: Fast4G ready 1763 ms, Slow4G ready 3167 ms. Not re-measured after JS pass | **Miss** on throttled 4G in recorded runs; re-measure |
| PDF 40-page extraction ≤5 s / first AI token ≤1.5 s | Unrun | Unverified |
| Video (if Phase 4) | Not built | Deferred |

JS changes that produced this pass: workspace layout no longer imports MotionConfig/framer; toast/Today/review/plan/exams/practice-runner converted to CSS motion with reduced-motion support; AgentDrawer, CommandPalette dialog, mobile More sheet and plan/exams/practice/courses/library/settings dialogs lazy-loaded on open; exam-results/session-model route-local pure helpers avoid zod-heavy src/lib imports; PDF import dynamically imports `readPdf`; settings About moved to a server component; settings hosted export/import/delete helpers lazy-loaded; marketing SiteHeader native portal menu removes Base UI Sheet/Button (landing −22 KiB). Host load materially affects throttled timings; record load and both runs rather than cherry-picking. Do not claim the 120 KiB landing budget or throttled Today timings pass.

---

## 8 · Accessibility (WCAG 2.2 AA)

- Landmarks: one `main`, one `nav`, labelled; skip-to-content link; logical heading order with one `h1`.
- Semantic HTML; every interactive control has an accessible name; buttons keep labels on one line at 360 px and wrap only deliberately.
- Keyboard path for every action; visible focus ring; no hover-only reveal of essential content.
- Contrast: Deep Indigo palette measured pairs: ink on canvas 16.3:1, secondary ink 10.5:1, muted 5.5:1, accent on canvas 14.5:1, on-accent on accent 14.8:1, copper on canvas 5.3:1; all body/accent pairs pass AA. Gate with `npm run check:contrast`.
- Touch targets ≥44 px; readable landing body ≥16 px; labels ≥12 px; no thin tiny text.
- Motion: reduced-motion static storyboard with all copy visible, no pinning/scrub; pause/stop where motion is continuous; no meaning conveyed by motion or colour alone; error shake paired with red border, text and live region.
- Charts/diagrams: SVG has accessible text; any chart has a table fallback; decorative art is `aria-hidden`.
- 200% zoom usable; no horizontal page scroll; carousels contained with controls and keyboard support.
- Test at 360 px and desktop, reduced motion, focus order, empty/error states; read console and network errors. Run axe; fix serious/critical findings.
- QA audit artifact: `/tmp/opencode/qa-audit.md` (axe/route sweep, keyboard/zoom/motion, typography/touch targets). Applied fixes include focus traps for the mobile agent sheet and mobile marketing menu, Today tab ARIA/keyboard with stable panel height, auth skip link/heading order/error summary, billing table focusable region, target-size footer links and 12 px minimum app text tokens. Gate evidence is in `BUILD-STATE.md`.

---

## 9 · Pre-ship checklist

- [ ] Hero copy matches approved text exactly; no banned words or copy tells.
- [ ] Subject selector covers Biology, Mathematics, Software Engineering and the other listed demos; real own-words examples; no NESA text.
- [ ] No fake testimonials, urgency, terminal windows, emojis, sparkle icons, 3-card template rows, bento grid or 3-tier pricing card row.
- [ ] Light-only Deep Indigo tokens only; no dark theme; no pure white canvas; shadows ink-tinted; radii from token scale.
- [ ] Glass constraints respected; motion tokens reused; reduced motion static; hover effects behind hover-capable media query.
- [ ] Legal links work (Terms, Privacy, AI Notice, Refunds, Acceptable Use); pricing facts match `src/lib/billing/plans.ts` and `pricing-data.ts`.
- [ ] Performance budgets measured and within target; JS/font sizes checked. **Final build: fonts 106,772 B, CLS 0, ECharts-off-landing and all workspace routes ≤260 KiB pass; landing JS 152.8 KiB still exceeds the 120 KiB target (shared Next/React runtime ~128.7 KiB — owner decision required on framework baseline); lazy metric detail ~493.5 KiB; throttled Today timings not re-measured after the JS pass and previously missed (Fast4G/Slow4G). Do not tick until the landing budget decision and re-measurement (see §7.1 and `BUILD-STATE.md`).**
- [ ] SEO metadata, JSON-LD, canonical, sitemap/robots, OG/Twitter image preview verified. **Files exist (`sitemap.ts`, `robots.ts`, `opengraph-image.tsx`); preview verification remains.**
- [ ] PWA manifest/install timing verified; offline shell does not cache private pages. **Manifest shortcuts/screenshots present; service worker remains public-only; final install-timing check remains.**
- [ ] Accessibility checks passed (axe, keyboard, 360 px, 200% zoom, reduced motion, contrast, focus).
- [ ] Phase 4 video/media remains skipped unless core gates pass and owner approves; static landing is complete without it.
