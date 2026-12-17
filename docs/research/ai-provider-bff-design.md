# AI Provider BFF + Presets — Design

**Date:** 2026-10-24  
**Status:** Superseded by the browser-direct implementation in
`docs/research/ai-provider-browser-direct.md` (A$0 architecture; no server AI proxy).  
**Scope owner:** NoNotes

> The server-proxy/TEE sections below are retained as rejected alternatives.
> The implemented design is browser-direct, with a local connector only as an
> optional future path.

## Intent

Make NoNotes work with as many hosted AI providers as possible from a browser,
with nothing for the user to install. A user picks a provider preset, pastes an
API key once, sees the models that key can access, picks one, and keeps using the
app. The key stays in their browser across sessions.

## Why this is needed

NoNotes currently calls AI providers directly from the browser. That only works
with providers that send CORS headers. OpenAI, Anthropic, OpenCode Go and many
others do not, so they fail before a response can be read. This is a browser
security boundary, not a configuration mistake.

The app already has a Next server. The change is to use it as a same-origin BFF
(backend-for-frontend) for cloud provider requests, while keeping local providers
browser-direct.

## Goals

- Persistent keys in `localStorage`, per provider, surviving reloads.
- A curated preset catalog of 20 providers.
- Automatic model discovery after a key is pasted.
- One provider UI: preset, key, model; no endpoint editing for presets.
- Cloud requests go through NoNotes' server; local/private endpoints stay direct.
- No API keys in server logs, URLs, exports, errors or analytics.
- Existing Gemini and custom OpenAI-compatible configurations keep working.

## Non-goals (this phase)

- AWS Bedrock, Google Vertex, Azure AD, OAuth device flows.
- Server-side key storage, accounts, billing or team quotas.
- Streaming responses and tool calling.
- Replacing Gemini's native browser provider.
- Bypassing provider terms of service.

## Architecture

```text
Settings / generation / Feynman
        │
        ├─ local base URL ─────────────► browser ──► Ollama/LM Studio
        │
        └─ cloud preset ──► POST /api/ai/models
                              POST /api/ai/chat
                                   │
                                   ├─ validate preset / custom URL
                                   ├─ resolve + pin DNS
                                   ├─ add auth + session headers
                                   └─► provider
```

The browser sends the provider key to the same-origin route in an
`Authorization` header (or provider-specific header). The server forwards it and
never stores or logs it. This is the unavoidable tradeoff for CORS-less
providers; it must be disclosed in Settings.

## Provider catalog

`lib/ai/presets.ts` is shared by UI, registry and server. Each entry defines:

```ts
type ProviderPreset = {
  id: string;
  name: string;
  docsUrl: string;
  keyUrl: string;
  baseUrl: string;
  chatPath: string;
  modelsPath: string;
  auth: "bearer" | "x-api-key" | "x-goog-api-key" | "api-key";
  adapter: "openai" | "anthropic" | "gemini";
  extraHeaders?: Record<string, string>;
  local?: boolean;
};
```

