// @vitest-environment jsdom
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import { AgentDrawer } from "./agent-drawer";
import { AgentProvider, useAgent, type AgentContext } from "./agent-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/today",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const encoder = new TextEncoder();

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

function sseResponse(frames: string[]): Response {
  return new Response(streamOf(frames), {
    status: 200,
    headers: { "content-type": "text/event-stream; charset=utf-8" },
  });
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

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

function Harness({ context }: { context?: AgentContext }) {
  const { openAgent, setContext, closeAgent } = useAgent();
  useEffect(() => {
    if (context) setContext(context);
  }, [context, setContext]);
  return (
    <>
      <button onClick={openAgent} type="button">
        Open agent
      </button>
      <button onClick={closeAgent} type="button">
        Close agent
      </button>
      <AgentDrawer />
    </>
  );
}

function renderDrawer(context?: AgentContext, mobile = false) {
  stubMatchMedia(mobile);
  return render(
    <AgentProvider>
      <Harness context={context} />
    </AgentProvider>,
  );
}

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Agent drawer", () => {
  it("opens with Ctrl+J and closes with Escape, keeping the context chip visible", async () => {
    renderDrawer({ course: "Biology", module: "Cells", card: "14" });
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "j", ctrlKey: true });
    const panel = await screen.findByRole("complementary", { name: /ask manan/i });
    expect(within(panel).getByText("Biology · Cells · Card 14")).toBeInTheDocument();
    expect(within(panel).getByText(/Esc closes/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    });
  });

  it("opens with Meta+J and with the trigger button", async () => {
    renderDrawer();
    fireEvent.keyDown(window, { key: "j", metaKey: true });
    expect(await screen.findByRole("complementary")).toBeInTheDocument();
    expect(screen.getByText("No material in context")).toBeInTheDocument();
  });

  it("does not close when another modal dialog is the topmost layer", async () => {
    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    expect(await screen.findByRole("complementary")).toBeInTheDocument();

    const otherDialog = document.createElement("div");
    otherDialog.setAttribute("role", "dialog");
    otherDialog.setAttribute("aria-modal", "true");
    document.body.appendChild(otherDialog);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("complementary")).toBeInTheDocument();

    otherDialog.remove();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    });
  });

  it("is a resizable desktop drawer by pointer keyboard controls (360–560)", async () => {
    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    const separator = await screen.findByRole("separator", { name: /resize agent drawer/i });
    expect(separator).toHaveAttribute("aria-valuenow", "400");

    fireEvent.keyDown(separator, { key: "ArrowLeft" });
    expect(separator).toHaveAttribute("aria-valuenow", "420");
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    expect(separator).toHaveAttribute("aria-valuenow", "380");
    fireEvent.keyDown(separator, { key: "End" });
    expect(separator).toHaveAttribute("aria-valuenow", "560");
    fireEvent.keyDown(separator, { key: "Home" });
    expect(separator).toHaveAttribute("aria-valuenow", "360");
  });

  it("is a modal bottom sheet on mobile with focus trap and Escape close", async () => {
    renderDrawer(undefined, true);
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    const dialog = await screen.findByRole("dialog", { name: /ask manan/i });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(document.body.style.overflow).not.toBe("hidden");
    });
  });

  it("traps Tab and Shift+Tab inside the mobile sheet", async () => {
    renderDrawer(undefined, true);
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    const dialog = await screen.findByRole("dialog", { name: /ask manan/i });
    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });

    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button, textarea, input, select, [tabindex]',
      ),
    ).filter((element) => element.tabIndex >= 0 && !element.hasAttribute("disabled"));
    expect(focusable.length).toBeGreaterThan(1);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(first).toHaveFocus();

    first.focus();
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();

    dialog.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(first).toHaveFocus();

    dialog.focus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });

  it("populates the composer from prompt chips", async () => {
    renderDrawer({ course: "Biology", module: "Cells" });
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    const textarea = (await screen.findByLabelText("Ask Manan a question")) as HTMLTextAreaElement;

    fireEvent.click(screen.getByRole("button", { name: "Explain" }));
    expect(textarea.value).toBe("Explain Biology · Cells in HSC terms.");
    fireEvent.click(screen.getByRole("button", { name: "Make cards" }));
    expect(textarea.value).toBe("Make cards from Biology · Cells.");
    fireEvent.click(screen.getByRole("button", { name: "Mark my answer" }));
    expect(textarea.value).toBe("Mark my answer on Biology · Cells: ");
  });

  it("streams a reply, shows a receipt and deducts credits from the demo balance", async () => {
    const fetchMock = vi.fn(async () =>
      sseResponse([
        'event: delta\ndata: {"type":"delta","text":"Cell "}\n\n',
        'event: delta\ndata: {"type":"delta","text":"theory."}\n\n',
        'event: usage\ndata: {"type":"usage","credits":10,"model":"deepseek-v4.1-flash","inputTokens":12,"outputTokens":4}\n\n',
        'event: done\ndata: {"type":"done","status":"completed"}\n\n',
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderDrawer({ course: "Biology", module: "Cells" });
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    const textarea = await screen.findByLabelText("Ask Manan a question");
    fireEvent.change(textarea, { target: { value: "Explain cell theory." } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Cell theory.")).toBeInTheDocument();
    expect(
      await screen.findByText(
        /Receipt · completed · 10 credits · deepseek-v4\.1-flash/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Demo balance: 1,990 credits/)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/ai/chat");
    expect(JSON.parse(String(init.body))).toEqual({
      action: "agentStep",
      messages: [{ role: "user", content: "Explain cell theory." }],
    });
  });

  it("stops a streaming reply with Stop and marks the partial text as stopped", async () => {
    let streamController: ReadableStreamDefaultController<Uint8Array> | null = null;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        streamController = controller;
        controller.enqueue(
          encoder.encode('event: delta\ndata: {"type":"delta","text":"Partial "}\n\n'),
        );
      },
    });
    const fetchMock = vi.fn(async () => {
      return new Response(stream, {
        status: 200,
        headers: { "content-type": "text/event-stream; charset=utf-8" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    fireEvent.change(await screen.findByLabelText("Ask Manan a question"), {
      target: { value: "Explain cells" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Partial")).toBeInTheDocument();
    const stopButton = await screen.findByRole("button", { name: /stop answering/i });
    act(() => {
      fireEvent.click(stopButton);
      try {
        streamController?.close();
      } catch {
        // Already closed/cancelled.
      }
    });

    expect(await screen.findByText("Stopped.")).toBeInTheDocument();
    expect(await screen.findByText(/Receipt · stopped/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("shows an honest no-key / provider-not-configured state with the material and question", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        { error: "Hosted AI is not configured.", code: "provider_not_configured" },
        503,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderDrawer({ course: "Biology", module: "Cells" });
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    fireEvent.change(await screen.findByLabelText("Ask Manan a question"), {
      target: { value: "What is osmosis?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(/hosted agent isn't configured yet/i)).toBeInTheDocument();
    expect(within(alert).getByText("Biology · Cells")).toBeInTheDocument();
    expect(within(alert).getByText("What is osmosis?")).toBeInTheDocument();
    expect(within(alert).getByText(/not sent to a model/i)).toBeInTheDocument();
    expect(within(alert).getByRole("link", { name: /add a key in settings/i })).toHaveAttribute(
      "href",
      "/settings#ai",
    );
    expect(screen.getAllByText("What is osmosis?").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Manan said:/)).not.toBeInTheDocument();
  });

  it("shows remaining balance and top-up/BYOK paths when credits are exhausted", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          error: "Not enough credits for this action.",
          code: "insufficient_credits",
          balance: 0,
        },
        402,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    fireEvent.change(await screen.findByLabelText("Ask Manan a question"), {
      target: { value: "Mark my answer" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("No credits left.")).toBeInTheDocument();
    expect(within(alert).getByText(/Remaining balance:/)).toBeInTheDocument();
    expect(within(alert).getByText(/0 credits/)).toBeInTheDocument();
    expect(within(alert).getByRole("link", { name: /top up in billing/i })).toHaveAttribute(
      "href",
      "/billing",
    );
    expect(within(alert).getByRole("link", { name: /add a key in settings/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("shows a sign-in state when the gateway answers 401", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ error: "Sign in to continue.", code: "unauthenticated" }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    fireEvent.change(await screen.findByLabelText("Ask Manan a question"), {
      target: { value: "Explain cells" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Sign in to ask Manan.")).toBeInTheDocument();
    expect(within(alert).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  });

  it("handles a missing gateway route gracefully", async () => {
    const fetchMock = vi.fn(async () => new Response("Not found", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Open agent" }));
    fireEvent.change(await screen.findByLabelText("Ask Manan a question"), {
      target: { value: "Explain cells" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(/not available yet/i)).toBeInTheDocument();
    expect(within(alert).getByText(/not sent to a model/i)).toBeInTheDocument();
  });
});
