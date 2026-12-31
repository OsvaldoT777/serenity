// Marca de la app: único lugar del código JavaScript donde vive el nombre.
// El nombre definitivo está pendiente. Para cambiarlo en toda la web: node scripts/rebrand.mjs (ver README).
(function (root) {
  'use strict';
  const BRAND = Object.freeze({
    name: 'SERENITY',             // la app todavía no tiene nombre: palabra neutra para la pestaña, el ícono y la pantalla de bloqueo
    voice: 'Karunesh',              // firma de la voz: «con la voz de…» en Hoy, la lista y el reproductor
    artwork: 'assets/simbolo-512.jpg' // 512×512, solo el símbolo: pantalla de bloqueo cuando la sesión no tiene portada
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = BRAND;
  else root.BRAND = BRAND;
})(typeof globalThis !== 'undefined' ? globalThis : this);
