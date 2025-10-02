const APP_CACHE = 'cv2job-app-v1';
const MODEL_CACHE = 'cv2job-model-v1';
const APP_ASSETS = [
  '/',
  '/index.html',
  '/GOALS.md',
  '/src/app.js',
  '/src/worker-client.js',
  '/src/components/app-shell.js',
  '/src/components/nav-bar.js',
  '/src/views/jobs-view.js',
  '/src/views/experience-view.js',
  '/src/views/settings-view.js',
  '/src/worker/index.js',
  '/src/worker/db.js',
  '/src/worker/providers/index.js',
  '/src/worker/providers/local-stub.js',
  '/src/worker/providers/local-webllm.js',
  '/src/worker/providers/model-registry.js'
  ,'/src/worker/providers/remote-openai.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await cache.addAll(APP_ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map((n) => (n === APP_CACHE || n === MODEL_CACHE) ? null : caches.delete(n)));
    await self.clients.claim();
  })());
});

function isModelHost(url) {
  try {
    const u = new URL(url);
    const h = u.hostname;
    return (
      h.endsWith('huggingface.co') ||
      h.endsWith('hf-mirror.com') ||
      h.endsWith('cdn.jsdelivr.net') ||
      h.endsWith('esm.run') ||
      h.endsWith('unpkg.com')
    );
  } catch { return false; }
}

async function cacheFirst(event, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request, { ignoreSearch: false });
  if (cached) return cached;
  const resp = await fetch(event.request);
  if (resp && (resp.status === 200 || resp.type === 'opaque')) {
    try { await cache.put(event.request, resp.clone()); } catch {}
  }
  return resp;
}

async function staleWhileRevalidate(event, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request, { ignoreSearch: false });
  const fetchPromise = fetch(event.request).then((resp) => {
    if (resp && resp.status === 200) { cache.put(event.request, resp.clone()); }
    return resp;
  }).catch(() => cached);
  return cached || fetchPromise;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  if (isModelHost(url)) {
    event.respondWith(cacheFirst(event, MODEL_CACHE));
    return;
  }
  const sameOrigin = new URL(url).origin === self.location.origin;
  if (sameOrigin) {
    event.respondWith(staleWhileRevalidate(event, APP_CACHE));
  }
});
