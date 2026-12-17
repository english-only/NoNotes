# Manan v2 — Evidence dossier

**Date:** 17 December 2026 · **Scope:** all research behind `SPEC.md` · **Status:** complete, read-only. Nothing was implemented.

---

## 0 · How to read this file

- This is the evidence behind `SPEC.md`.
- Every claim in the SPEC traces back to a bullet here.
- Where research is uncertain, the SPEC says so.

---

## 1 · v1 planning package analysis

**Files analysed:** 22 Markdown + 13 PNG screenshots (20 tracked Markdown files + 2 untracked docs).

### Key findings

- The v1 planning package is complete and internally consistent for a **local-first** product.
- The v1 `README.md` and `IMPLEMENTATION-STATUS.md` describe **R-2…R-9 implemented**, but `SPEC.md`, `DECISIONS.md`, `REVIEW.md`, `TEST_PLAN.md` and `PRD.md` still say **R-1 only**.
- The v1 product has **no marketing page** and `/` is Today.
- The v1 product has **no account, no payment, no server-side learner data**.
- The v1 data model has **26 Dexie stores** and a single repository module.
- The v1 design uses a **warm paper / ink / indigo / saffron** identity and a **quiet motion** system.
- The v1 curriculum is **24 course identities / 23 selectable / 30 syllabus versions (21 current, 7 superseded, 2 future)**.
- The v1 test contract has **535 unit tests / 68 files**, a coverage ratchet, Playwright across Chromium/Firefox/WebKit, axe, keyboard/zoom, and production E2E.
- The v1 marking calibration gate is **unimplemented**.
- The v1 PWA precaches 70 entries and has no offline mutation queue.

### What v2 must change

- Hosted accounts, server-side data, subscription + credits.
- Public landing page and grouped workspace shell.
- Cohort resolver + expanded curriculum.
- AI-first surfaces, agent tools, credits.
- New visual identity and heavier but disciplined motion.
- Narrow offline instead of local-first promise.

---

## 2 · Current codebase reuse map

### What is reusable

- `lib/fsrs/manan-scheduler.ts` and golden tests.
- `lib/curriculum/**`.
- `lib/domain/coverage.ts`, `topic-state.ts`.
- `lib/practice/{errors,marking,prompts,session}.ts`.
- `lib/exams/{paper,results,timer}.ts`.
- `lib/tutor/{context,prompts,thread}.ts`.
- `lib/plan/{fit,forecast,generator}.ts`.
- `lib/insights/metrics.ts`.
- `lib/review/{queue,session}.ts`.
- `lib/library/{blocks,search,import}.ts`.
- `lib/ids.ts`, `lib/clock.ts`, `lib/dates.ts`, `lib/utils.ts`.
- `lib/security/{ip,safe-fetch,csrf,constants}.ts`.
- `components/ui/*`.
- `lib/motion.ts`.
- `components/layout/*`, command palette shell.
- `public/manifest.json`, icons.
- Existing design token architecture.

### What must be rewritten

- `lib/db/manan/**` to Supabase.
- All data loaders/assemblers.
- Direct-write modules (`lib/plan/store.ts`, `lib/exams/store.ts`, `lib/review/undo.ts`, `lib/study/use-study-timer.ts`).
- AI caller paths to server gateway.
- New auth/account/credits/billing.

### What should be deleted

- `components/db-initializer.tsx`.
- `tests/fixtures/m1/v1-export.json`.
- `public/next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg`.
- `@google/genai` dependency.
- `lib/plan/next-action.ts` duplicate.
- Old `docs/archive/generational-makeover/**` as authority.

### Effort estimate

- Design tokens/primitives: 2–3 weeks.
- Supabase schema/RLS/auth/storage: 4–6 weeks.
- Route data access: 5–7 weeks.
- AI gateway + agent tools: 3–5 weeks.
- Pure domain logic: 1–2 weeks.
- PWA/offline: 2–3 weeks.
- Tests/evidence: 3–4 weeks.
- **Total ~20–30 engineer-weeks**; ~5–7 months solo, or faster with parallel agents.

