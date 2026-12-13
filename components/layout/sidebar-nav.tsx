"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  isNavigationItemActive,
  navigationItems,
} from "@/components/layout/navigation";
import { cn } from "@/lib/utils";

function SidebarLink({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  collapsed: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        "group relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-[color,background-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar focus-visible:outline-none",
        collapsed && "justify-center px-0",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
      )}
    >
      {/* Active marker: a rule, not a colour change alone. */}
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary"
        />
      )}
      <Icon
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 transition-colors duration-150",
          active
            ? "text-primary"
            : "text-current/50 group-hover:text-current/70",
        )}
      />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

export function SidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const pathname = usePathname();
  const settings = navigationItems.find((item) => item.href === "/settings");
  const areas = navigationItems.filter((item) => item.href !== "/settings");

  return (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-1">
      <div className="space-y-0.5">
        {!collapsed && (
          <p className="px-3 pb-2 text-micro font-medium tracking-caps text-muted-foreground uppercase">
            Study
          </p>
        )}
        {areas.map((item) => (
          <SidebarLink
            key={item.href}
            {...item}
            collapsed={collapsed}
            active={isNavigationItemActive(pathname, item.href)}
          />
        ))}
      </div>

      {settings && (
        <div className="mt-auto space-y-0.5 pt-8">
          {!collapsed && (
            <p className="px-3 pb-2 text-micro font-medium tracking-caps text-muted-foreground uppercase">
              System
            </p>
          )}
          <SidebarLink
            {...settings}
            collapsed={collapsed}
            active={isNavigationItemActive(pathname, settings.href)}
          />
        </div>
      )}
    </nav>
  );
}
