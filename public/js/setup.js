/* =========================================================================
   PC FÚTBOL 7 · REMAKE — PERSONALIZACIÓN DEL MANAGER
   Pantalla entre la de inicio y el despacho: modos predefinidos, opciones
   configurables, dificultad y nivel de información. Se guarda en el navegador.
   Las opciones con efecto en el juego las leen league.js (dificultad, finanzas
   y alineaciones automáticas) y app.js (información, empleados animados y voz).
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.mgr = (() => {
  const KEY = 'pcf7-manager';
  /* live: la opción ya cambia algo en esta temporada. */
  const OPTIONS = [
    { id: 'autoFinance', label: 'Finanzas automáticas', live: true, desc: 'La directiva fija el precio de las entradas antes de cada partido en casa para sacar la mejor taquilla.' },
    { id: 'autoContracts', label: 'Renovación de contratos automática', live: true, desc: 'El club renueva solo los contratos que vencen al final de la temporada. Apagada, quien no renueve desde su ficha se marcha libre.' },
    { id: 'autoLineup', label: 'Alineaciones y tácticas automáticas', live: true, desc: 'El segundo entrenador elige el once ideal antes de cada partido, según la forma y las lesiones.' },
    { id: 'aging', label: 'Envejecimiento de los jugadores', live: true, desc: 'Con los años los jugadores mejoran o pierden facultades entre temporada y temporada.' },
    { id: 'callUps', label: 'Convocatorias internacionales', live: true, desc: 'Tus internacionales se marchan con su selección en las fechas FIFA.' },
    { id: 'staffHired', label: 'Empleados contratados al inicio', live: true, desc: 'Empiezas con el cuerpo técnico completo en lugar de contratarlo tú.' },
    { id: 'betweenSeasons', label: 'Manager entre temporadas', live: true, desc: 'Gestiona el verano: pretemporada, renovaciones y mercado entre una liga y la siguiente.' },
    { id: 'awards', label: 'Premios del mes', live: true, desc: 'Cada mes se eligen el mejor jugador y el mejor entrenador de la Liga.' },
    { id: 'champion', label: 'Pantallas de campeón', live: true, desc: 'Celebración especial al ganar un título.' },
    { id: 'euros', label: 'Cantidades en euros', live: true, desc: 'Muestra el dinero en euros en lugar de pesetas.' },
    { id: 'staffAnim', label: 'Empleados animados', live: true, desc: 'El cuerpo técnico del despacho se mueve y te habla con bocadillos.' }
  ];
  const PRESETS = [
    { id: 'arcade', label: 'Arcade', tag: 'Solo partidos', accent: '#4ade80', desc: 'Solo jugar los partidos: el club se gestiona solo y la dificultad es baja.',
      on: ['autoFinance', 'autoContracts', 'autoLineup', 'staffHired', 'champion', 'staffAnim'], difficulty: 2, info: 1 },
    { id: 'entrenador', label: 'Entrenador', tag: 'Pizarra y tácticas', accent: '#22d3ee', desc: 'Tú decides alineaciones y tácticas; la directiva lleva el dinero y los contratos.',
      on: ['autoFinance', 'autoContracts', 'aging', 'staffHired', 'betweenSeasons', 'awards', 'champion', 'staffAnim'], difficulty: 4, info: 2 },
    { id: 'manager', label: 'Manager', tag: 'Equipo y fichajes', accent: '#60a5fa', desc: 'Parte deportiva y fichajes en tus manos; las finanzas siguen siendo automáticas.',
      on: ['autoFinance', 'autoContracts', 'aging', 'staffHired', 'betweenSeasons', 'awards', 'champion'], difficulty: 4, info: 2 },
    { id: 'presidente', label: 'Presidente', tag: 'Club y estadio', accent: '#c084fc', desc: 'Llevas la economía y el estadio; el equipo técnico se ocupa de las alineaciones.',
      on: ['autoLineup', 'aging', 'staffHired', 'betweenSeasons', 'awards', 'champion', 'euros'], difficulty: 6, info: 3 },
    { id: 'total', label: 'Total', tag: 'Control absoluto', accent: '#fb923c', desc: 'Control absoluto del club, sin ayudas automáticas y con la dificultad alta.',
      on: ['aging', 'callUps', 'betweenSeasons', 'awards', 'champion', 'euros'], difficulty: 8, info: 3 }
  ];
  const INFO = [
    { level: 1, label: 'Información, sugerencias y ayuda', desc: 'Ayudas al pasar el ratón, consejos del cuerpo técnico y bocadillos de los empleados.' },
    { level: 2, label: 'Información y sugerencias', desc: 'Ayudas al pasar el ratón y bocadillos de los empleados.' },
    { level: 3, label: 'Información', desc: 'Solo las ayudas al pasar el ratón.' },
    { level: 4, label: 'Información mínima', desc: 'Pantallas limpias: sin ayudas ni bocadillos.' }
  ];


  /* Escalera de dificultad: al mover el nivel se reconfiguran las opciones
     acopladas (las automatizaciones caen y las responsabilidades entran).
     Las opciones de sabor —premios, campeón, euros y empleados animados—
     son preferencia del usuario y no las toca la escalera. */
  /* Cada paso del nivel cambia exactamente una opcion (F-20: el filial y
     las estadisticas salieron del catalogo — el filial sigue dormido por
     decision del usuario y las stats son estructurales, no opcionales):
     L2 +envejecimiento · L3 +entre temporadas · L4 -alineacion auto
     L5 -finanzas auto · L6 -contratos auto · L7 -empleados iniciales
     L8 +convocatorias · L9-10 = mismas casillas que 8, solo sube la
     dificultad bruta del sim (fuerza propia en partido, exigencia de la
     junta) — no hay mas casillas honestas que ofrecer. */
  const LADDER = {
    autoLineup: l => l <= 3,
    autoFinance: l => l <= 4,
    autoContracts: l => l <= 5,
    staffHired: l => l <= 6,
    aging: l => l >= 2,
    betweenSeasons: l => l >= 3,
    callUps: l => l >= 8,
  };
  /* Nivel que mejor representa un conjunto de opciones (sincronizacion
     inversa: al tocar casillas a mano el nivel mostrado las sigue). */
  function difficultyFor(conf) {
    /* Aditiva y directa: 1 + responsabilidades activas + automatismos apagados.
       Reproduce la escalera en los niveles 1-8 y cada casilla tocada
       mueve el nivel +-1 en la direccion que el ojo espera (sin empates). */
    const autos = ['autoFinance', 'autoContracts', 'autoLineup', 'staffHired'].filter(id => conf[id]).length;
    const resp = ['aging', 'betweenSeasons', 'callUps'].filter(id => conf[id]).length;
    return Math.max(1, Math.min(10, 1 + resp + (4 - autos)));
  }

  const presetState = p => {
    const o = { preset: p.id, difficulty: p.difficulty, info: p.info, speech: false };
    OPTIONS.forEach(x => { o[x.id] = p.on.includes(x.id); });
    return o;
  };
  const DEFAULTS = presetState(PRESETS[2]);

  let cfg = { ...DEFAULTS };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* sin almacenamiento */ }
  /* Consistencia escalera: las opciones acopladas siempre derivan del nivel
     vigente, incluso si la config guardada es anterior a la escalera o quedo
     inconsistente. Las de sabor y la dificultad misma no se tocan. */
  Object.entries(LADDER).forEach(([id, rule]) => { cfg[id] = rule(cfg.difficulty || 5); });
  const listeners = [];
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* nada */ } };

  return {
    OPTIONS, PRESETS, INFO,
    get: k => cfg[k],
    all: () => ({ ...cfg }),
    set(k, v) {
      cfg[k] = v;
      if (k === 'difficulty') {
        Object.entries(LADDER).forEach(([id, rule]) => { cfg[id] = rule(v); });
      } else if (k in LADDER) {
        cfg.difficulty = difficultyFor(cfg);
      }
      if (k !== 'preset' && k !== 'speech') cfg.preset = null;
      store(); listeners.forEach(f => f(k));
    },
    apply(id) { const p = PRESETS.find(x => x.id === id); if (!p) return; cfg = { ...presetState(p), speech: cfg.speech }; store(); listeners.forEach(f => f('preset')); },
    onChange: f => listeners.push(f)
  };
})();