---

## 3 · Hosted architecture dossier

### Verified facts

- Supabase Pro in Sydney is US$25/month.
- Vercel Pro is US$20/month; Hobby is non-commercial and may use content for AI training.
- Cloudflare Workers Paid is US$5/month but Next 16 support is still beta via `vinext` / OpenNext.
- Supabase Free has 500MB DB, 1GB storage, 5GB egress, no backups, and pauses after 1 week of inactivity.
- Supabase Pro adds 8GB disk, 250GB egress, 100GB storage, 7-day backups.
- R2 is 10GB free, egress-free, $0.0185/GB-month from 1 Jan 2027.
- Stripe AU domestic card fee is 1.65% + A$0.30; international 3.50% + A$0.30.
- Stripe Billing adds 0.7% of subscription volume.
- Stripe Tax Basic is 0.5% per transaction.
- Australia’s Children’s Online Privacy Code was registered 10 Dec 2026 and enforceable 10 Dec 2027.
- Card surcharges are banned from 1 Oct 2026.
- Unfair Trading Practices regime begins 1 July 2027.

### Decisions

- **Vercel Pro + Supabase Pro, Sydney.**
- Use Next.js route handlers, not Supabase Edge Functions, for AI streaming and Stripe webhooks.
- Use `vercel.json` `"regions": ["syd1"]`; avoid deprecated Next `preferredRegion`.
- Separate prod/staging/local Supabase projects.
- Custom SMTP from day one (Resend or Brevo).
- RLS deny-by-default; service-role only for privileged writes.
- Private Storage bucket; signed URLs; `Content-Disposition: attachment`.
- Use `pg_cron` for scheduled jobs if needed.

---

## 4 · Design & libraries dossier

### Design direction

- **Vellum & Graphite** — warm paper content, graphite-and-glass chrome, verdigris accent, oxide attention.
- Keep 4 families, consider full-axis Fraunces.
- Glass only on chrome, never behind body copy, charts or forms.
- Motion heavier but disciplined; always reduced-motion safe.
- Libraries: Framer Motion for app; Anime.js only for landing; Apache ECharts for insights; Kokonut UI for agent; Watermelon UI for micro-interactions; React Bits sparingly.

### Verified library versions

- Apache ECharts 6.1.0, Apache-2.0.
- Anime.js 5.1.0, MIT.
- Kokonut UI MIT.
- Watermelon UI MIT.
- React Bits MIT + Commons Clause, Pro $99/yr or $129 lifetime.
- Framer Motion 13.1.1 installed.
- No `echarts-for-react` wrapper.

### Bundle cost

- ECharts full: 1088.7 KB min, 359.3 KB gzip.
- ECharts core+line+bar+grid+tooltip+legend+dataset+markLine+canvas: 561 KB min, 190 KB gzip.
- Anime.js named subset: 66 KB min, 24 KB gzip.
- Anime.js full: 127.6 KB min, 44.6 KB gzip.
- Framer Motion 13.1.1: 181 KB min, 60.6 KB gzip.

---

## 5 · Competitor dossier

### Lumen

- Public site: `getlumen.au`.
- Founder: Angadjot Dhaliwal, solo.
- No app-store listing.
- 59 Instagram followers.
- Claimed 100+ students.
- Products: notes, flashcards, practice papers, marking, tutor, planner.
- Pricing: Free 5 credits/month; Paid A$12/month or A$99/year; credit packs 10 for A$4.99, 25 for A$9.99, 60 for A$19.99; seasonal HSC Pass A$39/A$29/A$19.
- Strengths: cohesive exam-paper + red-pen + flashcard art direction, real interactive demo, strong agent-readable surface.
- Weaknesses: MC demo only, no full 3-hour exam simulator, no cohort selector, published only 10 fixed syllabus maps, PDHPE still live, no parent/teacher accounts, thin proof, unpublished limits.

