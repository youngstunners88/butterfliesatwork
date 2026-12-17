/* Butterflies @ Work — offline service worker.
 *
 * Goal: the public shop keeps working with no internet / no mobile data.
 *  - precache the app shell + key public pages + the offline fallback
 *  - cache-first for fingerprinted build assets, optimized images and owner photos
 *  - network-first for page navigations, falling back to cache, then /offline
 *  - NEVER cache /admin, /api, /keystatic or /pay (auth, PII, money) — those pass straight
 *    through to the network and are never stored in this private, per-browser cache.
 *
 * Cart state lives in localStorage (components/shop/CartProvider) and form submissions made
 * offline are queued by components/OutboxProvider, so neither needs the worker.
 */
const VERSION = "baw-v2";
const SHELL = `${VERSION}-shell`;
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;

// Public, non-sensitive routes worth having offline. /cart and /checkout are static shells
// (the basket is client-side), so they are safe to cache; /pay is NOT (per-order PII).
const PRECACHE_PAGES = [
  "/", "/shop", "/our-work", "/nails", "/nails/book", "/custom-orders",
  "/about-contact", "/cart", "/checkout", "/privacy", "/order",
];
const PRECACHE_SHELL = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

const PRIVATE = /^\/(admin|office|api|keystatic|pay|track)(\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      await Promise.allSettled(PRECACHE_SHELL.map((u) => shell.add(u)));
      const pages = await caches.open(PAGES);
      // Warm the catalogue shell so a first offline visit still has something to show.
      await Promise.allSettled(
        PRECACHE_PAGES.map(async (u) => {
          try {
            const res = await fetch(u, { cache: "reload", credentials: "same-origin" });
            if (res.ok && !PRIVATE.test(new URL(res.url).pathname)) await pages.put(u, res.clone());
          } catch {
            /* offline at install time is fine; runtime caching fills the gaps */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, PAGES, ASSETS]);
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") await cache.put(request, res.clone());
  return res;
}

async function navigation(request) {
  const url = new URL(request.url);
  // Private areas: never cache, never serve a stale copy. Straight to the network.
  if (PRIVATE.test(url.pathname)) return fetch(request);

  const pages = await caches.open(PAGES);
  try {
    // Network-first with a short leash so a flaky mobile connection doesn't hang the page.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok && res.type === "basic") await pages.put(request, res.clone());
    return res;
  } catch {
    const hit = (await pages.match(request)) || (await pages.match(url.pathname));
    if (hit) return hit;
    const offline = await caches.open(SHELL).then((c) => c.match("/offline"));
    return offline || new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // mutations (server actions, outbox) go to the network
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // third-party (Turnstile) untouched

  if (request.mode === "navigate") {
    event.respondWith(navigation(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, ASSETS));
    return;
  }
  if (url.pathname.startsWith("/_next/image") || url.pathname.startsWith("/images/")) {
    event.respondWith(cacheFirst(request, ASSETS));
    return;
  }
  if (url.pathname === "/manifest.webmanifest") {
    event.respondWith(cacheFirst(request, SHELL));
    return;
  }
  // Everything else (RSC prefetch, /api/track, fonts not under static): network, no cache.
});
