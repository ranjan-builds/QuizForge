const CACHE_NAME = "quizforge-pwa-v8";
const APP_SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./gsap-animations.js",
  "./preloaded-questions.js",
  "./manifest.webmanifest",
  "./favicons/favicon.svg",
  "./favicons/favicon.ico",
  "./favicons/favicon-32.png",
  "./favicons/apple-touch-icon.png",
  "./favicons/android-chrome-192.png",
  "./favicons/android-chrome-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        // addAll rejects the entire install if even one optional icon or shell
        // asset is missing. Cache each resource independently instead.
        const results = await Promise.allSettled(
          APP_SHELL.map((asset) => cache.add(asset)),
        );
        results.forEach((result, index) => {
          if (result.status === "rejected") {
            console.warn("[QuizForge SW] Could not precache:", APP_SHELL[index], result.reason);
          }
        });
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith("quizforge-pwa-") && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    if (!["script", "style", "font", "image"].includes(request.destination))
      return;
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok || response.type === "opaque")
          await cache.put(request, response.clone());
        return response;
      }),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        const cached =
          (await cache.match(request)) ||
          (request.mode === "navigate"
            ? await cache.match("./index.html")
            : null);
        if (cached) return cached;
        throw error;
      }
    }),
  );
});
