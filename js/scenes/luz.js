// Escena de la respiración Cho Ku Rei. Dibuja un instante a partir del tiempo: no guarda estado ni usa relojes propios.
// El trazo es el del símbolo: una espiral de tres vueltas que cruza el eje siete veces. Se abre en 3D y la luz lo recorre.
(function (root) {
  'use strict';
  const TIEMPOS = { prep: 12, inhala: 4, sosten: 2, exhala: 6, cierre: 12 };
  const CICLO = TIEMPOS.inhala + TIEMPOS.sosten + TIEMPOS.exhala;
  const respiraciones = minutos => minutos * 60 / CICLO;
  const duracion = minutos => TIEMPOS.prep + minutos * 60 + TIEMPOS.cierre;

  const limita = x => Math.max(0, Math.min(1, x));
  const suave = x => { x = limita(x); return x * x * (3 - 2 * x); };
  // Bajada de la luz: arranca y frena de a poco y, en el medio, va siempre a la misma velocidad. sonido.py usa la misma curva.
  const RAMPA = .15, baja = k => k < RAMPA ? k * k / (2 * RAMPA * (1 - RAMPA)) : k > 1 - RAMPA ? 1 - baja(1 - k) : (k - RAMPA / 2) / (1 - RAMPA);
  const mezcla = (a, b, k) => a + (b - a) * k;

  // Medidas en unidades propias; con la figura coinciden con los píxeles de persona.webp a la mitad.
  const EJE = [40, 66, 97, 138, 177, 214, 250]; // altura de los siete cruces: de la coronilla a la base
  const ALTO = 250 - 40, MEDIO = 145, RADIO = 122, VUELTAS = 3, PASOS = 480, FRANJAS = 9;
  const alturaEn = u => { const k = limita(u) * 6, i = Math.min(5, Math.floor(k)); return mezcla(EJE[i], EJE[i + 1], k - i); };
  const MIRA = .3; // inclinación de la mirada, en radianes, con la espiral abierta
  const radioEn = u => RADIO * (.27 + .73 * Math.pow(limita(u), 1.15));

  const huso = u => RADIO * (.3 + .7 * Math.sin(Math.PI * (.06 + .64 * limita(u))) ** 1.2); // abierta: angosta arriba; abajo pasa por fuera de las rodillas, para que se la vea rodear el cuerpo

  // Ángulo, distancia, tamaño, segundo en que nace y ritmo de cada estrella del cierre. En arco sobre la persona: encima del cuerpo se confundirían con los siete puntos.
  const ESTRELLAS = Array.from({ length: 34 }, (_, i) => [Math.PI * (.93 + 1.14 * ((i * .618034) % 1)), .82 + .3 * ((i * 7) % 11) / 10, 3.5 + (i * 5) % 7 * .75, (i % 9) * .22, .7 + (i % 5) * .17]);

  // Qué pasa en el segundo t: fase, avance de la luz (u) y nivel iluminado de abajo hacia arriba (sube).
  function momento(t, minutos) {
    const total = respiraciones(minutos), s = t - TIEMPOS.prep;
    if (s < 0) return { fase: 'prepara', abre: suave((t - 4) / 6), u: 0, sube: 0, pulso: 0, n: 0, total, aire: 0 };
    if (s >= total * CICLO) return { fase: 'cierra', abre: 1, u: 0, sube: 1, pulso: 0, n: total, total, aire: 1 - suave((s - total * CICLO) / 6) };
    const n = Math.floor(s / CICLO), p = s - n * CICLO, { inhala, sosten, exhala } = TIEMPOS;
    const base = { abre: 1, n, total };
    if (p < inhala) { const k = p / inhala; return { ...base, fase: 'inhala', u: baja(k), sube: 0, resto: n ? 1 - suave(k * 1.3) : 0, pulso: 0, aire: suave(k) }; }
    if (p < inhala + sosten) { const k = (p - inhala) / sosten; return { ...base, fase: 'sosten', u: 1, sube: 0, resto: 0, pulso: Math.sin(Math.PI * k) ** 2, aire: 1 }; }
    const k = (p - inhala - sosten) / exhala;
    return { ...base, fase: 'exhala', u: 1, sube: suave(k * 1.12), resto: 0, pulso: 0, aire: 1 - suave(k) };
  }

  function destello(color) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    color.forEach(([a, b]) => r.addColorStop(a, b)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  }

  function crear(canvas, imagenes) {
    const g = canvas.getContext('2d');
    const halo = destello([[0, 'rgba(255,214,130,.55)'], [.35, 'rgba(236,178,84,.2)'], [1, 'rgba(225,170,80,0)']]);
    const esfera = destello([[0, '#fff'], [.13, '#FFF8E2'], [.2, 'rgba(255,222,146,.75)'], [.45, 'rgba(240,186,92,.22)'], [1, 'rgba(225,170,80,0)']]);
    const capa = document.createElement('canvas'), lc = capa.getContext('2d');
    let W = 0, H = 0, D = 1, tope = 2.5;
    function medir() {
      D = Math.min(root.devicePixelRatio || 1, tope); W = canvas.clientWidth; H = canvas.clientHeight;
      const w = Math.round(W * D), h = Math.round(H * D);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    const luz = (sprite, x, y, r, a) => { if (a > .004) { g.globalAlpha = Math.min(1, a); g.drawImage(sprite, x - r, y - r, r * 2, r * 2); } };

    // zona: { x, y, ancho, alto } donde debe entrar la escena, en píxeles de la pantalla.
    function dibujar(t, { minutos, zona, figura = true, quieta }) {
      const m = momento(t, minutos);
      if (quieta) { m.abre = 1; if (m.fase === 'inhala') m.u = 0; }
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
      const S = Math.min(zona.ancho / (RADIO * 2.16), zona.alto / (ALTO + 56));
      const e = mezcla(Math.PI / 2, MIRA, m.abre), sen = Math.sin(e), cos = Math.cos(e), abre = m.abre;
      const cx = zona.x + zona.ancho / 2, cy = zona.y + zona.alto / 2;
      const ensancha = quieta ? 1 : 1 + .035 * m.aire * abre; // la espiral se abre apenas con el aire
      const ejeY = u => cy + (alturaEn(u) - MEDIO) * S * cos / Math.cos(MIRA);
      const punto = u => {
        const a = Math.PI / 2 + 2 * Math.PI * VUELTAS * (u - 1), r = mezcla(radioEn(u), huso(u), abre) * S * ensancha, z = r * Math.sin(a);
        return [cx + r * Math.cos(a), ejeY(u) + z * sen, z / (RADIO * S)];
      };

      // Brillo de cada tramo: lo que ya recorrió la luz al inhalar, lo que sube al exhalar y lo que queda de la respiración anterior.
      const brillo = u => {
        const bajada = m.fase === 'inhala' ? (quieta ? .5 : limita((m.u - u) * 14 + .5) * (1 - .55 * limita((m.u - u) * 1.4))) : m.fase === 'sosten' ? .45 + .15 * m.pulso : 0;
        const subida = m.fase === 'exhala' ? mezcla(.45, 1, limita((m.sube * 1.15 - (1 - u)) * 7)) : m.fase === 'cierra' ? .92 : 0;
        return Math.max(bajada, subida, (m.resto || 0) * .92, m.fase === 'prepara' ? .5 : 0);
      };
      const todo = m.fase === 'exhala' ? m.sube : m.fase === 'cierra' ? 1 : (m.resto || 0);

      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      // Halo que se expande al exhalar.
      g.globalCompositeOperation = 'lighter';
      luz(halo, cx, cy, S * mezcla(120, 215, todo), .1 + .4 * todo);

      // Eje del símbolo: trazo horizontal arriba y vertical hasta la base.
      const yArriba = mezcla(cy - RADIO * 1.28 * S, ejeY(0) - 26 * S, abre), yAbajo = mezcla(punto(1)[1], ejeY(1), abre);
      const eje = () => {
        g.globalAlpha = mezcla(.8, figura ? .22 : .34, abre) + .2 * todo; g.strokeStyle = '#E8BC64'; g.lineWidth = Math.max(1.2, mezcla(2.6, 1.2, abre) * S); g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(cx - mezcla(RADIO * .78, 30, abre) * S, yArriba); g.lineTo(cx, yArriba); g.lineTo(cx, yAbajo); g.stroke();
      };
      eje();

      // Trazo de la espiral, ordenado por profundidad.
      // Los tramos seguidos con el mismo brillo y profundidad van en un solo trazo: si se superponen, se ven como cuentas.
      // Con la espiral abierta, las dos puntas se desvanecen: no terminan en un corte recto.
      const afina = u => mezcla(1, suave(u / .07) * suave((1 - u) / .1), abre);
      const puntos = [];
      for (let i = 0; i <= PASOS; i++) puntos.push([...punto(i / PASOS), brillo(i / PASOS), i / PASOS]);
      if (abre < 1) for (let i = 1; i <= 18; i++) { // la punta interior del símbolo sigue un cuarto de vuelta; se recoge al abrirse
        const k = i / 18, a = Math.PI / 2 - Math.PI * .5 * k * (1 - abre), r = mezcla(radioEn(0), huso(0), abre) * ensancha * S * (1 - .35 * k);
        puntos.unshift([cx + r * Math.cos(a), ejeY(0) + r * Math.sin(a) * sen, 0, .5, 0]);
      }
      const tramos = [];
      for (let i = 0; i < puntos.length - 1; i++) {
        const z = (puntos[i][2] + puntos[i + 1][2]) / 2, k = Math.round((puntos[i][3] + puntos[i + 1][3]) * 6) / 12;
        const f = Math.min(FRANJAS - 1, Math.floor((z * .5 + .5) * FRANJAS)), punta = Math.ceil(afina((puntos[i][4] + puntos[i + 1][4]) / 2) * 40) / 40, previo = tramos[tramos.length - 1];
        if (previo && previo.k === k && previo.f === f && previo.punta === punta && previo.frente === z >= 0) previo.fin = i + 1;
        else tramos.push({ k, f, punta, frente: z >= 0, ini: i, fin: i + 1 });
      }
      // El resplandor son manchas suaves sobre el trazo: es más parejo que un trazo ancho y no necesita filtros.
      const trazo = frente => {
        for (let i = 0; i < puntos.length; i += 2) { const [x, y, z, k0, u] = puntos[i]; if (z >= 0 !== frente || k0 <= .04) continue; const k = k0 * afina(u); const cerca = mezcla(1, .8 + z * .35, abre); luz(halo, x, y, (9 + 9 * k) * S * cerca, .25 * k * cerca); }
        g.lineCap = 'butt';
        for (const { k, f, frente: suyo, ini, fin, punta } of tramos) {
          if (suyo !== frente) continue;
          const cerca = mezcla(1, .5 + f / (FRANJAS - 1) * .6, abre), ancho = (1.2 + 1.3 * k) * cerca * Math.max(1, S);
          g.beginPath(); g.moveTo(puntos[ini][0], puntos[ini][1]);
          for (let i = ini + 1; i <= fin; i++) g.lineTo(puntos[i][0], puntos[i][1]);
          g.strokeStyle = k > .75 ? '#FFE9B4' : k > .35 ? '#F7CD78' : '#C79A4C'; g.globalAlpha = Math.min(1, (.34 + .66 * k) * cerca) * punta; g.lineWidth = ancho; g.stroke();
        }
      };

      const [lx, ly, lz] = punto(m.u);
      const viaja = m.fase === 'inhala' && !quieta;
      const esferaR = S * 27 * (1 + .1 * limita(lz));
      trazo(false);
      if (viaja && lz < 0) luz(esfera, lx, ly, esferaR, 1);

      // Persona: la luz la recorre de abajo hacia arriba al exhalar.
      if (figura && abre > .3) {
        const v = suave((abre - .3) / .7), px = 700, k = S, x0 = cx - px * k, y0 = cy - MEDIO * k;
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = v; g.drawImage(imagenes.persona, x0, y0, px * 2 * k, 324 * k);
        const nivel = m.fase === 'exhala' ? m.sube : m.fase === 'cierra' ? 1 : 0, w = 260 * k, h = 270 * k;
        const pone = (alfa, corte) => {
          if (alfa < .01) return;
          const cw = Math.ceil(w * D), ch = Math.ceil(h * D);
          if (capa.width !== cw || capa.height !== ch) { capa.width = cw; capa.height = ch; }
          lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, cw, ch); lc.drawImage(imagenes.cuerpo, 0, 0, cw, ch);
          if (corte < 1) { const y = ch * (1.12 - 1.3 * corte), d = lc.createLinearGradient(0, y - ch * .16, 0, y + ch * .1); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, '#000'); lc.globalCompositeOperation = 'destination-in'; lc.fillStyle = d; lc.fillRect(0, 0, cw, ch); }
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = alfa * v; g.drawImage(capa, cx - w / 2, y0 + 25 * k, w, h);
        };
        const guarda = .1 + .22 * (m.n / m.total); // cada respiración deja un poco más de luz
        pone(m.fase === 'prepara' ? .1 : guarda, 1);
        if (nivel) pone(.62, nivel); else pone(.62 * (m.resto || 0), 1);
      }
      g.globalCompositeOperation = 'lighter';

      // Los siete cruces con el eje.
      const nodos = suave((abre - .55) / .45);
      for (let i = 0; i < 7; i++) {
        const u = i / 6, k = brillo(u), paso = viaja ? Math.exp(-(((m.u - u) * 11) ** 2)) : 0;
        luz(esfera, cx, ejeY(u), S * (6.5 + 5.5 * k + 7 * paso), nodos * (.45 + .55 * k));
      }
      trazo(true);
      if (viaja && lz >= 0) luz(esfera, lx, ly, esferaR, 1);
      if (m.fase === 'prepara') luz(esfera, cx, ejeY(0), S * 27, suave((t - 10) / 1.8));
      if (quieta && m.fase === 'inhala') luz(esfera, cx, ejeY(0), S * 27, 1);
      if (m.fase === 'sosten' || m.fase === 'exhala') {
        // En la base la luz entra al eje, late y, al exhalar, sube repartida en toda la espiral.
        const entra = m.fase === 'sosten' ? suave((((t - TIEMPOS.prep) % CICLO) - TIEMPOS.inhala) / .7) : 1, apaga = 1 - suave(m.sube * 3);
        luz(esfera, cx, mezcla(ly, ejeY(1), quieta ? 1 : entra), S * (27 + (quieta ? 0 : 13 * m.pulso)), apaga);
        if (!quieta) luz(halo, cx, ejeY(1), S * (40 + 45 * m.pulso), .6 * m.pulso);
        if (m.fase === 'exhala' && !quieta) luz(esfera, cx, ejeY(1 - limita(m.sube)), S * 24, .75 * Math.sin(Math.PI * limita(m.sube)) + (m.sube > .9 ? (m.sube - .9) * 7 : 0));
      }
      // Cierre: estrellas alrededor, como en las otras meditaciones de la app. Aparecen y se apagan despacio.
      if (m.fase === 'cierra' && !quieta) {
        const s = t - TIEMPOS.prep - minutos * 60;
        const alza = Math.min(ALTO * .72 * S, (cy - zona.y - 12) / 1.12); // ninguna sube hasta el título
        for (const [a, d, r, nace, ritmo] of ESTRELLAS) {
          const x = Math.cos(a) * d * RADIO * 1.5 * S, y = Math.sin(a) * d * alza;
          if (Math.abs(x) < 40 * S && y > -125 * S) continue; // ni tapa la cabeza
          if (x > -52 * S && x < 22 * S && Math.abs(y - (EJE[0] - MEDIO - 26) * S) < 22 * S) continue; // ni se pega al trazo del símbolo
          const brilla = suave((s - nace) / 1.2) * (.55 + .45 * Math.sin(s * ritmo + a * 9));
          luz(esfera, cx + x, cy + y, r * S, brilla);
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      return m;
    }
    return { medir, dibujar, alivia() { tope = 1.5; medir(); } }; // alivia: menos detalle si el equipo no llega
  }
  root.Luz = { TIEMPOS, CICLO, duracion, respiraciones, momento, crear };
})(window);
