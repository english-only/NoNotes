// NoNotes service worker — generated for build 38_ia8iPvZFlMAJ_08uMH.
const BUILD_ID = "38_ia8iPvZFlMAJ_08uMH";
const CACHE_NAME = "nonotes-" + BUILD_ID;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  "/",
  "/_next/static/38_ia8iPvZFlMAJ_08uMH/_buildManifest.js",
  "/_next/static/38_ia8iPvZFlMAJ_08uMH/_clientMiddlewareManifest.js",
  "/_next/static/38_ia8iPvZFlMAJ_08uMH/_ssgManifest.js",
  "/_next/static/chunks/0-5v9e-irmykv.js",
  "/_next/static/chunks/01ro_68ry80nv.js",
  "/_next/static/chunks/01typq8a9fxx_.js",
  "/_next/static/chunks/05lhat_aa1zx8.js",
  "/_next/static/chunks/06gzxvbc9uvo7.js",
  "/_next/static/chunks/0bn4m5se93p0k.js",
  "/_next/static/chunks/0crjf7taetbvj.js",
  "/_next/static/chunks/0cz1d0mv5g_q7.js",
  "/_next/static/chunks/0d3ns8o07ar5c.js",
  "/_next/static/chunks/0j5uszp4ob__c.js",
  "/_next/static/chunks/0m_ejer1hc8uo.js",
  "/_next/static/chunks/0mt8fnb9uq9-g.js",
  "/_next/static/chunks/0v1t5etb26j6o.js",
  "/_next/static/chunks/1-5mcpw913scy.js",
  "/_next/static/chunks/1-8peplw3gyu4.js",
  "/_next/static/chunks/16_x8o3p8jvgg.js",
  "/_next/static/chunks/17b_75vjntn-z.js",
  "/_next/static/chunks/1bcdkfyql2t1g.css",
  "/_next/static/chunks/1nwnc8p2yb5oa.js",
  "/_next/static/chunks/1q65umpfppoib.js",
  "/_next/static/chunks/1ujsuy2fk5i9a.js",
  "/_next/static/chunks/1w7ib3t2543q6.css",
  "/_next/static/chunks/203u98kcjh7or.js",
  "/_next/static/chunks/22fseii74-4xa.js",
  "/_next/static/chunks/276l-6c2mka2c.js",
  "/_next/static/chunks/2aqilbnyefvo9.js",
  "/_next/static/chunks/2cow29b_uvk0z.js",
  "/_next/static/chunks/2n5qeheznvl4u.js",
  "/_next/static/chunks/2w-obddsrkui9.js",
  "/_next/static/chunks/2wam465fnzdbr.js",
  "/_next/static/chunks/30p26b1ke4qrx.js",
  "/_next/static/chunks/375d12tjm0u4p.js",
  "/_next/static/chunks/3fsnr7ida8h5m.js",
  "/_next/static/chunks/3koyarw6rgz08.js",
  "/_next/static/chunks/3pv-xts8liloj.js",
  "/_next/static/chunks/3qzgxkv73hjty.js",
  "/_next/static/chunks/3tho_sc4tq6j8.js",
  "/_next/static/chunks/turbopack-3-ry682tkyiqk.js",
  "/_next/static/media/GeistMono_Variable-s.p.1t7tphccnfzmb.woff2",
  "/_next/static/media/Geist_Variable-s.p.20f3xrkj613ah.woff2",
  "/_next/static/media/SpaceGrotesk_Variable-s.p.092gko6h6levo.woff2",
  "/analytics",
  "/courses",
  "/dashboard",
  "/favicon.svg",
  "/feynman",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
  "/manifest.json",
  "/offline",
  "/settings",
  "/study"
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
        (key) => key.startsWith("nonotes-") && key !== CACHE_NAME,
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
