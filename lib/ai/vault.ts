/**
 * Provider-secret vault.
 *
 * The provider configuration (including API keys) is encrypted with AES-256-GCM
 * before it ever reaches IndexedDB. The AES key is a non-extractable WebCrypto
 * CryptoKey stored in a separate IndexedDB store. This protects keys at rest
 * against casual localStorage/IndexedDB dumps and backups; it does NOT protect
 * an unlocked page from same-origin XSS, which can ask the browser to decrypt.
 */

const DB_NAME = "nonotes-ai-vault";
const DB_VERSION = 1;
const KEY_STORE = "keys";
const SECRET_STORE = "secrets";
const DEVICE_KEY_ID = "device";
const CONFIG_ID = "provider-config";
const AAD = new TextEncoder().encode("nonotes-ai-vault:v1");
const ENVELOPE_VERSION = 1 as const;

export class VaultError extends Error {
  code: "unavailable" | "key-missing" | "corrupt";
  constructor(code: VaultError["code"], message: string) {
    super(message);
    this.name = "VaultError";
    this.code = code;
  }
}

export type VaultEnvelope = {
  v: typeof ENVELOPE_VERSION;
  alg: "AES-GCM-256";
  iv: string;
  data: string;
};

export type VaultDocument = {
  version: number;
  data: unknown;
};

function getIndexedDb(): IDBFactory {
  if (typeof indexedDB === "undefined") {
    throw new VaultError("unavailable", "This browser does not expose IndexedDB.");
  }
  return indexedDB;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = getIndexedDb().open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(KEY_STORE)) db.createObjectStore(KEY_STORE);
      if (!db.objectStoreNames.contains(SECRET_STORE)) db.createObjectStore(SECRET_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new VaultError("unavailable", "Could not open the provider vault."));
    request.onblocked = () =>
      reject(new VaultError("unavailable", "The provider vault is blocked by another tab."));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new VaultError("unavailable", "Provider vault access failed."));
  });
}

async function getDeviceKey(db: IDBDatabase): Promise<CryptoKey> {
  const existing = await requestToPromise<CryptoKey | undefined>(
    db.transaction(KEY_STORE, "readonly").objectStore(KEY_STORE).get(DEVICE_KEY_ID),
  );
  if (existing) return existing;

  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  await requestToPromise(
    db.transaction(KEY_STORE, "readwrite").objectStore(KEY_STORE).put(key, DEVICE_KEY_ID),
  );
  return key;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function encryptVaultDocument(
  key: CryptoKey,
  document: VaultDocument,
): Promise<VaultEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(document));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: AAD, tagLength: 128 },
    key,
    plaintext,
  );
  return {
    v: ENVELOPE_VERSION,
    alg: "AES-GCM-256",
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptVaultDocument(
  key: CryptoKey,
  envelope: VaultEnvelope,
): Promise<VaultDocument> {
  if (envelope.v !== ENVELOPE_VERSION || envelope.alg !== "AES-GCM-256") {
    throw new VaultError("corrupt", "Unsupported provider vault format.");
  }
  try {
    const plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: fromBase64(envelope.iv) as BufferSource,
        additionalData: AAD,
        tagLength: 128,
      },
      key,
      fromBase64(envelope.data) as BufferSource,
    );
    const parsed: unknown = JSON.parse(new TextDecoder().decode(plaintext));
    if (!parsed || typeof parsed !== "object") {
      throw new VaultError("corrupt", "Provider vault contents are invalid.");
    }
    return parsed as VaultDocument;
  } catch (error) {
    if (error instanceof VaultError) throw error;
    throw new VaultError("corrupt", "Provider vault could not be decrypted.");
  }
}

export async function readVault(): Promise<VaultDocument | null> {
  const db = await openDb();
  try {
    const key = await getDeviceKey(db);
    const envelope = await requestToPromise<VaultEnvelope | undefined>(
      db.transaction(SECRET_STORE, "readonly").objectStore(SECRET_STORE).get(CONFIG_ID),
    );
    if (!envelope) return null;
    return await decryptVaultDocument(key, envelope);
  } finally {
    db.close();
  }
}

let writeQueue: Promise<void> = Promise.resolve();

async function writeVaultNow(document: VaultDocument): Promise<void> {
  const db = await openDb();
  try {
    const key = await getDeviceKey(db);
    const envelope = await encryptVaultDocument(key, document);
    await requestToPromise(
      db.transaction(SECRET_STORE, "readwrite").objectStore(SECRET_STORE).put(envelope, CONFIG_ID),
    );
  } finally {
    db.close();
  }
}

/** Serialize writes so rapid key edits cannot land out of order. */
export function writeVault(document: VaultDocument): Promise<void> {
  const next = writeQueue.then(() => writeVaultNow(document));
  writeQueue = next.catch(() => {});
  return next;
}

export async function clearVault(): Promise<void> {
  await writeQueue.catch(() => {});
  const db = await openDb();
  try {
    await Promise.all([
      requestToPromise(db.transaction(KEY_STORE, "readwrite").objectStore(KEY_STORE).clear()),
      requestToPromise(db.transaction(SECRET_STORE, "readwrite").objectStore(SECRET_STORE).clear()),
    ]);
  } finally {
    db.close();
  }
}

/** Test helper: holds a CryptoKey so encryption can be tested without IDB. */
export async function createEphemeralVaultKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
}