Initial 20 (OpenAI-compatible unless noted; endpoints verified during
implementation against each provider's current docs):

1. OpenRouter
2. OpenAI
3. Google Gemini
4. Anthropic
5. Groq
6. Together AI
7. DeepSeek
8. Mistral AI
9. xAI
10. Fireworks AI
11. Cerebras
12. SambaNova
13. Hyperbolic
14. Nebius AI Studio
15. Novita AI
16. SiliconFlow
17. Moonshot AI
18. Z.ai / Zhipu
19. OpenCode Go
20. Custom OpenAI-compatible URL

Ollama and LM Studio are separate local presets and use browser-direct calls.
They cannot be proxied from a hosted server because the server cannot reach the
user's machine.

Provider terms matter: OpenCode Go documents itself for coding agents and its
free tier can reject non-OpenCode clients. The preset may be technically
available but must not be presented as guaranteed or as a free-tier entitlement.

## Key storage

- `localStorage` remains the storage location. Keys are persistent by default,
  matching the user's explicit choice.
- Keys are stored per preset, so switching providers does not destroy another
  provider's key.
- Existing Gemini keys and the legacy single-key record continue to work.
- Export never includes provider configuration or keys.
- Settings copy changes to: keys stay in this browser, are sent only to the
  selected provider through the NoNotes server, and are not stored on the server.
- No key is placed in URLs, logs, error messages or model lists.

## Configuration schema

Bump the local config to a versioned shape:

```ts
type ProviderConfig = {
  version: 2;
  activeProviderId: "gemini" | "preset" | "custom";
  activePresetId: string | null;
  gemini: { apiKeys: string[]; model: string };
  presets: Record<string, { apiKey: string; model: string }>;
  custom: {
    displayName: string;
    baseUrl: string;
    apiKey: string;
    model: string;
  };
};
```

Migration:

- Preserve Gemini keys and model exactly.
- Preserve the existing custom OpenAI-compatible values.
- If the existing custom base URL exactly matches a catalog base URL, move its
  key/model into that preset and select it; otherwise leave it as `custom`.
- Unknown or malformed data falls back to defaults without throwing.
- Existing `nonotes:ai-api-key` remains readable/writable for compatibility.

## Settings UX

Provider section:

1. **Provider** select: 20 presets, Gemini, Custom, and local presets.
2. **API key** field: masked, reveal toggle, paste/type, persistent.
3. **Models** area:
   - immediately after a non-trivial key is present, debounce ~700 ms;
   - abort an older request when the key/provider changes;
   - show “Fetching models…”;
   - on success, show a searchable `<select>` and select the saved model if it is
     in the list, otherwise the first model;
   - on 401/403 show “Key rejected by provider”;
   - on unsupported model listing show a manual model-ID input plus docs link;
   - refresh button re-fetches.
4. **Test connection** uses the same proxy and selected model.
5. Custom provider: base URL field plus the same key/model flow.
6. Local provider: base URL defaults to localhost; no proxy; explain Ollama CORS.

The key is never fetched from the server; the UI always reads it from local
storage.

## Server routes

### `POST /api/ai/models`

Body: `{ providerId, baseUrl? }` (baseUrl only for custom). Key in the auth
header. Returns normalized `{ models: [{ id, name }] }`.

- Presets use the catalog URL; client-provided URLs are ignored.
- Custom URLs must be HTTPS and resolve only to public addresses; DNS is pinned
  for the connection. Local/private destinations are rejected.
- Provider-specific model parsers normalize OpenAI, Anthropic and Gemini shapes.
- Timeout, response-size and body-size limits apply.
- Errors are sanitized.

### `POST /api/ai/chat`

Body: `{ providerId, baseUrl?, model, messages, temperature, maxTokens }`.
Returns the provider's assistant text plus usage when available.

- Adapters: OpenAI chat completions, Anthropic messages, Gemini generateContent.
- OpenCode Go gets a stable per-conversation `x-opencode-session` and a real
  `User-Agent` added server-side.
- No redirects followed; non-2xx statuses map to safe errors.
- No streaming in this phase.

Both routes use the existing CSRF double-submit token, per-IP/global rate limits,
`Cache-Control: no-store`, and never log headers or bodies.

## Registry/runtime changes

- `buildProviderInstances()` selects the active preset and constructs an
  `OpenAICompatibleProvider` with a `transport` of `"proxy"` or `"direct"`.
- Remote OpenAI-compatible providers call `/api/ai/chat`; local ones keep direct
  fetch.
- Anthropic/Gemini native adapters implement the existing `AIProvider` interface.
- `isProviderConfigConfigured()` checks the effective preset/custom config.
- Error classification must treat 401/403 as auth, not as a retry or a reason to
  call another provider.
- Cross-provider fallback remains off by default.

## Security and abuse

- Keys in browser storage remain stealable by XSS; CSP and dependency hygiene
  remain the mitigation. This is stated rather than hidden.
- Server sees keys in memory; no persistence, no request logging, no error-body
  echo.
- Proxy is not an open URL fetcher: cloud presets are server-side constants;
  custom URLs are validated and DNS-pinned; private addresses blocked.
- Rate limits and body limits prevent trivial abuse.
- Per-provider model discovery is cached only in the browser session, not on the
  server.
- The CSP `connect-src` can remain `'self'` for cloud providers; local presets
  need localhost origins.
- Provider terms/region restrictions are the user's responsibility; the UI links
  to each provider's docs/keys page.

## Failure states

- Invalid key: actionable 401/403 message, key remains editable.
- Models endpoint unsupported: manual model-ID fallback.
- Network/CORS (local): explain that Ollama must allow the NoNotes origin.
- Provider rate limit/quota: show provider status, no automatic cross-provider
  fallback.
- Oversized response: safe error, no partial JSON parsed.
- Offline/hosted server down: no cloud AI; study data remains usable.

## Tests

- Config migration: v1 Gemini/custom → v2; unknown data; per-preset keys persist.
- Preset catalog: unique IDs, HTTPS cloud URLs, required auth/adapters.
- Model normalization for OpenAI, Anthropic, Gemini shapes.
- Model route: preset URL cannot be overridden; custom private URL blocked;
  401 sanitized; CSRF required; rate limit.
- Chat route: auth header mapping; OpenCode session header; no redirects;
  provider error mapping.
- UI: paste key → debounced fetch → select model → reload persists; 401 copy;
  manual fallback; switching providers preserves keys.
- E2E: mock provider through proxy; CSP `connect-src`; no key in DOM after
  masking/export; cold reload still has key.
- Full existing suite, build, production E2E, audit.

## Open questions

1. Confirm the exact 20 presets. The list above is a proposal; some providers
   may not expose a reliable `/models` endpoint.
2. Anthropic and Gemini native adapters are more work than OpenAI-compatible
   presets. Are they required in the first release, or can the first release ship
   OpenAI-compatible presets plus Gemini's existing native provider?
3. A public deployment that proxies arbitrary custom public URLs needs an abuse
   policy. Is custom URL support required for the first release, or can it be
   limited to the curated presets?
4. OpenCode Go's terms may restrict use outside coding agents. Should it be a
   preset with a warning, or omitted?
