"use client";

import type { ReactNode } from "react";

import { AgentProvider } from "@/features/agent/components/agent-provider";
import { DbInitializer } from "@/components/system/db-initializer";
import { AppShell } from "@/components/layout/app-shell";
import { ToastProvider } from "@/components/ui/toast";
import { OfflineOutboxSync } from "@/components/system/offline-outbox-sync";
import { WorkspacePreferences } from "@/components/system/workspace-preferences";

/**
 * The workspace shell. Navigation is never gated on an animation: the route
 * content swaps immediately, and each page owns its own entrance (MOT-04).
 */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <DbInitializer />
      <OfflineOutboxSync />
      <WorkspacePreferences />
      <ToastProvider>
        <AgentProvider>
          <AppShell>{children}</AppShell>
        </AgentProvider>
      </ToastProvider>
    </>
  );
}
