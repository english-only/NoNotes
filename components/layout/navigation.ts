import type { LucideIcon } from "lucide-react";
import {
  BarChart,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Library,
  MessageSquare,
  Pencil,
  Settings,
  Timer,
} from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

/**
 * One ordered list of the nine Manan areas (SPEC §6, D-05). The desktop rail
 * and the mobile bar both read this list, so the order cannot drift.
 *
 * Review is deliberately absent: it is a flow that opens from Today, a topic
 * or a due count, not a destination (SPEC [6.2]).
 */
export const navigationItems: NavigationItem[] = [
  { label: "Today", href: "/", icon: CalendarDays },
  { label: "Courses", href: "/courses", icon: BookOpen },
  { label: "Library", href: "/library", icon: Library },
  { label: "Practice", href: "/practice", icon: Pencil },
  { label: "Exams", href: "/exams", icon: Timer },
  { label: "Tutor", href: "/tutor", icon: MessageSquare },
  { label: "Plan", href: "/plan", icon: CalendarRange },
  { label: "Insights", href: "/insights", icon: BarChart },
  { label: "Settings", href: "/settings", icon: Settings },
];

/**
 * The four areas that keep a slot in the mobile bar. Settings, Library, Tutor,
 * Plan and Insights live under "More" (SPEC [5.10]).
 */
export const mobileBarItems: NavigationItem[] = navigationItems.filter((item) =>
  ["/", "/courses", "/practice", "/exams"].includes(item.href),
);

/**
 * Active state. `/` matches only itself; every other area also matches its
 * nested detail routes (`/courses/abc` keeps Courses active).
 */
export function isNavigationItemActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
