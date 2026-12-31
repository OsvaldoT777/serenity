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
    favoritas: (id, { favorites }) => favorites.has(id)
  };
  // sessions: catálogo por id. Devuelve los ids por número.
  function select(sessions, { query = '', filter = 'todas', heard = new Set(), favorites = new Set() } = {}) {
    const keep = FILTERS[filter] || FILTERS.todas;
    return Object.keys(sessions).sort((a, b) => sessions[a].number - sessions[b].number)
      .filter(id => keep(id, { heard, favorites }) && matches(sessions[id], query));
  }
  // Reparte los ids en sus series, según el número. Una meditación sin serie va al final: nunca queda escondida.
  function group(sessions, ids, collections) {
    const groups = collections.map(c => ({ ...c, ids: ids.filter(id => sessions[id].number >= c.from && sessions[id].number <= c.to) }));
    const placed = new Set(groups.flatMap(g => g.ids)), rest = ids.filter(id => !placed.has(id));
    if (rest.length) groups.push({ name: 'Otras', ids: rest });
    return groups.filter(g => g.ids.length);
  }
  const api = { TOOLS_FROM, FILTERS, plain, matches, select, group };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Library = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
