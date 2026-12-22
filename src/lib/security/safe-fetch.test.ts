import http from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  MAX_RESPONSE_BYTES,
  SafeFetchError,
  requestOnce,
} from "./safe-fetch";

let server: http.Server;
let port: number;

beforeAll(async () => {
  server = http.createServer((request, response) => {
    if (request.url === "/big") {
      response.writeHead(200, { "Content-Type": "text/html" });
      response.write("x".repeat(MAX_RESPONSE_BYTES));
      response.end("x");
      return;
    }
    if (request.url === "/gzip") {
      response.writeHead(200, {
        "Content-Type": "text/html",
        "Content-Encoding": "gzip",
      });
      response.end("compressed");
      return;
    }
    if (request.url === "/missing") {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("missing");
      return;
    }
    response.writeHead(200, { "Content-Type": "text/html" });
    response.end("<html><body>pinned</body></html>");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as { port: number }).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

const local = (path: string) =>
  new URL(`http://127.0.0.1:${port}${path}`);

const pinned = { address: "127.0.0.1", family: 4 as const };

describe("safe HTTP client", () => {
  it("fetches through the pinned lookup", async () => {
    const result = await requestOnce(local("/"), pinned);
    expect(result.status).toBe(200);
    expect(result.body).toContain("pinned");
  });

  it("returns non-2xx responses to the caller", async () => {
    const result = await requestOnce(local("/missing"), pinned);
    expect(result.status).toBe(404);
    expect(result.body).toBe("missing");
  });

  it("rejects compressed bodies instead of silently decompressing", async () => {
    await expect(requestOnce(local("/gzip"), pinned)).rejects.toMatchObject({
      name: "SafeFetchError",
      code: "content-type",
    } satisfies Partial<SafeFetchError>);
  });

  it("caps the response body at 2 MB", async () => {
    await expect(requestOnce(local("/big"), pinned)).rejects.toMatchObject({
      name: "SafeFetchError",
      code: "too-large",
    } satisfies Partial<SafeFetchError>);
  });
});
