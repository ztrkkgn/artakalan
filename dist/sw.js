const CACHE_NAME = "artakalan-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.mjs",
  "./helpers.mjs",
  "./generator.mjs",
  "./issues.mjs",
  "./quotes.mjs",
  "./readings.mjs",
  "./scenes.mjs",
  "./writing-bot.mjs",
  "./writing-scenes-a.mjs",
  "./writing-scenes-b.mjs",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/artakalan.png",
  "./assets/kapak.jpg",
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Ağ öncelikli strateji: çevrimiçiyken daima güncel sürüm, çevrimdışıyken önbellek.
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          return (await caches.match("./index.html")) ?? caches.match("./");
        }
        return Response.error();
      }),
  );
});
