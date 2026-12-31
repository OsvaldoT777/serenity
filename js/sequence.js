// Pantalla «Hoy»: qué meditación corresponde según la secuencia fija.
// Regla (decidida el 25/12/2026): cualquier práctica completa suma su día, pero solo una guiada avanza la serie.
// Se propone siempre la primera guiada de la serie que falte escuchar en el propósito actual.
// Si ya se escucharon todas las grabadas y faltan grabar otras, la página ofrece elegir. Con la serie completa, se repite con aviso.
(function (root) {
  'use strict';
  const P = typeof module !== 'undefined' && module.exports ? require('./profile.js') : root.Profile;

  // Recorre el propósito actual y devuelve la vuelta (0 = primera) y los lugares de la serie ya escuchados en ella.
  function seriesProgress(state, catalog) {
    const { SERIES, SERIES_LENGTH } = catalog;
    const lastCycle = state.cycles[state.cycles.length - 1];
    const log = state.log.filter(e => !lastCycle || e.d > lastCycle.completedOn);
    let lap = 0, heard = new Set();
    const mark = slot => {
      heard.add(slot);
      if (heard.size === SERIES_LENGTH) { lap += 1; heard = new Set(); }
    };
    // Perfiles viejos: un día sin registro de sesiones se toma como hecho en el orden de la serie.
    const logged = new Set(log.map(e => e.d));
    state.days.filter(d => !logged.has(d)).forEach(() => mark(heard.size + 1));
    log.forEach(e => { const slot = e.s ? SERIES.indexOf(e.s) + 1 : 0; if (slot && !heard.has(slot)) mark(slot); });
    return { lap, heard };
  }

  function nextMeditation(state, catalog) {
    const { SERIES, SERIES_LENGTH, GUIDED_SESSIONS } = catalog;
    const { lap, heard } = seriesProgress(state, catalog);
    const pending = Array.from({ length: SERIES_LENGTH }, (_, i) => i + 1).filter(slot => !heard.has(slot));
    const recorded = slot => !!(SERIES[slot - 1] && GUIDED_SESSIONS[SERIES[slot - 1]]);
    const slot = pending.find(recorded) || pending[0];
    return {
      slot,
      sessionId: recorded(slot) ? SERIES[slot - 1] : null,
      available: recorded(slot),
      repeats: lap > 0,
      firstRepeat: lap === 1 && heard.size === 0
    };
  }

  // status: 'pending' (falta la práctica de hoy), 'done' (hoy ya sumó) o 'complete' (propósito cumplido).
  // next: la meditación que toca, hoy si falta practicar o en la próxima práctica si hoy ya sumó.
  function todayPlan(state, date, catalog) {
    const { count, complete } = P.profileStats(state);
    const status = complete ? 'complete' : P.dayCounted(state, date) ? 'done' : 'pending';
    return { status, count, target: state.target, next: complete ? null : nextMeditation(state, catalog) };
  }

  const api = { seriesProgress, nextMeditation, todayPlan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sequence = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
