// Escena de «Equilibrio cuadrado». Dibuja un instante a partir del tiempo: no guarda estado ni usa relojes propios.
// Una luz recorre los cuatro lados a velocidad constante: sube (inhala), cruza (sostén), baja (exhala) y cierra (descansa).
(function (root) {
  'use strict';
  const TIEMPOS = { prep: 16, inhala: 4, sosten: 4, exhala: 4, vacio: 4, cierre: 12 };
  const SENALES = [.3, 3.6, 6.9, 10.2]; // segundos en que se presenta cada esquina, con su nota
  // Una vuelta dura 16 s y no entra justa en un minuto: se hacen vueltas enteras. 4 + 7 = 11: «2 minutos más» llega a la práctica de 3.
  const VUELTAS = { 1: 4, 2: 7, 3: 11 };
  const LADOS = ['inhala', 'sosten', 'exhala', 'vacio'];
  const ciclo = () => LADOS.reduce((s, l) => s + TIEMPOS[l], 0);
  const respiraciones = minutos => VUELTAS[minutos];
  const practica = minutos => respiraciones(minutos) * ciclo();
  const duracion = minutos => TIEMPOS.prep + practica(minutos) + TIEMPOS.cierre;

  const TAU = Math.PI * 2;
  const limita = x => Math.max(0, Math.min(1, x));
  const suave = x => { x = limita(x); return x * x * (3 - 2 * x); };
  const onda = k => (1 - Math.cos(Math.PI * limita(k))) / 2;

  // Medidas respecto del radio del círculo exterior.
  const MEDIO = .665, REDONDEO = .085, PASOS = 240, NIVELES = 24; // medio lado, radio de las esquinas, tramos del recorrido y escalones de brillo
  // u recorre el cuadrado: 0 abajo a la izquierda, ¼ arriba a la izquierda, ½ arriba a la derecha, ¾ abajo a la derecha.
  // Cada esquina se parte en su mitad: ahí cambia la fase.
  function lugar(u) {
    u = ((u % 1) + 1) % 1;
    const lado = Math.floor(u * 4), arco = REDONDEO * Math.PI / 4, recto = 2 * (MEDIO - REDONDEO), d = (u * 4 - lado) * (recto + 2 * arco), c = MEDIO - REDONDEO;
    let x, y; // sobre el lado izquierdo, de abajo hacia arriba
    if (d < arco) { const a = Math.PI * .75 + d / REDONDEO; x = -c + REDONDEO * Math.cos(a); y = c + REDONDEO * Math.sin(a); }
    else if (d < arco + recto) { x = -MEDIO; y = c - (d - arco); }
    else { const a = Math.PI + (d - arco - recto) / REDONDEO; x = -c + REDONDEO * Math.cos(a); y = -c + REDONDEO * Math.sin(a); }
    for (let i = 0; i < lado; i++) [x, y] = [-y, x]; // un cuarto de giro por lado
    return [x, y];
  }
  const RECORRIDO = Array.from({ length: PASOS + 1 }, (_, i) => lugar(i / PASOS));
  const ESQUINAS = [0, .25, .5, .75].map(lugar);
  // Un punto por segundo en cada lado: acompañan la cuenta sin números.
  const SEGUNDOS = LADOS.flatMap((l, i) => Array.from({ length: TIEMPOS[l] - 1 }, (_, s) => (i + (s + 1) / TIEMPOS[l]) / 4));
  // Chispas de la estela: cuánto quedan atrás, separación, tamaño y ritmo de brillo.
  const CHISPAS = Array.from({ length: 46 }, (_, i) => [.004 + .15 * Math.pow((i * .618034) % 1, 1.5), ((i * .7548777) % 1 - .5) * 2, .8 + (i * 5) % 7 * .2, 1.6 + (i % 5) * .4]);
  const ESTRELLAS = Array.from({ length: 30 }, (_, i) => [TAU * ((i * .618034) % 1), .2 + .92 * ((i * 7) % 11) / 10, 3.5 + (i * 5) % 7 * .7, (i % 9) * .22, .7 + (i % 5) * .17]);

  // Qué pasa en el segundo t. «avance» es el lugar de la luz en el cuadrado y «aire», cuán llenos están los pulmones.
  function momento(t, minutos) {
    const total = respiraciones(minutos), s = t - TIEMPOS.prep, fin = s - practica(minutos);
    if (s < 0) return { fase: 'prepara', avance: 0, aire: 0, n: 0, total, enciende: suave((s + 2) / 2), nace: suave(t / 2.5) };
    if (fin >= 0) return { fase: 'cierra', avance: 0, aire: 0, n: total, total, enciende: 1, nace: 1, fin };
    const n = Math.floor(s / ciclo()); let p = s - n * ciclo(), i = 0;
    while (i < 3 && p >= TIEMPOS[LADOS[i]]) { p -= TIEMPOS[LADOS[i]]; i += 1; }
    const fase = LADOS[i], k = p / TIEMPOS[fase];
    return { fase, lado: i, avance: (i + k) / 4, aire: [onda(k), 1, 1 - onda(k), 0][i], n, total, enciende: 1, nace: 1 };
  }

  function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function destello(color) {
    const c = lienzo(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    color.forEach(([a, b]) => r.addColorStop(a, b)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  }

  function crear(canvas) {
    const g = canvas.getContext('2d');
    const halo = destello([[0, 'rgba(255,214,130,.55)'], [.35, 'rgba(236,178,84,.2)'], [1, 'rgba(225,170,80,0)']]);
    const esfera = destello([[0, '#fff'], [.13, '#FFF8E2'], [.2, 'rgba(255,222,146,.75)'], [.45, 'rgba(240,186,92,.22)'], [1, 'rgba(225,170,80,0)']]);
    // El resplandor se dibuja chico y se agranda: es más parejo que un trazo ancho y no necesita filtros, que Safari no tiene.
    const cerca = lienzo(1, 1), lejos = lienzo(1, 1), gc = cerca.getContext('2d'), gl = lejos.getContext('2d');
    const fondo = lienzo(1, 1), gf = fondo.getContext('2d'); let fondoDe = '';
    let W = 0, H = 0, D = 1, tope = 2.5;
    function medir() {
      D = Math.min(root.devicePixelRatio || 1, tope); W = canvas.clientWidth; H = canvas.clientHeight;
      const talla = (c, w, h) => { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };
      talla(canvas, W * D, H * D); talla(cerca, W / 2, H / 2); talla(lejos, W / 7, H / 7);
    }
    const luz = (sprite, x, y, r, a) => { if (a > .004) { g.globalAlpha = Math.min(1, a); g.drawImage(sprite, x - r, y - r, r * 2, r * 2); } };

    // La geometría que no se mueve se dibuja una sola vez por tamaño.
    function trazarFondo(S) {
      const lado = Math.ceil(S * 2.4 * D), clave = `${lado}`; if (fondoDe === clave) return lado / D; fondoDe = clave;
      fondo.width = fondo.height = lado; const f = gf, fino = Math.max(.8, S / 210);
      f.setTransform(D, 0, 0, D, lado / 2, lado / 2); f.lineCap = 'round';
      const linea = (a, ancho, traza) => { f.beginPath(); traza(); f.strokeStyle = `rgba(226,180,96,${a})`; f.lineWidth = fino * ancho; f.stroke(); };
      const aro = (x, y, r) => { f.moveTo(x + r, y); f.arc(x, y, r, 0, TAU); };
      for (const [a, ancho] of [[.05, 13], [.09, 6], [.6, 1.7]]) linea(a, ancho, () => aro(0, 0, S)); // círculo exterior, con su resplandor
      linea(.26, 1, () => aro(0, 0, S * .945));
      linea(.2, 1, () => aro(0, 0, S * .6));
      linea(.26, 1, () => { const r = S * .872; f.moveTo(0, -r); f.lineTo(r, 0); f.lineTo(0, r); f.lineTo(-r, 0); f.closePath(); }); // rombo
      linea(.15, 1, () => { for (let i = 0; i < 4; i++) aro(S * .333 * Math.cos(i * TAU / 4 + TAU / 8) * 1.414, S * .333 * Math.sin(i * TAU / 4 + TAU / 8) * 1.414, S * .333); }); // cuatro círculos, uno por fase
      for (let i = 0; i < 4; i++) { // ejes que se pierden hacia afuera
        const x = Math.cos(i * TAU / 4), y = Math.sin(i * TAU / 4), d = f.createLinearGradient(x * S * .5, y * S * .5, x * S * 1.14, y * S * 1.14);
        d.addColorStop(0, 'rgba(226,180,96,0)'); d.addColorStop(.55, 'rgba(226,180,96,.4)'); d.addColorStop(1, 'rgba(226,180,96,0)');
        f.beginPath(); f.moveTo(x * S * .5, y * S * .5); f.lineTo(x * S * 1.14, y * S * 1.14); f.strokeStyle = d; f.lineWidth = fino; f.stroke();
      }
      return lado / D;
    }

    // zona: { x, y, ancho, alto } donde debe entrar la escena, en píxeles de la pantalla.
    function dibujar(t, { minutos, zona, quieta }) {
      const m = momento(t, minutos);
      g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
      const S = Math.max(10, Math.min(zona.ancho / 2.06, zona.alto / 2.12)), cx = zona.x + zona.ancho / 2, cy = zona.y + zona.alto / 2;
      const fino = Math.max(.8, S / 190), activa = m.fase !== 'prepara' && m.fase !== 'cierra';
      const lleno = m.fase === 'cierra' ? .75 * suave(m.fin / 4) : m.aire;
      const en = ([x, y]) => [cx + S * x, cy + S * y];

      const F = trazarFondo(S); g.globalAlpha = m.nace * (.8 + .2 * lleno); g.drawImage(fondo, cx - F / 2, cy - F / 2, F, F);

      // El centro es el aire: se llena al inhalar, queda encendido al sostener y se apaga al exhalar.
      g.globalCompositeOperation = 'lighter';
      const c = S * (.4 + .085 * lleno), claro = g.createRadialGradient(cx, cy, 0, cx, cy, c * 1.4);
      claro.addColorStop(0, `rgba(255,222,150,${.07 + .36 * lleno})`); claro.addColorStop(.55, `rgba(236,180,88,${.05 + .17 * lleno})`); claro.addColorStop(1, `rgba(214,150,62,${.03 + .08 * lleno})`);
      g.globalAlpha = m.nace; g.fillStyle = claro; g.fillRect(cx - c, cy - c, c * 2, c * 2);
      g.strokeStyle = '#F0C36E'; g.lineWidth = fino * 1.2; g.globalAlpha = m.nace * (.42 + .5 * lleno); g.strokeRect(cx - c, cy - c, c * 2, c * 2);
      luz(halo, cx, cy, S * 1.25, m.nace * (.1 + .34 * lleno));

      // Brillo de cada tramo: la luz y la estela que deja, que se va apagando durante una vuelta.
      const estela = u => {
        if (m.fase === 'prepara') return 0;
        if (m.fase === 'cierra') return Math.max(.85 * suave(m.fin / 3), Math.exp(-(1 - u) * 1.9) * (1 - suave(m.fin / 3)));
        if (quieta) return Math.floor(limita(u) * 3.9999) === m.lado ? 1 : .12; // sin movimiento: se enciende el lado entero
        let d = m.avance - u; if (d < 0) { if (!m.n) return 0; d += 1; } // en la primera vuelta todavía no hay estela anterior
        return Math.exp(-d * 1.9) * (1 - suave((d - .86) / .14) * .85); // delante de la luz el camino está casi apagado
      };
      const grupos = new Map(); let previo = -1, camino = null;
      for (let i = 0; i < PASOS; i++) {
        const k = Math.round((.13 + .87 * estela((i + .5) / PASOS)) * NIVELES), a = en(RECORRIDO[i]), b = en(RECORRIDO[i + 1]);
        if (k !== previo) { previo = k; if (!grupos.has(k)) grupos.set(k, new Path2D()); camino = grupos.get(k); camino.moveTo(a[0], a[1]); }
        camino.lineTo(b[0], b[1]);
      }
      const [ex, ey] = en(lugar(m.avance));
      for (const [ctx, escala, ancho, parte] of [[gc, .5, 5, .5], [gl, 1 / 7, 15, .75]]) {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
        ctx.setTransform(escala, 0, 0, escala, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#E39A3C'; ctx.lineWidth = fino * ancho;
        for (const [k, x] of grupos) { const b = k / NIVELES; ctx.globalAlpha = m.nace * b * b * parte; ctx.stroke(x); }
      }
      g.imageSmoothingQuality = 'high';
      g.globalAlpha = 1; g.drawImage(lejos, 0, 0, W, H); g.globalAlpha = .7; g.drawImage(cerca, 0, 0, W, H);
      g.globalCompositeOperation = 'source-over'; g.lineCap = 'butt';
      for (const [k, x] of grupos) {
        const b = k / NIVELES;
        g.globalAlpha = m.nace * (.3 + .7 * b); g.strokeStyle = '#C98F3C'; g.lineWidth = fino * 4.4; g.stroke(x);
        g.globalAlpha = m.nace * b; g.strokeStyle = b > .6 ? '#FFE9B4' : '#F6C972'; g.lineWidth = fino * 1.9; g.stroke(x);
      }
      g.globalCompositeOperation = 'lighter';

      // Esquinas: en la preparación se presentan una por una, con su nota; después laten cuando la luz llega.
      ESQUINAS.forEach((e, i) => {
        const [x, y] = en(e); let v = 0;
        if (m.fase === 'prepara') { const d = t - SENALES[i]; v = d < 0 ? 0 : suave(d / .25) * (.3 + .7 * Math.exp(-d / 1.5)); }
        else if (m.fase === 'cierra') v = .4 * suave(m.fin / 3);
        else if (quieta) v = m.lado === i ? .8 : 0;
        else { let d = m.avance - i / 4; if (d < 0) d = m.n ? d + 1 : 1; v = Math.exp(-d * 9); }
        g.globalAlpha = m.nace * (.42 + .58 * v); g.strokeStyle = v > .5 ? '#FFE2A0' : '#E2B460'; g.lineWidth = fino * (1.1 + .9 * v);
        g.beginPath(); g.arc(x, y, S * (.115 + .012 * v), 0, TAU); g.stroke();
        luz(halo, x, y, S * .3, m.nace * v * .95);
        if (m.fase === 'prepara') luz(esfera, x, y, S * .17, v * .9);
      });
      for (const u of SEGUNDOS) { const [x, y] = en(lugar(u)); luz(esfera, x, y, fino * 9, m.nace * (.3 + .55 * estela(u))); }

      // La luz y sus chispas.
      const presente = m.fase === 'prepara' ? m.enciende : m.fase === 'cierra' ? 1 - suave(m.fin / 2.5) : 1;
      if (!quieta || activa) {
        const [x, y] = quieta ? en(lugar((m.lado + .5) / 4)) : [ex, ey];
        if (!quieta && activa) for (const [atras, sep, r, ritmo] of CHISPAS) {
          const u = m.avance - atras; if (u < 0 && !m.n) continue;
          const [px, py] = lugar(u), abre = sep * (.012 + atras * .42), largo = Math.max(Math.abs(px), Math.abs(py));
          const q = en([px + (Math.abs(px) === largo ? abre : 0), py + (Math.abs(px) === largo ? 0 : abre)]);
          luz(esfera, q[0], q[1], r * fino * 2.6, (1 - atras / .16) * (.55 + .45 * Math.sin(t * ritmo * 2 + sep * 20)));
        }
        luz(halo, x, y, S * .36, presente); luz(esfera, x, y, S * .2, presente);
      }
      if (m.fase === 'cierra' && !quieta) for (const [a, d, talla, nace, ritmo] of ESTRELLAS) luz(esfera, cx + Math.cos(a) * d * S * .9, cy + Math.sin(a) * d * S * .9, talla * fino, suave((m.fin - nace) / 1.2) * (.55 + .45 * Math.sin(m.fin * ritmo + a * 9)));
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      return m;
    }
    return { medir, dibujar, alivia() { tope = 1.5; medir(); } }; // alivia: menos detalle si el equipo no llega
  }
  root.Cuadrado = { TIEMPOS, SENALES, VUELTAS, practica, duracion, respiraciones, momento, crear };
})(window);
