/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const config = {
    provider: "gemini" as const,
    model: "gemini-2.5-flash",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    displayName: "Google Gemini",
    rememberKey: false,
  };
  return {
    config,
    getAiConfig: vi.fn(() => config),
    saveAiConfig: vi.fn(() => config),
    getAiKey: vi.fn(async () => null as string | null),
    hasAiKeyCached: vi.fn(() => false),
    setAiKey: vi.fn(async () => {}),
    clearAiKey: vi.fn(),
    chat: vi.fn(async () => "OK"),
    describeAiError: vi.fn(() => "The provider did not answer."),
  };
});

vi.mock("@/lib/ai/manan-ai", () => ({
  DEFAULT_AI_CONFIG: mocks.config,
  getAiConfig: mocks.getAiConfig,
  saveAiConfig: mocks.saveAiConfig,
  getAiKey: mocks.getAiKey,
  hasAiKeyCached: mocks.hasAiKeyCached,
  setAiKey: mocks.setAiKey,
  clearAiKey: mocks.clearAiKey,
  chat: mocks.chat,
  describeAiError: mocks.describeAiError,
}));

import { AiSection } from "./ai-section";

describe("AiSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAiConfig.mockReturnValue(mocks.config);
    mocks.getAiKey.mockResolvedValue(null);
    mocks.hasAiKeyCached.mockReturnValue(false);
  });
  afterEach(() => {
    cleanup();
  });

  it("saves a key, clears the field and never renders the key again", async () => {
    const user = userEvent.setup();
    render(<AiSection />);

    const input = screen.getByLabelText("API key");
    await user.type(input, "sk-test-secret-123");
    await user.click(screen.getByRole("button", { name: "Save key" }));

    await waitFor(() =>
      expect(mocks.setAiKey).toHaveBeenCalledWith("sk-test-secret-123", false),
    );
    expect(input).toHaveValue("");
    expect(document.body.textContent).not.toContain("sk-test-secret-123");
    expect(screen.getAllByText("Key ready").length).toBeGreaterThan(0);

    mocks.getAiKey.mockResolvedValue("sk-test-secret-123");
    await user.click(screen.getByRole("button", { name: "Forget key" }));
    expect(mocks.clearAiKey).toHaveBeenCalled();
    await waitFor(() => expect(screen.getAllByText("No key").length).toBeGreaterThan(0));
  });

  it("shows the session-only default and a privacy statement", () => {
    render(<AiSection />);
    expect(screen.getByText(/Session-only by default/i)).toBeInTheDocument();
    expect(screen.getByText(/never written to the database/i)).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("warns about a remote http base URL", async () => {
    const user = userEvent.setup();
    render(<AiSection />);
    const baseUrl = screen.getByLabelText("Base URL");
    await user.clear(baseUrl);
    await user.type(baseUrl, "http://example.com/v1");
    expect(
      await screen.findByText(/sends the key without encryption/i),
    ).toBeInTheDocument();
  });

  it("states BYOK scope, daily caps and hosted-credit features honestly", () => {
    render(<AiSection />);
    expect(screen.getByText(/What a BYO key covers/i)).toBeInTheDocument();
    expect(
      screen.getByText(/basic chat\/explain \(up to 20 messages a day\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/single-item basic marking \(up to 5 a day\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/bulk generation, full papers, agent actions, plan suggestions/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/not passphrase-protected/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View hosted credits/i })).toHaveAttribute(
      "href",
      "/billing",
    );
  });

  it("tests the key with the basic_chat feature and hides connector-only presets", async () => {
    mocks.getAiKey.mockResolvedValue("sk-existing");
    mocks.hasAiKeyCached.mockReturnValue(true);
    const user = userEvent.setup();
    render(<AiSection />);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Test key/i })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: /Test key/i }));
    await waitFor(() =>
      expect(mocks.chat).toHaveBeenCalledWith(
        expect.objectContaining({ feature: "basic_chat" }),
      ),
    );

    await user.click(screen.getByRole("radio", { name: /OpenAI-compatible/i }));
    const service = await screen.findByLabelText("Service");
    const options = [...(service as HTMLSelectElement).options].map(
      (option) => option.textContent ?? "",
    );
    expect(options.join(" ")).not.toMatch(/Anthropic/i);
    expect(options.join(" ")).toMatch(/OpenRouter/);
  });
});
