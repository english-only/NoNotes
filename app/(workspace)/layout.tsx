"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

import { AgentProvider } from "@/components/agent/agent-provider";
import { DbInitializer } from "@/components/db-initializer";
import { AppShell } from "@/components/layout/app-shell";
import { ToastProvider } from "@/components/manan/toast";
import { OfflineOutboxSync } from "@/components/offline-outbox-sync";
import { WorkspacePreferences } from "@/components/workspace-preferences";

/**
 * The workspace shell. Navigation is never gated on an animation: the route
 * content swaps immediately, and each page owns its own entrance (MOT-04).
 */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <DbInitializer />
      <OfflineOutboxSync />
      <WorkspacePreferences />
      <ToastProvider>
        <AgentProvider>
          <AppShell>{children}</AppShell>
        </AgentProvider>
      </ToastProvider>
    </MotionConfig>
  );
}
