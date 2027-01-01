// Interfaz de la web: depende de brand.js, profile.js, backup.js, catalog.js, sequence.js y breath.js (cargados antes).
const { localDay, cleanProfile, dayCounted, recordSession, startNewPurpose, onlyBreathed, profileStats, toggleFavorite, lastHeard, STORAGE_KEYS, allStorageKeys, loadProfile } = window.Profile;

// ===== 1. Foco: el anillo se muestra al usar el teclado, no al tocar =====
document.addEventListener('pointerdown', () => document.documentElement.classList.add('using-pointer'), true);
document.addEventListener('keydown', () => document.documentElement.classList.remove('using-pointer'), true);

// ===== 2. Pantallas: cada sección .view es una pantalla con su propia dirección (#guiadas), y el botón Atrás vuelve a la anterior =====
const views = [...document.querySelectorAll('.view')];
const tabs = [...document.querySelectorAll('.tab')];
const HOME_VIEW = 'hoy';
const appInfo = document.querySelector('#app-info'); // información de la app: aparte de lo que es de la persona
// Direcciones de la versión anterior, por si alguien las guardó.
const OLD_ROUTES = { inicio:'hoy', explorar:'guiadas', practica:'respirar', 'sin-voz':'respirar', sonido:'respirar', esencia:'sobre', contacto:'sobre' };
const scrollByView = {};
// «Volver» lleva siempre a la pantalla de donde vino la persona. Se anota al entrar por un enlace del contenido (en el historial y aquí);
// por la barra no hay adónde volver. Abierta por su dirección, una pantalla interna vuelve a la que la contiene (el href de su .back).
const cameFrom = {};
// Cada entrada por la portada es una visita nueva. Los pasos del historial llevan su marca, para reconocer los de una visita anterior.
const entered = document.querySelector('#opening').open;
const VISIT = (!entered && history.state && history.state.visit) || `${Date.now()}`;
const stepState = (extra, from = cameFrom[currentView]) => ({ ...extra, visit:VISIT, ...(from ? { from } : {}) });
const readOrigin = name => { const from = history.state && history.state.from; cameFrom[name] = views.some(v => v.id === from) ? from : ''; };
const screenName = id => { const own = tabs.find(t => t.hash === `#${id}`); return own ? own.textContent.trim() : document.querySelector(`#${id} h1`).textContent; };
// Dentro de otra app con barra propia arriba (margen superior sin estar instalada) se desplaza main y no la página: ver «under-bar» en css/app.css.
const page = document.documentElement, mainArea = document.querySelector('main'), topInset = document.querySelector('#top-inset');
const scroller = () => getComputedStyle(mainArea).position === 'fixed' ? mainArea : null;
const scrolled = () => { const area = scroller(); return area ? area.scrollTop : window.scrollY; };
function scrollPage(y) { const area = scroller(); if (area) area.scrollTop = y; else window.scrollTo(0, y); }
function checkTopInset() {
  if (topInset.offsetHeight === 0 || isStandalone() || page.classList.contains('under-bar')) return;
  const y = Math.max(0, scrolled());
  page.classList.add('under-bar'); if (y < 1) fitProfile(); scrollPage(y);
  status.textContent = status.textContent.replace(LOCK_HINT, lockHint()); // por si el margen llega con el reproductor ya abierto
}
// Tu perfil no siempre entra entero. Al abrirlo, si la barra corta una opción de la lista, se reparte un poco de aire entre los bloques
// de arriba (hasta 50 puntos en total) para que esa opción empiece debajo de la barra. No se recalcula mientras la persona lo usa.
const profileView = document.querySelector('#perfil');
function fitProfile() {
  profileView.style.removeProperty('--air');
  if (profileView.hidden || !matchMedia('(max-width:559px)').matches) return;
  const bar = document.querySelector('.tabbar').getBoundingClientRect().top - scrolled(); // como se ve al entrar, sin desplazar
  const shown = [...profileView.querySelectorAll('.list-item')].filter(el => el.offsetHeight);
  const cut = shown.find(el => { const { top, bottom } = el.getBoundingClientRect(); return top < bar - 1 && bottom > bar + 1; });
  if (!cut) return;
  const blocks = [...profileView.children].filter(el => el.offsetHeight), above = blocks.indexOf(cut.closest('.list'));
  profileView.style.setProperty('--air', `${Math.ceil((bar - cut.getBoundingClientRect().top) / above * 10) / 10}px`);
}
window.addEventListener('resize', () => { if (scrolled() < 1) fitProfile(); }); // al desplazar, Safari esconde sus barras: ahí no se mueve nada
if (document.fonts) document.fonts.ready.then(() => { if (scrolled() < 1) fitProfile(); }); // la letra de los títulos puede llegar después

