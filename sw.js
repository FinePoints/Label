// sw.js - WaltonLabel Service Worker
const CACHE_NAME = 'waltonlabel-v3.1.14';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './updates.js',
  './icon.svg',
  './waltonlabel.svg',
  './figtree.woff2',
  './apple-touch-icon.png',
  './favicon-16x16.png',
  './favicon-32x32.png',
  './android-chrome-192x192.png',
  './android-chrome-512x512.png',
  './waltonlabel-maskable-192.png',
  './waltonlabel-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS.map(path => new Request(new URL(path, self.registration.scope), {cache: 'reload'})));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (/^(waltonlabel|label-studio)-v\d+\.\d+\.\d+$/.test(key) && key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('api.qrserver.com')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, response.clone());
            return response;
          });
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;

  // Version probes must never report an offline copy as current.
  if (url.searchParams.has('nocache')) return;
  const key = event.request.mode === 'navigate' ? './index.html' : url.pathname;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(event.request, {cache: 'no-store'});
      if (response.ok && !response.redirected) {
        await cache.put(key, response.clone()).catch(() => {});
      }
      if (response.ok) return response;
      return (await cache.match(key)) || response;
    } catch (error) {
      const fallback = await cache.match(key);
      if (fallback) return fallback;
      throw error;
    }
  })());
});
