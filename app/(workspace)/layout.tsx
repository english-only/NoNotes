"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";

import { DbInitializer } from "@/components/db-initializer";
import { AppShell } from "@/components/layout/app-shell";
import { fadeUp, SHORT, motionForPreference } from "@/lib/motion";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <>
      <DbInitializer />
      <AppShell>
        <MotionConfig reducedMotion="user">
          <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pathname}
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={motionForPreference(SHORT)}
          >
            {children}
            </motion.div>
          </AnimatePresence>
        </MotionConfig>
      </AppShell>
    </>
  );
}