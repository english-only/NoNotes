// Manan service worker — generated for build ElruJ_UoP2Iu1d1Eor4zg.
const BUILD_ID = "ElruJ_UoP2Iu1d1Eor4zg";
// The prefix is the cache namespace. Changing it retires every older cache on
// activate, so bump it whenever the shell or the identity assets change.
const CACHE_NAME = "manan-" + BUILD_ID;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  "/",
  "/favicon.svg",
  "/help",
  "/icons/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-192.svg",
  "/icons/icon-512.png",
  "/icons/icon-512.svg",
  "/install",
  "/legal/acceptable-use",
  "/legal/ai",
  "/legal/privacy",
  "/legal/refunds",
  "/legal/terms",
  "/manifest.json",
  "/offline",
  "/pricing",
  "/subjects"
];

// Precache per URL, never all-or-nothing: cache.addAll rejects the whole
// install if a single entry 404s, which silently drops the registration and
// leaves the app with no worker at all. Vercel rewrites the generated chunk
// paths to /_next/static/immutable/..., so those entries 404 on the host while
// the shell routes stay valid; the runtime cache-first handler picks the chunks
// up on first use instead.
async function precache(cache, urls) {
  const results = await Promise.allSettled(
    urls.map((url) => cache.add(new Request(url, { cache: "reload" }))),
  );
  const failed = urls.filter((_, index) => results[index].status === "rejected");
  if (failed.length > 0) {
    console.warn(
      "[manan-sw] precache skipped " +
        failed.length +
        "/" +
        urls.length +
        " entries (first: " +
        failed[0] +
        ")",
    );
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => precache(cache, PRECACHE_URLS)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const old = keys.filter(
        (key) => key.startsWith("manan-") && key !== CACHE_NAME,
      );
      // Keep one previous generation so an open tab can still fetch its
      // chunks after an update; purge older generations.
      await Promise.all(old.slice(1).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

const PUBLIC_PAGE_PREFIXES = ["/pricing", "/subjects", "/legal/", "/help", "/install", "/offline"];

function isPublicMarketingPage(pathname) {
  return pathname === "/" || PUBLIC_PAGE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

async function navigation(request) {
  const url = new URL(request.url);
  // Hosted/authenticated workspace HTML and RSC are never cached (SPEC §16.7).
  if (!isPublicMarketingPage(url.pathname)) {
    try {
      return await fetch(request);
    } catch {
      return (await caches.match(OFFLINE_URL)) || Response.error();
    }
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request, { ignoreSearch: true });
    return cached || (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Next.js RSC payloads and API responses are always network-only.
  if (
    url.pathname.startsWith("/api/") ||
    url.searchParams.has("_rsc") ||
    request.headers.get("RSC") === "1"
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navigation(request));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.svg" ||
    request.destination === "font"
  ) {
    event.respondWith(cacheFirst(request));
  }
});
