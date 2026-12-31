// Modelo de datos del perfil (v2): propósito global y sesiones.
// Lógica pura, sin DOM: se usa en el navegador (window.Profile) y en las pruebas de Node (require).
(function (root) {
  'use strict';
  const PURPOSE_DURATIONS = [1, 7, 14, 21, 40];
  const JOURNEY_CATEGORIES = ['dormir', 'estres', 'meditacion', 'cosmica', 'musica'];
  const PRACTICE_KEYS = ['general', ...JOURNEY_CATEGORIES];
  const MAX_DAYS = 400, MAX_LOG = 1000, MAX_CYCLES = 200, MAX_FAVORITES = 500;
  const validMinutes = m => Number.isInteger(m) && m >= 1 && m <= 180;
  const validSessionId = id => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id);
  function localDay(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  function validDay(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y,m,d] = value.split('-').map(Number);
    return localDay(new Date(y,m-1,d)) === value;
  }
  const uniqueDays = list => Array.isArray(list) ? [...new Set(list.filter(validDay))].sort() : [];
  // Normaliza cualquier dato leído: nunca se confía en el contenido guardado.
  function cleanProfile(raw) {
    const r = raw && raw.version === 2 ? raw : {};
    return {
      version: 2,
      name: typeof r.name === 'string' ? r.name.trim().slice(0,40) : '',
      target: PURPOSE_DURATIONS.includes(r.target) ? r.target : 7,
      days: uniqueDays(r.days).slice(-MAX_DAYS),
      cycles: Array.isArray(r.cycles) ? r.cycles.filter(c => c && PURPOSE_DURATIONS.includes(c.target) && validDay(c.completedOn)).slice(-MAX_CYCLES) : [],
      log: Array.isArray(r.log) ? r.log.filter(e => e && validDay(e.d) && validMinutes(e.m) && PRACTICE_KEYS.includes(e.c) && (e.s === undefined || validSessionId(e.s))).slice(-MAX_LOG) : [],
      favorites: Array.isArray(r.favorites) ? [...new Set(r.favorites.filter(validSessionId))].slice(-MAX_FAVORITES) : []
    };
  }
  // Migración v1 → v2: une los días de todas las categorías y conserva cada práctica de 1 minuto.
  function migrateLegacy(raw) {
    const profile = cleanProfile(null);
    if (!raw || raw.version !== 1 || !raw.journeys) return profile;
    let best = null; const all = [];
    JOURNEY_CATEGORIES.forEach(key => {
      const item = raw.journeys[key]; if (!item) return;
      const days = uniqueDays(item.days);
      days.forEach(d => profile.log.push({ d, m:1, c:key }));
      all.push(...days);
      if (days.length && (!best || days.length > best.n)) best = { n:days.length, target:item.target };
    });
    profile.days = uniqueDays(all).slice(-MAX_DAYS);
    profile.log.sort((a,b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    if (best && PURPOSE_DURATIONS.includes(best.target)) profile.target = best.target;
    return profile;
  }
  // Un día ya sumado (también en el propósito archivado más reciente) no vuelve a contar.
  function dayCounted(state, date) {
    const lastCycle = state.cycles[state.cycles.length-1];
    return state.days.includes(date) || !!(lastCycle && date <= lastCycle.completedOn);
  }
  // Un día local cuenta una sola vez; al cumplir el propósito no se sobrecuenta.
  function completeJourneyDay(state, date) {
    if (!validDay(date)) return 'invalid';
    if (dayCounted(state, date)) return 'already';
    if (state.days.length >= state.target) return 'finished';
    state.days.push(date); state.days.sort();
    return state.days.length >= state.target ? 'completed' : 'added';
  }
  // Toda sesión completa queda en el historial; el día se suma según la regla anterior.
  // sessionId identifica la práctica; no lo llevan las de «Solo con sonido suave», que ya no se ofrece.
  function recordSession(state, key, minutes, date, sessionId) {
    if (!PRACTICE_KEYS.includes(key) || !validMinutes(minutes) || !validDay(date)) return 'invalid';
    const entry = { d:date, m:minutes, c:key };
    if (validSessionId(sessionId)) entry.s = sessionId;
    state.log.push(entry);
    if (state.log.length > MAX_LOG) state.log.splice(0, state.log.length - MAX_LOG);
    return completeJourneyDay(state, date);
  }
  // Archiva el propósito cumplido y deja la espiral lista para un nuevo ciclo.
  function startNewPurpose(state) {
    if (state.days.length < state.target) return false;
    state.cycles.push({ target:state.target, completedOn:state.days[state.days.length-1] });
    state.days = [];
    return true;
  }
  // Las respiraciones se guardan como 'general' con su id. Sin id quedan prácticas que ya no se ofrecen:
  // «Un minuto para respirar» (1 minuto) y «Solo con sonido suave» (más de 1), que era una meditación sin voz.
  const isBreathing = entry => entry.c === 'general' && (entry.s !== undefined || entry.m === 1);
  // Si ese día hubo solo respiraciones. Sin detalle guardado de ese día, false.
  function onlyBreathed(state, date) {
    const entries = state.log.filter(e => e.d === date);
    return entries.length > 0 && entries.every(isBreathing);
  }
  function profileStats(state) {
    const breathings = state.log.filter(isBreathing).length;
    const count = Math.min(state.days.length, state.target);
    const complete = count === state.target;
    const lastLog = state.log.length ? state.log[state.log.length-1].d : null;
    const lastDay = state.days.length ? state.days[state.days.length-1] : null;
    return {
      count, complete, ratio: count / state.target,
      sessions: state.log.length, breathings, meditations: state.log.length - breathings,
      minutes: state.log.reduce((sum, e) => sum + e.m, 0),
      cycles: state.cycles.length + (complete ? 1 : 0),
      last: [lastLog, lastDay].filter(Boolean).sort().pop() || null
    };
  }

  // Marca o desmarca una favorita. Devuelve si quedó marcada.
  function toggleFavorite(state, sessionId) {
    if (!validSessionId(sessionId)) return false;
    const marked = !state.favorites.includes(sessionId);
    state.favorites = marked ? [...state.favorites, sessionId].slice(-MAX_FAVORITES) : state.favorites.filter(id => id !== sessionId);
    return marked;
  }

  // Último día en que se completó una meditación guiada, según el historial guardado; null si no figura.
  function lastHeard(state, sessionId) {
    return state.log.reduce((last, e) => e.s === sessionId && (!last || e.d > last) ? e.d : last, null);
  }

  // ===== Almacenamiento =====
  // La clave no lleva el nombre de la app: un cambio de marca ya no obliga a migrar el progreso.
  const STORAGE_KEYS = {
    current: 'app-meditacion.profile.v2',
    previous: ['siriuk.profile.v2', 'nauru.profile.v2'], // nombres anteriores, del más reciente al más viejo
    legacy: 'nauru.meditation-journeys.v1'
  };
  const allStorageKeys = () => [STORAGE_KEYS.current, ...STORAGE_KEYS.previous, STORAGE_KEYS.legacy];
  // Lee el perfil y migra una sola vez desde claves anteriores. Nunca pierde el progreso:
  // la clave vieja se borra solo después de escribir la nueva.
  function loadProfile(storage) {
    try {
      const stored = storage.getItem(STORAGE_KEYS.current);
      if (stored) return { state: cleanProfile(JSON.parse(stored)), available: true };
      for (const key of STORAGE_KEYS.previous) {
        const old = storage.getItem(key);
        if (!old) continue;
        const state = cleanProfile(JSON.parse(old));
        storage.setItem(STORAGE_KEYS.current, JSON.stringify(state));
        storage.removeItem(key);
        return { state, available: true, migratedFrom: key };
      }
      const legacy = storage.getItem(STORAGE_KEYS.legacy);
      if (legacy) {
        const state = migrateLegacy(JSON.parse(legacy));
        storage.setItem(STORAGE_KEYS.current, JSON.stringify(state));
        return { state, available: true, migratedFrom: STORAGE_KEYS.legacy };
      }
      return { state: cleanProfile(null), available: true };
    } catch {
      return { state: cleanProfile(null), available: false };
    }
  }

  const api = { PURPOSE_DURATIONS, JOURNEY_CATEGORIES, PRACTICE_KEYS, MAX_DAYS, MAX_LOG, MAX_CYCLES, validMinutes, validSessionId, localDay, validDay, uniqueDays, cleanProfile, migrateLegacy, dayCounted, completeJourneyDay, recordSession, startNewPurpose, isBreathing, onlyBreathed, profileStats, toggleFavorite, lastHeard, STORAGE_KEYS, allStorageKeys, loadProfile };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Profile = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
