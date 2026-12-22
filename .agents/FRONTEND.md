# NoNotes Frontend Instructions

When modifying NoNotes frontend code, follow these rules in order.

## 1. BEFORE Writing Code

### Load Required Skills

- `nonotes-product-design` — the 410-rule master quality ruleset (typography, color, spacing, motion, interaction states, component behavior, anti-patterns). Ships with the harness; load it before writing frontend code
- `motion-ui` — the motion system: durations, easings, entering/exiting variants, reduced-motion gating
- `code-reviewer` — review methodology before marking anything complete
- `verification-before-completion` — never claim "done" without running testsA skill named here but absent from the harness is itself a bug: a rule that cannot be loaded cannot be followed. Fix the reference rather than working around it.

### QA habits that survive the checklist deletion

The old `.agents/FRONTEND_QA_CHECKLIST.md` is no longer a standalone file; the useful parts of it live here and in the automated gates below. Keep these in mind on every PR, especially mobile and dialog surfaces:

- Mobile: no horizontal overflow at 390×844; dialogs fit the viewport; touch targets adequately spaced; forms usable with labels visible and inputs full-width; navigation sheet opens/closes correctly.
- Interaction states: hover, focus, active/pressed, disabled, loading, error, and success all have distinct feedback; disabled state prevents double-submit.
- Accessibility: form inputs have `<label>` with `htmlFor`; icon-only buttons have `aria-label`; focus is visible; dialogs trap focus and close on Escape; screen-reader semantics are correct; reduced motion is respected; color is never the only indicator.
- Regression: the automated gates below are the real acceptance criteria — run them and keep them green.

 ### Inspect Existing

1. Check `components/primitives/` for existing primitives
2. Check the relevant page `_components/` directory for reusable patterns
3. Check `nonotes-product-design/COMPONENT_DECISION_MATRIX.md` for the authorized component source for your need
4. Check the relevant section in `nonotes-product-design/SKILL.md` (A–AT) for what's required

## 2. Component Discovery Order

1. **Existing NoNotes primitives** — `components/primitives/` (Base UI + design tokens, source-owned; there is no shadcn registry and no CLI)
2. **Page components** — the relevant page `_components/` directory
3. **Build on Base UI directly** — `@base-ui/react` is the primitive layer; compose it with the tokens in §3
4. **Approved external sources** — Aceternity UI / Magic UI / React Bits (copy source code only; never install as a dependency; retain license header; adapt to the design tokens in §3)
5. **Custom build** — only if none of the above fit

See `COMPONENT_DECISION_MATRIX.md` for the full "when I need X → use Y" table.

## 3. Design Tokens (DO NOT DEVIATE)

- **Colors:** CSS variables only (`var(--primary)`, `var(--border)`, `var(--muted-foreground)`)
- **Accent roles:** `--primary` is the accent as a **fill**. Where the accent is the **text** colour on a glass panel, use `--primary-ink` (`text-primary-ink`); `text-primary` is correct directly on the canvas. Measured: the accent as text over veiled glass is 6.09:1 with `--primary-ink` and 3.56:1 with `--primary`, which fails
- **Glass material:** use the `.glass-frosted` / `.glass-veiled` / `.glass-overlay` utilities; never hand-roll `backdrop-filter`. `frosted` (72%, 14px) is decorative depth and MUST NOT carry text. `veiled` (94%, 18px) carries cards and copy. `overlay` (96%, 22px) is for dialogs, sheets and the command palette. Frosting is carried by **blur, not transparency** — a translucent text surface fails contrast the moment a bright page or photo sits behind it
- **Fonts:** `font-heading` / `font-sans` / `font-mono`
- **Spacing:** Tailwind 4px scale (gap-1/2/3/4/6/8)
- **Radius:** `rounded-lg` (buttons), `rounded-xl` (cards/dialogs), `rounded-2xl` (hero/containers), `rounded-full` (progress)
- **Motion:** hover `transition-colors`, press `active:translate-y-px`, focus `ring-2 ring-ring`, dialog enter `animate-in fade-in-0 zoom-in-95` (200ms), exit `animate-out fade-out-0 zoom-out-95` (150ms)
- **Layout:** `mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12` (content routes); `max-w-3xl` (reading routes)

**No raw hex, no raw oklch, no arbitrary values where a design token exists.**

## 4. Quality Requirements (Open FRONTEND_REVIEW_CHECKLIST.md for full list)

Every interaction MUST:
- Perform a real action (no dead buttons)
- Have an accessible name (visible label or `aria-label`)
- Show hover/focus/pressed/disabled/loading states
- Not visually imply functionality that doesn't exist

Every page MUST:
- Have no horizontal overflow at 390×844
- Have keyboard-reachable controls
- Have visible focus on every interactive element
- Respect reduced motion
- Pass all existing Playwright tests

## 5. AFTER Writing Code

Run the full verification suite:

```bash
npm test           # unit/integration suite
npm run typecheck  # must be clean
npm run lint       # 0 errors, 0 warnings
npm run check:contrast  # WCAG floor for both themes; must exit 0
npm run build      # must compile
npm run test:e2e   # all Playwright scenarios, 0 retries
```

Then verify:
- Browser console is clean (no unexpected errors)
- Every new interaction has Playwright coverage
- Mobile layout at 390×844 (no horizontal overflow)
- Keyboard flows work (Tab, Space, Enter, Escape, shortcuts)
- Reduced motion: animations respond to the system setting
- Accessibility: focus visible, labels present, screen-reader semantics correct
- No regressions in existing routes

Go through the FRONTEND_REVIEW_CHECKLIST.md gate before marking anything complete.

## 6. Prohibited (EXPLICIT BAN)

- Dead buttons / fake links (links to `#`, `onClick` on divs)
- Generic AI-SaaS UI patterns (violet-on-white gradient hero)
- Ungoverned glassmorphism — a translucent panel carrying text without the measured tier contract in §3. Glass depth is the direction; glass without a contrast floor is not
- Random gradients, glows, or decorative animation in the app surface. Permitted: the single token-driven ambient layer (`--ambient-intensity`) and motion that respects `prefers-reduced-motion`
- Emoji as icons (use Lucide)
- Multiple competing UI libraries in one component tree
- Removing focus rings to "clean up" the design
- Horizontal scroll on mobile
- `console.log` in production code
- `eslint-disable` to hide real issues
- Fake metrics or fabricated product claims
- Tooltips or alerts with generic boilerplate copy

`rules/web/design-quality.md` lists "Glassmorphism with real depth" as a *worthwhile* direction. The resolution between that file and this ban: **random glass is banned, systematic measured glass is the direction.**