// Portada de una meditación: primero la imagen fija y, si la sesión tiene scene, después el movimiento.
// Queda la fija sin conexión, con conexión lenta o ahorro de datos, o si el equipo no puede dibujarla con holgura.
// Con «Reducir movimiento» empieza quieta y ofrece «Ver en movimiento»: cada persona decide.
// El movimiento se detiene cuando la portada no está a la vista, para cuidar la batería.
(function (root) {
  'use strict';
  const PAUSED = 'app-meditacion.cover-paused';
  const FRAME_MS = 31;            // unos 30 cuadros por segundo
  const MAX_PIXELS = 8e5;         // nítido, sin pedirle de más a un celular
  const FIRST_PART_MS = 10000;    // si el primer tramo tarda más, la conexión es lenta: queda la fija
  const SLOW_CHECK = 10;          // cuadros que se miden para saber si el equipo puede con el movimiento
  const SPEED_EASE_SECONDS = 1.5;
  const EASE_SECONDS = 6;         // frenado suave
  // Con texto y un cuadrito de imagen, sin símbolos de pausa o reproducción: esos son del audio.
  const LABELS = { moving: 'Detener imagen', stopped: 'Ver en movimiento' };
  const still = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const covers = [];
  let tooSlow = false; // un equipo lento lo es para todas: los botones tienen que responder siempre
  // La elección vale para todas las portadas y se recuerda: '1' en pausa, '0' en movimiento, null sin elegir (manda el dispositivo).
  let choice = null;
  try { choice = localStorage.getItem(PAUSED); } catch { /* sin almacenamiento */ }
  const invites = () => choice === null && still.matches;
  const isPaused = () => choice === '1' || invites();
  // Para no ofrecer un movimiento que el equipo no puede dibujar.
  let drawable = null;
  function canDraw() {
    if (drawable === null) {
      const g = document.createElement('canvas').getContext('webgl');
      drawable = !!g;
      const lose = g && g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
    return drawable;
  }

  function goodConnection() {
    const c = navigator.connection;
    return navigator.onLine !== false && !(c && (c.saveData || /2g|3g/.test(c.effectiveType || '')));
  }
  const scripts = {}, parts = {};
  // Lo ya descargado se comparte entre Hoy y el reproductor. Lo que falla se olvida, para poder reintentar.
  const once = (store, key, make) => store[key] || (store[key] = make().catch(error => { delete store[key]; throw error; }));
  const loadScript = src => once(scripts, src, () => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => { s.remove(); reject(new Error(src)); };
    document.head.append(s);
  }));
  async function loadImage(src, signal) {
    const response = await fetch(src, { signal });
    if (!response.ok) throw new Error(`${src} ${response.status}`);
    const url = URL.createObjectURL(await response.blob());
    try {
      const image = new Image(); image.src = url;
      await image.decode();
      return image;
    } finally { URL.revokeObjectURL(url); }
  }
  const loadPart = (files, limit) => once(parts, files[0], async () => {
    const abort = new AbortController(), timer = limit && setTimeout(() => abort.abort(), limit);
    try { return await Promise.all(files.map(f => loadImage(f, abort.signal))); } finally { clearTimeout(timer); }
  });
  // Espera a que la página termine de cargar: la portada nunca demora el inicio.
  const pageReady = new Promise(resolve => {
    const idle = () => (root.requestIdleCallback ? root.requestIdleCallback(resolve, { timeout: 2000 }) : setTimeout(resolve, 200));
    if (document.readyState === 'complete') idle(); else root.addEventListener('load', idle, { once: true });
  });

  function create(box, { arrival, stay = false } = {}) {
    const image = box.querySelector('.cover-still'), button = box.querySelector('.cover-pause'), credit = box.querySelector('.cover-credit');
    let canvas = box.querySelector('.cover-canvas');
    let session = null, drawing = null, loaded = 0, loading = false, failed = false;
    let clock = 0, frame = 0, last = 0, seen = false, suspended = false, remaining = Infinity;
    let measured = 0, spent = 0;
    let speed = 1, targetSpeed = 1;

    const wanted = () => !!(session && session.scene) && !failed && !tooSlow;
    function fit() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return false;
      const scale = Math.min(root.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
      const width = Math.round(w * scale), height = Math.round(h * scale);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      return true;
    }
    const paint = () => { if (drawing && fit()) drawing.dibuja(clock); };
    function tick(now) {
      frame = requestAnimationFrame(tick);
      const elapsed = now - last;
      if (elapsed < FRAME_MS) return;
      last = now;
      if (measured < SLOW_CHECK && ++measured > 2) { // los primeros dos cuadros incluyen la preparación
        spent += elapsed;
        if (measured === SLOW_CHECK && spent / (SLOW_CHECK - 2) > root.Cover.slowFrame) { tooSlow = true; covers.forEach(c => c.refresh()); return; }
      }
      const seconds = Math.min(elapsed, 100) / 1000;
      speed += (targetSpeed - speed) * Math.min(1, seconds / SPEED_EASE_SECONDS); // sin saltos al cambiar de velocidad
      clock = Math.min(clock + seconds * speed * Math.min(1, remaining / EASE_SECONDS), Math.max(clock, drawing.tope ? drawing.tope(loaded) : Infinity));
      remaining -= seconds;
      paint();
      if (remaining <= .05) update();
    }
    const resting = () => remaining <= .05;
    function update() {
      const visible = seen && box.offsetHeight > 0; // en pantallas bajas la portada queda sin alto
      const on = wanted() && !!drawing && !isPaused() && !resting() && visible && !suspended && !document.hidden;
      if (on && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
      if (!on && frame) { cancelAnimationFrame(frame); frame = 0; }
      const state = isPaused() || resting() ? 'stopped' : 'moving';
      button.hidden = !(wanted() && box.offsetHeight > 0 && (drawing || (isPaused() && goodConnection() && canDraw())));
      if (button.dataset.state !== state) { button.dataset.state = state; button.querySelector('span').textContent = LABELS[state]; }
      box.dataset.moving = String(on);
      if (wanted() && !drawing && !isPaused() && visible && !suspended && !document.hidden) load();
    }
    async function load() {
      if (loading || !goodConnection()) return;
      loading = true;
      const mine = session, { scene } = session, current = () => session === mine && wanted();
      try {
        await pageReady;
        const [first] = await Promise.all([loadPart(scene.parts[0], FIRST_PART_MS), loadScript(scene.script)]);
        if (!current()) return;
        const made = root.Scenes[scene.name].crear(canvas, { arrival, stay });
        if (!made) throw new Error('sin WebGL');
        made.suma(0, ...first); drawing = made; loaded = 1;
        canvas.hidden = false; paint(); canvas.classList.add('ready');
        update();
        for (let i = 1; i < scene.parts.length; i++) { // de a uno; si uno falla, el movimiento se queda en lo ya cargado
          const part = await loadPart(scene.parts[i]);
          if (!current() || drawing !== made) return;
          made.suma(i, ...part); loaded = i + 1;
        }
      } catch { if (session === mine && !drawing) { failed = true; update(); } }
      finally { if (session === mine) loading = false; }
    }
    // Suelta la memoria gráfica. Un lienzo ya usado no se reutiliza: se cambia por uno nuevo.
    function release() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0; loaded = 0; loading = false;
      if (drawing) { const g = canvas.getContext('webgl'), lose = g && g.getExtension('WEBGL_lose_context'); drawing = null; if (lose) lose.loseContext(); }
      const fresh = canvas.cloneNode(false);
      fresh.hidden = true; fresh.classList.remove('ready');
      canvas.replaceWith(fresh); canvas = fresh;
      canvas.addEventListener('webglcontextlost', () => { if (canvas !== fresh || !drawing) return; drawing = null; failed = true; fresh.hidden = true; update(); });
    }
    function drawStill() {
      const src = invites() && session.scene && session.scene.still ? session.scene.still : session.cover;
      if (image.getAttribute('src') !== src) image.src = src;
    }
    function show(next) {
      const shown = next && next.cover ? next : null;
      if (shown !== session) {
        session = shown; clock = 0; speed = targetSpeed = 1; remaining = Infinity; failed = false;
        release();
        if (session) {
          drawStill();
          image.style.objectPosition = session.scene && session.scene.focus ? `50% ${session.scene.focus}%` : '';
          credit.textContent = session.credit ? `Imagen: ${session.credit}` : ''; credit.hidden = !session.credit;
          box.classList.toggle('animated', !!session.scene);
        } else image.removeAttribute('src');
      }
      box.hidden = !session;
      update();
    }
    button.addEventListener('click', () => {
      if (resting()) { remaining = Infinity; choice = '0'; } else choice = isPaused() ? '0' : '1';
      try { localStorage.setItem(PAUSED, choice); } catch { /* vale solo para esta visita */ }
      covers.forEach(c => c.update());
    });
    if (root.IntersectionObserver) new IntersectionObserver(entries => { seen = entries[entries.length - 1].intersectionRatio >= .5; update(); }, { threshold: [0, .5, 1] }).observe(box);
    if (root.ResizeObserver) new ResizeObserver(() => { paint(); update(); }).observe(box);
    const me = {
      show, update,
      refresh() { if (!session) return; if (!wanted()) release(); drawStill(); update(); },
      pace(value) { targetSpeed = value; },
      suspend(value) { suspended = value; update(); },
      // Frena de a poco hasta quedar quieta en esa cantidad de segundos.
      settle(seconds) { if (remaining === Infinity) remaining = seconds; update(); }
    };
    covers.push(me);
    return me;
  }
  document.addEventListener('visibilitychange', () => covers.forEach(c => c.update()));
  root.addEventListener('online', () => covers.forEach(c => c.update()));
  if (still.addEventListener) still.addEventListener('change', () => covers.forEach(c => c.refresh()));
  // Vuelve a como estaba antes de elegir (al borrar los datos).
  const forget = () => { choice = null; covers.forEach(c => c.refresh()); };
  root.Cover = { create, forget, PAUSED, slowFrame: 100 }; // slowFrame: milisegundos por cuadro desde los que se deja la fija
})(window);
