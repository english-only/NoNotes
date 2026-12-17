# Manan v2 — colour scheme mockups

Visual-only, high-fidelity mockup pages for review before v2 implementation. Open `index.html` to compare them.

## Selected — Deep Indigo

**Deep Indigo is the final palette for Manan v2** (light-only, no dark theme):

- `mockup-indigo-deep.html` — **Deep Indigo**: warm cream white `#FAF7F0`, surface `#FFFDF8`, ink-indigo `#1F1D52`, lavender wash `#E7E4F5`, copper accent `#96572C`, ink `#191827`.

The v2 SPEC §18 and `SUMMARY.html` now record these exact tokens and contrast checks.

## Other directions explored

- `mockup-indigo-light.html` — **Light Indigo**: cream white + periwinkle indigo `#5E5AD4`, pale lilac wash, copper accent.
- `mockup-pine.html` — **Porcelain & Pine**: crisp porcelain white, deep pine/emerald, cool mist, copper highlight.
- `mockup-cobalt.html` — **Chalk & Cobalt**: chalk white, academic cobalt, cloud grey, small amber highlight.

Palette research references used for round 2:

- [Better Design — Atelier](https://better-design.com/design-systems/atelier): light airy canvas with restrained forest-green accent.
- [Media.io — White Green palettes](https://www.media.io/color-palette/white-green-color-palette.html): Mint Linen, Sage Gallery and Forest Marble directions.
- [Hue Blender — Sage green palette](https://hueblender.com/blog/sage-green-color-palette): true sage ranges and crisp-white pairings.
- [Webflow — Elegant color palettes](https://webflow.com/blog/elegant-color-palettes): restrained palettes with one accent and checked contrast.
- [EveryHexCode — Online course palette](https://everyhexcode.com/palettes/online-course-website): white/cloud background with course blue and amber.
- [Melissa Lunt — 2026 brand palettes](https://melissalunt.com/blog/6-unique-color-palettes-for-trendsetting-branding-in-2026/): Neutral Iced Matcha and editorial light neutrals.

## Round 1 — earlier explorations

- `mockup-vellum.html` — **Vellum & Verdigris**: warm paper, graphite ink, deep verdigris, oxide attention.
- `mockup-nocturne.html` — **Nocturne & Jade**: dark blue-black graphite, luminous jade, ember coral.
- `mockup-oxblood.html` — **Oxblood & Linen**: bone paper, ink-black, deep oxblood, olive.

## What each page includes

- Landing hero with paper photography and floating Today/agent cards
- Today workspace with material tabs, focus ring, credits and agent drawer
- Review card flip, marking estimate and insights chart
- Subject scene switcher (Biology, Mathematics, Software Engineering)
- Pricing band and footer
- Motion: staged reveals, scroll progress, pointer parallax, streaming agent simulation, chart draw, card flip, focus timer, subject tab transitions

Everything is simulated in the browser. There are no AI calls, backend, auth or real data. All motion respects `prefers-reduced-motion`.

## View locally

```bash
# from repo root
npx serve docs/mockups/manan-v2
# or simply open docs/mockups/manan-v2/index.html in a browser
```

## Files

- `index.html` — comparison index (round 2 featured, round 1 below)
- `mockup-indigo-deep.html`, `mockup-indigo-light.html` — the two indigo cream-white directions
- `mockup-pine.html`, `mockup-cobalt.html` — other round 2 light directions
- `mockup-vellum.html`, `mockup-nocturne.html`, `mockup-oxblood.html` — round 1 pages
- `mockup.css` — colour scheme tokens, layout, effects and reduced-motion rules
- `mockup.js` — visual-only interactions (tabs, simulated agent stream, flip, focus timer, reveals)
