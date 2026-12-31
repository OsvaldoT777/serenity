// Escena de «Pausa nocturna». Dibuja un instante a partir del tiempo: no guarda estado ni usa relojes propios.
// Un loto se abre al inhalar, irradia mientras se sostiene, y se pliega y pasa a ámbar al exhalar. Entre tandas descansa a medio abrir.
(function (root) {
  'use strict';
  const TIEMPOS = { prep: 16, inhala: 4, sosten: 7, exhala: 8, cierre: 32 }; // cierre: Karunesh dice su frase (entra 4 s después de la última exhalación)
  const SENALES = [.3, 4.3, 8.3]; // segundos en que se presenta cada cuenco
  // [tandas, respiraciones por tanda], según los segundos de pausa. El tiempo que sobra se reparte entre las tandas, para respirar al ritmo propio.
  // 4-7-8: tandas de cuatro, el máximo que indica para empezar el programa de Andrew Weil (Universidad de Arizona).
  const TANDAS = { 7: { 3: [2, 4], 7: [4, 4] }, 4: { 3: [2, 6], 7: [4, 6] } };
  const AVISOS = [3, 1.5]; // segundos antes de cada tanda en que dos toques avisan que sigue
  const ciclo = () => TIEMPOS.inhala + TIEMPOS.sosten + TIEMPOS.exhala;
  const plan = minutos => { const [tandas, por] = TANDAS[TIEMPOS.sosten][minutos], tanda = por * ciclo(); return { tandas, por, tanda, libre: (minutos * 60 - tandas * tanda) / (tandas - 1) }; };
  const respiraciones = minutos => { const { tandas, por } = plan(minutos); return tandas * por; };
  const duracion = minutos => TIEMPOS.prep + minutos * 60 + TIEMPOS.cierre;

  const TAU = Math.PI * 2;
  const limita = x => Math.max(0, Math.min(1, x));
  const suave = x => { x = limita(x); return x * x * (3 - 2 * x); };
  const onda = k => (1 - Math.cos(Math.PI * limita(k))) / 2;
  const mezcla = (a, b, k) => a + (b - a) * k;

  // Qué pasa en el segundo t. abre: cuán abierta está la flor; brillo: cuánto irradia; ambar: cuánto tomó ese color.
  function momento(t, minutos) {
    const total = respiraciones(minutos), s = t - TIEMPOS.prep, fin = s - minutos * 60;
    if (s < 0) { // cada cuenco se presenta con un anticipo breve de lo que va a hacer la flor
      const [a, b, c] = SENALES;
      return { fase: 'prepara', n: 0, total, avance: 0, nace: suave(t / 2.5), abre: .42 * (onda((t - a) / 3.4) - onda((t - c) / 3.8)), brillo: .6 * suave((t - b) / .5) * (1 - suave((t - b - 3) / .9)), ambar: 1 - onda((t - a) / 3) + onda((t - c) / 3.8) };
    }
    if (fin >= 0) return { fase: 'cierra', n: total, total, avance: 1, nace: 1, abre: .1 * suave(fin / 6), brillo: 0, ambar: 1, fin };
    const { por, tanda, libre } = plan(minutos), avance = s / (minutos * 60), i = Math.floor(s / (tanda + libre)), p = s - i * (tanda + libre);
    if (p >= tanda) {
      const q = p - tanda, resta = libre - q;
      return { fase: 'libre', n: (i + 1) * por, total, avance, nace: 1, abre: .2 * suave(q / 3) * suave(resta / 1.5), brillo: 0, ambar: 1, q, resta, aviso: AVISOS.reduce((v, a) => resta > a ? v : Math.exp(-(a - resta) * 2.4), 0) };
    }
    const v = Math.floor(p / ciclo()), u = p - v * ciclo(), n = i * por + v, base = { n, total, avance, nace: 1 };
    if (u < TIEMPOS.inhala) { const k = u / TIEMPOS.inhala; return { ...base, fase: 'inhala', k, abre: onda(k), brillo: .25 * suave(k), ambar: 1 - onda(k * 1.5) }; }
    if (u < TIEMPOS.inhala + TIEMPOS.sosten) { const q = u - TIEMPOS.inhala; return { ...base, fase: 'sosten', k: q / TIEMPOS.sosten, q, abre: 1, brillo: .25 + .75 * suave(q / 1.4), ambar: 0 }; }
    const k = (u - TIEMPOS.inhala - TIEMPOS.sosten) / TIEMPOS.exhala;
    return { ...base, fase: 'exhala', k, abre: 1 - onda(k), brillo: 1 - suave(k * 3), ambar: suave(k * 1.5) };
  }

  // Capas de pétalos, de afuera hacia adentro: cantidad, largo, medio ancho y giro. «turno»: cuándo se abre, de 0 (primero) a 1.
  const CAPAS = [
    { n: 12, largo: .98, ancho: .235, giro: .5, turno: .42, lleno: 0 },
    { n: 12, largo: .8, ancho: .185, giro: 0, turno: .28, lleno: .75 },
    { n: 8, largo: .57, ancho: .165, giro: .5, turno: .14, lleno: 1 },
    { n: 8, largo: .4, ancho: .125, giro: 0, turno: 0, lleno: 1 }
  ];
  const BASE = 420; // píxeles por radio con que se dibuja cada pétalo una sola vez
  const ORO = { borde: '#FFE3A3', medio: '236,180,90', punta: '255,214,130', vena: '255,236,190' }, AMBAR = { borde: '#F0A24E', medio: '196,104,38', punta: '232,142,62', vena: '255,190,120' };
  const CHISPAS = Array.from({ length: 34 }, (_, i) => [TAU * ((i * .618034) % 1), ((i * 7) % 17) / 17, .8 + (i * 5) % 7 * .2, .5 + (i % 5) * .16]);

  function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function destello(color) {
    const c = lienzo(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    color.forEach(([a, b]) => r.addColorStop(a, b)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  }
  // Un pétalo que apunta hacia arriba, con su base en el centro de abajo.
  function petalo({ largo, ancho, lleno }, color) {
    const L = largo * BASE, A = ancho * BASE, m = 10, c = lienzo(Math.ceil(A * 2 + m * 2), Math.ceil(L + m * 2)), g = c.getContext('2d');
    g.translate(A + m, L + m); g.lineCap = g.lineJoin = 'round';
    const traza = k => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-A * .75 * k, -L * .2, -A * 1.45 * k, -L * .6, 0, -L * (.5 + .5 * k)); g.bezierCurveTo(A * 1.45 * k, -L * .6, A * .75 * k, -L * .2, 0, 0); };
    if (lleno) {
      const d = g.createLinearGradient(0, 0, 0, -L);
      d.addColorStop(0, `rgba(${color.medio},${.1 * lleno})`); d.addColorStop(.45, `rgba(${color.medio},${.26 * lleno})`); d.addColorStop(1, `rgba(${color.punta},${.55 * lleno})`);
      traza(1); g.fillStyle = d; g.fill();
      g.strokeStyle = `rgba(${color.vena},.3)`; g.lineWidth = 1.3;
      for (const x of [-.52, -.26, 0, .26, .52]) { g.beginPath(); g.moveTo(0, -L * .16); g.quadraticCurveTo(A * x * 1.25, -L * .52, A * x * .4, -L * (.9 - Math.abs(x) * .22)); g.stroke(); }
    } else { traza(.86); g.strokeStyle = `rgba(${color.punta},.35)`; g.lineWidth = 1.5; g.stroke(); }
    traza(1); g.strokeStyle = color.borde;
    if (lleno) { g.globalAlpha = .2; g.lineWidth = 9; g.stroke(); }
    g.globalAlpha = lleno ? .95 : .62; g.lineWidth = lleno ? 3 : 2; g.stroke();
    return { c, x: -(A + m) / BASE, y: -(L + m) / BASE, w: c.width / BASE, h: c.height / BASE };
  }

  function crear(canvas) {
    const g = canvas.getContext('2d');
    const halo = destello([[0, 'rgba(255,214,130,.55)'], [.35, 'rgba(236,178,84,.2)'], [1, 'rgba(225,170,80,0)']]);
    const brasa = destello([[0, 'rgba(244,150,66,.6)'], [.35, 'rgba(214,116,44,.24)'], [1, 'rgba(190,96,36,0)']]);
    const esfera = destello([[0, '#fff'], [.13, '#FFF8E2'], [.2, 'rgba(255,222,146,.75)'], [.45, 'rgba(240,186,92,.22)'], [1, 'rgba(225,170,80,0)']]);
    const petalos = CAPAS.map(c => [petalo(c, ORO), petalo(c, AMBAR)]);
    let W = 0, H = 0, D = 1, tope = 2.5;
    function medir() {
      D = Math.min(root.devicePixelRatio || 1, tope); W = canvas.clientWidth; H = canvas.clientHeight;
      const w = Math.max(1, Math.round(W * D)), h = Math.max(1, Math.round(H * D)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    const luz = (sprite, x, y, r, a) => { if (a > .004) { g.globalAlpha = Math.min(1, a); g.drawImage(sprite, x - r, y - r, r * 2, r * 2); } };

    // zona: { x, y, ancho, alto } donde debe entrar la escena, en píxeles de la pantalla.
    function dibujar(t, { minutos, zona, quieta }) {
      const m = momento(t, minutos), fase = m.fase;
      // Sin movimiento: la flor queda abierta y solo cambian la luz y el color de cada fase.
      if (quieta) { m.abre = 1; m.brillo = fase === 'sosten' ? 1 : .2; m.ambar = ['exhala', 'libre', 'cierra'].includes(fase) ? 1 : 0; }
      g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
      const S = Math.max(10, Math.min(zona.ancho, zona.alto) / 2.3), cx = zona.x + zona.ancho / 2, cy = zona.y + zona.alto / 2, fino = Math.max(.8, S / 190);
      const noche = 1 - .22 * m.avance; // la luz baja de a poco hasta el final
      g.globalCompositeOperation = 'lighter';

      // Resplandor de fondo: dorado al abrirse, ámbar al plegarse.
      const aura = S * (.75 + .6 * m.abre + .15 * m.brillo);
      luz(halo, cx, cy, aura, m.nace * noche * (1 - m.ambar) * (.35 + .5 * m.brillo)); luz(brasa, cx, cy, aura, m.nace * noche * m.ambar * .75);

      // Mientras se sostiene, la luz sale del centro en ondas y rayos lentos.
      if (m.brillo > .02 && fase !== 'inhala') {
        const q = quieta ? 1 : t;
        g.lineWidth = fino;
        for (let i = 0; i < 24; i++) {
          const a = i * TAU / 24, largo = S * (1.02 + .1 * Math.sin(q * 1.1 + i * 2.4)), d = g.createLinearGradient(cx + Math.cos(a) * S * .5, cy + Math.sin(a) * S * .5, cx + Math.cos(a) * largo, cy + Math.sin(a) * largo);
          d.addColorStop(0, 'rgba(255,226,160,0)'); d.addColorStop(.6, 'rgba(255,226,160,.5)'); d.addColorStop(1, 'rgba(255,226,160,0)');
          g.globalAlpha = noche * m.brillo * .7; g.strokeStyle = d; g.beginPath(); g.moveTo(cx + Math.cos(a) * S * .5, cy + Math.sin(a) * S * .5); g.lineTo(cx + Math.cos(a) * largo, cy + Math.sin(a) * largo); g.stroke();
        }
        if (!quieta) for (let i = 0; i < 3; i++) {
          const k = (t / 5.4 + i / 3) % 1; g.globalAlpha = noche * m.brillo * .42 * Math.sin(Math.PI * k); g.strokeStyle = '#FFE3A3'; g.lineWidth = fino * 1.4;
          g.beginPath(); g.arc(cx, cy, S * (.2 + .82 * k), 0, TAU); g.stroke();
        }
      }

      // Pétalos: se abren de adentro hacia afuera y se pliegan al revés.
      g.globalCompositeOperation = 'source-over'; // sumadas, las capas se quemarían en el centro
      CAPAS.forEach((capa, i) => {
        const k = suave((m.abre - capa.turno * .55) / (1 - capa.turno * .55)), largo = mezcla(.34 / capa.largo * (.8 + .1 * i), 1, k), ancho = mezcla(.5, 1, k) * largo;
        const visible = m.nace * noche * mezcla([.0, .3, .6, .85][i], 1, k) * (.74 + .26 * m.brillo);
        for (let j = 0; j < capa.n; j++) {
          const a = (j + capa.giro) * TAU / capa.n + (1 - k) * .22;
          g.setTransform(D, 0, 0, D, cx * D, cy * D); g.rotate(a); g.scale(S * ancho, S * largo);
          petalos[i].forEach((p, color) => { const v = visible * (color ? m.ambar : 1 - m.ambar); if (v > .01) { g.globalAlpha = v; g.drawImage(p.c, p.x, p.y, p.w, p.h); } });
        }
      });
      g.setTransform(D, 0, 0, D, 0, 0); g.globalCompositeOperation = 'lighter';

      // Centro: flor de la vida y corazón de luz.
      const r = S * mezcla(.085, .12, m.abre); g.strokeStyle = m.ambar > .5 ? '#F2B26A' : '#FFE6AE'; g.lineWidth = fino; g.globalAlpha = m.nace * noche * .55;
      g.beginPath(); for (let i = 0; i < 6; i++) { const x = cx + r * Math.cos(i * TAU / 6), y = cy + r * Math.sin(i * TAU / 6); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.stroke();
      const aviso = m.aviso || 0;
      luz(brasa, cx, cy, S * .5, m.nace * m.ambar * noche); luz(esfera, cx, cy, S * (.24 + .1 * m.brillo + .1 * aviso), m.nace * noche * (.62 + .38 * Math.max(m.brillo, aviso)));

      // Un punto por segundo de la fase: se encienden de a uno y acompañan la cuenta sin números.
      const aro = S * 1.09;
      const cuantos = TIEMPOS[fase], cuenta = ['inhala', 'sosten', 'exhala'].includes(fase);
      if (cuenta) for (let i = 0; i < cuantos; i++) {
        const a = TAU / 4 - (i - (cuantos - 1) / 2) * .15, x = cx + Math.cos(a) * S * 1.01, y = cy + Math.sin(a) * S * 1.01, pasado = m.k * cuantos - i;
        g.globalAlpha = noche * .5; g.fillStyle = '#E2B460'; g.beginPath(); g.arc(x, y, fino * 1.5, 0, TAU); g.fill();
        luz(esfera, x, y, fino * 11, noche * suave(pasado / .25));
      }

      // Arco de progreso de toda la práctica.
      g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
      g.globalAlpha = m.nace * .22; g.strokeStyle = '#E2B460'; g.lineWidth = fino * 1.6; g.beginPath(); g.arc(cx, cy, aro, 0, TAU); g.stroke();
      if (m.avance > 0) {
        const hasta = -TAU / 4 + TAU * m.avance;
        g.globalAlpha = .9; g.strokeStyle = '#EDBE68'; g.lineWidth = fino * 2.6; g.beginPath(); g.arc(cx, cy, aro, -TAU / 4, hasta); g.stroke();
        g.globalCompositeOperation = 'lighter'; if (m.avance < 1) luz(esfera, cx + Math.cos(hasta) * aro, cy + Math.sin(hasta) * aro, S * .045, .8);
      }

      // Motas de luz que se alejan despacio.
      g.globalCompositeOperation = 'lighter';
      if (!quieta) for (const [a, nace, talla, ritmo] of CHISPAS) {
        const k = (t * .035 * ritmo * 2 + nace) % 1, d = S * (.3 + .85 * k);
        luz(esfera, cx + Math.cos(a + k * .3) * d, cy + Math.sin(a + k * .3) * d, talla * fino * 3, m.nace * noche * Math.sin(Math.PI * k) * (.2 + .6 * m.brillo));
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      return m;
    }
    return { medir, dibujar, alivia() { tope = 1.5; medir(); } }; // alivia: menos detalle si el equipo no llega
  }
  root.Loto = { TIEMPOS, SENALES, TANDAS, AVISOS, plan, duracion, respiraciones, momento, crear };
})(window);
