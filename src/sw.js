// Filled in by vite.config.ts. Only the app's own files are kept here; applications are never touched.
const CACHE = 'trackr-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('trackr-') && k !== CACHE).map((k) => caches.delete(k)))))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  // Pages: newest first, so updates show up straight away. The saved copy is for when there's no connection.
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/')))
  else if (FILES.includes(url.pathname)) e.respondWith(caches.match(url.pathname).then((hit) => hit || fetch(e.request)))
})
