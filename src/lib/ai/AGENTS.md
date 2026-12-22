# `src/lib/ai` — browser-direct AI rules

Scope: the Manan AI client, provider presets, key storage and error mapping.

## Architecture

- `src/lib/ai/manan-ai.ts` is the only transport. It calls Gemini or an OpenAI-compatible
  endpoint directly from the browser. There is no server relay and no API route that sees a
  provider key.
- `src/lib/ai/presets.ts` is display metadata for the provider picker (labels, model lists,
  compatibility notes). It must not contain a key or a live credential.
- Callers validate model output with zod in their own module (`src/features/practice/services/marking.ts`,
  `lib/tutor/thread.ts`, `lib/practice/generate.ts`). The transport returns plain text.

## Keys and transport

- Keys are user-supplied. By default they stay in memory and session storage. "Remember"
  encrypts the key with AES-GCM under a non-extractable device key in IndexedDB; only the
  ciphertext reaches local storage.
- A key must never reach the Manan server, a log, an error message, analytics, an export,
  a test fixture or a diff. If one appears anywhere, stop and treat it as a leak.
- No `NEXT_PUBLIC_*` secret. No server route receives a provider key.
- Every call has a time bound and an abort path. Cancel stops the spend.

## Failure

- Map provider failures through `describeAiError` to one actionable sentence: auth, rate
  limit, network, timeout, cancelled, empty output. Never surface a raw provider payload.
- The no-key path is a real path: show the material/question it would use and say a key is
  optional. Never fake an answer.
- AI marks are estimates. Record them as estimates and keep the raw response under
  `aiRawResponses` for audit; a failed call never deletes an answer.

## Tests

- Mock `fetch`; never call a live provider in tests.
- Keep representative cases for: valid output, malformed JSON, empty output, 401/403, 429,
  5xx, network failure, timeout/abort, remember/forget and broken ciphertext.
- `manan-ai.test.ts` covers transport; `manan-ai.browser.test.ts` covers storage and the
  encrypted vault. Do not weaken them to make a change pass.
