// Service worker de Mapas Alonsa (app liviana).
//  - SHELL: solo el código de la app (sin predios ni imágenes pesadas).
//  - TILES: tiles de mapa base ya vistos → quedan offline.
//  - CONTENT: lo que el usuario descarga desde la app (planos, polígonos,
//    Sentinel, PDF…). Lo gestiona la página; aquí sólo se preserva y se sirve.
const SHELL = 'ma-shell-v10';
const TILES = 'ma-tiles-v1';
const CONTENT = 'ma-content-v1';
const KEEP = [SHELL, TILES, CONTENT];
const SHELL_FILES = [
  './', './index.html', './manifest.webmanifest',
  'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css',
  'vendor/togeojson.umd.js', 'vendor/jszip.min.js',
  'vendor/proj4.js', 'vendor/geotiff.js',
  'vendor/pdf.min.js', 'vendor/pdf.worker.min.js'
];
const TILE_HOSTS = ['server.arcgisonline.com','tile.openstreetmap.org','tile.opentopomap.org','s3.amazonaws.com','fonts.openmaptiles.org'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, {mode:'no-cors'})))).catch(()=>{}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isTile = TILE_HOSTS.some(h => url.hostname.endsWith(h));
  if (isTile) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      try { const res = await fetch(e.request); if (res.ok) c.put(e.request, res.clone()); return res; }
      catch (err) { return hit || Response.error(); }
    }));
  } else if (url.pathname.endsWith('/catalogo.json') || url.pathname.endsWith('catalogo.json')) {
    // catálogo: red primero (para ver contenido nuevo), caché de respaldo
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
  } else {
    // shell + contenido descargado: caché primero, red de respaldo
    e.respondWith(caches.match(e.request).then(h => h || fetch(e.request)).catch(() => caches.match('./index.html')));
  }
});
