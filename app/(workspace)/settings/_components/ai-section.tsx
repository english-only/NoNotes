"use client";

import { Check, Eye, EyeOff, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import {
  InlineNote,
  Panel,
  SettingsSection,
  StatusPill,
} from "@/app/(workspace)/settings/_components/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/manan/toast";
import {
  DEFAULT_AI_CONFIG,
  chat,
  clearAiKey,
  describeAiError,
  getAiConfig,
  getAiKey,
  hasAiKeyCached,
  saveAiConfig,
  setAiKey,
  type AiConfig,
} from "@/lib/ai/manan-ai";
import {
  BYOK_DAILY_CHAT_LIMIT,
  BYOK_DAILY_MARKING_LIMIT,
} from "@/lib/ai/byok-policy";
import { PROVIDER_PRESETS } from "@/lib/ai/presets";

const DEFAULT_MODELS: Record<string, string> = {
  openrouter: "google/gemini-2.5-flash",
  openai: "gpt-4o-mini",
  groq: "llama-3.3-70b-versatile",
  together: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
  deepseek: "deepseek-chat",
  mistral: "mistral-large-latest",
  xai: "grok-2-latest",
  fireworks: "accounts/fireworks/models/llama-v3p3-70b-instruct",
  cerebras: "llama-3.3-70b",
  nebius: "meta-llama/Llama-3.3-70B-Instruct",
  novita: "meta-llama/llama-3.3-70b-instruct",
  siliconflow: "Qwen/Qwen2.5-72B-Instruct",
  moonshot: "moonshot-v1-32k",
  alibaba: "qwen-plus",
  cohere: "command-r-plus",
  deepinfra: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
};

/** Presets that a browser can call directly. Connector-only presets are hidden. */
const PRESETS = PROVIDER_PRESETS.filter(
  (preset) => preset.compatibility !== "connector",
);

const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i;
const LAN_URL =
  /^https?:\/\/(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.|.*\.local(?:[:/]|$))/i;

const emptySubscribe = () => () => {};

/**
 * Storage is read only after hydration. The server renders the skeleton, so
 * the stored provider can never make the first client render disagree with the
 * server HTML.
 */
function useHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function AiSection() {
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      <SettingsSection
        description="Manan has no server in the AI path. The key you supply goes from this browser straight to the provider you choose."
        id="ai"
        index="04"
        title="AI key and provider"
      >
        <Panel>
          <p className="text-sm text-muted-foreground">
            Loading the provider settings on this device…
          </p>
        </Panel>
      </SettingsSection>
    );
  }
  return <AiSectionBody />;
}