let currentView = '';
function viewFromHash() {
  const id = decodeURIComponent(location.hash.slice(1)), name = OLD_ROUTES[id] || id;
  const view = views.find(v => v.id === name);
  return view && (!view.dataset.feature || window.Catalog.FEATURES[view.dataset.feature]) ? name : HOME_VIEW;
}
function showView(name, { focus = true, scroll = 0 } = {}) {
  if (currentView) scrollByView[currentView] = scrolled();
  if (currentView === 'borrar') { resetErase(); eraseStatus.textContent = ''; } // un borrado sin confirmar no queda armado
  currentView = name;
  let view;
  views.forEach(v => { v.hidden = v.id !== name; if (!v.hidden) view = v; });
  const section = view.dataset.parent || name;
  tabs.forEach(t => { if (t.hash === `#${section}`) t.setAttribute('aria-current', t.hash === `#${name}` ? 'page' : 'true'); else t.removeAttribute('aria-current'); });
  const ownTab = tabs.find(t => t.hash === `#${name}`);
  appInfo.hidden = !ownTab;
  const back = view.querySelector('.back');
  if (back) {
    back.hidden = !!ownTab && !cameFrom[name];
    back.setAttribute('aria-label', `Volver a ${screenName(cameFrom[name] || back.hash.slice(1))}`);
  }
  const heading = view.querySelector('h1');
  document.title = `${name === HOME_VIEW ? 'Hoy' : heading.textContent} · ${BRAND.name}`;
  if (name === 'guiadas' && narrowed()) drawGuided(); // lo recién escuchado sale de «Sin escuchar» al volver a entrar, no bajo el dedo
  if (name === 'perfil') fitProfile();
  if (name === 'sin-conexion') openOffline();
  scrollPage(scroll);
  // El foco va al título: el lector de pantalla anuncia dónde está y Tab sigue desde ahí.
  if (focus) heading.focus({ preventScroll:true });
}
function goTo(name, from = '') {
  if (name === currentView) { scrollPage(0); document.querySelector(`#${name} h1`).focus({ preventScroll:true }); return; }
  cameFrom[name] = from;
  try { history.pushState(stepState({}, from), '', `#${name}`); } catch { /* sin historial (vista incrustada): la pantalla cambia igual */ }
  showView(name);
}
function goBack(link) {
  const here = currentView, from = cameFrom[here];
  if (!from) { goTo(link.hash.slice(1)); return; }
  const show = () => { if (currentView === here) showView(from, { scroll:scrollByView[from] || 0 }); };
  if (!(history.state && history.state.from === from)) { show(); return; }
  history.back(); // igual que el botón Atrás
  const late = setTimeout(show, 400); // por si el historial no respondió
  window.addEventListener('popstate', () => clearTimeout(late), { once:true }); // si respondió, no saca a quien volvió a entrar enseguida
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  const name = link.hash.slice(1);
  if (link.matches('.view .back')) goBack(link);
  else if (views.some(v => v.id === name)) goTo(name, link.matches('.tab') ? '' : currentView);
  else document.querySelector('#contenido').focus();
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
// popstate cubre Atrás, Adelante y un cambio de dirección a mano.
window.addEventListener('popstate', () => {
  // Un paso de una visita anterior no abre su pantalla: pasa a ser Hoy y se sigue de largo.
  if (history.state && history.state.visit && history.state.visit !== VISIT) {
    try { history.replaceState({ visit:VISIT }, '', `#${HOME_VIEW}`); } catch { /* sin historial */ }
    if (currentView !== HOME_VIEW) showView(HOME_VIEW);
    history.back(); return;
  }
  // Con un aviso abierto, Atrás solo cierra el aviso.
  const notice = [...document.querySelectorAll('dialog[open]')].find(d => d !== dialog && d !== breath.dialog);
  if (notice && !ignoreBack) {
    notice.close();
    try { history.pushState(stepState(playerOpen() ? { player:true } : {}), '', `#${currentView}`); } catch { /* sin historial */ }
    return;
  }
  if (handlePlayerBack()) return;
  const name = viewFromHash();
  if (name !== currentView) { readOrigin(name); showView(name, { scroll:scrollByView[name] || 0 }); }
});

// ===== 3. Estado persistente =====
const PROFILE_STORAGE = STORAGE_KEYS.current;
let journeyState, journeyStorageAvailable;
try { ({ state: journeyState, available: journeyStorageAvailable } = loadProfile(localStorage)); }
catch { journeyState = cleanProfile(null); journeyStorageAvailable = false; } // localStorage bloqueado por el navegador
function persistJourneys() {
  try { localStorage.setItem(PROFILE_STORAGE, JSON.stringify(journeyState)); journeyStorageAvailable = true; }
  catch { journeyStorageAvailable = false; }
}
const categories = { general:'Respirar', dormir:'Dormir', estres:'Estrés', meditacion:'Meditación', cosmica:'Meditación Cósmica', musica:'Música' };
const daysLabel = n => n === 1 ? '1 día' : `${n} días`;
const minutesLabel = n => n === 1 ? '1 minuto' : `${n} minutos`;

// ===== 4. Catálogo de audio: cada sesión es un archivo que el sistema sigue reproduciendo con la pantalla apagada =====
const AUDIO_BASE = 'audio/';
const ARTWORK = BRAND.artwork;
// Meditaciones guiadas y orden de la serie: js/catalog.js.
const { GUIDED_SESSIONS, SERIES_LENGTH, COLLECTIONS, BREATH, TOROID, SQUARE, NIGHT, BREATHS, FEATURES } = window.Catalog;
const { todayPlan } = window.Sequence;
function sessionInfo(id) {
  const guided = GUIDED_SESSIONS[id];
  return { id, title:guided.title, artwork:guided.artwork || ARTWORK, src:AUDIO_BASE + guided.file, target:guided.seconds, minutes:wholeMinutes(guided.seconds), label:`${numberLabel(guided)}\ncon la voz de ${BRAND.voice}` };
}

// Portadas: fijas en las listas; con movimiento en Hoy y al abrir la meditación, si la sesión tiene scene.
const todayCover = window.Cover.create(document.querySelector('#today-cover'), { arrival:10 });
const playerCover = window.Cover.create(document.querySelector('#player-cover'), { arrival:22, stay:true }); // la luz llega antes de aquietarse y se queda

// ===== 5. Reproductor: el audio marca el tiempo y la página solo lo acompaña =====
const dialog = document.querySelector('#practice-dialog');
const dialogTitle = document.querySelector('#dialog-title');
const startButton = document.querySelector('#start-practice');
const resetButton = document.querySelector('#reset-practice');
const orbit = document.querySelector('.breathing-orbit');
const phase = document.querySelector('#phase');
const timer = document.querySelector('.timer');
const status = document.querySelector('#practice-status');
const starControl = document.querySelector('#star-control');
const practiceNote = document.querySelector('#practice-journey-note');
const finishButton = document.querySelector('#finish-practice');
const closeLabel = document.querySelector('#close-label');
const playerText = document.querySelector('#player-text');
const playerNotice = document.querySelector('#player-notice');
const sessionLabel = document.querySelector('#session-label');
const player = document.querySelector('#session-audio');
let practiceId = Object.keys(GUIDED_SESSIONS)[0], practiceRecorded = false, running = false;
let current = null /* la pone reset(), al final de este archivo */, loadedSrc = '', uiTimer = null, lastPosition = 0, expectedEnd = 0;
const VOICE_MOTION_SECONDS = 50;
let resumeAt = 0, waitingTimer = null, waitingAudio = false; // punto para retomar si se corta internet, y aviso de espera
// Minutos enteros, sin redondear hacia arriba: las tarjetas dicen el mismo número con que empieza el reloj (15:33 es «15 min»).
const wholeMinutes = seconds => Math.max(1, Math.floor(Math.ceil(seconds) / 60));
const formatTime = seconds => { const s = Math.max(0, Math.ceil(seconds)); return `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`; };
const position = () => Number.isFinite(player.currentTime) ? player.currentTime : 0;
const reachedEnd = () => player.ended || position() >= current.target - .5;
// Controles en la pantalla de bloqueo: título, imagen, tiempo y play/pausa. Sin adelantar ni saltar.
// Son uno solo para toda la página: cada práctica borra lo de la anterior al empezar y lo suyo al cerrarse.
const lockScreen = {
  session: (typeof navigator !== 'undefined' && navigator.mediaSession) || null,
  // Una función que falte en este navegador no impide que el audio suene.
  attempt(action) { if (this.session) try { action(this.session); } catch { /* Media Session parcial */ } },
  show({ title, artist, album = '', artwork, play, pause }) {
    this.clearTime();
    this.attempt(ms => { if (typeof MediaMetadata !== 'undefined') ms.metadata = new MediaMetadata({ title, artist, album, artwork:[{ src:artwork, sizes:'512x512', type:'image/jpeg' }] }); });
    this.handle({ play, pause });
  },
  handle({ play = null, pause = null }) {
    for (const [name, action] of Object.entries({ play, pause, seekbackward:null, seekforward:null, seekto:null, previoustrack:null, nexttrack:null })) this.attempt(ms => ms.setActionHandler(name, action));
  },
  state(value) { this.attempt(ms => { ms.playbackState = value; }); },
  time(audio, duration = audio.duration) {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    this.attempt(ms => ms.setPositionState({ duration, playbackRate:audio.playbackRate || 1, position:Math.min(audio.currentTime, duration) }));
  },
  clearTime() { this.attempt(ms => ms.setPositionState()); },
  clear() { this.state('none'); this.clearTime(); this.attempt(ms => { ms.metadata = null; }); this.handle({}); }
};
function setRunningUI(on) {
  playerCover.pace(on ? .5 : 1); // con la voz, a media velocidad, y después se aquieta solo
  if (on) playerCover.settle(VOICE_MOTION_SECONDS);
  if (on && !playerText.querySelector('details[open]')) dialog.scrollTop = 0; // al empezar, el tiempo a la vista
  running = on; dialog.classList.toggle('playing', on); starControl.setAttribute('aria-pressed', String(on));
  clearInterval(uiTimer); uiTimer = on ? setInterval(render, 250) : null;
}
function setMediaSession() {
  lockScreen.show({ title:current.title, artist:BRAND.voice, album:categories[GUIDED_SESSIONS[practiceId].category], artwork:current.artwork, play:playFromLock, pause:() => { player.pause(); } });
}
// El mismo tiempo que muestra el reloj: la campana del final queda afuera de la cuenta.
function updatePositionState() { if (dialog.open && !resumeAt) lockScreen.time(player, Math.min(player.duration, current.target)); }
// ===== 5b. Espiral contador: se llena del exterior a la luz central; al final, estrellas blancas y doradas =====
const spiral = window.Spiral.parsePath(document.querySelector('.spiral-track').getAttribute('d')); // las tres espirales comparten el trazo
const practiceFill = document.querySelector('#practice-fill');
const fillPractice = window.Spiral.createFill(practiceFill, spiral);
const practiceGlow = document.querySelector('#practice-glow'), practiceHead = document.querySelector('#practice-head'); // resplandor y punta del trazo
const fillGlow = window.Spiral.createFill(practiceGlow, spiral);
const practiceLight = document.querySelector('#star-control .umbral-light');
const starsCanvas = document.querySelector('#practice-stars');
const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let pendingCelebration = false;
function drawSpiral(ratio) {
  const r = Math.max(0, Math.min(1, ratio));
  fillPractice(r);
  fillGlow(r);
  const [x, y] = window.Spiral.pointAt(spiral, r);
  practiceHead.setAttribute('cx', x.toFixed(2)); practiceHead.setAttribute('cy', y.toFixed(2));
  practiceHead.style.opacity = r > 0 ? '' : '0';
  // Al comienzo el tramo es más corto que la luz de la punta y asomaba detrás como otra mancha: aparece de a poco, cuando ya se ve como estela.
  const trail = Math.max(0, Math.min(1, (r * spiral.total - 6) / 16));
  practiceFill.style.opacity = trail < 1 ? trail.toFixed(2) : ''; practiceGlow.style.opacity = trail < 1 ? (trail * .2).toFixed(3) : '';
  if (practiceLight && practiceLight.style) practiceLight.style.transform = `translate(-50%,-50%) scale(${(1 + r * 1.6).toFixed(3)})`;
  orbit.classList.toggle('complete', r >= 1);
}
// Partículas en canvas: 36 estrellas de cuatro puntas que salen despacio del centro y se apagan en menos de 5 s (WCAG 2.2.2).
function celebrate() {
  if (typeof document !== 'undefined' && document.hidden) { pendingCelebration = true; return; }
  pendingCelebration = false;
  if (reducedMotion() || !starsCanvas || !starsCanvas.getContext || typeof requestAnimationFrame !== 'function') return;
  const ctx = starsCanvas.getContext('2d'); if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), box = starsCanvas.getBoundingClientRect();
  starsCanvas.width = box.width * dpr; starsCanvas.height = box.height * dpr; ctx.scale(dpr, dpr);
  const cx = box.width / 2, cy = box.height / 2, squash = Math.min(1, orbit.offsetHeight / 2 / 130), /* a lo alto no pasan de la espiral: el título queda limpio */ colors = ['#FFFFFF', '#FCE794', '#E0B05C', '#F4DCA9'];
  const stars = Array.from({ length:36 }, () => {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 90;
    return { a, v, size: 1.5 + Math.random() * 2.5, color: colors[Math.floor(Math.random() * colors.length)], spin: Math.random() * Math.PI, delay: Math.random() * 0.9 };
  });
  const start = performance.now(), life = 3.4;
  (function frame(now) {
    const el = (now - start) / 1000; ctx.clearRect(0, 0, box.width, box.height);
    for (const s of stars) {
      const t = el - s.delay; if (t < 0) continue;
      const k = Math.min(1, t / life), d = s.v * (1 - Math.pow(1 - k, 3));
      const x = cx + Math.cos(s.a) * d, y = cy + Math.sin(s.a) * d * squash, alpha = Math.sin(Math.PI * k) * .85, r = s.size * (1 - k * 0.5);
      ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = s.color; ctx.translate(x, y); ctx.rotate(s.spin + t * .2);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.35 : r * 1.6, an = i * Math.PI / 4; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
      ctx.closePath(); ctx.shadowColor = s.color; ctx.shadowBlur = 6; ctx.fill(); ctx.restore();
    }
    if (el < life + 0.9) requestAnimationFrame(frame); else ctx.clearRect(0, 0, box.width, box.height);
  })(start);
}
// Meditación a medias: cada una guarda su punto hasta que se completa o se empieza de nuevo.
// Hoy la propone primero solo durante 12 horas; en Guiadas y al abrirla, siempre se puede seguir.
const UNFINISHED_STORAGE = 'app-meditacion.a-medias.v2', UNFINISHED_BEFORE = 'app-meditacion.a-medias.v1'; // v1 guardaba una sola
const UNFINISHED_RECENT = 12 * 60 * 60 * 1000;
let savedPosition = 0;
function readUnfinished() {
  try {
    const saved = JSON.parse(localStorage.getItem(UNFINISHED_STORAGE));
    if (saved && typeof saved === 'object') return saved;
    const before = JSON.parse(localStorage.getItem(UNFINISHED_BEFORE));
    return before && before.src ? { [before.src]: { position: before.position, at: before.at } } : {};
  } catch { return {}; }
}
function writeUnfinished(all) {
  try { localStorage.setItem(UNFINISHED_STORAGE, JSON.stringify(all)); localStorage.removeItem(UNFINISHED_BEFORE); } catch { /* sin almacenamiento no se puede retomar */ }
}
function saveUnfinished() {
  if (practiceRecorded || position() < 5) return;
  savedPosition = position();
  writeUnfinished({ ...readUnfinished(), [current.src]: { position: Math.floor(savedPosition), at: Date.now() } });
}
function clearUnfinished() {
  savedPosition = 0;
  const { [current.src]: _, ...others } = readUnfinished();
  writeUnfinished(others);
}
// Segundos ya escuchados de esa sesión, o 0 si no hay nada válido para retomar.
function unfinishedPosition(session, maxAge = Infinity) {
  const saved = readUnfinished()[session.src]; if (!saved) return 0;
  const age = Date.now() - saved.at;
  return age >= 0 && age < maxAge && saved.position >= 5 && saved.position < session.target - 5 ? saved.position : 0;
}
// Con espacios que no se cortan: si no entra en el renglón, «faltan 9 min» baja entero.
const minutesLeft = (session, heard) => `faltan\u00a0${wholeMinutes(session.seconds - heard)}\u00a0min`;
function render() {
  const t = resumeAt || position(); // a medias y sin sonar todavía, el audio está en cero: vale el lugar guardado
  timer.textContent = formatTime(current.target - t);
  drawSpiral(t / current.target);
  if (running && !practiceRecorded) phase.textContent = waitingAudio ? '' : 'Escucha y déjate guiar'; // sin sonido no hay nada que escuchar
  updatePositionState();
  checkCompletion();
}
// Se registra al llegar al final, aunque el aviso llegue con la página dormida.
function checkCompletion() {
  if (practiceRecorded || !reachedEnd()) return;
  phase.textContent = 'Meditación completa';
  timer.textContent = '00:00';
  drawSpiral(1); celebrate(); clearUnfinished();
  // La campana final puede seguir sonando: ya no hay nada que pausar, así que se ofrece volver o repetir.
  setRunningUI(false);
  startButton.textContent = 'Repetir'; starControl.setAttribute('aria-label', 'Repetir');
  recordPracticeDay(); syncPlayer();
}
// Antes de empezar se ven el aviso, la nota del propósito y el texto; al sonar queda solo lo necesario.
function syncPlayer() {
  const started = running || position() > 0 || resumeAt > 0;
  closeLabel.textContent = (running || position() > 0) && !practiceRecorded ? 'Salir' : 'Volver';
  playerNotice.hidden = started; practiceNote.hidden = started && !practiceRecorded;
  finishButton.hidden = !practiceRecorded; dialog.classList.toggle('finished', practiceRecorded);
  // Al terminar, lo principal es volver; repetir queda como segunda opción.
  startButton.className = practiceRecorded ? 'secondary-button' : 'button';
  if (practiceRecorded) resetButton.hidden = true; // «Repetir» ya empieza de nuevo
}
// Los botones quedan fijos abajo. Si en este estado no entra todo, se achica la espiral y después la portada: ningún texto queda tapado.
const SMALLEST_SPIRAL = 56, SMALLEST_COVER = 134, /* 50 de la barra y 84 de imagen */ WIDEST_COVER = 5.2; // más apaisada que eso, la portada no se entiende
const BAR_FITS = 15; // ancho, en rem, para que «Salir» y el control de la imagen entren en un renglón
const playerBody = document.querySelector('.player-body'), playerActions = dialog.querySelector('.dialog-actions');
function fitPlayer() {
  if (!dialog.open || dialog.scrollTop > 0) return;
  orbit.style.width = orbit.style.height = ''; dialog.style.removeProperty('--cover-h');
  dialog.classList.remove('no-spiral', 'no-cover', 'only-time', 'scrolls');
  const covered = () => Math.ceil(Math.max(...[...playerBody.children].map(el => el.getBoundingClientRect().bottom)) - playerActions.getBoundingClientRect().top - .05);
  const AIR = 8; // separación entre el último texto y el botón, mientras haya portada o espiral para ceder
  let extra = covered() + AIR;
  // Con letra muy grande, «Salir» y el control de la imagen se encimarían: la portada cede su lugar.
  if (dialog.clientWidth < BAR_FITS * parseFloat(getComputedStyle(document.documentElement).fontSize)) { dialog.classList.add('no-cover'); extra = covered() + AIR; }
  const smallest = Math.max(SMALLEST_COVER, Math.ceil(dialog.clientWidth / WIDEST_COVER));
  const shrinkCover = () => {
    const cover = document.querySelector('#player-cover').offsetHeight - topInset.offsetHeight; // --cover-h no cuenta el margen de arriba
    if (extra > 0 && cover > smallest) { dialog.style.setProperty('--cover-h', `${Math.max(smallest, cover - extra)}px`); extra = covered() + AIR; }
  };
  const shrinkSpiral = () => {
    const spiral = orbit.offsetHeight;
    if (extra > 0 && spiral > SMALLEST_SPIRAL) { orbit.style.width = orbit.style.height = `${Math.max(SMALLEST_SPIRAL, spiral - extra)}px`; extra = covered() + AIR; }
  };
  // Antes de empezar manda la portada; sonando, la espiral, que muestra el avance.
  for (const shrink of dialog.classList.contains('playing') ? [shrinkCover, shrinkSpiral] : [shrinkSpiral, shrinkCover]) shrink();
  // Si ni así entra, se van de a uno los adornos; lo último que se tapa es el tiempo.
  for (const step of ['no-spiral', 'no-cover', 'only-time', 'scrolls']) {
    if (covered() <= 0) break;
    if (step === 'no-cover') dialog.style.removeProperty('--cover-h');
    dialog.classList.add(step);
  }
}
if (window.ResizeObserver) {
  const bar = document.querySelector('.tabbar');
  new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${bar.offsetHeight}px`)).observe(bar, { box:'border-box' }); // también si solo cambia su margen de abajo
  new ResizeObserver(checkTopInset).observe(topInset); // el margen puede llegar o cambiar con la página ya abierta
  const changes = new ResizeObserver(fitPlayer);
  [dialog, topInset, playerActions, document.querySelector('#player-cover .cover-pause'), sessionLabel, dialogTitle, phase, status, practiceNote].forEach(el => changes.observe(el));
}
// La app de Claude en el iPhone corta el sonido al apagar la pantalla; Safari no (visto por una alumna, 29/12/2026). Ahí no se promete lo contrario.
// Revisar al publicar con dirección propia.
const LOCK_HINT = 'Puedes bloquear la pantalla: la meditación sigue sonando.', SAFARI_HINT = 'Para seguir escuchando con la pantalla apagada, abre este enlace en Safari.';
const soundStopsOnLock = () => isIOS() && page.classList.contains('under-bar');
const lockHint = () => soundStopsOnLock() ? SAFARI_HINT : LOCK_HINT;
function reset() {
  player.pause();
  lastPosition = 0; expectedEnd = 0; resumeAt = 0; waitingAudio = false; practiceRecorded = false; clearTimeout(waitingTimer);
  if (loadedSrc) { try { player.currentTime = 0; } catch { /* sin metadatos aún */ } }
  setRunningUI(false);
  current = sessionInfo(practiceId);
  dialogTitle.textContent = current.title;
  drawSpiral(0); showConfirm(false);
  sessionLabel.textContent = current.label;
  phase.textContent = '';
  timer.textContent = formatTime(current.target);
  status.textContent = `Usa auriculares si puedes. ${lockHint()}`;
  startButton.textContent = 'Comenzar'; resetButton.hidden = true;
  starControl.setAttribute('aria-label','Comenzar');
  syncPlayer();
}
function updatePracticeNote(alreadySaid = false) { // alreadySaid: el renglón de arriba ya dice que el día estaba sumado
  const s = profileStats(journeyState), todayDone = dayCounted(journeyState, localDay());
  practiceNote.textContent = s.complete ? `Propósito de ${daysLabel(journeyState.target)} cumplido. Esta práctica queda en tu historial.`
    : todayDone ? `Tu propósito: ${s.count} de ${daysLabel(journeyState.target)}.${alreadySaid ? '' : ' Hoy ya sumaste tu día.'}`
    : `Tu propósito: ${s.count} de ${daysLabel(journeyState.target)}. Completa esta meditación para sumar el día de hoy.`;
}
// El reproductor suma un paso al historial: Atrás lo cierra (o pregunta) en lugar de cambiar la pantalla de atrás.
let ignoreBack = false;
const playerOpen = () => dialog.open || breath.dialog.open;
const playerInHistory = () => !!(history.state && history.state.player);
function pushPlayer() { try { history.pushState(stepState({ player:true }), ''); } catch { /* sin historial: se cierra con «Volver» */ } }
function handlePlayerBack() {
  if (ignoreBack) { ignoreBack = false; if (playerOpen() && !playerInHistory()) pushPlayer(); return playerOpen(); }
  if (!playerOpen()) return playerInHistory();
  if (playerInHistory()) return true;
  if (breath.dialog.open) { if (breath.requestClose()) pushPlayer(); return true; }
  if (needsExitConfirm()) { pushPlayer(); askConfirm('exit'); } else dialog.close();
  return true;
}
function openPractice(id) {
  practiceId = id;
  reset(); updatePracticeNote();
  const guided = GUIDED_SESSIONS[id];
  playerText.replaceChildren(...(offlineOn ? [downloads.line(id)] : []), ...(guided.transcript ? [transcriptBlock(guided)] : []));
  const heard = unfinishedPosition(current);
  if (heard) {
    resumeAt = heard; resetButton.hidden = false;
    timer.textContent = formatTime(current.target - heard); drawSpiral(heard / current.target);
    phase.textContent = 'Quedó a medias'; status.textContent = `Puedes seguir donde quedaste o empezar de nuevo.${soundStopsOnLock() ? ` ${SAFARI_HINT}` : ''}`;
    startButton.textContent = 'Continuar'; starControl.setAttribute('aria-label', 'Continuar');
    syncPlayer();
  }
  playedHere = false;
  todayCover.suspend(true);
  playerCover.show(guided.scene ? guided : null);
  dialog.showModal(); dialog.scrollTop = 0; pushPlayer();
}
function play() {
  if (practiceRecorded && reachedEnd()) reset();
  if (loadedSrc !== current.src) { player.src = current.src; player.preload = 'auto'; loadedSrc = current.src; lastPosition = 0; }
  else if (resumeAt && player.readyState > 0) { lastPosition = resumeAt; resumeAt = 0; player.currentTime = lastPosition; } // el archivo ya está cargado: «loadedmetadata» no vuelve a avisar
  setMediaSession();
  status.textContent = 'Preparando el audio…';
  const attempt = player.play();
  if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {
    setRunningUI(false);
    // Si el archivo no cargó, el evento «error» ya dejó su mensaje: no lo pisamos.
    if (!player.error) status.textContent = `No se pudo iniciar el audio. Toca «${startButton.textContent}» para intentarlo de nuevo.`;
  });
}
// Desde el teléfono bloqueado o los auriculares hace lo mismo que el botón: ya completa, empieza otra vez con su reloj en marcha; con una pregunta abierta, la cierra y sigue.
function playFromLock() { if (!exitConfirm.hidden) { showConfirm(false); resumeAfterConfirm = false; } if (!running || player.paused) play(); } // «running» cambia un instante después de la pausa: se mira también el audio
startButton.addEventListener('click', () => { if (running) player.pause(); else play(); });
starControl.addEventListener('click', () => startButton.click());
// Vuelve al principio y empieza a sonar: quien lo eligió no tiene que tocar «Comenzar».
function restart() { clearUnfinished(); reset(); startButton.focus(); play(); }
resetButton.addEventListener('click', () => { if (needsRestartConfirm()) askConfirm('restart'); else restart(); });
// Tras un corte de internet el archivo se vuelve a pedir: se retoma donde quedó, sin sumar tiempo no escuchado.
player.addEventListener('loadedmetadata', () => {
  if (!resumeAt) return;
  lastPosition = resumeAt; resumeAt = 0;
  player.currentTime = lastPosition;
});
player.addEventListener('waiting', () => {
  clearTimeout(waitingTimer);
  if (!running || practiceRecorded) return;
  waitingTimer = setTimeout(() => { waitingAudio = true; phase.textContent = ''; status.textContent = 'Esperando el audio. Si tarda, revisa tu conexión a internet.'; }, 1500);
});
player.addEventListener('playing', () => {
  clearTimeout(waitingTimer); waitingAudio = false;
  if (practiceRecorded || !dialog.open) return;
  playedHere = true;
  setRunningUI(true);
  expectedEnd = Date.now() + Math.max(0, current.target - position()) * 1000;
  startButton.textContent = 'Pausar'; resetButton.hidden = true;
  starControl.setAttribute('aria-label','Pausar');
  if (!practiceRecorded) status.textContent = ''; // sonando no hace falta leer nada: el consejo ya se vio antes de comenzar
  lockScreen.state('playing');
  syncPlayer(); render();
});
// Con el reproductor cerrado, el botón del teléfono bloqueado no vuelve a encender la meditación.
player.addEventListener('play', () => { if (!dialog.open) player.pause(); });
player.addEventListener('pause', () => {
  clearTimeout(waitingTimer);
  if (resumeAt) return;   // corte de internet: el aviso de error ya dejó su mensaje
  if (!dialog.open || player.ended || position() === 0) return;   // ya se salió, fin natural o reinicio: no es una pausa del usuario
  setRunningUI(false);
  lockScreen.state('paused');
  if (practiceRecorded) { startButton.textContent = 'Repetir'; starControl.setAttribute('aria-label','Repetir'); return; }
  saveUnfinished();
  phase.textContent = ''; status.textContent = 'En pausa. Retómala cuando quieras.'; resetButton.hidden = false;
  startButton.textContent = 'Continuar'; starControl.setAttribute('aria-label','Continuar');
});
player.addEventListener('ended', () => {
  setRunningUI(false); checkCompletion();
  startButton.textContent = 'Repetir'; starControl.setAttribute('aria-label','Repetir');
  lockScreen.state('none');
});
player.addEventListener('timeupdate', () => { if (!player.seeking) lastPosition = position(); if (running && Math.abs(position() - savedPosition) >= 5) saveUnfinished(); if (document.hidden) checkCompletion(); });
// Evita adelantar la sesión (por ejemplo desde la pantalla de bloqueo) para sumar el día sin escucharla.
player.addEventListener('seeking', () => { if (position() > lastPosition + 3) player.currentTime = lastPosition; });
player.addEventListener('error', () => {
  if (!loadedSrc) return;
  setRunningUI(false); clearTimeout(waitingTimer); waitingAudio = false; phase.textContent = '';
  if (!practiceRecorded) resumeAt = Math.max(resumeAt, lastPosition);
  status.textContent = resumeAt ? 'Se cortó el audio. Revisa tu conexión a internet y toca «Continuar»: la meditación sigue donde quedó.'
    : navigator.onLine === false && guidedIds.some(downloads.has) ? 'Estás sin internet y esta meditación no está descargada. En Guiadas puedes ver cuáles sí.'
    : 'No pudimos cargar el audio de esta sesión. Revisa tu conexión a internet y vuelve a intentarlo en unos minutos.';
  startButton.textContent = resumeAt ? 'Continuar' : 'Comenzar'; starControl.setAttribute('aria-label', resumeAt ? 'Continuar' : 'Comenzar');
  loadedSrc = ''; // el próximo intento vuelve a pedir el archivo
});
// Salir o reiniciar a mitad pide confirmación dentro del modal. El audio se pausa mientras se pregunta.
const exitConfirm = document.querySelector('#exit-confirm');
// Salir pregunta solo si se reprodujo algo en esta apertura; empezar de nuevo, siempre que haya algo que perder.
let playedHere = false;
// Al volver a una que quedó a medias, las dos opciones están a la vista y no hace falta preguntar.
const needsRestartConfirm = () => playedHere && !practiceRecorded && (position() > 0 || resumeAt > 0);
const needsExitConfirm = () => playedHere && !practiceRecorded && Math.max(position(), resumeAt) >= 5;
const exitLeave = document.querySelector('#exit-leave');
const confirmTexts = {
  exit: ['¿Salir de la meditación?', 'Tu lugar queda guardado: después puedes continuar o empezar de nuevo. El día se suma cuando llegas al final.', 'Salir'],
  restart: ['¿Empezar de nuevo?', 'La meditación vuelve al principio y se pierde lo que llevas escuchado.', 'Empezar de nuevo']
};
let confirmKind = 'exit', resumeAfterConfirm = false, goHomeOnClose = false;
// Mientras se pregunta, los controles de atrás quedan fuera del teclado y del lector de pantalla.
function showConfirm(open) {
  exitConfirm.hidden = !open;
  [...dialog.children].forEach(el => { if (el !== exitConfirm) el.inert = open; });
}
function askConfirm(kind) {
  confirmKind = kind;
  if (running) { resumeAfterConfirm = true; player.pause(); }
  const [title, text, action] = confirmTexts[kind];
  document.querySelector('#exit-title').textContent = title;
  document.querySelector('#exit-desc').textContent = text;
  exitLeave.textContent = action;
  showConfirm(true); document.querySelector('#exit-stay').focus();
}
function stayInPlayer() {
  showConfirm(false); startButton.focus();
  if (resumeAfterConfirm) { resumeAfterConfirm = false; play(); }
}
function requestClose() {
  if (!needsExitConfirm()) { dialog.close(); return; }
  askConfirm('exit');
}
dialog.querySelector('.close').addEventListener('click', requestClose);
finishButton.addEventListener('click', () => { goHomeOnClose = true; dialog.close(); });
dialog.addEventListener('cancel', event => { event.preventDefault(); if (!exitConfirm.hidden) { stayInPlayer(); return; } requestClose(); });
document.querySelector('#exit-stay').addEventListener('click', stayInPlayer);
exitLeave.addEventListener('click', () => {
  showConfirm(false); resumeAfterConfirm = false;
  if (confirmKind === 'restart') restart(); else dialog.close();
});
dialog.addEventListener('close', () => {
  playerCover.show(null); todayCover.suspend(false);
  reset(); lockScreen.clear();
  const home = goHomeOnClose; goHomeOnClose = false;
  backToScreen(home);
});
// Al cerrar un reproductor: Hoy y las listas se ponen al día y el foco queda en un lugar que se ve.
function backToScreen(home) {
  const heading = document.querySelector('#hoy-title').textContent, opener = document.activeElement;
  drawToday(); drawHeard(document); // los minutos que faltan se ven también en Guiadas
  if (playerInHistory()) { ignoreBack = true; history.back(); }
  if (home) leaveToHome();
  // Si Hoy cambió (por ejemplo, de la bienvenida a «Sigue donde quedaste»), se empieza a leer desde arriba.
  else if (currentView === HOME_VIEW && (heading !== document.querySelector('#hoy-title').textContent || !opener.getClientRects().length)) goTo(HOME_VIEW);
}
// Al terminar se vuelve a Hoy, que ya muestra el día sumado. Se espera a que el historial deje atrás el reproductor.
function leaveToHome() {
  if (!ignoreBack) { goTo(HOME_VIEW); return; }
  window.addEventListener('popstate', () => goTo(HOME_VIEW), { once:true });
}
// Con la pantalla apagada el audio continúa; al volver, la página se pone al día.
document.addEventListener('visibilitychange', () => { if (!document.hidden && dialog.open) { render(); if (pendingCelebration) celebrate(); } });

// Descargas para escuchar sin internet (sección 13). offlineOn: si este navegador puede guardarlas; en claude.ai, no.
let offlineOn = null; // todavía no se sabe
const downloads = window.Downloads.create({
  items: () => window.Offline.offlineItems(window.Catalog, BREATHS.map(p => breath.of(p))),
  onChange: () => { drawOffline(); if (shownFilter === 'descargadas' && currentView !== 'guiadas') drawGuided(); },
  say: text => { document.querySelector('#offline-status').textContent = text; },
  about: item => item.kind === 'guiada' ? minutesOf(item).replace(' ', '\u00a0') : ''
});

// ===== 6. Meditaciones guiadas =====
const guidedItems = document.querySelector('#guided-items');
// Texto de la meditación, para leerla sin audio. El archivo se pide recién al abrirlo.
function transcriptBlock(g) {
  const details = document.createElement('details'); details.className = 'guided-text';
  const summary = document.createElement('summary'); summary.textContent = 'Transcripción';
  const hint = document.createElement('span'); hint.className = 'visually-hidden'; hint.textContent = ` de «${g.title}»`;
  summary.appendChild(hint);
  const body = document.createElement('div'); body.className = 'guided-text-body'; body.setAttribute('aria-live', 'polite');
  details.append(summary, body);
  let state = 'empty';
  details.addEventListener('toggle', async () => {
    if (!details.open || state !== 'empty') return;
    state = 'loading'; body.textContent = 'Abriendo el texto…';
    let paragraphs;
    try {
      const response = await fetch(g.transcript);
      if (!response.ok) throw new Error(String(response.status));
      paragraphs = (await response.text()).split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
      state = 'ready';
    } catch {
      paragraphs = ['No pudimos abrir el texto. Revisa tu conexión, cierra este apartado y vuelve a abrirlo.'];
      state = 'empty';
    }
    body.replaceChildren(...paragraphs.map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
    if (state === 'ready') {
      const rights = document.createElement('p'); rights.className = 'guided-text-rights';
      rights.textContent = `© ${BRAND.voice}. Todos los derechos reservados.`;
      body.append(rights);
    }
  });
  return details;
}
// Número fijo de cada meditación («Meditación 02»): sale siempre de number, en js/catalog.js. Va en la lista y en el reproductor, no en Hoy: junto al día del propósito parecía que se salteaba una.
const numberLabel = g => `Meditación ${String(g.number).padStart(2, '0')}`;
const minutesOf = g => `${wholeMinutes(g.seconds)} min`;
function guidedCard(id) {
  const g = GUIDED_SESSIONS[id];
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'guided-item';
  const art = document.createElement(g.cover ? 'img' : 'span'); art.className = 'guided-cover';
  if (g.cover) { art.src = g.cover; art.alt = ''; art.loading = 'lazy'; }
  const text = document.createElement('span'); text.className = 'row-text';
  const number = document.createElement('span'); number.className = 'guided-number'; number.textContent = numberLabel(g);
  const title = document.createElement('span'); title.className = 'guided-title'; title.textContent = g.title;
  const meta = document.createElement('span'); meta.className = 'guided-meta'; // la completa drawHeard
  const heard = document.createElement('span'); heard.className = 'guided-heard'; heard.dataset.heard = id;
  const saved = document.createElement('span'); saved.className = 'guided-saved'; saved.dataset.saved = id; saved.textContent = 'Descargada'; saved.hidden = !downloads.has(id);
  text.append(number, title, meta, heard, saved);
  const icon = document.createElement('span'); icon.className = 'play-icon'; icon.setAttribute('aria-hidden', 'true');
  button.addEventListener('click', () => openPractice(id));
  if (!withTools) { button.append(art, text, icon); return button; }
  // Con favoritas, el símbolo de escuchar pasa a la portada y su lugar lo ocupa el corazón, que es otro botón.
  const cover = document.createElement('span'); cover.className = 'cover-play'; cover.append(art, icon);
  button.append(cover, text);
  const card = document.createElement('div'); card.className = 'guided-card';
  card.append(button, favoriteButton(id, g));
  return card;
}
function favoriteButton(id, g) {
  const heart = document.createElement('button');
  heart.type = 'button'; heart.className = 'favorite'; heart.dataset.favorite = id;
  heart.setAttribute('aria-label', `Favorita: ${numberLabel(g)}, ${g.title}`);
  heart.setAttribute('aria-pressed', String(journeyState.favorites.includes(id)));
  heart.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/></svg>';
  // En «Favoritas», la que se desmarca sigue a la vista hasta cambiar de filtro: un toque por error se deshace ahí mismo.
  heart.addEventListener('click', () => { heart.setAttribute('aria-pressed', String(toggleFavorite(journeyState, id))); persistJourneys(); });
  return heart;
}
// «Quedó a medias», o «Escuchada» con la última vez que se completó. Se actualiza sin rehacer la lista, para no perder el foco ni el texto abierto.
function drawHeard(root) {
  root.querySelectorAll('[data-heard]').forEach(el => {
    const session = GUIDED_SESSIONS[el.dataset.heard], halfway = unfinishedPosition(sessionInfo(el.dataset.heard));
    const last = lastHeard(journeyState, el.dataset.heard);
    el.classList.toggle('halfway', !!halfway);
    // A medias se dice solo lo que falta: con la duración total al lado, los dos números se confunden.
    el.parentElement.querySelector('.guided-meta').textContent = halfway ? `Con la voz de ${BRAND.voice}` : `${minutesOf(session)} · con la voz de ${BRAND.voice}`;
    el.hidden = !last && !halfway;
    el.textContent = halfway ? `Quedó a medias: ${minutesLeft(session, halfway)}` : !last ? '' : last === localDay() ? 'Escuchada hoy' : `Escuchada el ${formatDay(last)}`;
  });
  root.querySelectorAll('.guided-set').forEach(set => drawSetCount(set, set.querySelector('.guided-meta'), heardIds()));
}
// La lista va por número. El orden en que Hoy las propone es otro: SERIES, en js/catalog.js.
const guidedIds = Library.select(GUIDED_SESSIONS);
const withTools = Object.keys(GUIDED_SESSIONS).length >= Library.TOOLS_FROM;
const guidedSearch = document.querySelector('#guided-search'), guidedShow = document.querySelector('#guided-show'), guidedFound = document.querySelector('#guided-found');
let shownFilter = 'todas', shownDuration = null, shownTheme = null; // null = cualquiera
const filtersOn = () => [shownDuration, shownTheme].filter(Boolean).length;
const narrowed = () => shownFilter !== 'todas' || filtersOn() > 0;
const heardIds = () => new Set(journeyState.log.map(e => e.s).filter(Boolean));
function drawSetCount({ ids }, meta, heard) {
  const count = ids.filter(id => heard.has(id)).length;
  meta.textContent = `${ids.length} ${ids.length === 1 ? 'meditación' : 'meditaciones'}${count ? ` · ${count} ${count === 1 ? 'escuchada' : 'escuchadas'}` : ''}`;
}
function guidedSet({ name, ids }, open, heard) {
  const set = document.createElement('details'); set.className = 'guided-set'; set.open = open;
  const summary = document.createElement('summary'), title = document.createElement('h2'), meta = document.createElement('span'), list = document.createElement('div');
  title.textContent = name;
  meta.className = 'guided-meta'; set.ids = ids; drawSetCount(set, meta, heard);
  list.className = 'stack';
  // Las tarjetas se crean al abrir la serie: con más de 100, la pantalla aparece igual de rápido.
  const fill = () => { if (set.open && !list.childElementCount) { list.append(...ids.map(guidedCard)); drawHeard(list); } };
  set.addEventListener('toggle', fill);
  summary.append(title, meta); set.append(summary, list); fill();
  return set;
}
function showAll() { guidedSearch.value = ''; shownFilter = 'todas'; shownDuration = shownTheme = null; drawGuided(); }
function nothingFound(query) {
  const box = document.createElement('div'); box.className = 'stack';
  const all = document.createElement('button'); all.type = 'button'; all.className = 'secondary-button'; all.textContent = 'Ver todas';
  all.addEventListener('click', () => { showAll(); guidedSearch.focus(); });
  guidedFound.textContent = query ? `No encontramos «${query}»${narrowed() ? ' con lo que elegiste' : ''}. Prueba con otra palabra o con el número.`
    : filtersOn() ? 'Ninguna meditación coincide con lo que elegiste.'
    : shownFilter === 'descargadas' ? 'No tienes meditaciones descargadas.'
    : shownFilter === 'favoritas' ? 'Todavía no tienes favoritas. Toca el corazón de una meditación para guardarla aquí.'
    : 'Ya escuchaste todas.';
  box.append(all);
  return box;
}
function drawGuided() {
  const heard = heardIds(), query = guidedSearch.value.trim();
  if (shownFilter === 'descargadas' && !guidedIds.some(downloads.has)) shownFilter = 'todas'; // se quitaron todas: su botón ya no está
  const ids = Library.select(GUIDED_SESSIONS, { query, filter: shownFilter, duration: shownDuration, theme: shownTheme, heard, favorites: new Set(journeyState.favorites), downloaded: new Set(guidedIds.filter(downloads.has)) });
  const whole = !query && !narrowed(), sets = whole ? Library.group(GUIDED_SESSIONS, ids, COLLECTIONS) : [];
  const count = `${ids.length} ${ids.length === 1 ? 'meditación' : 'meditaciones'}`, chosen = !filtersOn() ? [] : [shownFilter !== 'todas' && guidedShow.querySelector(`[data-show="${shownFilter}"]`).textContent, shownDuration && Library.DURATIONS.find(d => d.id === shownDuration).name, shownTheme && categories[shownTheme]].filter(Boolean);
  guidedFound.textContent = whole ? '' : [count, ...chosen].join(' · ');
  if (withTools && offlineOn) offlineLink.hidden = !whole && shownFilter !== 'descargadas'; // al buscar, los resultados quedan junto a lo que se eligió
  drawFilters(ids.length ? `Ver ${count}` : 'Ver todas');
  if (sets.length > 1) {
    // Se abre la serie por la que va la persona: la primera con algo sin escuchar.
    const next = Math.max(0, sets.findIndex(set => set.ids.some(id => !heard.has(id))));
    guidedItems.replaceChildren(...sets.map((set, i) => guidedSet(set, i === next, heard)));
  } else guidedItems.replaceChildren(...(ids.length ? ids.map(guidedCard) : [nothingFound(query)]));
  drawHeard(guidedItems);
  guidedShow.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.show === shownFilter && !(shownFilter === 'todas' && filtersOn()))));
}
document.querySelector('#guided-tools').hidden = !withTools;
guidedSearch.addEventListener('input', drawGuided);
guidedSearch.addEventListener('keydown', event => { if (event.key === 'Enter') guidedSearch.blur(); }); // cierra el teclado del celular
guidedShow.addEventListener('click', event => { const chip = event.target.closest('[data-show]'); if (chip) { shownFilter = chip.dataset.show; if (shownFilter === 'todas') shownDuration = shownTheme = null; drawGuided(); } });
// Duración y tema: un panel que se abre con «Filtrar». Solo aparece si hay algo que elegir. El tema es la categoría del catálogo.
const filterButton = document.querySelector('#filter-button'), filterPanel = document.querySelector('#filter-panel'), filterDone = document.querySelector('#filter-done');
function filterGroup(selector, all, options, choose) {
  const group = document.querySelector(selector); group.hidden = !options.length;
  if (options.length) group.append(...[{ id:'', name:all }, ...options].map(({ id, name }) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'option-chip'; b.dataset.value = id; b.textContent = name;
    b.addEventListener('click', () => { choose(id || null); drawGuided(); });
    return b;
  }));
}
function drawFilters(action) {
  const n = filtersOn(), open = !filterPanel.hidden;
  filterButton.classList.toggle('on', n > 0); filterButton.lastElementChild.textContent = n ? `Filtrar · ${n}` : 'Filtrar';
  filterDone.textContent = action; guidedShow.hidden = open; // de a una cosa por vez
  for (const [group, value] of [['#filter-duration', shownDuration], ['#filter-theme', shownTheme]]) document.querySelectorAll(`${group} button`).forEach(b => b.setAttribute('aria-pressed', String((b.dataset.value || null) === value)));
}
function openFilters(open) { filterPanel.hidden = !open; filterButton.setAttribute('aria-expanded', String(open)); drawGuided(); }
if (withTools) {
  const { durations, themes } = Library.choices(GUIDED_SESSIONS, Object.keys(categories));
  filterGroup('#filter-duration', 'Cualquiera', durations, id => { shownDuration = id; });
  filterGroup('#filter-theme', 'Todos', themes.map(id => ({ id, name:categories[id] })), id => { shownTheme = id; });
  filterButton.hidden = !durations.length && !themes.length;
}
filterButton.addEventListener('click', () => openFilters(filterPanel.hidden));
filterDone.addEventListener('click', () => { if (!guidedItems.querySelector('.guided-item')) showAll(); openFilters(false); filterButton.focus({ preventScroll:true }); });

// ===== 6b. Respiraciones guiadas: «Respira con la luz», «Flujo toroidal», «Equilibrio cuadrado» y «Pausa nocturna» (js/breath.js) =====
const breath = window.Breath.create(BREATHS, {
  base: AUDIO_BASE, artist: BRAND.name, lockScreen,
  onOpen() { todayCover.suspend(true); pushPlayer(); },
  onComplete({ practice, minutes, extra, endedAt }) {
    const last = journeyState.log[journeyState.log.length - 1];
    // «2 minutos más» alarga la misma práctica: ni otra sesión ni otro día.
    if (extra && last && last.s === practice.id) { last.m += minutes; persistJourneys(); drawProfile(); return 'Respiración completa'; }
    const outcome = savePractice('general', minutes, endedAt, practice.id);
    return `Respiración completa · ${!journeyStorageAvailable ? 'el avance no pudo guardarse' : { added:'sumaste tu día', completed:'cumpliste tu propósito', already:'hoy ya habías sumado tu día', finished:'tu propósito ya estaba cumplido' }[outcome]}`;
  },
  onClose(home) { todayCover.suspend(false); backToScreen(home); }
});
const breathDraws = [];
// Cada pantalla elige minutos y, si la práctica tiene más de uno, ritmo.
function breathView(id, practice) {
  const view = document.getElementById(id), own = breath.of(practice), startButton = view.querySelector('[data-breath-start]');
  const minutes = view.querySelectorAll('[data-breath-minutes]'), rhythms = view.querySelectorAll('[data-breath-rhythm]');
  const draw = () => {
    minutes.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.breathMinutes) === own.minutes)));
    rhythms.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.breathRhythm === own.rhythm)));
    const chosen = practice.rhythms.find(r => r.id === own.rhythm); view.querySelectorAll('[data-part]').forEach(part => { part.textContent = chosen[part.dataset.part]; }); // la explicación dice los segundos del ritmo elegido
    startButton.textContent = `Empezar · ${own.minutes} min`;
  };
  minutes.forEach(b => b.addEventListener('click', () => { own.minutes = Number(b.dataset.breathMinutes); draw(); }));
  rhythms.forEach(b => b.addEventListener('click', () => { own.rhythm = b.dataset.breathRhythm; draw(); }));
  startButton.addEventListener('click', () => own.start(own.minutes));
  draw(); breathDraws.push(draw);
  return own;
}
const light = breathView('luz', BREATH);
breathView('toroidal', TOROID);
breathView('cuadrada', SQUARE);
breathView('nocturna', NIGHT);
document.querySelector('#breathe-minute').addEventListener('click', () => light.start(BREATH.minutes[0]));

// El dibujo de su pantalla: la misma escena, quieta en un instante (still), dibujada a la medida del lugar que queda.
// room: cuánto del alto usa la escena; más de 1 cuando sus bordes pueden perderse. shift: cuánto baja su centro, en partes del alto.
function breathPicture(id, practice, still, room, shift = 0) {
  const view = document.getElementById(id), frame = view.querySelector('.toroid-art'), canvas = frame.querySelector('canvas');
  let picture = null, figura = false, asked = false;
  const paint = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight; if (!width || !height) return;
    if (!asked) { // las imágenes de la figura se piden recién al ver la pantalla; si fallan, queda la luz sola
      asked = true;
      const ready = images => { figura = images.length > 0; picture = window[practice.scene].crear(canvas, { persona: images[0], cuerpo: images[1] }); paint(); };
      if (!practice.figure) return ready([]);
      Promise.all([practice.figure, practice.light].map(src => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; }))).then(ready, () => ready([]));
      return;
    }
    if (!picture) return;
    picture.medir(); picture.dibujar(still, { minutos: practice.minutes[0], figura, zona: { x: 8, y: height * ((1 - room) / 2 + shift), ancho: width - 16, alto: height * room } });
  };
  new ResizeObserver(paint).observe(frame);
  // Lo que se despliega se agrega debajo: el dibujo mide lo mismo que con los textos cerrados,
  // también cuando el teléfono cambia el alto de la ventana al entrar y salir de la práctica.
  const folds = [...view.querySelectorAll('details')], bodies = folds.map(fold => fold.querySelector('summary + *'));
  const keepHeight = () => {
    frame.style.minHeight = ''; if (!folds.some(fold => fold.open)) return;
    bodies.forEach(body => { body.hidden = true; }); const height = frame.offsetHeight; bodies.forEach(body => { body.hidden = false; });
    frame.style.minHeight = `${height}px`;
  };
  folds.forEach(fold => {
    fold.querySelector('summary').addEventListener('click', () => { if (!fold.open) frame.style.minHeight = `${frame.offsetHeight}px`; }); // antes de abrir: sin salto
    fold.addEventListener('toggle', keepHeight);
  });
  window.addEventListener('resize', keepHeight);
}
breathPicture('luz', BREATH, 23.4, .98, .045);
breathPicture('toroidal', TOROID, 27.8, 1.2);
breathPicture('cuadrada', SQUARE, 38.7, .97);
breathPicture('nocturna', NIGHT, 22.5, .97, .01);

// Las imágenes se piden con la página ya cargada: al tocar «Probar», la luz aparece sin espera.
// Con ahorro de datos se espera a que empiece la práctica.
if (!(navigator.connection && navigator.connection.saveData)) window.addEventListener('load', () => (window.requestIdleCallback || setTimeout)(() => light.prepare()));

// Lo que todavía no funciona queda oculto (FEATURES en js/catalog.js). Las pantallas las muestra u oculta showView.
document.querySelectorAll('[data-feature]:not(.view)').forEach(el => { el.hidden = !FEATURES[el.dataset.feature]; });

// ===== 7. Tu perfil: espiral dorada del exterior al centro, una marca por día =====
const profileMeter = document.querySelector('#profile-meter');
const profileFill = document.querySelector('#profile-fill');
const fillProfile = window.Spiral.createFill(profileFill, spiral);
const profileHead = document.querySelector('#profile-head');
const profileLight = document.querySelector('#profile-light');
const profileMarks = document.querySelector('#profile-marks');
const profileName = document.querySelector('#profile-name');
const newPurposeButton = document.querySelector('#profile-new');
let drawnMarks = 0, marks = [];
const dateFormat = new Intl.DateTimeFormat('es-AR', { day:'numeric', month:'long', year:'numeric' });
const formatDay = day => { const [y,m,d] = day.split('-').map(Number); return dateFormat.format(new Date(y,m-1,d)); };
// Las marcas 1..N-1 se ubican a intervalos iguales de longitud; el día N es la luz central.
function buildMarks(target) {
  if (drawnMarks === target) return;
  profileMarks.innerHTML = ''; marks = [];
  for (let i = 1; i < target; i++) {
    const [x, y] = window.Spiral.pointAt(spiral, i / target);
    const mark = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    mark.setAttribute('cx', x.toFixed(2)); mark.setAttribute('cy', y.toFixed(2));
    mark.setAttribute('r', target > 21 ? '1.3' : '1.8'); mark.setAttribute('class', 'profile-mark');
    profileMarks.appendChild(mark); marks.push(mark);
  }
  drawnMarks = target;
}
function drawProfile() {
  const s = profileStats(journeyState), target = journeyState.target;
  const todayDone = dayCounted(journeyState, localDay());
  buildMarks(target);
  marks.forEach((mark, i) => mark.classList.toggle('lit', i < s.count));
  fillProfile(s.ratio);
  profileFill.style.opacity = s.count ? '1' : '0';
  const [headX, headY] = window.Spiral.pointAt(spiral, s.ratio);
  profileHead.setAttribute('cx', headX); profileHead.setAttribute('cy', headY);
  profileHead.style.opacity = s.count && !s.complete ? '1' : '0';
  // La luz central crece con el avance y se enciende por completo al cumplir el propósito.
  profileLight.style.transform = `scale(${(1 + s.ratio * .9).toFixed(3)})`;
  profileLight.style.opacity = String((.4 + s.ratio * .6).toFixed(3));
  profileMeter.classList.toggle('profile-complete', s.complete);
  profileMeter.setAttribute('aria-valuenow', String(s.count));
  profileMeter.setAttribute('aria-valuemax', String(target));
  profileMeter.setAttribute('aria-valuetext', `${s.count} de ${daysLabel(target)}`);
  document.querySelector('#profile-count').textContent = `${s.count} de ${daysLabel(target)}`;
  const practiced = [
    s.meditations && (s.meditations === 1 ? '1 meditación' : `${s.meditations} meditaciones`),
    s.breathings && (s.breathings === 1 ? '1 respiración' : `${s.breathings} respiraciones`)
  ].filter(Boolean).join(' y ');
  document.querySelector('#profile-summary').textContent = s.sessions
    ? [`${practiced}, ${minutesLabel(s.minutes)}`, `Última: ${formatDay(s.last)}`, s.cycles ? `Propósitos cumplidos: ${s.cycles}` : ''].filter(Boolean).join('. ') + '.'
    : 'Todavía no empezaste.';
  document.querySelectorAll('[data-purpose]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.purpose) === target)));
  document.querySelector('#profile-status').textContent = s.complete ? 'Tu espiral llegó a la luz interior.'
    : todayDone ? 'Hoy ya sumaste tu día.'
    : s.count ? `Te ${target - s.count === 1 ? 'falta 1 día' : `faltan ${target - s.count} días`} para llegar al centro.` : '';
  if (document.activeElement !== profileName) profileName.value = journeyState.name;
  drawHeard(document);
  document.querySelector('#journey-storage').textContent = journeyStorageAvailable
    ? `Tu progreso se guarda solo en este navegador. ${storageAdvice()}`
    : 'Este navegador no permite guardar el progreso. Se conservará solo mientras esta página esté abierta.';
  drawToday();
}
document.querySelectorAll('[data-purpose]').forEach(button => button.addEventListener('click', () => {
  journeyState.target = Number(button.dataset.purpose); persistJourneys(); drawProfile();
}));
profileName.addEventListener('input', () => { journeyState.name = profileName.value.trim().slice(0,40); persistJourneys(); drawProfile(); });
// El propósito siguiente se elige en Hoy, al cumplir el actual.
let nextPurpose = null;
const nextPurposeButtons = document.querySelectorAll('[data-next-purpose]');
function drawNextPurpose() { nextPurposeButtons.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.nextPurpose) === (nextPurpose || journeyState.target)))); }
nextPurposeButtons.forEach(button => button.addEventListener('click', () => { nextPurpose = Number(button.dataset.nextPurpose); drawNextPurpose(); }));
newPurposeButton.addEventListener('click', () => {
  if (!startNewPurpose(journeyState)) return;
  if (nextPurpose) journeyState.target = nextPurpose;
  nextPurpose = null;
  persistJourneys(); drawProfile();
  scrollPage(0); document.querySelector('#hoy-title').focus();
});
// Guarda la práctica en el historial y suma el día si corresponde.
function savePractice(key, minutes, endedAt, id) {
  const outcome = recordSession(journeyState, key, minutes, localDay(endedAt), id);
  persistJourneys(); drawProfile();
  previousState = null; backupUndo.hidden = true; // volver atrás ahora borraría esta práctica
  return outcome;
}
function recordPracticeDay() {
  if (practiceRecorded) return;
  practiceRecorded = true;
  // Fecha del final real del audio: si se mira el celular después de medianoche, cuenta el día en que terminó.
  const endedAt = expectedEnd ? Math.min(Date.now(), expectedEnd) : Date.now();
  const outcome = savePractice(GUIDED_SESSIONS[practiceId].category, current.minutes, new Date(endedAt), current.id);
  updatePracticeNote(outcome === 'already');
  status.textContent = outcome === 'already' ? 'Hoy ya habías sumado tu día; esta sesión queda en tu historial.'
    : outcome === 'finished' ? 'Tu propósito ya estaba cumplido; puedes comenzar uno nuevo en Hoy.'
    : outcome === 'completed' ? 'Cumpliste tu propósito. Tu espiral llegó a la luz interior.'
    : 'Un nuevo día ilumina tu espiral.';
  if (!journeyStorageAvailable) status.textContent += ' El avance no pudo guardarse para otra visita.';
  // A la vista ya está en grande («Meditación completa»); el lector de pantalla solo anuncia este renglón.
  const spoken = document.createElement('span'); spoken.className = 'visually-hidden'; spoken.textContent = 'Meditación completa. ';
  status.prepend(spoken);
}

// ===== 7a. Copia del progreso en un archivo (lógica en js/backup.js) =====
const { MAX_BYTES, fileName, createBackup, readBackup, hasProgress } = window.Backup;
const backupStatus = document.querySelector('#backup-status');
const backupConfirm = document.querySelector('#backup-confirm');
const backupFile = document.querySelector('#backup-file');
const backupUndo = document.querySelector('#backup-undo');
let incomingState = null, previousState = null;
const progressText = state => { const s = profileStats(state); return `${s.count} de ${daysLabel(state.target)} y ${s.sessions === 1 ? '1 sesión' : `${s.sessions} sesiones`}`; };
function closeBackup() { incomingState = null; previousState = null; backupConfirm.hidden = true; backupUndo.hidden = true; backupStatus.textContent = ''; }
function adoptState(state) {
  journeyState = state; persistJourneys(); drawProfile(); drawGuided();
  incomingState = null; backupConfirm.hidden = true;
}
document.querySelector('#backup-save').addEventListener('click', async () => {
  const name = fileName(), text = createBackup(journeyState, progressText(journeyState));
  const file = new File([text], name, { type: 'text/plain' });
  // En el celular se abre el menú de compartir: así se guarda en Archivos o se envía a uno mismo.
  if (window.matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); backupStatus.textContent = 'Copia creada. En tu otro dispositivo, ábrela con «Abrir un archivo».'; return; }
    catch (error) { if (error.name === 'AbortError') { backupStatus.textContent = 'No se guardó la copia.'; return; } }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file); link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  // La página no puede saber si el navegador permitió la descarga: no se da por hecha.
  backupStatus.textContent = `Pedimos al navegador descargar «${name}». Si no aparece en tus descargas, usa «Copiar tu progreso».`;
});
const backupText = document.querySelector('#backup-text');
const backupPaste = document.querySelector('#backup-paste');
const backupShow = document.querySelector('#backup-show');
function showPaste(visible) { backupText.hidden = !visible; backupShow.setAttribute('aria-expanded', String(visible)); }
backupShow.addEventListener('click', () => { showPaste(backupText.hidden); if (!backupText.hidden) backupPaste.focus(); });
document.querySelector('#backup-copy').addEventListener('click', async () => {
  const text = createBackup(journeyState, progressText(journeyState));
  try { await navigator.clipboard.writeText(text); showPaste(false); backupStatus.textContent = 'Progreso copiado. Pégalo en un mensaje o una nota para llevarlo a tu otro dispositivo.'; }
  catch {
    showPaste(true); backupPaste.value = text; backupPaste.focus(); backupPaste.select();
    backupStatus.textContent = 'El navegador no permitió copiar solo. El texto está seleccionado en el recuadro: elige «Copiar».';
  }
});
document.querySelector('#backup-open').addEventListener('click', () => backupFile.click());
function receiveBackup(state, source) {
  closeBackup();
  if (!state) { backupStatus.textContent = `Ese ${source} no es una copia completa de tu progreso. No cambió nada.`; return; }
  if (!state.name) state.name = journeyState.name; // una copia sin nombre no borra el que ya está escrito
  if (!hasProgress(journeyState)) { adoptState(state); backupStatus.textContent = `Listo. Recuperaste ${progressText(state)}.`; return; }
  // Aquí ya hay progreso: nunca se reemplaza sin preguntar.
  incomingState = state;
  document.querySelector('#backup-question').textContent = `En este dispositivo tienes ${progressText(journeyState)}. La copia tiene ${progressText(state)}. ¿Quieres reemplazar lo que hay aquí?`;
  backupConfirm.hidden = false;
  document.querySelector('#backup-cancel').focus();
}
backupFile.addEventListener('change', async () => {
  const file = backupFile.files[0];
  if (!file) return;
  let state = null;
  try { if (file.size <= MAX_BYTES) state = readBackup(await file.text()); } catch { /* ilegible: se avisa */ }
  backupFile.value = ''; // permite volver a elegir el mismo archivo
  receiveBackup(state, 'archivo');
});
document.querySelector('#backup-read').addEventListener('click', () => {
  const text = backupPaste.value;
  if (!text.trim()) { backupStatus.textContent = 'Pega primero el texto que copiaste.'; backupPaste.focus(); return; }
  const state = text.length <= MAX_BYTES ? readBackup(text) : null;
  if (state) { backupPaste.value = ''; showPaste(false); }
  receiveBackup(state, 'texto');
});
document.querySelector('#backup-replace').addEventListener('click', () => {
  if (!incomingState) return;
  previousState = journeyState; adoptState(incomingState);
  backupStatus.textContent = `Listo. Ahora tienes ${progressText(journeyState)}.`;
  backupUndo.hidden = false; backupUndo.focus();
});
document.querySelector('#backup-cancel').addEventListener('click', () => {
  closeBackup(); backupStatus.textContent = 'No cambió nada.'; backupShow.focus();
});
backupUndo.addEventListener('click', () => {
  if (!previousState) return;
  const state = previousState; closeBackup(); adoptState(state);
  backupStatus.textContent = `Volviste a tu progreso anterior: ${progressText(state)}.`; backupShow.focus();
});

// ===== 7b. Hoy: qué se propone según el momento (lógica en js/sequence.js) =====
const fillToday = window.Spiral.createFill(document.querySelector('.mini-fill'), spiral);
const todayButton = document.querySelector('#today-practice');
const $ = id => document.querySelector(id);
let todayAction = () => {}, startGuided = () => {};
function repeatNote(next) {
  if (!next || !next.repeats) return '';
  return next.firstRepeat
    ? `Completaste la serie de ${SERIES_LENGTH} meditaciones. Desde hoy se repite desde la primera.`
    : `Estás repitiendo la serie de ${SERIES_LENGTH} meditaciones.`;
}
// Nombra la última práctica completa de hoy. Los perfiles viejos pueden no tener ese detalle.
function completedToday() {
  const last = journeyState.log.filter(e => e.d === localDay()).pop();
  if (!last) return '';
  if (last.s && GUIDED_SESSIONS[last.s]) return `Completaste «${GUIDED_SESSIONS[last.s].title}».`;
  const breathed = BREATHS.find(b => b.id === last.s);
  if (breathed) return `Completaste «${breathed.title}».`;
  // Sin nombre guardado: la práctica «Solo con sonido suave», que la app ya no ofrece.
  return last.m === 1 ? 'Completaste «Un minuto para respirar».' : `Completaste ${minutesLabel(last.m)} con sonido suave.`;
}
// La última que quedó a medias, si es de las últimas 12 horas.
function recentlyUnfinished() {
  const saved = readUnfinished(), at = id => saved[sessionInfo(id).src].at;
  return guidedIds.filter(id => unfinishedPosition(sessionInfo(id), UNFINISHED_RECENT)).sort((a, b) => at(b) - at(a))[0];
}
function drawToday() {
  const plan = todayPlan(journeyState, localDay(), window.Catalog), { status: moment, next } = plan;
  // Una guiada a medias va primero, aunque hoy ya se haya sumado el día con otra práctica.
  const halfway = moment === 'complete' ? null : recentlyUnfinished();
  const isNew = moment === 'pending' && !journeyState.log.length && !journeyState.days.length && !journeyState.cycles.length;
  const sessionId = halfway || (next && next.available ? next.sessionId : null);
  const session = sessionId ? GUIDED_SESSIONS[sessionId] : null;
  const heading = { pending:journeyState.name ? `Hola, ${journeyState.name}` : 'Tu momento de hoy', done:onlyBreathed(journeyState, localDay()) ? 'Hoy ya practicaste' : 'Hoy ya meditaste', complete:'Cumpliste tu propósito' }[moment];
  // La que toca puede haber quedado a medias hace más de 12 horas: dice lo mismo que Guiadas y que el reproductor, lo que falta.
  const heard = sessionId && moment !== 'complete' ? unfinishedPosition(sessionInfo(sessionId)) : 0;
  $('#hoy-title').textContent = isNew ? (heard ? 'Sigue donde quedaste' : 'Un momento para ti') : heading;
  $('#hoy-lead').textContent = isNew && heard ? 'Continúa o empieza de nuevo, como prefieras.'
    : isNew ? 'Meditar es atender a tu respiración y volver a ella cada vez que te distraes.'
    : moment === 'complete' ? `Meditaste ${daysLabel(plan.target)}. Tu espiral llegó a la luz.`
    : moment === 'done' ? (plan.count ? `${completedToday()} Sumaste tu día.`.trim() : 'Tu nuevo propósito empieza con tu próxima meditación, desde mañana.')
    : `Hoy es el día ${plan.count + 1} de tu propósito.${session ? '' : ' Su meditación todavía se está grabando.'}`;
  // Tarjeta principal: la meditación que toca. Si hoy ya sumó, anuncia la próxima; se puede abrir con un botón discreto.
  $('#today-card').hidden = !session;
  if (session) {
    $('#today-eyebrow').textContent = heard ? 'Quedó a medias' : moment === 'done' ? 'Tu próxima meditación' : isNew ? 'Para comenzar' : 'Tu meditación de hoy';
    $('#today-title').textContent = session.title;
    $('#today-meta').textContent = moment === 'done' && !heard ? `${minutesOf(session)} · con la voz de ${BRAND.voice}` : `Con la voz de ${BRAND.voice}`;
    $('#today-meta').hidden = isNew && !heard; // la bienvenida ya lo dice
    todayCover.show(moment === 'done' ? null : isNew && !heard ? BREATH : session);
    const extra = moment === 'done' && !heard; // el día ya está sumado: se ofrece sin empujar
    todayButton.className = extra ? 'secondary-button' : 'button';
    todayButton.textContent = extra ? 'Meditar ahora' : heard ? `Continuar · ${minutesLeft(session, heard)}` : `${isNew ? 'Empezar' : 'Meditar'} · ${minutesOf(session)}`;
    todayAction = () => openPractice(sessionId);
    $('#today-restart').hidden = !heard;
    const note = halfway ? '' : repeatNote(next);
    $('#today-repeat').textContent = note; $('#today-repeat').hidden = !note;
  }
  // Primera visita: se prueba con un minuto de «Respira con la luz». La guiada y el propósito quedan a un toque.
  const welcome = isNew && !heard;
  if (welcome) {
    $('#today-eyebrow').textContent = 'Ideal para empezar';
    $('#today-title').textContent = BREATH.title;
    $('#today-meta').textContent = BREATH.detail; $('#today-meta').hidden = false;
    todayButton.textContent = 'Probar · 1 min';
    todayAction = () => light.start(BREATH.minutes[0]);
    if (session) $('#start-guided-sub').textContent = `${minutesOf(session)}, con la voz de ${BRAND.voice}`;
    $('#start-guided').hidden = !session;
    startGuided = () => openPractice(sessionId);
  }
  $('#today-start').hidden = !welcome; $('#hoy').classList.toggle('welcome', welcome);
  const choose = moment === 'pending' && !session;
  $('#today-choices').hidden = !choose;
  $('#today-choice-items').replaceChildren(...(choose ? guidedIds.slice(0, 3).map(guidedCard) : []));
  drawHeard($('#today-choices'));
  $('#today-progress').hidden = isNew;
  $('#today-progress').classList.toggle('complete', moment === 'complete');
  $('#today-count').textContent = `${plan.count} de ${daysLabel(plan.target)}`;
  $('#today-progress-text').textContent = moment === 'complete' ? 'Propósito cumplido.' : moment === 'done' ? (plan.count ? 'La espiral avanzó un tramo. Mañana seguimos.' : 'La espiral empieza de nuevo.') : 'Medita hoy y la espiral avanza.';
  // Con el reproductor abierto se espera: el avance se ve al volver a Hoy.
  if (!playerOpen()) fillToday(plan.count / plan.target, reducedMotion() || isNew ? 0 : 1400);
  $('#today-renew').hidden = moment !== 'complete';
  drawNextPurpose();
  // Lo que se acaba de hacer no se vuelve a ofrecer.
  $('#today-more').hidden = moment === 'complete' || welcome || journeyState.log.some(e => e.d === localDay() && e.s === BREATH.id);
  $('#today-more-title').textContent = moment === 'done' ? '¿Quieres seguir un poco más?' : 'Otra forma de meditar';
  drawInstall();
}
todayButton.addEventListener('click', () => todayAction());
$('#start-guided').addEventListener('click', () => startGuided());
$('#today-restart').addEventListener('click', () => { todayAction(); restart(); });
// Las miniaturas no tienen lugar para el crédito de la foto: se reúnen en «Sobre la app».
const imageCredits = guidedIds.filter(id => GUIDED_SESSIONS[id].credit).map(id => `${numberLabel(GUIDED_SESSIONS[id])}, ${GUIDED_SESSIONS[id].credit}`);
$('#image-credits').hidden = !imageCredits.length;
$('#image-credits').textContent = `Imágenes: ${imageCredits.join('; ')}.`;

// ===== 8. Opciones informativas, regalos y formulario sin servicio conectado =====
// Información de demo: no hay cobros, activaciones ni canjes simulados.
const optionDialog = document.querySelector('#option-dialog');
const options = {
  free: ['Free por 7 días', 'Esta opción será gratuita durante 7 días. La activación y las condiciones al finalizar ese período todavía no están disponibles en esta demo.'],
  premium: ['Premium', 'El precio, la periodicidad y el contenido incluido están pendientes de confirmar. Esta demo no procesa pagos ni activa suscripciones.'],
  comprar: ['Compra un Regalo', 'Los regalos, sus importes, duración y forma de entrega están pendientes de definir. Esta demo no procesa compras.'],
  canjear: ['Canjea un Regalo', 'El canje de regalos todavía no está disponible. No se solicitan ni validan códigos en esta demo.']
};
document.querySelectorAll('[data-option]').forEach(button => button.addEventListener('click', () => {
  const [title, description] = options[button.dataset.option];
  document.querySelector('#option-title').textContent = title;
  document.querySelector('#option-description').textContent = description;
  optionDialog.showModal();
}));
optionDialog.querySelector('.close').addEventListener('click', () => optionDialog.close());
document.querySelector('#option-close').addEventListener('click', () => optionDialog.close());
// Sin destino confirmado: nunca informar un alta que no haya ocurrido.
document.querySelector('#launch-form').addEventListener('submit', event => {
  event.preventDefault();
  document.querySelector('#launch-feedback').textContent = 'Tu correo no se guardó ni se envió. Falta conectar el servicio de avisos.';
});

// ===== 10. Sincronización entre pestañas y cambio de día =====
window.addEventListener('storage', event => {
  if (event.key === UNFINISHED_STORAGE) { drawToday(); drawHeard(document); return; } // otra pestaña dejó una meditación a medias
  if (event.key !== PROFILE_STORAGE) return;
  try { journeyState = cleanProfile(JSON.parse(event.newValue)); drawProfile(); } catch { /* Ignorar datos ajenos o dañados. */ }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) drawProfile(); });
let displayedDay = localDay();
setInterval(() => {
  const nextDay = localDay();
  if (nextDay !== displayedDay) { displayedDay = nextDay; drawProfile(); }
}, 30000);

// ===== 11. Aviso de bienestar y privacidad: lectura en modal y borrado de datos locales =====
document.querySelectorAll('[data-open-dialog]').forEach(link => link.addEventListener('click', () => {
  const target = document.querySelector('#' + link.dataset.openDialog);
  target.showModal(); target.scrollTop = 0;
}));
['#aviso-bienestar', '#privacidad'].forEach(id => {
  const d = document.querySelector(id);
  d.querySelector('.close').addEventListener('click', () => d.close());
});
// Borrado en dos pasos: el primer toque pide confirmación; el segundo borra.
const eraseButton = document.querySelector('#erase-data');
const eraseStatus = document.querySelector('#erase-status');
function resetErase() { eraseButton.dataset.confirm = 'false'; eraseButton.textContent = 'Borrar tus datos de este navegador'; }
eraseButton.addEventListener('click', () => {
  if (eraseButton.dataset.confirm !== 'true') {
    eraseButton.dataset.confirm = 'true'; eraseButton.textContent = 'Confirmar: borrar tu progreso';
    eraseStatus.textContent = 'Se borrarán tu nombre, tu propósito, todo tu historial de prácticas, tus favoritas y las meditaciones descargadas. No se puede deshacer.';
    return;
  }
  try { [...allStorageKeys(), 'app-meditacion.install-dismissed', 'app-meditacion.portada.v1', window.Cover.PAUSED, UNFINISHED_STORAGE, UNFINISHED_BEFORE, ...Object.values(window.Breath.STORAGE)].forEach(key => localStorage.removeItem(key)); } catch { /* sin almacenamiento */ }
  journeyState = cleanProfile(null);
  breath.forget(); breathDraws.forEach(draw => draw()); window.Cover.forget(); // también lo que esta página tenía en memoria
  downloads.removeAll();
  drawProfile(); drawGuided();
  resetErase();
  closeBackup();
  eraseStatus.textContent = 'Listo. Tus datos se borraron de este navegador.';
});

// ===== 12. Instalar la app: pasos en «Acerca de la app» y un aviso de una línea en Hoy, después de la primera práctica completa =====
const INSTALL_DISMISSED = 'app-meditacion.install-dismissed';
const installHint = document.querySelector('#install-hint');
const installButton = document.querySelector('#install-button');
let deferredInstall = null; // evento beforeinstallprompt (Chrome y Edge en Android y escritorio)
// En iPhone, Safari y los demás navegadores borran lo guardado tras varios días sin entrar y, si la app está dentro de otra página (claude.ai), al cerrarse.
// La app instalada no tiene ese límite. Fuente: webkit.org/tracking-prevention
const isFramed = () => { try { return window.top !== window.self; } catch { return true; } };
function storageAdvice() {
  const comeBack = 'Puedes cerrar la ventana y volver cuando quieras.';
  if (!isIOS() || isStandalone()) return comeBack;
  return isFramed() ? 'En iPhone puede borrarse al cerrar el navegador: antes de salir, entra en «Pasar mi progreso a otro teléfono» y cópialo.'
    : `${comeBack} En iPhone, si pasan varios días sin entrar, podría borrarse. Guarda una copia cada tanto.`;
}
function isStandalone() { return (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
// iPadOS se presenta como Mac: se distingue por la pantalla táctil.
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installDismissed() { try { return localStorage.getItem(INSTALL_DISMISSED) === '1'; } catch { return false; } }
function drawInstall() {
  const installed = isStandalone(), canPrompt = !!deferredInstall, ios = isIOS() && !installed;
  const available = !installed && (canPrompt || ios), practiced = journeyState.log.length > 0;
  $('#install-link').hidden = !available;
  installHint.hidden = !available || !practiced || installDismissed();
  installButton.hidden = !canPrompt;
  $('#install-steps').hidden = !ios;
  // En iPhone, la app instalada no comparte lo guardado con el navegador: hay que llevar el progreso a mano.
  $('#install-progress').hidden = !ios || !practiced;
  $('#install-why').hidden = !ios;
  $('#install-text').textContent = installed ? 'Ya la tienes instalada en este dispositivo.'
    : available ? '' : 'Busca «Instalar» o «Agregar a la pantalla de inicio» en el menú de tu navegador. No todos los navegadores lo ofrecen.';
}
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredInstall = event; drawInstall(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; drawInstall(); });
installButton.addEventListener('click', async () => {
  if (!deferredInstall) return;
  const prompt = deferredInstall; deferredInstall = null;
  try { prompt.prompt(); await prompt.userChoice; } catch { /* el navegador rechazó el aviso */ }
  drawInstall();
  $('#instalar-title').focus();
});
document.querySelector('#install-dismiss').addEventListener('click', () => {
  try { localStorage.setItem(INSTALL_DISMISSED, '1'); } catch { /* sin almacenamiento: se oculta solo por esta visita */ }
  installHint.hidden = true; $('#hoy-title').focus({ preventScroll:true });
});

// ===== 13. Escuchar sin conexión: service worker + descarga de audios (js/offline.js y js/downloads.js) =====
const offlineLink = document.querySelector('#offline-link'), offlineLists = document.querySelector('#offline-lists'), offlineText = document.querySelector('#offline-text'), offlineRemove = document.querySelector('#offline-remove');
const offlineNote = document.querySelector('#guided-offline');
// Las filas se arman al entrar: una recién descargada no salta a otro lugar bajo el dedo.
function offlineGroup(name, ids) {
  const section = document.createElement('section'), title = document.createElement('h2'), rows = document.createElement('ul');
  title.className = 'label'; title.textContent = name; rows.className = 'card download-list'; rows.append(...ids.map(downloads.row));
  section.className = 'stack'; section.append(title, rows);
  return section;
}
// Con varias series, cada una espera plegada: sus filas, y el peso de cada audio, se piden recién al abrirla.
function offlineSet({ name, ids }, open) {
  const set = document.createElement('details'), summary = document.createElement('summary'), title = document.createElement('h3'), meta = document.createElement('span');
  set.className = 'guided-set'; set.open = open; title.textContent = name; meta.className = 'guided-meta'; meta.textContent = `${ids.length} ${ids.length === 1 ? 'meditación' : 'meditaciones'}`;
  const fill = () => { if (!set.open || set.querySelector('ul')) return; const rows = document.createElement('ul'); rows.className = 'card download-list'; rows.append(...ids.map(downloads.row)); set.append(rows); };
  summary.append(title, meta); set.append(summary); set.addEventListener('toggle', fill); fill();
  return set;
}
async function openOffline() {
  if (offlineOn === null) return; // se vuelve a llamar apenas se sabe
  if (!offlineOn) { offlineText.textContent = 'Este navegador no permite guardar audios aquí. Abre la app en Safari o en Chrome para descargarlos.'; return; }
  downloads.forgetErrors();
  await window.Offline.removeUnused(downloads.items()).catch(() => {});
  await downloads.refresh();
  const has = downloads.has, mine = withTools ? guidedIds.filter(has) : [], others = guidedIds.filter(id => !mine.includes(id)), sets = Library.group(GUIDED_SESSIONS, others, COLLECTIONS);
  const blocks = [];
  if (mine.length) blocks.push(offlineGroup('En este dispositivo', mine));
  if (sets.length > 1) {
    const box = document.createElement('section'), title = document.createElement('h2'); title.className = 'label'; title.textContent = 'Para descargar'; box.className = 'stack';
    box.append(title, ...sets.map((set, i) => offlineSet(set, i === 0))); blocks.push(box);
  } else if (others.length) blocks.push(offlineGroup(mine.length ? 'Para descargar' : 'Meditaciones guiadas', others));
  blocks.push(offlineGroup('Respiraciones', BREATHS.map(b => b.id)));
  offlineLists.replaceChildren(...blocks);
  $('#offline-ios').hidden = !isIOS() || isStandalone();
}
let removingAll = false;
function drawOffline() {
  const bytes = downloads.savedBytes(), count = downloads.count();
  offlineText.textContent = bytes ? `${count ? `${count} ${count === 1 ? 'descargada' : 'descargadas'}. ` : ''}${count === 1 ? 'Ocupa' : 'Ocupan'} ${window.Offline.formatMB(bytes)} en este dispositivo.`
    : 'Descarga las que quieras escuchar sin internet. Conviene hacerlo con wifi.';
  offlineRemove.hidden = count < 2; offlineRemove.textContent = removingAll ? 'Sí, quitar todas' : 'Quitar todas las descargas';
  offlineRemove.classList.toggle('asking', removingAll);
  document.querySelectorAll('[data-saved]').forEach(el => { el.hidden = !downloads.has(el.dataset.saved); });
  guidedShow.querySelector('[data-show="descargadas"]').hidden = !guidedIds.some(downloads.has);
  drawConnection();
}
// Sin internet, Guiadas dice cuáles se pueden escuchar.
function drawConnection() {
  offlineNote.hidden = !offlineOn || navigator.onLine !== false;
  offlineNote.textContent = offlineNote.hidden ? '' : guidedIds.some(downloads.has) ? 'Estás sin internet. Puedes escuchar las que dicen «Descargada».' : 'Estás sin internet. Cuando vuelva la conexión podrás escucharlas, y descargar las que quieras tener siempre.';
}
['online', 'offline'].forEach(type => window.addEventListener(type, drawConnection));
offlineRemove.addEventListener('click', async () => {
  if (!removingAll) { removingAll = true; drawOffline(); window.Downloads.askedBy(offlineRemove, () => { removingAll = false; drawOffline(); }); return; }
  removingAll = false; await downloads.removeAll();
  document.querySelector('#offline-status').textContent = 'Se quitaron todas las descargas de este dispositivo.';
  await openOffline(); $('#offline-title').focus({ preventScroll:true }); scrollPage(0);
});
function noOffline() { offlineOn = false; if (currentView === 'sin-conexion') openOffline(); }
// Sin service worker (navegador viejo, archivo abierto sin servidor o vista previa) la opción queda oculta.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(async () => {
      if (!window.Offline.supported()) throw new Error('sin almacenamiento');
      await downloads.refresh();
      if (!downloads.isReady()) throw new Error('guardado bloqueado');
      offlineOn = true; offlineLink.hidden = false;
      if (withTools) guidedFound.before(offlineLink); // con la lista larga, al final no se encontraría
      if (dialog.open) playerText.prepend(downloads.line(practiceId)); // se abrió antes de saberlo
      drawConnection(); if (currentView === 'sin-conexion') await openOffline();
    })
    .catch(noOffline); // la web sigue funcionando en línea
} else noOffline();

// Después de la portada se empieza siempre en Hoy, aunque la dirección haya quedado en otra pantalla: ahí está lo que quedó a medias.
const first = entered ? HOME_VIEW : viewFromHash();
if (!entered) readOrigin(first);
// Si la página se recargó con el reproductor abierto, ese paso del historial ya no corresponde.
try { history.replaceState(stepState({}, cameFrom[first]), '', entered && location.hash ? `#${HOME_VIEW}` : undefined); } catch { /* sin historial */ }
drawGuided(); drawProfile(); reset();
showView(first, { focus:false });
