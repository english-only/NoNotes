import type { LucideIcon } from "lucide-react";
import {
  BarChart,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CreditCard,
  Library,
  MessageSquare,
  Pencil,
  Settings,
  Timer,
  UserRound,
} from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Optional keyboard hint rendered as a small kbd on the rail. */
  shortcut?: string;
};

export type NavigationGroup = {
  id: "study" | "plan";
  label: string;
  items: NavigationItem[];
};

/**
 * Workspace navigation (SPEC v2 §4.5). One ordered source of truth for the
 * desktop rail, the mobile bottom bar and the command palette.
 *
 * Today is pinned above the groups. Review is deliberately absent: it is a
 * flow that opens from Today, a topic or a due count, not a destination.
 */
export const pinnedNavigationItem: NavigationItem = {
  label: "Today",
  href: "/today",
  icon: CalendarDays,
};

export const navigationGroups: NavigationGroup[] = [
  {
    id: "study",
    label: "Study",
    items: [
      { label: "Courses", href: "/courses", icon: BookOpen },
      { label: "Library", href: "/library", icon: Library },
      { label: "Practice", href: "/practice", icon: Pencil },
      { label: "Exams", href: "/exams", icon: Timer },
    ],
  },
  {
    id: "plan",
    label: "Plan",
    items: [
      { label: "Plan", href: "/plan", icon: CalendarRange },
      { label: "Insights", href: "/insights", icon: BarChart },
    ],
  },
];

/**
 * Ask Manan is a destination (`/agent`) and an action: activating it opens the
 * persistent drawer. The rail renders a button for the action plus a small
 * link to the focused thread.
 */
export const askNavigationItem: NavigationItem = {
  label: "Ask Manan",
  href: "/agent",
  icon: MessageSquare,
  shortcut: "⌘J",
};

/** Focused-thread destination used by the small link and by "More". */
export const focusedThreadNavigationItem: NavigationItem = {
  label: "Agent thread",
  href: "/agent",
  icon: MessageSquare,
};

export const settingsNavigationItem: NavigationItem = {
  label: "Settings",
  href: "/settings",
  icon: Settings,
};

/** Every navigable area, used for titles and the command palette. */
export const navigationItems: NavigationItem[] = [
  pinnedNavigationItem,
  ...navigationGroups.flatMap((group) => group.items),
  askNavigationItem,
  settingsNavigationItem,
];

/** Mobile bottom bar: Today, Courses, Ask (centre), Practice, More. */
export const mobileBarItems: NavigationItem[] = [
  pinnedNavigationItem,
  navigationGroups[0].items[0], // Courses
  navigationGroups[0].items[2], // Practice
];

/** Everything that lives under "More" on small screens. */
export const mobileMoreItems: NavigationItem[] = [
  navigationGroups[0].items[1], // Library
  navigationGroups[0].items[3], // Exams
  ...navigationGroups[1].items, // Plan, Insights
  focusedThreadNavigationItem,
  settingsNavigationItem,
  { label: "Billing", href: "/billing", icon: CreditCard },
  { label: "Account", href: "/account", icon: UserRound },
];

/**
 * Active state. `/today` matches only itself; every other area also matches
 * its nested detail routes (`/courses/abc` keeps Courses active).
 */
export function isNavigationItemActive(pathname: string, href: string) {
  if (href === "/today") return pathname === "/today";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Human label for the shell header on the current route. */
export function navigationTitleFor(pathname: string): string | null {
  for (const item of navigationItems) {
    if (isNavigationItemActive(pathname, item.href)) return item.label;
  }
  return null;
}
