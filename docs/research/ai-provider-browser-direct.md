# Browser-direct AI providers — compatibility and security

**Measured:** 2026-10-24 from origin `http://localhost:3000` using
`scripts/research/provider-cors-probe.mjs`. Probes use no API keys; a `401` with CORS
headers is enough to prove the browser is allowed to send credentials. Actual
authenticated chat was not run for every provider.

## Verdict

**15 direct, 3 partial (chat-only/model-ID manual), 2 connector-only.**

| Provider | Chat CORS | Model discovery CORS | App status |
|---|---|---|---|
| OpenRouter | yes | yes | Browser-direct verified |
| OpenAI | yes | yes | Browser-direct verified |
| Google Gemini | yes | yes (native model shape) | Browser-direct verified |
| Groq | yes | yes | Browser-direct verified |
| Together AI | yes | yes | Browser-direct verified |
| DeepSeek | yes | yes | Browser-direct verified |
| Mistral AI | yes | yes | Browser-direct verified |
| xAI | yes | yes | Browser-direct verified |
| Fireworks AI | yes | **no preflight CORS** | Chat direct; model ID manual |
| Cerebras | yes | yes | Browser-direct verified |
| Hyperbolic | yes | yes | Browser-direct verified |
| Nebius AI Studio | yes | yes | Browser-direct verified |
| Novita AI | yes | **no preflight CORS** | Chat direct; model ID manual |
| SiliconFlow | yes | yes | Browser-direct verified |
| Moonshot AI | yes | **no preflight CORS** | Chat direct; model ID manual |
| Alibaba Model Studio | yes | yes | Browser-direct verified |
| Cohere | yes | yes | Browser-direct verified |
| DeepInfra | yes | yes | Browser-direct verified |
| Anthropic | **no** | **no** | Local connector required |
| OpenCode Go | **no** | yes | Local connector required for chat; terms restrict non-coding-agent use |

Local options are not cloud presets: Ollama and LM Studio must be running on the
user's machine and must allow the NoNotes origin. They are browser-direct only
and are not proxied by NoNotes.

## What the app does

- Cloud chat and model discovery use `fetch` from the browser directly to the
  provider. There is no `/api/ai` route and keys are not sent to NoNotes.
- The preset catalogue stores measured compatibility. Connector-only presets are
  visibly marked and cannot be tested or used for generation.
- A failed model list falls back to a manual model-ID input. It never silently
  routes through a third party.
- Custom endpoints: HTTPS for public hosts, HTTP only for localhost; credentials
  in URLs, link-local metadata hosts, `.internal`, and `.local` are rejected.
- Model discovery is debounced, aborts on edit, times out after 15 seconds and
  never caches keys on a server.

## Encrypted vault

- Provider config and keys are encrypted with **AES-256-GCM** using WebCrypto.
- A fresh 96-bit IV is generated for every save; the version, algorithm, IV and
  ciphertext are authenticated; associated data is domain-separated.
- The AES key is non-extractable and stored as a `CryptoKey` in IndexedDB.
- Legacy plaintext `localStorage` config and `nonotes:ai-api-key` are migrated
  into the vault on first load and then deleted.
- Keys are never exported; exports only contain study data.
- The existing config shape is normalized into version 2. Gemini keys and the
  old custom OpenAI-compatible endpoint are preserved.

**Residual risk:** this protects against casual localStorage/IndexedDB dumps,
backups and disk inspection. It does **not** protect a page that is actively
running malicious same-origin JavaScript. XSS can call the unlocked WebCrypto
key or read the input while the user is editing. CSP, dependency review and
input handling remain required.

## Local connector (evaluated, not installed)

A connector is the only way to support Anthropic/OpenCode Go without a remote
relay. A safe design is a small open-source local process that:

- binds only to `127.0.0.1`;
- accepts only the NoNotes origin (and localhost dev origin);
- has a fixed upstream allowlist (no arbitrary URL mode);
- validates method, content type, body size and model;
- forwards the key/body only to the selected upstream;
- never logs headers or bodies;
- has no remote access, no TLS termination for the public internet, and no
  telemetry.

It is optional and disabled by default. NoNotes does not ship one in this
change, and it does not claim connector-only providers work. A public relay or
ordinary hosted proxy is explicitly out of scope because it would make the
operator a plaintext trust boundary again.

Evaluated candidates:

- **`cors-anywhere` / public CORS proxies** — rejected: arbitrary relay, often
  logs requests, and would see keys/content.
- **Generic local CORS proxies** — rejected unless restricted to a fixed
  upstream; most expose an unrestricted proxy and add a new attack surface.
- **Ollama's `OLLAMA_ORIGINS`** — accepted for local Ollama: it is the provider's
  own origin allowlist, not a proxy.
- **A purpose-built local connector** — recommended if connector-only providers
  are needed later. It can be a small Go/Node binary with a fixed upstream map,
  loopback bind, Origin allowlist, no logs and no arbitrary URL mode.

## Limitations

- Provider CORS policy can change; rerun the probe script before a release.
- A CORS preflight does not prove a valid key, quota, model permissions or
  provider availability.
- OpenCode Go's free/Go terms are aimed at coding agents; technical browser
  access does not imply permission for this app.
- Custom public endpoints are user-controlled; NoNotes cannot audit their
  privacy or model behavior.
