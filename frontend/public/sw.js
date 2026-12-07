// PWA AylluPlay: solo recursos públicos explícitos; nunca API ni escrituras.
const CACHE = 'aylluplay-pwa-v1';
const ASSETS = ['/offline.html', '/offline.css', '/offline.js', '/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(url => new Request(url, {cache: 'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('aylluplay-pwa-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('Authorization') || /^\/(api|uploads)(\/|$)/.test(url.pathname)) return;
  // Navegación: conservar errores HTTP reales y usar pantalla offline solo ante fallo de red.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await fetch(request); }
      catch { return (await caches.open(CACHE)).match('/offline.html').then(r => r || Response.error()); }
    })());
    return;
  }
  if (ASSETS.includes(url.pathname) && !url.search) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(request)) || fetch(request))());
  }
});
