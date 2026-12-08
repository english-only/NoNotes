import type { LucideIcon } from "lucide-react";
import {
  BarChart,
  BookOpen,
  Brain,
  LayoutDashboard,
  MessageSquare,
  Settings,
} from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export function isNavigationItemActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * PRD §7.2 hierarchy: Study leads. The core loop (Study, Courses) is
 * primary; Dashboard/Explain/Analytics are secondary; Settings is utility
 * (rendered apart from both). Ordering here drives desktop and mobile.
 */
export const primaryNavigationItems: NavigationItem[] = [
  { label: "Study", href: "/study", icon: Brain },
  { label: "Courses", href: "/courses", icon: BookOpen },
];

export const secondaryNavigationItems: NavigationItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  // §5.2 voice: jargon must not survive into primary nav — the technique
  // is named on the page itself; the destination says what it does.
  { label: "Explain", href: "/feynman", icon: MessageSquare },
  { label: "Analytics", href: "/analytics", icon: BarChart },
];

export const utilityNavigationItems: NavigationItem[] = [
  { label: "Settings", href: "/settings", icon: Settings },
];

/**
 * Flat list in display order — kept for call sites that render one list
 * (e.g. assertions that need every destination present).
 */
export const navigationItems: NavigationItem[] = [
  ...primaryNavigationItems,
  ...secondaryNavigationItems,
];