function AiSectionBody() {
  const toast = useToast();
  const [config, setConfig] = useState<AiConfig>(() => getAiConfig());
  const [presetId, setPresetId] = useState<string>(() => {
    const current = getAiConfig();
    return current.provider === "gemini"
      ? "gemini"
      : (PRESETS.find((preset) => preset.baseUrl === current.baseUrl)?.id ??
          "custom");
  });
  const [keyDraft, setKeyDraft] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [keyReady, setKeyReady] = useState(() => hasAiKeyCached());
  const [savingKey, setSavingKey] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    const sync = () => {
      void getAiKey().then((key) => {
        if (active) setKeyReady(Boolean(key));
      });
    };
    sync();
    window.addEventListener("manan:ai-key-changed", sync);
    window.addEventListener("manan:ai-config-changed", sync);
    return () => {
      active = false;
      window.removeEventListener("manan:ai-key-changed", sync);
      window.removeEventListener("manan:ai-config-changed", sync);
    };
  }, []);

  const remoteHttp = /^http:\/\//.test(config.baseUrl) && !LOCAL_URL.test(config.baseUrl);
  const lanAddress = LAN_URL.test(config.baseUrl);
  const isGemini = config.provider === "gemini";

  function chooseProvider(provider: "gemini" | "openai") {
    if (provider === "gemini") {
      setConfig((current) => ({
        ...current,
        provider: "gemini",
        baseUrl: DEFAULT_AI_CONFIG.baseUrl,
        model: "gemini-2.5-flash",
        displayName: "Google Gemini",
      }));
      setPresetId("gemini");
      return;
    }
    const preset = PRESETS[0];
    setConfig((current) => ({
      ...current,
      provider: "openai",
      baseUrl: preset.baseUrl,
      displayName: preset.name,
      model: DEFAULT_MODELS[preset.id] ?? current.model,
    }));
    setPresetId(preset.id);
  }

  function choosePreset(id: string) {
    if (id === "custom") {
      setPresetId("custom");
      setConfig((current) => ({
        ...current,
        provider: "openai",
        displayName: "Custom endpoint",
      }));
      return;
    }
    const preset = PRESETS.find((entry) => entry.id === id);
    if (!preset) return;
    setPresetId(id);
    setConfig((current) => ({
      ...current,
      provider: "openai",
      baseUrl: preset.baseUrl,
      displayName: preset.name,
      model: DEFAULT_MODELS[id] ?? "",
    }));
  }

  async function handleSaveConfig() {
    setSavingConfig(true);
    try {
      saveAiConfig(config);
      toast.push({ title: "Provider saved", tone: "success" });
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleSaveKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = keyDraft.trim();
    if (!key) return;
    setSavingKey(true);
    try {
      saveAiConfig(config);
      await setAiKey(key, config.rememberKey);
      // The field is cleared immediately: a saved key is never rendered again.
      setKeyDraft("");
      setShowKey(false);
      setKeyReady(true);
      setTestResult(null);
      toast.push({
        title: "Key saved",
        description: config.rememberKey
          ? "Kept encrypted on this device. It never enters an export."
          : "Held for this browser session only.",
        tone: "success",
      });
    } catch {
      toast.push({
        title: "Could not save the key",
        description: "The browser blocked storage. The key was not saved.",
        tone: "warning",
      });
    } finally {
      setSavingKey(false);
    }
  }

  async function handleRemember(remember: boolean) {
    const current = { ...config, rememberKey: remember };
    setConfig(current);
    saveAiConfig(current);
    const key = await getAiKey();
    if (key) {
      // Re-encrypt or move the existing key without rendering it.
      await setAiKey(key, remember);
    }
    toast.push({
      title: key
        ? remember
          ? "Key will be remembered"
          : "Key is session-only"
        : remember
          ? "The next key you add will be remembered"
          : "Keys will be session-only",
      tone: "success",
    });
  }

  function handleForget() {
    clearAiKey();
    setKeyReady(false);
    setTestResult(null);
    setKeyDraft("");
    toast.push({ title: "Key forgotten", tone: "info" });
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    try {
      saveAiConfig(config);
      await chat({
        feature: "basic_chat",
        system: "You are a connection test for a study app.",
        messages: [{ role: "user", text: "Reply with the single word OK." }],
        maxOutputTokens: 16,
        timeoutMs: 10_000,
      });
      setTestResult({
        ok: true,
        message: "The provider answered. The key works.",
      });
    } catch (error) {
      setTestResult({ ok: false, message: describeAiError(error) });
    } finally {
      setTesting(false);
    }
  }

  return (
    <SettingsSection
      description="Manan has no server in the AI path. The key you supply goes from this browser straight to the provider you choose."
      id="ai"
      index="04"
      title="AI key and provider"
    >
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Browser-direct connection</p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              Each request carries the key in a request header to your provider
              only, never in a URL. Prompts contain your own material for one
              course, the question and your answer.
            </p>
          </div>
          <StatusPill tone={keyReady ? "ready" : "neutral"}>
            {keyReady ? "Key ready" : "No key"}
          </StatusPill>
        </div>

        <div className="mt-4 grid gap-3 border-t border-border/50 pt-4">
          <fieldset>
            <legend className="text-sm font-medium">Provider</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="flex min-h-11 cursor-pointer flex-col justify-center gap-0.5 rounded-lg border border-border/70 bg-background/60 px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <input
                  checked={isGemini}
                  className="sr-only"
                  name="provider-mode"
                  onChange={() => chooseProvider("gemini")}
                  type="radio"
                />
                <span className="text-xs font-medium">Google Gemini</span>
                <span className="text-2xs text-muted-foreground">
                  Native Gemini API, browser-direct
                </span>
              </label>
              <label className="flex min-h-11 cursor-pointer flex-col justify-center gap-0.5 rounded-lg border border-border/70 bg-background/60 px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <input
                  checked={!isGemini}
                  className="sr-only"
                  name="provider-mode"
                  onChange={() => chooseProvider("openai")}
                  type="radio"
                />
                <span className="text-xs font-medium">OpenAI-compatible</span>
                <span className="text-2xs text-muted-foreground">
                  OpenRouter, OpenAI, Groq, local models and more
                </span>
              </label>
            </div>
          </fieldset>

          {!isGemini ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium" htmlFor="ai-preset">
                  Service
                </label>
                <select
                  className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  id="ai-preset"
                  onChange={(event) => choosePreset(event.target.value)}
                  value={presetId}
                >
                  {PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                      {preset.compatibility === "partial" ? " (model ID manual)" : ""}
                    </option>
                  ))}
                  <option value="custom">Custom endpoint</option>
                </select>
                <p className="text-2xs leading-5 text-muted-foreground">
                  Only browser-direct providers are listed. Anthropic is not offered because it blocks browser CORS chat requests.
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium" htmlFor="ai-model">
                  Model
                </label>
                <Input
                  id="ai-model"
                  onChange={(event) =>
                    setConfig((current) => ({ ...current, model: event.target.value }))
                  }
                  placeholder="Model ID"
                  value={config.model}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium" htmlFor="ai-model">
                Model
              </label>
              <Input
                id="ai-model"
                onChange={(event) =>
                  setConfig((current) => ({ ...current, model: event.target.value }))
                }
                value={config.model}
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium" htmlFor="ai-base-url">
              Base URL
            </label>
            <Input
              aria-describedby={remoteHttp || lanAddress ? "ai-url-warning" : undefined}
              id="ai-base-url"
              onChange={(event) =>
                setConfig((current) => ({ ...current, baseUrl: event.target.value }))
              }
              spellCheck={false}
              value={config.baseUrl}
            />
          </div>

          {remoteHttp ? (
            <InlineNote tone="warning">
              A remote <span className="font-mono">http://</span> address sends the
              key without encryption. Use an <span className="font-mono">https://</span>{" "}
              address.
            </InlineNote>
          ) : null}
          {lanAddress ? (
            <InlineNote tone="warning">
              A LAN or loopback address works only when this app allows that
              origin. In a deployed build the page’s content policy blocks it. If
              the key test fails here, use a local connector or an HTTPS
              provider.
            </InlineNote>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button loading={savingConfig} onClick={handleSaveConfig} type="button">
              Save provider
            </Button>
            <Button
              disabled={!keyReady || testing}
              loading={testing}
              onClick={handleTest}
              type="button"
              variant="outline"
            >
              <KeyRound aria-hidden="true" />
              Test key
            </Button>
            {testResult ? (
              <p
                className={
                  testResult.ok
                    ? "text-xs text-success"
                    : "text-xs text-destructive"
                }
                role="status"
              >
                {testResult.message}
              </p>
            ) : null}
          </div>
        </div>
      </Panel>

      <Panel>
        <form className="flex flex-col gap-3" onSubmit={handleSaveKey}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium">API key</h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Session-only by default. Forget it at any time.
              </p>
            </div>
            <StatusPill tone={keyReady ? "ready" : "neutral"}>
              {keyReady ? "Key ready" : "No key"}
            </StatusPill>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium" htmlFor="ai-key">
              API key
            </label>
            <div className="flex gap-2">
              <Input
                autoComplete="off"
                id="ai-key"
                name="apiKey"
                onChange={(event) => setKeyDraft(event.target.value)}
                placeholder={keyReady ? "Replace the saved key" : "Paste your key"}
                spellCheck={false}
                type={showKey ? "text" : "password"}
                value={keyDraft}
              />
              <Button
                aria-label={showKey ? "Hide key" : "Show key"}
                onClick={() => setShowKey((value) => !value)}
                size="icon-sm"
                type="button"
                variant="outline"
              >
                {showKey ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
          </div>

          <label className="flex min-h-11 items-center gap-2 text-xs leading-5">
            <input
              checked={config.rememberKey}
              className="mt-0.5 size-3.5 accent-[var(--primary)]"
              onChange={(event) => void handleRemember(event.target.checked)}
              type="checkbox"
            />
            <span>
              Remember on this device, encrypted with a device-bound vault
              (AES-GCM-256, PBKDF2-SHA-256). It is not passphrase-protected. Off
              means the key disappears when this browser session ends.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!keyDraft.trim()} loading={savingKey} type="submit">
              <Check aria-hidden="true" />
              Save key
            </Button>
            <Button
              disabled={!keyReady}
              onClick={handleForget}
              type="button"
              variant="ghost"
            >
              <Trash2 aria-hidden="true" />
              Forget key
            </Button>
            <a
              className="text-xs text-primary underline-offset-2 hover:underline"
              href={
                isGemini
                  ? "https://aistudio.google.com/apikey"
                  : PRESETS.find((preset) => preset.id === presetId)?.keyUrl ??
                    "https://openrouter.ai/keys"
              }
              rel="noreferrer"
              target="_blank"
            >
              Get a key
            </a>
          </div>
        </form>
      </Panel>

      <Panel>
        <h3 className="text-sm font-medium">What a BYO key covers</h3>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          BYO keys are feature-limited: basic chat/explain (up to {BYOK_DAILY_CHAT_LIMIT} messages a day) and single-item basic marking (up to {BYOK_DAILY_MARKING_LIMIT} a day). Hosted credits are required for bulk generation, full papers, agent actions, plan suggestions and the hosted tutor/Socratic mode.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11")}
            href="/billing"
          >
            View hosted credits
          </Link>
        </div>
        <p className="mt-3 text-2xs leading-5 text-muted-foreground">
          Testing the key counts as one basic chat from today&rsquo;s BYO allowance.
          All AI marks are estimates, and every AI surface has a non-AI path.
        </p>
      </Panel>

      <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-surface-2/60 px-4 py-3 text-xs leading-5 text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          The key is never written to the database, an export, a log or a URL. It
          is sent only to {config.displayName || "your provider"} in a request header.
          All AI marks are estimates, and every AI surface has a non-AI path.
        </p>
      </div>
    </SettingsSection>
  );
}
