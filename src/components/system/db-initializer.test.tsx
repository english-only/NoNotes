// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const open = vi.fn(async () => {});
  const install = vi.fn();
  const getDatabase = vi.fn(() => ({ open }));
  const seed = vi.fn(async () => {});
  const persistent = vi.fn(async () => true);
  return {
    configured: false,
    open,
    install,
    getDatabase,
    seed,
    persistent,
  };
});

vi.mock("@/lib/auth/config", () => ({
  isSupabaseConfigured: () => mocks.configured,
}));
vi.mock("@/lib/database/manan/client", () => ({
  installDatabaseHandlers: mocks.install,
  getMananDatabase: mocks.getDatabase,
}));
vi.mock("@/lib/database/manan/repositories", () => ({
  requestPersistentStorage: mocks.persistent,
}));
vi.mock("@/lib/database/manan/seed", () => ({
  seedSyllabusVersions: mocks.seed,
}));

import { DbInitializer } from "./db-initializer";

beforeEach(() => {
  mocks.configured = false;
  mocks.open.mockClear();
  mocks.install.mockClear();
  mocks.getDatabase.mockClear();
  mocks.seed.mockClear();
  mocks.persistent.mockClear();
});

afterEach(() => {
  cleanup();
});

describe("DbInitializer", () => {
  it("opens, instruments and seeds Dexie in local/demo mode", async () => {
    render(<DbInitializer />);
    expect(mocks.install).toHaveBeenCalledTimes(1);
    expect(mocks.getDatabase).toHaveBeenCalledTimes(1);
    expect(mocks.open).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(mocks.seed).toHaveBeenCalledTimes(1));
    expect(mocks.persistent).toHaveBeenCalledTimes(1);
  });

  it("skips opening, instrumenting and seeding Dexie in hosted mode", async () => {
    mocks.configured = true;
    render(<DbInitializer />);
    await Promise.resolve();
    expect(mocks.install).not.toHaveBeenCalled();
    expect(mocks.getDatabase).not.toHaveBeenCalled();
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.seed).not.toHaveBeenCalled();
    expect(mocks.persistent).toHaveBeenCalledTimes(1);
  });
});
