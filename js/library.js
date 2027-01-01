// Lista de guiadas: buscar, filtrar y agrupar por serie. Lógica pura, sin DOM: se usa en el navegador (window.Library) y en las pruebas de Node (require).
(function (root) {
  'use strict';
  // Con pocas meditaciones se ven todas de una vez: buscar y filtrar solo sumaría cosas en pantalla.
  const TOOLS_FROM = 7;
  const plain = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Cada palabra escrita tiene que estar en el título; un número busca el de la meditación («2» y «02» son la misma).
  function matches(session, query) {
    const title = plain(session.title), words = plain(query).split(/[^a-z0-9]+/).filter(Boolean);
    return words.every(word => (/^\d+$/.test(word) ? Number(word) === session.number : title.includes(word) || 'meditacion'.startsWith(word)));
  }
  const FILTERS = {
    todas: () => true,
    pendientes: (id, { heard }) => !heard.has(id),
    favoritas: (id, { favorites }) => favorites.has(id),
    descargadas: (id, { downloaded }) => downloaded.has(id)
  };
  // Duraciones, en los mismos minutos enteros que dicen las tarjetas (wholeMinutes, en js/app.js): ninguna meditación queda en dos ni en medio.
  const DURATIONS = Object.freeze([{ id: 'corta', name: 'Hasta 10 min', from: 0, to: 10 }, { id: 'media', name: '11 a 15 min', from: 11, to: 15 }, { id: 'larga', name: 'Más de 15 min', from: 16, to: Infinity }]);
  const minutes = session => Math.max(1, Math.floor(Math.ceil(session.seconds) / 60));
  const lasts = (session, id) => { const d = DURATIONS.find(x => x.id === id); return !d || (minutes(session) >= d.from && minutes(session) <= d.to); };
  // Lo que se ofrece para filtrar. El tema es la categoría del catálogo, en el orden de order. Si todas son iguales, no hay nada que elegir.
  function choices(sessions, order) {
    const all = Object.values(sessions), some = list => list.length > 1 ? list : [];
    return { durations: some(DURATIONS.filter(d => all.some(s => lasts(s, d.id)))), themes: some(order.filter(c => all.some(s => s.category === c))) };
  }
  // sessions: catálogo por id. Devuelve los ids por número.
  function select(sessions, { query = '', filter = 'todas', duration = null, theme = null, heard = new Set(), favorites = new Set(), downloaded = new Set() } = {}) {
    const keep = FILTERS[filter] || FILTERS.todas;
    return Object.keys(sessions).sort((a, b) => sessions[a].number - sessions[b].number)
      .filter(id => keep(id, { heard, favorites, downloaded }) && (!theme || sessions[id].category === theme) && lasts(sessions[id], duration) && matches(sessions[id], query));
  }
  // Reparte los ids en sus series, según el número. Una meditación sin serie va al final: nunca queda escondida.
  function group(sessions, ids, collections) {
    const groups = collections.map(c => ({ ...c, ids: ids.filter(id => sessions[id].number >= c.from && sessions[id].number <= c.to) }));
    const placed = new Set(groups.flatMap(g => g.ids)), rest = ids.filter(id => !placed.has(id));
    if (rest.length) groups.push({ name: 'Otras', ids: rest });
    return groups.filter(g => g.ids.length);
  }
  const api = { TOOLS_FROM, FILTERS, DURATIONS, choices, plain, matches, select, group };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Library = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
