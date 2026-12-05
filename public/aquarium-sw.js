const CACHE = "portfolio-aquarium-v1";
const OFFLINE = "/offline";
let lastRefresh = 0;

async function cacheOfflinePage() {
  const cache = await caches.open(CACHE);
  const response = await fetch(OFFLINE, { cache: "reload", redirect: "error" });
  if (!response.ok) throw new Error("Could not load the offline page");
  const version = response.headers.get("etag");
  const cached = await cache.match(OFFLINE);
  if (version && cached?.headers.get("etag") === version) return;
  const html = await response.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)];
  await cache.addAll([...new Set(assets.map((asset) => asset[1].replaceAll("&amp;", "&")))]);
  await cache.put(OFFLINE, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheOfflinePage().then(() => {
    lastRefresh = Date.now();
    return self.skipWaiting();
  }));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  if (event.data !== "refresh-offline-page" || Date.now() - lastRefresh < 30 * 60 * 1000) return;
  lastRefresh = Date.now();
  event.waitUntil(cacheOfflinePage().catch(() => { lastRefresh = 0; }));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(OFFLINE)) || Response.error();
    }));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.open(CACHE).then(async (cache) => {
      return (await cache.match(request.url)) || fetch(request);
    }));
  }
});
