"use strict";
const SHELL_CACHE = "dtm-shell-v10";
const ENGINE_CACHE = "dtm-engine-v1";
const ENGINE_HOSTS = new Set(["cdn.babylonjs.com", "cdn.jsdelivr.net"]);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(["./", "./index.html", "./manifest.webmanifest", "./styles.css", "./src/main.js", "./src/road-network.js", "./src/forest.js", "./src/vehicle.js"]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("dtm-") && name !== SHELL_CACHE && name !== ENGINE_CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = await cache.match(request);
      try {
        const response = await fetch(request);
        if (response && response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        if (cached) return cached;
        if (request.mode === "navigate") {
          return (await cache.match("./index.html")) || Response.error();
        }
        return Response.error();
      }
    })());
    return;
  }

  if (ENGINE_HOSTS.has(url.hostname) && /babylon\.js(?:$|\?)/.test(url.pathname + url.search)) {
    event.respondWith((async () => {
      const cache = await caches.open(ENGINE_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        await cache.put(request, response.clone());
        return response;
      } catch (error) {
        return cached || Response.error();
      }
    })());
  }
});
