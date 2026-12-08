import Link from "next/link";
import { ArrowLeft, NotebookPen } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="app-backdrop flex min-h-dvh items-center justify-center px-4 py-16">
      <div className="glass-veiled w-full max-w-md rounded-2xl p-8 text-center">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
          <NotebookPen aria-hidden="true" className="size-5" />
        </div>
        <p className="mt-6 text-sm font-medium text-primary">404</p>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em]">
          This page is missing.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The link may be old, or the page may have moved. Your study data is
          still safe on this device.
        </p>
        <Link className={buttonVariants({ className: "mt-6" })} href="/dashboard">
          <ArrowLeft aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
