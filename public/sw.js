/* KivoEdit service worker.
   Privacy rule: NEVER cache API, auth, upload, render, signed URLs, or any
   private response. Only the public app shell + static assets are cached.
   Everything else is network-only / network-first. */
const VERSION = "kivoedit-pwa-v1";
const SHELL_CACHE = VERSION + "-shell";
const STATIC_CACHE = VERSION + "-static";
const SHELL = ["/offline.html", "/manifest.webmanifest", "/pwa-icon/192", "/pwa-icon/512", "/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isPrivate(url) {
  return (
    url.pathname.startsWith("/api/") ||
    url.pathname.includes("auth") ||
    url.pathname.includes("upload") ||
    url.pathname.includes("download") ||
    url.search.includes("signature") ||
    url.search.includes("token") ||
    url.search.includes("X-Amz-")
  );
}

function isStatic(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/pwa-icon/") ||
    /\.(?:css|js|woff2?|png|jpe?g|webp|svg|ico)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // uploads / mutations: network only
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // cross-origin: network only
  if (isPrivate(url)) return; // private: network only, never cached

  if (req.mode === "navigate") {
    // Network-first for pages; offline fallback only.
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match("/offline.html")) || Response.error();
      }),
    );
    return;
  }

  if (isStatic(url)) {
    // Stale-while-revalidate for public static assets.
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
  // All other GETs: network only.
});
