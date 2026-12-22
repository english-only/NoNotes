"use client";

import { Search } from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";

const CommandPaletteDialog = lazy(() =>
  import("./command-palette-dialog").then((module) => ({
    default: module.CommandPaletteDialog,
  })),
);

/**
 * The command palette host (ADR-12, SPEC [6.3]).
 *
 * The trigger and the global shortcut live on the initial shell; the dialog
 * (and its repositories and search UI) is fetched on first open.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === "Escape" && open) {
        // Escape closes from anywhere, including the first frame before the
        // input has received focus. preventDefault tells the agent provider
        // that this topmost layer consumed Escape.
        event.preventDefault();
        setOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    // Restore focus only after a close, never on first mount.
    if (wasOpen.current) {
      triggerRef.current?.focus();
      wasOpen.current = false;
    }
  }, [open]);

  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <Button
        aria-controls={open ? "command-palette-dialog" : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open search"
        className="flex items-center gap-2 rounded-lg border border-border/40 bg-muted/20 px-2.5 py-1.5 text-sm text-muted-foreground transition-colors duration-(--motion-micro) hover:bg-muted/40 hover:text-foreground"
        onClick={() => setOpen(true)}
        ref={triggerRef}
        variant="ghost"
      >
        <Search aria-hidden="true" className="size-3.5" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded-md border border-border/40 bg-muted/30 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground sm:inline">
          ⌘&nbsp;K
        </kbd>
      </Button>
      {open ? (
        <Suspense fallback={null}>
          <CommandPaletteDialog onClose={close} />
        </Suspense>
      ) : null}
    </>
  );
}
