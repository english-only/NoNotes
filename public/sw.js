// Manan service worker — generated for build d-3sm6g2OIBMikYcoLIpW.
const BUILD_ID = "d-3sm6g2OIBMikYcoLIpW";
// The prefix is the cache namespace. Changing it retires every older cache on
// activate, so bump it whenever the shell or the identity assets change.
const CACHE_NAME = "manan-" + BUILD_ID;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  "/",
  "/_next/static/chunks/0-bld9s76n37z.js",
  "/_next/static/chunks/01v5tja_reszt.js",
  "/_next/static/chunks/02tps0wtg6l--.js",
  "/_next/static/chunks/02yjadw3vbasu.js",
  "/_next/static/chunks/04zpsqknn2fht.js",
  "/_next/static/chunks/05wlmki7q8l_y.js",
  "/_next/static/chunks/08_-p1z_ga7bc.js",
  "/_next/static/chunks/08o_k-4cvafb7.js",
  "/_next/static/chunks/08snrp6e1rbae.js",
  "/_next/static/chunks/09x7cbw5fgdg1.js",
  "/_next/static/chunks/0bo3wi5pdr5nz.js",
  "/_next/static/chunks/0clkwjzl55_lm.js",
  "/_next/static/chunks/0cz1d0mv5g_q7.js",
  "/_next/static/chunks/0dmcw_lbk432g.js",
  "/_next/static/chunks/0e85t-6brodhg.js",
  "/_next/static/chunks/0hxed5aixh_md.js",
  "/_next/static/chunks/0l_b92rzag28o.css",
  "/_next/static/chunks/0lv49cm5x9xmz.js",
  "/_next/static/chunks/0ozm4j79xyxi3.js",
  "/_next/static/chunks/0w24a4dx0bcwj.js",
  "/_next/static/chunks/0xwgggg0bwx37.js",
  "/_next/static/chunks/1034pmvzgk_s4.js",
  "/_next/static/chunks/1150cj6u933im.js",
  "/_next/static/chunks/12z8ut96jtndv.js",
  "/_next/static/chunks/13864hdujgf8-.js",
  "/_next/static/chunks/14f370q5qompg.js",
  "/_next/static/chunks/14wsrrmcoehrw.js",
  "/_next/static/chunks/158256bqueql1.js",
  "/_next/static/chunks/1a703c9_4il7o.js",
  "/_next/static/chunks/1azvcl0-b8tov.js",
  "/_next/static/chunks/1b47jcbswm5zy.js",
  "/_next/static/chunks/1dbup_g_kpkfo.js",
  "/_next/static/chunks/1e_mi405yfu8z.js",
  "/_next/static/chunks/1eb0p1fkxrbfq.js",
  "/_next/static/chunks/1gnl7v2z7pwqr.js",
  "/_next/static/chunks/1hal5wjmejcu3.js",
  "/_next/static/chunks/1iya7r1rpyh6t.js",
  "/_next/static/chunks/1jyhdelg_bboy.js",
  "/_next/static/chunks/1ki0dnnu9yseg.js",
  "/_next/static/chunks/1m2z31gom4fcf.js",
  "/_next/static/chunks/1q2vil7y0bs_-.js",
  "/_next/static/chunks/1qkytdst6s72u.js",
  "/_next/static/chunks/1tcpqczv7wmjz.js",
  "/_next/static/chunks/1w50ecxwn3yzn.js",
  "/_next/static/chunks/1wz0cmphz0u1x.js",
  "/_next/static/chunks/1y0e5r7bsbii1.js",
  "/_next/static/chunks/2009bv44cat2s.js",
  "/_next/static/chunks/218gt9fyc6rw_.js",
  "/_next/static/chunks/21amzoq6y0cid.js",
  "/_next/static/chunks/23e7mvzxl8p-2.js",
  "/_next/static/chunks/24rb87osrwdl2.js",
  "/_next/static/chunks/25l7g0-6obd94.js",
  "/_next/static/chunks/25p1wq4wl_juj.js",
  "/_next/static/chunks/27nasz8sckq7f.js",
  "/_next/static/chunks/27tihg268twlf.js",
  "/_next/static/chunks/29b251kthdl91.js",
  "/_next/static/chunks/29tqp--fy-o0o.js",
  "/_next/static/chunks/2ajnx5c8c204d.js",
  "/_next/static/chunks/2eus6_q0o8ba-.js",
  "/_next/static/chunks/2eyyezzttnebj.js",
  "/_next/static/chunks/2inx3mh2-cpge.js",
  "/_next/static/chunks/2ivzm-o69rqaw.css",
  "/_next/static/chunks/2kq6b35lsm3pz.js",
  "/_next/static/chunks/2lh2lfwisb3df.js",
  "/_next/static/chunks/2lrc5yb5nyw9b.js",
  "/_next/static/chunks/2p_9o_hcnxbth.js",
  "/_next/static/chunks/2qlp-efq0awjj.js",
  "/_next/static/chunks/2qmatezgovs3z.js",
  "/_next/static/chunks/2s61p6fjc8ec4.js",
  "/_next/static/chunks/2sxw27ptk7pfq.js",
  "/_next/static/chunks/2uq7tisuuc20y.js",
  "/_next/static/chunks/2uv1tsubth_it.js",
  "/_next/static/chunks/32m4_hnrp4jx_.js",
  "/_next/static/chunks/34luza2og0uma.js",
  "/_next/static/chunks/34x0oreluszjt.js",
  "/_next/static/chunks/38-8--l59m7xr.js",
  "/_next/static/chunks/3dkbqes1z62ve.js",
  "/_next/static/chunks/3foxjg4j9j8b7.js",
  "/_next/static/chunks/3g8m1pmms1iel.js",
  "/_next/static/chunks/3gacnmaqn9u4w.js",
  "/_next/static/chunks/3iq8-t2z7-0_n.js",
  "/_next/static/chunks/3j0xqa1079dgj.js",
  "/_next/static/chunks/3jg9mh12ld-gi.js",
  "/_next/static/chunks/3mox3vdbuy8u5.js",
  "/_next/static/chunks/3n3s_k8-d7g26.js",
  "/_next/static/chunks/3nv7pv2-s6i7f.js",
  "/_next/static/chunks/3pxgsqi4na1nc.js",
  "/_next/static/chunks/3q61k94zuli6-.js",
  "/_next/static/chunks/3qfmx77aj0i7j.js",
  "/_next/static/chunks/3qtm-8yilvzm-.js",
  "/_next/static/chunks/3rhwewsolffa8.js",
  "/_next/static/chunks/3snnyrj_q8tq9.js",
  "/_next/static/chunks/3sp6ul-u6_h-d.js",
  "/_next/static/chunks/3tcpgo_h4skku.js",
  "/_next/static/chunks/3xmx5xdq05jiy.js",
  "/_next/static/chunks/40ck3ok9ee4dx.js",
  "/_next/static/chunks/44dtcdjd7r_9_.js",
  "/_next/static/chunks/44jtpjj1z1yuc.js",
  "/_next/static/chunks/44q499bk59axk.js",
  "/_next/static/chunks/turbopack-077hmtqrhcoji.js",
  "/_next/static/d-3sm6g2OIBMikYcoLIpW/_buildManifest.js",
  "/_next/static/d-3sm6g2OIBMikYcoLIpW/_clientMiddlewareManifest.js",
  "/_next/static/d-3sm6g2OIBMikYcoLIpW/_ssgManifest.js",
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
