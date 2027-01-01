// Descargas de a una: la fila de espera, el avance y cómo se ve cada una en «Escuchar sin conexión» y dentro de la meditación.
// El almacenamiento está en js/offline.js. Lo usa js/app.js.
(function (root) {
  'use strict';
  const Offline = root.Offline, { formatMB } = Offline;
  const RETRIES = 2, RETRY_MS = 1500; // un corte breve se resuelve solo, sin avisar
  const ERRORS = {
    corte: 'Se cortó la descarga. Revisa tu conexión y toca «Reintentar»: sigue desde donde quedó.',
    internet: 'Ahora no hay internet. Cuando vuelva la conexión, toca «Reintentar».',
    espacio: 'No hay lugar en este dispositivo. Libera un poco de espacio, o quita otra descarga, y vuelve a intentarlo.',
    servidor: 'No pudimos descargarla. Vuelve a intentarlo en unos minutos.'
  };
  const element = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text) el.textContent = text; return el; };
  // Una pregunta en el mismo botón: tocar cualquier otra cosa es contestar que no.
  function askedBy(button, no) {
    button.focus(); // Safari no le da el foco a un botón al tocarlo
    const away = event => { if (event.type === 'focusin' ? event.target === button : button.contains(event.target)) return; stop(); no(); };
    const stop = () => ['pointerdown', 'focusin'].forEach(type => document.removeEventListener(type, away, true));
    ['pointerdown', 'focusin'].forEach(type => document.addEventListener(type, away, true));
    button.addEventListener('click', stop, { once:true });
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const DOWN = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/></svg>';

  // items(): lo que se puede descargar ahora (cambia con el sonido elegido en cada respiración). onChange(): cambió lo que está guardado.
  // say(texto): lo dice el lector de pantalla. about(item): un dato corto de cada una («14 min»).
  function create({ items, onChange, say, about }) {
    let list = [], saved = new Map(), ready = false;
    const live = new Map();  // id → { state: 'waiting' | 'busy' | 'error', got, total, error, control }
    const old = new Set();   // guardadas cuyo audio cambió después en el servidor
    const queue = []; let working = false, awake = null;
    const views = new Set(); // dibujos a la vista: { id, paint }
    const find = id => list.find(item => item.id === id);
    const info = id => { const item = find(id); return item ? { ...Offline.itemState(item, saved), ...(old.has(id) ? { old: true } : {}), ...(live.get(id) || {}) } : null; };
    const has = id => { const item = find(id); return !!item && Offline.itemState(item, saved).state === 'saved'; };
    function paint(id) { views.forEach(view => { if (!view.el.isConnected && view.shown) views.delete(view); else if (!id || view.id === id) view.paint(); }); }

    async function refresh() {
      list = items();
      try { saved = await Offline.savedFiles(); ready = true; } catch { saved = new Map(); ready = false; } // navegación privada, o guardado bloqueado
      paint(); onChange();
    }

    // Que la pantalla no se apague mientras descarga: en el iPhone, al apagarse, la descarga se corta.
    async function stayAwake(on) {
      try { if (on && !awake) awake = await navigator.wakeLock.request('screen'); else if (!on && awake) { const lock = awake; awake = null; await lock.release(); } } catch { awake = null; }
    }

    async function fetchItem(item, job) {
      const { missing } = Offline.itemState(item, saved), files = old.has(item.id) ? item.files : missing;
      const known = await Promise.all(files.map(Offline.remoteSize));
      if (job.control.signal.aborted) return;
      job.total = known.every(Boolean) ? known.reduce((a, b) => a + b, 0) : 0;
      if (job.total && !(await Offline.fits(job.total))) throw Object.assign(new Error('espacio'), { reason: 'espacio' });
      let before = 0;
      for (const file of files) {
        for (let attempt = 0; ; attempt += 1) {
          try {
            before += await Offline.downloadFile(file, { signal: job.control.signal, onBytes: got => { job.got = before + got; paintSoon(item.id); } });
            break;
          } catch (error) {
            if (error.name === 'AbortError' || error.reason !== 'corte' || attempt >= RETRIES || navigator.onLine === false) throw error;
            await wait(RETRY_MS * (attempt + 1));
          }
        }
      }
    }
    let painting = 0; // el avance se dibuja unas cinco veces por segundo, no con cada pedacito que llega
    function paintSoon(id) { if (painting) return; painting = setTimeout(() => { painting = 0; paint(id); }, 200); }

    async function work() {
      if (working) return;
      working = true; stayAwake(true);
      while (queue.length) {
        const id = queue.shift(), item = find(id), job = live.get(id);
        if (!item || !job) continue;
        job.state = 'busy'; paint(id); say(`Descargando ${item.title}.`);
        try {
          await fetchItem(item, job);
          if (!job.control.signal.aborted) {
            old.delete(id); live.delete(id); Offline.keep();
            say(`${item.title}: descargada. Ya puedes escucharla sin internet.`);
          }
        } catch (error) {
          if (error.name !== 'AbortError') fail(id, item, error); // al cancelar ya se sacó de la lista
        }
        await refresh();
      }
      working = false; stayAwake(false);
    }
    function fail(id, item, error) {
      const reason = error.reason === 'corte' && navigator.onLine === false ? 'internet' : error.reason;
      live.set(id, { state: 'error', error: ERRORS[reason] || ERRORS.servidor });
      say(`${item.title}: ${ERRORS[reason] || ERRORS.servidor}`);
    }
    function forgetErrors() { live.forEach((now, id) => { if (now.state === 'error') live.delete(id); }); }
    function start(id) {
      const now = live.get(id); if (now && now.state !== 'error') return;
      if (navigator.onLine === false) { live.set(id, { state: 'error', error: ERRORS.internet }); say(ERRORS.internet); paint(id); return; }
      live.set(id, { state: 'waiting', got: 0, total: 0, control: new AbortController() });
      queue.push(id); paint(id); work();
    }
    function cancel(id) {
      const job = live.get(id); if (!job) return;
      live.delete(id);
      const at = queue.indexOf(id); if (at >= 0) queue.splice(at, 1);
      if (job.control) job.control.abort();
      paint(id);
    }
    async function remove(id) {
      cancel(id); old.delete(id);
      try { await Offline.removeItem(find(id)); } catch { /* sin almacenamiento no hay nada que quitar */ }
      await refresh();
    }
    async function removeAll() {
      [...live.keys()].forEach(cancel); old.clear();
      try { await Offline.removeDownloads(); } catch { /* ídem */ }
      await refresh();
    }
    // Cuánto pesa lo que falta. De una guiada ya guardada, avisa si el audio cambió: el tamaño ya no es el mismo.
    async function measure(id) {
      const item = find(id), { state, missing } = info(id);
      if (navigator.onLine === false) return null;
      const known = await Promise.all((state === 'saved' ? item.files : missing).map(Offline.remoteSize));
      const total = known.every(Boolean) ? known.reduce((a, b) => a + b, 0) : null;
      if (has(id) && total && item.kind === 'guiada') { const own = Offline.itemState(item, saved).bytes; if (own && own !== total) { if (!old.has(id)) { old.add(id); paint(id); } } else old.delete(id); }
      return total;
    }

    const percent = now => now.total ? Math.min(100, Math.round(now.got / now.total * 100)) : 0;
    const progressText = now => now.state === 'waiting' ? 'En espera' : !now.got && !now.total ? 'Preparando la descarga…' : now.total ? `Descargando: ${Math.min(Math.round(now.got / 1048576), Math.round(now.total / 1048576))} de ${formatMB(now.total)}` : 'Descargando…';
    function bar() {
      const track = element('span', 'download-bar'); track.append(element('span')); track.setAttribute('role', 'progressbar'); track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100');
      return { track, draw(now, title) { track.hidden = now.state !== 'busy'; track.setAttribute('aria-label', `Descarga de ${title}`); track.setAttribute('aria-valuenow', String(percent(now))); track.firstChild.style.transform = `scaleX(${percent(now) / 100})`; } };
    }
    function watch(id, el, draw) { const view = { id, el, shown: false, paint: draw }; views.add(view); draw(); setTimeout(() => { view.shown = true; }); return el; }

    // Una fila de la pantalla «Escuchar sin conexión».
    function row(id) {
      const item = find(id), el = element('li', 'download-row'); el.dataset.download = id;
      const art = element('img', 'row-art'); art.src = item.art; art.alt = ''; art.width = art.height = 52; art.loading = 'lazy';
      const text = element('div', 'row-text'), title = element('span', 'row-title', item.title), sub = element('span', 'row-sub'), note = element('p', 'download-note');
      const button = element('button', 'download-button'), label = element('span'), hint = element('span', 'visually-hidden', ` ${item.title}`);
      const progress = bar(); let size = null, asking = false;
      button.type = 'button'; button.append(label, hint);
      text.append(title, sub); el.append(art, text, button, note, progress.track);
      const draw = () => {
        const now = info(id); if (!now) return;
        if (now.state !== 'saved' && now.state !== 'partial') asking = false;
        const weight = now.state === 'saved' ? now.bytes : size;
        const done = now.state === 'saved' && !asking;
        sub.classList.toggle('done', done);
        sub.textContent = asking ? '¿Quitarla de aquí?' : now.state === 'busy' || now.state === 'waiting' ? progressText(now).replace('Descargando: ', '') : [done ? 'Descargada' : about(item), weight ? formatMB(weight).replace(' ', '\u00a0') : ''].filter(Boolean).join(' · ');
        note.textContent = now.error || (asking ? '' : now.old ? 'Hay una versión nueva de este audio.' : now.state === 'partial' ? 'Faltan pistas del sonido o el ritmo que elegiste.' : '');
        label.textContent = asking ? 'Sí, quitar' : { saved: now.old ? 'Actualizar' : 'Quitar', busy: 'Cancelar', waiting: 'Cancelar', error: 'Reintentar', partial: 'Completar' }[now.state] || 'Descargar';
        button.classList.toggle('main', ['none', 'error', 'partial'].includes(now.state) || !!now.old);
        progress.draw(now, item.title);
      };
      button.addEventListener('click', () => {
        const { state, old: stale } = info(id);
        if (state === 'busy' || state === 'waiting') { cancel(id); say('Descarga cancelada.'); refresh(); } // por si una respiración ya tenía pistas guardadas
        else if (state === 'saved' && !stale) {
          if (!asking) { asking = true; draw(); askedBy(button, () => { asking = false; draw(); }); say('¿Quitarla de este dispositivo? Toca «Sí, quitar» para confirmar.'); return; }
          asking = false; say(`${item.title}: se quitó de este dispositivo.`); remove(id);
        } else start(id);
      });
      watch(id, el, draw);
      measure(id).then(total => { size = total; draw(); });
      return el;
    }

    // Dentro de una meditación: una línea discreta, junto a la transcripción.
    function line(id) {
      const el = element('div', 'download-line'), button = element('button'), label = element('span'), note = element('p'), progress = bar(), item = find(id); let size = null;
      button.type = 'button'; button.innerHTML = DOWN; button.append(label); el.append(button, note, progress.track);
      const draw = () => {
        const now = info(id), busy = now.state === 'busy' || now.state === 'waiting', done = now.state === 'saved';
        button.hidden = done; note.hidden = !done && !now.error && !busy; note.classList.toggle('done', done); note.setAttribute('aria-live', busy ? 'off' : 'polite'); // el avance no se lee número por número
        label.textContent = busy ? 'Cancelar la descarga' : now.state === 'error' ? 'Reintentar la descarga' : `Descargar para escuchar sin internet${size ? ` · ${formatMB(size).replace(' ', '\u00a0')}` : ''}`;
        note.textContent = done ? 'Descargada: puedes escucharla sin internet' : busy ? progressText(now) : now.error || '';
        progress.draw(now, item.title);
      };
      button.addEventListener('click', () => { const { state } = info(id); if (state === 'busy' || state === 'waiting') cancel(id); else start(id); });
      watch(id, el, draw);
      measure(id).then(total => { if (!has(id)) size = total; draw(); });
      return el;
    }

    const savedBytes = () => [...saved.values()].reduce((a, b) => a + b, 0);
    return { refresh, start, cancel, remove, removeAll, info, has, row, line, savedBytes, forgetErrors, isReady: () => ready, items: () => list, count: () => list.filter(item => has(item.id)).length, busy: () => working };
  }

  root.Downloads = { create, askedBy, ERRORS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
