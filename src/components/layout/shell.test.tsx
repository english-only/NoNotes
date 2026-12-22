// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { AgentDrawer } from "@/features/agent/components/agent-drawer";
import { AgentProvider } from "@/features/agent/components/agent-provider";
import { AppShell, resolvePageTitle } from "@/components/layout/app-shell";
import { MobileTabBar } from "@/components/layout/mobile-navigation";
import {
  askNavigationItem,
  mobileBarItems,
  mobileMoreItems,
  navigationGroups,
  navigationItems,
  pinnedNavigationItem,
} from "@/components/layout/navigation";
import { SidebarNav } from "@/components/layout/sidebar-nav";

const routerMock = vi.hoisted(() => ({
  pathname: "/today",
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => routerMock.pathname,
  useRouter: () => routerMock,
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

function stubMatchMedia(mobile: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("max-width") ? mobile : false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function renderSidebar() {
  return render(
    <AgentProvider>
      <SidebarNav />
      <SidebarNavProbe />
    </AgentProvider>,
  );
}

function SidebarNavProbe() {
  return null;
}

beforeEach(() => {
  routerMock.pathname = "/today";
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("v2 navigation structure", () => {
  it("groups Study, Plan, Ask and Settings per SPEC §4.5", () => {
    expect(pinnedNavigationItem).toMatchObject({ label: "Today", href: "/today" });
    expect(navigationGroups.map((group) => group.label)).toEqual(["Study", "Plan"]);
    expect(navigationGroups[0].items.map((item) => item.label)).toEqual([
      "Courses",
      "Library",
      "Practice",
      "Exams",
    ]);
    expect(navigationGroups[1].items.map((item) => item.label)).toEqual([
      "Plan",
      "Insights",
    ]);
    expect(askNavigationItem).toMatchObject({
      label: "Ask Manan",
      href: "/agent",
      shortcut: "⌘J",
    });
    expect(navigationItems.map((item) => item.label)).toEqual([
      "Today",
      "Courses",
      "Library",
      "Practice",
      "Exams",
      "Plan",
      "Insights",
      "Ask Manan",
      "Settings",
    ]);
    expect(navigationItems.some((item) => item.href === "/tutor")).toBe(false);
  });

  it("keeps the mobile bar to Today, Courses, Ask centre, Practice, More", () => {
    expect(mobileBarItems.map((item) => item.label)).toEqual([
      "Today",
      "Courses",
      "Practice",
    ]);
    expect(mobileMoreItems.map((item) => item.label)).toEqual(
      expect.arrayContaining(["Library", "Exams", "Plan", "Insights", "Agent thread", "Settings", "Billing", "Account"]),
    );
  });
});

describe("SidebarNav", () => {
  it("renders the grouped rail, active Today and Ask Manan drawer trigger", () => {
    renderSidebar();
    const nav = screen.getByRole("navigation", { name: /main navigation/i });
    expect(within(nav).getByText("Study", { selector: "p" })).toBeInTheDocument();
    expect(within(nav).getByText("Plan", { selector: "p" })).toBeInTheDocument();
    expect(within(nav).getByText("Ask", { selector: "p" })).toBeInTheDocument();

    expect(within(nav).getByRole("link", { name: "Today" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Courses" })).toHaveAttribute("href", "/courses");
    expect(within(nav).getByRole("link", { name: "Library" })).toHaveAttribute("href", "/library");
    expect(within(nav).getByRole("link", { name: "Practice" })).toHaveAttribute("href", "/practice");
    expect(within(nav).getByRole("link", { name: "Exams" })).toHaveAttribute("href", "/exams");
    expect(within(nav).getByRole("link", { name: "Plan" })).toHaveAttribute("href", "/plan");
    expect(within(nav).getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/insights");
    expect(within(nav).getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(within(nav).getByRole("link", { name: /open focused thread/i })).toHaveAttribute(
      "href",
      "/agent",
    );
    expect(within(nav).getByRole("button", { name: /ask manan/i })).toHaveAttribute(
      "aria-controls",
      "agent-drawer",
    );
    expect(within(nav).queryByRole("link", { name: /tutor/i })).not.toBeInTheDocument();
  });

  it("marks nested course routes active", () => {
    routerMock.pathname = "/courses/biology";
    renderSidebar();
    expect(screen.getByRole("link", { name: "Courses" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Today" })).not.toHaveAttribute("aria-current");
  });
});

describe("AppShell", () => {
  it("shows honest hosted status, demo credits and account link instead of local-first copy", async () => {
    render(
      <AgentProvider>
        <AppShell>
          <h1>Content</h1>
        </AppShell>
      </AgentProvider>,
    );

    const status = screen.getByRole("region", { name: /workspace status/i });
    expect(within(status).getByText("Hosted in Sydney")).toBeInTheDocument();
    expect(within(status).getByText("Demo balance")).toBeInTheDocument();
    expect(within(status).getByText("2,000 credits")).toBeInTheDocument();
    expect(within(status).getByRole("link", { name: "Billing" })).toHaveAttribute(
      "href",
      "/billing",
    );
    expect(within(status).getByRole("link", { name: "Account" })).toHaveAttribute(
      "href",
      "/account",
    );
    expect(within(status).getByText(/local demo/i)).toBeInTheDocument();
    expect(screen.queryByText(/local-first workspace/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /ask manan \(⌘j\)/i }));
    expect(await screen.findByRole("complementary", { name: /ask manan/i })).toBeInTheDocument();
  });

  it("resolves page titles for the v2 routes", () => {
    expect(resolvePageTitle("/today")).toBe("Today");
    expect(resolvePageTitle("/agent")).toBe("Ask Manan");
    expect(resolvePageTitle("/billing")).toBe("Billing");
    expect(resolvePageTitle("/account")).toBe("Account");
    expect(resolvePageTitle("/courses/biology")).toBe("Courses");
    expect(resolvePageTitle("/review")).toBe("Review");
    expect(resolvePageTitle("/welcome")).toBe("Welcome");
  });

  it("updates the header title on /billing and /account", () => {
    routerMock.pathname = "/billing";
    const { rerender } = render(
      <AgentProvider>
        <AppShell>
          <p>Billing content</p>
        </AppShell>
      </AgentProvider>,
    );
    const header = screen.getByRole("banner");
    expect(within(header).getByText("Billing")).toBeInTheDocument();

    routerMock.pathname = "/account";
    rerender(
      <AgentProvider>
        <AppShell>
          <p>Account content</p>
        </AppShell>
      </AgentProvider>,
    );
    expect(within(screen.getByRole("banner")).getByText("Account")).toBeInTheDocument();
  });
});

describe("MobileTabBar", () => {
  it("orders Today, Courses, Ask centre, Practice, More and opens the drawer", async () => {
    stubMatchMedia(true);
    render(
      <AgentProvider>
        <MobileTabBar />
        <AgentDrawer />
      </AgentProvider>,
    );

    const nav = screen.getByRole("navigation", { name: /main navigation/i });
    const items = Array.from(nav.querySelectorAll("li")).map((item) =>
      item.textContent?.replace(/\s+/g, " ").trim(),
    );
    expect(items).toEqual(["Today", "Courses", "Ask", "Practice", "More"]);

    fireEvent.click(within(nav).getByRole("button", { name: "Ask Manan" }));
    const dialog = await screen.findByRole("dialog", { name: /ask manan/i });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    await waitFor(() => {
      expect(document.body.style.overflow).toBe("hidden");
    });
  });
});
