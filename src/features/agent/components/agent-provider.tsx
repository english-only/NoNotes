"use client";

/**
 * The persistent agent state for the workspace (SPEC v2 §4.4).
 *
 * One provider owns the drawer open state, the shared thread and the honest
 * credit/error state. The drawer and the focused `/agent` page both read it,
 * so a conversation follows the learner between the two surfaces.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type {
  AgentUsage,
  AgentWireContext,
  AgentWireMessage,
} from "@/features/agent/services/agent-client";

/** The local/demo allowance shown in the shell and drawer (SPEC §14.6). */
export const DEMO_CREDITS = 2000;

export type AgentContext = AgentWireContext;

export type AgentFailureCode =
  | "no-key"
  | "not-configured"
  | "no-credit"
  | "unauthenticated"
  | "rate-limit"
  | "unavailable"
  | "network"
  | "timeout"
  | "empty"
  | "unknown";

export type AgentFailure = {
  code: AgentFailureCode;
  title: string;
  message: string;
  showContext?: boolean;
  needsSettings?: boolean;
  needsBilling?: boolean;
  needsSignIn?: boolean;
};

export type AgentReceipt = {
  credits?: number;
  model?: string;
  status: "completed" | "stopped" | "failed";
};

export type AgentMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "complete" | "streaming" | "stopped" | "error";
  failure?: AgentFailure;
  receipt?: AgentReceipt;
};

export type AgentContextValue = {
  open: boolean;
  openAgent: () => void;
  closeAgent: () => void;
  toggleAgent: () => void;
  context: AgentContext;
  setContext: (next: AgentContext | ((current: AgentContext) => AgentContext)) => void;
  messages: AgentMessage[];
  isStreaming: boolean;
  streamingMessageId: string | null;
  sendMessage: (text: string) => Promise<void>;
  stop: () => void;
  clearThread: () => void;
  credits: number;
  lastReceipt: AgentReceipt | null;
};

const AgentContextStore = createContext<AgentContextValue | null>(null);

let messageSequence = 0;
function nextMessageId(): string {
  messageSequence += 1;
  return `agent-message-${messageSequence}`;
}

/** "Biology · Cells · Card 14", always non-empty for the context chip. */
export function formatContextLabel(context: AgentContext): string {
  const parts = [context.course, context.module, context.card ? `Card ${context.card}` : undefined]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean);
  if (parts.length > 0) return parts.join(" · ");
  if (context.label?.trim()) return context.label.trim();
  return "No material in context";
}

/** A short phrase for prompt chips ("Quiz me on Cells."). */
export function contextPromptPhrase(context: AgentContext): string {
  const label = formatContextLabel(context);
  return label === "No material in context" ? "the current material" : label;
}

function hasCode(code: string, needles: string[]): boolean {
  return needles.some((needle) => code.includes(needle));
}

/**
 * Maps gateway error codes/HTTP statuses to one honest, actionable state.
 * Never surfaces a raw provider payload.
 */
