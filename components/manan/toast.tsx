"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";
import { EXIT, SHORT } from "@/lib/motion";

type Tone = "info" | "success" | "warning";

type Toast = {
  id: number;
  title: string;
  description?: string;
  tone: Tone;
};

type ToastContextValue = {
  push: (toast: { title: string; description?: string; tone?: Tone }) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (toast: { title: string; description?: string; tone?: Tone }) => {
      const id = nextId++;
      setToasts((current) => [...current.slice(-2), { id, tone: "info", ...toast }]);
      window.setTimeout(() => remove(id), 4200);
    },
    [remove],
  );

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[80] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const Icon =
              toast.tone === "success"
                ? CheckCircle2
                : toast.tone === "warning"
                  ? TriangleAlert
                  : Info;
            return (
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="glass-overlay pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl px-4 py-3"
                exit={{ opacity: 0, y: -6, transition: EXIT }}
                initial={{ opacity: 0, y: 10 }}
                key={toast.id}
                role="status"
                transition={SHORT}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    toast.tone === "success"
                      ? "text-success"
                      : toast.tone === "warning"
                        ? "text-warning"
                        : "text-primary",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{toast.title}</p>
                  {toast.description ? (
                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                      {toast.description}
                    </p>
                  ) : null}
                </div>
                <button
                  aria-label="Dismiss"
                  className="rounded p-1 text-muted-foreground transition-colors duration-(--motion-micro) hover:text-foreground"
                  onClick={() => remove(toast.id)}
                  type="button"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext) ?? { push: () => {} };
}
