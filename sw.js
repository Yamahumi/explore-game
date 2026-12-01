const CACHE = "explore-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=4",
  "./js/config.js?v=4",
  "./js/map.js?v=4",
  "./js/player.js?v=4",
  "./js/input.js?v=4",
  "./js/camera.js?v=4",
  "./js/hud.js?v=4",
  "./js/main.js?v=4",
  "./data/map.json?v=4",
  "./manifest.json?v=4",
  "./icon.png?v=4",
  "./icon-192.png?v=4",
  "./icon-512.png?v=4",
  "./apple-touch-icon.png?v=4"
];

function isNetworkFirst(req) {
  if (req.mode === "navigate") return true;
  const dest = req.destination;
  if (dest === "document" || dest === "script" || dest === "style" || dest === "manifest") return true;
  try {
    const path = new URL(req.url).pathname;
    return /\.(html|js|css|json)$/.test(path) || path.endsWith("/");
  } catch (e) {
    return false;
  }
}

function fetchFresh(req) {
  const request = (req instanceof Request) ? req : new Request(req);
  return fetch(request, { cache: "no-store" });
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => {
      const reqs = ASSETS.map((u) => new Request(u, { cache: "reload" }));
      return c.addAll(reqs);
    }).then(() => self.skipWaiting()).catch((err) => {
      console.error("sw install failed", String(err));
      throw err;
    })
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const hadOld = keys.some((k) => k !== CACHE);
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    if (hadOld) {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      await Promise.all(windows.map((c) => {
        if (typeof c.navigate === "function") return c.navigate(c.url);
        return Promise.resolve();
      }));
    }
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (isNetworkFirst(req)) {
    e.respondWith(
      fetchFresh(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetchFresh(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});
