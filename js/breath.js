// Respiraciones guiadas por una luz y por el sonido. Todas usan la misma pantalla; cada una trae su escena, sus textos y sus pistas (js/catalog.js).
// El audio marca el tiempo; la escena, los textos y el final lo siguen. Los tiempos salen de TIEMPOS, en la escena, y del ritmo elegido.
(function (root) {
  'use strict';
  // Sonido, minutos y ritmo elegidos en cada práctica.
  const STORAGE = { 'respira-con-la-luz': 'app-meditacion.luz.v1', 'flujo-toroidal': 'app-meditacion.toroidal.v1', 'equilibrio-cuadrado': 'app-meditacion.cuadrado.v1', 'pausa-nocturna': 'app-meditacion.nocturna.v1' };
  const SILENT = 'silencio';
  const EXHALE_SIGNAL_AT = 4.2; // segundo de la preparación en que suena el cuenco de exhalar
  const BEGIN_BEFORE = 3.2; // segundos de silencio al final de la preparación: la presentación no se cuenta como una respiración
  const CLOSING_AFTER = 2.5; // segundos entre la última exhalación y la pantalla final
  const DRIFT = .25; // desfase tolerado entre la luz y el sonido, en segundos
  const SOUND_WAIT_MS = 1500; // si el sonido tarda más, la luz arranca igual
  const STALL_MS = 1500; // sonido detenido más que esto: se avisa y la luz lo espera
  const NO_SOUND_MS = 4000; // sin que empiece a sonar: el botón dice «Sin sonido»
  const WHOLE_AFTER_MS = 5000; // con la práctica en marcha, se baja la pista entera por si se corta internet
  const ASK_FROM_MINUTES = 3; // desde esta duración, salir a mitad se pregunta
  const NOTICE_MS = 5000; // cuánto se ve «Sin conexión» en el botón de sonido
  const SLOW_FRAME_MS = 28, SLOW_FRAMES = 40;
  const SOFT = { inhala: 'Suave, a tu medida', sosten: 'Es solo un descanso, sin esfuerzo', exhala: 'Sin apuro' };
  const TIME_WORDS = { 1: 'un minuto', 3: 'tres minutos', 5: 'cinco minutos', 7: 'siete minutos' };

  // practices: las del catálogo. hooks: base (carpeta de audio), artist, lockScreen (controles del teléfono bloqueado, en js/app.js), onOpen(), onComplete({ practice, minutes, extra, endedAt }) → texto del final, onClose(finished)
  // Devuelve { dialog, close, forget, of(practice) }; of() da start, prepare y lo elegido (minutes, rhythm) de esa práctica.
  function create(practices, hooks) {
    const $ = id => document.querySelector(`#breath-${id}`);
    const dialog = $('dialog'), audio = $('audio'), canvas = $('canvas'), stage = $('stage'), guide = $('guide');
    const phrase = $('phrase'), hint = $('hint'), pauseButton = $('pause'), soundButton = $('sound'), sounds = $('sounds'), final = $('final');
    const title = $('title'), subtitle = $('subtitle'), answers = [...final.querySelectorAll('[data-felt]')];
    const { lockScreen } = hooks;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const defaults = p => ({ sound: p.sounds[0], minutes: p.minutes[0], rhythm: p.rhythms[0].id });
    // Lo elegido y la escena de cada práctica. Las variables de abajo son siempre las de la práctica abierta.
    const states = new Map(practices.map(p => {
      const choice = defaults(p);
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE[p.id])) || {};
        if ([...p.sounds, SILENT].includes(saved.sound)) choice.sound = saved.sound;
        if (p.minutes.includes(saved.minutes)) choice.minutes = saved.minutes;
        if (p.rhythms.some(r => r.id === saved.rhythm)) choice.rhythm = saved.rhythm;
      } catch { /* sin almacenamiento o dato dañado: valores de entrada */ }
      return [p, { choice, timing: root[p.scene], scene: null, loading: null, withFigure: true }];
    }));
    const remember = p => { try { localStorage.setItem(STORAGE[p.id], JSON.stringify(states.get(p).choice)); } catch { /* vale para esta visita */ } };
    let practice = practices[0], state = states.get(practice), { choice } = state;

    let minutes = 1, extra = false, turn = null;
    let running = false, base = 0, since = 0, frame = 0, lastFrame = 0, slow = 0;
    let stalled = false, sounded = false, noSound = false, lastTime = 0, movedAt = 0, breathAt = 0, rewoundTo = -1, whole = null; // corte de internet: ver «Si se corta el sonido»
    let recorded = false, finished = false, leaving = false, said = '', phase = '', expectedEnd = 0, heardUntil = 0, wake = null;
    const rhythm = () => practice.rhythms.find(r => r.id === choice.rhythm);
    // practica: solo en las escenas cuya vuelta no entra justa en un minuto.
    const practiceEnd = () => state.timing.TIEMPOS.prep + (state.timing.practica ? state.timing.practica(minutes) : minutes * 60);
    const beginAt = () => state.timing.TIEMPOS.prep - BEGIN_BEFORE;
    const clock = () => running ? base + (performance.now() - since) / 1000 : base;

    // ===== Escena. Si alguna imagen falla, la luz guía igual, sin la figura =====
    const loadImage = src => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
    function prepare(p) {
      const s = states.get(p);
      return s.loading || (s.loading = Promise.all([p.figure, p.light].filter(Boolean).map(loadImage))
        .then(([persona, cuerpo]) => { s.withFigure = true; s.scene = s.timing.crear(canvas, { persona, cuerpo }); })
        .catch(() => { s.withFigure = false; s.loading = null; s.scene = s.timing.crear(canvas, {}); }));
    }
    // Pone en la pantalla el nombre y los sonidos de la práctica que se abre.
    function select(p) {
      if (practice === p && sounds.childElementCount) return;
      practice = p; state = states.get(p); ({ choice } = state); slow = 0;
      dialog.setAttribute('aria-label', p.title); title.textContent = p.title;
      subtitle.textContent = p.guide.subtitle || ''; subtitle.hidden = !p.guide.subtitle;
      sounds.replaceChildren(...[...p.sounds, SILENT].map(id => {
        const { name, detail } = p.guide.signals[id] || { name: 'Silencio', detail: 'Solo la luz y las palabras' };
        const button = document.createElement('button'), note = document.createElement('span');
        button.type = 'button'; button.dataset.sound = id; note.textContent = detail; button.append(name, note);
        return button;
      }));
    }

    // ===== Textos =====
    function say(text, small = false, note = '', quiet = false) {
      if (said === text) return;
      said = text; phrase.setAttribute('aria-live', quiet ? 'off' : 'polite'); guide.classList.add('changing');
      setTimeout(() => { phrase.textContent = said; phrase.classList.toggle('small', small); hint.textContent = note; guide.classList.remove('changing'); }, reduced.matches ? 0 : 220);
    }
    // La primera respiración nombra el sonido de cada fase; en la segunda ya se invita a cerrar los ojos.
    function hintFor({ n, fase }) {
      const soft = practice.guide.soft || SOFT, cues = practice.guide.signals[choice.sound] && practice.guide.signals[choice.sound].cues;
      if (fase === 'libre') return choice.sound === SILENT ? practice.guide.freeSilent : practice.guide.free; // entre tandas, sin guía
      if (fase === 'sosten' && state.timing.TIEMPOS.sosten < 2) return ''; // en un segundo no da tiempo a leerlo
      if (choice.sound === SILENT || extra) return n < 2 ? soft[fase] : '';
      if (n === 0) return cues ? cues[fase] : { inhala: practice.guide.signals[choice.sound].cue, sosten: 'Es solo un descanso, sin esfuerzo', exhala: 'Con el cuenco grave' }[fase];
      return n === 1 ? 'Ya puedes cerrar los ojos y seguir el sonido' : '';
    }
    function introAt(t) {
      if (t > beginAt()) return extra ? 'Otra vez, con la luz' : 'Ahora sí, empezamos';
      if (extra) return 'Seguimos, con la misma calma';
      if (choice.sound === SILENT) return t < 3.2 ? 'Acomódate y afloja los hombros' : practice.guide.silentIntro;
      const { intro } = practice.guide.signals[choice.sound]; // una frase por señal, cuando la práctica tiene más de dos
      if (intro) return intro[Math.max(0, state.timing.SENALES.filter(at => t >= at).length - 1)];
      return practice.guide.signals[choice.sound][t < EXHALE_SIGNAL_AT ? 'inhale' : 'exhale'];
    }

    // ===== Reloj y dibujo =====
    // El símbolo del comienzo es más alto que la figura: se le deja lugar arriba para que no toque el título.
    function fitScene({ left, top, width, height }, box) {
      if (!practice.figure) return { x: left - box.left, y: top - box.top, ancho: width, alto: height };
      const spare = Math.max(0, Math.min(height * .08, 312 * Math.min(width / 263.5, height / 266) - height) + 14);
      return { x: left - box.left, y: top - box.top + spare, ancho: width, alto: height - spare };
    }
    function paint() {
      const { scene, withFigure } = state;
      if (!scene || !dialog.open) return;
      const { phases } = practice.guide, t = clock(), zone = stage.getBoundingClientRect(), box = canvas.getBoundingClientRect();
      scene.medir();
      const now = scene.dibujar(t, { minutos: minutes, quieta: reduced.matches, figura: withFigure, zona: fitScene(zone, box) });
      if (t >= practiceEnd()) complete();
      if (finished) return;
      if (now.fase === 'inhala' && phase !== 'inhala') breathAt = t; // aquí empieza esta respiración
      if (stalled) { phase = now.fase; return; } // las palabras son las del aviso
      if (now.fase === 'prepara') say(introAt(t), true, t > beginAt() ? 'A tu ritmo, sin exigirte' : '');
      // Con sonido, el lector de pantalla nombra solo las dos primeras respiraciones: después hablaría encima de las señales.
      else if (now.fase !== 'cierra') say(phases[now.fase], false, hintFor(now), now.n > 1 && choice.sound !== SILENT);
      if (now.fase !== phase) { phase = now.fase; if (running && phases[phase] && navigator.vibrate) navigator.vibrate(18); }
      if (t >= practiceEnd() + CLOSING_AFTER) showFinal();
    }
    function tick(at) {
      if (!running) return;
      followSound();
      if (!running) return;
      if (lastFrame && at - lastFrame > SLOW_FRAME_MS) { slow += 1; if (slow === SLOW_FRAMES) state.scene.alivia(); } else if (slow > 0 && slow < SLOW_FRAMES) slow -= .5;
      lastFrame = at;
      showSoundState(noSound && !audio.muted);
      const end = state.timing.duracion(minutes) - .1;
      if (clock() >= end) { base = end; running = false; releaseWake(); paint(); return; }
      paint(); frame = requestAnimationFrame(tick);
    }
    // Si el teléfono no deja sonar la pista, el botón lo dice.
    function showSoundState(failed) { const text = performance.now() < offlineUntil ? 'Sin conexión' : failed ? 'Sin sonido' : 'Sonido', label = soundButton.lastElementChild; if (label.textContent !== text) label.textContent = text; }
    function keepAwake() { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(lock => { releaseWake(); wake = lock; if (!running) releaseWake(); }).catch(() => { /* batería baja o sin permiso */ }); }
    function releaseWake() { if (wake) wake.release().catch(() => {}); wake = null; }

    function run() {
      if (running) return;
      running = true; lastFrame = 0; since = movedAt = performance.now(); lastTime = audio.currentTime; expectedEnd = Date.now() + Math.max(0, practiceEnd() - base) * 1000;
      cancelAnimationFrame(frame); frame = requestAnimationFrame(tick);
      pauseButton.textContent = 'Pausar'; lockScreen.state('playing'); keepAwake();
    }
    function pause() {
      base = clock(); running = false; cancelAnimationFrame(frame); audio.pause();
      pauseButton.textContent = 'Continuar'; lockScreen.state('paused'); releaseWake();
    }
    function resume() {
      if (running || finished || !dialog.open || !state.scene) return;
      if (audio.error) { reload(); return; }
      if (Math.abs(audio.currentTime - base) > .4) { heardUntil = base; audio.currentTime = base; }
      audio.play().catch(() => {}); run();
    }

    // ===== Si se corta el sonido (internet lento o cortado): se invita a respirar con libertad y la luz espera. Con «Silencio» sigue sola =====
    function followSound() {
      const now = performance.now(), t = audio.currentTime, moving = !audio.paused && !audio.seeking && t > lastTime;
      if (moving) { movedAt = now; noSound = false; sounded = true; }
      lastTime = t;
      const still = now - movedAt;
      if (!audio.ended && (still > NO_SOUND_MS || (sounded && still > STALL_MS))) noSound = true;
      if (audio.muted) { // la pista muda no manda: si se atrasó, se la pone al día
        if (!moving || t < .2) return;
        if (t > clock() + DRIFT) { base = t; since = now; }
        else if (t < clock() - DRIFT * 4) { heardUntil = clock(); audio.currentTime = heardUntil; }
        return;
      }
      if (stalled) {
        since = now; if (t > .2) base = t; // la luz queda quieta
        if (moving) backToSound();
      } else if (sounded && !audio.paused && !audio.ended && still > STALL_MS) {
        stalled = true; notice('Esperando el sonido. Si tarda, revisa tu conexión');
        if (whole && whole.name === track()) reload();
      } else if (!audio.paused && t > .2 && Math.abs(t - clock()) > DRIFT) { base = t; since = now; } // el tiempo sigue al sonido
    }
    function notice(note) { said = ''; say('Respira a tu ritmo', false, note); }
    // Volvió: la respiración que quedó por la mitad empieza de nuevo. Una sola vez, para que con internet lento también se avance.
    function backToSound() {
      stalled = false; said = '';
      if (audio.readyState < 4 || !breathAt || rewoundTo === breathAt || audio.currentTime - breathAt < DRIFT) return;
      rewoundTo = base = breathAt; audio.currentTime = breathAt;
    }
    // La pista se cortó: se pide otra vez, o se usa la que ya se bajó entera, y se retoma donde empezó esa respiración.
    function reload() {
      const wait = sounded && !audio.muted, at = wait && breathAt ? breathAt : base, name = track();
      stalled = wait; base = rewoundTo = at; heardUntil = at; if (wait) notice('Esperando el sonido. Si tarda, revisa tu conexión');
      setSource(whole && whole.name === name ? URL.createObjectURL(whole.blob) : name, name);
      const mine = audio.src;
      audio.addEventListener('loadedmetadata', () => { if (audio.src === mine) { heardUntil = Math.max(at, clock()); audio.currentTime = wait ? at : clock(); } }, { once: true });
      audio.play().catch(() => { if (audio.src === mine) interrupted(); });
      run();
    }
    function interrupted() {
      noSound = true; showSoundState(!audio.muted);
      if (!dialog.open || recorded || audio.muted || !sounded) return; // si nunca sonó, la luz guía sola
      const at = audio.currentTime > .2 ? audio.currentTime : base;
      if (running) pause();
      base = at; stalled = true; notice('Se cortó el sonido. Cuando vuelva tu conexión, toca «Continuar»');
    }
    audio.addEventListener('error', () => { if (loadedTrack) interrupted(); });
    async function keepWhole(mine) {
      const name = track();
      if (turn !== mine || audio.muted || audio.readyState < 4 || audio.src.startsWith('blob:') || (navigator.connection && navigator.connection.saveData)) return;
      const { buffered, duration } = audio;
      if (buffered.length && buffered.end(buffered.length - 1) > duration - 1) return; // el navegador ya la tiene
      try { const response = await fetch(name); if (response.ok) { const blob = await response.blob(); if (turn === mine) whole = { name, blob }; } } catch { /* sin conexión: queda lo que ya se bajó */ }
    }

    // ===== Sonido. «Silencio» deja correr la pista sin volumen: si la persona cambia de idea, el iPhone ya permitió que suene =====
    const track = () => hooks.base + practice.file(rhythm(), choice.sound === SILENT ? practice.sounds[0] : choice.sound, minutes);
    let loadedTrack = '';
    function setSource(src, name) { if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src); loadedTrack = name; audio.src = src; }
    const markSound = () => [...sounds.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sound === choice.sound)));
    function openSounds(open) { sounds.hidden = !open; soundButton.setAttribute('aria-expanded', String(open)); }
    let heard = SILENT, offlineUntil = 0; // último sonido que funcionó, y hasta cuándo se avisa que el nuevo no se pudo bajar
    // El sonido nuevo se marca enseguida, pero suena recién cuando está listo. Si no llega, vuelve el anterior: lo marcado es siempre lo que se escucha.
    async function changeSound(next) {
      choice.sound = next; offlineUntil = 0; markSound(); remember(practice);
      const wanted = track(), stale = () => !dialog.open || choice.sound !== next || track() !== wanted;
      if (next === SILENT || (loadedTrack === wanted && !audio.error)) {
        audio.muted = next === SILENT; heard = next;
        if (audio.muted && stalled) { stalled = false; said = ''; if (!running) resume(); }
        else if (!audio.muted && audio.currentTime > .2 && Math.abs(audio.currentTime - clock()) > DRIFT) { heardUntil = clock(); audio.currentTime = heardUntil; }
        return;
      }
      try { // se descarga entera para retomar en el segundo justo
        const response = await fetch(wanted);
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        // Con el teléfono bloqueado no se cambia la pista: el iPhone puede no dejar que la nueva empiece. Sigue la anterior y se cambia al volver.
        if (document.hidden) await new Promise(resolve => document.addEventListener('visibilitychange', resolve, { once: true }));
        if (stale()) return;
        setSource(URL.createObjectURL(blob), wanted);
        await new Promise((resolve, reject) => { audio.addEventListener('loadedmetadata', resolve, { once: true }); audio.addEventListener('error', reject, { once: true }); audio.load(); });
        heardUntil = clock(); audio.currentTime = heardUntil;
        if (!stale()) { audio.muted = false; heard = next; }
        if (running) await audio.play();
      } catch {
        if (stale()) return;
        choice.sound = heard; markSound(); remember(practice);
        offlineUntil = performance.now() + NOTICE_MS; showSoundState(true);
      }
    }

    // ===== Empezar, terminar y salir =====
    // El sonido empieza dentro del toque: Safari lo exige.
    async function start(p, length, more = false) {
      const mine = turn = {};
      running = false; cancelAnimationFrame(frame); select(p);
      const { inhala, sosten, exhala, vacio } = rhythm(); Object.assign(state.timing.TIEMPOS, { inhala, exhala }, sosten ? { sosten } : {}, vacio ? { vacio } : {}); // junto con la pista del mismo ritmo
      if (rhythm().subtitle) subtitle.textContent = rhythm().subtitle;
      minutes = length; extra = more; base = 0; heardUntil = 0; recorded = finished = stalled = sounded = noSound = false; breathAt = 0; rewoundTo = -1; whole = null; askExit(false); said = phase = ''; phrase.textContent = hint.textContent = '';
      setSource(track(), track()); heard = choice.sound; offlineUntil = 0; audio.muted = choice.sound === SILENT; openSounds(false); markSound(); showSoundState(false);
      const sounding = audio.play().catch(() => {});
      lockScreen.show({ title: p.title, artist: hooks.artist, artwork: p.artwork, play: () => { askExit(false); resume(); }, pause: () => { if (running) pause(); } });
      dialog.classList.remove('resting'); final.hidden = true; guide.hidden = pauseButton.hidden = false; pauseButton.textContent = 'Pausar';
      if (!dialog.open) { leaving = false; dialog.showModal(); hooks.onOpen(); }
      dialog.scrollTop = 0; dialog.focus();
      await Promise.all([prepare(p), Promise.race([sounding, new Promise(resolve => setTimeout(resolve, SOUND_WAIT_MS))])]);
      if (turn !== mine || !dialog.open) return;
      base = audio.currentTime; // el sonido pudo empezar antes que la imagen
      // Si se bloqueó el teléfono mientras cargaba, lo que ya suena sigue sonando.
      if (document.hidden && !audio.ended && (audio.muted || audio.paused)) pause(); else run();
      setTimeout(keepWhole, WHOLE_AFTER_MS, mine);
    }
    // Se registra al terminar la última respiración, aunque la pantalla esté bloqueada.
    function complete() {
      if (recorded) return;
      recorded = true;
      $('result').textContent = hooks.onComplete({ practice, minutes, extra, endedAt: new Date(expectedEnd ? Math.min(Date.now(), expectedEnd) : Date.now()) });
    }
    function showFinal() {
      finished = true; openSounds(false); guide.hidden = pauseButton.hidden = true;
      const total = extra ? practice.minutes[0] + practice.more : minutes;
      const { closing } = practice; dialog.classList.toggle('resting', !!closing);
      if (closing) $('final-title').replaceChildren(...closing.flatMap(line => { const span = document.createElement('span'); span.textContent = line; return [span, ' ']; }));
      else $('final-title').textContent = `Acabas de estar ${TIME_WORDS[total]} contigo.`;
      $('more').hidden = !practice.more || extra || minutes !== practice.minutes[0];
      $('home').className = $('more').hidden ? 'button' : 'secondary-button';
      $('question').hidden = $('answers').hidden = !!closing; $('answer').hidden = true;
      final.hidden = false; dialog.scrollTop = 0; $('final-title').focus({ preventScroll: true });
      if (!running) paint();
    }
    function close() { if (dialog.open) dialog.close(); }
    // Salir a mitad de una práctica larga se pregunta, como en las guiadas: un toque sin querer la perdería entera.
    const exitConfirm = $('exit-confirm'), session = dialog.querySelector('.breath-session');
    let goOn = false;
    function askExit(open) { exitConfirm.hidden = !open; session.inert = open; }
    // Devuelve true si quedó preguntando y la práctica sigue abierta.
    function requestClose() {
      if (!exitConfirm.hidden) return true;
      if (recorded || extra || minutes < ASK_FROM_MINUTES || clock() < state.timing.TIEMPOS.prep) { close(); return false; }
      goOn = running; if (running) pause();
      openSounds(false); askExit(true); $('exit-stay').focus();
      return true;
    }
    function stay() { askExit(false); pauseButton.focus(); if (goOn) resume(); }
    $('exit-stay').addEventListener('click', stay);
    $('exit-leave').addEventListener('click', () => { askExit(false); close(); });
    dialog.addEventListener('close', () => {
      turn = null; whole = null; pause(); lockScreen.clear(); openSounds(false); askExit(false);
      loadedTrack = ''; audio.removeAttribute('src'); audio.load();
      hooks.onClose(leaving);
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); if (!exitConfirm.hidden) stay(); else if (sounds.hidden) requestClose(); else { openSounds(false); soundButton.focus(); } });
    dialog.addEventListener('click', event => { if (!event.target.closest('#breath-sounds,#breath-sound')) openSounds(false); });
    $('exit').addEventListener('click', requestClose);
    $('home').addEventListener('click', () => { leaving = true; close(); });
    $('more').addEventListener('click', () => start(practice, practice.more, true));
    pauseButton.addEventListener('click', () => { if (running) pause(); else resume(); });
    soundButton.addEventListener('click', () => openSounds(sounds.hidden));
    sounds.addEventListener('click', event => {
      const option = event.target.closest('[data-sound]'); if (!option) return;
      changeSound(option.dataset.sound); openSounds(false); soundButton.focus({ preventScroll: true });
    });
    answers.forEach(b => b.addEventListener('click', () => {
      $('question').hidden = $('answers').hidden = true; $('answer').hidden = false;
      $('answer').textContent = b.dataset.felt ? `${b.textContent}: ese es tu lugar para volver. Cuando te distraigas, lleva la atención ahí. Eso es meditar.`
        : 'También está bien. Hacerte la pregunta ya es prestar atención. La próxima vez, sigue el aire cuando entra.';
      $('answer').focus({ preventScroll: true }); // el botón tocado desaparece: sin esto se pierde el foco
    }));

    // ===== Pantalla bloqueada: sigue sonando y el día se cuenta. Al volver, la luz retoma donde está el sonido =====
    audio.addEventListener('timeupdate', () => {
      if (audio.seeking) return;
      heardUntil = Math.max(heardUntil, audio.currentTime);
      if (document.hidden && running && audio.currentTime >= practiceEnd()) complete();
    });
    audio.addEventListener('ended', () => { if (running) complete(); });
    // No se puede adelantar desde la pantalla bloqueada para sumar el día.
    audio.addEventListener('seeking', () => { if (audio.currentTime > heardUntil + 3) audio.currentTime = heardUntil; });
    // Una llamada o los auriculares desconectados detienen el sonido: la luz se detiene con él.
    audio.addEventListener('pause', () => { if (running && !audio.ended && !audio.error && audio.paused && audio.currentTime > .2) { pause(); base = audio.currentTime; } });
    document.addEventListener('visibilitychange', () => {
      if (!dialog.open) return;
      if (document.hidden) { if (running && (audio.muted || audio.paused)) pause(); return; } // sin sonido no hay cómo seguirla
      if (!running) return;
      if (audio.currentTime > .2) base = audio.currentTime;
      since = performance.now(); // si el sonido no llegó a empezar, el tiempo bloqueado no cuenta
      lastFrame = 0; movedAt = since; if (audio.paused && !audio.ended && !audio.error) pause(); else keepAwake();
    });
    ['durationchange', 'playing', 'timeupdate', 'pause', 'seeked'].forEach(name => audio.addEventListener(name, () => { if (dialog.open) lockScreen.time(audio); }));
    window.addEventListener('resize', () => { if (dialog.open && !running) paint(); });

    select(practice);
    return {
      dialog, close, requestClose,
      forget() { practices.forEach(p => Object.assign(states.get(p).choice, defaults(p))); }, // al borrar los datos
      of(p) {
        const { choice: own } = states.get(p);
        return {
          start: length => start(p, length), prepare: () => prepare(p),
          get minutes() { return own.minutes; }, set minutes(value) { own.minutes = value; remember(p); },
          get sound() { return own.sound; },
          get rhythm() { return own.rhythm; }, set rhythm(value) { own.rhythm = value; remember(p); }
        };
      }
    };
  }
  root.Breath = { STORAGE, create };
})(window);
