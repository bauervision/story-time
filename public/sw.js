/* Story Time Service Worker (v0.5.1)
 * Policy per Bauervision PWA standards:
 * - Precache static shell assets & offline fallback only.
 * - NEVER cache /api/* responses, Firebase Auth/Firestore traffic, tokens, or private user data.
 * - NEVER serve stale /_next/static chunks on localhost/127.0.0.1 development servers.
 * - Cleanly retire old versioned caches on activate.
 */
const CACHE_NAME = "story-time-shell-v0.5.1";
const PRECACHE_URLS = [
  "/offline.html",
  "/icons/story-time-192.png",
  "/icons/story-time-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("story-time-shell-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isLocalDevHost = url.hostname === "localhost" || url.hostname === "127.0.0.1";

  // Never intercept or cache API routes, auth handlers, service worker, or manifest
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/__/") ||
    url.pathname === "/sw.js" ||
    url.pathname === "/manifest.webmanifest"
  ) {
    return;
  }

  // On localhost dev, bypass SW caching completely so HMR/dev chunks never go stale
  if (isLocalDevHost) {
    return;
  }

  // Navigation requests: network-first, fall back to cached app shell or offline page
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/", copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedShell = await caches.match("/");
          if (cachedShell) return cachedShell;
          const offlineFallback = await caches.match("/offline.html");
          return (
            offlineFallback ||
            new Response("Offline — reconnect to load Story Time.", {
              status: 503,
              headers: { "Content-Type": "text/plain" },
            })
          );
        }),
    );
    return;
  }

  // Immutable Next.js production static bundles and icons: stale-while-revalidate
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/icon.svg"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response.ok && response.type === "basic") {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      }),
    );
  }
});
