// Service worker for Nossos Rolês: keeps the app, the map and the photos
// it has already loaded, so the lists open even without internet.
// The places themselves are kept by the app (this device or Firestore's cache).
const VERSION = "v4";
const SHELL = `nossosroles-shell-${VERSION}`;
const ASSETS = "nossosroles-assets";
const TILES = "nossosroles-tiles";
const MEDIA = "nossosroles-media";
const BASE = new URL(self.registration.scope).pathname; // e.g. "/GastoCerto/"
const PAGES = ["", "been", "map", "discover", "retro"].map((page) => BASE + page);
const FONT = BASE + "fonts/plus-jakarta-sans-latin.woff2";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => Promise.allSettled([...PAGES, FONT].map((page) => cache.add(page))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("nossosroles-shell-") && name !== SHELL).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

/** Pages: the newest version when online, the saved one when not. */
async function page(request) {
  const cache = await caches.open(SHELL);
  try {
    const response = await Promise.race([fetch(request), timeout(6000)]);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
    return (
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match(path, { ignoreSearch: true })) ||
      (await cache.match(BASE)) ||
      Response.error()
    );
  }
}

/** Files whose names change with every build never change, so the saved copy is enough. */
async function cacheFirst(request, name) {
  const cache = await caches.open(name);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

/** Answer from the saved copy right away and refresh it in the background. */
async function staleWhileRevalidate(event, name, max) {
  const cache = await caches.open(name);
  const saved = await cache.match(event.request);
  const fresh = fetch(event.request)
    .then((response) => {
      if (response.ok) {
        cache.put(event.request, response.clone()).then(() => max && trim(name, max));
      }
      return response;
    })
    .catch(() => saved || Response.error());
  if (saved) {
    event.waitUntil(fresh.catch(() => undefined));
    return saved;
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Google sign-in pages (served through worker/index.ts) must never come from a cache.
  if (url.pathname.includes("/__/")) return;
  // The app's own "is there a new version?" check must always reach the server.
  if (request.cache === "no-store") return;
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(page(request));
    return;
  }
  if (url.origin === self.location.origin) {
    if (url.pathname.includes("/_expo/") || url.pathname.includes("/assets/")) event.respondWith(cacheFirst(request, ASSETS));
    else if (url.pathname.startsWith(BASE)) event.respondWith(staleWhileRevalidate(event, ASSETS));
    return;
  }
  if (url.hostname === "tiles.openfreemap.org") {
    event.respondWith(staleWhileRevalidate(event, TILES, 3000));
    return;
  }
  if (url.hostname === "upload.wikimedia.org" || url.hostname.endsWith(".wikipedia.org")) {
    event.respondWith(staleWhileRevalidate(event, MEDIA, 300));
  }
});
