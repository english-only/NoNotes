"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare } from "lucide-react";

import { useAgent } from "@/features/agent/components/agent-provider";
import {
  askNavigationItem,
  isNavigationItemActive,
  navigationGroups,
  pinnedNavigationItem,
  settingsNavigationItem,
  type NavigationItem,
} from "@/components/layout/navigation";
import { cn } from "@/utils/cn";

function SidebarLink({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
  shortcut,
}: {
  href: string;
  label: string;
  icon: NavigationItem["icon"];
  active: boolean;
  collapsed: boolean;
  shortcut?: string;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        "group relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-[color,background-color,box-shadow] duration-(--motion-micro) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar focus-visible:outline-none",
        collapsed && "justify-center px-0",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
      )}
      href={href}
      title={collapsed ? label : undefined}
    >
      {/* Active marker: a rule, not a colour change alone. */}
      {active ? (
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary"
        />
      ) : null}
      <Icon
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 transition-colors duration-(--motion-micro)",
          active ? "text-primary" : "text-current/50 group-hover:text-current/70",
        )}
        strokeWidth={1.5}
      />
      {!collapsed ? <span className="min-w-0 flex-1 truncate">{label}</span> : null}
      {!collapsed && shortcut ? (
        <kbd className="shrink-0 rounded border border-border/50 bg-background/50 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground">
          {shortcut}
        </kbd>
      ) : null}
    </Link>
  );
}

function GroupLabel({ children }: { children: string }) {
  return (
    <p className="px-3 pb-1.5 text-micro font-medium tracking-caps text-muted-foreground uppercase">
      {children}
    </p>
  );
}

export function SidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const pathname = usePathname();
  const { openAgent, open } = useAgent();

  return (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-4 overflow-y-auto">
      <div className="space-y-0.5">
        <SidebarLink
          {...pinnedNavigationItem}
          active={isNavigationItemActive(pathname, pinnedNavigationItem.href)}
          collapsed={collapsed}
        />
      </div>

      {navigationGroups.map((group) => (
        <div className="space-y-0.5" key={group.id}>
          {!collapsed ? <GroupLabel>{group.label}</GroupLabel> : null}
          {group.items.map((item) => (
            <SidebarLink
              active={isNavigationItemActive(pathname, item.href)}
              collapsed={collapsed}
              key={item.href}
              {...item}
            />
          ))}
        </div>
      ))}

      <div className="space-y-0.5">
        {!collapsed ? <GroupLabel>Ask</GroupLabel> : null}
        <button
          aria-controls="agent-drawer"
          aria-expanded={open}
          aria-label={collapsed ? askNavigationItem.label : undefined}
          className={cn(
            "group relative flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-[color,background-color,box-shadow] duration-(--motion-micro) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar focus-visible:outline-none",
            collapsed && "justify-center px-0",
            open
              ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
              : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
          )}
          onClick={openAgent}
          title={collapsed ? `${askNavigationItem.label} (${askNavigationItem.shortcut})` : undefined}
          type="button"
        >
          <MessageSquare
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 transition-colors duration-(--motion-micro)",
              open ? "text-primary" : "text-current/50 group-hover:text-current/70",
            )}
            strokeWidth={1.5}
          />
          {!collapsed ? (
            <span className="min-w-0 flex-1 truncate">{askNavigationItem.label}</span>
          ) : null}
          {!collapsed && askNavigationItem.shortcut ? (
            <kbd className="shrink-0 rounded border border-border/50 bg-background/50 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground">
              {askNavigationItem.shortcut}
            </kbd>
          ) : null}
        </button>
        {!collapsed ? (
          <Link
            aria-current={isNavigationItemActive(pathname, "/agent") ? "page" : undefined}
            className={cn(
              "ml-9 inline-flex min-h-8 items-center rounded-md px-2 text-2xs transition-colors duration-(--motion-micro) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              isNavigationItemActive(pathname, "/agent")
                ? "font-medium text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
            href="/agent"
          >
            Open focused thread
          </Link>
        ) : null}
      </div>

      <div className="mt-auto space-y-0.5 pt-4">
        <SidebarLink
          {...settingsNavigationItem}
          active={isNavigationItemActive(pathname, settingsNavigationItem.href)}
          collapsed={collapsed}
        />
      </div>
    </nav>
  );
}
