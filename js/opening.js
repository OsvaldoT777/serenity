// Portada de apertura. Se ve cada vez que se entra o se refresca la página y siempre lleva a Hoy (el arranque está al final de js/app.js): completa, con «Comenzar»,
// hasta que la persona medita por primera vez en ese navegador; después pasa sola, y un toque la adelanta.
// No aparece al moverse entre pantallas ni al volver de otra aplicación: ahí la página sigue abierta y no se carga de nuevo.
(function () {
  'use strict';
  const PAUSE = 2800;
  const cover = document.querySelector('#opening'), enter = document.querySelector('#opening-enter');
  if (!cover || typeof cover.showModal !== 'function') return;
  // Ya meditó: tiene una práctica completa o una guiada a medias. Las claves son las de js/profile.js y js/app.js, que cargan después.
  function hasMeditated() {
    const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
    const { log, days } = read('app-meditacion.profile.v2');
    return [log, days].some(list => Array.isArray(list) && list.length > 0) || Object.keys(read('app-meditacion.a-medias.v2')).length > 0;
  }

  // El nombre entra en un renglón, tenga las letras que tenga.
  const name = document.querySelector('#opening-name');
  name.style.setProperty('--letters', Math.max(8, name.textContent.length));

  const known = hasMeditated();
  let timer = 0, leaving = false;
  function leave() {
    if (leaving) return;
    leaving = true; clearTimeout(timer);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    cover.classList.add('leaving');
    setTimeout(() => {
      cover.close();
      const title = document.querySelector('.view:not([hidden]) h1');
      if (title) title.focus({ preventScroll:true });
    }, calm ? 0 : 450);
  }
  cover.classList.toggle('brief', known);
  enter.addEventListener('click', leave);
  cover.addEventListener('cancel', e => { e.preventDefault(); leave(); });
  cover.showModal(); cover.focus(); // el foco empieza en la portada: el botón no aparece marcado al abrir
  if (known) { cover.addEventListener('click', leave); timer = setTimeout(leave, PAUSE); }
})();
