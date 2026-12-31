// Escena de «Flujo toroidal». Dibuja un instante a partir del tiempo: no guarda estado ni usa relojes propios.
// La luz sale del corazón, sube por el eje y se abre (inhalar); rodea por fuera y vuelve al corazón por la base (exhalar). Nunca se detiene.
(function (root) {
  'use strict';
  const TIEMPOS = { prep: 12, inhala: 5, exhala: 5, cierre: 12 };
  const ciclo = () => TIEMPOS.inhala + TIEMPOS.exhala;
  const respiraciones = minutos => minutos * 60 / ciclo();
  const duracion = minutos => TIEMPOS.prep + minutos * 60 + TIEMPOS.cierre;

  const TAU = Math.PI * 2;
  const limita = x => Math.max(0, Math.min(1, x));
  const suave = x => { x = limita(x); return x * x * (3 - 2 * x); };
  const mezcla = (a, b, k) => a + (b - a) * k;

  // El toroide, en unidades propias: el borde exterior queda a 1 del eje.
  const PASOS = 72, NIVELES = 14, MIRA = .27, VUELTA = 150; // trazos por línea, escalones de brillo, inclinación (radianes) y segundos por giro
  const CAPAS = [ // cuántas líneas, tamaño, desfase y fuerza de cada superficie
    { lineas: 22, talla: 1, desfase: 0, fuerza: 1 },
    { lineas: 11, talla: .66, desfase: .29, fuerza: .55 }
  ];
  const GARGANTA = .035, ALTURA = .83; // radio en el centro y alto respecto del ancho
  // u recorre una línea: 0 en el corazón, ¼ arriba, ½ en el borde de afuera, ¾ abajo y 1 otra vez en el corazón.
  const perfil = (u, talla) => {
    const a = u * TAU, r = (1 - Math.cos(a)) / 2;
    return [GARGANTA + (talla - GARGANTA) * Math.pow(r, .86), Math.sin(a) * ALTURA * talla * (.9 + .1 * r)];
  };
  const PERFILES = CAPAS.map(c => Array.from({ length: PASOS + 1 }, (_, i) => perfil(i / PASOS, c.talla)));
  // Motas que viajan con la luz: ángulo, lugar en la línea, separación, tamaño y ritmo de brillo.
  const MOTAS = Array.from({ length: 90 }, (_, i) => [TAU * ((i * .618034) % 1), (i * .7548777) % 1, .93 + .15 * ((i * 7) % 11) / 10, 1.1 + (i * 5) % 7 * .28, .6 + (i % 5) * .23]);
  // Líneas abiertas que salen del eje, arriba y abajo.
  const ABIERTAS = [-.44, -.2, 0, .2, .44];
  const ESTRELLAS = Array.from({ length: 30 }, (_, i) => [TAU * ((i * .618034) % 1), 1.1 + .28 * ((i * 7) % 11) / 10, 3.5 + (i * 5) % 7 * .7, (i % 9) * .22, .7 + (i % 5) * .17]);

  // Qué pasa en el segundo t. «avance» es el lugar de la luz en su recorrido y «aire», cuán llenos están los pulmones.
  function momento(t, minutos) {
    const total = respiraciones(minutos), s = t - TIEMPOS.prep;
    if (s < 0) return { fase: 'prepara', avance: 0, aire: 0, n: 0, total, enciende: suave((s + 1.6) / 1.6), nace: suave(t / 5) };
    if (s >= minutos * 60) return { fase: 'cierra', avance: 0, aire: 0, n: total, total, enciende: 1, nace: 1, fin: s - minutos * 60 };
    const n = Math.floor(s / ciclo()), p = s - n * ciclo(), entra = p < TIEMPOS.inhala, k = entra ? p / TIEMPOS.inhala : (p - TIEMPOS.inhala) / TIEMPOS.exhala;
    return { fase: entra ? 'inhala' : 'exhala', avance: entra ? k / 2 : .5 + k / 2, aire: (1 - Math.cos(Math.PI * (entra ? k : 1 + k))) / 2, n, total, enciende: 1, nace: 1 };
  }

  function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function destello(color) {
    const c = lienzo(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    color.forEach(([a, b]) => r.addColorStop(a, b)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  }
  const trazaCorazon = (g, x, y, r) => { // r: medio ancho
    g.beginPath(); g.moveTo(x, y + r * .95);
    g.bezierCurveTo(x - r * .3, y + r * .68, x - r, y + r * .3, x - r, y - r * .26);
    g.bezierCurveTo(x - r, y - r * .72, x - r * .68, y - r * .92, x - r * .44, y - r * .92);
    g.bezierCurveTo(x - r * .22, y - r * .92, x - r * .06, y - r * .76, x, y - r * .56);
    g.bezierCurveTo(x + r * .06, y - r * .76, x + r * .22, y - r * .92, x + r * .44, y - r * .92);
    g.bezierCurveTo(x + r * .68, y - r * .92, x + r, y - r * .72, x + r, y - r * .26);
    g.bezierCurveTo(x + r, y + r * .3, x + r * .3, y + r * .68, x, y + r * .95); g.closePath();
  };
  function corazon() {
    const c = lienzo(256, 256), g = c.getContext('2d');
    trazaCorazon(g, 128, 128, 108);
    const r = g.createRadialGradient(128, 112, 6, 128, 128, 128);
    r.addColorStop(0, '#FFFBEA'); r.addColorStop(.32, '#FFE9B0'); r.addColorStop(.72, '#F2C468'); r.addColorStop(1, '#D9993F');
    g.fillStyle = r; g.fill();
    g.clip(); // borde encendido hacia adentro: le da volumen sin parecer un ícono plano
    for (const [ancho, alfa] of [[26, .07], [16, .1], [7, .16]]) { trazaCorazon(g, 128, 128, 108); g.lineWidth = ancho; g.strokeStyle = `rgba(255,244,212,${alfa})`; g.stroke(); }
    return c;
  }

  function crear(canvas) {
    const g = canvas.getContext('2d');
    const halo = destello([[0, 'rgba(255,214,130,.55)'], [.35, 'rgba(236,178,84,.2)'], [1, 'rgba(225,170,80,0)']]);
    const esfera = destello([[0, '#fff'], [.13, '#FFF8E2'], [.2, 'rgba(255,222,146,.75)'], [.45, 'rgba(240,186,92,.22)'], [1, 'rgba(225,170,80,0)']]);
    const pecho = corazon();
    // El resplandor se dibuja chico y se agranda: es más parejo que un trazo ancho y no necesita filtros, que Safari no tiene.
    const cerca = lienzo(1, 1), lejos = lienzo(1, 1), gc = cerca.getContext('2d'), gl = lejos.getContext('2d');
    let W = 0, H = 0, D = 1, tope = 2.5;
    function medir() {
      D = Math.min(root.devicePixelRatio || 1, tope); W = canvas.clientWidth; H = canvas.clientHeight;
      const talla = (c, w, h) => { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };
      talla(canvas, W * D, H * D); talla(cerca, W / 2, H / 2); talla(lejos, W / 7, H / 7);
    }
    const luz = (sprite, x, y, r, a) => { if (a > .004) { g.globalAlpha = Math.min(1, a); g.drawImage(sprite, x - r, y - r, r * 2, r * 2); } };

    // zona: { x, y, ancho, alto } donde debe entrar la escena, en píxeles de la pantalla.
    function dibujar(t, { minutos, zona, quieta }) {
      const m = momento(t, minutos), sen = Math.sin(MIRA), cos = Math.cos(MIRA);
      g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
      const cabe = Math.min(zona.ancho / 2.12, zona.alto / 2.3);
      const lleno = m.fase === 'cierra' ? suave(m.fin / 5) * .8 : m.aire;
      const S = cabe * (quieta ? .96 : .84 + .16 * lleno); // el campo crece con el aire
      const cx = zona.x + zona.ancho / 2, cy = zona.y + zona.alto / 2;
      const giro = quieta ? .09 : t / VUELTA * TAU;

      // Brillo en cada punto de la línea: la luz y la estela que deja. Junto al corazón baja, porque ahí se juntan todas las líneas.
      // La estela sigue de una respiración a la otra, sin corte.
      const base = (.2 + .16 * lleno) * m.nace;
      const estela = u => {
        if (m.fase === 'prepara') return Math.exp(-u * 26) * m.enciende;
        if (m.fase === 'cierra') return .55 * suave(m.fin / 4) + Math.exp(-(m.fin * .1 + 1 - u) * 4.2) * (1 - suave(m.fin / 5));
        let d = m.avance - u; if (d < 0) d += 1;
        const frente = d > .9 ? suave((d - .9) / .1) : 0; // la luz se anuncia apenas antes de llegar
        const viene = m.n || m.avance >= u ? 1 : 0; // en la primera respiración todavía no hay estela anterior
        return Math.max(Math.exp(-d * 4.2) * viene, frente);
      };
      const brillo = Array.from({ length: PASOS + 1 }, (_, i) => limita((quieta ? .28 + .5 * lleno : base + .82 * estela(i / PASOS)) * (.5 + .5 * suave(Math.min(i, PASOS - i) / PASOS / .16))));

      g.globalCompositeOperation = 'lighter';
      luz(halo, cx, cy, S * 1.5, .16 + .3 * lleno);

      // Las líneas, repartidas por brillo y profundidad: cada grupo se traza de una sola vez y no se ven uniones.
      const grupos = new Map();
      const punto = (perf, cosF, senF) => [cx + S * perf[0] * cosF, cy - S * perf[1] * cos + S * perf[0] * senF * sen];
      CAPAS.forEach((capa, c) => {
        for (let j = 0; j < capa.lineas; j++) {
          const f = TAU * (j + .5) / capa.lineas + capa.desfase + giro * (c ? -1 : 1), cosF = Math.cos(f), senF = Math.sin(f);
          const fondo = Math.round((.5 + .5 * senF) * 4) / 4; // 0 atrás, 1 adelante
          let previo = -1, camino = null;
          for (let i = 0; i < PASOS; i++) {
            const k = Math.round((brillo[i] + brillo[i + 1]) / 2 * NIVELES);
            const a = punto(PERFILES[c][i], cosF, senF), b = punto(PERFILES[c][i + 1], cosF, senF);
            if (k !== previo) {
              const clave = k * 100 + fondo * 40 + c; previo = k;
              if (!grupos.has(clave)) grupos.set(clave, { k: k / NIVELES, fondo, fuerza: capa.fuerza, camino: new Path2D() });
              camino = grupos.get(clave).camino; camino.moveTo(a[0], a[1]);
            }
            camino.lineTo(b[0], b[1]);
          }
        }
      });
      const fino = Math.max(.8, S / 190);
      const alfa = ({ k, fondo, fuerza }) => Math.min(1, (.1 + .9 * k) * (.42 + .58 * fondo) * fuerza);
      const color = k => k > .8 ? '#FFE2A0' : k > .5 ? '#F6C972' : '#D9A24A';
      for (const [ctx, escala, ancho, parte] of [[gc, .5, 3.4, .55], [gl, 1 / 7, 11, .7]]) {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
        ctx.setTransform(escala, 0, 0, escala, 0, 0); ctx.globalCompositeOperation = 'lighter';
        for (const x of grupos.values()) { ctx.globalAlpha = alfa(x) * parte * x.k; ctx.strokeStyle = '#E39A3C'; ctx.lineWidth = fino * ancho; ctx.stroke(x.camino); }
      }
      g.imageSmoothingQuality = 'high';
      g.globalAlpha = 1; g.drawImage(lejos, 0, 0, W, H); g.globalAlpha = .62; g.drawImage(cerca, 0, 0, W, H);
      for (const x of grupos.values()) { g.globalAlpha = alfa(x); g.strokeStyle = color(x.k); g.lineWidth = fino * (.8 + .75 * x.k) * (.75 + .35 * x.fondo); g.stroke(x.camino); }

      // El eje y sus líneas abiertas: la luz sube por arriba al inhalar y entra por abajo al exhalar.
      const alza = quieta ? .5 : m.fase === 'inhala' ? Math.sin(Math.PI * limita(m.avance * 2)) : 0, entra = quieta ? .5 : m.fase === 'exhala' ? Math.sin(Math.PI * limita(m.avance * 2 - 1)) : 0;
      for (const [lado, fuerza] of [[-1, alza], [1, entra]]) for (const abre of ABIERTAS) {
        const largo = S * (abre ? 1.12 : 1.2), fx = cx + S * abre, fy = cy + lado * largo;
        const d = g.createLinearGradient(cx, cy, cx, fy), a = (.34 + .6 * fuerza) * m.nace;
        d.addColorStop(0, `rgba(255,226,158,${a})`); d.addColorStop(.6, `rgba(247,205,120,${a * .6})`); d.addColorStop(1, 'rgba(240,190,100,0)');
        g.globalAlpha = 1; g.strokeStyle = d; g.lineWidth = fino * (abre ? .9 : 1.5);
        g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx + S * abre * .04, cy + lado * largo * .45, cx + S * abre * .3, cy + lado * largo * .8, fx, fy); g.stroke();
      }

      // Motas de luz que siguen la corriente.
      if (!quieta) for (const [f0, u0, sep, r, ritmo] of MOTAS) {
        const u = (u0 + t / ciclo() * .5) % 1, p = perfil(u, sep), f = f0 + giro, z = Math.sin(f);
        const [x, y] = punto(p, Math.cos(f), z), titila = .65 + .35 * Math.sin(t * ritmo + f0 * 9);
        luz(esfera, x, y, r * fino * 2.2, m.nace * (.25 + .75 * limita(estela(u))) * titila * (.55 + .45 * z));
      }

      // El corazón: guarda luz mientras la energía está afuera y se enciende cuando vuelve.
      const vuelve = m.fase === 'inhala' || m.fase === 'exhala' ? 1 - m.aire : 1, r = cabe * .15 * (quieta ? 1 : .95 + .1 * vuelve);
      luz(halo, cx, cy, cabe * (.42 + .16 * vuelve), (.6 + .4 * vuelve) * m.nace);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = m.nace; g.drawImage(pecho, cx - r * 1.185, cy - r * 1.185, r * 2.37, r * 2.37);
      g.globalCompositeOperation = 'lighter'; luz(halo, cx, cy, r * 1.7, .5 * vuelve * m.nace);

      if (m.fase === 'cierra' && !quieta) for (const [a, d, talla, nace, ritmo] of ESTRELLAS) {
        const x = Math.cos(a) * d * S, y = Math.sin(a) * d * S * .95;
        if (cy + y < zona.y || cy + y > zona.y + zona.alto || Math.abs(x) > zona.ancho / 2) continue; // ninguna cae sobre los textos
        luz(esfera, cx + x, cy + y, talla * fino, suave((m.fin - nace) / 1.2) * (.55 + .45 * Math.sin(m.fin * ritmo + a * 9)));
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      return m;
    }
    return { medir, dibujar, alivia() { tope = 1.5; medir(); } }; // alivia: menos detalle si el equipo no llega
  }
  root.Toroide = { TIEMPOS, duracion, respiraciones, momento, crear };
})(window);