export function describeAgentFailure(code?: string, status?: number): AgentFailure {
  const normalised = (code ?? "").toLowerCase().replaceAll("-", "_");

  if (
    hasCode(normalised, [
      "no_key",
      "missing_key",
      "missing_api_key",
      "provider_key_missing",
      "byok_required",
    ])
  ) {
    return {
      code: "no-key",
      title: "No AI key is connected.",
      message:
        "Manan has no provider key to answer with yet. Add your own key in Settings, or connect the hosted key and try again. Nothing was sent to a model.",
      showContext: true,
      needsSettings: true,
    };
  }

  if (normalised === "auth" || hasCode(normalised, ["provider_auth", "invalid_api_key"])) {
    return {
      code: "no-key",
      title: "The AI provider rejected its key.",
      message:
        "Update or add a provider key in Settings, then try again. Nothing was sent to a model.",
      showContext: true,
      needsSettings: true,
    };
  }

  if (
    hasCode(normalised, [
      "not_configured",
      "unconfigured",
      "provider_not_configured",
      "ai_disabled",
      "gateway_disabled",
    ])
  ) {
    return {
      code: "not-configured",
      title: "The hosted agent isn't configured yet.",
      message:
        "No provider key is connected to the gateway. Add your own key in Settings, or ask your administrator to configure hosted AI. Your question was not sent to a model.",
      showContext: true,
      needsSettings: true,
    };
  }

  if (
    status === 402 ||
    hasCode(normalised, [
      "insufficient_credit",
      "no_credit",
      "credit_exhausted",
      "out_of_credits",
      "credits_exhausted",
    ])
  ) {
    return {
      code: "no-credit",
      title: "No credits left.",
      message:
        "Your balance is exhausted. Top up in Billing or add your own key in Settings to keep going. Nothing was sent to a model.",
      needsBilling: true,
      needsSettings: true,
    };
  }

  if (status === 401 || hasCode(normalised, ["unauthenticated", "unauthorized", "not_authenticated", "session_expired"])) {
    return {
      code: "unauthenticated",
      title: "Sign in to ask Manan.",
      message:
        "The hosted agent needs an account session. You can also add your own key in Settings to use the basic assistant.",
      needsSignIn: true,
      needsSettings: true,
    };
  }

  if (status === 429 || hasCode(normalised, ["rate_limit", "too_many_requests"])) {
    return {
      code: "rate-limit",
      title: "Too many requests.",
      message: "Wait a moment, then send your question again.",
    };
  }

  if (status === 408 || normalised.includes("timeout")) {
    return {
      code: "timeout",
      title: "The agent took too long.",
      message: "Your question was not answered. Try again.",
    };
  }

  if (normalised === "network" || hasCode(normalised, ["network", "failed_to_fetch"])) {
    return {
      code: "network",
      title: "Could not reach the agent.",
      message: "Check your connection, then try again.",
    };
  }

  if (
    normalised === "empty" ||
    normalised === "invalid" ||
    hasCode(normalised, [
      "empty_output",
      "malformed",
      "bad_response",
      "invalid_response",
      "invalid_request",
    ])
  ) {
    return {
      code: "empty",
      title: "The agent returned no answer.",
      message: "Try rephrasing your question. Nothing was added to your notes.",
    };
  }

  if (
    status === 404 ||
    (status !== undefined && status >= 500) ||
    hasCode(normalised, ["unavailable", "route_missing", "not_found", "http_5", "http_404"])
  ) {
    return {
      code: "unavailable",
      title: "The agent gateway is not available yet.",
      message:
        "Your question was not sent to a model. Try again shortly, or use your own key in Settings.",
      needsSettings: true,
    };
  }

  return {
    code: "unknown",
    title: "The agent could not answer.",
    message:
      "Your question is still here. Try again, or use your own key in Settings.",
    needsSettings: true,
  };
}

function mergeUsage(current: AgentUsage, event: AgentUsage): AgentUsage {
  return {
    credits: event.credits ?? current.credits,
    balance: event.balance ?? current.balance,
    model: event.model ?? current.model,
    inputTokens: event.inputTokens ?? current.inputTokens,
    outputTokens: event.outputTokens ?? current.outputTokens,
  };
}

function receiptFromUsage(
  usage: AgentUsage,
  status: AgentReceipt["status"],
): AgentReceipt {
  return {
    credits: typeof usage.credits === "number" && Number.isFinite(usage.credits) ? usage.credits : undefined,
    model: usage.model,
    status,
  };
}

