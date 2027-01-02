// @offline/cache — generated for docs/ by bundle.mjs; scoped per repository.
// The first install succeeds only after the entire game and icons are cached.
const scope = self.registration.scope;
const prefix = "ananta-offline:" + scope + ":";
const cacheName = prefix + "__ANANTA_CACHE_VERSION__";
const local = (path) => new URL(path, scope).href;
const shell = local("index.html");
const assets = [
  "manifest.webmanifest", "branding/favicon.svg", "branding/favicon-32.png",
  "branding/apple-touch-icon.png", "branding/icon-192.png",
  "branding/icon-512.png", "branding/share-card.jpg",
].map(local);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll([shell, ...assets].map(url => new Request(url, { cache: "reload" })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Never delete cache entries belonging to the submitted Ananta Arcade app.
    await Promise.all((await caches.keys())
      .filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== new URL(scope).origin || !url.pathname.startsWith(new URL(scope).pathname)) return;
  const root = new URL(scope);
  const isGame = url.pathname === root.pathname || url.pathname === new URL(shell).pathname;
  if (request.mode === "navigate" && isGame) {
    // Online: always prefer the latest published page. Offline: only serve a
    // completely installed version (including when launched with ?webgl).
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok || response.status < 500) return response;
      } catch {}
      return (await (await caches.open(cacheName)).match(shell)) ||
        new Response("Open ANANTA online once to prepare offline play.", {
          status: 503, headers: { "Content-Type": "text/plain" },
        });
    })());
  } else if (assets.includes(url.origin + url.pathname)) {
    event.respondWith((async () => {
      const cached = await (await caches.open(cacheName)).match(url.origin + url.pathname);
      if (cached) return cached;
      return fetch(request);
    })());
  }
});