### Atomi

- A$59.99/month or A$470/year per student.
- Video-first, max 7 subjects.
- Annual cancellation only at year end.
- No permanent free tier.

### Other Australian HSC platforms

- Edrolo: school quote; homeschool HSC only 4 subjects.
- Education Perfect: school quote.
- HSC Study Lab: $105/year per subject, site in review.
- Excel HSC Copilot: A$39.95/month or A$299/year.
- HSC4Me: A$14.95/subject/month or A$49.95/month all subjects.
- ATAR Notes/ATARMAXING: one-time passes.

### AI-native HSC challengers

- Dux: Free 1 subject + 20 questions/day; A$25/month or A$240/year.
- Study Decoder: Free 3 days then 8 uses/day + 1 paper/week; A$7.50/month or A$75/year (pricing page), homepage says A$9.99/month; parent A$9.99/month.
- HSCMate: free today.
- StudyPulse: free 3 submissions/day + 15 tutor msgs; A$20/month or A$160/year.
- ExamLab: Free 10 credits/month; Pro A$29.99/month, Ultimate A$59.99/month; credits expire monthly.
- HSCAssociate: A$80 every 4 weeks.
- Studeroo: A$6.99/week; A$53.99 early-bird; A$7.99 per course forever.
- SimpleStudy: A$9.99/month, A$5.83/month annual.

### Global AI tools students use

- ChatGPT Study Mode.
- Gemini Guided Learning / NotebookLM.
- Claude.
- Perplexity.
- Quizlet.
- Knowt.
- Anki.
- RemNote.
- Notion.

### Key gap

Nobody combines:
- no-key free instant value,
- cohort-correct HSC syllabus,
- own-notes grounding,
- HSC-grade marking,
- exam simulation,
- credible human proof,
- a parent view.

---

## 6 · Payments / monetisation dossier

### Pricing strategy

- Launch Free + Pro monthly/annual + top-ups.
- A$20/month or A$199/year Pro.
- Top-ups A$1/5/10/20/50/100.
- 14-day no-card trial optional.
- No card surcharge.
- No dark patterns.

### Unit economics

- At 100 active users, 30% conversion, 70% AI utilisation, 30% top-up attach:
  - Revenue ~A$2,240/month.
  - Net ~A$1,134/month after fixed costs.
- Break-even ~24 subscribers for infrastructure-only.
- ~361 subscribers for A$5k/month owner draw.
- ~698 subscribers for A$10k/month owner draw.

### Compliance

- Australian Consumer Law.
- Unfair Trading Practices Act 2026.
- Children’s Online Privacy Code.
- ACCC subscription guidance.
- ATO GST.
- Privacy Act APPs.
- Spam Act.
- NESA copyright.

---

## 7 · Model pricing dossier

### Particle-1

- Official model catalog says Particle-1 is a proprietary model from Particle AI.
- Released 28 Oct 2026.
- Post-trained on DeepSeek V4.1 Flash.
- 1,048,576-token context.
- Default output cap 32,000 tokens.
- Reasoning default high; can be disabled/lowered.
- Tool calling supported.
- Structured outputs not guaranteed; JSON schema reduced to engine subset.
- Zero data retention by default for synchronous inference; file uploads not ZDR.
- Pricing sources conflict:
  - Official pricing page does not render numbers in markdown.
  - LLM Stats says $0.250/M input, $0.0300/M cached input, $1.00/M output.
  - OpenRouter says $0.07/M input, $0.50/M output.
  - Blog says $0.30/$0.006/$1.20.
  - Vercel AI Gateway says $0.07/$0.50.
- Recommendation: verify in Particle portal before pricing; budget conservatively at $0.25/M input, $0.03/M cached, $1.00/M output.

### DeepSeek V4.1 Flash

