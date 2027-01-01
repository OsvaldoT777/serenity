// Service worker: la web abre sin conexión y las meditaciones descargadas suenan sin internet.
// Al publicar cambios en archivos de la lista, subí VERSION para que los dispositivos tomen la nueva copia.
'use strict';
const VERSION = 'v69';
const SHELL_CACHE = `app-meditacion-shell-${VERSION}`;
const AUDIO_CACHE = 'app-meditacion-audio-v1'; // no depende de VERSION: las descargas sobreviven a las actualizaciones
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/brand.js',
  'js/profile.js',
  'js/backup.js',
  'js/catalog.js',
  'js/spiral.js',
  'js/sequence.js',
  'js/library.js',
  'js/offline.js',
  'js/downloads.js',
  'js/cover.js',
  'js/scenes/luz.js',
  'js/scenes/toroide.js',
  'js/scenes/cuadrado.js',
  'js/scenes/loto.js',
  'js/breath.js',
  'js/app.js',
  'assets/simbolo-512.jpg',
  'assets/01/portada.jpg',
  'assets/01/quieta.jpg',
  'assets/01/miniatura-512.jpg',
  'assets/02/portada.jpg',
  'assets/02/quieta.jpg',
  'assets/02/miniatura-512.jpg',
  'assets/luz/portada.jpg',
  'assets/luz/miniatura-512.jpg',
  'assets/luz/persona.webp',
  'assets/luz/cuerpo-de-luz.webp',
  'assets/luz/cielo.jpg',
  'assets/toroidal/miniatura-512.jpg',
  'assets/cuadrada/miniatura-512.jpg',
  'assets/nocturna/miniatura-512.jpg',
  'texts/02-lo-dejo-ir.txt',
  'fonts/lora-latin-400-normal.woff2',
  'js/opening.js',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/apple-touch-icon.png',
  'assets/favicon-32.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL_CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('app-meditacion-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Sirve un audio guardado respetando «Range»: Safari en iPhone no reproduce audio sin respuestas 206.
async function audioFromCache(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(request.url, { ignoreSearch: true });
  if (!cached) return null;
  const range = request.headers.get('range');
  if (!range) return cached;
  const blob = await cached.blob();
  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match || (match[1] === '' && match[2] === '')) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  }
  let start, end;
  if (match[1] === '') { // sufijo: los últimos N bytes
    start = Math.max(0, blob.size - Number(match[2]));
    end = blob.size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? blob.size - 1 : Math.min(Number(match[2]), blob.size - 1);
  }
  if (start >= blob.size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mp4',
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

// Página, estilos y scripts: primero la red (así llegan las actualizaciones) y, sin conexión, la copia guardada.
async function shellNetworkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true })
      || (request.mode === 'navigate' ? await cache.match('index.html') : null);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/audio/')) {
    // «?descarga» lo agrega js/offline.js: una versión nueva del audio tiene que venir del servidor, no de la copia guardada.
    if (url.search === '?descarga') return;
    // Solo responde si el audio fue descargado; si no, el navegador lo pide a la red como siempre.
    event.respondWith(audioFromCache(request).then(r => r || fetch(request)));
    return;
  }
  event.respondWith(shellNetworkFirst(request));
});
