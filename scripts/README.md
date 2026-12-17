# Scripts

Tooling grouped by purpose. Run scripts from the repository root.

| Folder | Files | Purpose |
| --- | --- | --- |
| `build/` | `build-sw.mjs`, `sw-template.mjs` | Generate `public/sw.js` and `public/sw-manifest.json` from the real Next build. Run automatically by `postbuild`. |
| `checks/` | `check-contrast.mjs`, `check-fonts.mjs` | Design gates: token contrast in both themes; self-hosted font families, licences and size budget. |
| `docs/` | `build-prd.mjs`, `check-prd.mjs` | Assemble the v1 PRD from `docs/plans/manan-v1/prd/` and validate its structure. |
| `research/` | `provider-cors-probe.mjs` | Probe provider CORS preflight behaviour without API keys. |
| `archive/overnight/` | `capture.mjs`, `lcp.mjs`, `perf.mjs` | Historical overnight redesign screenshot and performance harness. Outputs to `docs/archive/overnight/`. |

Package scripts:

```bash
npm run build             # includes postbuild worker generation
npm run check:contrast
npm run check:fonts
npm run docs:prd
node scripts/docs/check-prd.mjs
```
