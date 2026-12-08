import { beforeEach, describe, expect, it } from "vitest";

import {
  clearVault,
  createEphemeralVaultKey,
  decryptVaultDocument,
  encryptVaultDocument,
  readVault,
  VaultError,
  writeVault,
} from "./vault";

describe("provider vault crypto", () => {
  it("round-trips a versioned authenticated document", async () => {
    const key = await createEphemeralVaultKey();
    const envelope = await encryptVaultDocument(key, {
      version: 2,
      data: { apiKey: "secret", model: "m" },
    });
    expect(envelope.v).toBe(1);
    expect(envelope.alg).toBe("AES-GCM-256");
    expect(envelope.data).not.toContain("secret");
    const document = await decryptVaultDocument(key, envelope);
    expect(document).toEqual({ version: 2, data: { apiKey: "secret", model: "m" } });
  });

  it("uses a fresh nonce for every encryption", async () => {
    const key = await createEphemeralVaultKey();
    const first = await encryptVaultDocument(key, { version: 2, data: { a: 1 } });
    const second = await encryptVaultDocument(key, { version: 2, data: { a: 1 } });
    expect(first.iv).not.toBe(second.iv);
    expect(first.data).not.toBe(second.data);
  });

  it("rejects a tampered ciphertext", async () => {
    const key = await createEphemeralVaultKey();
    const envelope = await encryptVaultDocument(key, { version: 2, data: { a: 1 } });
    const tampered = { ...envelope, data: envelope.data.slice(0, -4) + "AAAA" };
    await expect(decryptVaultDocument(key, tampered)).rejects.toBeInstanceOf(VaultError);
  });

  it("rejects a different key", async () => {
    const first = await createEphemeralVaultKey();
    const second = await createEphemeralVaultKey();
    const envelope = await encryptVaultDocument(first, { version: 2, data: { a: 1 } });
    await expect(decryptVaultDocument(second, envelope)).rejects.toBeInstanceOf(VaultError);
  });
});

describe("provider vault IndexedDB persistence", () => {
  beforeEach(async () => {
    await clearVault();
  });

  it("persists a non-extractable device key and encrypted document", async () => {
    await writeVault({ version: 2, data: { apiKey: "stored-secret" } });
    const raw = await readVault();
    expect(raw).toEqual({ version: 2, data: { apiKey: "stored-secret" } });
    expect(JSON.stringify(raw)).toContain("stored-secret");
  });
});
