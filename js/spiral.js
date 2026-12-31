// Espiral de avance: dibuja solo el tramo recorrido, desde el extremo exterior hacia la luz central.
// No usa stroke-dasharray con pathLength: en iPhone (WebKit) el trazo se repetía y la espiral se veía llena antes de tiempo.
(function (root) {
  'use strict';
  // El trazo es una sucesión de puntos «M x,y L x,y …»; se guarda la distancia acumulada hasta cada uno.
  function parsePath(d) {
    const points = (d.match(/-?[\d.]+,-?[\d.]+/g) || []).map(p => p.split(',').map(Number));
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    return { points, lengths, total: lengths[lengths.length - 1] };
  }
  const clamp = ratio => Math.max(0, Math.min(1, ratio || 0));
  // Índice del último punto alcanzado y coordenadas exactas para esa fracción del recorrido.
  function locate(spiral, ratio) {
    const { points, lengths, total } = spiral, goal = total * clamp(ratio);
    let low = 0, high = points.length - 1;
    while (low < high) { const mid = (low + high + 1) >> 1; if (lengths[mid] <= goal) low = mid; else high = mid - 1; }
    if (low === points.length - 1) return { index: low, point: points[low] };
    const k = (goal - lengths[low]) / (lengths[low + 1] - lengths[low]), [a, b] = [points[low], points[low + 1]];
    return { index: low, point: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] };
  }
  const pointAt = (spiral, ratio) => locate(spiral, ratio).point;
  function partialPath(spiral, ratio) {
    if (clamp(ratio) === 0) return '';
    const { index, point } = locate(spiral, ratio);
    return 'M' + [...spiral.points.slice(0, index + 1), point].map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' L');
  }
  // Devuelve una función que lleva el trazo a una fracción (0 a 1), con transición opcional en milisegundos.
  function createFill(element, spiral) {
    let shown = 0, frame = 0;
    const draw = ratio => { shown = ratio; element.setAttribute('d', partialPath(spiral, ratio)); };
    draw(0);
    return (ratio, duration = 0) => {
      const from = shown, to = clamp(ratio);
      cancelAnimationFrame(frame);
      if (!duration || from === to) { draw(to); return; }
      const start = performance.now();
      frame = requestAnimationFrame(function step(now) {
        const t = Math.max(0, Math.min(1, (now - start) / duration));
        draw(from + (to - from) * (t * t * (3 - 2 * t)));
        if (t < 1) frame = requestAnimationFrame(step);
      });
    };
  }
  const api = { parsePath, pointAt, partialPath, createFill };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Spiral = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
