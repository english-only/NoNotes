// Manan service worker — generated for build b_9g6fU7k5JllpgFkUMia.
const BUILD_ID = "b_9g6fU7k5JllpgFkUMia";
// The prefix is the cache namespace. Changing it retires every older cache on
// activate, so bump it whenever the shell or the identity assets change.
const CACHE_NAME = "manan-" + BUILD_ID;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  "/",
  "/_next/static/b_9g6fU7k5JllpgFkUMia/_buildManifest.js",
  "/_next/static/b_9g6fU7k5JllpgFkUMia/_clientMiddlewareManifest.js",
  "/_next/static/b_9g6fU7k5JllpgFkUMia/_ssgManifest.js",
  "/_next/static/chunks/0-5v9e-irmykv.js",
  "/_next/static/chunks/01typq8a9fxx_.js",
  "/_next/static/chunks/06gzxvbc9uvo7.js",
  "/_next/static/chunks/0_h689_psb4bx.js",
  "/_next/static/chunks/0crjf7taetbvj.js",
  "/_next/static/chunks/0cz1d0mv5g_q7.js",
  "/_next/static/chunks/0d3ns8o07ar5c.js",
  "/_next/static/chunks/0j5uszp4ob__c.js",
  "/_next/static/chunks/0mt8fnb9uq9-g.js",
  "/_next/static/chunks/0n-k5kol8r1l6.js",
  "/_next/static/chunks/0zi14ouw1dt8a.js",
  "/_next/static/chunks/1b-ev56x-h63p.js",
  "/_next/static/chunks/1gsr-9th24xv8.js",
  "/_next/static/chunks/1o9qmrklbh1vr.js",
  "/_next/static/chunks/1s-dmnk-j9v4-.js",
  "/_next/static/chunks/1s20anqu6osot.js",
  "/_next/static/chunks/1z6uad5pu5myk.js",
  "/_next/static/chunks/23e7mvzxl8p-2.js",
  "/_next/static/chunks/2d8209xt76s-4.js",
  "/_next/static/chunks/2izyi4o4ibx0z.js",
  "/_next/static/chunks/30p26b1ke4qrx.js",
  "/_next/static/chunks/34-372cy-q6mz.css",
  "/_next/static/chunks/38066m-uxivbg.js",
  "/_next/static/chunks/3koyarw6rgz08.js",
  "/_next/static/chunks/3m-40fi0u9i16.js",
  "/_next/static/chunks/3pv-xts8liloj.js",
  "/_next/static/chunks/3tdrpeal0dml2.js",
  "/_next/static/chunks/3ylg17n1r-1lp.js",
  "/_next/static/chunks/turbopack-3-ry682tkyiqk.js",
  "/_next/static/media/Fraunces_Variable_latin-s.p.2inyn5dlf_z4p.woff2",
  "/_next/static/media/JetBrainsMono_Variable_latin-s.p.2rmhnsrc80fag.woff2",
  "/_next/static/media/PublicSans_Variable_latin-s.p.3l3rp4h9pmto-.woff2",
  "/_next/static/media/TiroDevanagariHindi_Wordmark-s.p.3zrlq-g6s2fyj.woff2",
  "/courses",
  "/exams",
  "/favicon.svg",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
  "/insights",
  "/library",
  "/manifest.json",
  "/offline",
  "/plan",
  "/practice",
  "/settings",
  "/tutor"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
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

async function navigation(request, event) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) {
    // Refresh in the background; never block the launch on the network.
    event.waitUntil(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }
        })
        .catch(() => {}),
    );
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(OFFLINE_URL)) || Response.error();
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
    event.respondWith(navigation(request, event));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.svg"
  ) {
    event.respondWith(cacheFirst(request));
  }
});
