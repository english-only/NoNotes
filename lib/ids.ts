/**
 * Identifier helpers. Every row uses a UUID string (DATA_MODEL.md §1.2), so
 * two devices can create rows offline without colliding.
 *
 * UUIDv7 is built here rather than taken from `crypto.randomUUID`, which
 * returns v4 and does not sort by time. The first 48 bits are the millisecond
 * timestamp, so ids sort in creation order; a 12-bit counter keeps ids unique
 * and ordered inside one millisecond.
 */

import { systemClock, type Clock } from "./clock";

const HEX = "0123456789abcdef";

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
    return bytes;
  }
  for (let index = 0; index < length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += HEX[byte >> 4] + HEX[byte & 0x0f];
  }
  return out;
}

let lastMs = -1;
let counter = 0;

/** A time-ordered UUID (version 7). */
export function newId(clock: Clock = systemClock): string {
  const now = Math.max(0, Math.floor(clock()));

  if (now === lastMs) {
    counter = (counter + 1) & 0x0fff;
  } else {
    lastMs = now;
    counter = 0;
  }

  const timeHex = now.toString(16).padStart(12, "0").slice(-12);
  const counterHex = counter.toString(16).padStart(3, "0");
  const random = randomBytes(8);

  // Variant: the two most significant bits are 10, as RFC 9562 requires.
  random[0] = 0x80 | (random[0] & 0x3f);

  const randomHex = bytesToHex(random);

  return [
    timeHex.slice(0, 8),
    timeHex.slice(8, 12),
    "7" + counterHex,
    randomHex.slice(0, 4),
    randomHex.slice(4, 16),
  ].join("-");
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/** The timestamp encoded in a v7 id, or `null` for another version. */
export function timeOfId(id: string): number | null {
  if (!isId(id) || id[14] !== "7") return null;
  return Number.parseInt(id.slice(0, 8) + id.slice(9, 13), 16);
}

/** A composite id for a row that is unique by two fields. */
export function compositeId(...parts: (string | number)[]): string {
  return parts.map(String).join(":");
}
