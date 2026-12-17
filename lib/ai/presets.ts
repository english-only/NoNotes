/**
 * Curated browser-direct provider catalogue.
 *
 * `compatibility` is measured, not aspirational:
 * - direct: chat + model discovery CORS preflight verified from a browser origin
 * - partial: chat works, model discovery needs manual model IDs
 * - connector: browser chat is blocked by CORS; discovery may still work
 *
 * Re-probe with scripts/research/provider-cors-probe.mjs before changing a status.
 */
export type ProviderCompatibility = "direct" | "partial" | "connector";

export type ProviderAuth = "bearer" | "x-api-key" | "x-goog-api-key";

export type ProviderPreset = {
  id: string;
  name: string;
  docsUrl: string;
  keyUrl: string;
  baseUrl: string;
  chatPath: string;
  modelsPath: string | null;
  modelsParser: "openai" | "google" | "none";
  auth: ProviderAuth;
  compatibility: ProviderCompatibility;
  /** Why this status was chosen; shown in Settings for non-direct providers. */
  note?: string;
  verifiedAt: string;
};

const V = "2026-10-24";

export const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  {
    id: "openrouter",
    name: "OpenRouter",
    docsUrl: "https://openrouter.ai/docs",
    keyUrl: "https://openrouter.ai/keys",
    baseUrl: "https://openrouter.ai/api/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "openai",
    name: "OpenAI",
    docsUrl: "https://platform.openai.com/docs",
    keyUrl: "https://platform.openai.com/api-keys",
    baseUrl: "https://api.openai.com/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "gemini",
    name: "Google Gemini",
    docsUrl: "https://ai.google.dev/gemini-api/docs",
    keyUrl: "https://aistudio.google.com/apikey",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    chatPath: "/chat/completions",
    modelsPath: "https://generativelanguage.googleapis.com/v1beta/models",
    modelsParser: "google",
    auth: "x-goog-api-key",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "anthropic",
    name: "Anthropic",
    docsUrl: "https://docs.anthropic.com",
    keyUrl: "https://console.anthropic.com/settings/keys",
    baseUrl: "https://api.anthropic.com/v1",
    chatPath: "/messages",
    modelsPath: "/models",
    modelsParser: "none",
    auth: "x-api-key",
    compatibility: "connector",
    note: "Anthropic blocks browser CORS chat requests. Use the optional local connector or a CORS-enabled gateway.",
    verifiedAt: V,
  },
  {
    id: "groq",
    name: "Groq",
    docsUrl: "https://console.groq.com/docs",
    keyUrl: "https://console.groq.com/keys",
    baseUrl: "https://api.groq.com/openai/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "together",
    name: "Together AI",
    docsUrl: "https://docs.together.ai",
    keyUrl: "https://api.together.xyz/settings/api-keys",
    baseUrl: "https://api.together.xyz/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    docsUrl: "https://api-docs.deepseek.com",
    keyUrl: "https://platform.deepseek.com/api_keys",
    baseUrl: "https://api.deepseek.com",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "mistral",
    name: "Mistral AI",
    docsUrl: "https://docs.mistral.ai",
    keyUrl: "https://console.mistral.ai/api-keys",
    baseUrl: "https://api.mistral.ai/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "xai",
    name: "xAI",
    docsUrl: "https://docs.x.ai",
    keyUrl: "https://console.x.ai",
    baseUrl: "https://api.x.ai/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "fireworks",
    name: "Fireworks AI",
    docsUrl: "https://docs.fireworks.ai",
    keyUrl: "https://fireworks.ai/account/api-keys",
    baseUrl: "https://api.fireworks.ai/inference/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "partial",
    note: "Model discovery preflight lacks browser CORS; enter the model ID manually. Chat is browser-direct.",
    verifiedAt: V,
  },
  {
    id: "cerebras",
    name: "Cerebras",
    docsUrl: "https://inference-docs.cerebras.ai",
    keyUrl: "https://cloud.cerebras.ai",
    baseUrl: "https://api.cerebras.ai/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "hyperbolic",
    name: "Hyperbolic",
    docsUrl: "https://docs.hyperbolic.xyz",
    keyUrl: "https://app.hyperbolic.xyz/settings",
    baseUrl: "https://api.hyperbolic.xyz/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "nebius",
    name: "Nebius AI Studio",
    docsUrl: "https://docs.nebius.com",
    keyUrl: "https://studio.nebius.ai",
    baseUrl: "https://api.studio.nebius.ai/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "novita",
    name: "Novita AI",
    docsUrl: "https://novita.ai/docs",
    keyUrl: "https://novita.ai/settings/key-management",
    baseUrl: "https://api.novita.ai/v3/openai",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "partial",
    note: "Model discovery preflight lacks browser CORS; enter the model ID manually. Chat is browser-direct.",
    verifiedAt: V,
  },
  {
    id: "siliconflow",
    name: "SiliconFlow",
    docsUrl: "https://docs.siliconflow.cn",
    keyUrl: "https://cloud.siliconflow.cn/account/ak",
    baseUrl: "https://api.siliconflow.cn/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "moonshot",
    name: "Moonshot AI",
    docsUrl: "https://platform.moonshot.ai/docs",
    keyUrl: "https://platform.moonshot.ai/console/api-keys",
    baseUrl: "https://api.moonshot.ai/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "partial",
    note: "Model discovery preflight lacks browser CORS; enter the model ID manually. Chat is browser-direct.",
    verifiedAt: V,
  },
  {
    id: "alibaba",
    name: "Alibaba Model Studio",
    docsUrl: "https://www.alibabacloud.com/help/en/model-studio",
    keyUrl: "https://bailian.console.alibabacloud.com",
    baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "cohere",
    name: "Cohere",
    docsUrl: "https://docs.cohere.com",
    keyUrl: "https://dashboard.cohere.com/api-keys",
    baseUrl: "https://api.cohere.ai/compatibility/v1",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "deepinfra",
    name: "DeepInfra",
    docsUrl: "https://deepinfra.com/docs",
    keyUrl: "https://deepinfra.com/dash/api_keys",
    baseUrl: "https://api.deepinfra.com/v1/openai",
    chatPath: "/chat/completions",
    modelsPath: "/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "direct",
    verifiedAt: V,
  },
  {
    id: "opencode-go",
    name: "OpenCode Go",
    docsUrl: "https://opencode.ai/docs/go",
    keyUrl: "https://opencode.ai/console",
    baseUrl: "https://opencode.ai/inference/go/openai/v1",
    chatPath: "/chat/completions",
    modelsPath: "https://opencode.ai/inference/go/v1/models",
    modelsParser: "openai",
    auth: "bearer",
    compatibility: "connector",
    note: "Discovery is CORS-enabled, but chat is not. OpenCode Go also documents itself for coding-agent traffic, not study apps.",
    verifiedAt: V,
  },
] as const;

export const CUSTOM_PRESET_ID = "custom";
export const LOCAL_PRESETS = [
  {
    id: "ollama",
    name: "Ollama (local)",
    baseUrl: "http://localhost:11434/v1",
    docsUrl: "https://github.com/ollama/ollama/blob/main/docs/faq.md#how-can-i-allow-additional-web-origins",
  },
  {
    id: "lmstudio",
    name: "LM Studio (local)",
    baseUrl: "http://localhost:1234/v1",
    docsUrl: "https://lmstudio.ai/docs/app/api",
  },
] as const;

export function getPreset(id: string | null | undefined): ProviderPreset | null {
  if (!id) return null;
  return PROVIDER_PRESETS.find((preset) => preset.id === id) ?? null;
}

export function providerChatUrl(preset: ProviderPreset): string {
  return `${preset.baseUrl.replace(/\/+$/, "")}${preset.chatPath}`;
}

export function providerModelsUrl(preset: ProviderPreset): string | null {
  return preset.modelsPath;
}
