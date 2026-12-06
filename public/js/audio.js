/* =========================================================================
   PC FÚTBOL 7 · REMAKE — OPCIONES, EFECTOS DE SONIDO Y MÚSICA
   Todo se sintetiza con Web Audio: no hay archivos de audio.
   Las opciones se guardan en el navegador (si lo permite).
   ========================================================================= */
window.PCF = window.PCF || {};

/* ---------------------------------------------------------------------
   OPCIONES
--------------------------------------------------------------------- */
PCF.settings = (() => {
  const KEY = 'pcf7-opciones';
  const DEFAULTS = { sfx: true, sfxVol: 60, music: true, musicVol: 35, transitions: true, transitionSpeed: 'normal', background: false, lang: 'es' };
  let values = { ...DEFAULTS };
  try { values = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* sin almacenamiento */ }
  const listeners = [];
  return {
    get: k => values[k],
    all: () => ({ ...values }),
    set(k, v) {
      values[k] = v;
      try { localStorage.setItem(KEY, JSON.stringify(values)); } catch (e) { /* sin almacenamiento */ }
      listeners.forEach(fn => fn(k, v));
    },
    onChange: fn => listeners.push(fn)
  };
})();

PCF.audio = (() => {
  const SET = PCF.settings;
  let ctx = null, fxBus = null, musicBus = null, noiseBuf = null;
  let lastHover = 0;

  /* El navegador solo permite crear el audio tras un gesto del usuario. */
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      fxBus = ctx.createGain();
      musicBus = ctx.createGain();
      fxBus.connect(ctx.destination);
      musicBus.connect(ctx.destination);
      applyVolumes();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }

  // Curva cuadrática: el 1-100 se siente lineal al oído.
  const level = (on, vol) => (on ? Math.pow(vol / 100, 2) : 0);
  function applyVolumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    fxBus.gain.setTargetAtTime(level(SET.get('sfx'), SET.get('sfxVol')) * 1.6, t, 0.02);
    musicBus.gain.setTargetAtTime(level(SET.get('music'), SET.get('musicVol')) * 0.9, t, 0.05);
  }

  function tone(freqs, { type = 'square', dur = 0.08, vol = 0.05, bus = 'fx', at = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.connect(gain);
    gain.connect(bus === 'fx' ? fxBus : musicBus);
    freqs.forEach((f, i) => osc.frequency.setValueAtTime(f, t0 + (i * dur) / freqs.length));
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const fx = {
    hover() {
      if (!ctx || !SET.get('sfx')) return;
      const n = performance.now();
      if (n - lastHover < 60) return;
      lastHover = n;
      // "blip" de menú: dos notas rápidas con un toque de cuadrada para que se oiga bien
      tone([880, 1320], { type: 'triangle', dur: 0.07, vol: 0.16 });
      tone([1760], { type: 'square', dur: 0.03, vol: 0.025 });
    },
    click() { if (ensure() && SET.get('sfx')) tone([440, 880], { dur: 0.09, vol: 0.08 }); },
    save() { if (ensure() && SET.get('sfx')) tone([523, 784], { type: 'triangle', dur: 0.25, vol: 0.1 }); },
    goal() { if (ensure() && SET.get('sfx')) tone([523, 659, 784, 1046], { type: 'triangle', dur: 0.5, vol: 0.1 }); },
    whistle() { if (ensure() && SET.get('sfx')) tone([1850, 1700, 1850, 1700], { type: 'sine', dur: 0.45, vol: 0.07 }); },
    swoosh() { if (ensure() && SET.get('sfx')) tone([300, 900], { type: 'sine', dur: 0.18, vol: 0.04 }); }
  };

  /* -------------------------------------------------------------------
     MÚSICA: bucle de menú al estilo de los juegos de los 90.
     I–vi–IV–V en Do mayor a 128 ppm: bajo, arpegio, melodía y percusión.
  ------------------------------------------------------------------- */
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  const BPM = 128, STEP = 60 / BPM / 2; // corcheas
  const CHORDS = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]]; // C, Am, F, G
  const MELODY = [
    [72, null, 76, null, 79, 77, 76, 74],
    [72, null, 69, null, 72, 74, 76, null],
    [77, null, 76, 74, 72, null, 69, 72],
    [74, null, 79, null, 77, 76, 74, null],
    [72, 74, 76, null, 79, null, 81, 79],
    [76, null, 72, null, 76, 77, 79, null],
    [81, null, 79, 77, 76, null, 74, 72],
    [74, 76, 77, 79, 74, null, 71, null]
  ];
  let musicTimer = null, nextTime = 0, step = 0;

  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.connect(g); g.connect(musicBus);
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.start(t); o.stop(t + 0.18);
  }
  function noise(t, dur, vol, hp) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
    src.connect(f); f.connect(g); g.connect(musicBus);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function note(m, t, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(midi(m), t);
    o.connect(g); g.connect(musicBus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.12) {
      const bar = Math.floor(step / 8) % 8;
      const s = step % 8;
      const chord = CHORDS[bar % 4];
      const t = nextTime;
      // bajo: fundamental y octava
      note(chord[0] - 12 + (s % 4 === 2 ? 12 : 0), t, STEP * 0.9, 'triangle', 0.22);
      // arpegio
      note(chord[s % 3] + 12, t, STEP * 0.7, 'square', 0.035);
      // melodía (las dos primeras vueltas del bucle, descanso en la tercera)
      const mel = MELODY[bar][s];
      if (mel && Math.floor(step / 64) % 3 !== 2) note(mel, t, STEP * 1.6, 'square', 0.06);
      // percusión
      if (s === 0 || s === 4) kick(t);
      if (s === 2 || s === 6) noise(t, 0.12, 0.18, 1500);
      noise(t, 0.03, s % 2 ? 0.05 : 0.08, 7000);
      nextTime += STEP;
      step++;
    }
  }

  const music = {
    start() {
      if (!SET.get('music') || musicTimer || !ensure()) return;
      nextTime = ctx.currentTime + 0.08;
      step = 0;
      musicTimer = setInterval(schedule, 25);
    },
    stop() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    },
    get playing() { return !!musicTimer; }
  };

  SET.onChange(k => {
    if (k === 'music') SET.get('music') ? music.start() : music.stop();
    applyVolumes();
  });

  /* Primer gesto del usuario: arranca el audio y, si está activada, la música. */
  const unlock = () => {
    ensure();
    music.start();
    removeEventListener('pointerdown', unlock);
    removeEventListener('keydown', unlock);
  };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);

  return { fx, music, ensure };
})();
