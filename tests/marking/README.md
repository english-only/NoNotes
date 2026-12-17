# Marking calibration corpus (L10)

Versioned fixture for SPEC §14.8 / §20.1 L10. All 24 questions, criteria, student
answers and reference marks are Manan-authored originals (`provenance: "manan-original"`).
No NESA, past-paper or Board of Studies text is included.

## Files

- `calibration.v1.json` — 24 cases across English, Mathematics, Science, HSIE and TAS;
  5 multiple choice, 11 short answer and 8 extended response. Each case has at least two
  criteria whose marks sum to the question marks, plus `expectedErrorKinds`. All six
  closed error kinds appear at least twice.
- `predictions.reference.json` — predictions matching the reference marks. Used only to
  self-test the scoring math and the `--recorded` runner path; it is **not** a live model
  result.
- `results/` — output directory for live/recorded result JSON. Never commit results.

## Agreement rule

A criterion mark passes when `|awarded - referenceMark| <= 1`. Agreement is weighted by
each criterion's `marks`: overall agreement is the share of total criterion marks within
±1, and per-question agreement is the same calculation inside one question. The gate is
overall ≥ 80% **and** every question ≥ 50%.

## Commands

```bash
# Live run — requires DEEPSEEK_API_KEY (never printed); optional DEEPSEEK_BASE_URL,
# DEEPSEEK_MODEL (defaults match lib/ai/models.ts).
npm run test:marking

# Self-test scoring with the reference predictions (no provider call, no key needed).
node scripts/marking/run-calibration.mjs --recorded tests/marking/predictions.reference.json

# Unit tests for fixture validity and scoring math.
npx vitest run lib/practice/calibration.test.ts lib/practice/marking.test.ts
```

Without `DEEPSEEK_API_KEY` the runner prints that live calibration is unrun and exits 2;
it never fabricates predictions. Rerun live calibration on every model, prompt or rubric
schema change.