export function AgentProvider({ children }: { children: ReactNode }) {
  const [open, setOpenState] = useState(false);
  const openRef = useRef(false);
  const setOpen = useCallback((next: boolean) => {
    openRef.current = next;
    setOpenState(next);
  }, []);

  const [context, setContextState] = useState<AgentContext>({});
  const setContext = useCallback<AgentContextValue["setContext"]>((next) => {
    setContextState(next);
  }, []);

  const [messages, setMessagesState] = useState<AgentMessage[]>([]);
  const messagesRef = useRef<AgentMessage[]>([]);
  const commitMessages = useCallback(
    (update: (current: AgentMessage[]) => AgentMessage[]) => {
      const next = update(messagesRef.current);
      messagesRef.current = next;
      setMessagesState(next);
    },
    [],
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const sendingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);

  const [credits, setCredits] = useState(DEMO_CREDITS);
  const creditsRef = useRef(DEMO_CREDITS);
  const commitCredits = useCallback((next: number) => {
    const safe = Math.max(0, Math.round(next));
    creditsRef.current = safe;
    setCredits(safe);
  }, []);

  const [lastReceipt, setLastReceipt] = useState<AgentReceipt | null>(null);

  const openAgent = useCallback(() => setOpen(true), [setOpen]);
  const closeAgent = useCallback(() => setOpen(false), [setOpen]);
  const toggleAgent = useCallback(() => setOpen(!openRef.current), [setOpen]);

  // ⌘J / Ctrl+J opens everywhere; Esc closes the topmost layer only.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "j") {
        event.preventDefault();
        setOpen(true);
        return;
      }
      if (event.key !== "Escape" || !openRef.current || event.defaultPrevented) return;
      // If another modal dialog is open, it owns Escape.
      const modals = document.querySelectorAll<HTMLElement>(
        '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]',
      );
      for (const modal of modals) {
        if (!modal.closest("[data-agent-drawer]")) return;
      }
      setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setOpen]);

  const updateAssistant = useCallback(
    (id: string, patch: Partial<AgentMessage>) => {
      commitMessages((current) =>
        current.map((message) => (message.id === id ? { ...message, ...patch } : message)),
      );
    },
    [commitMessages],
  );

  const sendMessage = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || sendingRef.current) return;

      sendingRef.current = true;
      setIsStreaming(true);
      setLastReceipt(null);

      const userMessage: AgentMessage = {
        id: nextMessageId(),
        role: "user",
        content: text,
        status: "complete",
      };
      const assistantId = nextMessageId();
      const assistantMessage: AgentMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        status: "streaming",
      };

      const previous = messagesRef.current;
      const history = [...previous, userMessage];
      commitMessages(() => [...history, assistantMessage]);
      setStreamingMessageId(assistantId);

      // The gateway accepts at most 30 messages; keep the most recent turns
      // with the new user message last.
      const wireMessages: AgentWireMessage[] = history
        .filter(
          (message) =>
            message.role === "user" ||
            (message.role === "assistant" &&
              (message.status === "complete" || message.status === "stopped") &&
              message.content.trim().length > 0),
        )
        .map((message) => ({ role: message.role, content: message.content }))
        .slice(-30);

      const controller = new AbortController();
      abortRef.current = controller;

      let accumulated = "";
      let usage: AgentUsage = {};

      const applyUsage = (nextUsage: AgentUsage) => {
        usage = mergeUsage(usage, nextUsage);
        if (nextUsage.balance !== undefined) commitCredits(nextUsage.balance);
      };

      const settleCredits = () => {
        if (usage.balance === undefined && usage.credits !== undefined) {
          commitCredits(creditsRef.current - Math.max(0, usage.credits));
        }
      };

      let client: typeof import("@/features/agent/services/agent-client") | null = null;
      try {
        // The streaming transport is only needed once a message is sent;
        // keeping it out of the provider chunk trims every workspace route.
        client = await import("@/features/agent/services/agent-client");
        for await (const event of client.streamAgentChat({
          messages: wireMessages,
          context,
          signal: controller.signal,
        })) {
          if (event.type === "delta") {
            accumulated += event.text;
            updateAssistant(assistantId, { content: accumulated });
          } else if (event.type === "usage") {
            applyUsage(event);
          }
        }

        if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
        if (!accumulated.trim()) throw new client.AgentStreamError("empty");

        settleCredits();
        const receipt = receiptFromUsage(usage, "completed");
        setLastReceipt(receipt);
        updateAssistant(assistantId, {
          content: accumulated,
          status: "complete",
          receipt,
        });
      } catch (error) {
        if (controller.signal.aborted || client?.isAbortError(error)) {
          settleCredits();
          const receipt = receiptFromUsage(usage, "stopped");
          setLastReceipt(receipt);
          if (accumulated.trim()) {
            updateAssistant(assistantId, {
              content: accumulated,
              status: "stopped",
              receipt,
            });
          } else {
            commitMessages((current) => current.filter((message) => message.id !== assistantId));
          }
        } else {
          let failure: AgentFailure;
          if (client && error instanceof client.AgentStreamError) {
            if (error.balance !== undefined) commitCredits(error.balance);
            failure = describeAgentFailure(error.code, error.status);
          } else {
            failure = describeAgentFailure("unknown");
          }
          const receipt = receiptFromUsage(usage, "failed");
          setLastReceipt(receipt);
          updateAssistant(assistantId, {
            content: accumulated,
            status: "error",
            failure,
            receipt,
          });
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        sendingRef.current = false;
        setIsStreaming(false);
        setStreamingMessageId(null);
      }
    },
    [commitCredits, commitMessages, context, updateAssistant],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearThread = useCallback(() => {
    abortRef.current?.abort();
    commitMessages(() => []);
    setLastReceipt(null);
  }, [commitMessages]);

  const value = useMemo<AgentContextValue>(
    () => ({
      open,
      openAgent,
      closeAgent,
      toggleAgent,
      context,
      setContext,
      messages,
      isStreaming,
      streamingMessageId,
      sendMessage,
      stop,
      clearThread,
      credits,
      lastReceipt,
    }),
    [
      open,
      openAgent,
      closeAgent,
      toggleAgent,
      context,
      setContext,
      messages,
      isStreaming,
      streamingMessageId,
      sendMessage,
      stop,
      clearThread,
      credits,
      lastReceipt,
    ],
  );

  return <AgentContextStore.Provider value={value}>{children}</AgentContextStore.Provider>;
}

/** Full agent state; throws when a surface is rendered outside the shell. */
export function useAgent(): AgentContextValue {
  const value = useContext(AgentContextStore);
  if (!value) throw new Error("useAgent must be used inside AgentProvider");
  return value;
}

/** Safe variant for optional integrations such as Today context sync. */
export function useOptionalAgent(): AgentContextValue | null {
  return useContext(AgentContextStore);
}
