/* =========================================================================
   PC FÚTBOL 7 · REMAKE — INTERFAZ
   Escalado del escritorio, cabecera, tira de empleados, ventanas, partido
   en directo, opciones y transiciones. Todos los textos pasan por t().
   ========================================================================= */
(() => {
  'use strict';

  const D = PCF.DATA, L = PCF.league, G = PCF.gfx, I = PCF.i18n;
  const t = I.t, tData = I.tData;
  const U = D.userTeam;
  const STAGE_W = 1440, STAGE_H = 900;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const S = () => L.state;
  const clamp = L.clamp;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => I.number(n);

  /* Moneda central: la simulacion corre en millones de pesetas (escala
     historica del motor). La opcion 'euros' CONVIERTE con la tasa real
     (166.386 pts por euro) — decision del usuario: conversion de verdad,
     como cuando Espana cambio de moneda; lo mismo valdra para cualquier
     moneda de origen cuando el motor las maneje. */
  const PTA_EURO = 166.386;
  const useEuros = () => !!(PCF.mgr && PCF.mgr.get('euros'));
  const eraK = () => (PCF.moneyEraK ? PCF.moneyEraK() : 1);
  const fmtMoney = n => { const v = n * eraK(); return useEuros() ? I.number(Math.round(v / PTA_EURO * 10) / 10) : fmt(Math.round(v)); };
  const unitM = () => useEuros() ? 'M €' : 'M pts';
  const mMoney = n => `${fmtMoney(n)} ${unitM()}`;
  const unitW = () => useEuros() ? t('euros') : t('pesetas');
  /* precios de entrada, en unidades (no millones) */
  const fmtTicket = n => { const v = n * eraK(); return useEuros() ? I.number(Math.round(v / PTA_EURO)) + ' €' : fmt(Math.round(v)) + ' pts'; };
  /* Número con hasta un decimal (seca el ,0 cuando es entero): los sueldos y
     las primas viven en décimas de millón e I.number redondea a entero. */
  const numDec1 = n => {
    const loc = ((I.LANGS.find(l => l.code === I.lang)) || I.LANGS[0]).locale;
    try { return new Intl.NumberFormat(loc, { minimumFractionDigits: 0, maximumFractionDigits: 1, useGrouping: 'always' }).format(n); }
    catch (e) { return String(Math.round(n * 10) / 10); }
  };

  const Sound = PCF.audio.fx;
  const SET = PCF.settings;

  const POS = { POR: 'Portero', DEF: 'Defensa', MED: 'Centrocampista', DEL: 'Delantero' };
  const POS_SHORT = { POR: 'POR', DEF: 'DEF', MED: 'MED', DEL: 'DEL' };
  const PRESS = ['Muy baja', 'Baja', 'Media ', 'Alta', 'Asfixiante'];
  const MENT = ['Muy defensiva', 'Defensiva', 'Equilibrada', 'Ofensiva', 'Muy ofensiva'];
  const STYLES = ['Contraataque', 'Equilibrado', 'Toque'];
  const LINK_LABEL = { fichar: 'Fichar', tacticas: 'Tácticas', plantilla: 'Plantilla', caja: 'Caja', rival: 'Ver rival', estadio: 'Estadio', filial: 'Filial' };
  const SPEEDS = { 'muy-lenta': 1600, lenta: 1100, normal: 700, rapida: 400 };
  const defaultTip = () => (D.season === '1999/2000' ? t('Temporada 1999/2000. Elige una opción o pasa el ratón por encima de tu cuerpo técnico.') : `Temporada ${D.season}. Elige una opción o pasa el ratón por encima de tu cuerpo técnico.`);

  /* ---------------------------------------------------------------------
     ESCALADO: el escritorio se diseña a 1440×900 y se ajusta a la ventana
     con escala uniforme. El launcher compone panorámico fluido (diseño en
     docs/PANORAMICA.md): en ventanas más anchas que el marco 16:10 su ancho
     de diseño crece con la proporción real (--lp-w = 900·aspect, suelo
     1440) y las zonas interiores se anclan a los bordes reales. NADA se
     estira — esa es la lección de la prueba revertida de 2026-12-09: las
     tarjetas, el centro y los raíles conservan su medida de diseño al
     píxel; solo cambia el ancho del lienzo. El alto de diseño no cambia
     (900) y --scale tampoco: las dos razones coinciden al adaptar el ancho.
  --------------------------------------------------------------------- */
  const FLUID = window.matchMedia('(max-width: 760px), (max-aspect-ratio: 3/4)');
  function fitStage() {
    const s = FLUID.matches ? 1 : Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H);
    /* Panorámica revertida por decisión del usuario (2026-12-11): «en
       ningún sitio». --lp-w queda clavado al ancho de diseño para que
       todo el layout que lo consume calcule el marco fijo de siempre —
       reversión de comportamiento sin romper el anclaje interno. */
    const lpw = STAGE_W;
    document.documentElement.style.setProperty('--scale', s.toFixed(4));
    document.documentElement.style.setProperty('--lp-w', lpw.toFixed(1) + 'px');
  }

  /* ---------------------------------------------------------------------
     AYUDANTES DE PRESENTACIÓN
  --------------------------------------------------------------------- */
  const dateHtml = i => I.dateLong(L.eventAt(i).date);
  const coachOf = tm => (tm.id === U ? D.userManager : tm.coach || (tm.country ? t(tm.country) : '') || tm.league || '');
  const roleOf = tm => t(tm.id === U ? 'Mánager' : tm.coach ? 'Entrenador' : tm.country ? 'País' : 'Categoría');
  const compOf = i => L.COMPS[L.eventAt(i).comp];
  /* Los nombres y siglas de competición vienen del pack de datos («La Liga»)
     o del data.js genérico («Copa del Rey»): son datos, no interfaz — tData
     traduce los genéricos con fila en T y no anota deuda con los propios. */
  const compName = c => tData(c.name);
  const compShort = c => tData(c.short);
  const levelBars = (n, max = 5) =>
    `<span class="level" aria-label="${esc(t('Nivel {n} de {m}', { n, m: max }))}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const outcomeLetter = o => t({ V: 'V', E: 'E', D: 'D' }[o]);
  const streak = last => last.length
    ? `<span class="streak">${last.map(r => `<i class="st st--${r}">${outcomeLetter(r)}</i>`).join('')}</span>`
    : '<span class="muted">—</span>';
  const meter = v => `<span class="meter"><span class="bar"><i style="--v:${v}%"></i></span><b>${v}%</b></span>`;
  const card = (k, v, sub = '') =>
    `<div class="card"><div class="card__k">${k}</div><div class="card__v">${v}</div>${sub ? `<div class="card__s">${sub}</div>` : ''}</div>`;
  const userResult = i => S().played[i] || null;
  const prevVisible = i => { for (let k = i - 1; k >= 0; k--) if (L.visible(k)) return k; return -1; };
  const nextVisible = i => { for (let k = i + 1; k < L.EVENTS.length; k++) if (L.visible(k)) return k; return -1; };
  const scoreTxt = r => `${r.hg} - ${r.ag}${r.pens ? ` (${t('pen.')} ${r.pens[0]}-${r.pens[1]})` : ''}`;
  const PENDING = { id: 'TBD', name: 'Por sortear', short: '?', colors: ['#334155', '#64748b'], pattern: 'solid' };

  /* Etiqueta de un partido: "Jornada 5" o "Octavos · ida", traducida. */
  function fxLabel(fx) {
    if (!fx) return '';
    if (fx.comp === 'liga') return t('Jornada {n}', { n: fx.round + 1 });
    const r = t(fx.roundName);
    return fx.legs > 1 ? `${r} · ${t(fx.leg === 0 ? 'ida' : 'vuelta')}` : r;
  }
  const roundLabelOf = i => { const e = L.eventAt(i); return t(L.COMPS[e.comp].rounds[e.round].name); };
  const fName = f => f.replace('Rombo', t('Rombo'));
  const textOf = item => (item.key ? t(item.key, item.params) : item.text || '');

  function tip(text) {
    if (PCF.mgr.get('info') >= 4) text = ''; // información mínima: sin ayudas
    $('#ticker').textContent = text || defaultTip();
  }

  /* Mensajes hablados: lee un texto con la voz del navegador en el idioma del juego. */
  function speak(text) {
    if (!PCF.mgr.get('speech') || !window.speechSynthesis || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = (I.LANGS.find(l => l.code === I.lang) || I.LANGS[0]).locale;
      u.volume = SET.get('sfx') ? Math.max(.2, SET.get('sfxVol') / 100) : .6;
      speechSynthesis.speak(u);
    } catch (e) { /* sin voz en este navegador */ }
  }

  /* Opciones de presentación de la personalización: empleados animados e información. */
  function applyMgr() {
    const root = document.documentElement;
    root.classList.toggle('staff-anim', !!PCF.mgr.get('staffAnim'));
    root.dataset.info = PCF.mgr.get('info');
  }

  let toastTimer = null;
  function toast(msg, ok = true) {
    const el = $('#toast');
    $('.toast__text', el).textContent = msg;
    el.classList.toggle('toast--error', !ok);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* Textos fijos del HTML: data-i18n (contenido) y data-i18n-tip (ayuda). */
  function translateStatic() {
    document.documentElement.lang = I.lang;
    document.title = t('PC Fútbol 7 · Menú principal (remake 1999/2000)');
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-tip]').forEach(el => { el.dataset.tip = t(el.dataset.i18nTip); });
    $$('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
  }

  /* ---------------------------------------------------------------------
     ESCRITORIO PRINCIPAL
  --------------------------------------------------------------------- */
  function fillTeam(side, tm) {
    $(`#crest-${side}`).innerHTML = G.crest(tm);
    $(`#${side}-name`).textContent = tm.id === 'TBD' ? t('Por sortear') : tm.name;
    $(`#${side}-coach`).textContent = tm.id === 'TBD' ? t('Pendiente') : coachOf(tm);
    $(`#${side}-role`).textContent = tm.id === 'TBD' ? t('Sorteo') : roleOf(tm);
    $(`#${side}-team`).classList.toggle('is-user', tm.id === U);
  }

  let trophyComp = null;
  function setTrophy(comp) {
    if (comp === trophyComp) return;
    trophyComp = comp;
    const img = $('#trophy-img');
    img.classList.add('is-changing');
    setTimeout(() => {
      img.src = L.COMPS[comp].trophy;
      img.alt = t('Trofeo: {comp}', { comp: compName(L.COMPS[comp]) });
      img.dataset.comp = comp;
      img.classList.remove('is-changing');
    }, img.getAttribute('src') ? 180 : 0);
  }

  function renderHeader() {
    const s = S();
    const i = s.view;
    const e = L.eventAt(i);
    const comp = L.COMPS[e.comp];
    const fx = L.fixtureAt(i);
    if (fx) { fillTeam('home', L.team(fx.h)); fillTeam('away', L.team(fx.a)); }
    else { fillTeam('home', L.team(U)); fillTeam('away', PENDING); }
    $('#date-display').innerHTML = dateHtml(i);

    const compBtn = $('#comp-display');
    compBtn.textContent = compName(comp);
    compBtn.dataset.open = e.comp === 'liga' ? 'clasificacion' : 'competicion';
    compBtn.dataset.arg = e.comp;
    compBtn.dataset.tip = e.comp === 'liga' ? t('Clasificación de Primera División') : t('Tu camino en la {comp}', { comp: compName(comp) });
    $('.capsules').dataset.comp = e.comp;
    $('#week-display').textContent = e.comp === 'liga' ? t('Semana {n}', { n: e.week + 1 }) : (fx ? fxLabel(fx) : roundLabelOf(i));
    setTrophy(e.comp);

    const preview = !L.over && i !== s.ev;
    $('.datebar').classList.toggle('is-preview', preview);
    $('[data-action="prev-week"]').disabled = prevVisible(i) < 0;
    $('[data-action="next-week"]').disabled = nextVisible(i) < 0;

    const played = userResult(i);
    const label = fx ? fxLabel(fx) : roundLabelOf(i);
    let cap;
    if (played) cap = `${label} · ${scoreTxt(played)}`;
    else if (L.over) cap = t('Temporada finalizada');
    else if (preview) cap = `${t('Vista previa')} · ${label}`;
    else if (i === 0) cap = t('Primer partido');
    else cap = `${label} · ${t(fx.neutral ? 'campo neutral' : fx.h === U ? 'en casa' : 'fuera')}`;
    $('#caption-top').textContent = cap;
  }

  function renderInfo() {
    const s = S();
    $('#caption-tactic').textContent = fName(s.formation);
    const ready = s.xi.length === 11 && s.xi.every(id => { const p = L.player(id); return p && !p.injured && !p.suspended; });
    const xiStatus = $('#xi-status');
    xiStatus.textContent = t(ready ? 'Once listo' : 'Revisa el once');
    xiStatus.classList.toggle('is-warn', !ready);
    $('#money-head').textContent = `${fmtMoney(s.money)} ${unitM()}`;
    $('#budget-head').textContent = `${mMoney(s.budget)} ${t('para fichar')}`;
    $('#position-head').textContent = s.results.length ? t('{n}º en Liga', { n: L.positionOf(U) }) : (D.leagueName || t('1ª División'));
    $('#money-display').textContent = `${t('Caja')}: ${fmtMoney(s.money)} ${unitM()}`;
    $('#caption-club').textContent = t('{stadium} · {n} plazas', { stadium: L.team(U).stadium, n: fmt(s.capacity) });

    const badge = $('#news-badge');
    badge.hidden = !s.unread;
    badge.textContent = s.unread;

    const play = $('#btn-play');
    if (L.over) {
      play.dataset.tip = t('Temporada terminada: consulta la clasificación final o empieza otra.');
      $('#play-meta').textContent = t('Fin de temporada');
    } else {
      const fx = L.fixtureAt(s.ev);
      const comp = compOf(s.ev);
      const rival = L.team(fx.h === U ? fx.a : fx.h);
      play.dataset.tip = `${t('¡Seguir!')} ${compName(comp)} · ${fxLabel(fx)}: ${L.team(fx.h).name} - ${L.team(fx.a).name}`;
      $('#play-meta').textContent = `${compShort(comp)} · ${rival.short}`;
      play.dataset.comp = fx.comp;
    }
  }

  /* Cantera del club: juveniles del payload de arranque que aún no han subido.
     Vienen ordenados por potencial oculto (el mejor primero). */
  const youthList = () => {
    const s = S();
    const pool = L.youthPool ? L.youthPool() : (D.youth || []);
    return pool.filter(y => !s.squad.some(p => p.id === 'y' + y.id));
  };

  function staffReport(e) {
    const s = S();
    const fx = L.fixtureAt(Math.min(s.ev, L.EVENTS.length - 1)) || L.fixtureAt(0);
    const rival = L.team(fx.h === U ? fx.a : fx.h);
    const injured = s.squad.filter(p => p.injured);
    const xi = s.xi.map(L.player).filter(Boolean);
    const avg = k => Math.round(xi.reduce((a, p) => a + p[k], 0) / Math.max(1, xi.length));
    const money = mMoney(s.money), budget = mMoney(s.budget);

    switch (e.id) {
      case 'secretario':
        return s.results.length === 0
          ? { short: t('Hola, me vo...'), quote: t('Hola, me voy a cerrar los últimos flecos del mercado. Tienes {n} millones para fichar.', { n: budget }) }
          : { short: `${mMoney(s.budget)} ${t('libres')}`, quote: t('Quedan {n} millones en el presupuesto de fichajes y {k} jugadores en la agenda.', { n: fmtMoney(s.budget), k: L.visibleTransfers().length - s.signed.length }) };
      case 'segundo':
        return { short: t('{f} listo', { f: fName(s.formation) }), quote: t('El once tiene una media de {n}. Con el {f} estamos bien plantados.', { n: avg('med'), f: fName(s.formation) }) };
      case 'medico':
        return injured.length
          ? { short: t(injured.length > 1 ? '{n} lesionados' : '1 lesionado', { n: injured.length }), alert: true,
              quote: t('En la enfermería: {list}.', { list: injured.map(p => `${p.short} (${t('{n} sem.', { n: p.injured })})`).join(', ') }) }
          : { short: t('0 lesionados'), quote: t('Toda la plantilla está disponible para el próximo partido.') };
      case 'financiero':
        return s.money < 300
          ? { short: `${t('Caja')} ${money}`, alert: true, quote: t('Atención: solo quedan {n} millones en caja. Hay que controlar el gasto.', { n: fmtMoney(s.money) }) }
          : { short: `${t('Caja')} ${money}`, quote: t('Tenemos {n} millones de {u} en caja. Las nóminas cuestan {w} por jornada.', { n: fmtMoney(s.money), w: mMoney(L.weeklyWages()), u: unitW() }) };
      case 'ojeador': {
        const verdict = t(rival.strength >= 84 ? 'es de los fuertes, mucho cuidado' : rival.strength >= 77 ? 'equipo serio, partido igualado' : 'les podemos ganar si salimos concentrados');
        return { short: t('Informe: {team}', { team: rival.short }), quote: t('He visto al {team} ({coach}): {verdict}.', { team: rival.name, coach: coachOf(rival), verdict }) };
      }
      case 'preparador': {
        const f = avg('form');
        return f < 85
          ? { short: t('Forma {n}%', { n: f }), alert: true, quote: t('El equipo está cansado ({n}%). Baja la presión o rota jugadores.', { n: f }) }
          : { short: t('Forma {n}%', { n: f }), quote: t('El tono físico del once está al {n}%. Sin riesgo de sobrecargas.', { n: f }) };
      }
      case 'director':
        return { short: s.signed.length ? t(s.signed.length > 1 ? '{n} fichajes' : '1 fichaje', { n: s.signed.length }) : t('Mercado abierto'),
          quote: t('Seguimos atentos al mercado por si surge una oportunidad de reforzar la plantilla.') };
      case 'instalaciones':
        return { short: t('{n} plazas', { n: fmt(s.capacity) }), quote: t('El {stadium} tiene {n} localidades y el césped está en perfecto estado.', { stadium: L.team(U).stadium, n: fmt(s.capacity) }) };
      case 'cantera': {
        const pearls = youthList();
        if (!pearls.length) {
          return { short: t('Filial sin perlas'), quote: t('Este año el filial no me quita el sueño. Seguimos peinando los campos de la ciudad por si aparece un talento.') };
        }
        const best = pearls[0];
        return {
          short: t(pearls.length > 1 ? '{n} perlas en el filial' : '1 perla en el filial', { n: pearls.length }),
          quote: t('Tenemos {n} juveniles a las puertas. {name} es diferente: con {age} años ya pide minutos a gritos.', { n: pearls.length, name: best.name, age: best.age })
        };
      }
      default:
        return { short: t('Cantera activa'), quote: t('Dos juveniles del filial están listos por si necesitas completar la convocatoria.') };
    }
  }

  /* La persona real que ocupa cada puesto del club (sistema de empleados):
     fusiona al empleado generado con lo presentacional del rol de data.js
     para retratos y etiquetas. null si el puesto está vacante. */
  function staffPerson(roleId) {
    const base = D.staff.find(e => e.id === roleId);
    if (!base) return null;
    const emp = window.STAFF && S().staff2 ? S().staff2[roleId] : null;
    if (!emp) return { ...base, vacant: true, name: t('Vacante') };
    return { ...base, ...{}, name: emp.name, look: emp.look || base.look, photo: null, emp };
  }

  function renderStaff() {
    const s = S();
    $('#staff-strip').innerHTML = D.staff.map(e => {
      const r = staffReport(e);
      const person = staffPerson(e.id);
      const lvl5 = person.emp ? Math.round(person.emp.level / 2) : 0;
      return `<button class="staff-card${r.alert ? ' is-alert' : ''}${person.vacant ? ' is-vacant' : ''}" data-staff="${e.id}"
          data-tip="${esc(`${t(e.role)} (${person.name}): ${r.quote}`)}" data-speech="${esc(r.short)}">
        <span class="staff-card__portrait">${G.portrait(person, true)}
          <span class="staff-card__role">${esc(t(e.tag))}</span>
          ${r.alert ? `<span class="staff-card__alert" aria-label="${esc(t('Aviso'))}"></span>` : ''}
          <span class="staff-card__bubble">${esc(r.short)}</span>
        </span>
        <span class="staff-card__bar"><span class="staff-card__name">${esc(person.name)}</span>${levelBars(lvl5)}</span>
      </button>`;
    }).join('');
    $('#caption-speech').textContent = staffReport(D.staff[0]).short;
  }

  function renderAll() {
    renderHeader();
    renderInfo();
    renderStaff();
  }

  /* ---------------------------------------------------------------------
     VENTANAS
  --------------------------------------------------------------------- */
  let current = null, currentArg = null, lastFocus = null;
  /* Pantallas propias (no modales): clasificacion y resultados ocupan el
     escritorio entero como en el PCF original — la capa #screen cubre el
     desk y los modales de verdad (fichas, copas) siguen abriendose encima. */
  const SCREEN_VIEWS = { clasificacion: 1, resultados: 1, tacticas: 1, tiradores: 1, alineacion: 1, entrenamiento: 1, lesionados: 1, estadisticas: 1, seguros: 1, calificacion: 1 };
  let screenName = null, screenArg = null, screenReturn = null, screenLeaving = null;
  let resultsView = null, selSlot = null, matchTimer = null, optTab = 'pantalla', tkKind = 'pen';
  let tacMode = 'pizarra', advTab = 'general', advSlot = 1, advBall = { x: 32, y: 46 };

  function matchList(list) {
    return `<div class="fixtures">${list.map(m => {
      const H = L.team(m.h), A = L.team(m.a);
      const user = m.h === U || m.a === U;
      return `<div class="fixture-row${user ? ' is-user' : ''}">
        <span class="fixture-row__team">${esc(H.name)}${G.crest(H, 'mini-crest')}</span>
        <span class="fixture-row__score">${m.hg != null ? `${m.hg} - ${m.ag}` : 'vs'}</span>
        <span class="fixture-row__team fixture-row__team--away">${G.crest(A, 'mini-crest')}${esc(A.name)}</span>
      </div>`;
    }).join('')}</div>`;
  }

  function scoreboard(H, A, score, clock) {
    const side = tm => `<div class="match__team">${G.crest(tm)}<span>${esc(tm.name)}</span><small>${esc(coachOf(tm))}</small></div>`;
    return `<div class="match__board">${side(H)}
      <div class="match__center"><div class="match__score" id="m-score">${score}</div><div class="match__clock" id="m-clock">${clock}</div></div>
      ${side(A)}</div>`;
  }

  /* Selector de sistemas al estilo PCF7: rejilla de minicampos clicables,
     uno por formación registrada en D.formations, con los once puntos por
     coordenada y el portero diferenciado en oro. El sistema activo se
     resalta en oro. Mismo camino de siempre: data-action="formation" →
     L.setFormation, sin estado duplicado. */
  /* Kit del club usuario pintado en las chapas del campo: colores y patron
     reales del equipo (solid/stripes/half/band), no un rojiblanco fijo para
     todos. El portero va de amarillo como en el PCF. La tinta del numero se
     elige por luminancia para que se lea siempre. Devuelve vars CSS inline. */
  const kitVars = (gk) => {
    if (gk) return '--kit-bg:linear-gradient(180deg,#fde047,#eab308);--kit-ink:#142030;--kit-glow:0 1px 2px rgba(255,255,255,.45)';
    const tm = (L.team && L.team(U)) || {};
    const c = tm.colors || ['#1e3a8a', '#f8fafc'];
    const c1 = c[0] || '#1e3a8a', c2 = c[1] || c1;
    const pat = tm.pattern || 'solid';
    const bg = pat === 'stripes'
      ? `repeating-linear-gradient(90deg,${c1} 0 6px,${c2} 6px 12px)`
      : pat === 'half'
        ? `linear-gradient(90deg,${c1} 0 50%,${c2} 50% 100%)`
        : pat === 'band'
          ? `linear-gradient(180deg,${c1} 0 32%,${c2} 32% 68%,${c1} 68% 100%)`
          : `linear-gradient(180deg,${c1},${c1})`;
    const lum = hex => {
      const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0;
      return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    };
    const media = pat === 'solid' ? lum(c1) : (lum(c1) + lum(c2)) / 2;
    const claro = media > 0.52;
    const ink = claro ? '#101828' : '#f8fafc';
    const glow = claro ? '0 1px 2px rgba(255,255,255,.45)' : '0 1px 2px rgba(0,0,0,.65)';
    return `--kit-bg:${bg};--kit-ink:${ink};--kit-glow:${glow}`;
  };

  /* Qué es cada sistema, en una línea honesta: describe la forma real de las
     coordenadas y su lectura táctica, sin texto de relleno — si cambia una
     formación, su explicación debe seguir siendo verdad o cambiar con ella. */
  const FORMATION_INFO = {
    '4-4-2 Rombo': 'Mediocentro en rombo con media punta tras los delanteros. Muy fuerte por dentro; la amplitud depende de los laterales.',
    '4-4-2': 'El sistema más equilibrado: dos líneas de cuatro y dos puntas. Amplitud natural por las bandas.',
    '4-3-3': 'Tres centrocampistas de apoyo y extremos abiertos junto al nueve. Estira el campo y domina por dentro.',
    '3-5-2': 'Tres centrales y carrileros largos como única amplitud. Mediocampo poblado detrás de dos delanteros.',
    '3-2-4-1': 'Tres centrales, doble pivote y cuatro mediapuntas tras el nueve. Dominio total entre líneas; las bandas en defensa son cosa de los centrales.',
    '5-3-2': 'Cinco defensas con carrileros. Bloque bajo y sólido para salir a la contra con dos puntas.',
    '3-4-3': 'Tres centrales, cuatro medios en línea y tres atacantes. Mucho peso ofensivo en tres cuartos.',
    '5-4-1': 'El sistema más cerrado: cinco defensas, cuatro medios y un solo delantero para aguantar el resultado.',
    '4-2-4': 'Cuatro delanteros con solo dos medios de enlace. Muchísimo poder de fuego a costa del centro del campo.',
    '5-2-3': 'Cinco defensas y tres atacantes con extremos. Bloque bajo que sale con velocidad por las bandas.',
    '4-5-1': 'Cinco centrocampistas alrededor de un único delantero. Control del centro y paciencia para llegar.',
    '3-3-3-1': 'Tres centrales y dos líneas de tres en el centro con un media punta tras el nueve.',
  };
  const formationButtons = () => `<div class="fgrid">${Object.keys(D.formations)
    .map(f => {
      const on = f === S().formation;
      return `<button type="button" class="fmini${on ? ' is-on' : ''}" data-action="formation" data-arg="${esc(f)}" aria-pressed="${on}" title="${esc(fName(f))}">
        ${G.miniPitch(D.formations[f])}<span class="fmini__name">${esc(fName(f))}</span>
        ${FORMATION_INFO[f] ? `<span class="fmini__desc">${t(FORMATION_INFO[f])}</span>` : ''}
      </button>`;
    }).join('')}</div>`;

  /* ---------------------------------------------------------------------
     TÁCTICA AVANZADA
     Editor visual por fases: las flechas verdes son desplazamientos del slot
     base. El modelo vive en league.js y sus multiplicadores entran en la
     simulación; aquí solo se presenta y se edita.
  --------------------------------------------------------------------- */
  const ADV_TABS = [
    ['general', 'General'],
    ['attack', 'Ataque'],
    ['defense', 'Defensa::fase'],
    ['ball', 'Seguimiento del balón'],
    ['position', 'Seguimiento por posición'],
    ['simulation', 'Simulación de jugada']
  ];
  const ADV_MARKS = ['Zonal', 'Apoyo', 'Individual'];
  const ADV_FOCUS = ['Por dentro', 'Mixto', 'Bandas'];
  const advAutoMark = pos => (pos === 'DEL' ? 0 : 1);
  const advRunOf = (av, phase, i) => {
    const bag = (av.runs || {})[phase] || {};
    return bag[i] || bag[String(i)] || null;
  };
  const advTargetOf = (sl, run) => ({
    x: clamp(sl.x + ((run && run.dx) || 0), 4, 96),
    y: clamp(sl.y + ((run && run.dy) || 0), 5, 95)
  });
  const advSelectedInfo = slots => {
    if (!slots.length) return { i: 0, sl: null, p: null };
    if (advSlot == null || advSlot < 0 || advSlot >= slots.length) {
      advSlot = Math.max(0, slots.findIndex(sl => sl.pos !== 'POR'));
    }
    const sl = slots[advSlot];
    return { i: advSlot, sl, p: sl ? L.player(S().xi[advSlot]) : null };
  };

  function advArrowSvg(slots, mode, av) {
    const rows = slots.map((sl, i) => {
      let run = null;
      if (mode === 'attack' || mode === 'defense') run = advRunOf(av, mode, i);
      else if (mode === 'ball' && sl.pos !== 'POR') {
        const intensity = clamp(Number(av.ball[sl.pos] ?? 1), 0, 3) / 3;
        run = {
          dx: (advBall.x - sl.x) * 0.20 * intensity,
          dy: (advBall.y - sl.y) * 0.11 * intensity
        };
      }

      if (!run || (Math.abs(run.dx) < 1 && Math.abs(run.dy) < 1)) return '';
      const to = advTargetOf(sl, run);
      const sel = i === advSlot;
      return `<line class="adv-arrow${sel ? ' is-selected' : ''}" x1="${sl.x}" y1="${sl.y}" x2="${to.x}" y2="${to.y}" marker-end="url(#${sel ? 'adv-head-sel' : 'adv-head'})"/>`;
    }).join('');
    return `<svg class="adv-arrows" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><marker id="adv-head" markerWidth="5.5" markerHeight="5.5" refX="4.7" refY="2.75" orient="auto" markerUnits="strokeWidth">
        <path class="adv-head-path" d="M0,0 L5.5,2.75 L0,5.5 Z"></path>
      </marker><marker id="adv-head-sel" markerWidth="5.5" markerHeight="5.5" refX="4.7" refY="2.75" orient="auto" markerUnits="strokeWidth">
        <path class="adv-head-sel-path" d="M0,0 L5.5,2.75 L0,5.5 Z"></path>
      </marker></defs>${rows}
    </svg>`;
  }

  function advGhostSlots(slots, av) {
    return slots.map(sl => {
      const x = clamp(50 + (sl.x - 50) * (1 + av.width * 0.07), 5, 95);
      const y = clamp(sl.y - av.line * 2.2 + (sl.y - 50) * av.compact * 0.018, 6, 94);
      return `<span class="adv-ghost adv-ghost--${sl.pos.toLowerCase()}" style="left:${x}%;top:${y}%"></span>`;
    }).join('');
  }

  function advSlotsHtml(s, slots, mode, av) {
    return slots.map((sl, i) => {
      const p = L.player(s.xi[i]);
      const mk = av.marking[i] != null ? Number(av.marking[i]) : advAutoMark(sl.pos);
      const fixed = sl.pos === 'POR';
      return `<button type="button" class="slot adv-slot${fixed ? ' slot--gk adv-slot--fixed' : ''}${i === advSlot ? ' is-selected' : ''}${mode === 'position' ? ` adv-slot--m${mk}` : ''}"
          style="left:${sl.x}%;top:${sl.y}%" ${fixed ? `aria-disabled="true" title="${esc(t('El portero mantiene su posición en este modelo'))}"` : `data-action="adv-slot" data-arg="${i}"`}>
        <span class="slot__shirt" style="${kitVars(p && p.pos === 'POR')}">${p ? p.num : '?'}</span><span class="slot__name">${p ? esc(p.short) : t('Vacío')}</span></button>`;
    }).join('');
  }

  const advRange = (key, label, min, max, val, left, right) => `<div class="field adv-field">
    <label>${t(label)} <b id="out-adv-${key}">${val}</b></label>
    <input type="range" min="${min}" max="${max}" step="1" value="${val}" data-bind="adv-${key}">
    <div class="adv-scale"><span>${t(left)}</span><span>${t(right)}</span></div>
  </div>`;

  function advReportHtml(rep, av) {
    const pct = x => `${x >= 1 ? '+' : ''}${Math.round((x - 1) * 100)}%`;
    const wearPct = Math.round(rep.wear / 1.3 * 100);
    let advice;
    if (rep.chaos > 0.10) advice = t('Hay flechas demasiado largas o contradictorias: el equipo se estira y pierde cohesión.');
    else if (rep.wear > 0.72) advice = t('El plan es exigente físicamente. Conviene rotar o bajar una marcha el seguimiento.');
    else if (!rep.configured.attack && !rep.configured.defense) advice = t('Sin flechas personalizadas el equipo mantiene su dibujo base. Toca un jugador y después el campo para trazar una salida.');
    else advice = t('Plan coherente: las flechas acompañan la idea sin romper la estructura.');
    return `<div class="adv-report">
      <h4>${t('Informe del segundo')}</h4>
      <div class="adv-report__grid">
        <div><span>${t('Ataque')}</span><b class="${rep.atkMul >= 1 ? 'pos' : 'neg'}">${pct(rep.atkMul)}</b></div>
        <div><span>${t('Goles encajados')}</span><b class="${rep.concedeMul <= 1 ? 'pos' : 'neg'}">${pct(rep.concedeMul)}</b></div>
        <div><span>${t('Cohesión')}</span><b>${rep.cohesion}%</b></div>
        <div><span>${t('Desgaste')}</span><b class="${rep.wear > 0.72 ? 'neg' : rep.wear > 0.3 ? 'warn' : 'pos'}">${wearPct}%</b></div>
      </div>
      <div class="adv-meter"><i style="width:${wearPct}%"></i></div>
      <p>${advice}</p>
      <small>${t('Flechas de ataque')}: ${rep.configured.attack} · ${t('flechas de defensa')}: ${rep.configured.defense}</small>
    </div>`;
  }

  function advPanelHtml(s, slots) {
    const av = L.advanced();
    const rep = L.tacticalReport();
    const sel = advSelectedInfo(slots);
    const playerName = sel.p ? `${sel.p.num}. ${esc(sel.p.short)}` : t('Vacío');
    let body = '';
    if (advTab === 'general') {
      body = `<h4>${t('General')}</h4>
        <p class="note">${t('La silueta transparente muestra cómo se deforma el dibujo antes de las carreras individuales.')}</p>
        ${advRange('width', 'Amplitud', -2, 2, av.width, 'Cerrado', 'Abierto')}
        ${advRange('line', 'Altura de la línea', -2, 2, av.line, 'Atrasada', 'Adelantada')}
        ${advRange('compact', 'Distancia entre líneas', -2, 2, av.compact, 'Juntas', 'Abiertas')}
        <div class="field"><span class="field__label">${t('Orientación del ataque')}</span>
          <div class="seg">${ADV_FOCUS.map((n, i) => `<button class="${av.focus === i ? 'is-on' : ''}" data-action="adv-focus" data-arg="${i}">${t(n)}</button>`).join('')}</div>
        </div>`;
    } else if (advTab === 'attack' || advTab === 'defense') {
      const phase = advTab;
      const run = advRunOf(av, phase, sel.i);
      const forwardTxt = phase === 'attack'
        ? t('Arriba es la portería rival: una flecha hacia arriba es un desmarque; hacia abajo, venir a recibir.')
        : t('Abajo es la portería propia: una flecha hacia abajo es replegarse; hacia arriba, adelantar la cobertura.');
      body = `<h4>${t(phase === 'attack' ? 'Ataque' : 'Defensa::fase')}</h4>
        <div class="adv-selected"><small>${t('Editando')}</small><b>${playerName}</b><span>${t(POS_SHORT[sel.sl.pos])}</span></div>
        <p class="note">${t('Pulsa un jugador del campo y luego el punto al que debe moverse. La flecha verde queda guardada para esa fase.')} ${forwardTxt}</p>
        <div class="adv-vector"><span>${t('Vector actual')}</span><b>${run ? `${run.dx >= 0 ? '+' : ''}${run.dx} / ${run.dy >= 0 ? '+' : ''}${run.dy}` : '—'}</b></div>
        <div class="adv-btnrow">
          <button class="btn" data-action="adv-preset" data-arg="${phase}:equilibrada">${t('Pauta del segundo')}</button>
          <button class="btn" data-action="adv-preset" data-arg="${phase}:${phase === 'attack' ? 'ofensiva' : 'contencion'}">${t(phase === 'attack' ? 'Salida agresiva' : 'Contención')}</button>
        </div>
        <div class="adv-btnrow">
          <button class="btn btn--ghost" data-action="adv-clear-run" data-arg="${phase}">${t('Borrar del jugador')}</button>
          <button class="btn btn--ghost" data-action="adv-clear-runs" data-arg="${phase}">${t('Borrar fase')}</button>
        </div>`;
    } else if (advTab === 'ball') {
      const brange = pos => `<div class="field adv-field">
        <label>${t(POS[pos])} <b id="out-adv-ball-${pos}">${av.ball[pos]}</b></label>
        <input type="range" min="0" max="3" step="1" value="${av.ball[pos]}" data-bind="adv-ball-${pos}">
        <div class="adv-scale"><span>${t('Mantiene zona')}</span><span>${t('Persigue el balón')}</span></div>
      </div>`;
      body = `<h4>${t('Seguimiento del balón')}</h4>
        <p class="note">${t('Pulsa cualquier zona del campo para mover el balón de prueba. Las flechas muestran cuánto se desplaza cada línea hacia ese lado.')}</p>
        ${brange('DEF')}${brange('MED')}${brange('DEL')}`;
    } else if (advTab === 'position') {
      const mk = av.marking[sel.i] != null ? Number(av.marking[sel.i]) : advAutoMark(sel.sl.pos);
      body = `<h4>${t('Seguimiento por posición')}</h4>
        <div class="adv-selected"><small>${t('Editando')}</small><b>${playerName}</b><span>${t(POS_SHORT[sel.sl.pos])}</span></div>
        <p class="note">${t('Define cómo sale cada jugador de su zona cuando el rival combina por su carril. El marcaje individual tapona más, pero cuesta piernas y descoloca el ataque.')}</p>
        <div class="seg seg--wrap">${ADV_MARKS.map((n, i) => `<button class="${mk === i ? 'is-on' : ''}" data-action="adv-mark" data-arg="${i}">${t(n)}</button>`).join('')}</div>
        <div class="adv-marklegend">
          <span><i class="adv-markdot adv-markdot--m0"></i>${t('Zonal')}</span>
          <span><i class="adv-markdot adv-markdot--m1"></i>${t('Apoyo')}</span>
          <span><i class="adv-markdot adv-markdot--m2"></i>${t('Individual')}</span>
        </div>`;
    } else {
      const meta = simMeta();
      /* Marcador TV acabado: puntos de color tomados del kit real de cada
         equipo, marcador mono grande y reloj con punto EN VIVO pulsante.
         Tres estadísticas: posesión, tiros y ocasiones claras — el mismo
         espectáculo del marcador original dentro del panel del juego. */
      const colMe = ((meta.me.colors || [])[0]) || '#1e3a8a';
      const colOpp = ((L.team(meta.opp.id) || {}).colors || [])[0] || '#7f1d1d';
      body = `<h4>${t('Simulación de jugada')}</h4>
        <div class="tsim__board">
          <div class="tsim__matchrow">
            <span class="tsim__side"><i class="tsim__dot" style="background:${colMe}"></i>${esc((meta.me.short || meta.me.name || '').toUpperCase())}</span>
            <b class="tsim__score" data-tsim-score>0 - 0</b>
            <span class="tsim__side tsim__side--away">${esc((meta.opp.short || '').toUpperCase())}<i class="tsim__dot" style="background:${colOpp}"></i></span>
            <span class="tsim__clock" data-tsim-clock>00'</span>
          </div>
          <div data-tsim-simbar>
            <div class="tsim__stats tsim__stats--tv">
              <span class="tsim__statbox"><small>${t('Posesión')}</small><span class="tsim__statnums"><b class="tsim__numh" data-tsim-poss-h>50%</b>·<b class="tsim__numa" data-tsim-poss-a>50%</b></span><span class="tsim__possbar"><i data-tsim-poss-bar style="width:50%"></i></span></span>
              <span class="tsim__statbox"><small>${t('Tiros')}</small><span class="tsim__statnums"><b class="tsim__numh" data-tsim-shots-h>0</b>·<b class="tsim__numa" data-tsim-shots-a>0</b></span></span>
              <span class="tsim__statbox"><small>${t('Ocasiones claras')}</small><span class="tsim__statnums"><b class="tsim__numh" data-tsim-big-h>0</b>·<b class="tsim__numa" data-tsim-big-a>0</b></span></span>
            </div>
            <div class="tsim__controls">
              <button class="btn tsim__playbtn" data-action="tsim-play" data-tsim-play>${t('Pausa')}</button>
              <div class="seg tsim__speeds">${[1, 2, 4].map(n => `<button class="${n === 1 ? 'is-on' : ''}" data-action="tsim-speed" data-arg="${n}" data-tsim-speed="${n}">×${n}</button>`).join('')}</div>
              <button class="btn" data-action="tsim-restart">${t('Reiniciar la jugada')}</button>
            </div>
          </div>
          <div class="tsim__modebtn">
            <button class="btn btn--gold" data-action="tsim-mode" data-arg="sim" data-tsim-mode="sim">${t('Simular la jugada')}</button>
            <button class="btn btn--ghost" data-action="tsim-mode" data-arg="board" data-tsim-mode="board">${t('Volver a la pizarra')}</button>
          </div>
        </div>
        <p class="note">${t('Laboratorio de pizarra: arrastra las chapas, dibuja las flechas de cada uno tirando desde su chapa, mueve la línea de presión y haz clic en un carril horizontal para iluminar ese pasillo de ataque. Luego dale a simular y mira a tus once ejecutarlo contra tu próximo rival real. No es una predicción del partido: es tu táctica en movimiento.')}</p>
        <div class="tsim__log" data-tsim-log></div>
        <div class="adv-btnrow"><button class="btn btn--ghost" data-action="adv-reset">${t('Restablecer táctica avanzada')}</button></div>`;
    }
    return `<aside class="adv__panel">${body}${advReportHtml(rep, av)}</aside>`;
  }

  function advancedTacticsHtml(s, slots) {
    const av = L.advanced();
    advSelectedInfo(slots);
    const mode = advTab;
    const ball = mode === 'ball'
      ? `<span class="adv-ball" style="left:${advBall.x}%;top:${advBall.y}%"><i></i></span>`
      : '';
    const ghosts = mode === 'general' ? advGhostSlots(slots, av) : '';
    const isSim = mode === 'simulation';
    /* Simulación de jugada: canvas 2D en tiempo real (tacsim.js). El resto
       de pestañas sigue con el campo DOM/SVG de edición de siempre. */
    const pitchInner = isSim
      ? '<canvas class="tsim__canvas" data-tsim-canvas></canvas>'
      : `${G.pitchLines()}${advArrowSvg(slots, mode, av)}${ghosts}${advSlotsHtml(s, slots, mode, av)}${ball}`;
    const legend = isSim
      ? `<div class="adv__legend"><span class="tsim__badge" data-tsim-badge>${t('Con balón: despliegue y flechas')}</span></div>
         <div class="tsim__boardbar" data-tsim-boardbar>
           <div class="seg tsim__phases">
             <button class="is-on" data-action="tsim-phase" data-arg="attack" data-tsim-phase="attack">${t('Con balón')}</button>
             <button data-action="tsim-phase" data-arg="defense" data-tsim-phase="defense">${t('Sin balón')}</button>
           </div>
           <div class="seg tsim__tools">
             <button class="is-on" data-action="tsim-tool" data-arg="move" data-tsim-tool="move" title="${t('Mover chapas libremente')}">✥ ${t('Mover')}</button>
             <button data-action="tsim-tool" data-arg="run" data-tsim-tool="run" title="${t('Arrastra desde una chapa: desmarque recto al espacio')}">↗ ${t('Desmarque')}</button>
             <button data-action="tsim-tool" data-arg="cut" data-tsim-tool="cut" title="${t('Arrastra desde una chapa: diagonal curva hacia dentro')}">↪ ${t('Diagonal')}</button>
             <button data-action="tsim-tool" data-arg="back" data-tsim-tool="back" title="${t('Arrastra desde una chapa: repliegue y cobertura')}">↙ ${t('Repliegue')}</button>
             <button data-action="tsim-tool" data-arg="mark" data-tsim-tool="mark" title="${t('Arrastra desde tu chapa hasta un rival: marcaje al hombre')}">◎ ${t('Marcaje')}</button>
           </div>
           <div class="tsim__roles" data-tsim-roles></div>
           <div class="seg tsim__plans" title="${t('Cambia de plan sobre la marcha: el equipo se reorganiza en vivo')}">
             ${[0, 1, 2].map(i => {
               const pl = ((S().tactics || {}).plans || [])[i];
               const act = ((S().tactics || {}).activePlan || 0) === i;
               return `<button class="tac-plan${act ? ' is-on' : ''}" data-action="tac-plan" data-arg="${i}"
                 title="${pl ? 'Plan ' + 'ABC'[i] + ' · ' + t(pl.name || 'Base') + ' — ' + esc(fName(pl.formation)) : ''}">${'ABC'[i]}</button>`;
             }).join('')}
           </div>
         </div>`
      : `<div class="adv__legend">
            <span><i class="adv-leg adv-leg--arrow"></i>${t('movimiento ordenado')}</span>
            <span><i class="adv-leg adv-leg--ghost"></i>${t('silueta general')}</span>
            <span><i class="adv-leg adv-leg--ball"></i>${t('balón de prueba')}</span>
          </div>`;
    return `<div class="adv"${isSim ? ' data-tsim' : ''}>
      <div class="adv__tabs">${ADV_TABS.map(([k, n]) => `<button class="${advTab === k ? 'is-on' : ''}" data-action="adv-tab" data-arg="${k}">${t(n)}</button>`).join('')}</div>
      <div class="adv__main">
        <div class="adv__pitchwrap">
          <div class="pitch adv__pitch adv__pitch--${mode}" data-adv-pitch="${mode}">
            ${pitchInner}
          </div>
          ${legend}
        </div>
        ${advPanelHtml(s, slots)}
      </div>
    </div>`;
  }

  /* ---------- simulador 2D de jugada: construcción de participantes ----------
     El once es el del míster con sus posiciones del sistema; el rival es el
     próximo oponente real del calendario con la plantilla que el pack conoce
     (espejo de un 4-4-2 estándar atacando hacia abajo). Si el calendario se
     acabó, ejerce de sparring el mejor rival de la liga. */
  function simMeta() {
    const s = S();
    let opp = null;
    const fx = L.fixtureAt(Math.min(s.ev, L.EVENTS.length - 1));
    if (fx) {
      const id = fx.h === U ? fx.a : fx.h;
      const tm = L.team(id);
      if (tm) opp = { id, name: tm.name, short: tm.short || tm.name };
    }
    if (!opp) {
      const best = D.teams.filter(t2 => t2.id !== U).sort((a, b) => (b.strength || 0) - (a.strength || 0))[0];
      if (best) opp = { id: best.id, name: best.name, short: best.short || best.name };
    }
    if (!opp) opp = { id: 'sparring', name: t('Selección de la liga'), short: t('Selección de la liga') };
    const me = L.team(U) || { name: '', short: '', colors: ['#1e3a8a', '#f8fafc'] };
    return { opp, me };
  }

  const SIM_MIRRORED_442 = [
    { pos: 'POR', x: 50, y: 10 },
    { pos: 'DEF', x: 14, y: 30 }, { pos: 'DEF', x: 37, y: 25 }, { pos: 'DEF', x: 63, y: 25 }, { pos: 'DEF', x: 86, y: 30 },
    { pos: 'MED', x: 14, y: 55 }, { pos: 'MED', x: 38, y: 50 }, { pos: 'MED', x: 62, y: 50 }, { pos: 'MED', x: 86, y: 55 },
    { pos: 'DEL', x: 36, y: 82 }, { pos: 'DEL', x: 64, y: 82 }
  ];

  function simOppPlayers(oppId) {
    const roster = ((D.leaguePlayers || {})[oppId] || []).slice();
    const str = (L.team(oppId) || {}).strength || 70;
    const out = SIM_MIRRORED_442.map(() => null);
    const used = new Set();
    ['POR', 'DEF', 'MED', 'DEL'].forEach(pos => {
      const cands = roster.filter(pl => pl.pos === pos && !used.has(pl)).sort((a, b) => b.med - a.med);
      SIM_MIRRORED_442.forEach((slot, i) => {
        if (slot.pos !== pos || out[i]) return;
        const c = cands.shift();
        if (c) { used.add(c); out[i] = { num: i + 1, name: c.s, pos, med: c.med, baseX: slot.x, baseY: slot.y }; }
      });
    });
    const rest = roster.filter(pl => !used.has(pl)).sort((a, b) => b.med - a.med);
    SIM_MIRRORED_442.forEach((slot, i) => {
      if (out[i]) return;
      const c = rest.shift();
      /* Sin plantilla conocida el rival sale como chapas numeradas con la
         fuerza media de su equipo: nunca nombres inventados dados de verdad. */
      out[i] = c
        ? { num: i + 1, name: c.s, pos: slot.pos, med: c.med, baseX: slot.x, baseY: slot.y }
        : { num: i + 1, name: null, pos: slot.pos, med: Math.round(str), baseX: slot.x, baseY: slot.y };
    });
    return out;
  }

  function simKitOf(tm, fallback) {
    const c = (tm && tm.colors) || fallback || ['#7f1d1d', '#f8fafc'];
    const c1 = c[0] || '#7f1d1d', c2 = c[1] || c[0] || '#f8fafc';
    const pat = (tm && tm.pattern) || 'solid';
    /* tinta por luminancia como en las chapas DOM: un kit claro (Madrid de
       blanco) lleva el número oscuro o no se lee */
    const lum = hex => {
      const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0;
      return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    };
    const media = pat === 'solid' ? lum(c1) : (lum(c1) + lum(c2)) / 2;
    return { c1, c2, pattern: pat, ink: media > 0.52 ? '#101828' : '#f8fafc' };
  }

  function simConfig() {
    const s = S();
    const meta = simMeta();
    const slots = D.formations[s.formation] || [];
    const users = slots.map((sl, i) => {
      const pl = L.player(s.xi[i]);
      if (!pl) return null;
      return {
        num: pl.num, name: pl.short, pos: sl.pos, med: pl.med || 70,
        ti: (pl.params && pl.params.TI) || pl.med || 70,
        ve: (pl.params && pl.params.VE) || pl.med || 70,
        /* los params completos alimentan la inferencia de rol del
           laboratorio (icono en la chapa y desgaste fino) */
        prm: pl.params || null,
        baseX: sl.x, baseY: sl.y
      };
    });
    const sig = [s.formation, s.xi.join(','), meta.opp.id].join('|');
    return {
      sig,
      users,
      opp: { ...meta.opp, players: simOppPlayers(meta.opp.id) },
      userShort: meta.me.short || meta.me.name || '',
      kits: { user: simKitOf(meta.me, ['#1e3a8a', '#f8fafc']), opp: simKitOf(L.team(meta.opp.id), ['#7f1d1d', '#f8fafc']) },
      live: () => L.advanced()
    };
  }

  /* El montaje es idempotente: configure() conserva el partido en curso si
     la firma no cambió y mount() solo recolga las referencias al DOM nuevo
     (los refrescos del juego rehacen el innerHTML). */
  function mountTacSim() {
    if (!PCF.tacsim) return;
    const root = document.querySelector('#scr-body [data-tsim]');
    if (!root) return;
    PCF.tacsim.configure(simConfig());
    PCF.tacsim.mount(root);
  }

  /* ---------- trasplante de tácticas: vuelco de vuelta (paso 3c, slice 1) --
     Persistencia del dibujo según docs/TACTICA-TRASPLANTE-3C.md: lo que el
     míster dibuja en la página se vuelca a S.tactics.pro en el formato rico
     de la propia página (verbatim, sin traducción — la traducción a efectos
     es del motor, slice 2). La detección de edición es por DIGEST: el estado
     serializable son ~3 KB y compararlo es despreciable, mientras que
     enganchar las funciones de edición es frágil (8+ entry points, algunos
     de alta frecuencia) y renderSquadUI —el candidato obvio— también lo
     llama la siembra, lo que marcaría ediciones falsas. La regla de oro:
     sembrar NUNCA cuenta como edición — abrir la pizarra no puede ensuciar
     el progreso sin grabar. */
  let tacProDigest = null, tacProTimer = null;
  const tacProFrame = () => document.querySelector('#scr-body iframe[data-tacpro]');
  const r4 = v => Math.round((Number(v) || 0) * 10000) / 10000;

  /* Lee el estado de la página y lo traduce al blob de persistencia:
     flechas por SLOT de sistema (el id local es slot+1 por construcción de
     la siembra), marcaje por SLOT RIVAL (el rival cambia cada semana — la
     instrucción honesta es «marca al que ocupe esa demarcación»), roles por
     id real de jugador. Null si la página no está lista o está malformada. */
  function readTacProBlob(win) {
    const pro = win && win.PCFPRO;
    if (!pro || !pro.state || !Array.isArray(pro.state.slots) || pro.state.slots.length < 3) return null;
    const st = pro.state;
    const s = S();
    if (!s) return null;
    const realIds = win.__pcfRealIds || {};
    const slots = st.slots.slice(0, 3).map(slot => ({
      formation: String(slot.formation || ''),
      attackPos: (slot.attackPos || []).slice(0, 11).map(p => ({ x: r4(p && p.x), y: r4(p && p.y) })),
      defensePos: (slot.defensePos || []).slice(0, 11).map(p => ({ x: r4(p && p.x), y: r4(p && p.y) })),
      pressureLineX: r4(slot.pressureLineX),
      attackLanes: (slot.attackLanes || []).slice(0, 3).map(v => !!v),
      arrows: (slot.arrows || []).map(a => {
        const sl = (a && a.playerId || 0) - 1;
        if (sl < 0 || sl > 10 || !a || !/^arrow_(run|cut|back|mark)$/.test(a.type || '')) return null;
        if (a.type === 'arrow_mark') return { slot: sl, type: a.type, opp: clamp(Math.round((a.targetOpponentId || 101) - 101), 0, 10) };
        return { slot: sl, type: a.type, toX: r4(a.toX), toY: r4(a.toY) };
      }).filter(Boolean),
    }));
    const roles = {};
    (st.players || []).forEach(p => {
      const rid = realIds[p.id];
      if (rid != null && pro.ROLES[p.role]) roles[rid] = p.role;
    });
    return {
      v: 1,
      activeSlot: clamp(Number(st.activeSlot) || 0, 0, 2),
      roles,
      slots,
      formSig: s.formation,
    };
  }

  /* Vuelco página→estado: si el digest diverge de la referencia hay edición
     real y el blob pasa a S.tactics.pro — mutar S es lo correcto: dibujar ES
     progreso y unsavedProgress() debe avisar de él. Los roles de jugadores
     fuera del once se conservan dormidos en el mapa (vuelven si el jugador
     retorna al xi). activePlan se sincroniza barato para coherencia del
     modelo viejo de cara al slice 2, SIN la lógica de switchPlan (no hay
     intercambio de xi — decisión documentada en el diseño §3.5). */
  function dumpTacPro() {
    const frame = tacProFrame();
    if (!frame || !frame.contentWindow) return false;
    let blob = null;
    try { blob = readTacProBlob(frame.contentWindow); } catch (e) { return false; }
    if (!blob) return false;
    const digest = JSON.stringify(blob);
    if (digest === tacProDigest) return false;
    const s = S();
    if (!s || !s.tactics) return false;
    const old = (s.tactics.pro && s.tactics.pro.roles) || {};
    Object.keys(old).forEach(k => { if (!(k in blob.roles)) blob.roles[k] = old[k]; });
    s.tactics.pro = blob;
    s.tactics.activePlan = blob.activeSlot;
    /* Slice 2: la línea de presión de la pizarra ES ahora el slider de
       presión del juego — el viejo tactics.pressure ya no tiene UI propia
       y dejarlo congelado sería un canal invisible y mentiroso (tarjetas,
       desgaste base y fuerza lo siguen leyendo). Se deriva con la inversa
       exacta de la siembra: 0.24..0.72 → 0..4, el neutro 0.48 ≡ 2. */
    const px = blob.slots[blob.activeSlot] && blob.slots[blob.activeSlot].pressureLineX;
    if (typeof px === 'number' && isFinite(px)) s.tactics.pressure = clamp(Math.round((clamp(px, 0.24, 0.72) - 0.24) / 0.48 * 4), 0, 4);
    tacProDigest = digest;
    return true;
  }

  /* ---------- trasplante de tácticas: puente con la página original ----------
     public/tacpro.html es la pizarra original del usuario casi intacta
     (parches mínimos marcados [PCF7]: sus const globales expuestas en
     window.PCFPRO y los nombres de equipo dinámicos). Este puente la siembra
     tras cada carga del iframe con la verdad del manager. Desde el paso 3c
     (slice 1) la ida tiene dos caminos: si existe S.tactics.pro se restaura
     el dibujo guardado VERBATIM (regla de oro: cerrar y abrir Tácticas
     muestra exactamente lo que el míster dejó); si no existe —partida nueva
     o save legado— se deriva del modelo viejo como en 3b, y pro nacerá en
     el primer vuelco. Desde el slice 2 el motor ya LEE el modelo rico:
     tacticalReport() de league.js consume el slot activo de pro cuando
     existe y solo cae a tactics.advanced en saves que nunca migraron —
     el dibujo de esta pantalla es el que gobierna el partido.
     El reloj RAF de la página corre siempre como en el original — no hace
     falta pausa: el iframe vive solo mientras la pantalla está abierta (al
     cerrarla o repintarla se destruye el documento) y el navegador
     estrangula RAF en pestañas ocultas. */
  function seedTacPro(win) {
    const pro = win.PCFPRO;
    if (!pro || !pro.state) return false;
    const noteEl = document.querySelector('#scr-body [data-tacpro-note]');
    const s = S();
    if (!s || !Array.isArray(s.squad) || s.squad.length < 11 || !Array.isArray(s.xi) || s.xi.length < 11) {
      /* Control negativo honesto: sin carrera no hay once que sembrar — la
         página queda con su equipo de demostración y la barra lo dice. En el
         flujo real no se da (Tácticas solo existe dentro del manager). */
      if (noteEl) noteEl.textContent = t('Sin partida cargada: la pizarra muestra el equipo de demostración');
      return false;
    }
    if (noteEl) noteEl.textContent = '';
    const st = pro.state;
    const doc = win.document;

    /* Geometría: la página es horizontal normalizada (x: 0 portería propia →
       1 la rival; y: 0 banda superior → 1 inferior); el juego guarda el
       sistema en vertical porcentual (x anchura, y=90 la portería propia).
       La conversión es la rotación del laboratorio tacsim — la misma para el
       once y para el espejo rival, como allí. */
    const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
    const cx = v => Math.max(0.03, Math.min(0.97, v));
    const cy = v => Math.max(0.05, Math.min(0.95, v));
    const POSG = { POR: 'GK', DEF: 'DF', MED: 'MF', DEL: 'FW' };
    const attrOf = (p, k) => (p.params && p.params[k]) || clamp(Math.round((p.med || 70) * 0.92), 40, 99);

    const slots = D.formations[s.formation] || [];
    /* El once en el orden del sistema. La página exige exactamente 11 fichas
       y portero en el índice 0 (su simulación para los tiros con la media de
       esa casilla); los huecos del once se rellenan con el mejor suplente
       disponible del puesto — relleno de LABORATORIO que no toca el xi real
       (la página no admite casillas vacías). */
    const used = new Set();
    const inXi = new Set(s.xi.filter(Boolean));
    const fill = pos => {
      const c = s.squad.filter(p => !used.has(p.id) && !inXi.has(p.id) && !p.injured)
        .sort((a, b) => ((b.pos === pos) - (a.pos === pos)) || (b.med - a.med))[0];
      return c || s.squad.filter(p => !used.has(p.id) && !inXi.has(p.id) && !p.injured).sort((a, b) => b.med - a.med)[0]
        || s.squad.find(p => !used.has(p.id) && !inXi.has(p.id)) || null;
    };
    const xiPlayers = [];
    for (let i = 0; i < 11; i++) {
      let pl = L.player(s.xi[i]);
      if (!pl || used.has(pl.id)) pl = fill(slots[i] ? slots[i].pos : 'MED');
      if (!pl) pl = s.squad.find(p => !used.has(p.id));
      used.add(pl.id);
      xiPlayers.push({ pl, sl: slots[i] || null });
    }

    /* Zona natural híbrida: profundidad canónica de la demarcación gruesa con
       la anchura real de su casilla — la afinidad que pinta la página lee con
       honestidad cuándo el míster arrastra a alguien fuera de puesto, sin
       penalizar el dibujo real de partida. */
    const NATX = { POR: 0.06, DEF: 0.22, MED: 0.47, DEL: 0.78 };
    const posCodeOf = (coarse, h) => {
      if (coarse === 'POR') return 'POR';
      if (coarse === 'DEF') return h.y < 0.30 ? 'LI' : h.y > 0.70 ? 'LD' : 'DFC';
      if (coarse === 'MED') {
        if (h.y < 0.22) return 'EI';
        if (h.y > 0.78) return 'ED';
        return h.x < 0.40 ? 'MCD' : h.x > 0.62 ? 'MP' : 'MC';
      }
      if (h.y < 0.25) return 'EI';
      if (h.y > 0.75) return 'ED';
      return 'DC';
    };
    const roleOfPage = (pl, sl) => {
      if (!PCF.tacsim || !PCF.tacsim.roleOf) return 'ORG';
      try {
        const r = PCF.tacsim.roleOf({ pos: pl.pos, med: pl.med || 70, prm: pl.params || null, baseX: sl ? sl.x : 50, baseY: sl ? sl.y : 50 });
        return pro.ROLES[r] ? r : 'ORG';
      } catch (e) { return 'ORG'; }
    };

    /* Las fichas: ids numéricos locales 1-11 (los onclick inline de la página
       interpolan el id pelado y no admiten cadenas) con el mapa de vuelta al
       id real guardado en __pcfRealIds — lo necesitará el paso 3c para
       volcar el dibujo al modelo. stats: VEL/RES/DEF/PAS/REG/REM se leen de
       los params reales VE/RE/EN/PA/AG/TI (la correspondencia del propio
       laboratorio); energy es la forma viva (55-100). */
    const realIds = {};
    st.players = xiPlayers.map(({ pl, sl }, i) => {
      const h = sl ? v2h(sl.x, sl.y) : { x: 0.5, y: 0.5 };
      const id = i + 1;
      realIds[id] = pl.id;
      return {
        id,
        num: pl.num || (i + 1),
        name: pl.short || pl.name,
        posCode: posCodeOf(pl.pos, h),
        posGroup: POSG[pl.pos] || 'MF',
        naturalZone: { x: NATX[pl.pos] != null ? NATX[pl.pos] : h.x, y: cy(h.y) },
        role: roleOfPage(pl, sl),
        baseOvr: clamp(Math.round(pl.med || 70), 40, 99),
        stats: {
          VEL: attrOf(pl, 'VE'), RES: attrOf(pl, 'RE'), DEF: attrOf(pl, 'EN'),
          PAS: attrOf(pl, 'PA'), REG: attrOf(pl, 'AG'), REM: attrOf(pl, 'TI')
        },
        energy: clamp(Math.round(pl.form || 90), 5, 100)
      };
    });
    win.__pcfRealIds = realIds;

    /* Paso 3c: si el save ya tiene dibujo propio (tactics.pro) manda él —
       la restauración verbatim es la regla de oro. Los roles elegidos por
       el míster se aplican por id real sobre la inferencia de params. */
    const tc = s.tactics || {};
    const tpro = tc.pro && tc.pro.v === 1 && Array.isArray(tc.pro.slots) && tc.pro.slots.length === 3 ? tc.pro : null;
    if (tpro && tpro.roles && typeof tpro.roles === 'object') {
      st.players.forEach(p => {
        const rid = realIds[p.id];
        const r = rid != null ? tpro.roles[rid] : null;
        if (r && pro.ROLES[r]) p.role = r;
      });
    }

    /* Los tres planes A/B/C del manager siembran los tres slots de la página
       — correspondencia exacta de modelos (el original también tiene tres
       casillas). Posiciones de su formación convertidas, línea de presión
       (0..4 del juego → 0.24..0.72 de la página), carriles en el mismo orden
       (banda alta / central / banda baja) y las flechas guardadas traducidas
       del vector vertical al trazo horizontal con tipo inferido por
       dirección. El marcaje individual no tiene objetivo conocido fuera del
       partido y NO se siembra — la página lo dibuja de nuevo el míster si lo
       quiere. Este camino es el FALLBACK cuando no hay pro: partida nueva o
       save legado — y es también la traducción advanced→pro diferida que el
       slice 2 aprovechará. */
    const plansArr = Array.isArray(tc.plans) ? tc.plans : [];
    const avLive = (L.advanced && L.advanced()) || { lanes: [true, true, true], runs: { attack: {} } };
    const seedSlot = (pageSlot, k) => {
      const plan = plansArr[k] || null;
      const formName = (plan && plan.formation && D.formations[plan.formation]) ? plan.formation : s.formation;
      const fslots = D.formations[formName] || [];
      const av = (plan && plan.advanced) || avLive;
      const pressure = plan && typeof plan.pressure === 'number' ? plan.pressure : (tc.pressure != null ? tc.pressure : 2);
      pageSlot.formation = formName;
      pageSlot.attackPos = fslots.slice(0, 11).map(sl => {
        const h = v2h(sl.x, sl.y);
        return { x: cx(h.x), y: cy(h.y) };
      });
      while (pageSlot.attackPos.length < 11) pageSlot.attackPos.push({ x: 0.5, y: 0.5 });
      /* Sin balón el bloque se repliega proporcionalmente hacia la portería
         (el juego no guarda posiciones defensivas en su modelo — es semilla
         de laboratorio, no táctica real). */
      pageSlot.defensePos = pageSlot.attackPos.map((p2, i) => i === 0
        ? { x: 0.05, y: 0.50 }
        : { x: cx(Math.max(0.14, p2.x * 0.63)), y: p2.y });
      pageSlot.pressureLineX = 0.24 + clamp(pressure, 0, 4) / 4 * 0.48;
      pageSlot.attackLanes = (Array.isArray(av.lanes) && av.lanes.length === 3 ? av.lanes : [true, true, true]).map(v => !!v);
      const runs = (av.runs && av.runs.attack) || {};
      pageSlot.arrows = [];
      Object.keys(runs).forEach(key => {
        const i = Number(key);
        const v = runs[key];
        if (!(i >= 0 && i < 11) || !v) return;
        const dxh = -(v.dy || 0) / 100, dyh = (v.dx || 0) / 100;
        if (Math.abs(dxh) + Math.abs(dyh) < 0.04) return;
        const base = pageSlot.attackPos[i];
        const type = dxh < -0.03 ? 'arrow_back'
          : (Math.abs(dyh) > Math.abs(dxh) && Math.abs(dyh) > 0.06) ? 'arrow_cut'
          : 'arrow_run';
        pageSlot.arrows.push({
          playerId: i + 1, type,
          toX: cx(base.x + dxh), toY: cy(base.y + dyh)
        });
      });
    };
    if (tpro) {
      /* RESTAURACIÓN VERBATIM del dibujo guardado (regla de oro del 3c):
         posiciones, presión, carriles y flechas vuelven tal como el míster
         las dejó, con normalización defensiva porque el blob viene de un
         save (recortes/pinzas fuera de rango se claman, no rompen). Las
         flechas vuelven a id local slot+1 y el marcaje a slot rival 101+opp.
         La normalización es de SOLO LECTURA sobre el save — el blob se
         reescribe limpio en el primer vuelco real del usuario. */
      const normPos = (arr, fallback) => {
        const src = Array.isArray(arr) ? arr : [];
        const out = [];
        for (let i = 0; i < 11; i++) {
          const p = src[i];
          if (p && typeof p.x === 'number' && typeof p.y === 'number') out.push({ x: cx(p.x), y: cy(p.y) });
          else out.push(fallback && fallback[i] ? { x: fallback[i].x, y: fallback[i].y } : { x: 0.5, y: 0.5 });
        }
        return out;
      };
      const normArrows = arr => {
        const out = [];
        (Array.isArray(arr) ? arr : []).forEach(a => {
          if (!a || typeof a.slot !== 'number' || a.slot < 0 || a.slot > 10) return;
          if (!/^arrow_(run|cut|back|mark)$/.test(a.type || '')) return;
          if (out.some(x => x.playerId === a.slot + 1)) return; // una por chapa
          if (a.type === 'arrow_mark') {
            out.push({ playerId: a.slot + 1, type: a.type, targetOpponentId: 101 + clamp(Math.round(Number(a.opp) || 0), 0, 10) });
          } else {
            out.push({ playerId: a.slot + 1, type: a.type, toX: cx(Number(a.toX) || 0.5), toY: cy(Number(a.toY) || 0.5) });
          }
        });
        return out;
      };
      st.slots.forEach((pageSlot, k) => {
        const ps = tpro.slots[k];
        if (!ps) return;
        if (typeof ps.formation === 'string' && ps.formation) pageSlot.formation = ps.formation;
        pageSlot.attackPos = normPos(ps.attackPos, pageSlot.attackPos);
        pageSlot.defensePos = normPos(ps.defensePos, pageSlot.defensePos);
        pageSlot.pressureLineX = Math.max(0.24, Math.min(0.72, Number(ps.pressureLineX) || 0.48));
        pageSlot.attackLanes = (Array.isArray(ps.attackLanes) && ps.attackLanes.length === 3 ? ps.attackLanes : [true, true, true]).map(v => !!v);
        pageSlot.arrows = normArrows(ps.arrows);
      });
      st.activeSlot = clamp(Number(tpro.activeSlot) || 0, 0, 2);
      /* Coherencia estructural (diseño §4.5): si la formación del manager
         cambió fuera de la página desde el último vuelco —Alineación sigue
         editándola y rehace el xi—, el plan ACTIVO re-deriva sus posiciones
         del esquema nuevo y conserva flechas/presión/carriles, exactamente
         lo que la propia página hace al cambiar su desplegable. Los planes
         no activos conservan su dibujo entero. Se escribe en el save en el
         mismo gesto: el dibujo cambió de verdad como consecuencia del
         cambio de formación y eso sí es progreso honesto. Si la etiqueta
         del plan ya coincide con la formación nueva no se toca nada: el
         dibujo ya declaraba ser esa forma. */
      if (tpro.formSig && tpro.formSig !== s.formation && D.formations[s.formation]) {
        const idx = st.activeSlot;
        const ps = tpro.slots[idx];
        if (ps && ps.formation !== s.formation) {
          const fslots = D.formations[s.formation];
          const ap = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
          while (ap.length < 11) ap.push({ x: 0.5, y: 0.5 });
          const dp = ap.map((p2, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p2.x * 0.63)), y: p2.y });
          st.slots[idx].attackPos = ap.map(p => ({ ...p }));
          st.slots[idx].defensePos = dp.map(p => ({ ...p }));
          st.slots[idx].formation = s.formation;
          ps.attackPos = ap.map(p => ({ x: r4(p.x), y: r4(p.y) }));
          ps.defensePos = dp.map(p => ({ x: r4(p.x), y: r4(p.y) }));
          ps.formation = s.formation;
        }
        tpro.formSig = s.formation;
      }
    } else {
      st.slots.forEach((slot, k) => seedSlot(slot, k));
      st.activeSlot = clamp(Number(tc.activePlan) || 0, 0, 2);
    }

    /* El rival: el próximo del calendario con su plantilla real — la misma
       resolución del laboratorio (simMeta/simOppPlayers): espejo de 4-4-2
       con nombres y medias del pack, y donde el pack no conoce al equipo
       chapas numeradas sin inventar nombres. Los ids 101-111 se conservan
       porque la simulación de la página los referencia fijos (portero 101). */
    const meta = simMeta();
    const oppList = simOppPlayers(meta.opp.id);
    pro.opponentPlayers.length = 0;
    let starIdx = 0, starMed = -1;
    oppList.forEach((o, i) => {
      const h = v2h(o.baseX, o.baseY);
      if (i > 0 && (o.med || 0) > starMed) { starMed = o.med; starIdx = i; }
      pro.opponentPlayers.push({
        id: 101 + i,
        num: o.num || (i + 1),
        name: o.name || ('Nº ' + (o.num || (i + 1))),
        ovr: clamp(Math.round(o.med || 70), 40, 99),
        base: { x: cx(h.x), y: cy(h.y) },
        x: cx(h.x), y: cy(h.y),
        kickPulse: 0
      });
    });
    if (pro.opponentPlayers[starIdx]) pro.opponentPlayers[starIdx].isStar = true;

    /* Identidad del partido: cabecera, marcador TV y crónica con los equipos
       reales — los textos fijos del mock quedan sustituidos. */
    const meTeam = meta.me || {};
    st.homeName = meTeam.name || st.homeName;
    st.homeShort = (meTeam.short || meTeam.name || st.homeShort).toUpperCase();
    st.awayName = meta.opp.name || st.awayName;
    st.awayShort = (meta.opp.short || meta.opp.name || st.awayShort).toUpperCase();
    const fx = L.fixtureAt(Math.min(s.ev, L.EVENTS.length - 1));
    const fxTxt = fx ? fxLabel(fx) : '';
    const line = doc.getElementById('hdr-matchline');
    if (line) line.innerHTML = `${esc(fxTxt)} · <span class="text-slate-200 font-semibold">${esc(st.homeName)}</span> vs <span class="text-rose-400 font-semibold">${esc(st.awayName)}</span>`;
    const sh = doc.getElementById('sim-home-name');
    if (sh) sh.textContent = st.homeShort;
    const sa = doc.getElementById('sim-away-name');
    if (sa) sa.textContent = st.awayShort;

    /* Crónica inicial honesta: se barren las entradas del mock (jugadores y
       equipos inventados) y se siembra el informe del rival real. La página
       es español-fijo por deuda aceptada del trasplante — estos textos van
       en español como los suyos propios. */
    const log = doc.getElementById('event-log');
    if (log) {
      log.innerHTML = '';
      const star = pro.opponentPlayers[starIdx];
      const e1 = doc.createElement('div');
      e1.className = 'text-slate-300';
      e1.innerHTML = `<span class="font-sport text-amber-400 font-bold">[INFORME RIVAL]</span> Próximo partido: <strong>${esc(fxTxt)}</strong> contra <span class="text-rose-400 font-bold">${esc(st.awayName)}</span>${star && star.name ? ` — ojo con <span class="text-amber-300 font-bold">#${star.num} ${esc(star.name)} (${star.ovr})</span>` : ''}.`;
      const e2 = doc.createElement('div');
      e2.className = 'text-emerald-300';
      e2.innerHTML = `<span class="font-sport font-bold">[PIZARRA LISTA]</span> Tu once y tus planes ya están dibujados: arrastra las chapas, traza flechas desde ellas o ilumina un carril.`;
      log.appendChild(e1);
      log.appendChild(e2);
    }

    /* El desplegable de dibujo se sincroniza con la formación real del plan
       vivo; cuando es ajena a los cuatro presets de la página (5-3-2, 4-4-2
       Rombo…) se añade como opción deshabilitada que la nombra con honestidad
       — visible pero no re-aplicable, porque la página no tiene su dibujo. */
    const fsel = doc.getElementById('formation-select');
    if (fsel && st.slots[st.activeSlot]) {
      const cur = st.slots[st.activeSlot].formation;
      if (cur && ![...fsel.options].some(o => o.value === cur)) {
        const opt = doc.createElement('option');
        opt.value = cur;
        opt.textContent = cur;
        opt.disabled = true;
        opt.className = 'bg-slate-900';
        fsel.appendChild(opt);
      }
      if (cur) fsel.value = cur;
    }

    /* Reconstrucción con las fichas reales: barra lateral entera, ficha del
       seleccionado, rótulo de presión y medidores del segundo. La simulación
       no necesita reseteo aquí — la siembra corre sobre un documento recién
       cargado, antes de que exista ningún partido en curso. */
    if (typeof win.renderSquadUI === 'function') win.renderSquadUI();
    if (typeof win.updateTacticalMetricsAndAdvice === 'function') win.updateTacticalMetricsAndAdvice();
    if (typeof win.updatePressureLabel === 'function') win.updatePressureLabel();
    /* La referencia del digest se fija TRAS sembrar: la siembra nunca cuenta
       como edición (regla de oro del vuelco — mirar la pizarra no ensucia
       el progreso sin grabar). Si la coherencia estructural reescribió el
       plan activo, el digest ya incluye ese resultado. */
    try { tacProDigest = JSON.stringify(readTacProBlob(win)); } catch (e) { tacProDigest = null; }
    return true;
  }

  /* Montaje del trasplante: localiza el iframe de Tácticas y le enchufa la
     siembra tras su carga. Cada refresh() rehace el innerHTML y crea un
     documento nuevo que se siembra de cero — desde el paso 3c la siembra
     restaura el dibujo guardado en tactics.pro cuando existe, así que la
     edición ya no es efímera (el vuelco corre por intervalo y en los
     flush de destrucción). La siembra nunca debe romper el manager:
     cualquier fallo queda en consola. */
  function mountTacPro() {
    const frame = document.querySelector('#scr-body iframe[data-tacpro]');
    if (!frame) return;
    const trySeed = () => {
      try { seedTacPro(frame.contentWindow); } catch (e) { console.warn('seedTacPro', e); }
    };
    /* OJO la carrera clásica del iframe: recién insertado, contentDocument es
       el documento inicial vacío (about:blank) — con readyState 'complete' —
       ANTES de que navegue a tacpro.html. Sembrar ahí es sembrar el vacío.
       La vía cierta es el load del documento real; la inmediata solo vale si
       la página ya existe de verdad (PCFPRO expuesto) — resembrar es
       idempotente, así que ambas pueden convivir sin daño. */
    frame.addEventListener('load', trySeed);
    if (frame.contentWindow && frame.contentWindow.PCFPRO) trySeed();
    /* El vigilante del vuelco: cada 500 ms compara el dibujo vivo con la
       referencia y vuelca a tactics.pro si hay edición. Se auto-cancela
       cuando el iframe desaparece del DOM (navegación a otra pantalla) —
       mientras tanto, el documento oculto de closeScreen sigue cubierto —
       y mountTacPro lo rearma tras cada refresh. Un iframe presente pero
       aún sin cargar no cuenta como ausencia: dumpTacPro no hace nada
       hasta que la siembra fije la referencia. */
    if (tacProTimer) { clearInterval(tacProTimer); tacProTimer = null; }
    tacProTimer = setInterval(() => {
      if (!tacProFrame()) { clearInterval(tacProTimer); tacProTimer = null; return; }
      try { dumpTacPro(); } catch (e) { /* el vigilante nunca rompe el manager */ }
    }, 500);
  }

  /* Franja de liga estilo mockup: pais/division, nº de clubes, jornada y
     chips de zona; y el lateral COPAS Y TORNEOS con el estado de cada copa. */
  const ligaStrip = () => {
    const s = S();
    const total = D.teams.length;
    const jugadas = s.results.length;
    const rondas = L.ROUNDS || total * 2 - 2;
    return `<div class="cls-strip">
      <span class="cls-strip__id"><b>${esc(D.leagueName || t('Primera división'))}</b><span class="cls-strip__meta">${total} ${t('clubes')} · ${t('Jornada {n} de {m}', { n: Math.max(1, jugadas), m: rondas })}</span></span>
      <span class="cls-strip__zones">
        <span class="cls-zonechip cls-zonechip--ucl"><i></i>${esc(L.COMPS.ucl ? compName(L.COMPS.ucl) : t('Liga de Campeones'))}</span>
        <span class="cls-zonechip cls-zonechip--uefa"><i></i>${esc(L.COMPS.uefa ? compName(L.COMPS.uefa) : t('Copa de la UEFA'))}</span>
        <span class="cls-zonechip cls-zonechip--down"><i></i>${t('Descenso')}</span>
      </span>
    </div>`;
  };

  const copasSide = () => {
    const s = S();
    const card = compId => {
      const comp = L.COMPS[compId];
      if (!comp) return '';
      const cup = s.cups[compId] || { alive: true, ties: {} };
      let estado;
      if (cup.champion) estado = `<span class="cls-cup__st cls-cup__st--ok">${t('¡Campeones!')}</span>`;
      else if (!cup.alive) estado = `<span class="cls-cup__st cls-cup__st--bad">${t('Eliminados')}</span>`;
      else {
        // la primera eliminatoria sin ganador decidido, o la primera pendiente
        let txt = t('Por empezar');
        for (let ri = 0; ri < comp.rounds.length; ri++) {
          const tie = cup.ties[ri];
          if (tie && !tie.winner) { txt = t(comp.rounds[ri].name); break; }
          if (!tie) { txt = ri === 0 ? t('Por empezar') : t(comp.rounds[ri].name); break; }
        }
        estado = `<span class="cls-cup__st">${txt}</span>`;
      }
      return `<button class="cls-cup" data-open="competicion" data-arg="${compId}">
        <span class="cls-cup__tx"><b>${esc(compName(comp))}</b>${estado}</span>
        <img class="cls-cup__img" src="${comp.trophy}" alt="" loading="lazy">
      </button>`;
    };
    /* Solo las copas que el club disputa de verdad: la del piso europeo que
       le toca por mérito (o ninguna) y nunca la otra. Una copa sin el usuario
       tiene alive:false y eliminatorias vacías — ese es el filtro exacto. */
    const cards = Object.keys(s.cups).filter(k => {
      const c = s.cups[k];
      return c && (c.alive || c.champion || Object.keys(c.ties || {}).length);
    }).map(card).join('');
    return `<aside class="cls-side">
      <h4 class="cls-side__t">${t('Copas y torneos')}</h4>
      ${cards}
    </aside>`;
  };

  /* La familia de pantallas de plantilla al estilo PCF: alineacion,
     lesionados y estadisticas son una sola seccion con navegacion interna;
     en el escritorio solo se entra por Alineacion. */
  const alifamTabs = activa => `<div class="toolbar toolbar--comptabs toolbar--alifam">
      <button class="btn ${activa === 'alineacion' ? '' : 'btn--ghost'}" data-open="alineacion" ${activa === 'alineacion' ? 'disabled' : ''}>${t('Alineación')}</button>
      <button class="btn ${activa === 'entrenamiento' ? '' : 'btn--ghost'}" data-open="entrenamiento" ${activa === 'entrenamiento' ? 'disabled' : ''}>${t('Entrenamiento')}</button>
      <button class="btn ${activa === 'lesionados' ? '' : 'btn--ghost'}" data-open="lesionados" ${activa === 'lesionados' ? 'disabled' : ''}>${t('Lesionados')}</button>
      <button class="btn ${activa === 'seguros' ? '' : 'btn--ghost'}" data-open="seguros" ${activa === 'seguros' ? 'disabled' : ''}>${t('Seguros')}</button>
      <button class="btn ${activa === 'estadisticas' ? '' : 'btn--ghost'}" data-open="estadisticas" ${activa === 'estadisticas' ? 'disabled' : ''}>${t('Estadísticas')}</button>
      <button class="btn ${activa === 'calificacion' ? '' : 'btn--ghost'}" data-open="calificacion" ${activa === 'calificacion' ? 'disabled' : ''}>${t('Calificación')}</button>
    </div>`;

  const SECTIONS = {
    resultados() {
      const s = S();
      if (!s.results.length) {
        return {
          tag: t('Resultados'), title: t('Jornada 1 · Próximos partidos'),
          html: `<div class="toolbar toolbar--comptabs">
              <button class="btn btn--ghost" data-open="clasificacion">${t('Clasificación')}</button>
              <button class="btn" disabled>${t('Resultados / Partidos')}</button>
            </div>
            <div class="cls-layout"><div class="cls-main">
            <p class="note">${t('Aún no se ha disputado ninguna jornada. Estos son los partidos de la primera:')}</p>${matchList(L.round(0))}</div>${copasSide()}</div>`
        };
      }
      const j = clamp(resultsView ?? s.results.length - 1, 0, s.results.length - 1);
      resultsView = j;
      const tabsRes = `<div class="toolbar toolbar--comptabs">
          <button class="btn btn--ghost" data-open="clasificacion">${t('Clasificación')}</button>
          <button class="btn" disabled>${t('Resultados / Partidos')}</button>
        </div>`;
      return {
        tag: t('Resultados'), title: `${t('Resultados')} · ${t('Jornada {n}', { n: j + 1 })}`,
        html: `${tabsRes}<div class="cls-layout"><div class="cls-main"><div class="toolbar">
            <button class="btn btn--ghost" data-action="res-week" data-arg="-1" ${j <= 0 ? 'disabled' : ''}>‹ ${t('Anterior')}</button>
            <span class="toolbar__label">${dateHtml(L.EVENTS.find(e => e.comp === 'liga' && e.round === j).i)}</span>
            <button class="btn btn--ghost" data-action="res-week" data-arg="1" ${j >= s.results.length - 1 ? 'disabled' : ''}>${t('Siguiente')} ›</button>
          </div>${matchList(s.results[j])}</div>${copasSide()}</div>`
      };
    },

    clasificacion() {
      const rows = L.standings();
      const h = k => t(k);
      // Visual mockup PCF2000 del usuario: hero con la identidad del club,
      // tabla de numeros mono con zonas verticales, chip TU CLUB y racha en
      // cuadritos V/E/D. Variante panoramica del modal (modal--comp).
      const ui = rows.findIndex(r => r.team.id === U);
      const me = rows[ui] || null;
      const gd = r => r.gf - r.gc;
      const sgn = v => (v > 0 ? '+' + v : '' + v);
      const hero = me ? `<div class="cls-hero">
          <div class="cls-hero__crest">${G.crest(me.team)}</div>
          <div class="cls-hero__id">
            <div class="cls-hero__comp">${h('Primera división')} · ${esc(D.season)}</div>
            <div class="cls-hero__name">${esc(me.team.name)}</div>
            <div class="cls-hero__meta">${h('Jornada')} ${me.pj || 1} · ${h('Posición')} <b>${ui + 1}º</b></div>
          </div>
          <div class="cls-hero__stats">
            <div class="cls-chipstat"><span>${h('Puntos')}</span><b>${me.pts}</b></div>
            <div class="cls-chipstat"><span>${h('Diferencia')}</span><b class="${gd(me) >= 0 ? 'pos' : 'neg'}">${sgn(gd(me))}</b></div>
            <div class="cls-chipstat"><span>${h('Goles')}</span><b>${me.gf}:${me.gc}</b></div>
            <div class="cls-chipstat cls-chipstat--form"><span>${h('Racha')}</span><b>${streak(me.last)}</b></div>
          </div>
        </div>` : '';
      const tabsCl = `<div class="toolbar toolbar--comptabs">
          <button class="btn" disabled>${h('Clasificación')}</button>
          <button class="btn btn--ghost" data-open="resultados">${h('Resultados / Partidos')}</button>
        </div>`;
      return {
        tag: h('Clasificación'), title: `${h('Primera división')} · ${D.season}`, cls: 'modal--comp',
        html: `${hero}${tabsCl}<div class="cls-layout"><div class="cls-main">${ligaStrip()}<table class="tbl tbl--cls"><thead><tr>
            <th class="num">${h('Pos')}</th><th>${h('Club')}</th><th class="num">${h('PJ')}</th><th class="num">${h('PG')}</th><th class="num">${h('PE')}</th><th class="num">${h('PP')}</th>
            <th class="num">${h('GF')}</th><th class="num">${h('GC')}</th><th class="num" title="${h('Diferencia de goles')}">${h('DG')}</th><th class="num">${h('Pts')}</th><th class="num">${h('Racha')}</th></tr></thead>
          <tbody>${rows.map((r, i) => {
            const zone = i < 4 ? 'ucl' : i < 6 ? 'uefa' : i >= rows.length - 3 ? 'down' : '';
            const isU = r.team.id === U;
            const d = gd(r);
            return `<tr class="${isU ? 'is-user' : ''}">
              <td class="num pos-cell"><span class="zone${zone ? ' zone--' + zone : ''}"></span><b>${i + 1}</b></td>
              <td><span class="team-cell">${G.crest(r.team, 'mini-crest')}<span class="team-cell__n">${esc(r.team.name)}</span>${isU ? `<span class="tu-club">${h('Tu club')}</span>` : ''}</span></td>
              <td class="num">${r.pj}</td><td class="num">${r.pg}</td><td class="num">${r.pe}</td><td class="num">${r.pp}</td>
              <td class="num">${r.gf}</td><td class="num">${r.gc}</td><td class="num dg ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${sgn(d)}</td><td class="num pts">${r.pts}</td><td class="num">${streak(r.last)}</td></tr>`;
          }).join('')}</tbody></table>
          ${SECTIONS.trofeosLiga()}</div>${copasSide()}</div>`
      };
    },

    /* Carreras Pichichi y Zamora en el momento de la jornada — el Zamora
       exige el mínimo de partidos de la regla (lo decide el motor).
       FALLBACK liga inventada (data.js de emergencia): sin plantillas
       rivales no hay carrera que contar — el Pichichi es de la liga
       entera y sin D.leaguePlayers solo se acumularían los goles del
       usuario, una media verdad rota. La sección no se pinta, misma
       regla de honestidad que la cantera: si el dato no existe, la
       especie no existe. (Descartado generar goleadores sintéticos: la
       liga inventada es solo el arranque de emergencia — el juego real
       siempre arranca de un pack.) */
    trofeosLiga() {
      if (!D.leaguePlayers || !Object.keys(D.leaguePlayers).length) return '';
      const pich = L.pichichi ? L.pichichi() : [];
      const zam = L.zamora ? L.zamora() : { lista: [], minPj: 0 };
      if (!pich.length && !zam.lista.length) return '';
      const equipo = id => L.team(id);
      const filaPich = (p, i) => `<tr class="${i === 0 ? 'is-leader' : ''}">
          <td class="num">${i + 1}</td>
          <td><span class="team-cell">${G.crest(equipo(p.team), 'mini-crest')}<span class="team-cell__n">${esc(p.name)}</span><span class="muted"> · ${esc(equipo(p.team).short || equipo(p.team).name)}</span></span></td>
          <td class="num pts">${p.g}</td></tr>`;
      const filaZam = (k, i) => `<tr class="${i === 0 ? 'is-leader' : ''}">
          <td class="num">${i + 1}</td>
          <td><span class="team-cell">${G.crest(equipo(k.team), 'mini-crest')}<span class="team-cell__n">${esc(k.name)}</span><span class="muted"> · ${esc(equipo(k.team).short || equipo(k.team).name)}</span></span></td>
          <td class="num">${k.gc}:${k.pj}</td><td class="num pts">${k.ratio.toFixed(2)}</td></tr>`;
      const bloquePich = pich.length ? `<section class="trofeo-cat trofeo-cat--pich">
          <h4 class="trofeo-cat__t">${t('Trofeo Pichichi')}</h4>
          <table class="tbl tbl--mini"><thead><tr><th class="num">#</th><th>${t('Jugador')}</th><th class="num">${t('Goles')}</th></tr></thead>
          <tbody>${pich.slice(0, 5).map(filaPich).join('')}</tbody></table>
        </section>` : '';
      const bloqueZam = `<section class="trofeo-cat trofeo-cat--zam">
          <h4 class="trofeo-cat__t">${t('Trofeo Zamora')}</h4>
          ${zam.lista.length ? `<table class="tbl tbl--mini"><thead><tr><th class="num">#</th><th>${t('Portero')}</th><th class="num">${t('GC:PJ')}</th><th class="num">${t('Ratio')}</th></tr></thead>
            <tbody>${zam.lista.slice(0, 5).map(filaZam).join('')}</tbody></table>`
          : `<p class="note">${t('Aún no hay porteros con el mínimo de {n} partidos.', { n: zam.minPj })}</p>`}
        </section>`;
      return `<div class="trofeos-liga">${bloquePich}${bloqueZam}</div>`;
    },

    calendario() {
      const s = S();
      const rows = L.EVENTS.filter(e => L.visible(e.i)).map(e => {
        const i = e.i;
        const fx = L.fixtureAt(i);
        const comp = L.COMPS[e.comp];
        const res = userResult(i);
        let rivalCell = `<span class="muted">${t('Por sortear')}</span>`, homeTag = '', venue = '—';
        if (fx) {
          const home = fx.h === U;
          const rival = L.team(home ? fx.a : fx.h);
          rivalCell = `<span class="team-cell">${G.crest(rival, 'mini-crest')}${esc(rival.name)}</span>`;
          homeTag = fx.neutral ? `<span class="tag">${t('Neutral')}</span>` : `<span class="tag ${home ? 'tag--home' : 'tag--away'}">${t(home ? 'Casa' : 'Fuera')}</span>`;
          venue = esc(fx.venue);
        }
        let resHtml = '<span class="muted">—</span>';
        if (res) {
          const home = res.h === U;
          const ug = home ? res.hg : res.ag, rg = home ? res.ag : res.hg;
          const o = ug > rg ? 'V' : ug < rg ? 'D' : 'E';
          resHtml = `<i class="st st--${o}">${outcomeLetter(o)}</i> ${scoreTxt(res)}`;
        }
        const label = fx ? fxLabel(fx) : roundLabelOf(i);
        return `<tr class="is-click${i === s.ev ? ' is-user' : ''}" data-action="view-week" data-arg="${i}">
          <td><span class="comp-tag comp-tag--${e.comp}">${compShort(comp)}</span></td>
          <td>${I.dateShort(e.date)}</td>
          <td>${esc(label)}</td><td>${homeTag}</td><td>${rivalCell}</td><td>${venue}</td><td>${resHtml}</td></tr>`;
      }).join('');
      return {
        tag: t('Calendario'), title: `${t('Calendario')} · ${L.team(U).name} ${D.season}`,
        html: `<p class="note">${t('Liga los domingos, Copa del Rey los miércoles y Copa de la UEFA los jueves. Pulsa un partido para verlo en la cabecera.')}</p>
          <table class="tbl"><thead><tr><th>${t('Comp.')}</th><th>${t('Fecha')}</th><th>${t('Ronda')}</th><th></th><th>${t('Rival')}</th><th>${t('Estadio')}</th><th>${t('Resultado')}</th></tr></thead><tbody>${rows}</tbody></table>`
      };
    },

    competicion(compId) {
      const s = S();
      const comp = L.COMPS[compId] || L.COMPS.copa;
      const cup = s.cups[comp.id];
      const status = cup.champion ? `<span class="status status--ok">${t('¡Campeones!')}</span>`
        : cup.alive ? `<span class="status status--ok">${t('En competición')}</span>` : `<span class="status status--bad">${t('Eliminados')}</span>`;
      const rows = comp.rounds.map((r, ri) => {
        const tie = cup.ties[ri];
        if (!tie) return `<div class="item"><span class="item__main"><span class="item__title">${esc(t(r.name))}</span><span class="item__sub">${cup.alive ? t('Pendiente de sorteo') : '—'}</span></span></div>`;
        const opp = L.team(tie.opp);
        const legs = tie.legs.map(m => `${L.team(m.h).short} ${m.hg}-${m.ag} ${L.team(m.a).short}`).join(' · ') || t('Por jugar');
        const verdict = tie.winner === U ? `<span class="status status--ok">${t('Superada')}</span>` : tie.winner ? `<span class="status status--bad">${t('Eliminados')}</span>` : `<span class="status">${t('En juego')}</span>`;
        return `<div class="item">${G.crest(opp, 'mini-crest mini-crest--lg')}
          <span class="item__main"><span class="item__title">${esc(t(r.name))} · ${esc(opp.name)}</span>
          <span class="item__sub">${esc(opp.country ? t(opp.country) : opp.league || '')} · ${legs}${tie.pens ? ` · ${t('penaltis')} ${tie.pens[0]}-${tie.pens[1]}` : ''}</span></span>${verdict}</div>`;
      }).join('');
      return {
        tag: compShort(comp), title: compName(comp),
        html: `<div class="cup-hero"><img src="${comp.trophy}" alt="${esc(t('Trofeo: {comp}', { comp: compName(comp) }))}"><div>${card(t('Estado'), status, t('Final en {venue}', { venue: comp.finalVenue }))}</div></div>
          <div class="list">${rows}</div>`
      };
    },

    fichar() {
      const s = S();
      return {
        tag: t('Fichar'), title: t('Mercado de fichajes · Verano 1999'),
        html: `<div class="cards cards--3">
            ${card(t('Presupuesto de fichajes'), `${fmtMoney(s.budget)} ${unitM()}`, t('{u} disponibles', { u: unitW() }))}
            ${card(t('Caja del club'), `${mMoney(s.money)}`, t('saldo total'))}
            ${card(t('Fichados'), s.signed.length, t('esta temporada'))}
          </div>
          <div class="list">${L.visibleTransfers().map(tr => {
            const done = s.signed.includes(tr.id);
            const price = L.transferPrice(tr);
            const can = !done && price <= s.budget && price <= s.money;
            const sm = L.scoutMed(tr);
            const pr = L.potReadEntry ? L.potReadEntry(tr) : null;
            const potTxt = pr ? ` · ${esc(t('Potencial {n}', { n: (pr.exact ? '' : '≈') + pr.pot }))}` : '';
            return `<div class="item${tr.scout ? ' item--scouted' : ''}"${tr.scout ? ` data-scout="${tr.scout}"` : ''}><span class="tag pos-${tr.pos}">${t(POS_SHORT[tr.pos])}</span>
              <div class="item__main"><div class="item__title">${esc(tr.name)} <span class="item__media">${t('Media {n}', { n: (sm.exact ? '' : '≈') + sm.med })}</span></div>
              <div class="item__sub">${esc(tr.club)}${tr.league ? ` · ${esc(tr.league)}` : ''}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''}${tr.scout === 'inferior' ? ` · ${esc(t('Cantera'))}` : ''}${potTxt}${tr.note && tr.note.trim() ? ` · ${esc(t(tr.note))}` : ''}${tr.scout ? ` · <b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : ''}</div></div>
              <span class="item__price">${mMoney(price)}</span>
              <button class="btn${done ? '' : ' btn--go'}" data-action="sign" data-arg="${tr.id}" ${can ? '' : 'disabled'}>${t(done ? 'Fichado' : 'Fichar')}</button></div>`;
          }).join('')}</div>
          ${(() => {
            const ocultos = (D.transfers || []).filter(tr => tr.scout).length - L.visibleTransfers().filter(tr => tr.scout).length;
            return ocultos > 0 ? `<div class="list__foot">${esc(t('{n} jugadores sin rastrear — un mejor ojeador ampliaría la agenda.', { n: ocultos }))}</div>` : '';
          })()}`
      };
    },

    empleados() {
      const s = S();
      const ROLES = window.STAFFDEF ? STAFFDEF.ROLES : {};
      const DEPTS = window.STAFFDEF ? STAFFDEF.DEPTS : {};
      const useStaff = window.STAFF && s.staff2;
      const ATTR_ES = { investigacion: 'Investigación', analisis: 'Análisis', negociacion: 'Negociación', descubrimiento: 'Descubrimiento',
        asistencia_tactica: 'Asistencia táctica', observacion: 'Observación', entrenamiento: 'Entrenamiento', motivacion: 'Motivación',
        diagnostico: 'Diagnóstico', prevencion: 'Prevención', evaluacion: 'Evaluación', seguimiento: 'Seguimiento::medico',
        planificacion: 'Planificación', control_gastos: 'Control de gastos', financiacion: 'Financiación', inversiones: 'Inversiones',
        organizacion: 'Organización', deteccion: 'Detección', resistencia: 'Resistencia', fuerza: 'Fuerza', velocidad: 'Velocidad',
        recuperacion: 'Recuperación', gestion: 'Gestión', mantenimiento: 'Mantenimiento', recursos: 'Recursos',
        organizacion_cantera: 'Org. cantera', formacion: 'Formación', planificacion_juvenil: 'Planif. juvenil',
        /* hornada F3.1: porteros, analista, coordinador de inferiores y entrenador juvenil */
        reflejos: 'Reflejos', colocacion: 'Colocación', juego_aereo: 'Juego aéreo', tecnica: 'Técnica',
        analisis_partidos: 'Análisis de partidos', debilidades: 'Debilidades', interpretacion: 'Interpretación', informes: 'Informes',
        tactica: 'Táctica', desarrollo: 'Desarrollo', evaluacion_juvenil: 'Evaluación juvenil',
        seguimiento_juvenil: 'Seguimiento juvenil',
        /* hornada F3.2: cuerpo médico (seguimiento del rehabilitador reutiliza
           la acepción clínica 'Seguimiento::medico', ya mapeada arriba) */
        rehabilitacion: 'Rehabilitación', tratamiento: 'Tratamiento',
        recuperacion_funcional: 'Recuperación funcional', readaptacion: 'Readaptación',
        /* hornada F3.3: scouting nacional (deteccion ya está mapeada arriba) */
        conocimiento: 'Conocimiento', evaluacion_tecnica: 'Evaluación técnica',
        evaluacion_potencial: 'Evaluación de potencial',
        /* hornada F3.4: scouting internacional (investigacion/evaluacion ya mapeadas) */
        conocimiento_int: 'Conocimiento internacional', oportunidades: 'Oportunidades',
        /* hornada F3.5: scouting juvenil (deteccion/evaluacion_potencial ya mapeados) */
        habilidades: 'Habilidades', proyeccion: 'Proyección' };
      const attrName = k => t(ATTR_ES[k] || k);
      const deptOrder = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      const byDept = {};
      D.staff.forEach(e => {
        const def = ROLES[e.id];
        if (!def) return;
        (byDept[def.dept] = byDept[def.dept] || []).push(e);
      });
      /* Bolsa de empleo (empleados F3.1): los puestos de la hornada marcados
         open en staffdef aparecen en su departamento aunque el club nunca los
         haya tenido — sin empleado son «puesto sin crear» y ofrecen el mercado
         de tres candidatos como cualquier vacante. */
      if (useStaff) Object.entries(ROLES).forEach(([id, def]) => {
        if (!def.open) return;
        (byDept[def.dept] = byDept[def.dept] || []).push({ id, role: def.name, tag: def.name, open: true });
      });
      const empCost = useStaff ? Object.values(s.staff2).reduce((a, x) => a + (x ? x.salary : 0), 0) : 0;
      const jubilaciones = useStaff ? Object.values(s.staff2).filter(x => x && x.retireAt - x.age <= 5).length : 0;

      const attrBars = emp => {
        const top = Object.entries(emp.attrs).sort((a, b) => b[1].v - a[1].v).slice(0, 3);
        return top.map(([k, a]) => `<div class="emp__attr"><span class="emp__attrk">${esc(attrName(k))}</span>
          <span class="emp__attrbar"><i style="width:${Math.round(a.v)}%"></i><u style="width:${Math.round(a.pot)}%"></u></span>
          <b>${Math.round(a.v)}</b><small>${a.pot}</small></div>`).join('');
      };

      /* Formación (F2): un curso por empleado — guía el aprendizaje, no lo
         compra. El en curso muestra progreso; los completados quedan de
         insignia y no se pueden repetir; el resto se puede inscribir si el
         club puede pagarlo y se cumplen los requisitos del curso. */
      const cursosHtml = (e, emp) => {
        if (!window.STAFF || !window.STAFFDEF || !L.canEnrollCourse) return '';
        const active = STAFF.activeCourse(emp);
        const doneIds = (emp.courses || []).filter(c => c.done);
        let html = `<div class="emp__courses"><div class="emp__coursest">${t('Formación')}</div>`;
        if (active) {
          const c = STAFFDEF.COURSES[active.id];
          if (c) {
            const pct = Math.round((active.total - active.left) / active.total * 100);
            html += `<div class="empcurso empcurso--active" data-curso="${active.id}">
              <div class="empcurso__info"><b>${esc(t(c.name))}</b>
                <span>${t('{n} semanas restantes', { n: active.left })}</span></div>
              <div class="empcurso__bar"><i style="width:${pct}%"></i></div>
            </div>`;
          }
        }
        if (doneIds.length) {
          html += `<div class="empcurso__done">${doneIds.map(c => {
            const c2 = STAFFDEF.COURSES[c.id];
            return c2 ? `<span class="empcurso__chip">${esc(t(c2.name))}</span>` : '';
          }).join('')}</div>`;
        }
        if (!active) {
          const rows = [];
          for (const cid of STAFF.coursesForRole(e.id)) {
            if (doneIds.some(c => c.id === cid)) continue;
            const c = STAFFDEF.COURSES[cid];
            if (!c) continue;
            const why = L.canEnrollCourse(e.id, cid);
            const coste = L.courseCost(cid);
            const temario = c.attrs[0] === '*' ? t('todas las características') : c.attrs.map(a => esc(attrName(a))).join(' · ');
            let btn;
            if (why === 'nivel') btn = `<button class="btn btn--ghost" disabled>${t('requiere nivel {n}', { n: c.minLevel })}</button>`;
            else btn = `<button class="btn btn--ghost" data-action="enroll-course" data-arg="${e.id}:${cid}" ${why ? 'disabled' : ''}>${t('Inscribir')} · ${mMoney(coste)}</button>`;
            rows.push(`<div class="empcurso" data-curso="${cid}">
              <div class="empcurso__info"><b>${esc(t(c.name))}</b>
                <span>${t('{n} semanas', { n: c.weeks })} · ${temario}</span></div>
              ${btn}
            </div>`);
          }
          html += rows.join('');
        }
        return html + '</div>';
      };

      const cardEmp = (e, emp) => {
        const def = ROLES[e.id];
        const spec = def && def.specs[emp.spec];
        const yearsLeft = emp.retireAt - emp.age;
        const sev = window.STAFF ? STAFF.severance(emp) : 0;
        return `<div class="emp">
          <div class="emp__head"><span class="emp__avatar">${G.portrait({ look: emp.look, photo: null })}</span>
            <div class="emp__id"><div class="emp__name">${esc(emp.name)}</div>
              <div class="emp__role">${esc(t(e.role))} · ${t('Nivel')} <b>${emp.level}</b>/10</div>
              <div class="emp__meta">${emp.age} ${t('años')} · ${mMoney(emp.salary)}/${t('año')} · ${t('contrato')} ${emp.contractYears} ${t('años')}</div>
            </div>
            ${yearsLeft <= 5 ? `<span class="emp__retire${yearsLeft <= 2 ? ' emp__retire--soon' : ''}">${t(yearsLeft <= 1 ? 'se jubila al final de la próxima temporada' : 'se jubila en {n} temporadas', { n: yearsLeft })}</span>` : ''}
          </div>
          ${spec ? `<div class="emp__spec"><b>${esc(t(spec.name))}</b> — ${esc(t(spec.desc))}</div>` : ''}
          <div class="emp__attrs">${attrBars(emp)}<span class="emp__attrsnote">${t('valor · potencial')}</span></div>
          ${cursosHtml(e, emp)}
          <div class="emp__foot">
            <button class="btn btn--danger" data-action="fire-staff" data-arg="${e.id}" ${sev > s.money ? 'disabled' : ''}>${t('Despedir')} · ${mMoney(sev)}</button>
          </div>
        </div>`;
      };

      const cardVacant = e => {
        const cands = L.staffMarket(e.id);
        return `<div class="emp emp--vacant">
          <div class="emp__head"><span class="emp__avatar emp__avatar--vacant"></span>
            <div class="emp__id"><div class="emp__name">${esc(t(e.role))}</div>
              <div class="emp__role emp__vacantxt">${t(e.open ? 'Puesto sin crear — el club no da cobertura a esta función' : 'Puesto vacante — el club no disfruta de sus ventajas')}</div>
            </div>
          </div>
          <div class="emp__cands">${cands.map((c, i) => {
            const def = ROLES[e.id];
            const spec = def && def.specs[c.spec];
            const costeFirma = Math.round(c.salary * 0.5 * 10) / 10;
            const best = Object.entries(c.attrs).sort((a, b) => b[1].v - a[1].v)[0];
            return `<div class="empcand${c.tag === 'elite' ? ' empcand--elite' : ''}">
              <div class="empcand__top"><b>${esc(c.name)}</b><span>${c.age} ${t('años')}</span></div>
              <div class="empcand__row">${t('Nivel')} <b>${c.level}</b>/10 · ${spec ? esc(t(spec.name)) : ''}${c.tag === 'elite' ? ' · ' + t('Élite') : ''}</div>
              <div class="empcand__row">${esc(attrName(best[0]))} ${Math.round(best[1].v)}/${best[1].pot}</div>
              <div class="empcand__row">${mMoney(c.salary)}/${t('año')}</div>
              <button class="btn" data-action="hire-staff" data-arg="${e.id}:${i}" ${costeFirma > s.money ? 'disabled' : ''}>${t('Fichar')} · ${mMoney(costeFirma)}</button>
            </div>`;
          }).join('')}</div>
        </div>`;
      };

      const sections = deptOrder.filter(d => byDept[d]).map(d => `
        <div class="empdept"><div class="empdept__name">${esc(t(DEPTS[d] || d))}</div>
          ${byDept[d].map(e => {
            const emp = useStaff ? s.staff2[e.id] : null;
            return emp ? cardEmp(e, emp) : cardVacant(e);
          }).join('')}
        </div>`).join('');

      return {
        tag: t('Empleados'), title: t('Cuerpo técnico y empleados'),
        html: `<div class="empbar"><span>${useStaff ? Object.values(s.staff2).filter(Boolean).length : 0} ${t('empleados')}</span>
            <span>${t('coste anual')} <b>${mMoney(Math.round(empCost))}</b></span>
            ${jubilaciones ? `<span class="empbar__warn">${t('{n} cerca de jubilarse', { n: jubilaciones })}</span>` : ''}
          </div>
          <p class="note">${t('Los profesionales del club aprenden trabajando: sus características crecen con las semanas hacia su potencial, y sus ventajas desaparecen si se marchan.')}</p>
          ${sections}`
      };
    },

    plantilla() {
      const s = S();
      const xi = new Set(s.xi);
      const order = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const rows = [...s.squad].sort((a, b) => order[a.pos] - order[b.pos] || b.med - a.med);
      return {
        tag: t('Plantilla'), title: `${t('Plantilla')} · ${L.team(U).name} ${D.season}`,
        html: `<div class="plantilla__bar"><p class="note">${t('Pulsa un jugador para ver su ficha.')}</p><button class="btn btn--ghost" data-open="filial">${t('Ver filial')}</button></div><table class="tbl"><thead><tr><th class="num">${t('Dorsal')}</th><th>${t('Jugador')}</th><th>${t('Demarcación')}</th><th class="num">${t('Media')}</th><th>${t('Moral')}</th><th>${t('Forma')}</th><th>${t('Estado')}</th></tr></thead>
          <tbody>${rows.map(p => `<tr class="is-click" data-action="open-ficha" data-arg="${p.id}">
            <td class="num">${p.num}</td>
            <td><strong>${esc(p.name)}</strong>${p.signed ? ` <span class="tag tag--new">${t('Nuevo')}</span>` : ''}</td>
            <td><span class="tag pos-${p.pos}">${t(POS[p.pos])}</span></td>
            <td class="num med">${p.med}</td><td>${meter(p.moral)}</td><td>${meter(p.form)}</td>
            <td>${p.injured ? `<span class="status status--bad">${t('Lesionado · {n} sem.', { n: p.injured })}</span>` : p.suspended ? `<span class="status status--bad">${t('Sancionado')}</span>` : xi.has(p.id) ? `<span class="status status--ok">${t('Titular')}</span>` : `<span class="status">${t('Suplente')}</span>`}</td>
          </tr>`).join('')}</tbody></table>`
      };
    },

    ficha(id) {
      const p = L.player(id);
      if (!p) return { tag: t('Ficha de jugador'), title: t('Ficha de jugador'), html: `<p class="note">${t('Jugador no encontrado.')}</p>` };
      const xi = new Set(S().xi);
      const bio = PCF.perfil.describe(p);
      const status = p.injured
        ? `<span class="status status--bad">${t('Lesionado · {n} sem.', { n: p.injured })}</span>`
        : p.suspended ? `<span class="status status--bad">${t('Sancionado')}</span>`
        : xi.has(p.id) ? `<span class="status status--ok">${t('Titular')}</span>` : `<span class="status">${t('Suplente')}</span>`;
      const chip = (k, v) => `<div class="ficha__chip"><span class="ficha__k">${k}</span><b>${v}</b></div>`;
      return {
        tag: t('Ficha de jugador'), title: `${p.num}. ${p.name}`,
        html: `<div class="ficha">
          <div class="ficha__head">
            <span class="ficha__num">${p.num}</span>
            <div class="ficha__chips">
              ${chip(t('Demarcación'), `<span class="tag pos-${p.pos}">${t(POS[p.pos])}</span>`)}
              ${chip(t('Edad'), p.age != null ? t('{n} años', { n: p.age }) : '—')}
              ${chip(t('Nacionalidad'), esc(p.nat || '—'))}
              ${chip(t('Media'), p.med)}
              ${chip(t('Estado'), status)}
            </div>
          </div>
          <div class="ficha__bio">${bio.map(sent => `<p>${sent}</p>`).join('')}</div>
          <div class="ficha__meters">
            <div class="ficha__meter"><span class="ficha__k">${t('Moral')}</span>${meter(p.moral)}</div>
            <div class="ficha__meter"><span class="ficha__k">${t('Forma')}</span>${meter(p.form)}</div>
          </div>
        </div>`
      };
    },

    filial() {
      const youth = youthList();
      /* El potencial oculto solo se insinúa: texto difuso + estrellas. */
      const tierOf = pot => pot >= 88 ? ['Proyecto de crack', 5]
        : pot >= 80 ? ['Mucho futuro', 4]
        : pot >= 72 ? ['Buena promesa', 3] : ['Por pulir', 2];
      const rows = youth.map(y => {
        const [label, stars] = tierOf(y.potential);
        const pr = L.potReadYouth ? L.potReadYouth(y) : null;
        const potTxt = pr ? ` · ${esc(t('Potencial {n}', { n: (pr.exact ? '' : '≈') + pr.pot }))}` : '';
        return `<div class="item"><span class="tag pos-${y.pos}">${t(POS_SHORT[y.pos])}</span>
          <div class="item__main"><div class="item__title">${esc(y.name)} <span class="item__media">${t('{n} años', { n: y.age })}</span></div>
          <div class="item__sub">${y.club ? `${esc(y.club)} · ` : ''}${t(label)}<span class="stars stars--inline">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span></span>${potTxt}</div></div>
          <button class="btn btn--go" data-action="promote" data-arg="${esc(y.id)}">${t('Subir al primer equipo')}</button></div>`;
      }).join('');
      return {
        tag: t('Filial'), title: `${t('Filial')} · ${L.team(U).name} ${D.season}`,
        html: youth.length
          ? `<p class="note">${t('Las promesas del club antes de su salto. El coordinador de cantera solo se moja con impresiones: el futuro no se ficha en certezas.')}</p><div class="list">${rows}</div>`
          : `<p class="note">${t('No hay juveniles destacados en el filial esta temporada. El coordinador sigue peinando los campos de la ciudad.')}</p>`
      };
    },

    /* ALINEACIÓN como pantalla propia: convocatoria de 18 + once + media de
       equipo. La tabla separa convocados y no convocados; los botones +/− de
       cada fila mueven al jugador, y el clic en la fila de un convocado lo
       selecciona para colocarlo en el campo (el mismo camino que la pizarra).
       No convive con el editor modal antiguo: este ES el editor del once. */
    alineacion() {
      const s = S();
      const slots = D.formations[s.formation];
      const xi = new Set(s.xi);
      const order = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const attr = (p, k) => (p.params && p.params[k]) || clamp(Math.round((p.med || 70) * 0.92), 40, 99);
      const demOf = id => {
        const i = s.xi.indexOf(id);
        return i >= 0 && slots[i] ? slots[i].pos : null;
      };
      const byPosMed = (a, b) => order[a.pos] - order[b.pos] || b.med - a.med;
      /* Las tres secciones del PCF: alineados (el once), convocados (la
         convocatoria sin hueco en el once) y no convocados. */
      const alineados = s.squad.filter(p => xi.has(p.id)).sort(byPosMed);
      const conv = s.squad.filter(p => L.isConvocado(p.id) && !xi.has(p.id)).sort(byPosMed);
      const noConv = s.squad.filter(p => !L.isConvocado(p.id)).sort(byPosMed);
      const totalConv = s.squad.filter(p => L.isConvocado(p.id)).length;
      const nFit = s.squad.filter(p => L.isConvocado(p.id) && !p.injured).length;

      const filaJ = p => {
        const enXi = xi.has(p.id);
        const enConv = L.isConvocado(p.id);
        const dem = demOf(p.id);
        const btn = enConv
          ? `<button class="ali__convbtn ali__convbtn--out" data-action="conv-toggle" data-arg="${p.id}" title="${esc(t('Sacar de la convocatoria'))}" aria-label="${esc(t('Sacar a {p} de la convocatoria', { p: p.short }))}">−</button>`
          : `<button class="ali__convbtn" data-action="conv-toggle" data-arg="${p.id}" title="${esc(t('Convocar para el partido'))}" aria-label="${esc(t('Convocar a {p}', { p: p.short }))}" ${p.injured ? 'disabled' : ''}>+</button>`;
        return `<tr class="tac-row tac-row--${p.pos.toLowerCase()}${enXi ? ' is-xi' : ''}${enXi && dem ? ' is-xi--' + dem.toLowerCase() : ''}${p.injured ? ' is-injured' : ''}${enConv ? '' : ' ali__row--out'}${selSlot === 'p' + p.id ? ' is-selected' : ''}" data-action="tac-player" data-arg="${p.id}" data-pid="${p.id}">
          <td class="num">${p.num}</td>
          <td class="tac-row__name">${esc(p.short)}${p.injured ? ` <span class="status status--bad">${t('Lesión')}</span>` : p.suspended ? ` <span class="status status--bad">${t('Sanción')}</span>` : ''}</td>
          <td class="num">${attr(p, 'EN')}</td><td class="num">${attr(p, 'VE')}</td><td class="num">${attr(p, 'RE')}</td>
          <td class="num">${attr(p, 'AG')}</td><td class="num">${attr(p, 'CA')}</td>
          <td class="num tac-row__med">${p.med}</td>
          <td class="num">${p.form}</td><td class="num">${p.moral}</td>
          <td class="tac-row__rol">${t(POS_SHORT[p.pos])}</td>
          <td class="tac-row__dem">${dem ? t(POS_SHORT[dem]) : '—'}</td>
          <td class="num ali__convcell">${btn}</td>
        </tr>`;
      };
      const sepRow = (txt, cls) => `<tr class="ali__sep ${cls}"><td colspan="13">${txt}</td></tr>`;

      const pitch = slots.map((sl, i) => {
        const p = L.player(s.xi[i]);
        return `<button class="slot${sl.pos === 'POR' ? ' slot--gk' : ''}${selSlot === i ? ' is-selected' : ''}${p && p.injured ? ' is-injured' : ''}"
            style="left:${sl.x}%;top:${sl.y}%" data-action="pick-slot" data-arg="${i}" data-pid="${p ? p.id : ''}">
          <span class="slot__shirt" style="${kitVars(p && p.pos === 'POR')}">${p ? p.num : '?'}</span><span class="slot__name">${p ? esc(p.short) : t('Vacío')}</span></button>`;
      }).join('');

      /* MEDIA EQUIPO: promedios del once por categoría PCF. El portero no
         arrastra sus números de campo a las medias de los demás — la
         categoría PORTERO es solo suya. */
      const xiP = s.xi.map(L.player).filter(Boolean);
      const campo = xiP.filter(p => p.pos !== 'POR');
      const portero = xiP.find(p => p.pos === 'POR');
      const avgOf = (list, k) => list.length ? Math.round(list.reduce((a, p) => a + attr(p, k), 0) / list.length) : 0;
      const medias = [
        ['Portero', portero ? attr(portero, 'PO') : 0],
        ['Pase', avgOf(campo, 'PA')],
        ['Regate', avgOf(campo, 'AG')],
        ['Remate', avgOf(campo, 'FE')],
        ['Entradas', avgOf(campo, 'EN')],
        ['Tiro', avgOf(campo, 'TI')]
      ];
      const mediaEq = xiP.length ? Math.round(xiP.reduce((a, p) => a + p.med, 0) / xiP.length) : 0;

      const selPlayer = typeof selSlot === 'string' && selSlot[0] === 'p' ? L.player(selSlot.slice(1)) : null;
      return {
        tag: t('Alineación'), title: `${t('Alineación y convocatoria')} · ${fName(s.formation)}`,
        html: `${alifamTabs('alineacion')}<div class="ali">
          <div class="ali__main">
            <div class="ali__bar">
              <span class="ali__count${totalConv >= L.MAX_CONV ? ' is-full' : ''}" data-tip="${esc(t('Con + y − mueves jugadores dentro y fuera de la convocatoria: solo los convocados pueden jugar el partido'))}">${t('Convocatoria')} <b>${totalConv}/${L.MAX_CONV}</b></span>
              <button class="btn" data-action="conv-auto" data-tip="${esc(t('Los 20 mejores sanos con al menos dos porteros'))}">${t('Convocatoria automática')}</button>
              <button class="btn" data-action="auto-xi" data-tip="${esc(t('El segundo entrenador elige el once entre los convocados'))}">${t('Alineación automática')}</button>
            </div>
            <div class="ali__tablewrap">
            <table class="tbl tac__table ali__table"><thead><tr>
              <th class="num">${t('Nº')}</th><th>${t('Jugador')}</th>
              <th class="num" title="${t('Entradas')}">${t('EN')}</th><th class="num" title="${t('Velocidad')}">${t('VE')}</th>
              <th class="num" title="${t('Resistencia')}">${t('RE')}</th><th class="num" title="${t('Regate')}">${t('AG')}</th>
              <th class="num" title="${t('Calidad')}">${t('CA')}</th><th class="num" title="${t('Media')}">${t('ME')}</th>
              <th class="num" title="${t('Estado de forma')}">${t('EF')}</th><th class="num" title="${t('Moral')}">${t('MO')}</th>
              <th title="${t('Demarcación natural')}">${t('Rol')}</th><th title="${t('Demarcación en el sistema')}">${t('Dem')}</th>
              <th class="num" title="${t('Convocatoria')}">${t('C')}</th>
            </tr></thead><tbody>
              ${sepRow(t('Alineados · {n}', { n: alineados.length }), 'ali__sep--xi')}
              ${alineados.map(filaJ).join('')}
              ${sepRow(t('Convocados · {n}', { n: conv.length }), 'ali__sep--in')}
              ${conv.map(filaJ).join('')}
              ${sepRow(t('Jugadores no convocados'), 'ali__sep--out')}
              ${noConv.map(filaJ).join('')}
            </tbody></table>
            </div>
          </div>
          <div class="ali__side">
            <div class="pitch ali__pitch">${G.pitchLines()}${pitch}</div>
            <div class="ali__media">
              <div class="ali__mediahead"><span>${t('Media equipo')}</span><b>${mediaEq}</b></div>
              ${medias.map(([k, v]) => `<div class="ali__medrow"><span class="ali__medk">${t(k)}</span><span class="ali__medbar"><i style="--v:${v}%"></i></span><b>${v}</b></div>`).join('')}
            </div>
            <div class="field ali__systems"><span class="field__label">${t('Sistema')}</span>${formationButtons()}</div>
            <p class="note ali__hint">${selPlayer
              ? t('Colocando a {p}: pulsa una posición del campo.', { p: `<strong>${esc(selPlayer.short)}</strong>` })
              : t('Pulsa un jugador y después otro para intercambiarlos, o una posición del campo.')}</p>
            ${nFit < 11 ? `<p class="note ali__warn">${t('¡Ojo! Hay menos de once convocados sanos: el segundo tendrá que improvisar.')}</p>` : ''}
          </div>
        </div>`
      };
    },

    /* ENTRENAMIENTO semanal: tabla por líneas con estrellas EF/ME al estilo
       del PCF7, una categoría de trabajo por jugador (tope 30) y el progreso
       hacia el próximo +1 visible en vivo. El modelo vive en league.js:
       trainWeek() rinde una vez por jornada de liga; aquí solo se asigna y
       se presenta. Las estrellas EF son el estado de forma y las ME la
       media, ambas sobre 5 (lectura del PCF7 adaptada a nuestros datos). */
    entrenamiento() {
      const s = S();
      const order = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const LINEA = { POR: 'Porteros', DEF: 'Defensas', MED: 'Centrocampistas', DEL: 'Delanteros' };
      const CAT_LABEL = {
        GEN: 'General', VE: 'Velocidad', RE: 'Resistencia', CA: 'Calidad', EF: 'E. forma',
        PO: 'Portero', PA: 'Pase', AG: 'Regate', FE: 'Remate', EN: 'Entradas', TI: 'Tiro'
      };
      const ATTR_LABEL = {
        VE: 'Velocidad', RE: 'Resistencia', CA: 'Calidad', PO: 'Portero', PA: 'Pase',
        AG: 'Regate', FE: 'Remate', EN: 'Entradas', TI: 'Tiro'
      };
      const rows = [...s.squad].sort((a, b) => order[a.pos] - order[b.pos] || b.med - a.med);
      const nEntrenando = L.trainingCount();

      const stars5 = v => {
        const n = clamp(Math.round(v / 20), 1, 5);
        return `<span class="stars stars--inline ent__stars">${'★'.repeat(n)}<span>${'★'.repeat(5 - n)}</span></span>`;
      };

      const filaJ = p => {
        const tr = (s.training || {})[p.id];
        const target = tr ? L.trainTargetOf(p) : null;
        const val = target && p.params && p.params[target] != null ? p.params[target] : null;
        const trab = !tr ? `<span class="muted">—</span>`
          : tr.cat === 'EF' ? `<span class="ent__work ent__work--ef"><em>${t('E. forma')}</em>${t('Recuperación')}</span>`
          : target ? `<span class="ent__work" title="${esc(t(CAT_LABEL[tr.cat]))}${tr.cat === 'GEN' ? ` ${esc(t('reparte en el punto más flojo'))}` : ''}: ${esc(t(ATTR_LABEL[target] || target))}"><em>${t(CAT_LABEL[tr.cat])}${tr.cat === 'GEN' ? ' →' : ''}</em><b>${target}</b> ${val != null ? val : '?'}</span>`
          : `<span class="muted">—</span>`;
        const pct = tr && tr.cat !== 'EF' ? Math.min(100, Math.round(tr.pts || 0)) : null;
        const prog = !tr ? `<span class="muted">—</span>`
          : tr.cat === 'EF' ? `<span class="ent__efnote" title="${esc(t('Gana forma cada semana y se desgasta menos en los partidos'))}">+${t('forma')}</span>`
          : `<span class="ent__progwrap" title="${esc(t('Progreso hacia el próximo punto'))}: ${pct}%"><span class="ent__prog"><i style="--v:${pct}%"></i></span><b>${pct}%</b></span>`;
        const opciones = [`<option value="">${t('Sin trabajo')}</option>`]
          .concat(L.TRAIN_CATS.map(c => `<option value="${c}"${tr && tr.cat === c ? ' selected' : ''}>${t(CAT_LABEL[c])}</option>`)).join('');
        return `<tr class="tac-row tac-row--${p.pos.toLowerCase()}${p.injured ? ' is-injured' : ''}${tr ? ' ent__row--on' : ''}">
          <td class="num">${p.num}</td>
          <td class="tac-row__name">${esc(p.short)}${p.injured ? ` <span class="status status--bad">${t('Lesión')}</span>` : p.suspended ? ` <span class="status status--bad">${t('Sanción')}</span>` : ''}</td>
          <td class="num">${p.age != null ? p.age : '—'}</td>
          <td class="ent__stcell" title="${esc(t('Estado de forma'))}: ${Math.round(p.form)}">${stars5(p.form)}</td>
          <td class="ent__stcell" title="${esc(t('Media'))}: ${p.med}">${stars5(p.med)}</td>
          <td class="ent__workcell">${trab}</td>
          <td class="ent__progcell">${prog}</td>
          <td class="ent__selcell"><select class="ent__sel" data-train="${p.id}" aria-label="${esc(t('Entrenamiento de {p}', { p: p.short }))}">${opciones}</select></td>
        </tr>`;
      };
      const sepRow = pos => `<tr class="ali__sep ent__sep"><td colspan="8">${t(LINEA[pos])}</td></tr>`;
      const cuerpo = ['POR', 'DEF', 'MED', 'DEL']
        .map(pos => sepRow(pos) + rows.filter(p => p.pos === pos).map(filaJ).join('')).join('');

      /* El preparador físico dirige todas las categorías en este modelo (no
         hay un técnico por categoría como en el PCF7 original): su nivel
         multiplica el ritmo de progreso de todo el mundo. */
      const prep = staffPerson('preparador');
      const lvl = L.level('preparador');
      const mul = (0.7 + 0.15 * lvl).toFixed(2);

      const conteo = {};
      Object.values(s.training || {}).forEach(tr => { conteo[tr.cat] = (conteo[tr.cat] || 0) + 1; });
      const resumen = L.TRAIN_CATS.filter(c => conteo[c])
        .map(c => `<span class="ent__cat">${t(CAT_LABEL[c])} <b>${conteo[c]}</b></span>`).join('');

      return {
        tag: t('Entrenamiento'), title: `${t('Entrenamiento')} · ${L.team(U).name} ${D.season}`,
        html: `${alifamTabs('entrenamiento')}<div class="ent">
          <div class="ent__main">
            <div class="ent__bar">
              <span class="ali__count${nEntrenando >= L.MAX_TRAIN ? ' is-full' : ''}">${t('Entrenando')} <b>${nEntrenando}/${L.MAX_TRAIN}</b></span>
              <button class="btn" data-action="train-auto" data-tip="${esc(t('El preparador asigna un plan sensato a los jugadores sin trabajo: porteros a portero, veteranos al estado de forma y el resto a su punto más flojo'))}">${t('Auto')}</button>
            </div>
            <div class="ent__tablewrap">
            <table class="tbl tac__table ent__table"><thead><tr>
              <th class="num">${t('Nº')}</th><th>${t('Jugador')}</th><th class="num">${t('Edad')}</th>
              <th title="${t('Estado de forma')}">${t('EF')}</th><th title="${t('Media')}">${t('ME')}</th>
              <th>${t('Entrenando')}</th><th>${t('Progreso')}</th><th>${t('Trabajo')}</th>
            </tr></thead><tbody>${cuerpo}</tbody></table>
            </div>
          </div>
          <div class="ent__side">
            <div class="ent__coach">
              <span class="ent__coachface">${G.portrait(prep)}</span>
              <div class="ent__coachinfo">
                <div class="ent__coachname">${esc(prep.name)}</div>
                <div class="ent__coachrole">${esc(t(prep.role))}</div>
                ${levelBars(Math.round(lvl))}
                <div class="ent__coacheff">${t('Ritmo de progreso')} <b>×${mul}</b></div>
              </div>
              
            </div>
            ${resumen ? `<div class="ent__cats"><span class="ent__catsk">${t('Reparto del trabajo')}</span>${resumen}</div>` : ''}
            <p class="note">${t('Cada jugador trabaja una sola categoría y el esfuerzo rinde una vez por jornada de liga. Los jóvenes progresan mucho más rápido que los veteranos, y pulir un atributo ya excelso cuesta más: la media sube un punto por cada tres de mejora en lo relevante de su demarcación. Los lesionados no entrenan mientras dure la baja.')}</p>
            <p class="note">${t('GENERAL reparte el trabajo en el punto más flojo de cada momento; E. FORMA no sube atributos pero acelera la recuperación semanal y reduce el desgaste de los titulares.')}</p>
          </div>
        </div>`
      };
    },

    /* LESIONADOS: la enfermería del PCF7. Tabla por líneas con la plantilla
       entera y el estado de cada uno (sano o tipo de lesión), semanas de
       baja con el progreso de la recuperación, coste semanal del fisio y
       coste restante; el seguro se contrata y se cancela desde la propia
       fila. Panel lateral con el médico — que aquí gobierna tanto la
       prevención como la recuperación —, el resumen económico de la
       enfermería y notas honestas de la mecánica. El modelo vive en
       league.js: injuriesWeek() corre una vez por jornada de liga. */
    lesionados() {
      const s = S();
      const order = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const LINEA = { POR: 'Porteros', DEF: 'Defensas', MED: 'Centrocampistas', DEL: 'Delanteros' };
      const rows = [...s.squad].sort((a, b) => order[a.pos] - order[b.pos] || b.med - a.med);

      /* Importes pequeños: las primas son fracciones de millón. En pesetas
         se muestran con un decimal de millón (0,5 M pts) y en euros en
         unidades (3.005 €), porque en millones de euros se redondearían a 0. */
      const fmtCoste = n => {
        if (Math.abs(n) >= 1) return mMoney(n);
        if (!useEuros()) return `${numDec1(Math.round(n * eraK() * 10) / 10)} ${unitM()}`;
        return `${I.number(Math.round(n * 1e6 * eraK() / PTA_EURO))} €`;
      };

      const insCell = p => {
        const prima = L.insurePremium(p);
        if (L.isInsured(p.id)) {
          return `<button class="les__ins les__ins--on" data-action="ins-toggle" data-arg="${p.id}" data-tip="${esc(t('Cancelar la póliza de {p}', { p: p.short }))}" title="${esc(t('Cancelar la póliza'))}">✓ ${fmtCoste(prima)}/${t('sem')}</button>`;
        }
        if (p.injured) {
          return `<span class="les__ins les__ins--off" title="${esc(t('Las aseguradoras no cubren lesiones ya diagnosticadas'))}">—</span>`;
        }
        return `<button class="les__ins" data-action="ins-toggle" data-arg="${p.id}" data-tip="${esc(t('Asegurar a {p}: la aseguradora pagará íntegro su tratamiento si se lesiona', { p: p.short }))}" title="${esc(t('Contratar póliza'))}">${fmtCoste(prima)}/${t('sem')}</button>`;
      };

      const filaJ = p => {
        const inj = L.injuryInfo(p);
        const sev = inj ? (inj.cost >= 3 ? 'grave' : inj.cost === 2 ? 'media' : 'leve') : '';
        const estado = inj
          ? `<span class="les__inj les__inj--${sev}">${esc(t(inj.name))}</span>`
          : `<span class="status status--ok">${t('Sano')}</span>`;
        const pct = inj ? clamp(Math.round((1 - inj.weeks / inj.total) * 100), 0, 100) : 0;
        const semanas = inj
          ? `<span class="ent__progwrap" title="${esc(t('Recuperación') + ': ' + pct + '%')}"><b class="les__weeks">${inj.weeks}/${inj.total}</b><span class="ent__prog les__prog"><i style="--v:${pct}%"></i></span></span>`
          : '<span class="muted">—</span>';
        return `<tr class="tac-row tac-row--${p.pos.toLowerCase()}${inj ? ' les__row--inj' : ''}${!inj && L.isInsured(p.id) ? ' les__row--ins' : ''}">
          <td class="num">${p.num}</td>
          <td class="tac-row__name">${esc(p.short)}</td>
          <td class="les__statecell">${estado}</td>
          <td class="les__weekcell">${semanas}</td>
          <td class="num les__cost">${inj ? mMoney(inj.cost) : '<span class="muted">—</span>'}</td>
          <td class="num les__cost">${inj ? mMoney(inj.restante) : '<span class="muted">—</span>'}</td>
          <td class="les__inscell">${insCell(p)}</td>
        </tr>`;
      };
      const sepRow = pos => `<tr class="ali__sep ent__sep"><td colspan="7">${t(LINEA[pos])}</td></tr>`;
      const cuerpo = ['POR', 'DEF', 'MED', 'DEL']
        .map(pos => sepRow(pos) + rows.filter(p => p.pos === pos).map(filaJ).join('')).join('');

      /* El médico previene en el partido y acelera la recuperación semanal
         por nivel. La hornada F3.2 suma el cuerpo médico opcional: fisio y
         rehabilitador contratables aceleran las bajas de su familia de
         lesión — sus fichas compactas se muestran bajo la del médico con el
         efecto de su especialidad, y la gramática se explica en la nota. */
      const med = staffPerson('medico');
      const lvl = L.level('medico');
      const riesgo = Math.round((0.2 - (lvl - 3) * 0.04) * 100);
      const recup = lvl * 10;

      /* Cuerpo médico de la hornada: tarjeta compacta por profesional
         contratado con la descripción del efecto real de su especialidad
         (el efecto lo calcula scopedRecovery en league.js por familia). */
      const cuerpoMedico = ['fisioterapeuta', 'rehabilitador'].map(rid => {
        const emp = window.STAFF && s.staff2 ? s.staff2[rid] : null;
        const def = window.STAFFDEF ? STAFFDEF.ROLES[rid] : null;
        if (!emp || !def) return '';
        const spec = def.specs[emp.spec];
        return `<div class="ent__coach les__medic" data-medic="${rid}">
          <span class="ent__coachface">${G.portrait({ look: emp.look, photo: null })}</span>
          <div class="ent__coachinfo">
            <div class="ent__coachname">${esc(emp.name)}</div>
            <div class="ent__coachrole">${esc(t(def.name))}</div>
            ${spec ? `<div class="ent__coacheff les__medicspec"><b>${esc(t(spec.name))}</b> — ${esc(t(spec.desc))}</div>` : ''}
          </div>
        </div>`;
      }).join('');

      const lesionados = rows.filter(p => p.injured);
      const costeSem = lesionados.reduce((sum, p) => sum + (L.injuryInfo(p) || { cost: 0 }).cost, 0);
      const costeRest = lesionados.reduce((sum, p) => sum + (L.injuryInfo(p) || { restante: 0 }).restante, 0);
      const semanasTot = lesionados.reduce((sum, p) => sum + p.injured, 0);
      const asegurados = rows.filter(p => L.isInsured(p.id));
      const primasSem = asegurados.reduce((sum, p) => sum + L.insurePremium(p), 0);

      return {
        tag: t('Lesionados'), title: `${t('Lesionados')} · ${L.team(U).name} ${D.season}`,
        html: `${alifamTabs('lesionados')}<div class="les">
          <div class="les__main">
            <div class="ent__bar les__bar">
              <span class="les__chip${lesionados.length ? ' les__chip--bad' : ''}">${lesionados.length ? t(lesionados.length > 1 ? '{n} lesionados' : '1 lesionado', { n: lesionados.length }) : t('Plantilla sana')}</span>
              ${costeSem ? `<span class="les__chip">${t('Fisio')} <b>${mMoney(costeSem)}/${t('sem')}</b></span>` : ''}
              <span class="les__chip${asegurados.length ? ' les__chip--gold' : ''}">${t('Asegurados')} <b>${asegurados.length}</b>${asegurados.length ? ` · ${fmtCoste(primasSem)}/${t('sem')}` : ''}</span>
            </div>
            <div class="ent__tablewrap les__tablewrap">
            <table class="tbl tac__table ent__table les__table"><thead><tr>
              <th class="num">${t('Nº')}</th><th>${t('Jugador')}</th><th>${t('Estado')}</th>
              <th>${t('Semanas')}</th><th class="num" title="${t('Coste semanal del tratamiento')}">${t('Fisio/sem')}</th>
              <th class="num" title="${t('Coste total que queda de tratamiento')}">${t('Coste')}</th><th>${t('Seguro')}</th>
            </tr></thead><tbody>${cuerpo}</tbody>
            <tfoot><tr class="est__total">
              <td></td><td>${t('TOTAL EQUIPO')}</td><td></td>
              <td class="num">${semanasTot || '—'}</td>
              <td class="num">${costeSem ? fmtCoste(costeSem) : '—'}</td>
              <td class="num">${costeRest ? fmtCoste(costeRest) : '—'}</td>
              <td class="num">${primasSem ? fmtCoste(primasSem) + '/' + t('sem') : '—'}</td>
            </tr></tfoot></table>
            </div>
          </div>
          <div class="ent__side les__side">
            <div class="ent__coach">
              <span class="ent__coachface">${G.portrait(med)}</span>
              <div class="ent__coachinfo">
                <div class="ent__coachname">${esc(med.name)}</div>
                <div class="ent__coachrole">${esc(t(med.role))}</div>
                ${levelBars(Math.round(lvl))}
                <div class="ent__coacheff">${t('Riesgo de lesión')} <b>~${riesgo}%</b></div>
                <div class="ent__coacheff">${t('Recuperación acelerada')} <b>${recup}%/${t('sem')}</b></div>
              </div>

            </div>
            ${cuerpoMedico}
            <p class="note">${t('Las lesiones nacen en los partidos y cada tipo tiene su duración y su coste de tratamiento, que se descuenta de la caja al pasar la jornada. El médico baja el riesgo en partido y cada semana puede acortar las bajas una semana extra.')}</p>
            <p class="note">${t('El fisioterapeuta y el especialista en rehabilitación, si el club cubre esos puestos en Empleados, acortan las bajas de su familia: musculares, articulares o graves. Su trabajo suma con el del médico hasta un tope — una lesión grave siempre es un contratiempo serio.')}</p>
            <p class="note">${t('El seguro se contrata por jugador y cubre ÍNTEGRO el coste del tratamiento mientras dure la baja; la prima se paga cada semana, se lesionen o no. No se puede asegurar a quien ya está lesionado. Los lesionados no entrenan ni entran en la convocatoria hasta el alta.')}</p>
          </div>
        </div>`
      };
    },

    /* ---------- ESTADÍSTICAS ----------
       Registro de la plantilla del usuario. La tabla va por líneas y el pie
       TOTAL EQUIPO es siempre la suma literal de las filas. Las columnas sin
       fuente exacta del guion se declaran como estimaciones del modelo ligero
       en el panel lateral: no se disfrazan de telemetría real. */
    estadisticas() {
      const s = S();
      const posOrd = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const lineas = [['POR', 'PORTEROS'], ['DEF', 'DEFENSAS'], ['MED', 'MEDIOCENTROS'], ['DEL', 'DELANTEROS']];
      const orden = [...s.squad].sort((a, b) => posOrd[a.pos] - posOrd[b.pos] || b.med - a.med || a.name.localeCompare(b.name));
      const rows = orden.map(p => ({ p, st: L.statsOf(p.id) }));
      const total = rows.reduce((a, r) => {
        Object.keys(r.st).forEach(k => { a[k] = (a[k] || 0) + (r.st[k] || 0); });
        return a;
      }, {});
      const played = Object.keys(s.matchStats || {}).length;
      const xi = new Set(s.xi.filter(Boolean));
      const topG = [...rows].sort((a, b) => b.st.g - a.st.g || b.st.tiros - a.st.tiros)[0];
      const topM = [...rows].sort((a, b) => b.st.mj - a.st.mj)[0];
      const topJ = [...rows].sort((a, b) => b.st.jp - a.st.jp || b.st.g - a.st.g)[0];
      const num = n => String(Math.round(n || 0));
      const estado = p => p.injured ? `<span class="est__flag est__flag--inj">${t('Lesión')}</span>`
        : p.suspended ? `<span class="est__flag">${t('Sanción')}</span>` : '';
      const bodyRows = lineas.map(([pos, label]) => {
        const grp = rows.filter(r => r.p.pos === pos);
        if (!grp.length) return '';
        return `<tr class="ent__sep"><td colspan="13">${t(label)}</td></tr>` + grp.map(({ p, st }) => `
          <tr class="est__row ${xi.has(p.id) ? 'est__row--xi' : ''} ${st.jp ? 'est__row--jp' : ''}" title="${esc(p.name)}${st.jp ? ` · ${t('Jugador del partido {n} veces', { n: st.jp })}` : ''}">
            <td class="num est__dorsal">${p.num || ''}</td>
            <td class="est__name"><b>${esc(p.short)}</b>${estado(p)}</td>
            <td class="num">${num(st.pj)}</td>
            <td class="num">${num(st.mj)}</td>
            <td class="num">${num(st.poses)}</td>
            <td class="num est__jp">${num(st.jp)}</td>
            <td class="num est__gol">${num(st.g)}</td>
            <td class="num">${num(st.tiros)}</td>
            <td class="num">${num(st.pases)}</td>
            <td class="num">${num(st.entradas)}</td>
            <td class="num">${num(st.paradas)}</td>
            <td class="num est__ta">${num(st.ta)}</td>
            <td class="num est__exp">${num(st.exp)}</td>
          </tr>`).join('');
      }).join('');
      const leader = (r, key) => r && r.st[key] ? `${esc(r.p.short)} <b>${num(r.st[key])}</b>` : `<span class="est__none">${t('—')}</span>`;
      return {
        tag: t('Estadísticas'), title: `${t('Estadísticas')} · ${L.team(U).name} ${D.season}`,
        html: `${alifamTabs('estadisticas')}
        <div class="est">
          <div class="est__main">
            <div class="ent__bar est__bar">
              <span class="les__chip">${t('Partidos oficiales')} <b>${played}</b></span>
              <span class="les__chip les__chip--gold">${t('Todas las competiciones')}</span>
              <span class="les__chip">${t('Titulares')} <b>${xi.size}/11</b></span>
              <span class="est__barspace"></span>
              <span class="est__note">${t('PJ/MJ exactos salvo expulsión; no hay sustituciones en vivo')}</span>
            </div>
            <div class="est__tablewrap">
              <table class="tac__table est__table">
                <thead><tr>
                  <th class="num">Nº</th><th>${t('Jugador')}</th>
                  <th class="num" title="${t('Partidos jugados')}">PJ</th>
                  <th class="num" title="${t('Minutos jugados')}">MJ</th>
                  <th class="num" title="${t('Minutos de posesión del balón')}">POS</th>
                  <th class="num" title="${t('Veces jugador del partido')}">JP</th>
                  <th class="num" title="${t('Goles')}">GOL</th>
                  <th class="num" title="${t('Tiros estimados')}">TI</th>
                  <th class="num" title="${t('Pases buenos estimados')}">PAS</th>
                  <th class="num" title="${t('Entradas buenas estimadas')}">ENT</th>
                  <th class="num" title="${t('Paradas estimadas (porteros)')}">PAR</th>
                  <th class="num" title="${t('Tarjetas amarillas')}">TA</th>
                  <th class="num" title="${t('Expulsiones')}">EXP</th>
                </tr></thead>
                <tbody>${bodyRows}</tbody>
                <tfoot>
                  <tr class="est__total">
                    <td></td><td>${t('TOTAL EQUIPO')}</td>
                    <td class="num">${num(total.pj)}</td><td class="num">${num(total.mj)}</td>
                    <td class="num">${num(total.poses)}</td><td class="num">${num(total.jp)}</td>
                    <td class="num">${num(total.g)}</td><td class="num">${num(total.tiros)}</td>
                    <td class="num">${num(total.pases)}</td><td class="num">${num(total.entradas)}</td>
                    <td class="num">${num(total.paradas)}</td><td class="num">${num(total.ta)}</td>
                    <td class="num">${num(total.exp)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
          <div class="est__side">
            <div class="est__fact"><span>${t('Máximo goleador')}</span><strong>${leader(topG, 'g')}</strong></div>
            <div class="est__fact"><span>${t('Más minutos')}</span><strong>${leader(topM, 'mj')}</strong></div>
            <div class="est__fact"><span>${t('Más veces JP')}</span><strong>${leader(topJ, 'jp')}</strong></div>
            <div class="est__fact"><span>${t('Goles del equipo')}</span><strong><b>${num(total.g)}</b></strong></div>
            <div class="est__fact"><span>${t('Expulsiones')}</span><strong><b>${num(total.exp)}</b></strong></div>
            <div class="est__honesty">
              <h3>${t('Cómo se cuenta')}</h3>
              <p>${t('PJ, goles, amarillas y expulsiones salen del guion narrado del partido. Los minutos son 90 por titular — no hay cambios en vivo — y descuentan la roja si llega.')}</p>
              <p>${t('Posesión son minutos con balón, no porcentaje. Tiros, pases, entradas, paradas y posesión son estimaciones consistentes del modelo ligero a partir del marcador, la fuerza rival y los atributos; se sortean una vez y quedan guardadas.')}</p>
              <p>${t('JP es el jugador del partido elegido por el rendimiento interno. El detalle por partido queda registrado para alimentar la futura Calificación.')}</p>
              <p>${t('Las rojas sancionan un partido oficial. Cuentan Liga y copas; el log conserva la competición para un futuro filtro Liga/Copas como el del PCF7 original.')}</p>
            </div>
          </div>
        </div>`
      };
    },

    /* ---------- SEGUROS ----------
       Contratos y pólizas de la plantilla: tabla por líneas con atributos,
       edad, sueldo semanal del contrato y la celda de seguro (la misma
       póliza que en lesionados — las dos pantallas son dos ventanas al
       mismo contrato). El pie TOTAL EQUIPO suma literalmente las filas:
       SUELDO SEMANAL es la masa salarial y COSTE SEMANAL la suma de
       sueldos y primas. El panel lateral declara cómo se fijan los
       sueldos y qué cubre la póliza, sin disfrazar nada. */
    seguros() {
      const s = S();
      const posOrd = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const lineas = [['POR', 'PORTEROS'], ['DEF', 'DEFENSAS'], ['MED', 'MEDIOCENTROS'], ['DEL', 'DELANTEROS']];
      const orden = [...s.squad].sort((a, b) => posOrd[a.pos] - posOrd[b.pos] || b.med - a.med || a.name.localeCompare(b.name));

      /* Los sueldos tienen un decimal de millón: en pesetas se muestran con
         decimal (3,9 M pts) y en euros en unidades (23.448 €), porque en
         millones de euros se redondearían a cero. */
      const fmtSueldo = n => {
        if (!useEuros()) return `${numDec1(Math.round(n * eraK() * 10) / 10)} ${unitM()}`;
        return `${I.number(Math.round(n * 1e6 * eraK() / PTA_EURO))} €`;
      };
      const attr = (p, k) => (p.params && p.params[k]) || clamp(Math.round((p.med || 70) * 0.92), 40, 99);
      const aseg = p => L.isInsured(p.id);
      const prima = p => L.insurePremium(p);

      const segCell = p => {
        const pr = prima(p);
        if (aseg(p)) {
          return `<button class="les__ins les__ins--on" data-action="ins-toggle" data-arg="${p.id}" data-tip="${esc(t('Cancelar la póliza de {p}', { p: p.short }))}" title="${esc(t('Cancelar la póliza'))}">✓ ${fmtSueldo(pr)}/${t('sem')}</button>`;
        }
        if (p.injured) {
          return `<span class="les__ins les__ins--off" title="${esc(t('Las aseguradoras no cubren lesiones ya diagnosticadas'))}">—</span>`;
        }
        return `<button class="les__ins" data-action="ins-toggle" data-arg="${p.id}" data-tip="${esc(t('Asegurar a {p}: la aseguradora pagará su tratamiento y su sueldo durante la baja', { p: p.short }))}" title="${esc(t('Contratar póliza'))}">${fmtSueldo(pr)}/${t('sem')}</button>`;
      };

      const filaJ = p => {
        const inj = L.injuryInfo(p);
        const estado = inj
          ? `<span class="les__inj les__inj--${inj.cost >= 3 ? 'grave' : inj.cost === 2 ? 'media' : 'leve'}" title="${esc(t(inj.name))}: ${inj.weeks} ${t('sem. restantes')}">${t('Lesión')} ${inj.weeks}</span>`
          : p.suspended ? `<span class="status status--bad">${t('Sanción')}</span>`
          : `<span class="status status--ok">${t('Sano')}</span>`;
        return `<tr class="tac-row tac-row--${p.pos.toLowerCase()}${inj ? ' les__row--inj' : ''}${!inj && aseg(p) ? ' les__row--ins' : ''}" title="${esc(p.name)}">
          <td class="num est__dorsal">${p.num}</td>
          <td class="tac-row__name seg__name">${esc(p.short)}</td>
          <td class="num">${p.age != null ? p.age : '—'}</td>
          <td class="num seg__attr">${attr(p, 'VE')}</td><td class="num seg__attr">${attr(p, 'RE')}</td>
          <td class="num seg__attr">${attr(p, 'AG')}</td><td class="num seg__attr">${attr(p, 'CA')}</td>
          <td class="num tac-row__med">${p.med}</td>
          <td class="num seg__wage">${fmtSueldo(L.wageOf(p))}</td>
          <td class="seg__statecell">${estado}</td>
          <td class="les__inscell">${segCell(p)}</td>
        </tr>`;
      };
      const sepRow = pos => `<tr class="ent__sep"><td colspan="11">${t(lineas.find(l => l[0] === pos)[1])}</td></tr>`;
      const bodyRows = lineas.map(([pos]) => {
        const grp = orden.filter(p => p.pos === pos);
        if (!grp.length) return '';
        return sepRow(pos) + grp.map(filaJ).join('');
      }).join('');

      const sueldosSem = orden.reduce((sum, p) => sum + L.wageOf(p), 0);
      const asegurados = orden.filter(p => aseg(p));
      const primasSem = asegurados.reduce((sum, p) => sum + prima(p), 0);
      const coberturaSem = asegurados.filter(p => p.injured)
        .reduce((sum, p) => sum + L.wageOf(p) + (L.injuryInfo(p) || { cost: 0 }).cost, 0);
      const r1 = n => Math.round(n * 10) / 10;

      return {
        tag: t('Seguros'), title: `${t('Seguros')} · ${L.team(U).name} ${D.season}`,
        html: `${alifamTabs('seguros')}<div class="segr">
          <div class="seg__main">
            <div class="ent__bar seg__bar">
              <span class="les__chip les__chip--gold">${t('Masa salarial')} <b>${fmtSueldo(r1(sueldosSem))}</b>/${t('sem')}</span>
              <span class="les__chip">${t('Primas')} <b>${fmtSueldo(r1(primasSem))}</b>/${t('sem')}</span>
              <span class="les__chip${asegurados.length ? ' les__chip--gold' : ''}">${t('Asegurados')} <b>${asegurados.length}/${orden.length}</b></span>
              ${coberturaSem > 0 ? `<span class="les__chip les__chip--bad">${t('La aseguradora paga')} <b>${fmtSueldo(r1(coberturaSem))}</b>/${t('sem')}</span>` : ''}
            </div>
            <div class="est__tablewrap seg__tablewrap">
              <table class="tac__table est__table seg__table">
                <thead><tr>
                  <th class="num">${t('Nº')}</th><th>${t('Jugador')}</th>
                  <th class="num" title="${t('Edad')}">${t('Edad')}</th>
                  <th class="num" title="${t('Velocidad')}">${t('VE')}</th>
                  <th class="num" title="${t('Resistencia')}">${t('RE')}</th>
                  <th class="num" title="${t('Regate')}">${t('AG')}</th>
                  <th class="num" title="${t('Calidad')}">${t('CA')}</th>
                  <th class="num" title="${t('Media')}">${t('ME')}</th>
                  <th class="num" title="${t('Sueldo semanal del contrato')}">${t('Sueldo')}/${t('sem')}</th>
                  <th title="${t('Estado')}">${t('Estado')}</th>
                  <th title="${t('Prima semanal de la póliza')}">${t('Seguro')}</th>
                </tr></thead>
                <tbody>${bodyRows}</tbody>
                <tfoot>
                  <tr class="est__total">
                    <td></td><td>${t('TOTAL EQUIPO')}</td>
                    <td colspan="6" class="seg__totlabel">${primasSem > 0 ? `${t('con primas')}: ${fmtSueldo(r1(sueldosSem + primasSem))}/${t('sem')}` : ''}</td>
                    <td class="num seg__wage">${fmtSueldo(r1(sueldosSem))}</td>
                    <td></td>
                    <td class="num">${primasSem > 0 ? fmtSueldo(r1(primasSem)) : '—'}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
          <div class="est__side seg__side">
            <div class="est__fact"><span>${t('Masa salarial')}</span><strong><b>${fmtSueldo(r1(sueldosSem))}</b>/${t('sem')}</strong></div>
            <div class="est__fact"><span>${t('Coste con primas')}</span><strong><b>${fmtSueldo(r1(sueldosSem + primasSem))}</b>/${t('sem')}</strong></div>
            <div class="est__fact"><span>${t('Asegurados')}</span><strong><b>${asegurados.length}</b>/${orden.length}</strong></div>
            <div class="est__fact"><span>${t('Cobertura en curso')}</span><strong>${coberturaSem > 0 ? `<b>${fmtSueldo(r1(coberturaSem))}/${t('sem')}</b>` : `<span class="est__none">${t('—')}</span>`}</strong></div>
            <div class="est__honesty">
              <h3>${t('Cómo se fijan los sueldos')}</h3>
              <p>${t('Cada jugador firma un contrato al llegar según su calidad y su edad — la misma curva en todo el mercado — y el contrato queda congelado mientras dure: entrenar y mejorar la media no lo renegocia. Las estrellas cuestan mucho más que un juvenil del filial.')}</p>
              <p>${t('La factura de nóminas de cada jornada es la suma real de los contratos de la plantilla más el cuerpo técnico: fichar a una estrella infla la factura con su sueldo de verdad.')}</p>
              <h3>${t('Qué cubre la póliza')}</h3>
              <p>${t('La prima es el 15% del sueldo y se paga cada semana, se lesione o no. Mientras dure la baja, la aseguradora paga ÍNTEGRO el tratamiento del fisio e ÍNTEGRO el sueldo del lesionado. No se puede asegurar a quien ya está lesionado.')}</p>
              <p>${t('Las lesiones nacen en los partidos: son los titulares quienes se exponen. Asegurar al banquillo entero sale caro para lo que arriesga.')}</p>
            </div>
          </div>
        </div>`
      };
    },

    /* ---------- CALIFICACIÓN ----------
       Las notas de prensa tras cada partido: tabla por líneas con la media
       de la temporada, las últimas cinco notas en fichas de color y el mejor
       y peor partido de cada jugador con su rival. La prensa solo cubre a
       los titulares — los relevos son pre-partido y no hay sustituciones en
       vivo — y su juicio mueve la moral (efecto real, declarado en el panel
       de honestidad). El pie TOTAL EQUIPO suma literalmente las filas. */
    calificacion() {
      const s = S();
      const posOrd = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const lineas = [['POR', 'PORTEROS'], ['DEF', 'DEFENSAS'], ['MED', 'MEDIOCENTROS'], ['DEL', 'DELANTEROS']];
      const orden = [...s.squad].sort((a, b) => posOrd[a.pos] - posOrd[b.pos] || b.med - a.med || a.name.localeCompare(b.name));
      const rows = orden.map(p => ({ p, rg: L.ratingsOf(p.id) }));

      const rivalDe = e => {
        const pl = s.played && s.played[e];
        if (!pl) return null;
        const tm = L.team(pl.h === U ? pl.a : pl.h);
        return tm ? (tm.short || tm.name) : null;
      };
      const resDe = e => {
        const pl = s.played && s.played[e];
        if (!pl) return '';
        const ug = pl.h === U ? pl.hg : pl.ag, rg = pl.h === U ? pl.ag : pl.hg;
        return `${ug}-${rg}`;
      };
      const tone = n => n >= 8 ? 'top' : n >= 6 ? 'ok' : n === 5 ? 'mid' : 'bad';
      const chip = (n, tip) => `<span class="cal__n cal__n--${tone(n)}"${tip ? ` title="${esc(tip)}"` : ''}>${n}</span>`;
      const dec1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
      const ficha = (ent) => {
        if (!ent) return `<span class="est__none">${t('—')}</span>`;
        const rv = rivalDe(ent.e);
        return `<b class="cal__n-inline cal__n--${tone(ent.n)}">${ent.n}</b> <span class="cal__vs">${rv ? esc(rv) : ''}</span>`;
      };

      /* Barrido único del log para las fichas de cabecera y el último parte. */
      let cubiertos = 0, elogios = 0, suspensos = 0, ultimoE = -1;
      Object.entries(s.matchStats || {}).forEach(([k, m]) => {
        const vals = Object.values(m.rows || {}).map(r => r.press).filter(v => v != null);
        if (!vals.length) return;
        cubiertos++;
        elogios += vals.filter(v => v >= 9).length;
        suspensos += vals.filter(v => v <= 3).length;
        ultimoE = Math.max(ultimoE, Number(k));
      });

      const bodyRows = lineas.map(([pos, label]) => {
        const grp = rows.filter(r => r.p.pos === pos);
        if (!grp.length) return '';
        return `<tr class="ent__sep"><td colspan="7">${t(label)}</td></tr>` + grp.map(({ p, rg }) => {
          const ultimas = rg.last.slice().reverse();
          const celdaU = rg.n
            ? `<span class="cal__notes">${ultimas.map(x => chip(x.n, `${esc(rivalDe(x.e) || '')} ${resDe(x.e)}`)).join('')}</span>`
            : `<span class="est__none" title="${esc(t('La prensa aún no le ha visto jugar esta temporada'))}">${t('sin notas')}</span>`;
          return `<tr class="est__row cal__row${rg.n && rg.avg >= 7 ? ' cal__row--star' : ''}${rg.n && rg.avg < 5 ? ' cal__row--cold' : ''}" title="${esc(p.name)}">
            <td class="num est__dorsal">${p.num || ''}</td>
            <td class="est__name"><b>${esc(p.short)}</b></td>
            <td class="num">${rg.n}</td>
            <td class="num cal__avg${rg.n ? ` cal__n--${tone(Math.round(rg.avg))}` : ''}">${rg.n ? dec1(rg.avg) : '—'}</td>
            <td class="cal__last">${celdaU}</td>
            <td class="num cal__bw">${ficha(rg.best)}</td>
            <td class="num cal__bw">${ficha(rg.worst)}</td>
          </tr>`;
        }).join('');
      }).join('');

      const totPJ = rows.reduce((a, r) => a + r.rg.n, 0);
      const totSum = rows.reduce((a, r) => a + r.rg.sum, 0);
      const totAvg = totPJ ? totSum / totPJ : 0;
      const flat = [];
      rows.forEach(r => { if (r.rg.best) flat.push({ p: r.p, ...r.rg.best, kind: 'best' }); if (r.rg.worst) flat.push({ p: r.p, ...r.rg.worst, kind: 'worst' }); });
      const teamBest = flat.filter(x => x.kind === 'best').sort((a, b) => b.n - a.n)[0];
      const teamWorst = flat.filter(x => x.kind === 'worst').sort((a, b) => a.n - b.n)[0];

      /* Líderes del panel: exigen un mínimo de partidos para que una sola
         tarde buena o mala no corone a nadie. */
      const conBase = rows.filter(r => r.rg.n >= 3);
      const mejorMedia = [...conBase].sort((a, b) => b.rg.avg - a.rg.avg)[0];
      const racha = r => r.rg.last.length >= 2 ? r.rg.last.reduce((a, x) => a + x.n, 0) / r.rg.last.length : 0;
      const enRacha = [...conBase].sort((a, b) => racha(b) - racha(a))[0];
      const senalado = [...conBase].sort((a, b) => racha(a) - racha(b))[0];
      const lider = (r, fn) => r && r.rg.n ? `${esc(r.p.short)} <b>${dec1(fn(r))}</b>` : `<span class="est__none">${t('—')}</span>`;

      /* Último parte de la redacción: las notas del partido más reciente. */
      let parte = '';
      if (ultimoE >= 0 && s.matchStats[ultimoE]) {
        const m = s.matchStats[ultimoE];
        const filas = Object.entries(m.rows || {})
          .map(([id, r]) => ({ pl: L.player(id), r }))
          .filter(x => x.pl && x.r.press != null)
          .sort((a, b) => b.r.press - a.r.press);
        const mediaEq = filas.length ? filas.reduce((a, x) => a + x.r.press, 0) / filas.length : 0;
        const rv = rivalDe(ultimoE);
        parte = `<div class="cal__parte">
          <h3>${t('Último parte')} · ${rv ? esc(rv) : ''} ${resDe(ultimoE)}</h3>
          <div class="cal__parte-rows">${filas.map(x => `<span class="cal__parte-row">${chip(x.r.press)} ${esc(x.pl.short)}</span>`).join('')}</div>
          <div class="cal__parte-avg">${t('Media del equipo en el partido')} <b>${dec1(mediaEq)}</b></div>
        </div>`;
      }

      return {
        tag: t('Calificación'), title: `${t('Calificación')} · ${L.team(U).name} ${D.season}`,
        html: `${alifamTabs('calificacion')}
        <div class="est cal">
          <div class="est__main">
            <div class="ent__bar est__bar">
              <span class="les__chip">${t('Partidos cubiertos')} <b>${cubiertos}</b></span>
              <span class="les__chip les__chip--gold">${t('Nota media del equipo')} <b>${totPJ ? dec1(totAvg) : '—'}</b></span>
              <span class="les__chip">${t('Elogios (9+)')} <b>${elogios}</b></span>
              <span class="les__chip${suspensos ? ' les__chip--bad' : ''}">${t('Suspensos (3-)')} <b>${suspensos}</b></span>
              <span class="est__barspace"></span>
              <span class="est__note">${t('Solo puntúan los titulares: la prensa no valora a quien no sale del banquillo')}</span>
            </div>
            <div class="est__tablewrap">
              <table class="tac__table est__table cal__table">
                <thead><tr>
                  <th class="num">Nº</th><th>${t('Jugador')}</th>
                  <th class="num" title="${t('Partidos calificados por la prensa')}">PJ</th>
                  <th class="num" title="${t('Nota media de la temporada')}">${t('Media')}</th>
                  <th title="${t('Las últimas cinco notas, de más antigua a más reciente')}">${t('Últimas notas')}</th>
                  <th class="num" title="${t('Mejor partido del curso')}">${t('Mejor')}</th>
                  <th class="num" title="${t('Peor partido del curso')}">${t('Peor')}</th>
                </tr></thead>
                <tbody>${bodyRows}</tbody>
                <tfoot>
                  <tr class="est__total">
                    <td></td><td>${t('TOTAL EQUIPO')}</td>
                    <td class="num">${totPJ}</td>
                    <td class="num cal__avg${totPJ ? ` cal__n--${tone(Math.round(totAvg))}` : ''}">${totPJ ? dec1(totAvg) : '—'}</td>
                    <td class="cal__totlabel">${teamBest ? `${t('el mejor')}: ${esc(teamBest.p.short)} <b class="cal__n-inline cal__n--top">${teamBest.n}</b> · ${t('el peor')}: ${teamWorst ? `${esc(teamWorst.p.short)} <b class="cal__n-inline cal__n--bad">${teamWorst.n}</b>` : '—'}` : ''}</td>
                    <td colspan="2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
          <div class="est__side">
            ${parte}
            <div class="est__fact"><span>${t('Mejor media')}</span><strong>${lider(mejorMedia, r => r.rg.avg)}</strong></div>
            <div class="est__fact"><span>${t('En racha')}</span><strong>${lider(enRacha, racha)}</strong></div>
            <div class="est__fact"><span>${t('Señalado')}</span><strong>${senalado && senalado.rg.n && racha(senalado) < 5.5 ? lider(senalado, racha) : `<span class="est__none">${t('—')}</span>`}</strong></div>
            <div class="est__honesty">
              <h3>${t('Cómo puntúa la prensa')}</h3>
              <p>${t('Tras cada partido oficial la redacción reparte notas del 1 al 10 entre los once titulares. El juicio nace de lo que se ve en el campo — el resultado, los goles, las tarjetas y el rendimiento de cada uno — pero es un juicio humano: no es telemetría exacta ni dos cronistas pondrían la misma cifra.')}</p>
              <h3>${t('Qué efecto tiene')}</h3>
              <p>${t('La nota mueve la moral de cada titular al margen del resultado colectivo: un sobresaliente levanta incluso en derrota (hasta +4) y un suspenso escuece aunque el equipo gane (hasta −4). La moral pesa en el rendimiento, así que la racha de un crack se alimenta… y la del señalado también. Los líderes piden tres partidos calificados.')}</p>
            </div>
          </div>
        </div>`
      };
    },

    tacticas() {
      const s = S();
      /* TRASPLANTE TOTAL DE TÁCTICAS — pasos 3a/3b (orden expresa del
         usuario: «QUIERO TODO COMO ESTABA en la pagina. cambia todo tacticas
         por eso»). La pantalla es la pizarra original del usuario
         (public/tacpro.html) montada en un iframe same-origin; al cargar,
         mountTacPro la siembra con el once real, los tres planes A/B/C y el
         próximo rival del calendario. En esta pieza el puente es SOLO IDA:
         lo que se dibuje dentro aún no vuelve al modelo del partido (eso es
         el paso 3c, con la migración al modelo rico ya aceptada).
         La barra superior deja a mano lo que la página no cubre: el once se
         sigue editando en Alineación y los tiradores de balón parado aquí —
         ambas pantallas conviven como siempre. */
      return {
        tag: t('Tácticas'), title: `${t('Pizarra')} · ${fName(s.formation)}`,
        html: `<div class="tacpro-shell">
          <div class="tacpro-bar">
            <button class="btn btn--ghost" data-open="alineacion">${t('Alineación')}</button>
            <button class="btn btn--ghost" data-open="tiradores">${t('Tiradores')}</button>
            <span class="tacpro-bar__note" data-tacpro-note></span>
          </div>
          <iframe class="tacpro-frame" data-tacpro src="/tacpro.html" title="${esc(t('Pizarra'))}"></iframe>
        </div>`
      };
    },

    /* La pizarra clásica queda DETRÁS (orden del trasplante: no se borra
       hasta que el paso 4 verifique la página trasplantada completa): tabla
       con demarcaciones, sliders de estilo/presión/mentalidad, predefinidas
       y pestañas avanzadas con tacsim. Ninguna UI la invoca ya, pero se
       conserva entera y compilable — los sliders que alimentan el informe
       táctico del partido siguen en el estado con sus últimos valores. */
    tacticasClasica() {
      const s = S();
      const slots = D.formations[s.formation];
      const xi = new Set(s.xi);
      const tc = s.tactics;
      // Atributos PCF del jugador: los reales del pack o estimacion desde la media
      const attr = (p, k) => (p.params && p.params[k]) || clamp(Math.round((p.med || 70) * 0.92), 40, 99);
      const demOf = id => {
        const i = s.xi.indexOf(id);
        return i >= 0 && slots[i] ? slots[i].pos : null;
      };
      const order = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const plantilla = s.squad.slice().sort((a, b) => {
        const ax = xi.has(a.id) ? 0 : 1, bx = xi.has(b.id) ? 0 : 1;
        return ax - bx || order[a.pos] - order[b.pos] || b.med - a.med;
      });
      const filaJ = p => {
        const enXi = xi.has(p.id);
        const dem = demOf(p.id);
        return `<tr class="tac-row tac-row--${p.pos.toLowerCase()}${enXi ? ' is-xi' : ''}${enXi && dem ? ' is-xi--' + dem.toLowerCase() : ''}${p.injured ? ' is-injured' : ''}${selSlot === 'p' + p.id ? ' is-selected' : ''}" data-action="tac-player" data-arg="${p.id}" data-pid="${p.id}">
          <td class="num">${p.num}</td>
          <td class="tac-row__name">${esc(p.short)}${p.injured ? ` <span class="status status--bad">${t('Lesión')}</span>` : p.suspended ? ` <span class="status status--bad">${t('Sanción')}</span>` : ''}</td>
          <td class="num">${attr(p, 'EN')}</td><td class="num">${attr(p, 'VE')}</td><td class="num">${attr(p, 'RE')}</td>
          <td class="num">${attr(p, 'AG')}</td><td class="num">${attr(p, 'CA')}</td>
          <td class="num tac-row__med">${p.med}</td>
          <td class="num">${p.form}</td><td class="num">${p.moral}</td>
          <td class="tac-row__rol">${t(POS_SHORT[p.pos])}</td>
          <td class="tac-row__dem">${dem ? t(POS_SHORT[dem]) : '—'}</td>
        </tr>`;
      };
      const pitch = slots.map((sl, i) => {
        const p = L.player(s.xi[i]);
        return `<button class="slot${sl.pos === 'POR' ? ' slot--gk' : ''}${selSlot === i ? ' is-selected' : ''}${p && p.injured ? ' is-injured' : ''}"
            style="left:${sl.x}%;top:${sl.y}%" data-action="pick-slot" data-arg="${i}" data-pid="${p ? p.id : ''}">
          <span class="slot__shirt" style="${kitVars(p && p.pos === 'POR')}">${p ? p.num : '?'}</span><span class="slot__name">${p ? esc(p.short) : t('Vacío')}</span></button>`;
      }).join('');
      const modeTabs = `<div class="tac-tabs">
        <button class="${tacMode === 'pizarra' ? 'is-on' : ''}" data-action="tac-mode" data-arg="pizarra">${t('Pizarra')}</button>
        <button class="${tacMode === 'avanzadas' ? 'is-on' : ''}" data-action="tac-mode" data-arg="avanzadas">${t('Avanzadas')}</button>
        <span class="tac-plans" title="${t('Tres identidades tácticas completas: cada plan guarda su formación, su dibujo y sus flechas — y se conmuta de un clic')}">
          <span class="tac-plans__label">${t('Planes')}</span>${[0, 1, 2].map(i => {
            const pl = (tc.plans || [])[i];
            const activo = (tc.activePlan || 0) === i;
            return `<button class="tac-plan${activo ? ' is-on' : ''}" data-action="tac-plan" data-arg="${i}"
              title="${pl ? 'Plan ' + 'ABC'[i] + ' · ' + t(pl.name || 'Base') + ' — ' + esc(fName(pl.formation)) : ''}">${'ABC'[i]}</button>`;
          }).join('')}
        </span>
      </div>`;
      const pizarraHtml = `<div class="tac">
          <div class="tac__tablewrap">
            <table class="tbl tac__table"><thead><tr>
              <th class="num">${t('Nº')}</th><th>${t('Jugador')}</th>
              <th class="num" title="${t('Entradas')}">${t('EN')}</th><th class="num" title="${t('Velocidad')}">${t('VE')}</th>
              <th class="num" title="${t('Resistencia')}">${t('RE')}</th><th class="num" title="${t('Regate')}">${t('AG')}</th>
              <th class="num" title="${t('Calidad')}">${t('CA')}</th><th class="num" title="${t('Media')}">${t('ME')}</th>
              <th class="num" title="${t('Estado de forma')}">${t('EF')}</th><th class="num" title="${t('Moral')}">${t('MO')}</th>
              <th title="${t('Demarcación natural')}">${t('Rol')}</th><th title="${t('Demarcación en el sistema')}">${t('Dem')}</th>
            </tr></thead><tbody>${plantilla.map(filaJ).join('')}</tbody></table>
          </div>
          <div class="tac__side">
            <div class="pitch tac__pitch">${G.pitchLines()}${pitch}</div>
            <div class="tac__controls">
              <div class="tac__sysbar">
                <span class="tac__sysname">${esc(fName(s.formation))}</span>
                <button class="btn btn--go tac__predefbtn" data-action="tac-presets">${t('Tácticas predef.')}</button>
              </div>
              <div class="field"><span class="field__label">${t('Estilo de juego')}</span>
                <div class="seg">${STYLES.map((n, i) => `<button class="${tc.style === i ? 'is-on' : ''}" data-action="style" data-arg="${i}">${t(n)}</button>`).join('')}</div></div>
              <div class="field"><label for="rng-pressure">${t('Presión')} <b id="out-pressure">${t(PRESS[tc.pressure])}</b></label>
                <input id="rng-pressure" type="range" min="0" max="4" step="1" value="${tc.pressure}" data-bind="pressure"></div>
              <div class="field"><label for="rng-mentality">${t('Mentalidad')} <b id="out-mentality">${t(MENT[tc.mentality + 2])}</b></label>
                <input id="rng-mentality" type="range" min="-2" max="2" step="1" value="${tc.mentality}" data-bind="mentality"></div>
              <div class="tac__actions">
                <button class="btn" data-action="auto-xi">${t('Alineación automática')}</button>
                <button class="btn btn--go" data-open="tiradores">${t('Tiradores')}</button>
              </div>
              <p class="note">${t('Pulsa un jugador de la tabla y después una posición del campo (u otro jugador) para colocarlo. La puntería de tus tiradores decide los penaltis.')}</p>
            </div>
          </div>
        </div>`;
      return {
        tag: t('Tácticas'), title: `${t(tacMode === 'avanzadas' ? 'Avanzadas' : 'Pizarra')} · ${fName(s.formation)}`,
        html: `<div class="tac-shell">${modeTabs}${tacMode === 'avanzadas' ? advancedTacticsHtml(s, slots) : pizarraHtml}</div>`
      };
    },

    tiradores() {
      const s = S();
      const KINDS = [
        ['pen', 'Penaltis'], ['fki', 'Falta izquierda'], ['fkd', 'Falta derecha'],
        ['cki', 'Córner izquierdo'], ['ckd', 'Córner derecho']
      ];
      const xi = new Set(s.xi);
      const ti = p => L.shootingOf(p);
      const stars = v => {
        const n = clamp(Math.round((v - 40) / 12), 1, 5);
        return '★'.repeat(n) + `<span class="tir__staroff">${'★'.repeat(5 - n)}</span>`;
      };
      const conf = ((s.tactics || {}).takers || {})[tkKind] || [];
      const ordenReal = L.takersInXI(tkKind);
      const plantilla = s.squad.slice().sort((a, b) => ti(b) - ti(a));
      const lista = ordenReal.slice(0, 5).map((p, i) => {
        const manual = conf.includes(p.id);
        return `<div class="tir__taker${manual ? '' : ' tir__taker--auto'}">
          <span class="tir__pos">${i + 1}</span>
          <span class="tir__name">${esc(p.short)}${!xi.has(p.id) ? ` <small>(${t('suplente')})</small>` : ''}</span>
          <span class="tir__ti">${stars(ti(p))} <b>${ti(p)}</b></span>
          <span class="tir__ops">
            <button data-action="tk-up" data-arg="${p.id}" ${i === 0 ? 'disabled' : ''} title="${t('Subir')}">▲</button>
            <button data-action="tk-down" data-arg="${p.id}" ${i === 4 ? 'disabled' : ''} title="${t('Bajar')}">▼</button>
            <button data-action="tk-del" data-arg="${p.id}" title="${t('Quitar de la lista')}">✕</button>
          </span>
        </div>`;
      }).join('');
      return {
        tag: t('Tácticas'), title: t('Seleccionar tiradores'),
        html: `<div class="tir">
          <div class="tir__tablewrap">
            <p class="note">${t('Pulsa + para añadir un lanzador a la lista activa. Los cinco primeros ejecutan las tandas en ese orden.')}</p>
            <table class="tbl tir__table"><thead><tr>
              <th class="num">${t('Nº')}</th><th>${t('Jugador')}</th>
              <th class="num" title="${t('Velocidad')}">${t('VE')}</th><th class="num" title="${t('Resistencia')}">${t('RE')}</th>
              <th class="num" title="${t('Regate')}">${t('AG')}</th><th class="num" title="${t('Calidad')}">${t('CA')}</th>
              <th>${t('Rol')}</th><th class="num" title="${t('Puntería')}">${t('Ti')}</th><th></th>
            </tr></thead><tbody>${plantilla.map(p => `<tr class="tac-row tac-row--${p.pos.toLowerCase()}${xi.has(p.id) ? ' is-xi' : ''}">
              <td class="num">${p.num}</td><td class="tac-row__name">${esc(p.short)}</td>
              <td class="num">${(p.params && p.params.VE) || '—'}</td><td class="num">${(p.params && p.params.RE) || '—'}</td>
              <td class="num">${(p.params && p.params.AG) || '—'}</td><td class="num">${(p.params && p.params.CA) || '—'}</td>
              <td class="tac-row__rol">${t(POS_SHORT[p.pos])}</td>
              <td class="num tir__tistars">${stars(ti(p))} <b>${ti(p)}</b></td>
              <td class="num"><button class="tir__add" data-action="tk-add" data-arg="${p.id}" title="${t('Añadir a la lista')}">+</button></td>
            </tr>`).join('')}</tbody></table>
          </div>
          <div class="tir__side">
            <div class="tir__kinds">${KINDS.map(([k, n]) => `<button class="${tkKind === k ? 'is-on' : ''}" data-action="tk-kind" data-arg="${k}">${t(n)}</button>`).join('')}</div>
            <h4 class="tir__sidetitle">${t(KINDS.find(k => k[0] === tkKind)[1])}</h4>
            <div class="tir__list">${lista || `<p class="note">${t('Lista vacía: se usará el orden automático por puntería.')}</p>`}</div>
            <button class="btn" data-open="tacticas">‹ ${t('Volver a la pizarra')}</button>
          </div>
        </div>`
      };
    },

    rival() {
      const s = S();
      const j = L.fixtureAt(s.view) ? s.view : s.ev;
      const fx = L.fixtureAt(j);
      if (!fx) return { tag: t('Ver rival'), title: t('Informe del rival'), html: `<p class="note">${t('El rival de esta eliminatoria aún no se ha sorteado.')}</p>` };
      const r = L.team(fx.h === U ? fx.a : fx.h);
      const row = s.table[r.id];
      /* La valoración de la fuerza del rival es la estimación del cuerpo
         técnico (empleados F3.1): la cierran el analista de rivales y el
         segundo analista; sin ellos puede mentir. La tabla y los resultados
         son hechos y van exactos siempre. */
      const rs = L.rivalScout(r);
      const stars = clamp(Math.round((rs.est - 64) / 5), 1, 5);
      const diff = L.userStrength() - rs.est;
      const verdict = t(diff > 4 ? 'Somos favoritos: hay que imponer nuestro ritmo desde el principio.'
        : diff < -4 ? 'Rival superior. Conviene juntar líneas y salir a la contra.'
        : 'Partido muy igualado: los detalles decidirán.');
      const where = fx.neutral ? t('Final en {venue}', { venue: fx.venue }) : t(fx.h === U ? 'Juega en el Calderón' : 'Juega en casa');
      return {
        tag: t('Ver rival'), title: `${t('Informe del rival')} · ${compShort(compOf(j))} · ${fxLabel(fx)}`,
        html: `<div class="rival">
          <div class="rival__crest">${G.crest(r)}</div>
          <div class="rival__info">
            <h3>${esc(r.name)}</h3>
            <p class="muted">${roleOf(r)}: <strong>${esc(coachOf(r))}</strong> · ${t('Estadio')}: <strong>${esc(r.stadium)}</strong> · ${where}</p>
            <div class="stars" aria-label="${esc(t('Nivel {n} de {m}', { n: stars, m: 5 }))}">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span> <span class="rival__est">${rs.exact ? rs.est : '≈' + rs.est}</span></div>
            <div class="cards cards--3">
              ${row ? card(t('Posición'), s.results.length ? `${L.positionOf(r.id)}º` : '—', t('{n} puntos', { n: row.pts })) : card(t('Competición'), compShort(compOf(j)), esc(fxLabel(fx)))}
              ${row ? card(t('Goles'), `${row.gf} / ${row.gc}`, t('a favor / en contra')) : card(t('Nivel'), `${rs.exact ? rs.est : '≈' + rs.est}`, t('valoración del ojeador'))}
              ${row ? card(t('Racha'), streak(row.last), t('últimos 5 partidos')) : card(t('Procedencia'), esc(r.country ? t(r.country) : r.league || ''), esc(r.stadium))}
            </div>
            <p class="scout"><strong>${t('Ojeador')}:</strong> ${verdict}</p>
          </div></div>`
      };
    },

    caja() {
      const s = S();
      const g = s.lastGate;
      return {
        tag: t('Caja'), title: t('Balance económico (millones de {u})', { u: unitW() }),
        html: `<div class="cards cards--4">
            ${card(t('Saldo en caja'), `${fmtMoney(s.money)} ${unitM()}`, t(s.money < 300 ? '¡Saldo bajo!' : '{u} disponibles', { u: unitW() }))}
            ${card(t('Presupuesto fichajes'), `${mMoney(s.budget)}`, t('para incorporaciones'))}
            ${card(t('Nóminas por jornada'), `${mMoney(L.weeklyWages())}`, t('plantilla y empleados'))}
            ${card(t('Última taquilla'), g ? `${mMoney(g.income)}` : '—', g ? t('{n} espectadores', { n: fmt(g.attendance) }) : t('aún sin partidos en casa'))}
          </div>
          <h3 class="sub">${t('Últimos movimientos')}</h3>
          <table class="tbl"><thead><tr><th>${t('Concepto')}</th><th class="num">${t('Importe')}</th></tr></thead>
          <tbody>${s.ledger.slice(0, 14).map(l => `<tr><td>${esc(textOf(l))}</td><td class="num ${l.amount < 0 ? 'neg' : 'pos'}">${(l.amount < 0 ? '' : '+') + mMoney(l.amount)}</td></tr>`).join('')}</tbody></table>`
      };
    },

    decisiones() {
      const s = S();
      const g = L.gateEstimate();
      return {
        tag: t('Decisiones'), title: t('Decisiones de la directiva'),
        html: `<div class="field"><label for="rng-ticket">${t('Precio medio de la entrada')} <b id="out-ticket">${fmtTicket(s.ticket)}</b></label>
            <input id="rng-ticket" type="range" min="1500" max="9000" step="250" value="${s.ticket}" data-bind="ticket"></div>
          <div class="cards cards--3">
            ${card(t('Asistencia prevista'), `<span id="out-att">${fmt(g.attendance)}</span>`, `<span id="out-fill">${t('{n}% del aforo', { n: Math.round(g.fill * 100) })}</span>`)}
            ${card(t('Taquilla prevista'), `<span id="out-income">${mMoney(g.income)}</span>`, t('por partido en casa'))}
            ${card(t('Aforo'), fmt(s.capacity), esc(L.team(U).stadium))}
          </div>
          <div class="field"><span class="field__label">${t('Prima por victoria (por jugador)')}</span>
            <div class="seg">${[0, 1, 2, 3].map(b => `<button class="${s.bonus === b ? 'is-on' : ''}" data-action="bonus" data-arg="${b}">${b ? b + ' M' : t('Sin prima')}</button>`).join('')}</div>
            <p class="note">${t('Cada victoria cuesta {n} M en primas y sube la moral del vestuario.', { n: s.bonus * 11 })}</p></div>`
      };
    },

    estadio() {
      const s = S();
      const tm = L.team(U);
      return {
        tag: t('Estadio'), title: `${t('Estadio')} ${tm.stadium}`,
        html: `<div class="stadium-hero"><span class="stadium-hero__art t-stadium">${G.icon('i-stadium')}</span>
            <div>${card(t('Aforo actual'), fmt(s.capacity), t('Obras realizadas: {n} de {m}', { n: s.upgrades.length, m: D.stadiumUpgrades.length }))}</div></div>
          <div class="list">${D.stadiumUpgrades.map(u => {
            const done = s.upgrades.includes(u.id);
            return `<div class="item"><div class="item__main"><div class="item__title">${esc(t(u.name))}</div><div class="item__sub">${esc(t(u.desc))}</div></div>
              <span class="item__price">${mMoney(u.cost)}</span>
              <button class="btn${done ? '' : ' btn--go'}" data-action="build" data-arg="${u.id}" ${done || u.cost > s.money ? 'disabled' : ''}>${t(done ? 'Hecho' : 'Construir')}</button></div>`;
          }).join('')}</div>`
      };
    },

    goles() {
      const m = S().lastMatch;
      if (!m) return { tag: t('Goles'), title: t('Moviola'), html: `<p class="note">${t('Todavía no se ha disputado ningún partido. Pulsa SEGUIR para jugar la jornada.')}</p>` };
      const goals = m.events.filter(e => e.type === 'goal');
      return {
        tag: t('Goles'), title: `${t('Moviola')} · ${compShort(L.COMPS[m.comp])} · ${fxLabel(L.fixtureAt(m.i))}`,
        html: `<div class="match">${scoreboard(L.team(m.h), L.team(m.a), `${m.hg} - ${m.ag}`, t('Final'))}</div>
          <div class="list">${goals.length
            ? goals.map(g => `<div class="item item--goal${g.user ? ' is-user' : ''}"><span class="minute">${g.min}'</span><span class="item__main"><span class="item__title">${esc(textOf(g))}</span></span>${G.icon('i-ball', 'goal-ball')}</div>`).join('')
            : `<p class="note">${t('Partido sin goles: los porteros fueron los protagonistas.')}</p>`}</div>`
      };
    },

    noticias() {
      const s = S();
      s.unread = 0;
      renderInfo();
      return {
        tag: t('Noticias'), title: t('Diario deportivo'),
        html: `<div class="news">${s.news.map((n, i) => `<article class="news__item${i === 0 ? ' news__item--lead' : ''}">
            <span class="news__cat">${esc(t(n.cat))}</span><p>${esc(textOf(n))}</p>
            <span class="news__date">${n.played ? t('Tras la jornada {n}', { n: n.played }) : t('Pretemporada')}</span></article>`).join('')}</div>`
      };
    },

    abandonar() {
      // El boton de salida del manager significa "volver al menu principal".
      // Grabación real implementada: el aviso solo se abre cuando hay
      // progreso sin grabar (open() vuelve directo si no lo hay), así que
      // aquí siempre hay algo que perder — la frase distingue partida ya
      // grabada (lo avanzado desde entonces) de partida nunca grabada.
      return {
        tag: t('Menú principal'), title: t('¿Volver al menú principal?'),
        html: `<div class="confirm">
          <p>${t(L.hasSave() ? 'Hay progreso sin grabar desde la última grabación: si sales sin grabar, lo perderás.' : 'No hay ninguna partida grabada: si sales sin grabar perderás el progreso de la liga actual.')}</p>
          <div class="confirm__actions"><button class="btn btn--ghost" data-action="close">${t('Cancelar')}</button>
          <button class="btn" data-action="save-exit">${t('Grabar y salir')}</button>
          <button class="btn" data-action="to-launcher">${t('Salir sin grabar')}</button></div></div>`
      };
    },

    partido() {
      const s = S();
      const nextSeasonLabel = () => (window.PCF && PCF.evolution ? PCF.evolution.pack.nextSeasonLabel(D.season) : D.season);
      if (L.over) {
        /* Cierre de temporada rico (slice 0 de entre-temporadas): campeón
           real de la simulación, la trayectoria del club, los Pichichi y
           Zamora del año y el arco en las copas — todo verdad del motor. */
        const rows = L.standings();
        const champ = rows[0];
        const esUser = champ.team.id === U;
        const me = rows.find(r => r.team.id === U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
        const pos = L.positionOf(U);
        const gd = me.gf - me.gc;
        const sgn = v => (v > 0 ? '+' + v : '' + v);
        const chip = (k, v, cls = '') => `<div class="cls-chipstat"><span>${k}</span><b${cls ? ` class="${cls}"` : ''}>${v}</b></div>`;
        const hero = `<div class="fin__hero${esUser ? ' fin__hero--user' : ''}">
          <img class="fin__copa" src="${L.COMPS.liga.trophy}" alt="">
          <span class="fin__hero__id">
            <span class="fin__hero__k">${t(esUser ? '¡Campeones de Liga!' : 'Campeón de Liga')}</span>
            <span class="fin__hero__name">${G.crest(champ.team, 'mini-crest mini-crest--lg')}${esc(champ.team.name)}</span>
            <span class="fin__hero__meta">${t('{n} puntos', { n: champ.pts })} · ${esc(D.season)}</span>
          </span>
        </div>`;
        const ficha = `<section class="fin__sec">
          <h4 class="fin__sect">${t('Tu temporada')}</h4>
          <div class="fin__chips">
            ${chip(t('Posición'), `${pos}º`)}
            ${chip(t('Puntos'), me.pts)}
            ${chip(t('Diferencia'), sgn(gd), gd >= 0 ? 'pos' : 'neg')}
            ${chip(t('Goles'), `${me.gf}:${me.gc}`)}
          </div>
          <p class="fin__balance">${me.pg} ${t('PG')} · ${me.pe} ${t('PE')} · ${me.pp} ${t('PP')}</p>
        </section>`;
        const copaRows = Object.keys(s.cups).filter(k => {
          const c = s.cups[k];
          return c && (c.champion || Object.keys(c.ties || {}).length);
        }).map(k => {
          const comp = L.COMPS[k];
          const cup = s.cups[k];
          let st;
          if (cup.champion) st = `<span class="status status--ok">${t('¡Campeones!')}</span>`;
          else {
            let idx = -1;
            comp.rounds.forEach((r, ri) => { const tie = cup.ties[ri]; if (tie && tie.winner && tie.winner !== U) idx = ri; });
            if (idx >= 0) {
              const opp = L.team(cup.ties[idx].opp);
              st = `<span class="status status--bad">${t('Eliminados en {round}', { round: t(comp.rounds[idx].name) })}</span>
                <span class="fin__vs">${G.crest(opp, 'mini-crest')}${esc(opp.name)}</span>`;
            } else st = `<span class="status status--bad">${t('Eliminados')}</span>`;
          }
          return `<div class="fin__coparow"><img class="fin__copaic" src="${comp.trophy}" alt="" loading="lazy">
            <span class="fin__copaname">${esc(compName(comp))}</span>${st}</div>`;
        }).join('');
        const copas = copaRows ? `<section class="fin__sec"><h4 class="fin__sect">${t('Copas y torneos')}</h4>${copaRows}</section>` : '';
        /* La memoria de la carrera (slice 4): el palmarés acumulado con el
           club y el historial de temporadas cruzan la transición. Solo se
           pinta cuando hay pasado — la primera temporada no lo tiene. Los
           nombres persistidos van CRUDOS y se traducen aquí con tData:
           cambiar de idioma traduce también el pasado. */
        const career = s.career;
        const palmRows = career && career.palmares && career.palmares.length
          ? `<section class="fin__sec"><h4 class="fin__sect">${t('Tu palmarés con el club')}</h4>` +
            career.palmares.map(w => `<div class="fin__coparow"><span class="fin__copaname">${esc(tData(w.name))}</span>
              <span class="fin__vs">${esc(w.season)}</span></div>`).join('') + '</section>'
          : '';
        const histRows = career && career.history && career.history.length
          ? `<section class="fin__sec"><h4 class="fin__sect">${t('Tu historial en el club')}</h4>` +
            career.history.map(hh => `<div class="fin__coparow"><span class="fin__copaname">${esc(hh.season)}${hh.league ? ' · ' + esc(tData(hh.league)) : ''}</span>
              <span class="fin__vs">${hh.pos}º — ${t('{n} puntos', { n: hh.pts })} (${hh.pg}-${hh.pe}-${hh.pp})</span></div>`).join('') + '</section>'
          : '';
        return {
          tag: t('Temporada'), title: t('Fin de la temporada {season}', { season: D.season }), cls: 'modal--comp',
          html: `<div class="fin">${hero}
            <div class="fin__layout">
              ${ficha}${copas}${palmRows}${histRows}
            </div>
            ${SECTIONS.trofeosLiga()}
            <div class="match__actions"><button class="btn" data-open="clasificacion">${t('Ver clasificación')}</button>
            <button class="btn" data-action="next-season">${t('Jugar la {season}', { season: nextSeasonLabel() })}</button>
            <button class="btn btn--ghost" data-action="reset">${t('Repetir la temporada')}</button></div>
            <p class="fin__next">${t('El mundo seguirá girando: tu plantilla envejece un año, los veteranos cuelgan las botas y el mercado se regenera.')}</p></div>`
        };
      }
      s.ev = L.nextPlayable(s.ev);
      s.view = s.ev;
      renderHeader();
      const fx = L.fixtureAt(s.ev);
      const comp = compOf(s.ev);
      const H = L.team(fx.h), A = L.team(fx.a);
      const tie = fx.comp !== 'liga' && fx.event.leg === 1 ? s.cups[fx.comp].ties[fx.event.round] : null;
      const first = tie && tie.legs[0] ? `<div class="match__agg">${t('Ida')}: ${L.team(tie.legs[0].h).short} ${tie.legs[0].hg}-${tie.legs[0].ag} ${L.team(tie.legs[0].a).short}</div>` : '';
      return {
        tag: compShort(comp), title: `${compName(comp)} · ${fxLabel(fx)}`,
        html: `<div class="match">
          <div class="match__venue">${esc(fx.venue)} · ${dateHtml(s.ev)}</div>${first}
          ${scoreboard(H, A, '0 - 0', t('Previa'))}
          <ol class="match__log" id="match-log"><li class="muted">${t('Los equipos saltan al terreno de juego…')}</li></ol>
          <div class="match__actions" id="match-actions">
            <button class="btn btn--go" data-action="kickoff">${t('Jugar partido')}</button>
            <button class="btn" data-action="quick">${t('Resultado rápido')}</button>
            <button class="btn btn--ghost" data-open="alineacion">${t('Revisar alineación')}</button>
          </div></div>`
      };
    },

    /* Opciones agrupadas en pestañas: Pantalla · Sonido · Idioma */
    opciones() {
      const v = SET.all();
      const sw = (key, label, desc) => `
        <label class="opt-switch">
          <span class="opt-switch__text"><b>${t(label)}</b><small>${t(desc)}</small></span>
          <input type="checkbox" role="switch" data-setting="${key}" ${v[key] ? 'checked' : ''}>
          <span class="opt-switch__track" aria-hidden="true"><span class="opt-switch__knob"></span></span>
        </label>`;
      const vol = (key, label, on) => `
        <div class="opt-volume${on ? '' : ' is-off'}" data-vol="${key}">
          <span class="opt-volume__label">${t(label)}</span>
          <button class="opt-step" data-action="vol" data-arg="${key}:-5" aria-label="${esc(t('Bajar'))}">−</button>
          <input type="range" min="1" max="100" step="1" value="${v[key]}" data-setting="${key}" aria-label="${esc(t(label))}" style="--v:${v[key]}%">
          <button class="opt-step" data-action="vol" data-arg="${key}:5" aria-label="${esc(t('Subir'))}">+</button>
          <output class="opt-volume__value" id="out-${key}">${v[key]}</output>
        </div>`;
      const tabs = [['pantalla', 'Pantalla'], ['sonido', 'Sonido'], ['idioma', 'Idioma']];
      const panels = {
        sonido: `
          <section class="opt-group"><h3>${t('Efectos')}</h3>
            ${sw('sfx', 'Efectos de sonido', 'Pitidos, clics, goles y silbatos')}
            ${vol('sfxVol', 'Volumen de efectos', v.sfx)}
          </section>
          <section class="opt-group"><h3>${t('Música')}</h3>
            ${sw('music', 'Música del menú', 'Melodía en bucle mientras gestionas el club')}
            ${vol('musicVol', 'Volumen de música', v.music)}
          </section>`,
        pantalla: `
          <section class="opt-group"><h3>${t('Transiciones')}</h3>
            ${sw('transitions', 'Transiciones entre pantallas', 'Barrido de izquierda a derecha que se desvanece poco a poco')}
            <div class="opt-speed${v.transitions ? '' : ' is-off'}" data-vol="transitionsVol">
              <span class="opt-volume__label">${t('Velocidad')}</span>
              <div class="seg">${[['muy-lenta', 'Muy lenta'], ['lenta', 'Lenta'], ['normal', 'Normal'], ['rapida', 'Rápida']].map(([k, n]) =>
                `<button class="${v.transitionSpeed === k ? 'is-on' : ''}" data-action="tspeed" data-arg="${k}">${t(n)}</button>`).join('')}</div>
              <button class="btn btn--ghost opt-try" data-action="try-transition">${t('Probar')}</button>
            </div>
          </section>
          <section class="opt-group"><h3>${t('Fondo')}</h3>
            ${sw('background', 'Mostrar fondo', 'Estadio difuminado detrás del menú')}
          </section>
          <section class="opt-group"><h3>${t('Color del juego')}</h3>
            <div class="opt-color">
              <input type="color" data-setting="themeColor" value="${typeof v.themeColor === 'string' && v.themeColor ? v.themeColor : '#2244aa'}" aria-label="${esc(t('Color principal'))}">
              <div class="opt-color__txt"><b>${t('Color principal')}</b><span class="muted">${t('Recolorea la interfaz manteniendo el contraste. Las fotos y los dorados no cambian.')}</span></div>
              <button class="btn btn--ghost" data-action="color-reset">${t('Azul por defecto')}</button>
            </div>
          </section>`,
        idioma: `
          <section class="opt-group"><h3>${t('Idioma del juego')}</h3>
            <div class="lang-grid" role="radiogroup" aria-label="${esc(t('Idioma del juego'))}">
              ${I.LANGS.map(l => `<button class="lang-card${l.code === I.lang ? ' is-on' : ''}" role="radio" aria-checked="${l.code === I.lang}" data-action="lang" data-arg="${l.code}" lang="${l.code}">
                <span class="lang-card__flag">${I.flag(l.code)}</span><span class="lang-card__name">${l.name}</span></button>`).join('')}
            </div>
          </section>`
      };
      return {
        tag: t('Opciones'), title: t('Opciones del juego'),
        html: `<div class="options">
          <div class="opt-tabs" role="tablist">${tabs.map(([k, n]) =>
            `<button class="opt-tab${optTab === k ? ' is-on' : ''}" role="tab" aria-selected="${optTab === k}" data-action="opt-tab" data-arg="${k}">${t(n)}</button>`).join('')}</div>
          <div class="opt-panel" role="tabpanel">${panels[optTab]}</div>
          <p class="note">${t('Las opciones se guardan en este navegador.')}</p>
        </div>`
      };
    },

    staff(id) {
      const e = D.staff.find(x => x.id === id);
      const person = staffPerson(id);
      const r = staffReport(e);
      const lvl = Math.round(L.level(id));
      const salario = person.emp ? ` · ${t('Sueldo')} ${fmtMoney(person.emp.salary)} ${unitM()}/${t('año')}` : '';
      return {
        tag: t('Empleado'), title: `${t(e.role)} · ${person.name}`,
        html: `<div class="report"><div class="report__portrait">${G.portrait(person)}</div>
          <div class="report__body"><blockquote>“${esc(r.quote)}”</blockquote>
            ${levelBars(lvl)}<p class="muted">${`${t('Nivel {n}/5', { n: lvl })}${salario}`}</p>
            <div class="report__actions"><button class="btn btn--go" data-open="${e.link}">${t('Ir a {s}', { s: t(LINK_LABEL[e.link]) })}</button>
            <button class="btn btn--ghost" data-open="empleados">${t('Ver todos los empleados')}</button></div></div></div>`
      };
    }
  };

  function showModal({ tag, title, html, cls }) {
    $('#modal-tag').textContent = tag;
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    const m = $('#modal');
    /* la clase extra del modal es genérica: se retira la anterior y se aplica
       la nueva (modal--comp, modal--presets...). Antes solo se honraba
       modal--comp y el resto se descartaban en silencio. */
    if (m.dataset.xcls) m.classList.remove(m.dataset.xcls);
    if (cls) { m.classList.add(cls); m.dataset.xcls = cls; }
    else delete m.dataset.xcls;
    if (m.hidden) {
      lastFocus = document.activeElement;
      m.hidden = false;
      $('#modal-body').scrollTop = 0;
      $('#modal-close').focus({ preventScroll: true });
      if (SET.get('transitions')) animateModal('enter');
    }
  }

  function swapAnim() {
    if (!SET.get('transitions')) return;
    const body = $('#modal-body');
    body.classList.remove('is-swap'); void body.offsetWidth; body.classList.add('is-swap');
  }

  /* relleno oro de los sliders: --v es el % recorrido, lo usa la pista css */
  const paintRanges = root => {
    root.querySelectorAll('input[type="range"]').forEach(r => {
      const min = Number(r.min || 0), max = Number(r.max || 100);
      r.style.setProperty('--v', `${((Number(r.value) - min) / (max - min)) * 100}%`);
    });
  };

  function showScreen(name, arg) {
    /* La selección de jugador/slot no viaja entre pantallas: cada una empieza
       limpia; dentro de la misma se conserva al refrescar. */
    if (name !== screenName) selSlot = null;
    const cfg = SECTIONS[name](arg);
    const sc = $('#screen'), body = $('#scr-body');
    $('#scr-tag').textContent = cfg.tag;
    const scrCrest = $('#scr-crest');
    if (scrCrest) scrCrest.innerHTML = G.crest(L.team(U));
    /* cabecera de pantalla: fecha del evento y semana en la barra secundaria */
    const sd = $('#scr-date');
    if (sd) sd.innerHTML = dateHtml(S().ev);
    const sw = $('#scr-week');
    if (sw) {
      const ev = L.eventAt(S().ev);
      sw.textContent = ev && ev.comp === 'liga' ? t('Semana {n}', { n: ev.week + 1 }) : '';
    }
    $('#scr-title').textContent = cfg.title;
    $('#scr-cap-comp').textContent = D.leagueName || t('Primera división');
    $('#scr-cap-season').textContent = D.season;
    flushTacPro();
    body.innerHTML = cfg.html;
    paintRanges(body);
    body.scrollTop = 0;
    const primera = sc.hidden;
    /* Un cierre animado en vuelo deja un temporizador que ocultaría esta
       reapertura: se cancela y se limpia la clase de salida antes de
       mostrar (carrera real: Escape y clic rápido en otra fila). */
    clearTimeout(screenLeaving);
    screenLeaving = null;
    sc.classList.remove('is-leaving');
    sc.hidden = false;
    $('#stage').classList.add('has-screen');
    screenName = name; screenArg = arg;
    if (SET.get('transitions')) {
      if (primera) {
        sc.classList.remove('is-entering'); void sc.offsetWidth; sc.classList.add('is-entering');
        Sound.swoosh();
      } else {
        body.classList.remove('is-swap'); void body.offsetWidth; body.classList.add('is-swap');
      }
    }
    mountTacSim();
    mountTacPro();
  }

  /* Flush del vuelco 3c ANTES de destruir el iframe: refresh() y showScreen()
     rehacen el innerHTML sin avisar — si la pantalla viva es Tácticas, el
     dibujo se vuelca en el mismo gesto o se perdería la última edición
     (el vigilante de 500 ms no alcanza a ver la destrucción a tiempo). */
  function flushTacPro() {
    try { dumpTacPro(); } catch (e) { /* nunca romper la navegación */ }
  }

  function closeScreen(instant) {
    const sc = $('#screen');
    if (sc.hidden) return;
    /* closeScreen solo OCULTA (el iframe sigue vivo detrás y el vigilante
       lo cubre), pero el flush aquí lo deja determinista: salir de la
       pizarra y grabar en el mismo gesto no depende de los 500 ms. */
    flushTacPro();
    screenName = null; screenArg = null;
    selSlot = null;
    $('#stage').classList.remove('has-screen');
    renderAll();
    if (!instant && SET.get('transitions')) {
      sc.classList.remove('is-entering');
      sc.classList.add('is-leaving');
      clearTimeout(screenLeaving);
      screenLeaving = setTimeout(() => {
        screenLeaving = null;
        /* Si la pantalla se reabrió antes de que llegara este cierre
           diferido, no se toca: ocultarla ahora dejaría el escritorio
           colapsado (has-screen) sin pantalla visible. */
        if (!sc.classList.contains('is-leaving')) return;
        sc.classList.remove('is-leaving');
        sc.hidden = true;
      }, transitionMs() + 120);
    } else {
      sc.classList.remove('is-entering', 'is-leaving');
      sc.hidden = true;
    }
    /* Si la pantalla se abrió desde un modal (la previa del partido, p.ej.),
       se vuelve a él tal y como estaba: el partido sigue sin jugarse. */
    if (screenReturn) {
      const back = screenReturn;
      screenReturn = null;
      if (back.name && SECTIONS[back.name] && !SCREEN_VIEWS[back.name]) {
        current = back.name;
        currentArg = back.arg;
        showModal(SECTIONS[back.name](back.arg));
      }
    }
  }

  const screenOpen = () => !$('#screen').hidden;

  function open(name, arg = null) {
    if (!SECTIONS[name]) return;
    /* Grabación real: volver al menú principal solo pide confirmación cuando
       hay progreso sin grabar; sin nada que perder se va directo, sin modal. */
    if (name === 'abandonar' && !(L.unsavedProgress && L.unsavedProgress())) {
      if (PCF.launcher && PCF.launcher.show) { PCF.launcher.show(); applySettings(); }
      return;
    }
    if (leaving) finishClose();
    stopMatch();
    /* Las pantallas propias sustituyen al modal: si un modal estaba abierto
       se cierra al instante y la vista se monta en la capa de pantalla. */
    if (name === 'tacticas' && screenName === 'tiradores') tacMode = 'pizarra';
    if (SCREEN_VIEWS[name]) {
      const m = $('#modal');
      /* Si la pantalla se abre desde un modal (p.ej. «Revisar alineación» en la
         previa del partido), se recuerda para volver a él al cerrar: el míster
         no pierde el sitio donde estaba. */
      if (!m.hidden) {
        if (!screenOpen()) screenReturn = { name: current, arg: currentArg };
        clearTimeout(leaving); leaving = null;
        m.classList.remove('is-entering', 'is-leaving');
        m.hidden = true; current = null;
      }
      if (name === 'resultados' && screenName !== 'resultados') resultsView = null;
      showScreen(name, arg);
      return;
    }
    if (name === 'resultados') resultsView = null;
    selSlot = null;
    const wasOpen = !$('#modal').hidden;
    current = name;
    currentArg = arg;
    showModal(SECTIONS[name](arg));
    if (wasOpen) { $('#modal-body').scrollTop = 0; swapAnim(); }
  }

  function refresh() {
    if (screenOpen() && screenName) {
      const body = $('#scr-body');
      const st = body.scrollTop;
      const cfg = SECTIONS[screenName](screenArg);
      $('#scr-tag').textContent = cfg.tag;
    const scrCrest = $('#scr-crest');
    if (scrCrest) scrCrest.innerHTML = G.crest(L.team(U));
    /* cabecera de pantalla: fecha del evento y semana en la barra secundaria */
    const sd = $('#scr-date');
    if (sd) sd.innerHTML = dateHtml(S().ev);
    const sw = $('#scr-week');
    if (sw) {
      const ev = L.eventAt(S().ev);
      sw.textContent = ev && ev.comp === 'liga' ? t('Semana {n}', { n: ev.week + 1 }) : '';
    }
      $('#scr-title').textContent = cfg.title;
      flushTacPro();
      body.innerHTML = cfg.html;
      body.scrollTop = st;
      mountTacSim();
      mountTacPro();
    }
    if (!current || $('#modal').hidden) return;
    const body = $('#modal-body');
    const st = body.scrollTop;
    showModal(SECTIONS[current](currentArg));
    body.scrollTop = st;
  }

  function stopMatch() {
    if (matchTimer) { clearTimeout(matchTimer); matchTimer = null; }
  }

  /* Transición: barrido de izquierda a derecha con el borde difuminado. */
  let leaving = null;
  function animateModal(kind) {
    const m = $('#modal');
    m.classList.remove('is-entering', 'is-leaving');
    void m.offsetWidth;
    m.classList.add(kind === 'enter' ? 'is-entering' : 'is-leaving');
    if (kind === 'enter') Sound.swoosh();
  }

  function finishClose() {
    const m = $('#modal');
    clearTimeout(leaving);
    leaving = null;
    m.classList.remove('is-leaving');
    m.hidden = true;
  }

  function closeModal() {
    stopMatch();
    const m = $('#modal');
    if (m.hidden || leaving) return;
    current = null;
    selSlot = null;
    /* La pestaña de opciones no persiste entre aperturas: entrar por OPCIONES
       abre siempre en Pantalla; solo el acceso directo de idioma del launcher
       abre en Idioma (la fija tras este reset). */
    optTab = 'pantalla';
    renderAll();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    if (SET.get('transitions')) {
      animateModal('leave');
      leaving = setTimeout(finishClose, transitionMs() + 200); // por si no llega animationend
    } else {
      m.hidden = true;
    }
  }

  const transitionMs = () => SPEEDS[SET.get('transitionSpeed')] || SPEEDS.normal;

  /* ---------------------------------------------------------------------
     PARTIDO EN DIRECTO
  --------------------------------------------------------------------- */
  function runMatch(instant) {
    const res = L.playNext();
    if (!res) return;
    const log = $('#match-log');
    const scoreEl = $('#m-score'), clockEl = $('#m-clock');
    $('#match-actions').innerHTML = `<span class="muted">${t('Partido en juego…')}</span>`;
    log.innerHTML = '';
    let hg = 0, ag = 0, min = 0, idx = 0;
    Sound.whistle();

    const finish = () => {
      matchTimer = null;
      clockEl.textContent = t('Final');
      if (!instant) Sound.whistle();
      log.insertAdjacentHTML('afterbegin', `<li class="ev ev--end"><b>90'</b> ${t('Final del partido')}</li>`);
      $('#match-actions').innerHTML = `<button class="btn btn--go" data-action="close">${t('Continuar')}</button>
        <button class="btn btn--ghost" data-open="goles">${t('Moviola')}</button>
        ${res.comp === 'liga' ? `<button class="btn" data-open="resultados">${t('Resultados de la jornada')}</button>` : `<button class="btn" data-open="competicion" data-arg="${res.comp}">${compName(L.COMPS[res.comp])}</button>`}
        <button class="btn btn--ghost" data-open="clasificacion">${t('Clasificación')}</button>`;
      renderAll();
      const lead = S().news[0];
      if (lead) speak(textOf(lead));
    };

    const step = () => {
      min++;
      while (idx < res.events.length && res.events[idx].min <= min) {
        const e = res.events[idx++];
        if (e.type === 'goal') {
          if (e.side === 'h') hg++; else ag++;
          scoreEl.textContent = `${hg} - ${ag}`;
          scoreEl.classList.remove('flash');
          void scoreEl.offsetWidth;
          scoreEl.classList.add('flash');
          if (!instant) Sound.goal();
        }
        log.insertAdjacentHTML('afterbegin', `<li class="ev ev--${e.type}${e.user ? ' is-user' : ''}"><b>${e.min}'</b> ${esc(textOf(e))}</li>`);
      }
      clockEl.textContent = `${min}'`;
      if (min >= 90) { finish(); return; }
      if (!instant) matchTimer = setTimeout(step, 75);
    };

    if (instant) { while (min < 90) step(); } else step();
  }

  /* ---------------------------------------------------------------------
     ACCIONES
  --------------------------------------------------------------------- */
  function announceView() {
    const s = S();
    const fx = L.fixtureAt(s.view);
    const when = dateHtml(s.view).replace(/<\/?b>/g, '');
    const comp = compName(compOf(s.view));
    tip(fx ? `${comp} · ${fxLabel(fx)}: ${L.team(fx.h).name} - ${L.team(fx.a).name} (${when})` : t('{comp}: rival por sortear ({when})', { comp, when }));
  }

    /* Intercambio directo al estilo PCF: con un jugador seleccionado, pulsar
       otro los intercambia de seccion — titular por convocado (le cede el
       puesto del once), convocado por no convocado (intercambian la ficha de
       convocatoria) y titular por no convocado (el nuevo lo hereda todo).
       Los intercambios son uno a uno: el numero de convocados nunca varia.
       Un lesionado no puede entrar en la convocatoria por este camino. */
    const swapJugadores = (a, b) => {
      const s = S();
      const xiA = s.xi.indexOf(a), xiB = s.xi.indexOf(b);
      const convA = L.isConvocado(a), convB = L.isConvocado(b);
      const pA = L.player(a), pB = L.player(b);
      if (pA && pA.suspended && (!convA || xiB >= 0)) {
        toast(t('{p} cumple un partido de sanción: no puede entrar en la convocatoria', { p: pA.short }), false);
        return false;
      }
      if (pB && pB.suspended && (!convB || xiA >= 0)) {
        toast(t('{p} cumple un partido de sanción: no puede entrar en la convocatoria', { p: pB.short }), false);
        return false;
      }
      if (pB && pB.injured && !convB) {
        toast(t('{p} está lesionado: no puede entrar en la convocatoria', { p: pB.short }), false);
        return false;
      }
      if (xiA >= 0 && xiB >= 0) {
        const tmp = s.xi[xiA]; s.xi[xiA] = s.xi[xiB]; s.xi[xiB] = tmp;
      } else if (xiA >= 0) {
        s.xi[xiA] = b;
        if (!convB && Array.isArray(s.squad18)) s.squad18 = s.squad18.filter(x => x !== a).concat([b]);
      } else if (xiB >= 0) {
        s.xi[xiB] = a;
        if (!convA && Array.isArray(s.squad18)) s.squad18 = s.squad18.filter(x => x !== b).concat([a]);
      } else if (convA !== convB && Array.isArray(s.squad18)) {
        const sale = convA ? a : b, entra = convA ? b : a;
        s.squad18 = s.squad18.filter(x => x !== sale).concat([entra]);
      } else return false;
      return true;
    };

  const ACTIONS = {
    'tac-presets'(silent) {
      if (!silent) Sound.click();
      showModal({
        tag: t('Tácticas'), title: t('Tácticas predefinidas'),
        html: `<p class="note" style="margin:0 0 12px">${t('Elige el sistema de juego. Los once puntos del minicampo muestran la posición de cada jugador en el campo.')}</p>${formationButtons()}`,
        cls: 'modal--presets'
      });
    },
    'tac-mode': (arg) => {
      if (!['pizarra', 'avanzadas'].includes(arg)) return;
      tacMode = arg;
      Sound.click(); refresh();
    },
    /* Cambio de plan táctico A/B/C: la identidad completa toma el mando
       (formación incluida) y el dibujo vivo se archiva en su casilla. */
    'tac-plan': (arg) => {
      const i = Number(arg);
      if (L.switchPlan && L.switchPlan(i)) {
        Sound.click();
        const s = S();
        toast(t('Plan {plan} al mando: {formation}', { plan: 'ABC'[i], formation: fName(s.formation) }));
        refresh();
      }
    },
    'adv-tab': (arg) => {
      if (!ADV_TABS.some(([k]) => k === arg)) return;
      advTab = arg;
      Sound.click(); refresh();
    },
    'adv-slot': (arg) => {
      advSlot = Number(arg);
      Sound.click(); refresh();
    },
    'adv-focus': (arg) => {
      /* escribe el patrón canónico de carriles + su proyección a la vez —
         la misma sincronía de un solo sentido que el toggle de la pizarra */
      L.setAdvFocus(Number(arg));
      Sound.click(); refresh();
    },
    'adv-mark': (arg) => {
      L.setAdvMark(advSlot, Number(arg));
      Sound.click(); refresh();
    },
    'adv-preset': (arg) => {
      const [phase, kind] = String(arg).split(':');
      L.presetAdvRuns(phase, kind || 'equilibrada');
      Sound.click(); refresh();
    },
    'adv-clear-run': (phase) => {
      L.clearAdvRun(phase, advSlot);
      Sound.click(); refresh();
    },
    'adv-clear-runs': (phase) => {
      L.clearAdvRun(phase);
      Sound.click(); refresh();
    },
    'adv-reset': () => {
      L.resetAdvanced();
      Sound.click(); refresh();
    },
    'tsim-play': () => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.toggle();
    },
    'tsim-speed': (arg) => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.setSpeed(Number(arg));
    },
    'tsim-restart': () => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.restart();
    },
    'tsim-mode': (arg) => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.setMode(String(arg));
    },
    'tsim-phase': (arg) => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.setPhase(String(arg));
    },
    'tsim-tool': (arg) => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.setTool(String(arg));
    },
    'tac-player': (arg) => {
      /* Clic en la tabla al estilo PCF: un jugador seleccionado y pulsas
         OTRO jugador y se intercambian de seccion (titular/convocado/no
         convocado). Con un slot del campo elegido, el jugador ocupa esa
         posicion (solo convocados). El mismo jugador deselecciona. */
      const id = arg;
      const p = L.player(id);
      if (!p) return;
      if (typeof selSlot === 'string' && selSlot[0] === 'p' && selSlot.slice(1) !== id) {
        if (swapJugadores(selSlot.slice(1), id)) Sound.click();
        selSlot = null;
        refresh(); renderInfo();
        return;
      }
      if (selSlot != null && typeof selSlot === 'number') {
        if (!L.isConvocado(id)) {
          toast(t('{p} no está en la convocatoria: intercámbialo por un convocado en la tabla', { p: p.short }), false);
          Sound.click(); refresh();
          return;
        }
        if (!L.setSlot(selSlot, id)) toast(t('No se puede colocar ahí'), false);
        selSlot = null;
      }
      else selSlot = selSlot === 'p' + id ? null : 'p' + id;
      Sound.click(); refresh();
    },
    'conv-toggle': (arg) => {
      const r = L.toggleConvocado(arg);
      const p = L.player(arg);
      if (r === true) Sound.click();
      else {
        const why = {
          lesionado: t('{p} está lesionado: no puede ser convocado', { p: p ? p.short : '' }),
          sancionado: t('{p} cumple un partido de sanción: no puede ser convocado', { p: p ? p.short : '' }),
          llena: t('La convocatoria está completa ({n}): saca a alguien primero', { n: L.MAX_CONV }),
          minimo: t('No puedes dejar la convocatoria con menos de {n} sanos', { n: L.MIN_FIT_CONV }),
          'sin-relevo': t('Es titular y no hay otro convocado sano para su puesto'),
          'no-esta': t('Jugador no encontrado')
        }[r] || t('No se pudo cambiar la convocatoria');
        toast(why, false);
      }
      refresh(); renderInfo();
    },
    'conv-auto': () => {
      L.autoConvocatoria();
      selSlot = null;
      Sound.click();
      toast(t('El segundo entrenador propone los {n} mejores sanos', { n: L.MAX_CONV }));
      refresh(); renderInfo();
    },
    'train-auto': () => {
      const antes = L.trainingCount();
      const n = L.autoTraining();
      Sound.click();
      toast(n > antes
        ? t('El preparador reparte el trabajo: {n} jugadores entrenando', { n })
        : t('Todos los jugadores ya tienen trabajo asignado'));
      refresh();
    },
    'ins-toggle': (arg) => {
      const p = L.player(arg);
      const r = L.toggleInsurance(arg);
      if (r === true) { Sound.save(); toast(t('{p} ya tiene póliza: la aseguradora cubrirá su tratamiento y su sueldo', { p: p ? p.short : '' })); }
      else if (r === 'baja') { Sound.click(); toast(t('Póliza de {p} cancelada', { p: p ? p.short : '' })); }
      else if (r === 'lesionado') toast(t('No se puede asegurar a un jugador ya lesionado'), false);
      else toast(t('No se pudo contratar la póliza'), false);
      refresh();
    },
    'tk-kind': (arg) => { tkKind = arg; Sound.click(); refresh(); },
    'tk-add': (arg) => {
      const s = S();
      const conf = ((s.tactics.takers || {})[tkKind] || []).slice();
      if (!conf.includes(arg)) conf.push(arg);
      L.setTakers(tkKind, conf);
      Sound.click(); refresh();
    },
    'tk-del': (arg) => {
      const s = S();
      const conf = ((s.tactics.takers || {})[tkKind] || []).filter(id => id !== arg);
      L.setTakers(tkKind, conf);
      Sound.click(); refresh();
    },
    'tk-up': (arg) => {
      const s = S();
      const conf = ((s.tactics.takers || {})[tkKind] || []).slice();
      const orden = L.takersInXI(tkKind).slice(0, 5).map(p => p.id);
      const base = conf.length ? conf : orden;
      const i = base.indexOf(arg);
      if (i > 0) { const tmp = base[i - 1]; base[i - 1] = base[i]; base[i] = tmp; L.setTakers(tkKind, base); }
      Sound.click(); refresh();
    },
    'tk-down': (arg) => {
      const s = S();
      const conf = ((s.tactics.takers || {})[tkKind] || []).slice();
      const orden = L.takersInXI(tkKind).slice(0, 5).map(p => p.id);
      const base = conf.length ? conf : orden;
      const i = base.indexOf(arg);
      if (i >= 0 && i < base.length - 1) { const tmp = base[i + 1]; base[i + 1] = base[i]; base[i] = tmp; L.setTakers(tkKind, base); }
      Sound.click(); refresh();
    },
    'close-screen': () => closeScreen(),
    close: closeModal,
    'prev-week'() { const k = prevVisible(S().view); if (k < 0) return; Sound.click(); S().view = k; renderHeader(); announceView(); },
    'next-week'() { const k = nextVisible(S().view); if (k < 0) return; Sound.click(); S().view = k; renderHeader(); announceView(); },
    save() {
      /* El dibujo de la pizarra es progreso como cualquier otro: se vuelca
         antes de grabar para que «Grabar liga» capture la última edición
         aunque el vigilante no haya llegado a verla. */
      flushTacPro();
      const ok = L.save();
      Sound.save();
      toast(t(ok ? 'Liga grabada en TEMPORADA_99.PCF' : 'No se pudo grabar: este navegador no permite guardar datos'), ok);
    },
    'save-close'() { ACTIONS.save(); closeModal(); },
    'save-exit'() { ACTIONS.save(); closeModal(); if (PCF.launcher && PCF.launcher.show) PCF.launcher.show(); },
    'to-launcher'() {
      /* «Salir sin grabar» descarta de verdad el progreso no grabado: la
         partida en memoria vuelve a la última grabación (o a una recién
         creada si nunca se grabó). Sin esto el aviso mentiría — reentrar
         al despacho por teamsel conserva el estado en memoria — y en el
         launcher podría quedar progreso sin grabar vivo. */
      if (L.unsavedProgress && L.unsavedProgress()) {
        if (!L.load()) L.reset();
      }
      closeModal();
      if (PCF.launcher && PCF.launcher.show) { PCF.launcher.show(); }
      applySettings();
    },
    reset() { L.reset(); closeModal(); renderAll(); toast(t('Nueva temporada {season} lista', { season: D.season })); tip(); },
    /* Entre-temporadas (slice 1): el botón principal del cierre de temporada.
       La evolución corre en packboot.continueSeason — si falla, el overlay
       se retira solo y el toast explica el callejón. */
    'next-season'() {
      if (!window.PCF || !PCF.packboot || !PCF.packboot.continueSeason || !PCF.evolution) {
        toast(t('La transición de temporada no está disponible en esta partida.'));
        return;
      }
      if (!PCF.packboot.active()) {
        toast(t('La transición de temporada solo existe en las ligas reales por ahora.'));
        return;
      }
      /* La tabla final viaja a la transición: los tres últimos descienden
         — incluido el usuario, innegociable — y la cola real de Segunda
         alimenta los ascensos (slice 3, segunda mitad). */
      const tablaFinal = L.standings().map(r => r.team.id);
      /* El cierre real de la temporada alimenta el estado de carrera
         (slice 4): posición y números de liga, títulos de copa ganados de
         verdad (champion solo se marca al ganar la final) y la caja viva. */
      const s = S();
      const rows = L.standings();
      const me = rows.find(r => r.team.id === U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
      const snap = {
        season: D.season,
        div: Number(D.div) || 1,
        money: s.money,
        pos: L.positionOf(U),
        pts: me.pts, pg: me.pg, pe: me.pe, pp: me.pp, gf: me.gf, gc: me.gc,
        leagueChampion: !!(rows[0] && rows[0].team.id === U),
        leagueName: D.leagueName || '',
        /* Los nombres viajan CRUDOS (el nombre del pack): el palmarés se
           traduce con tData() al pintarse — guardarlo ya traducido lo
           congelaría en el idioma de la captura. */
        cupsWon: Object.keys(s.cups || {})
          .filter(k => s.cups[k] && s.cups[k].champion)
          .map(k => ({ id: k, name: (L.COMPS[k] || {}).name || k })),
      };
      /* El banquillo y la pizarra cruzan el verano (slice 6): empleados
         vivos (con cursos, experiencia y contratos), táctica completa,
         formación y once. La traducción a claves estables corre dentro
         de continueSeason con la plantilla runtime aún disponible.
         El plan de entrenamiento (slice 8) viaja en el mismo carry:
         mismo destino, misma maquinaria de claves. */
      const carry = {
        staff2: s.staff2 || null,
        tactics: s.tactics || null,
        formation: s.formation || null,
        xi: Array.isArray(s.xi) ? s.xi.slice() : null,
        training: s.training || null
      };
      PCF.packboot.continueSeason(L.state.squad, L.state.youthPlus, tablaFinal, snap, carry).then(ok => {
        if (!ok) toast(t('No se pudo cerrar la temporada — inténtalo de nuevo.'));
      });
    },
    sound() {
      SET.set('sfx', !SET.get('sfx'));
      if (SET.get('sfx')) Sound.click();
      refresh();
    },
    'opt-tab'(k) { optTab = k; Sound.click(); refresh(); swapAnim(); },
    lang(code) {
      SET.set('lang', code);
      Sound.click();
    },
    'color-reset'() {
      SET.set('themeColor', '');
      Sound.click();
      const inp = document.querySelector('input[type="color"][data-setting="themeColor"]');
      if (inp) inp.value = '#2244aa';
    },
    tspeed(k) {
      SET.set('transitionSpeed', k);
      Sound.click();
      $$('.opt-speed .seg button').forEach(b => b.classList.toggle('is-on', b.dataset.arg === k));
    },
    'try-transition'() {
      if (!SET.get('transitions')) return;
      swapAnim();
      Sound.swoosh();
    },
    vol(arg) {
      const [key, d] = arg.split(':');
      SET.set(key, clamp(SET.get(key) + Number(d), 1, 100));
      Sound.click();
      syncVolume(key);
    },
    kickoff() { runMatch(false); },
    quick() { runMatch(true); },
    'res-week'(d) { resultsView += Number(d); Sound.click(); refresh(); },
    'view-week'(j) { S().view = Number(j); closeModal(); announceView(); },
    sign(id) { if (L.sign(id)) { Sound.save(); toast(t('¡Fichaje cerrado!')); } refresh(); renderAll(); },
    promote(id) {
      const y = (D.youth || []).find(x => x.id === id);
      if (L.promote(id)) { Sound.save(); toast(t('{name} ya es jugador del primer equipo', { name: y ? y.name : '' })); }
      refresh(); renderAll();
    },
    'fire-staff'(id) { if (L.fireStaff(id)) Sound.save(); refresh(); renderAll(); },
    'hire-staff'(arg) {
      const [role, idx] = arg.split(':');
      if (L.hireStaff(role, +idx)) Sound.save(); refresh(); renderAll();
    },
    'enroll-course'(arg) {
      const [role, cid] = arg.split(':');
      if (L.enrollCourse(role, cid)) Sound.save();
      refresh(); renderAll();
    },
    build(id) { if (L.buyUpgrade(id)) { Sound.save(); toast(t('Obras adjudicadas')); } refresh(); renderAll(); },
    bonus(b) { S().bonus = Number(b); Sound.click(); refresh(); },
    formation(f) {
      L.setFormation(f); selSlot = null; Sound.click(); refresh(); renderInfo();
      /* Si el cambio vino del modal de predefinidas, el modal NO se cierra:
         se recompone con la nueva selección marcada en oro para que el usuario
         vea lo que acaba de elegir y pueda comparar con las demás. */
      if (!$('#modal').hidden && $('#modal-body').querySelector('.fgrid')) ACTIONS['tac-presets'](true);
    },
    style(i) { S().tactics.style = Number(i); Sound.click(); refresh(); },
    'pick-slot'(i) {
      i = Number(i);
      Sound.click();
      /* selSlot puede ser un jugador elegido en la tabla de la pizarra
         ('p'+id): el slot pulsado pasa a ser suyo. */
      if (typeof selSlot === 'string' && selSlot[0] === 'p') {
        if (!L.setSlot(i, selSlot.slice(1))) toast(t('Ese jugador no está en la convocatoria'), false);
        selSlot = null; refresh(); renderInfo(); return;
      }
      if (selSlot == null) selSlot = i;
      else if (selSlot === i) selSlot = null;
      else {
        const xi = S().xi;
        [xi[selSlot], xi[i]] = [xi[i], xi[selSlot]];
        selSlot = null;
      }
      refresh(); renderInfo();
    },
    'auto-xi'() { L.autoPick(); selSlot = null; Sound.click(); refresh(); renderInfo(); },
    'open-ficha'(id) { Sound.click(); open('ficha', id); }
  };

  function syncVolume(key) {
    const input = $(`input[data-setting="${key}"]`);
    if (input) { input.value = SET.get(key); input.style.setProperty('--v', `${SET.get(key)}%`); }
    const out = $(`#out-${key}`);
    if (out) out.textContent = SET.get(key);
  }

  function onSetting(e) {
    const el = e.target;
    const key = el.dataset.setting;
    if (!key) return false;
    if (el.type === 'checkbox') {
      SET.set(key, el.checked);
      const box = $(`[data-vol="${key}Vol"]`);
      if (box) box.classList.toggle('is-off', !el.checked);
      if (key === 'sfx' && el.checked) Sound.click();
    } else if (el.type === 'color') {
      SET.set(key, el.value);
    } else {
      SET.set(key, Number(el.value));
      el.style.setProperty('--v', `${el.value}%`);
      const out = $(`#out-${key}`);
      if (out) out.textContent = el.value;
      if (key === 'sfxVol' && e.type === 'change') Sound.click();
    }
    return true;
  }

  /* Tema de color personalizable: la paleta azul por defecto vive en las
     variables --thN-rgb de styles.css. Si el usuario elige un color, todos
     los canales se desplazan en matiz la misma distancia (de 222deg, el azul
     pizarra base) conservando saturacion y luminosidad — los dorados, rojos
     y las fotos no se tocan. Cadena vacia = azul por defecto. */
  const TH_DEF = { th1: [15, 23, 42], th2: [30, 41, 59], th3: [2, 6, 23], th4: [147, 197, 253], th5: [142, 162, 192], th6: [100, 116, 139], th7: [59, 130, 246], th8: [37, 99, 235], th9: [96, 165, 250], th10: [12, 31, 77], th11: [22, 49, 111] };
  const rgb2hsl = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  const hsl2rgb = (h, s, l) => {
    h = ((h % 360) + 360) % 360 / 360;
    if (!s) { const v = Math.round(l * 255); return [v, v, v]; }
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { t = ((t % 1) + 1) % 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < .5) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(x => Math.round(x * 255));
  };
  function applyTheme() {
    const root = document.documentElement;
    const pick = SET.get('themeColor');
    if (!pick || typeof pick !== 'string' || !pick.startsWith('#')) {
      Object.keys({ ...TH_DEF, ...(PCF.THEME_PAL || {}) }).forEach(k => root.style.removeProperty('--' + k + '-rgb'));
      return;
    }
    const r = parseInt(pick.slice(1, 3), 16), g = parseInt(pick.slice(3, 5), 16), b = parseInt(pick.slice(5, 7), 16);
    const delta = rgb2hsl(r, g, b)[0] - 222;
    const PAL = { ...TH_DEF, ...(PCF.THEME_PAL || {}) };
    Object.entries(PAL).forEach(([k, [dr, dg, db]]) => {
      const [h, s, l] = rgb2hsl(dr, dg, db);
      const [nr, ng, nb] = hsl2rgb(h + delta, s, l);
      root.style.setProperty('--' + k + '-rgb', `${nr} ${ng} ${nb}`);
    });
  }

  /* Aplica las opciones que afectan a la pantalla, el idioma y el botón rápido de sonido. */
  function applySettings(changed) {
    const root = document.documentElement;
    applyTheme();
    root.classList.toggle('show-bg', !!SET.get('background') || !!(PCF.launcher && PCF.launcher.visible));
    root.classList.toggle('no-anim', !SET.get('transitions'));
    root.style.setProperty('--t-dur', `${transitionMs()}ms`);
    const btn = $('.sound-btn');
    btn.setAttribute('aria-pressed', String(!!SET.get('sfx')));
    $('.sound-btn__label', btn).textContent = t(SET.get('sfx') ? 'FX on' : 'FX off');
    if (changed === 'lang' || changed === undefined) {
      I.setLang(SET.get('lang'));
      translateStatic();
      renderAll();
      PCF.launcher.render();
      if (PCF.setup.visible) PCF.setup.render();
      if (changed === 'lang') { refresh(); swapAnim(); tip(); }
    }
  }

  function onBind(e) {
    if (onSetting(e)) return;
    const k = e.target.dataset.bind;
    if (e.target.type === 'range') {
      const min = Number(e.target.min || 0), max = Number(e.target.max || 100);
      e.target.style.setProperty('--v', `${((Number(e.target.value) - min) / (max - min)) * 100}%`);
    }
    if (!k) return;
    const v = Number(e.target.value);
    const s = S();
    const set = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
    if (k.startsWith('adv-')) {
      const av = L.advanced();
      if (k === 'adv-width') av.width = clamp(v, -2, 2);
      else if (k === 'adv-line') av.line = clamp(v, -2, 2);
      else if (k === 'adv-compact') av.compact = clamp(v, -2, 2);
      else if (k.startsWith('adv-ball-')) {
        const pos = k.slice('adv-ball-'.length);
        if (['DEF', 'MED', 'DEL'].includes(pos)) av.ball[pos] = clamp(v, 0, 3);
      }
      set(`#out-${k}`, e.target.value);
      return;
    }
    if (k === 'ticket') {
      s.ticket = v;
      const g = L.gateEstimate();
      set('#out-ticket', fmtTicket(v));
      set('#out-att', fmt(g.attendance));
      set('#out-fill', t('{n}% del aforo', { n: Math.round(g.fill * 100) }));
      set('#out-income', `${mMoney(g.income)}`);
    } else if (k === 'pressure') {
      s.tactics.pressure = v;
      set('#out-pressure', t(PRESS[v]));
      set('#out-strength', L.userStrength().toFixed(1));
    } else if (k === 'mentality') {
      s.tactics.mentality = v;
      set('#out-mentality', t(MENT[v + 2]));
    }
  }

  /* ---------------------------------------------------------------------
     ARRANQUE
  --------------------------------------------------------------------- */
  function init() {
    G.injectSprite();
    PCF.icons3d.inject();
    const sw = G.swoosh();
    $('.play-ball').insertAdjacentHTML('afterbegin', sw.back);
    $('.play-ball').insertAdjacentHTML('beforeend', sw.front);
    $$('[data-icon]').forEach(el => { el.innerHTML = G.icon(el.dataset.icon); });
    $('#trophy').innerHTML = '<img id="trophy-img" class="trophy__img" alt="" decoding="async">';

    const { loaded } = L.init();
    const LA = PCF.launcher;
    LA.mount({ t, esc, fmt, G, L, D, I, SET, Sound, card, open, closeModal, renderAll, tip, transitionMs, fxLabel, textOf,
      optionsTab(k) { optTab = k; open('opciones'); } });
    PCF.setup.mount({ t, esc, L, G, SET, Sound, transitionMs, renderAll, speak });
    PCF.teamsel.mount({ t, esc, G, SET, Sound, transitionMs });
    if (PCF.database) PCF.database.mount({ t, esc, G, SET, Sound, transitionMs });
    if (PCF.packboot && PCF.packboot.loadWorld) PCF.packboot.loadWorld();
    Object.assign(SECTIONS, LA.sections());
    Object.assign(ACTIONS, LA.actions());
    fitStage();
    addEventListener('resize', fitStage);
    /* Grabación real: cerrar o recargar la pestaña con progreso sin grabar
       pide la confirmación nativa del navegador; sin nada que perder no
       estorba. La grabación sigue siendo manual («Grabar liga») por diseño. */
    addEventListener('beforeunload', e => {
      if (L.unsavedProgress && L.unsavedProgress()) { e.preventDefault(); e.returnValue = ''; }
    });
    applySettings();
    if (D.leagueName) {
      const short = D.season.replace(/^\d{2}(\d{2})\/\d{2}(\d{2})$/, '$1/$2');
      const mh = $('.menu__head-title'); if (mh) { mh.removeAttribute('data-i18n'); mh.textContent = `${D.leagueName} ${short}`; }
      const mf = $('.modal__foot span'); if (mf) { mf.removeAttribute('data-i18n'); mf.textContent = `${L.team(U).name} · Temporada ${D.season}${L.team(U).stadium ? ' · ' + L.team(U).stadium : ''}`; }
    }
    if (PCF.world.consumeAutoEnter()) LA.hide(true);
    tip(loaded ? t('Partida cargada desde TEMPORADA_99.PCF. ¡Bienvenido de nuevo, míster!') : defaultTip());

    document.addEventListener('click', e => {
      /* El lienzo de la táctica avanzada necesita las coordenadas del clic:
         jugador seleccionado + punto del campo = vector de movimiento. Los
         botones de slot se procesan por la vía normal de acciones. */
      const advPitch = e.target.closest('[data-adv-pitch]');
      if (advPitch && !e.target.closest('button')) {
        const mode = advPitch.dataset.advPitch;
        const rect = advPitch.getBoundingClientRect();
        const x = clamp((e.clientX - rect.left) / rect.width * 100, 0, 100);
        const y = clamp((e.clientY - rect.top) / rect.height * 100, 0, 100);
        if ((mode === 'attack' || mode === 'defense') && advSlot != null) {
          L.setAdvRun(mode, advSlot, x, y);
          Sound.click(); refresh();
          e.preventDefault();
          return;
        }
        if (mode === 'ball') {
          advBall = { x, y };
          Sound.click(); refresh();
          e.preventDefault();
          return;
        }
      }
      const el = e.target.closest('[data-open],[data-action],[data-staff]');
      if (!el || el.disabled) return;
      if (el.dataset.staff) { Sound.click(); open('staff', el.dataset.staff); return; }
      if (el.dataset.open) { Sound.click(); open(el.dataset.open, el.dataset.arg || null); return; }
      const fn = ACTIONS[el.dataset.action];
      if (fn) fn(el.dataset.arg, el);
    });

    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
    $('#modal').addEventListener('animationend', e => {
      const m = $('#modal');
      if (e.target !== m) return;
      if (m.classList.contains('is-leaving')) finishClose();
      m.classList.remove('is-entering');
    });
    document.addEventListener('input', onBind);
    document.addEventListener('change', e => {
      if (e.target.dataset.setting) onSetting(e);
      else if ((e.target.dataset.bind || '').startsWith('adv-')) refresh();
      else if (e.target.dataset.train) {
        /* Asignación de entrenamiento: el desplegable de cada fila pone al
           jugador a trabajar una categoría (o lo retira con «Sin trabajo»). */
        const r = L.setTraining(e.target.dataset.train, e.target.value || null);
        if (r === 'tope') {
          toast(t('Ya entrenan {n} jugadores: retira a alguien primero', { n: L.MAX_TRAIN }), false);
        } else if (r !== true) {
          toast(t('No se pudo asignar el entrenamiento'), false);
        } else Sound.click();
        refresh();
      }
    });
    SET.onChange(applySettings);
    applyMgr();
    PCF.mgr.onChange(applyMgr);

    let lastTipEl = null;
    const onPoint = e => {
      const el = e.target.closest && e.target.closest('[data-tip]');
      if (!el || el === lastTipEl) return;
      lastTipEl = el;
      tip(el.dataset.tip);
      if (el.dataset.speech) $('#caption-speech').textContent = el.dataset.speech;
      Sound.hover();
    };
    document.addEventListener('mouseover', onPoint);

    /* Enlace visual tabla <-> campo: al pasar por la fila de un jugador se
       ilumina su chapa en la pizarra, y al reves. Va por data-pid. */
    document.addEventListener('mouseover', e => {
      const el = e.target.closest && e.target.closest('[data-pid]');
      document.querySelectorAll('.is-hot').forEach(x => x.classList.remove('is-hot'));
      if (!el || !el.dataset.pid) return;
      document.querySelectorAll('[data-pid="' + el.dataset.pid + '"]').forEach(x => {
        if (x !== el) x.classList.add('is-hot');
      });
    });
    document.addEventListener('focusin', onPoint);

    document.addEventListener('keydown', e => {
      const modalOpen = !$('#modal').hidden;
      if (e.key === 'Escape' && modalOpen) { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Escape' && screenOpen()) { e.preventDefault(); closeScreen(); return; }

    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
