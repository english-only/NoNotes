import Link from "next/link";
import { WifiOff } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-card/50 text-muted-foreground">
        <WifiOff aria-hidden="true" className="size-5" />
      </div>
      <p className="text-xs font-medium tracking-caps text-primary uppercase">
        Offline
      </p>
      <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em]">
        This page is not cached.
      </h1>
      <p className="max-w-md text-sm leading-6 text-muted-foreground">
        The cached Manan shell is available. Reconnect to open your hosted
        workspace, notes and review queue.
      </p>
      <Link className={buttonVariants({ variant: "outline" })} href="/today">
        Back to Today
      </Link>
    </main>
  );
}
