import { describe, expect, it } from "vitest";

import {
  isPublicAddress,
  normalizeHostname,
  pinnedLookup,
  PrivateAddressError,
  resolvePublicHost,
} from "./ip";

describe("SSRF address classification", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "198.18.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fc00::1",
    "fe80::1",
    "ff02::1",
    "2001:db8::1",
    "2002::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
  ])("rejects non-public address %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"])(
    "accepts public address %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    },
  );

  it("normalizes brackets, case and a trailing dot", () => {
    expect(normalizeHostname("[::1]")).toBe("::1");
    expect(normalizeHostname("EXAMPLE.COM.")).toBe("example.com");
  });

  it("rejects loopback DNS results (all addresses are checked)", async () => {
    await expect(resolvePublicHost("localhost")).rejects.toBeInstanceOf(
      PrivateAddressError,
    );
  });

  it("accepts a public IP literal and pins it", () => {
    return resolvePublicHost("1.1.1.1").then((resolution) => {
      expect(resolution).toEqual({
        hostname: "1.1.1.1",
        address: "1.1.1.1",
        family: 4,
      });
      const lookup = pinnedLookup(resolution);
      lookup(
        "example.com",
        (_err: Error | null, address: string, family: number) => {
          expect(address).toBe("1.1.1.1");
          expect(family).toBe(4);
        },
      );
    });
  });
});
