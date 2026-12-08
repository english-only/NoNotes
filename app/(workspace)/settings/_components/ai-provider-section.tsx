"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Key,
  Loader2,
  PlugZap,
  Plus,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_GEMINI_MODEL,
  getDefaultProviderConfig,
  getEffectiveOpenAiConfig,
  getPresetCredential,
  getVaultError,
  loadProviderConfig,
  saveProviderConfig,
  type ProviderConfig,
  type ProviderId,
} from "@/lib/ai/config";
import {
  discoverModels,
  ModelDiscoveryError,
  validateCustomBaseUrl,
  type DiscoveredModel,
} from "@/lib/ai/discovery";
import {
  LOCAL_PRESETS,
  PROVIDER_PRESETS,
  getPreset,
  type ProviderPreset,
} from "@/lib/ai/presets";
import { cn } from "@/lib/utils";

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  if (!htmlFor) return <span className="text-sm font-medium text-foreground">{children}</span>;
  return (
    <label className="text-sm font-medium text-foreground" htmlFor={htmlFor}>
      {children}
    </label>
  );
}

function SecretRow({
  value,
  onChange,
  onRemove,
  label,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onRemove: () => void;
  label: string;
  placeholder?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex gap-2">
      <div className="flex flex-1 gap-2">
        <Input
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          type={shown ? "text" : "password"}
          value={shown ? value : maskKey(value)}
        />
        <Button
          aria-label={shown ? `Hide ${label}` : `Show ${label}`}
          onClick={() => setShown((s) => !s)}
          size="icon"
          type="button"
          variant="ghost"
        >
          {shown ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
        </Button>
      </div>
      <Button aria-label={`Remove ${label}`} className="shrink-0" onClick={onRemove} size="icon" type="button" variant="ghost">
        <Trash2 aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}

function isLocalBaseUrl(baseUrl: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(baseUrl.trim());
}

function compatibilityCopy(preset: ProviderPreset | null): { label: string; className: string } {
  if (!preset) return { label: "Custom endpoint", className: "text-muted-foreground" };
  if (preset.compatibility === "direct") {
    return { label: "Browser-direct (CORS verified)", className: "text-success" };
  }
  if (preset.compatibility === "partial") {
    return { label: "Partial browser support", className: "text-warning" };
  }
  return { label: "Requires local connector", className: "text-destructive" };
}

function discoveryMessage(error: unknown): string {
  if (error instanceof ModelDiscoveryError) return error.message;
  return "Could not load models. Enter a model ID manually.";
}

export function AiProviderSection() {
  const [config, setConfig] = useState<ProviderConfig>(getDefaultProviderConfig);
  const [loaded, setLoaded] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [showKeys, setShowKeys] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [models, setModels] = useState<DiscoveredModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [geminiModels, setGeminiModels] = useState<DiscoveredModel[]>([]);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const pendingKeyRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    void loadProviderConfig().then((next) => {
      if (cancelled) return;
      setConfig(next);
      setVaultError(getVaultError()?.message ?? null);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const commit = useCallback((next: ProviderConfig, withFeedback = true) => {
    // The form renders before the encrypted vault resolves so first paint is
    // stable. Until `loaded` flips, a write would persist the default config
    // over the user's stored provider/keys. Controls are disabled below; this
    // guard is defence in depth.
    if (!loaded) return;
    setConfig(next);
    setTestResult(null);
    void saveProviderConfig(next).catch((error: unknown) => {
      setVaultError(error instanceof Error ? error.message : "Provider vault write failed.");
    });
    setVaultError(getVaultError()?.message ?? null);
    if (withFeedback) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  }, [loaded]);

  const setActiveProvider = useCallback(
    (id: ProviderId) => commit({ ...config, activeProviderId: id }),
    [config, commit],
  );

  const setGeminiModel = useCallback(
    (model: string) => commit({ ...config, gemini: { ...config.gemini, model } }, false),
    [config, commit],
  );

  const addGeminiKey = useCallback(() => {
    const key = pendingKeyRef.current.trim();
    if (!key) return;
    commit({ ...config, gemini: { ...config.gemini, apiKeys: [...config.gemini.apiKeys, key] } });
    pendingKeyRef.current = "";
  }, [config, commit]);

  const updateGeminiKey = useCallback(
    (index: number, value: string) => {
      const apiKeys = config.gemini.apiKeys.map((key, i) => (i === index ? value : key));
      commit({ ...config, gemini: { ...config.gemini, apiKeys } }, false);
    },
    [config, commit],
  );

  const removeGeminiKey = useCallback(
    (index: number) => {
      const apiKeys = config.gemini.apiKeys.filter((_, i) => i !== index);
      commit({ ...config, gemini: { ...config.gemini, apiKeys } }, false);
    },
    [config, commit],
  );

  const effective = getEffectiveOpenAiConfig(config);
  const preset = getPreset(effective.presetId);
  const localPreset = LOCAL_PRESETS.find((entry) => entry.baseUrl === effective.baseUrl);
  const compatibility = compatibilityCopy(preset);

  const updateOac = useCallback(
    (patch: Partial<typeof effective>) => {
      const presetId = config.openAiCompatible.presetId;
      const nextCredentials = { ...(config.presetCredentials ?? {}) };
      if (presetId) {
        const current = nextCredentials[presetId] ?? { apiKey: "", model: "" };
        nextCredentials[presetId] = {
          apiKey: patch.apiKey ?? current.apiKey,
          model: patch.model ?? current.model,
        };
      }
      commit(
        {
          ...config,
          openAiCompatible: { ...config.openAiCompatible, ...patch },
          presetCredentials: nextCredentials,
        },
        false,
      );
    },
    [config, commit],
  );

  const selectPreset = (id: string) => {
      if (id === "custom") {
        commit({
          ...config,
          openAiCompatible: {
            presetId: null,
            displayName: "Custom OpenAI-compatible",
            baseUrl: effective.baseUrl,
            model: effective.model,
            apiKey: effective.apiKey,
          },
        });
        return;
      }
      const local = LOCAL_PRESETS.find((entry) => entry.id === id);
      if (local) {
        commit({
          ...config,
          openAiCompatible: {
            presetId: null,
            displayName: local.name,
            baseUrl: local.baseUrl,
            model: "",
            apiKey: "",
          },
        });
        return;
      }
      const selected = getPreset(id);
      if (!selected) return;
      const credential = getPresetCredential(config, id);
      commit({
        ...config,
        openAiCompatible: {
          presetId: id,
          displayName: selected.name,
          baseUrl: selected.baseUrl,
          model: credential?.model ?? "",
          apiKey: credential?.apiKey ?? "",
        },
      });
    };

  // Debounced discovery only when the browser-direct provider has a usable key
  // (or is a no-key local endpoint). Aborts the previous request on any edit.
  useEffect(() => {
    if (config.activeProviderId !== "openai-compatible") return;
    if (preset?.compatibility === "connector") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModels([]);
      setModelsError(preset.note ?? "This provider requires a local connector.");
      setModelsLoading(false);
      return;
    }
    const local = isLocalBaseUrl(effective.baseUrl);
    if (!effective.baseUrl || (!local && effective.apiKey.trim().length < 8)) {
      setModels([]);
      setModelsError(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setModelsLoading(true);
      setModelsError(null);
      void discoverModels(effective.presetId ?? null, effective.apiKey, {
        customBaseUrl: effective.baseUrl,
        signal: controller.signal,
      })
        .then((found) => {
          if (controller.signal.aborted) return;
          setModels(found);
          if (!effective.model && found[0]) updateOac({ model: found[0].id });
        })
        .catch((error) => {
          if (controller.signal.aborted) return;
          setModels([]);
          setModelsError(discoveryMessage(error));
        })
        .finally(() => {
          if (!controller.signal.aborted) setModelsLoading(false);
        });
    }, 700);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    config.activeProviderId,
    effective.apiKey,
    effective.baseUrl,
    effective.model,
    effective.presetId,
    preset,
    updateOac,
    refreshNonce,
  ]);

  // Gemini native model discovery uses the same browser-direct policy.
  useEffect(() => {
    const key = config.gemini.apiKeys[0];
    if (config.activeProviderId !== "gemini" || !key || key.length < 8) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGeminiModels([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void discoverModels("gemini", key, { signal: controller.signal })
        .then((found) => {
          if (!controller.signal.aborted) setGeminiModels(found);
        })
        .catch(() => {
          if (!controller.signal.aborted) setGeminiModels([]);
        });
    }, 700);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [config.activeProviderId, config.gemini.apiKeys]);

  const handleTestConnection = async () => {
    const oac = getEffectiveOpenAiConfig(config);
    if (!oac.baseUrl || !oac.model) {
      setTestResult({ ok: false, message: "Enter a base URL and model before testing." });
      return;
    }
    if (preset?.compatibility === "connector") {
      setTestResult({ ok: false, message: preset.note ?? "This provider requires a local connector." });
      return;
    }
    if (!preset) {
      try {
        validateCustomBaseUrl(oac.baseUrl);
      } catch (error) {
        setTestResult({ ok: false, message: error instanceof Error ? error.message : "Invalid provider URL." });
        return;
      }
    }
    const base = oac.baseUrl.replace(/\/+$/, "");
    const path = /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (preset?.auth === "x-api-key") headers["x-api-key"] = oac.apiKey;
    else if (preset?.auth === "x-goog-api-key") headers["x-goog-api-key"] = oac.apiKey;
    else headers.Authorization = `Bearer ${oac.apiKey}`;

    setTesting(true);
    setTestResult(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers,
        body: JSON.stringify({ model: oac.model, messages: [{ role: "user", content: "ping" }], max_tokens: 1 }),
        signal: ctrl.signal,
      });
      if (response.ok) setTestResult({ ok: true, message: "Connection successful." });
      else setTestResult({ ok: false, message: `Provider returned ${response.status}. Check the key, model and provider status.` });
    } catch {
      setTestResult({ ok: false, message: "The browser could not reach the provider. Check CORS, the base URL and your network." });
    } finally {
      clearTimeout(timer);
      setTesting(false);
    }
  };

  const geminiKeys = config.gemini.apiKeys;

  const header = (
    <div className="flex items-center gap-3">
      <Key aria-hidden="true" className="size-5 text-primary" />
      <div>
        <h2 className="font-heading text-lg font-semibold">AI Provider</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Encrypted in this browser. Sent only to your provider.
        </p>
      </div>
    </div>
  );

  return (
    <section
      aria-busy={!loaded}
      aria-label="AI provider settings"
      className="border border-border/80 bg-card/60 p-6"
    >
      {header}
      {vaultError && (
        <p className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {vaultError} Keys may not persist. Avoid entering a key until storage is available.
        </p>
      )}

      {/* The panel is interactive only after the vault resolves. A disabled
       * fieldset keeps the stable first paint while preventing a click from
       * committing the default config before the stored one is loaded. */}
      <fieldset className="m-0 min-w-0 border-0 p-0" disabled={!loaded}>
      <div className="mt-6">
        <p className="text-sm font-medium text-foreground">Provider</p>
        <div aria-label="Primary AI provider" className="mt-2 grid grid-cols-2 gap-2" role="radiogroup">
          {([
            { id: "gemini", label: "Gemini", description: "Google AI Studio key" },
            { id: "openai-compatible", label: "Provider catalog", description: "20 presets + custom" },
          ] as const).map((option) => {
            const active = config.activeProviderId === option.id;
            return (
              <button
                aria-checked={active}
                className={cn("flex flex-col items-start gap-1 rounded-xl border px-4 py-3 text-left transition-colors", active ? "border-primary/60 bg-primary/10" : "border-border/80 hover:border-border")}
                key={option.id}
                onClick={() => setActiveProvider(option.id)}
                role="radio"
                type="button"
              >
                <span className={cn("text-sm font-medium", active ? "text-foreground" : "text-muted-foreground")}>{option.label}</span>
                <span className="text-xs text-muted-foreground">{option.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      {config.activeProviderId === "gemini" && (
        <div className="mt-6 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="gemini-model">Model</FieldLabel>
            <Input
              id="gemini-model"
              list="gemini-model-options"
              onChange={(e) => setGeminiModel(e.target.value)}
              placeholder={DEFAULT_GEMINI_MODEL}
              value={config.gemini.model}
            />
            <datalist id="gemini-model-options">
              {geminiModels.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
            </datalist>
            <p className="text-xs text-muted-foreground">
              Default: {DEFAULT_GEMINI_MODEL}. {geminiModels.length > 0 ? `${geminiModels.length} models discovered.` : "Models load after a key."}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <FieldLabel>API keys ({geminiKeys.length})</FieldLabel>
            {geminiKeys.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Add a{" "}
                <a className="text-primary underline underline-offset-2 hover:text-foreground" href="https://aistudio.google.com/apikey" rel="noopener noreferrer" target="_blank">Google AI Studio key</a>.
              </p>
            )}
            {geminiKeys.map((key, index) => (
              <SecretRow key={`${index}-${key.slice(0, 4)}`} label="Gemini API key" onChange={(v) => updateGeminiKey(index, v)} onRemove={() => removeGeminiKey(index)} placeholder="AIza..." value={key} />
            ))}
            <div className="flex gap-2">
              <Input aria-label="New Gemini API key" onChange={(e) => { pendingKeyRef.current = e.target.value; }} placeholder="Paste a new Gemini API key" type="password" />
              <Button onClick={addGeminiKey} type="button" variant="outline"><Plus aria-hidden="true" className="size-4" />Add</Button>
            </div>
          </div>
        </div>
      )}

      {config.activeProviderId === "openai-compatible" && (
        <div className="mt-6 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="oac-preset">Provider</FieldLabel>
            <select
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              id="oac-preset"
              onChange={(e) => selectPreset(e.target.value)}
              value={effective.presetId ?? localPreset?.id ?? "custom"}
            >
              <optgroup label="Cloud providers">
                {PROVIDER_PRESETS.map((entry) => (
                  <option key={entry.id} value={entry.id}>{entry.name}{entry.compatibility === "connector" ? " (connector required)" : entry.compatibility === "partial" ? " (partial)" : ""}</option>
                ))}
              </optgroup>
              <optgroup label="Local">
                {LOCAL_PRESETS.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </optgroup>
              <option value="custom">Custom OpenAI-compatible</option>
            </select>
            <p className={cn("text-xs", compatibility.className)}>{compatibility.label}{preset?.note ? ` — ${preset.note}` : ""}</p>
          </div>

          {!preset && (
            <>
              <div className="flex flex-col gap-2">
                <FieldLabel htmlFor="oac-name">Display name</FieldLabel>
                <Input id="oac-name" onChange={(e) => updateOac({ displayName: e.target.value })} placeholder="e.g., Ollama, my gateway" value={effective.displayName} />
              </div>
              <div className="flex flex-col gap-2">
                <FieldLabel htmlFor="oac-base-url">Base URL</FieldLabel>
                <Input id="oac-base-url" onChange={(e) => updateOac({ baseUrl: e.target.value })} placeholder="https://api.groq.com/openai/v1 or http://localhost:11434/v1" value={effective.baseUrl} />
                <p className="text-xs text-muted-foreground">HTTPS for public endpoints; HTTP is allowed only for localhost. Keys never go through a NoNotes server.</p>
              </div>
            </>
          )}

          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="oac-key">API key{preset?.compatibility === "connector" ? " (connector required)" : ""}</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="oac-key"
                onChange={(e) => updateOac({ apiKey: e.target.value })}
                placeholder={localPreset ? "Not required for local endpoints" : "Paste provider API key"}
                type={showKeys ? "text" : "password"}
                value={effective.apiKey}
              />
              <Button aria-label={showKeys ? "Hide API key" : "Show API key"} onClick={() => setShowKeys((s) => !s)} size="icon" type="button" variant="ghost">
                {showKeys ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Encrypted locally with AES-256-GCM. The key is sent only to the selected provider.
              {preset && <a className="ml-1 text-primary underline underline-offset-2" href={preset.keyUrl} rel="noopener noreferrer" target="_blank">Get a key</a>}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="oac-model">Model</FieldLabel>
              <span className="text-xs text-muted-foreground">
                {modelsLoading ? "Fetching models…" : models.length > 0 ? `${models.length} models` : ""}
              </span>
            </div>
            <Input id="oac-model" list="oac-model-options" onChange={(e) => updateOac({ model: e.target.value })} placeholder="Select or enter a model ID" value={effective.model} />
            <datalist id="oac-model-options">
              {models.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
            </datalist>
            {modelsError && <p className="text-xs text-warning" role="status">{modelsError} You can enter the model ID manually.</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={modelsLoading || preset?.compatibility === "connector" || !effective.baseUrl} onClick={() => { setModelsError(null); setRefreshNonce((n) => n + 1); }} size="sm" type="button" variant="outline">
                <RefreshCw aria-hidden="true" className="size-3.5" />Refresh models
              </Button>
              {preset && <a className="text-xs text-primary underline underline-offset-2" href={preset.docsUrl} rel="noopener noreferrer" target="_blank">Provider docs</a>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={testing || preset?.compatibility === "connector"} onClick={() => void handleTestConnection()} type="button" variant="outline">
              {testing ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <PlugZap aria-hidden="true" className="size-4" />}
              {testing ? "Testing…" : "Test connection"}
            </Button>
            {testResult && (
              <p className={cn("text-sm", testResult.ok ? "text-success" : "text-destructive")} role="status">
                {testResult.ok ? <Check aria-hidden="true" className="mr-1 inline size-4" /> : <TriangleAlert aria-hidden="true" className="mr-1 inline size-4" />}
                {testResult.message}
              </p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Model discovery and chat are browser-direct. {preset?.compatibility === "direct" ? "This provider passed browser CORS checks for chat and model discovery." : preset?.compatibility === "connector" ? "Chat requires a local connector; NoNotes will not silently relay through a third party." : "If discovery is blocked, enter the model ID manually and test the connection."}
          </p>
        </div>
      )}
      </fieldset>

      {saved && <p className="mt-4 text-sm text-success" role="status">Provider configuration saved.</p>}

    </section>
  );
}

function maskKey(key: string): string {
  if (key.length <= 4) return "••••";
  return `••••${key.slice(-4)}`;
}
