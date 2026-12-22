import { BlockList, isIP } from "node:net";
import { lookup } from "node:dns/promises";

/** Error for a hostname/address that must never be fetched. */
export class PrivateAddressError extends Error {
  constructor(message = "Destination is not a public address.") {
    super(message);
    this.name = "PrivateAddressError";
  }
}

// Separate lists: a mixed-family BlockList treats IPv4 addresses as their
// IPv4-mapped IPv6 form, so ::ffff:0:0/96 would accidentally block every IPv4.
const blocked4 = new BlockList();
const blocked6 = new BlockList();

// IPv4: unspecified, private, loopback, link-local, CGNAT, documentation,
// benchmark, multicast, reserved, broadcast.
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked4.addSubnet(net, prefix, "ipv4");
}
blocked4.addAddress("255.255.255.255", "ipv4");

// IPv6: unspecified, loopback, mapped, NAT64, discard, documentation,
// ORCHID, 6to4, Teredo, ULA, link-local, multicast.
for (const [net, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["::ffff:0:0", 96],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001:db8::", 32],
  ["2001:10::", 28],
  ["2001::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked6.addSubnet(net, prefix, "ipv6");
}

/** Lowercase, remove brackets and a single trailing dot. */
export function normalizeHostname(raw: string): string {
  return raw.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
}

/** True only for a globally routable IP literal. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked4.check(address, "ipv4");
  if (family === 6) return !blocked6.check(address, "ipv6");
  return false;
}

export type PublicResolution = {
  hostname: string;
  address: string;
  family: 4 | 6;
};

/**
 * Resolve every A/AAAA record and require all of them to be public. Returning
 * one address for the caller to pin in the actual connection is deliberate:
 * validating a hostname and then letting a separate connection re-resolve it
 * is a DNS-rebinding hole.
 */
export async function resolvePublicHost(rawHost: string): Promise<PublicResolution> {
  const hostname = normalizeHostname(rawHost);
  if (!hostname) throw new PrivateAddressError("Empty hostname.");

  const literalFamily = isIP(hostname);
  if (literalFamily) {
    if (!isPublicAddress(hostname)) throw new PrivateAddressError();
    return {
      hostname,
      address: hostname,
      family: literalFamily as 4 | 6,
    };
  }

  let addresses: { address: string; family: number }[];
  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new PrivateAddressError("Host could not be resolved.");
  }
  if (addresses.length === 0) {
    throw new PrivateAddressError("Host resolved to no addresses.");
  }
  for (const entry of addresses) {
    if (!isPublicAddress(entry.address)) {
      throw new PrivateAddressError("Host resolves to a non-public address.");
    }
  }

  return {
    hostname,
    address: addresses[0].address,
    family: addresses[0].family as 4 | 6,
  };
}

/**
 * A Node `lookup` callback that always returns the already-validated address.
 * Pass this to `http(s).request` so the connection cannot re-resolve.
 */
export function pinnedLookup(resolution: PublicResolution) {
  return (
    _hostname: string,
    options: { all?: boolean } | ((err: Error | null, address: string, family: number) => void),
    callback?: (err: Error | null, address: string, family: number) => void,
  ) => {
    const done =
      typeof options === "function" ? options : callback;
    if (!done) return;
    done(null, resolution.address, resolution.family);
  };
}
