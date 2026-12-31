const CACHE = 'expense-tracker-v3';

// Pre-cache stable assets with known filenames
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/favicon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(PRECACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // Delete old caches on update
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // Don't intercept external requests (Gemini API, etc.)
  if (url.origin !== self.location.origin) return;

  // Network-first, cache everything strategy:
  // Try network → cache response → return it.
  // If offline → serve from cache.
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      try {
        const response = await fetch(e.request);
        if (response.ok) {
          cache.put(e.request, response.clone());
        }
        return response;
      } catch {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        // Fallback for navigation: return cached index.html
        if (e.request.mode === 'navigate') {
          return cache.match('/index.html');
        }
        return new Response('Offline', { status: 503 });
      }
    })
  );
});
