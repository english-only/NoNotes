// @vitest-environment jsdom
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { AgentPage } from "@/app/(workspace)/agent/_components/agent-page";
import { AgentProvider, useAgent, type AgentContext } from "./agent-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/agent",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

function stubMatchMedia() {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function Harness({ context }: { context?: AgentContext }) {
  const { setContext } = useAgent();
  useEffect(() => {
    if (context) setContext(context);
  }, [context, setContext]);
  return <AgentPage />;
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AgentPage", () => {
  it("explains the empty thread and offers suggestions and honest key paths", () => {
    render(
      <AgentProvider>
        <Harness context={{ course: "Biology", module: "Cells" }} />
      </AgentProvider>,
    );

    expect(screen.getByRole("heading", { name: /focused thread/i })).toBeInTheDocument();
    expect(screen.getByText("No thread yet.")).toBeInTheDocument();
    expect(screen.getByText("Biology · Cells")).toBeInTheDocument();

    for (const chip of ["Quiz me", "Explain", "Make cards", "Mark my answer"]) {
      expect(screen.getByRole("button", { name: chip })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /ai key settings/i })).toHaveAttribute(
      "href",
      "/settings#ai",
    );
    expect(screen.getByRole("link", { name: /billing & credits/i })).toHaveAttribute(
      "href",
      "/billing",
    );
    expect(screen.queryByText(/Manan said:/)).not.toBeInTheDocument();
  });

  it("lets a prompt suggestion populate the page composer", () => {
    render(
      <AgentProvider>
        <Harness context={{ course: "Biology", module: "Cells" }} />
      </AgentProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Quiz me" }));
    const textarea = screen.getByLabelText("Ask Manan a question") as HTMLTextAreaElement;
    expect(textarea.value).toBe("Quiz me on Biology · Cells.");
  });
});
