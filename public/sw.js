// Service worker for the installed PWA: cache-only shell so the app opens
// instantly and keeps working offline. Registered from src/main.jsx in
// production only (in dev it would fight Vite's live reload).
//
// - First online visit: every successful same-origin GET gets stored in the
//   cache (app shell: html, js, css, icons).
// - Offline: everything is served from the cache.
// - Updates: navigations (index.html) go network-first, so an online open
//   always enters the latest build. Changing VERSION invalidates the old
//   caches and — because it changes this file's bytes — makes the browser
//   detect the new worker (main.jsx shows the overlay and auto-reloads).
//
// VERSION is rewritten at build time by scripts/sync-sw-version.mjs from
// src/utils/version.js, so a version bump is the only step needed to ship
// an update to installed apps.
const VERSION = "0.3.2-a - 09/12/2026 - PWA: installable app with auto-update (manifest, pengi icons, service worker shell, overlay auto-reload on deploy), lecture queries refetch on window focus after 5 min";
const CACHE = `renshuu-v${VERSION}`;

self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        (async () => {
            const names = await caches.keys();
            await Promise.all(
                names
                    .filter((name) => name !== CACHE)
                    .map((name) => caches.delete(name)),
            );
            await self.clients.claim();
        })(),
    );
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET") return;

    const url = new URL(request.url);
    // cross-origin requests (the API, CDNs) are never touched: API
    // responses must always come fresh from the network
    if (url.origin !== self.location.origin) return;

    // Navigations: network first (online -> the latest version); offline ->
    // the last copy saved.
    if (request.mode === "navigate") {
        event.respondWith(
            (async () => {
                try {
                    const fresh = await fetch(request);
                    const cache = await caches.open(CACHE);
                    cache.put(request, fresh.clone());
                    return fresh;
                } catch {
                    const cached = await caches.match(request);
                    return cached !== undefined
                        ? cached
                        : caches.match("/index.html");
                }
            })(),
        );
        return;
    }

    // Everything else (js/css/icons): cache first, saved on the first
    // fetch. Safe to keep forever: Vite hashes asset filenames, so a new
    // build is new URLs.
    event.respondWith(
        (async () => {
            const cached = await caches.match(request);
            if (cached !== undefined) return cached;
            const fresh = await fetch(request);
            if (fresh.ok) {
                const cache = await caches.open(CACHE);
                cache.put(request, fresh.clone());
            }
            return fresh;
        })(),
    );
});