PCF.setup = (() => {
  const M = PCF.mgr;
  let api = null, root = null, visible = false;
  /* Destino del SEGUIR (factory F-26): 'manager' va al selector de
     siempre, 'pro' a la pantalla de ofertas de la Liga Promanager. */
  let dest = 'manager';

  /* Glifos de línea (24×24) de los modos y del nivel de información. */
  const svg = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  const GLYPH = {
    arcade: svg('<rect x="2.5" y="7" width="19" height="10.5" rx="5.2"/><path d="M8 10.2v4.6M5.7 12.5h4.6"/><circle cx="15.6" cy="11.2" r=".9" fill="currentColor"/><circle cx="18" cy="13.8" r=".9" fill="currentColor"/>'),
    entrenador: svg('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M7 8l3 3M10 8l-3 3"/><circle cx="16.5" cy="13" r="1.6"/><path d="M11.5 12.5c1.4-3 3.3-3.6 5-2.8M9 21l3-4 3 4"/>'),
    manager: svg('<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M8.5 7.5V5.8A1.8 1.8 0 0 1 10.3 4h3.4a1.8 1.8 0 0 1 1.8 1.8v1.7M3 13h18M10.5 13v1.6h3V13"/>'),
    presidente: svg('<path d="M3 9.5L12 4l9 5.5M5 9.5V19M9.7 9.5V19M14.3 9.5V19M19 9.5V19M3 19.5h18"/>'),
    total: svg('<path d="M3.5 8.5l4.2 3.6L12 5l4.3 7.1 4.2-3.6-1.7 9.5H5.2z"/><path d="M5.5 20.5h13"/>')
  };
  const INFO_GLYPH = {
    1: svg('<path d="M4 5.5h11a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2H9.5L6 17v-3H4z"/><path d="M10 8v.1M10 10.2v1.4"/><path d="M14 17.5h4.5a2 2 0 0 0 2-2V10"/>'),
    2: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.2M12 7.8v.1"/>'),
    3: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11.4v4.6"/><circle cx="12" cy="8" r=".4" fill="currentColor"/>'),
    4: svg('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>')
  };
  const infoIcon = level => INFO_GLYPH[level];
  const VOICE = svg('<path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.5 7.5 0 0 1 0 10.4"/>');

  function render() {
    if (!root) return;
    const { t, esc } = api;
    const c = M.all();
    const GROUPS = [
      { label: 'Ayudas automáticas', hint: 'Se apagan al subir la dificultad', ids: ['autoFinance', 'autoContracts', 'autoLineup', 'staffHired'] },
      { label: 'Responsabilidades y profundidad', hint: 'Se encienden al subir la dificultad', ids: ['aging', 'betweenSeasons', 'callUps'] },
      { label: 'Presentación', hint: 'No afectan a la dificultad', ids: ['awards', 'champion', 'euros', 'staffAnim'] },
    ];
    const byId = Object.fromEntries(M.OPTIONS.map(o => [o.id, o]));
    const cols = GROUPS.map(gr => ({ ...gr, opts: gr.ids.map(id => byId[id]).filter(Boolean) }));
    const descOf = o => t(o.desc) + (o.live ? '' : ' ' + t('Se guarda ya, pero aún no tiene efecto en esta temporada.'));
    root.innerHTML = `
      <div class="lp ps">
        <div class="lp__photo" aria-hidden="true"></div>
        <header class="ps__head" style="--i:0"><h1>${esc(t('Personalización del manager'))}</h1></header>

        <section class="ps__block" style="--i:1">
          <h2 class="ps__label">${esc(t('Opciones predefinidas'))}</h2>
          <div class="ps__presets">${M.PRESETS.map(p => `
            <button class="ps-preset${c.preset === p.id ? ' is-on' : ''}" style="--ac:${p.accent}" data-ps="preset:${p.id}" data-pdesc="${esc(t(p.desc))}" role="radio" aria-checked="${c.preset === p.id}">
              <span class="ps-preset__icon">${GLYPH[p.id]}</span>
              <span class="ps-preset__txt"><span class="ps-preset__label">${esc(t(p.label))}</span><span class="ps-preset__tag">${esc(t(p.tag))}</span></span>
              <span class="ps-preset__lvl" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i${i < p.difficulty ? ' class="on"' : ''}></i>`).join('')}</span>
            </button>`).join('')}
          </div>
        </section>

        <section class="ps__block" style="--i:2">
          <h2 class="ps__label">${esc(t('Opciones configurables'))}</h2>
          <div class="ps__opts">${cols.map(gr => `<div class="ps__col ps__group">
            <h3 class="ps__group-label">${esc(t(gr.label))}<small>${esc(t(gr.hint))}</small></h3>
            ${gr.opts.map(o => `
            <label class="ps-check" data-pdesc="${esc(descOf(o))}">
              <input type="checkbox" data-pset="${o.id}" ${c[o.id] ? 'checked' : ''}>
              <span class="ps-check__box" aria-hidden="true"></span>
              <span class="ps-check__text">${esc(t(o.label))}</span>
            </label>`).join('')}</div>`).join('')}
          </div>
          <div class="ps__diff" data-pdesc="${esc(t('La dificultad cambia la fuerza de tu equipo en los partidos y reconfigura las ayudas automáticas: a más dificultad, menos automatismos y más responsabilidades.'))}">
            <span class="ps__diff-label">${esc(t('Dificultad'))}</span>
            <button class="ps__step" data-ps="diff:-1" aria-label="${esc(t('Bajar'))}">−</button>
            <span class="ps__meter">${Array.from({ length: 10 }, (_, i) => `<button class="ps__seg${i < c.difficulty ? ' is-on' : ''}" style="--h:${120 - i * 13}" data-ps="diffset:${i + 1}" aria-label="${i + 1}"></button>`).join('')}</span>
            <button class="ps__step" data-ps="diff:1" aria-label="${esc(t('Subir'))}">+</button>
            <b class="ps__diff-num">${c.difficulty}</b>
          </div>
        </section>

        <section class="ps__block" style="--i:3">
          <h2 class="ps__label">${esc(t('Sistema de información personalizada'))}</h2>
          <div class="ps__info">${M.INFO.map(x => `
            <button class="ps-info${c.info === x.level ? ' is-on' : ''}" data-ps="info:${x.level}" data-pdesc="${esc(t(x.desc))}" role="radio" aria-checked="${c.info === x.level}">
              <span class="ps-info__ic">${infoIcon(x.level)}</span><span>${esc(t(x.label))}</span>
            </button>`).join('')}
            <button class="ps-info ps-info--voice${c.speech ? ' is-on' : ''}" data-ps="speech" data-pdesc="${esc(t('El juego lee en voz alta la noticia de cada partido, en el idioma elegido.'))}" aria-pressed="${!!c.speech}">
              <span class="ps-info__ic">${VOICE}</span><span>${esc(t('Mensajes hablados'))}</span>
            </button>
          </div>
        </section>

        <footer class="ps__foot" style="--i:4">
          <p class="ps__desc" aria-live="polite">${esc(t('Elige un modo predefinido o ajusta cada opción. Pasa el ratón por encima para ver qué hace.'))}</p>
          <div class="ps__buttons">
            ${api.L.hasSave() ? `<button class="ps-btn ps-btn--load" data-ps="load">${esc(t('Cargar liga'))}</button>` : ''}
            <button class="ps-btn ps-btn--back" data-ps="back">${esc(t('Volver'))}</button>
            <button class="ps-btn ps-btn--go" data-ps="go">${esc(t('SEGUIR'))}</button>
          </div>
        </footer>
      </div>`;
  }

  const defaultDesc = () => api.t('Elige un modo predefinido o ajusta cada opción. Pasa el ratón por encima para ver qué hace.');
  function setDesc(txt) { const el = root.querySelector('.ps__desc'); if (el) el.textContent = txt || defaultDesc(); }

  function act(cmd) {
    const [k, v] = cmd.split(':');
    const S = api.Sound;
    if (k === 'preset') { M.apply(v); S.click(); render(); return; }
    if (k === 'diff') { M.set('difficulty', Math.max(1, Math.min(10, M.get('difficulty') + Number(v)))); S.click(); render(); return; }
    if (k === 'diffset') { M.set('difficulty', Number(v)); S.click(); render(); return; }
    if (k === 'info') { M.set('info', Number(v)); S.click(); render(); return; }
    if (k === 'speech') { M.set('speech', !M.get('speech')); S.click(); render(); if (M.get('speech')) api.speak(api.t('Mensajes hablados')); return; }
    if (k === 'back') { S.click(); hide(); return; }
    if (k === 'load') {
      /* Carga multihueco: el diálogo de saveui elige la partida — los
         huecos propios y, si sobrevive, la partida anterior de la clave
         única pre-huecos. Al cargar se entra directo al despacho. */
      S.click();
      PCF.saveui.open({ mode: 'cargar', onDone: r => {
        if (r && r.action === 'loaded') { api.renderAll(); enterDesk(); }
      } });
      return;
    }
    if (k === 'go') { S.click(); PCF.teamsel.show(dest === 'pro' ? 'pro' : undefined); hide(); }
  }

  function animate(kind, done) {
    if (!api.SET.get('transitions')) { done && done(); return; }
    root.classList.remove('is-entering', 'is-leaving');
    void root.offsetWidth;
    root.classList.add(kind);
    api.Sound.swoosh();
    let fin = false;
    const finish = () => { if (fin) return; fin = true; root.classList.remove(kind); done && done(); };
    root.addEventListener('animationend', function h(e) { if (e.target !== root) return; root.removeEventListener('animationend', h); finish(); });
    setTimeout(finish, api.transitionMs() + 250);
  }

  function show(mode) {
    visible = true;
    dest = mode === 'pro' ? 'pro' : 'manager';
    root.hidden = false;
    render();
    root.scrollTop = 0;
    animate('is-entering');
  }
  function hide() {
    visible = false;
    animate('is-leaving', () => { root.hidden = true; });
  }
  /* SEGUIR: debajo se cambia la pantalla de inicio por el despacho y esta se retira. */
  function enterDesk() {
    PCF.launcher.hide(true);
    hide();
  }

  function mount(a) {
    api = a;
    root = document.createElement('section');
    root.className = 'launcher setup';
    root.id = 'setup';
    root.hidden = true;
    document.body.insertBefore(root, document.getElementById('modal'));
    /* Mantener pulsado − o + repite el paso (con una pequeña espera inicial). */
    let hold = null, skipClick = false, skipTimer = 0;
    const stopHold = () => {
      if (!hold) return;
      clearTimeout(hold.start); clearInterval(hold.rep); hold = null;
      clearTimeout(skipTimer); skipTimer = setTimeout(() => { skipClick = false; }, 350);
    };
    root.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const el = e.target.closest('[data-ps^="diff:"]');
      if (!el) return;
      const step = Number(el.dataset.ps.split(':')[1]);
      stopHold();
      skipClick = true; // el click que sigue al soltar ya está contado
      act(el.dataset.ps);
      const h = hold = {};
      h.start = setTimeout(() => {
        h.rep = setInterval(() => {
          const v = M.get('difficulty');
          if ((step < 0 && v <= 1) || (step > 0 && v >= 10)) { stopHold(); return; }
          act('diff:' + step);
        }, 90);
      }, 380);
    });
    ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, stopHold));
    window.addEventListener('blur', stopHold);
    root.addEventListener('click', e => {
      const el = e.target.closest('[data-ps]');
      if (!el) return;
      if (skipClick && el.dataset.ps.startsWith('diff:')) { skipClick = false; return; }
      act(el.dataset.ps);
    });
    root.addEventListener('change', e => {
      const k = e.target.dataset.pset;
      if (!k) return;
      M.set(k, e.target.checked);
      api.Sound.click();
      root.querySelectorAll('.ps-preset').forEach(b => b.classList.remove('is-on'));
      /* Sincronizacion inversa visible: la casilla movio el nivel en el modelo;
         repintar SOLO el medidor (no tocar el foco de la casilla). */
      const d = M.get('difficulty');
      root.querySelectorAll('.ps__seg').forEach((seg, i) => seg.classList.toggle('is-on', i < d));
      const num = root.querySelector('.ps__diff-num');
      if (num) num.textContent = d;
    });
    let last = null;
    const onPoint = e => {
      const el = e.target.closest && e.target.closest('[data-pdesc]');
      if (el === last) return;
      last = el;
      setDesc(el ? el.dataset.pdesc : '');
      if (el) api.Sound.hover();
    };
    root.addEventListener('mouseover', onPoint);
    root.addEventListener('focusin', onPoint);
    document.addEventListener('keydown', e => {
      if (!visible || !document.getElementById('modal').hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); act('back'); }
    });
  }

  return { mount, render, show, hide, get visible() { return visible; } };
})();
