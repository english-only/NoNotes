"use client";

import { useEffect, useState } from "react";

import { getAiKey, hasAiKeyCached } from "@/lib/ai/manan-ai";

/**
 * Whether a provider key is available in this session. Starts from the cached
 * value, then resolves the remembered key (which needs decryption).
 */
export function useAiKeyState(): { hasKey: boolean; loadingKey: boolean } {
  // Start false so the server render and the first client render agree;
  // the real value is resolved from the key store after mount.
  const [hasKey, setHasKey] = useState(false);
  const [loadingKey, setLoadingKey] = useState(true);

  useEffect(() => {
    let alive = true;
    getAiKey().then((key) => {
      if (!alive) return;
      setHasKey(Boolean(key));
      setLoadingKey(false);
    });
    const onChange = () => setHasKey(hasAiKeyCached());
    window.addEventListener("manan:ai-key-changed", onChange);
    return () => {
      alive = false;
      window.removeEventListener("manan:ai-key-changed", onChange);
    };
  }, []);

  return { hasKey, loadingKey };
}
