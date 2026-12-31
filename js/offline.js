// Escuchar sin conexión: descarga los audios al almacenamiento del navegador (Cache Storage).
// El service worker (sw.js) los sirve después aunque no haya internet.
(function (root) {
  'use strict';
  const AUDIO_CACHE = 'app-meditacion-audio-v1'; // el mismo nombre que en sw.js
  const AUDIO_BASE = 'audio/';

  // Lista de archivos a descargar: todas las guiadas publicadas y cada respiración con su sonido de entrada y el elegido.
  // chosen: { sound, rhythm } de cada respiración, en el orden de BREATHS. Todas las combinaciones casi duplican el peso.
  function offlineFiles(catalog, chosen = []) {
    const guided = Object.values(catalog.GUIDED_SESSIONS).map(g => AUDIO_BASE + g.file);
    const breath = catalog.BREATHS.flatMap((b, i) => {
      const own = chosen[i] || {}, rhythm = b.rhythms.find(r => r.id === own.rhythm) || b.rhythms[0];
      const sound = b.sounds.includes(own.sound) ? own.sound : b.sounds[0]; // «Silencio» usa la pista de entrada
      return [...b.minutes, b.more].filter(Boolean).flatMap(m => [b.file(b.rhythms[0], b.sounds[0], m), b.file(rhythm, sound, m)]).map(f => AUDIO_BASE + f);
    });
    return [...new Set([...guided, ...breath])];
  }

  const supported = () => typeof caches !== 'undefined' && typeof fetch === 'function';

  // Qué archivos ya están guardados en este dispositivo.
  async function offlineStatus(files) {
    if (!supported()) return { saved: [], missing: files.slice() };
    const cache = await caches.open(AUDIO_CACHE);
    const checks = await Promise.all(files.map(async f => !!(await cache.match(new URL(f, document.baseURI).href))));
    return { saved: files.filter((f, i) => checks[i]), missing: files.filter((f, i) => !checks[i]) };
  }

  // Tamaño total en bytes, pedido al servidor sin descargar (HEAD). null si no se puede saber.
  async function remoteSize(files) {
    try {
      const sizes = await Promise.all(files.map(async f => {
        const r = await fetch(f, { method: 'HEAD', cache: 'no-store' });
        const n = Number(r.headers.get('Content-Length'));
        return r.ok && n > 0 ? n : NaN;
      }));
      return sizes.every(Number.isFinite) ? sizes.reduce((a, b) => a + b, 0) : null;
    } catch { return null; }
  }

  // Descarga uno por uno para poder informar el avance. Un archivo a medias nunca queda guardado.
  async function downloadFiles(files, onProgress) {
    const cache = await caches.open(AUDIO_CACHE);
    let done = 0;
    for (const f of files) {
      const response = await fetch(f, { cache: 'no-store' });
      if (!response.ok) throw new Error(`No se pudo descargar ${f} (${response.status})`);
      await cache.put(new URL(f, document.baseURI).href, response);
      done += 1;
      if (onProgress) onProgress(done, files.length);
    }
    // Pide que el navegador no borre los datos por falta de espacio. Puede no concederlo.
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch { /* opcional */ }
  }

  async function removeDownloads() {
    if (supported()) await caches.delete(AUDIO_CACHE);
  }

  const formatMB = bytes => `${Math.max(1, Math.round(bytes / 1048576))} MB`;

  const api = { AUDIO_CACHE, offlineFiles, offlineStatus, remoteSize, downloadFiles, removeDownloads, formatMB, supported };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Offline = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