- Official DeepSeek price: peak $0.30/M input, $1.20/M output; off-peak $0.15/M input, $0.60/M output; cached $0.006/M peak, $0.003/M off-peak.
- 1M context, 384k max output, vision.
- Supports tool calls, JSON output, Anthropic API.

### Claude Opus 5.5

- $4/M input, $20/M output.
- Optional deep marking.

### Other models considered

- Gemini 3 Flash, 3.8 Flash.
- GPT-5 mini, GPT-6 Luna, GPT-6.1 Terra, GPT-6.2 Sol.
- Claude Haiku/Sonnet 5.5.
- Qwen, GLM 5.3 Flash, Kimi K3.1 Pro.
- Grok fast/cheap.
- Llama, Mistral.

---

## 8 · Tool inventory

### MCPs / servers

- Better Design.
- Playwright / browser.
- Context7.
- shadcn.
- generate_image / generate_video.
- gstack.
- pstack.
- prompteneering.
- UTCP.
- Worktrees / subagents.
- E2E runner.
- Accessibility engineering.
- Browser testing with devtools.
- Supabase / Postgres best practices.

### Skills

- design-taste-frontend.
- frontend-design.
- design-engineering.
- motion-ui.
- accessibility-engineering.
- webapp-testing.
- performance-optimization.
- security-guidance.
- supabase.
- supabase-postgres-best-practices.
- offline-first-pwa.
- ai-security-verification.
- code-review-security.
- api-security-review.
- secrets-scan.
- playwright-cli.
- docs-lookup.
- gstack.
- pstack.
- mattpocock skills.
- LLM wiki / context memory.

### Constraints

- Better Design may be quota-limited.
- Browser MCP may be offline.
- Image/video generation is optional and queued last.
- No runtime MCP dependency.
- No paid services without owner approval.

---

## 9 · Sources

### Vendors / APIs

- Particle AI docs and pricing.
- DeepSeek API docs and pricing.
- Claude pricing.
- OpenAI pricing.
- Gemini pricing.
- OpenRouter.
- Vercel AI Gateway.
- Supabase pricing/docs.
- Vercel pricing/docs.
- Cloudflare pricing/docs.
- Stripe AU pricing/docs.
- Resend, Sentry, R2.

### Law / compliance

- Australian Consumer Law.
- ACCC subscription guidance.
- ACCC card surcharge guidance.
- ATO GST.
- Privacy Act / OAIC.
- Children’s Online Privacy Code.
- NESA copyright.
- NESA HSC key dates.
- NESA AI rules.
- NESA take-home assessment rules.

### Market / competitor

- Lumen public pages, API, terms, privacy.
- Atomi pricing.
- Edrolo.
- Education Perfect.
- HSC Study Lab.
- HSC CoWorks.
- Matrix.
- Cluey.
- Dymocks/Talent 100 closure.
- InspirationED.
- Excel HSC Copilot.
- ATAR Notes/ATARMAXING.
- Study Decoder.
- Dux.
- HSCMate.
- StudyPulse.
- ExamLab.
- HSCAssociate.
- Studeroo.
- SimpleStudy.
- ChatGPT / Gemini / Claude / NotebookLM / Quizlet / Knowt / Anki / RemNote / Notion.

### Libraries / design

- React Bits.
- Watermelon UI.
- Kokonut UI.
- Apache ECharts.
- Anime.js.
- Apple HIG materials.
- MDN animation-timeline.
- npm registry metadata.
- Existing repo CSS/tokens.

---

## 10 · What this evidence does not prove

- No live provider call was made.
- No real Stripe payment was made.
- No Supabase project was provisioned.
- No production deployment was made.
- No user data was migrated.
- No real student test was run.
- No real assistive technology was used.
- No real 200% browser zoom was used.
- No install/offline drill was performed.
- No quota pressure simulation was run.
- No teacher-level curriculum accuracy review was done.
- No legal advice was taken; a lawyer must review before charging.

---

<!-- END OF EVIDENCE -->
