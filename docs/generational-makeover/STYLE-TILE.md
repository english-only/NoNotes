# Style Tile — sign-off sheet

**Route:** `/style-tile` (`app/style-tile/page.tsx`) · **Status:** awaiting your decision on Q3 (accent) and Q2 (light theme)
**Isolation:** this route defines no global tokens and changes nothing in the shipped app. Delete the directory after sign-off, or promote the winning values into `app/globals.css`.

---

## 1. Why the tile exists

Phase 1 of the PRD was blocked on three questions that are much easier to answer by looking than by describing: which accent replaces violet (**Q3**), whether a real light theme ships (**Q2**), and what the glass material actually is. This tile renders four candidate token sets with real, measured contrast so the decision can be made against evidence.

The tile was also grounded in the project's own recovered design ruleset (`~/.agents/skills/nonotes-product-design/SKILL.md`, 640 lines, sections A–AQ): type scale, radius conventions, easing rules, focus and touch-target requirements are all followed rather than invented.

## 2. Candidates

| id | Direction | Character |
| --- | --- | --- |
| `current` | Shipped violet | Control. Kept for comparison only. |
| `A` | Neutral + sky | Near-neutral surfaces, content carries the colour, one cool sky accent for action and state. Most restrained. |
| `B` | Cool teal | Low-glare, unmistakably not the previous generation's violet. **Best muted-text contrast.** |
| `C` | Warm amber | Warmest and most distinct from comparable study apps. **Best accent contrast.** |

## 3. Measured contrast

Computed with a WCAG 2.x implementation over each candidate's own tokens: OKLCH → linear sRGB → relative luminance, with alpha compositing performed in linear space. Worst-case backdrop is pure white — a bright textbook page or photo behind the glass.

| Pairing | current | A | B | C | Target |
| --- | --- | --- | --- | --- | --- |
| foreground on canvas | 16.91 | 17.21 | 17.23 | 17.09 | ≥ 4.5 |
| muted on canvas | 9.53 | 9.96 | 10.34 | 10.22 | ≥ 4.5 |
| accent on canvas | 7.89 | 7.62 | 9.06 | 10.46 | ≥ 4.5 |
| foreground over veiled glass (white backdrop) | 7.67 | 7.80 | 7.80 | 7.75 | ≥ 4.5 |
| **muted over veiled glass (white backdrop)** | **4.32 ✗** | 4.51 | **4.69** | 4.63 | ≥ 4.5 |
| foreground over overlay (white backdrop) | 9.31 | 9.40 | 9.41 | 9.34 | ≥ 4.5 |
| muted over overlay (white backdrop) | 5.25 | 5.44 | 5.65 | 5.58 | ≥ 4.5 |

Two findings worth carrying into the implementation:

1. **The shipped violet palette fails muted text over veiled glass at 4.32:1.** Every candidate fixes it. This is measurable evidence for the makeover rather than a taste argument.
2. **Translucent glass carrying text is not viable.** At decorative opacity (0.72) text over a white backdrop collapses to ~2.7:1 (muted: ~1.6:1). Minimum tint alpha for muted text at 4.5:1 is **0.935–0.944** depending on candidate.

## 4. The material rule the measurements forced

| Tier | Tint alpha | Blur | Carries text? |
| --- | --- | --- | --- |
| `frosted` — chrome, dividers, decorative depth | 0.72 | 14px | **No** |
| `veiled` — cards, panels, anything with copy | 0.94 | 18px | Yes |
| `overlay` — dialogs, sheets, command palette | 0.96 | 22px | Yes |

Frosting stays perceptible because the **blur** does the work, not the transparency. This resolves the conflict in `.agents/FRONTEND.md` §6 (which bans "random glassmorphism") without abandoning depth: systematic glass, measured, with a contrast floor.

## 5. What needs your decision

1. **Q3 — accent:** A, B or C. On the numbers, B (teal) is best for secondary text; C (amber) has the strongest accent contrast; A is the most neutral.
2. **Q2 — light theme:** dark-primary only, or a designed light theme as well? Light tokens currently exist but are unused.
3. **Typography conflict:** the ruleset says `font-heading` is Geist Sans; `app/layout.tsx` loads Space Grotesk for headings. One of them is wrong and I will align the other.
4. **Material rule:** confirm the three-tier contract above as the standing rule for every phase.

## 6. How to run it

```bash
npm run dev            # then open http://localhost:3000/style-tile
# or, hydrated and closer to production:
npm run build && npx next start -p 38828   # → http://127.0.0.1:38828/style-tile
```

## 7. Environment notes found while verifying

- **Playwright browsers are not installed on this machine** (`chromium_headless_shell-1234` missing), so `npm run test:e2e` cannot run here until `npx playwright install` is executed. The PRD's verification gates assume it works.
- **Dev-mode preview does not hydrate**: the HMR websocket is refused through the preview proxy, so client components render but do not respond. This affects every route, including `/` — not just the tile. Verified interactivity instead against the production build.
- Verified on the production build: hydration, candidate switching, motion toggle, card flip, and rating selection all function.
