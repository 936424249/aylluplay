// =====================================================================
//  Service Worker de AylluPlay (PWA · Modalidad B)
//  Estrategias de caché:
//   · Precarga (install): páginas principales de la app y sus recursos /_astro
//     (CSS, JS y fuentes), más la pantalla /offline.html.
//   · /_astro/* (archivos con hash, inmutables): cache-first.
//   · Navegación (páginas HTML): network-first; sin red → copia en caché → /offline.html.
//   · Íconos y manifest: stale-while-revalidate.
//   · La API (/api) y las imágenes subidas NO pasan por aquí: los datos se guardan
//     por usuario en IndexedDB desde la app (lib/almacen.ts) y se borran al cerrar sesión.
//  Control de actualizaciones: la versión nueva queda "en espera" hasta que la
//  persona pulse «Actualizar» (mensaje SKIP_WAITING desde pwa-register.js).
// =====================================================================
const VERSION = 'v2';
const ESTATICO = `aylluplay-estatico-${VERSION}`;
const PAGINAS = `aylluplay-paginas-${VERSION}`;
const BASICOS = ['/offline.html', '/offline.css', '/offline.js', '/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable.png'];
const RUTAS_APP = ['/', '/login', '/eventos', '/eventos/detalle', '/calendario', '/participantes', '/equipos', '/resultados', '/reclamos', '/configuracion', '/404'];

/** Busca en el HTML los recursos de Astro (/_astro/...) para precargarlos */
const recursosDe = (html) => [...new Set(html.match(/\/_astro\/[^"'()\s>]+/g) || [])];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const estatico = await caches.open(ESTATICO);
    await estatico.addAll(BASICOS.map((url) => new Request(url, { cache: 'reload' })));
    const paginas = await caches.open(PAGINAS);
    const recursos = new Set();
    await Promise.all(RUTAS_APP.map(async (ruta) => {
      try {
        const res = await fetch(new Request(ruta, { cache: 'reload' }));
        if (!res.ok) return;
        await paginas.put(ruta, res.clone());
        recursosDe(await res.text()).forEach((r) => recursos.add(r));
      } catch { /* una página que falla no impide instalar la app */ }
    }));
    await Promise.all([...recursos].map((r) => estatico.add(r).catch(() => undefined)));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const vigentes = [ESTATICO, PAGINAS];
    const claves = await caches.keys();
    await Promise.all(claves.filter((k) => k.startsWith('aylluplay-') && !vigentes.includes(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'VERSION') event.source?.postMessage({ tipo: 'version', version: VERSION });
});

/** Normaliza la ruta de una página: /eventos/ y /eventos/index.html → /eventos */
const rutaPagina = (url) => (url.pathname.replace(/\/index\.html$/, '/').replace(/(.)\/$/, '$1') || '/');

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('Authorization') || /^\/(api|uploads)(\/|$)/.test(url.pathname)) return;

  // Páginas: red primero (contenido actualizado); sin red, la última copia o la pantalla offline
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(PAGINAS);
      const clave = rutaPagina(url);
      try {
        const res = await fetch(request);
        if (res.ok && res.type === 'basic') cache.put(clave, res.clone());
        return res;                                  // los errores HTTP reales (404/500) se muestran tal cual
      } catch {
        return (await cache.match(clave)) || (await caches.match('/offline.html')) || Response.error();
      }
    })());
    return;
  }

  // Recursos compilados con hash: nunca cambian, se sirven desde caché
  if (url.pathname.startsWith('/_astro/')) {
    event.respondWith((async () => {
      const cache = await caches.open(ESTATICO);
      const guardado = await cache.match(request);
      if (guardado) return guardado;
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone());
      return res;
    })());
    return;
  }

  // Íconos, manifest y pantalla offline: respuesta inmediata y actualización en segundo plano
  if (BASICOS.includes(url.pathname) && !url.search) {
    event.respondWith((async () => {
      const cache = await caches.open(ESTATICO);
      const guardado = await cache.match(request);
      const red = fetch(request).then((res) => { if (res.ok) cache.put(request, res.clone()); return res; }).catch(() => guardado);
      return guardado || red;
    })());
  }
});
