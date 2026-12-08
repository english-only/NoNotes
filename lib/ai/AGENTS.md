# `lib/ai` — provider and generation rules

Scope: provider registry, generation, evaluation, context budget, key vault, errors.

## Architecture

- A provider implements the interface in `lib/ai/provider.ts` and is registered in
  `lib/ai/registry.ts`. Add a provider by conforming to the interface — do not branch on
  provider name in UI or generation code.
- Two families exist: Gemini (`gemini.ts`) and OpenAI-compatible (`openai-compatible.ts`).
  Shared behaviour (retry, budget, validation) belongs in the shared layer, not in either.
- Generation is **map-reduce over the full source** (`generation.ts`): never truncate
  silently. If content does not fit the budget, say so via `context-budget.ts` and report
  it to the user.
- Everything the model returns is untrusted input: parse with the zod schemas in
  `provider.ts` before any downstream use. A schema failure is a user-visible error, not a
  swallowed `catch`.

## Keys and transport

- Keys are user-supplied, stored in the client vault (`vault.ts`) and sent directly to the
  provider. They must never reach the NoNotes server, a log, an error message, analytics
  or a test fixture.
- No `NEXT_PUBLIC_*` key. No server route receives a provider key.
- If a key is present in a stack trace, log line or diff, stop and treat it as a leak.

## Budgets, cancellation, failure

- Every call has a token/time bound and an abort path. Long generations report progress
  (stage + completed/total), per ADR-11 and the project-wide progress rule.
- Provider errors map through `errors.ts` into a user-actionable message (auth, quota,
  network, invalid output). Never surface a raw provider payload.
- Retries: bounded, with backoff, only for transient failures. No retry on auth or
  validation failures.

## Tests

- Mock `fetch`; never call a live provider in tests.
- Keep representative cases for: valid output, malformed JSON, schema-valid-but-wrong
  shape, empty result, rate limit, timeout, and abort.
- `context-budget.test.ts` and `generation.test.ts` encode real failures — do not weaken
  them to make a change pass.
