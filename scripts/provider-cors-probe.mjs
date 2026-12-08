#!/usr/bin/env node
/**
 * Re-probe the provider CORS matrix without any API keys.
 * A 2xx/401/403 OPTIONS response with ACAO + allow-headers means the browser
 * can attempt an authenticated request; a missing ACAO means it cannot.
 */
const probes = [
  ["OpenRouter", "https://openrouter.ai/api/v1/chat/completions", "https://openrouter.ai/api/v1/models"],
  ["OpenAI", "https://api.openai.com/v1/chat/completions", "https://api.openai.com/v1/models"],
  ["Gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "https://generativelanguage.googleapis.com/v1beta/models"],
  ["Anthropic", "https://api.anthropic.com/v1/messages", "https://api.anthropic.com/v1/models"],
  ["Groq", "https://api.groq.com/openai/v1/chat/completions", "https://api.groq.com/openai/v1/models"],
  ["Together", "https://api.together.xyz/v1/chat/completions", "https://api.together.xyz/v1/models"],
  ["DeepSeek", "https://api.deepseek.com/chat/completions", "https://api.deepseek.com/models"],
  ["Mistral", "https://api.mistral.ai/v1/chat/completions", "https://api.mistral.ai/v1/models"],
  ["xAI", "https://api.x.ai/v1/chat/completions", "https://api.x.ai/v1/models"],
  ["Fireworks", "https://api.fireworks.ai/inference/v1/chat/completions", "https://api.fireworks.ai/inference/v1/models"],
  ["Cerebras", "https://api.cerebras.ai/v1/chat/completions", "https://api.cerebras.ai/v1/models"],
  ["Hyperbolic", "https://api.hyperbolic.xyz/v1/chat/completions", "https://api.hyperbolic.xyz/v1/models"],
  ["Nebius", "https://api.studio.nebius.ai/v1/chat/completions", "https://api.studio.nebius.ai/v1/models"],
  ["Novita", "https://api.novita.ai/v3/openai/chat/completions", "https://api.novita.ai/v3/openai/models"],
  ["SiliconFlow", "https://api.siliconflow.cn/v1/chat/completions", "https://api.siliconflow.cn/v1/models"],
  ["Moonshot", "https://api.moonshot.ai/v1/chat/completions", "https://api.moonshot.ai/v1/models"],
  ["Alibaba", "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions", "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/models"],
  ["Cohere", "https://api.cohere.ai/compatibility/v1/chat/completions", "https://api.cohere.ai/compatibility/v1/models"],
  ["DeepInfra", "https://api.deepinfra.com/v1/openai/chat/completions", "https://api.deepinfra.com/v1/openai/models"],
  ["OpenCodeGo", "https://opencode.ai/inference/go/openai/v1/chat/completions", "https://opencode.ai/inference/go/v1/models"],
];

const origin = "http://localhost:3000";

async function preflight(url, headers, method = "POST") {
  const response = await fetch(url, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": method,
      "Access-Control-Request-Headers": headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
  return {
    status: response.status,
    acao: response.headers.get("access-control-allow-origin"),
    acah: response.headers.get("access-control-allow-headers"),
  };
}

for (const [name, chat, models] of probes) {
  const [chatResult, modelResult] = await Promise.allSettled([
    preflight(chat, "authorization,content-type"),
    preflight(models, "authorization,content-type,x-goog-api-key", "GET"),
  ]);
  const format = (result) =>
    result.status === "fulfilled"
      ? `${result.value.status} acao=${result.value.acao ?? "none"} acah=${result.value.acah ?? "none"}`
      : `error=${result.reason?.message ?? "unknown"}`;
  console.log(`${name.padEnd(12)} chat[${format(chatResult)}] models[${format(modelResult)}]`);
}
