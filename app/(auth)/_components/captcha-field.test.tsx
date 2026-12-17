/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CaptchaField } from "./captcha-field";

const TURNSTILE_SCRIPT_ID = "cloudflare-turnstile-script";

describe("CaptchaField", () => {
  let originalSiteKey: string | undefined;

  beforeEach(() => {
    originalSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    delete window.turnstile;
    document.getElementById(TURNSTILE_SCRIPT_ID)?.remove();
  });

  afterEach(() => {
    cleanup();
    if (originalSiteKey === undefined) {
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    } else {
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = originalSiteKey;
    }
    delete window.turnstile;
    document.getElementById(TURNSTILE_SCRIPT_ID)?.remove();
  });

  it("renders nothing when no site key is configured", () => {
    const onTokenChange = vi.fn();
    const { container } = render(<CaptchaField onTokenChange={onTokenChange} />);
    expect(container).toBeEmptyDOMElement();
    expect(onTokenChange).not.toHaveBeenCalled();
  });

  it("renders the widget through window.turnstile and relays tokens", async () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site-key-123";
    const captured: {
      options?: {
        sitekey: string;
        callback?: (token: string) => void;
        "expired-callback"?: () => void;
        "error-callback"?: () => void;
      };
    } = {};
    const remove = vi.fn();
    window.turnstile = {
      render: vi.fn((_container: HTMLElement, options) => {
        captured.options = options;
        return "widget-1";
      }),
      remove,
    };
    const onTokenChange = vi.fn();

    const { container, unmount } = render(<CaptchaField onTokenChange={onTokenChange} />);

    await waitFor(() => expect(window.turnstile?.render).toHaveBeenCalledTimes(1));
    const holder = container.querySelector("[data-sitekey='site-key-123']");
    expect(holder).not.toBeNull();
    expect(captured.options?.sitekey).toBe("site-key-123");

    act(() => {
      captured.options?.callback?.("captcha-token");
    });
    expect(onTokenChange).toHaveBeenLastCalledWith("captcha-token");

    act(() => {
      captured.options?.["expired-callback"]?.();
    });
    expect(onTokenChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole("status")).toHaveTextContent(/expired/i);

    act(() => {
      captured.options?.["error-callback"]?.();
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/human check failed/i);

    unmount();
    expect(remove).toHaveBeenCalledWith("widget-1");
  });

  it("shows an honest error and allows retry when the script fails to load", async () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site-key-123";
    const onTokenChange = vi.fn();
    render(<CaptchaField onTokenChange={onTokenChange} />);

    const script = await waitFor(() => {
      const element = document.getElementById(TURNSTILE_SCRIPT_ID);
      expect(element).not.toBeNull();
      return element as HTMLScriptElement;
    });
    expect(script.src).toBe(
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
    );

    fireEvent.error(script);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/couldn't load/i);
    expect(onTokenChange).not.toHaveBeenCalledWith(expect.any(String));

    fireEvent.click(screen.getByRole("button", { name: "Retry human check" }));
    await waitFor(() => {
      const retryScript = document.getElementById(TURNSTILE_SCRIPT_ID);
      expect(retryScript).not.toBeNull();
      expect(retryScript).not.toBe(script);
    });
    const retryScript = document.getElementById(TURNSTILE_SCRIPT_ID);
    expect(retryScript).not.toBeNull();
    fireEvent.error(retryScript as HTMLScriptElement);
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });
});
