import { getPreset, type ProviderPreset } from "./presets";

export type DiscoveredModel = {
  id: string;
  name: string;
};

export type ModelDiscoveryErrorCode =
  | "cors"
  | "auth"
  | "http"
  | "network"
  | "timeout"
  | "invalid-url"
  | "unsupported";

export class ModelDiscoveryError extends Error {
  code: ModelDiscoveryErrorCode;
  status?: number;
  constructor(code: ModelDiscoveryErrorCode, message: string, status?: number) {
    super(message);
    this.name = "ModelDiscoveryError";
    this.code = code;
    this.status = status;
  }
}

const DISCOVERY_TIMEOUT_MS = 15_000;

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isLoopbackHost(host)) return false;
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = ipv4.slice(1).map(Number);
    if (
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return (
    host === "169.254.169.254" ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  );
}

/** Validate a custom endpoint before a browser sends a key to it. */
export function validateCustomBaseUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new ModelDiscoveryError("invalid-url", "Enter a valid URL.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopbackHost(url.hostname))) {
    throw new ModelDiscoveryError(
      "invalid-url",
      "Remote provider URLs must use HTTPS. HTTP is allowed only for localhost.",
    );
  }
  if (url.username || url.password) {
    throw new ModelDiscoveryError("invalid-url", "URLs with credentials are not allowed.");
  }
  if (isBlockedHost(url.hostname)) {
    throw new ModelDiscoveryError("invalid-url", "That local/network destination is not allowed.");
  }
  return url;
}

function modelHeaders(preset: ProviderPreset | null, apiKey: string): HeadersInit {
  if (!preset || preset.auth === "bearer") {
    return { Authorization: `Bearer ${apiKey}`, Accept: "application/json" };
  }
  if (preset.auth === "x-api-key") {
    return {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      Accept: "application/json",
    };
  }
  return { "x-goog-api-key": apiKey, Accept: "application/json" };
}

export function modelsEndpoint(presetId: string | null, customBaseUrl = ""): string {
  if (presetId === "custom" || !presetId) {
    const base = validateCustomBaseUrl(customBaseUrl).toString().replace(/\/+$/, "");
    return `${base}/models`;
  }
  const preset = getPreset(presetId);
  if (!preset) throw new ModelDiscoveryError("unsupported", "Unknown provider.");
  if (!preset.modelsPath) {
    throw new ModelDiscoveryError("unsupported", "This provider does not expose a model list.");
  }
  if (preset.modelsPath.startsWith("http")) return preset.modelsPath;
  return `${preset.baseUrl.replace(/\/+$/, "")}${preset.modelsPath}`;
}

function parseOpenAiModels(body: unknown): DiscoveredModel[] {
  if (!body || typeof body !== "object") return [];
  const container = body as { data?: unknown; models?: unknown };
  const list = Array.isArray(container.data)
    ? container.data
    : Array.isArray(container.models)
      ? container.models
      : [];
  return list
    .map((entry): DiscoveredModel | null => {
      if (!entry || typeof entry !== "object") return null;
      const value = entry as Record<string, unknown>;
      const id = typeof value.id === "string"
        ? value.id
        : typeof value.name === "string"
          ? value.name
          : "";
      if (!id) return null;
      const name = typeof value.name === "string" && value.name !== id
        ? value.name
        : typeof value.display_name === "string"
          ? value.display_name
          : id;
      return { id, name };
    })
    .filter((model): model is DiscoveredModel => model !== null);
}

function parseGoogleModels(body: unknown): DiscoveredModel[] {
  if (!body || typeof body !== "object") return [];
  const list = (body as { models?: unknown }).models;
  if (!Array.isArray(list)) return [];
  return list
    .map((entry): DiscoveredModel | null => {
      if (!entry || typeof entry !== "object") return null;
      const value = entry as Record<string, unknown>;
      const rawName = typeof value.name === "string" ? value.name : "";
      if (!rawName) return null;
      const methods = Array.isArray(value.supportedGenerationMethods)
        ? value.supportedGenerationMethods
        : [];
      if (methods.length > 0 && !methods.includes("generateContent")) return null;
      const id = rawName.replace(/^models\//, "");
      return {
        id,
        name: typeof value.displayName === "string" ? value.displayName : id,
      };
    })
    .filter((model): model is DiscoveredModel => model !== null);
}

export async function discoverModels(
  presetId: string | null,
  apiKey: string,
  options: { customBaseUrl?: string; signal?: AbortSignal } = {},
): Promise<DiscoveredModel[]> {
  const preset = getPreset(presetId);
  if (preset?.compatibility === "connector") {
    throw new ModelDiscoveryError(
      "unsupported",
      preset.note ?? "This provider requires a local connector for model discovery.",
    );
  }
  const url = modelsEndpoint(presetId, options.customBaseUrl ?? "");
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), DISCOVERY_TIMEOUT_MS);
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeout.signal])
    : timeout.signal;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: modelHeaders(preset, apiKey),
      signal,
      cache: "no-store",
    });
  } catch (error) {
    clearTimeout(timer);
    if (timeout.signal.aborted) {
      throw new ModelDiscoveryError("timeout", "Model discovery timed out.");
    }
    if (options.signal?.aborted) throw error;
    // Browsers expose CORS failures as an opaque TypeError.
    throw new ModelDiscoveryError(
      "cors",
      "The browser blocked this provider's model list (CORS). Manual model entry may still work.",
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401 || response.status === 403) {
    throw new ModelDiscoveryError("auth", "The provider rejected this API key.", response.status);
  }
  if (!response.ok) {
    throw new ModelDiscoveryError(
      "http",
      `The provider returned HTTP ${response.status}.`,
      response.status,
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ModelDiscoveryError("http", "The provider returned an invalid model list.");
  }

  const models = preset?.modelsParser === "google"
    ? parseGoogleModels(body)
    : parseOpenAiModels(body);
  if (models.length === 0) {
    throw new ModelDiscoveryError("unsupported", "No usable models were returned.");
  }
  return models.sort((a, b) => a.name.localeCompare(b.name));
}
