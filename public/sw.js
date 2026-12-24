// Manan service worker — generated for build 2AZcK7nhflY6pyjpcUNHP.
const BUILD_ID = "2AZcK7nhflY6pyjpcUNHP";
// The prefix is the cache namespace. Changing it retires every older cache on
// activate, so bump it whenever the shell or the identity assets change.
const CACHE_NAME = "manan-" + BUILD_ID;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  "/",
  "/_next/static/2AZcK7nhflY6pyjpcUNHP/_buildManifest.js",
  "/_next/static/2AZcK7nhflY6pyjpcUNHP/_clientMiddlewareManifest.js",
  "/_next/static/2AZcK7nhflY6pyjpcUNHP/_ssgManifest.js",
  "/_next/static/chunks/0-s5csvyq7-g5.js",
  "/_next/static/chunks/04_a1nbej6klr.js",
  "/_next/static/chunks/058d5ts56ion3.js",
  "/_next/static/chunks/05cl87wc1p-73.js",
  "/_next/static/chunks/06-126_3jds_4.js",
  "/_next/static/chunks/07piskwbo6oo3.css",
  "/_next/static/chunks/08o_k-4cvafb7.js",
  "/_next/static/chunks/09ga2catnak2d.js",
  "/_next/static/chunks/09rf4aa1j1kvy.js",
  "/_next/static/chunks/0_5fctrzwx4h4.js",
  "/_next/static/chunks/0cz1d0mv5g_q7.js",
  "/_next/static/chunks/0f8xkqrov01-l.js",
  "/_next/static/chunks/0gobbvx02u53e.js",
  "/_next/static/chunks/0hlu1zitj062w.js",
  "/_next/static/chunks/0hrr0huw3eqg3.js",
  "/_next/static/chunks/0ilkfi_n0ikt5.js",
  "/_next/static/chunks/0k6rcxlcyj2ww.js",
  "/_next/static/chunks/0mnd12atwt50r.js",
  "/_next/static/chunks/0npva_mpumo9x.js",
  "/_next/static/chunks/0pa1x8ma3nx3y.js",
  "/_next/static/chunks/0rywn25bw6915.js",
  "/_next/static/chunks/0syu6aes6fpib.js",
  "/_next/static/chunks/0ta2_e8ctzjoi.js",
  "/_next/static/chunks/0thoixmjzj_v3.js",
  "/_next/static/chunks/0wkfrqhs2mep0.js",
  "/_next/static/chunks/0x8ydv_8lkw94.js",
  "/_next/static/chunks/0xe_xnyt07trp.js",
  "/_next/static/chunks/0ybx8u8kkqd0z.js",
  "/_next/static/chunks/0ylz_5c6jf1jx.js",
  "/_next/static/chunks/0z-i618h9_68i.js",
  "/_next/static/chunks/1-5bsqok0foo2.js",
  "/_next/static/chunks/14n7po_uzmk_x.js",
  "/_next/static/chunks/17u5ouhn002-0.js",
  "/_next/static/chunks/18wn85binvg0k.js",
  "/_next/static/chunks/19a04hffqss4k.js",
  "/_next/static/chunks/19ce594kvsybc.css",
  "/_next/static/chunks/19d82dg7drebb.js",
  "/_next/static/chunks/1c-9chs7jmemk.js",
  "/_next/static/chunks/1c6s0zl_sjv8c.js",
  "/_next/static/chunks/1e7475mfd5ylu.js",
  "/_next/static/chunks/1ia8an6oltpb7.js",
  "/_next/static/chunks/1kpe-ozqp74pn.js",
  "/_next/static/chunks/1l9-s8t0yfd9t.js",
  "/_next/static/chunks/1l_ducd5e8uc9.js",
  "/_next/static/chunks/1o4pnmz6907wv.js",
  "/_next/static/chunks/1qn7itx-9z2kh.js",
  "/_next/static/chunks/1r0urpwnbzq07.js",
  "/_next/static/chunks/1r_gvxgdlxteh.js",
  "/_next/static/chunks/1rw010-mnmg6k.js",
  "/_next/static/chunks/1te0rw47f-ct-.js",
  "/_next/static/chunks/1ua2kfq9s-me6.js",
  "/_next/static/chunks/1v7j8beru77uj.js",
  "/_next/static/chunks/1w4h1_kiumd7-.js",
  "/_next/static/chunks/1yp-f7lmu8t6d.js",
  "/_next/static/chunks/1zkkkrpawebvn.js",
  "/_next/static/chunks/229ojg448ic5d.js",
  "/_next/static/chunks/23b0hegm95g8s.js",
  "/_next/static/chunks/24rx0faahvn0r.js",
  "/_next/static/chunks/25foc5vpyurv9.js",
  "/_next/static/chunks/25nfssie5_c37.js",
  "/_next/static/chunks/25ri7tidvwg-z.js",
  "/_next/static/chunks/26_y3ow_fen1_.js",
  "/_next/static/chunks/27vg6dsd1lu4c.js",
  "/_next/static/chunks/29i0x_v-rh-ps.js",
  "/_next/static/chunks/2bhxqiet06sma.js",
  "/_next/static/chunks/2bigou01p2729.js",
  "/_next/static/chunks/2bpyx5_4c96q9.js",
  "/_next/static/chunks/2c7fqfns8tiv2.js",
  "/_next/static/chunks/2g0lom9vft38m.js",
  "/_next/static/chunks/2hx2orqw2tm2w.js",
  "/_next/static/chunks/2hxjfsi8_mky5.js",
  "/_next/static/chunks/2i5h144upikst.js",
  "/_next/static/chunks/2i6x7rvrhn330.js",
  "/_next/static/chunks/2k9mcm4xlokbj.js",
  "/_next/static/chunks/2klrakotxerf6.css",
  "/_next/static/chunks/2lw7n838qrl_x.js",
  "/_next/static/chunks/2n_hwa19upkst.js",
  "/_next/static/chunks/2nc8xuba-ozf5.js",
  "/_next/static/chunks/2oee___ukywsy.js",
  "/_next/static/chunks/2ou59zgqnbhec.js",
  "/_next/static/chunks/2qlp-efq0awjj.js",
  "/_next/static/chunks/2rv5jvl35qh22.js",
  "/_next/static/chunks/2rzrfdsk1l1y1.js",
  "/_next/static/chunks/2wgxdhqbifstk.js",
  "/_next/static/chunks/2z32l9cp4mkm6.js",
  "/_next/static/chunks/2zaqhzr565n3k.js",
  "/_next/static/chunks/30agjf68n6-1x.js",
  "/_next/static/chunks/35emezcbiamur.js",
  "/_next/static/chunks/35teidpb78gdm.js",
  "/_next/static/chunks/3abpc3oh-r71g.js",
  "/_next/static/chunks/3anle-9kd0yzu.js",
  "/_next/static/chunks/3d7e_7cu-wua8.js",
  "/_next/static/chunks/3fb-bejtm1a8q.js",
  "/_next/static/chunks/3fnrylcm99nsv.js",
  "/_next/static/chunks/3g5xnmgcp8omu.js",
  "/_next/static/chunks/3j0xqa1079dgj.js",
  "/_next/static/chunks/3n9j-zvhpnskv.js",
  "/_next/static/chunks/3o6aobfttws9b.js",
  "/_next/static/chunks/3sbszg146dswx.js",
  "/_next/static/chunks/3wes1f4_8gf02.js",
  "/_next/static/chunks/3yhej4wc098pi.js",
  "/_next/static/chunks/3zt_16xndew4w.js",
  "/_next/static/chunks/41r7rjayvuyfv.js",
  "/_next/static/chunks/turbopack-077hmtqrhcoji.js",
  "/_next/static/media/Figtree_Variable_latin-s.p.08sr_7r2rzxl4.woff2",
  "/_next/static/media/JetBrainsMono_Variable_latin-s.2rmhnsrc80fag.woff2",
  "/_next/static/media/TiroDevanagariHindi_Wordmark-s.3zrlq-g6s2fyj.woff2",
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
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.svg"
  ) {
    event.respondWith(cacheFirst(request));
  }
});
