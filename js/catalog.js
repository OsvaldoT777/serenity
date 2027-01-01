// Catálogo de meditaciones guiadas y orden fijo de la serie.
// Para sumar una meditación: una entrada en GUIDED_SESSIONS, su archivo en audio/ y su id en el lugar que le toca en SERIES.
(function (root) {
  'use strict';
  // Portadas con movimiento. script: dibujo de la escena; parts: imagen y máscara de cada tramo, en orden (con la primera ya se mueve);
  // still: imagen quieta con «Reducir movimiento». La 03 está aprobada (26/12/2026), pero su meditación no se publica hasta tener música con licencia:
  // cuando la tenga, en GUIDED_SESSIONS va cover: 'assets/03/portada.jpg', scene: SCENES.rio. Sumar esa portada a SHELL en sw.js.
  // focus: alto de la imagen, en %, que nunca se recorta en una caja baja. La escena recorta con el mismo punto: se cambian juntos.
  const SCENES = Object.freeze({
    lago: { name: 'lago', script: 'js/scenes/lago.js', focus: 48, still: 'assets/01/quieta.jpg', parts: [['assets/01/imagen.jpg', 'assets/01/mascara.jpg']] }, // 01
    dosOrillas: { name: 'dosOrillas', script: 'js/scenes/dosOrillas.js', focus: 68, still: 'assets/02/quieta.jpg', parts: [['assets/02/imagen.jpg', 'assets/02/mascara.jpg']] }, // 02
    rio: { name: 'rio', script: 'js/scenes/rio.js', focus: 36, still: 'assets/03/quieta.jpg', parts: [1, 2, 3].map(n => [`assets/03/tramo-${n}.jpg`, `assets/03/mascara-${n}.jpg`]) },
    // Bases de cada categoría (ver CATEGORY_COVERS).
    espejo: { name: 'espejo', script: 'js/scenes/espejo.js', focus: 61, still: 'assets/base/dormir/quieta.jpg', parts: [['assets/base/dormir/imagen.jpg', 'assets/base/dormir/mascara.jpg']] },
    nubes: { name: 'nubes', script: 'js/scenes/nubes.js', focus: 52, still: 'assets/base/estres/quieta.jpg', parts: [['assets/base/estres/imagen.jpg', 'assets/base/estres/mascara.jpg']] },
    amanecer: { name: 'miAmanecer', script: 'js/scenes/cielo.js', focus: 63, still: 'assets/base/meditacion/quieta.jpg', parts: [['assets/base/meditacion/imagen.jpg', 'assets/base/meditacion/mascara.jpg']] },
    portal: { name: 'portal', script: 'js/scenes/cielo.js', focus: 47, parts: [['assets/base/cosmica/imagen.jpg']] }
  });
  // Imagen base de cada categoría, elegida por Karunesh (31/12/2026). La lleva toda meditación sin «cover», hasta que tenga la suya.
  // Al usar una por primera vez, sumar su portada, su miniatura y su quieta a SHELL en sw.js: antes no, para no descargar lo que nadie ve.
  const base = (category, scene) => Object.freeze({ cover: `assets/base/${category}/portada.jpg`, artwork: `assets/base/${category}/miniatura-512.jpg`, scene });
  const CATEGORY_COVERS = Object.freeze({
    dormir: base('dormir', SCENES.espejo), estres: base('estres', SCENES.nubes), meditacion: base('meditacion', SCENES.amanecer), cosmica: base('cosmica', SCENES.portal)
  });
  const withCover = session => session.cover ? session : { ...CATEGORY_COVERS[session.category], ...session };
  const withCovers = sessions => Object.freeze(Object.fromEntries(Object.entries(sessions).map(([id, session]) => [id, withCover(session)])));
  const GUIDED_SESSIONS = withCovers({
    // number: número fijo que ve la persona («Meditación 02»). No se cambia ni se reutiliza, aunque cambie el orden de SERIES.
    // cover: imagen apaisada sin texto para «Hoy» y la lista (el título lo escribe la app). Sin ella, la de su categoría (CATEGORY_COVERS).
    // scene: portada con movimiento (js/cover.js), en Hoy y al abrir la meditación. Las listas usan siempre cover. Ver SCENES.
    // credit: crédito de la foto, si su licencia lo exige (NASA, ESA, ESO). Se ve sobre la imagen y en «Sobre la app».
    // artwork: portada de 512×512 para la pantalla de bloqueo (Media Session). Sin ella se usa la de la marca.
    // transcript: lo que dice la voz, en texto plano, con una línea en blanco entre párrafos. Sumarlo a SHELL en sw.js.
    '02-lo-dejo-ir': { number: 2, title: 'Lo dejo ir, dejo que mi vida fluya', category: 'meditacion', file: '02-lo-dejo-ir.mp3', seconds: 857, artwork: 'assets/02/miniatura-512.jpg', cover: 'assets/02/portada.jpg', scene: SCENES.dosOrillas, transcript: 'texts/02-lo-dejo-ir.txt' },
    '01-confia-en-tu-intuicion': { number: 1, title: 'Confía en tu intuición', category: 'meditacion', file: '01-confia-en-tu-intuicion.mp3', seconds: 933, artwork: 'assets/01/miniatura-512.jpg', cover: 'assets/01/portada.jpg', scene: SCENES.lago }
  });
  // Orden en que «Hoy» propone las guiadas (la primera que falte escuchar). null = todavía sin grabar.
  // La serie de lanzamiento tiene 21 meditaciones, para que el propósito de 21 días no repita ninguna.
  // Con las 21 escuchadas se repite desde la primera.
  const SERIES_LENGTH = 21;
  const SERIES = Object.freeze([
    '02-lo-dejo-ir',             // día 1: la mejor terminada (Serenity, definitiva desde 22/12/2026)
    '01-confia-en-tu-intuicion', // día 2: provisoria, música de Pixabay; regrabar o remezclar antes de cobrar
    ...Array(SERIES_LENGTH - 2).fill(null)
  ]);
  // Series en que se divide la lista de Guiadas, por número. Con una sola, la lista va corrida.
  const COLLECTIONS = Object.freeze([{ name: 'Serie 1', from: 1, to: SERIES_LENGTH }]);
  // Respiraciones guiadas por una luz (js/breath.js). scene: nombre de su escena (js/scenes/). guide: sus textos. id: marca la práctica en el historial; no se cambia.
  // Audios: una pista por ritmo, sonido y duración, armada con los mismos tiempos que usa la luz: se cambian juntos. more: minutos que se ofrecen al terminar la práctica más corta.
  const BREATH = Object.freeze({
    id: 'respira-con-la-luz', title: 'Respira con la luz', detail: 'Un minuto para respirar con calma', // detail: en Hoy, en la primera visita
    cover: 'assets/luz/portada.jpg', artwork: 'assets/luz/miniatura-512.jpg', figure: 'assets/luz/persona.webp', light: 'assets/luz/cuerpo-de-luz.webp',
    scene: 'Luz', minutes: [1, 3, 5], more: 2, sounds: ['tingsha', 'cuencos', 'agua'], // el primero es el de entrada
    guide: {
      subtitle: 'Cho Ku Rei',
      phases: { inhala: 'Inhala y desciende', sosten: 'Sostén en calma', exhala: 'Exhala y expande' },
      // Antes de empezar suena cada señal junto a su nombre: así se aprende a seguirla sin mirar.
      // name y detail: el menú «Sonido». inhale, exhale y cue: qué suena al inhalar, qué al exhalar y cómo se nombra al inhalar.
      signals: {
        tingsha: { name: 'Tingsha', detail: 'Campana al inhalar, cuenco grave al exhalar', inhale: 'Esta campana es para inhalar', exhale: 'Este cuenco grave es para exhalar', cue: 'Con la campana' },
        cuencos: { name: 'Cuencos', detail: 'Siete toques al inhalar, uno grave al exhalar', inhale: 'Estos siete toques son para inhalar', exhale: 'Este cuenco grave es para exhalar', cue: 'Con los siete toques' },
        agua: { name: 'Agua · 528 Hz', detail: 'Cuenco al inhalar, cuenco grave al exhalar', inhale: 'Este cuenco claro es para inhalar', exhale: 'Este cuenco grave es para exhalar', cue: 'Con el cuenco claro' }
      },
      silentIntro: 'Una luz va a recorrer siete puntos, de tu coronilla a la base de tu cuerpo'
    },
    // Segundos para inhalar, descansar y exhalar. El primero es el de entrada. Todos duran 12 s: cinco respiraciones por minuto.
    rhythms: [{ id: '4-2-6', inhala: 4, sosten: 2, exhala: 6, folder: '' }, { id: '5-1-6', inhala: 5, sosten: 1, exhala: 6, folder: '5-1-6/' }],
    file: (rhythm, sound, minutes) => `luz/${rhythm.folder}${sound}-${minutes}.mp3`
  });
  // Sin pausa entre inhalar y exhalar: seis respiraciones por minuto. Su sonido se arma con los tiempos de js/scenes/toroide.js.
  const TOROID = Object.freeze({
    id: 'flujo-toroidal', title: 'Flujo toroidal', artwork: 'assets/toroidal/miniatura-512.jpg',
    scene: 'Toroide', minutes: [3, 5], more: 2, sounds: ['corazon', 'tingsha'],
    guide: {
      phases: { inhala: 'Inhala y expande', exhala: 'Exhala y regresa' },
      signals: {
        corazon: { name: 'Cuenco · 639 Hz', detail: 'Cuenco claro al inhalar, cuenco grave al exhalar, viento y un pulso suave', inhale: 'Este cuenco claro es para inhalar', exhale: 'Este cuenco grave es para exhalar', cue: 'Con el cuenco claro' },
        tingsha: { name: 'Tingsha', detail: 'Campana al inhalar, cuenco grave al exhalar y viento, sin pulso', inhale: 'Esta campana es para inhalar', exhale: 'Este cuenco grave es para exhalar', cue: 'Con la campana' }
      },
      silentIntro: 'Una luz va a salir del corazón, te va a rodear y va a volver'
    },
    rhythms: [{ id: '5-5', inhala: 5, exhala: 5 }],
    file: (rhythm, sound, minutes) => `toroidal/${sound}-${minutes}.mp3`
  });
  // Cuatro lados de 4 segundos, dos de ellos de pausa. Una vuelta dura 16 s: se hacen vueltas enteras (VUELTAS, en js/scenes/cuadrado.js).
  // intro: presenta las cuatro notas antes de empezar. cues: cómo se nombra cada fase en la primera vuelta. soft: lo mismo, en silencio.
  const squareSound = (name, detail) => ({
    name, detail,
    intro: ['Esta nota es para inhalar', 'La más aguda, para sostener', 'Esta otra, para exhalar', 'La más grave, para descansar'],
    cues: { inhala: 'Mientras vibra la nota', sosten: 'Con la más aguda, sin apretar', exhala: 'Suelta mientras vibra la nota', vacio: 'Con la más grave' }
  });
  const SQUARE = Object.freeze({
    id: 'equilibrio-cuadrado', title: 'Equilibrio cuadrado', artwork: 'assets/cuadrada/miniatura-512.jpg',
    scene: 'Cuadrado', minutes: [1, 3], more: 2, sounds: ['vibra', 'cuenta'],
    guide: {
      subtitle: '4 · 4 · 4 · 4',
      phases: { inhala: 'Inhala', sosten: 'Sostén con calma', exhala: 'Exhala', vacio: 'Descansa en vacío' },
      soft: { inhala: 'Suave, a tu medida', sosten: 'Sin apretar', exhala: 'Sin apuro', vacio: 'Es solo un descanso' },
      signals: { vibra: squareSound('Arpa', 'Una nota por lado, que vibra hasta la siguiente'), cuenta: squareSound('Arpa que cuenta', 'La nota se toca una vez por segundo, cuatro por lado') },
      silentIntro: 'Una luz va a recorrer los cuatro lados, contigo'
    },
    rhythms: [{ id: '4-4-4-4', inhala: 4, sosten: 4, exhala: 4, vacio: 4 }],
    file: (rhythm, sound, minutes) => `cuadrada/${sound}-${minutes}.mp3`
  });
  // Un loto que se abre, irradia y se pliega. Va en tandas, con descanso a ritmo propio entre una y otra (TANDAS, en js/scenes/loto.js); free: qué se dice ahí.
  // Sin «more»: no conviene sumar respiraciones seguidas reteniendo el aire. subtitle, en cada ritmo: reemplaza al de la práctica.
  // closing: cierre quieto, sin preguntas, con las palabras de Karunesh (literales; un renglón por frase).
  const nightCues = count => ({ inhala: count ? 'Con el cuenco claro, cuatro toques' : 'Con el cuenco claro', sosten: 'Con el más agudo, sin apretar', exhala: 'Suelta con el cuenco grave' });
  const nightSound = (name, detail, count) => ({ name, detail, intro: ['Este cuenco claro es para inhalar', 'El más agudo, para sostener', 'El más grave, para exhalar'], cues: nightCues(count) });
  const NIGHT = Object.freeze({
    id: 'pausa-nocturna', title: 'Pausa nocturna', artwork: 'assets/nocturna/miniatura-512.jpg',
    closing: ['La noche ahora sostiene tu descanso.', 'Déjate ir a ese estado de relajación completa.', 'Suelta el día.'],
    scene: 'Loto', minutes: [3, 7], sounds: ['cuencos', 'cuenta'],
    guide: {
      subtitle: '4 · 7 · 8',
      phases: { inhala: 'Inhala y ábrete', sosten: 'Sostén en calma', exhala: 'Exhala y suelta', libre: 'Respira a tu ritmo' },
      soft: { inhala: 'Suave, a tu medida', sosten: 'Sin apretar', exhala: 'Muy despacio' },
      free: 'Dos toques suaves te avisan cuándo seguir', freeSilent: 'La flor te avisa cuándo seguir',
      signals: { cuencos: nightSound('Cuencos · 528 Hz', 'Un cuenco por fase, que vibra hasta la siguiente', false), cuenta: nightSound('Cuencos que cuentan', 'Además, un toque suave por segundo', true) },
      silentIntro: 'Una flor de luz va a abrirse y plegarse contigo'
    },
    rhythms: [{ id: '4-7-8', inhala: 4, sosten: 7, exhala: 8, folder: '', subtitle: '4 · 7 · 8' }, { id: '4-4-6', inhala: 4, sosten: 4, exhala: 6, folder: '4-4-6/', subtitle: '4 · 4 · 6' }],
    file: (rhythm, sound, minutes) => `nocturna/${rhythm.folder}${sound}-${minutes}.mp3`
  });
  const BREATHS = Object.freeze([BREATH, TOROID, SQUARE, NIGHT]);
  // Partes de la web que todavía no funcionan: con false quedan ocultas (en index.html llevan data-feature y hidden).
  const FEATURES = Object.freeze({ suscripcion: false, regalos: false, novedades: false });
  // Solo se muestran las categorías con al menos una guiada.
  const activeCategories = sessions => [...new Set(Object.values(sessions).map(s => s.category))];
  const api = { GUIDED_SESSIONS, SCENES, CATEGORY_COVERS, withCovers, SERIES, SERIES_LENGTH, COLLECTIONS, BREATH, TOROID, SQUARE, NIGHT, BREATHS, FEATURES, activeCategories };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Catalog = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
