const CACHE_NAME = 'momente-academy-shell-v8';
const SHELL_FILES = [
  '/index.html',
  '/manifest.webmanifest',
  '/assets/css/tokens.css',
  '/assets/css/app.css',
  '/assets/css/voice-lab.css',
  '/assets/css/learning-centers.css',
  '/assets/images/momente-icon.svg',
  '/assets/js/course-data.js',
  '/assets/js/app.js',
  '/assets/js/academy.js',
  '/assets/js/assistant.js',
  '/assets/js/voice-lab.js',
  '/assets/js/learning-store.js',
  '/assets/js/learning-centers.js',
  '/assets/js/data-tools.js',
  '/assets/js/pwa.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('momente-academy-shell-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match('/index.html')) || Response.error()),
    );
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
