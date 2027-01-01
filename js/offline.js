// Escuchar sin conexión: guarda cada audio en el almacenamiento del navegador (Cache Storage), de a uno y solo si la persona lo pide.
// El service worker (sw.js) los sirve después aunque no haya internet. La pantalla está en js/downloads.js.
(function (root) {
  'use strict';
  const AUDIO_CACHE = 'app-meditacion-audio-v1'; // el mismo nombre que en sw.js
  const AUDIO_BASE = 'audio/';
  const STALL_MS = 30000; // sin recibir nada en este tiempo, la conexión se da por cortada

  // Pistas que una respiración necesita sin internet: el sonido de entrada y el elegido. Todas las combinaciones casi duplican el peso.
  function breathFiles(practice, { sound, rhythm } = {}) {
    const first = practice.rhythms[0], own = practice.rhythms.find(r => r.id === rhythm) || first;
    const chosen = practice.sounds.includes(sound) ? sound : practice.sounds[0]; // «Silencio» usa la pista de entrada
    const files = [...practice.minutes, practice.more].filter(Boolean).flatMap(m => [practice.file(first, practice.sounds[0], m), practice.file(own, chosen, m)]);
    return [...new Set(files)].map(f => AUDIO_BASE + f);
  }
  // Todo lo que se puede descargar: cada guiada, por número, y cada respiración. folder: dónde están todas las pistas de una respiración.
  // chosen: { sound, rhythm } de cada respiración, en el orden de BREATHS.
  function offlineItems(catalog, chosen = []) {
    const guided = Object.entries(catalog.GUIDED_SESSIONS).sort(([, a], [, b]) => a.number - b.number)
      .map(([id, g]) => ({ id, kind: 'guiada', title: g.title, number: g.number, seconds: g.seconds, art: g.artwork, files: [AUDIO_BASE + g.file] }));
    const breaths = catalog.BREATHS.map((b, i) => ({ id: b.id, kind: 'respiracion', title: b.title, art: b.artwork, files: breathFiles(b, chosen[i]), folder: AUDIO_BASE + b.file(b.rhythms[0], b.sounds[0], b.minutes[0]).split('/')[0] + '/' }));
    return [...guided, ...breaths];
  }

  const supported = () => typeof caches !== 'undefined' && typeof fetch === 'function';
  const url = file => new URL(file, document.baseURI).href;
  const belongs = (item, href) => item.files.some(f => url(f) === href) || (!!item.folder && href.startsWith(url(item.folder)));

  // Audios guardados: dirección → bytes. Se lee siempre del almacenamiento, porque el teléfono puede borrarlos por su cuenta.
  async function savedFiles() {
    const saved = new Map();
    if (!supported()) return saved;
    const cache = await caches.open(AUDIO_CACHE);
    await Promise.all((await cache.keys()).map(async request => {
      const response = await cache.match(request); if (!response) return;
      saved.set(request.url, Number(response.headers.get('Content-Length')) || (await response.blob()).size);
    }));
    return saved;
  }
  // none: nada guardado; partial: falta alguna pista (o se eligió otro sonido); saved: está completa.
  function itemState(item, saved) {
    const missing = item.files.filter(f => !saved.has(url(f)));
    const bytes = [...saved].reduce((sum, [href, size]) => belongs(item, href) ? sum + size : sum, 0);
    return { missing, bytes, state: !missing.length ? 'saved' : missing.length < item.files.length ? 'partial' : 'none' };
  }

  // Tamaño de un archivo, pedido al servidor sin descargarlo (HEAD). null si no se puede saber. Solo se recuerda lo que salió bien.
  const sizes = new Map();
  async function remoteSize(file) {
    if (sizes.has(file)) return sizes.get(file);
    try {
      const response = await fetch(file, { method: 'HEAD', cache: 'no-store' }), size = Number(response.headers.get('Content-Length'));
      if (!response.ok || !(size > 0) || response.headers.get('Content-Encoding')) return null;
      sizes.set(file, size); return size;
    } catch { return null; }
  }

  // Motivos por los que no se pudo: «corte», «espacio» o «servidor». Cancelar llega como AbortError.
  const failure = (reason, detail) => Object.assign(new Error(detail || reason), { reason });
  const halves = new Map(); // lo que ya llegó de un archivo que se cortó: al reintentar se pide solo lo que falta

  // Baja un archivo y lo guarda entero. Si algo falla, nada a medias queda en el almacenamiento.
  async function downloadFile(file, { signal, onBytes = () => {} } = {}) {
    const own = new AbortController(), stop = () => own.abort();
    if (signal) { if (signal.aborted) own.abort(); signal.addEventListener('abort', stop); }
    let stalled = null; const alive = () => { clearTimeout(stalled); stalled = setTimeout(stop, STALL_MS); };
    const cancelled = () => !!signal && signal.aborted;
    let half = halves.get(file) || { chunks: [], got: 0, tag: null, total: 0 };
    try {
      alive();
      let response = await fetch(`${file}?descarga`, { cache: 'no-store', signal: own.signal, ...(half.got ? { headers: { Range: `bytes=${half.got}-` } } : {}) });
      const range = /^bytes (\d+)-\d+\/(\d+)$/.exec(response.headers.get('Content-Range') || '');
      const follows = response.status === 206 && range && Number(range[1]) === half.got && Number(range[2]) === half.total && response.headers.get('ETag') === half.tag;
      if (half.got && !follows) { // el servidor no sabe seguir, o el audio cambió: se empieza de nuevo
        halves.delete(file); half = { chunks: [], got: 0, tag: null, total: 0 };
        if (response.status !== 200) response = await fetch(`${file}?descarga`, { cache: 'no-store', signal: own.signal });
      }
      const type = response.headers.get('Content-Type') || '';
      if (!response.ok || /^text\/html/i.test(type)) throw failure('servidor', `${file}: ${response.status} ${type}`); // una red con pantalla de ingreso contesta con su página
      if (!follows) { half.total = response.headers.get('Content-Encoding') ? 0 : Number(response.headers.get('Content-Length')) || 0; half.tag = response.headers.get('ETag'); }
      halves.set(file, half); onBytes(half.got);
      if (response.body && response.body.getReader) {
        const reader = response.body.getReader();
        for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); half.chunks.push(value); half.got += value.length; onBytes(half.got); }
      } else { const blob = await response.blob(); half.chunks.push(blob); half.got += blob.size; onBytes(half.got); }
      if (half.total && half.got !== half.total) throw failure('corte', `${file}: llegaron ${half.got} de ${half.total}`);
      const body = new Blob(half.chunks, { type });
      halves.delete(file);
      try {
        const cache = await caches.open(AUDIO_CACHE);
        if (cancelled()) throw new DOMException('Cancelada', 'AbortError');
        await cache.put(url(file), new Response(body, { headers: { 'Content-Type': type || 'audio/mp4', 'Content-Length': String(body.size) } }));
      } catch (error) { throw error.name === 'AbortError' ? error : failure('espacio', error.message); }
      sizes.set(file, body.size);
      return body.size;
    } catch (error) {
      if (cancelled()) { halves.delete(file); throw new DOMException('Cancelada', 'AbortError'); }
      if (error.reason) { if (error.reason === 'corte' && half.got > half.total) halves.delete(file); throw error; }
      throw failure('corte', error.message);
    } finally { clearTimeout(stalled); if (signal) signal.removeEventListener('abort', stop); }
  }

  // false solo si se sabe que no entra. No todos los navegadores lo informan.
  async function fits(bytes) {
    try { const { quota, usage } = await navigator.storage.estimate(); return !(quota > 0) || quota - (usage || 0) > bytes * 1.05; } catch { return true; }
  }
  // Pide que el navegador no borre las descargas por falta de espacio. Puede no concederlo.
  async function keep() { try { if (!(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* opcional */ } }

  async function removeItem(item) {
    item.files.forEach(f => halves.delete(f));
    const cache = await caches.open(AUDIO_CACHE);
    await Promise.all((await cache.keys()).filter(r => belongs(item, r.url)).map(r => cache.delete(r)));
  }
  async function removeDownloads() {
    halves.clear();
    if (supported()) await caches.delete(AUDIO_CACHE);
  }
  // Audios que la app ya no usa (una práctica que se quitó, un archivo con otro nombre): ocupan lugar y nadie puede escucharlos.
  async function removeUnused(items) {
    if (!supported()) return;
    const cache = await caches.open(AUDIO_CACHE);
    await Promise.all((await cache.keys()).filter(r => !items.some(item => belongs(item, r.url))).map(r => cache.delete(r)));
  }

  const formatMB = bytes => `${Math.max(1, Math.round(bytes / 1048576))} MB`;

  const api = { AUDIO_CACHE, breathFiles, offlineItems, savedFiles, itemState, remoteSize, downloadFile, fits, keep, removeItem, removeDownloads, removeUnused, formatMB, supported };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Offline = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
