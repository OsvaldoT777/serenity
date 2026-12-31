// Copia del progreso en un archivo o un texto, para llevarlo a otro dispositivo sin cuentas ni servidor.
// Lógica pura, sin DOM: se usa en el navegador (window.Backup) y en las pruebas de Node (require).
(function (root) {
  'use strict';
  const { cleanProfile, localDay } = typeof module !== 'undefined' && module.exports ? require('./profile.js') : root.Profile;
  // Sin el nombre de la marca: si cambia, las copias viejas siguen sirviendo.
  const KIND = 'app-meditacion.copia';
  const MAX_BYTES = 500000; // un perfil lleno ocupa cerca de 80 KB
  const fileName = (date = new Date()) => `mi-progreso-meditacion-${localDay(date)}.txt`;
  const toBase64 = text => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(''));
  const fromBase64 = code => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(code), c => c.charCodeAt(0)));
  // Solo lo que difiere de un perfil nuevo: así el código queda corto. Al leer, cleanProfile completa el resto.
  function compact(state) {
    const profile = cleanProfile(state), base = cleanProfile(null);
    return Object.fromEntries(Object.entries(profile).filter(([key, value]) => key === 'version' || JSON.stringify(value) !== JSON.stringify(base[key])));
  }
  // Texto para personas, con los datos en un código al final. Los corchetes marcan dónde empieza y termina,
  // y el código evita los signos _ * ~ que WhatsApp usa para dar formato.
  function createBackup(state, summary = '', date = new Date()) {
    const code = toBase64(JSON.stringify({ kind: KIND, version: 1, savedOn: localDay(date), profile: compact(state) }));
    return [`Mi progreso de meditación, ${localDay(date).split('-').reverse().join('/')}`, summary, '',
      'Para recuperarlo, copia este mensaje completo y, en tu otro teléfono, ve a «Tu perfil», entra en «Pasar mi progreso a otro teléfono» y elige «Pegar tu progreso».', '',
      `[MP1:${code}]`].filter((line, i) => i !== 1 || line).join('\n');
  }
  // Devuelve el perfil normalizado, o null si el texto no es una copia de esta app.
  function readBackup(text) {
    try {
      const clean = String(text).replace(/^\uFEFF/, '').trim();
      // Las primeras copias eran solo JSON y se siguen leyendo.
      const code = clean.startsWith('{') ? null : clean.match(/\[MP1:([A-Za-z0-9+/=\s]+)\]/);
      if (!clean.startsWith('{') && !code) return null;
      const data = JSON.parse(code ? fromBase64(code[1].replace(/\s/g, '')) : clean);
      if (!data || data.kind !== KIND || data.version !== 1 || !data.profile || data.profile.version !== 2) return null;
      return cleanProfile(data.profile);
    } catch {
      return null;
    }
  }
  const hasProgress = state => !!(state.days.length || state.log.length || state.cycles.length);
  const api = { KIND, MAX_BYTES, fileName, createBackup, readBackup, hasProgress };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Backup = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
