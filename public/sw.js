// Manan service worker — generated for build P2jzdnEvriVZ46KYbBfkP.
const BUILD_ID = "P2jzdnEvriVZ46KYbBfkP";
// The prefix is the cache namespace. Changing it retires every older cache on
// activate, so bump it whenever the shell or the identity assets change.
const CACHE_NAME = "manan-" + BUILD_ID;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  "/",
  "/_next/static/P2jzdnEvriVZ46KYbBfkP/_buildManifest.js",
  "/_next/static/P2jzdnEvriVZ46KYbBfkP/_clientMiddlewareManifest.js",
  "/_next/static/P2jzdnEvriVZ46KYbBfkP/_ssgManifest.js",
  "/_next/static/chunks/0-x00k9nppu03.js",
  "/_next/static/chunks/04h5k1qw9iu2z.js",
  "/_next/static/chunks/07rf8_12kxqfs.js",
  "/_next/static/chunks/08_-p1z_ga7bc.js",
  "/_next/static/chunks/08l95pk3bsn8e.js",
  "/_next/static/chunks/08o_k-4cvafb7.js",
  "/_next/static/chunks/0a9zlu-e1f5yi.js",
  "/_next/static/chunks/0cz1d0mv5g_q7.js",
  "/_next/static/chunks/0dsytku30wq7f.js",
  "/_next/static/chunks/0itx6ql1me88t.js",
  "/_next/static/chunks/0mktiynjfiyo3.js",
  "/_next/static/chunks/0n9i1wtvczskl.js",
  "/_next/static/chunks/0orxwmr5bnzsg.js",
  "/_next/static/chunks/0uu2avsp3m0rp.js",
  "/_next/static/chunks/0xk6nsjp9lehb.js",
  "/_next/static/chunks/0yutk1tk5qkn2.js",
  "/_next/static/chunks/1034pmvzgk_s4.js",
  "/_next/static/chunks/106zl6cwfqbqt.js",
  "/_next/static/chunks/10yj4mq75o92_.js",
  "/_next/static/chunks/12dcw62vuw-eo.js",
  "/_next/static/chunks/14i4dew27yv_l.js",
  "/_next/static/chunks/151op6424ygdg.js",
  "/_next/static/chunks/18aeensn44r0y.js",
  "/_next/static/chunks/1_y7bh8y60nl7.css",
  "/_next/static/chunks/1f2j9b6wj_pf2.js",
  "/_next/static/chunks/1o12p7s39h_q4.js",
  "/_next/static/chunks/1q6os8su9f44y.js",
  "/_next/static/chunks/1u6wb17makchp.js",
  "/_next/static/chunks/1w21hzto8a5-j.js",
  "/_next/static/chunks/1weotgrq5mw5d.js",
  "/_next/static/chunks/1xg3j4o4wzk9n.js",
  "/_next/static/chunks/21x-6vzym204r.js",
  "/_next/static/chunks/23e7mvzxl8p-2.js",
  "/_next/static/chunks/25p1wq4wl_juj.js",
  "/_next/static/chunks/268i3t82wwc2q.js",
  "/_next/static/chunks/26y6f5c9d005o.js",
  "/_next/static/chunks/27nasz8sckq7f.js",
  "/_next/static/chunks/29ps9t-3sgd9_.js",
  "/_next/static/chunks/2_xf99yxhp4od.js",
  "/_next/static/chunks/2addz2arqysc3.js",
  "/_next/static/chunks/2escfkgbcur2k.js",
  "/_next/static/chunks/2j4fglvrkqgtm.js",
  "/_next/static/chunks/2lbzp7_aw-v9p.js",
  "/_next/static/chunks/2qlp-efq0awjj.js",
  "/_next/static/chunks/2sxw27ptk7pfq.js",
  "/_next/static/chunks/2t5vld7-rctw8.js",
  "/_next/static/chunks/2tica34aae2kp.js",
  "/_next/static/chunks/2uv1tsubth_it.js",
  "/_next/static/chunks/2vy9tdsls6j8l.js",
  "/_next/static/chunks/2wybyyfu1q_k9.js",
  "/_next/static/chunks/31qljl3uphb7n.js",
  "/_next/static/chunks/32m4_hnrp4jx_.js",
  "/_next/static/chunks/34luza2og0uma.js",
  "/_next/static/chunks/38zxjgqdsmxor.js",
  "/_next/static/chunks/3ba593dtzi90a.css",
  "/_next/static/chunks/3dg4qmc5z2izl.js",
  "/_next/static/chunks/3dkbqes1z62ve.js",
  "/_next/static/chunks/3ew8ojs800mxx.js",
  "/_next/static/chunks/3j0xqa1079dgj.js",
  "/_next/static/chunks/3n3s_k8-d7g26.js",
  "/_next/static/chunks/3nv7pv2-s6i7f.js",
  "/_next/static/chunks/3pi32_ovk1-ud.js",
  "/_next/static/chunks/3q-nlh94_agn4.js",
  "/_next/static/chunks/3qfmx77aj0i7j.js",
  "/_next/static/chunks/3rhn0h6p7ihda.js",
  "/_next/static/chunks/3sp6ul-u6_h-d.js",
  "/_next/static/chunks/3vpy0chulwq2f.js",
  "/_next/static/chunks/3xcszjvr86wuw.js",
  "/_next/static/chunks/3yjaw2dusw610.js",
  "/_next/static/chunks/41gzlp2xnmgo2.js",
  "/_next/static/chunks/turbopack-077hmtqrhcoji.js",
  "/_next/static/media/Fraunces_Variable_latin-s.p.2inyn5dlf_z4p.woff2",
  "/_next/static/media/JetBrainsMono_Variable_latin-s.p.2rmhnsrc80fag.woff2",
  "/_next/static/media/PublicSans_Variable_latin-s.p.3l3rp4h9pmto-.woff2",
  "/_next/static/media/TiroDevanagariHindi_Wordmark-s.p.3zrlq-g6s2fyj.woff2",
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
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.svg"
  ) {
    event.respondWith(cacheFirst(request));
  }
});
