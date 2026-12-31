// Portada de apertura. Se ve cada vez que se entra o se refresca la página y siempre lleva a Hoy (el arranque está al final de js/app.js).
// Espera a que la persona toque «Comenzar», haya meditado antes o no: nunca pasa sola.
// No aparece al moverse entre pantallas ni al volver de otra aplicación: ahí la página sigue abierta y no se carga de nuevo.
(function () {
  'use strict';
  const cover = document.querySelector('#opening'), enter = document.querySelector('#opening-enter');
  if (!cover || typeof cover.showModal !== 'function') return;
  // El nombre entra en un renglón, tenga las letras que tenga.
  const name = document.querySelector('#opening-name');
  name.style.setProperty('--letters', Math.max(8, name.textContent.length));

  let leaving = false;
  function leave() {
    if (leaving) return;
    leaving = true;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    cover.classList.add('leaving');
    setTimeout(() => {
      cover.close();
      const title = document.querySelector('.view:not([hidden]) h1');
      if (title) title.focus({ preventScroll:true });
    }, calm ? 0 : 450);
  }
  enter.addEventListener('click', leave);
  cover.addEventListener('cancel', e => { e.preventDefault(); leave(); });
  cover.showModal(); cover.focus(); // el foco empieza en la portada: el botón no aparece marcado al abrir
})();
