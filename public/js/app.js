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
  /* Los inputs de dinero hablan en la unidad que VE el usuario (los
     M pts o M € ya escalados por eraK); el motor negocia en su unidad
     canónica interna — se convierte en ambos sentidos. */
  const moneyIn = n => useEuros() ? n * PTA_EURO / eraK() : n / eraK();
  const moneyOut = n => useEuros() ? Math.round(n * eraK() / PTA_EURO * 10) / 10 : Math.round(n * eraK());
  const numDec1 = n => {
    const loc = ((I.LANGS.find(l => l.code === I.lang)) || I.LANGS[0]).locale;
    try { return new Intl.NumberFormat(loc, { minimumFractionDigits: 0, maximumFractionDigits: 1, useGrouping: 'always' }).format(n); }
    catch (e) { return String(Math.round(n * 10) / 10); }
  };
  /* Variante decimal de mMoney para las cantidades de contrato: la vista
     previa de una renovación no puede redondear 4.8 a 5 — el coste que se
     muestra es el coste que se firma. */
  const mMoney1 = n => {
    const v = n * eraK();
    const x = useEuros() ? v / PTA_EURO : v;
    return `${numDec1(x)} ${unitM()}`;
  };

  const Sound = PCF.audio.fx;
  const SET = PCF.settings;

  const POS = { POR: 'Portero', DEF: 'Defensa', MED: 'Centrocampista', DEL: 'Delantero' };
  const POS_SHORT = { POR: 'POR', DEF: 'DEF', MED: 'MED', DEL: 'DEL' };
  const LINK_LABEL = { fichar: 'Fichar', salidas: 'Salidas', tacticas: 'Tácticas', plantilla: 'Plantilla', alineacion: 'Alineación', caja: 'Caja', rival: 'Ver rival', estadio: 'Estadio', filial: 'Filial', negociar: 'Negociación', futuro: 'Futuro del mánager', pretemporada: 'Pretemporada' };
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
  /* Ticket de fecha del cromo PCF5: mes arriba, número grande (rojo los
     domingos como en el original), día de la semana y año — cuatro líneas
     de cartulina. */
  const p5Ticket = d => {
    const p = new Intl.DateTimeFormat(I.localeOf ? I.localeOf() : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(d);
    const get = k => (p.find(x => x.type === k) || {}).value || '';
    const cap = s2 => s2 ? s2.charAt(0).toUpperCase() + s2.slice(1) : '';
    return `<span class="p5tk-m">${cap(get('month'))}</span><b class="p5tk-d${d.getDay() === 0 ? ' is-dom' : ''}">${get('day')}</b><span class="p5tk-w">${cap(get('weekday'))}</span><span class="p5tk-y">${get('year')}</span>`;
  };
  const coachOf = tm => (tm.id === U ? D.userManager : tm.coach || (tm.country ? t(tm.country) : '') || tm.league || '');
  const roleOf = tm => t(tm.id === U ? 'Mánager' : tm.coach ? 'Entrenador' : tm.country ? 'País' : 'Categoría');
  const compOf = i => L.COMPS[L.eventAt(i).comp];
  /* Los nombres y siglas de competición vienen del pack de datos («La Liga»)
     o del data.js genérico («Copa del Rey»): son datos, no interfaz — tData
     traduce los genéricos con fila en T y no anota deuda con los propios. */
  const compName = c => tData(c.name);
  const compShort = c => tData(c.short);
  /* Paleta de la leyenda PCF5: Liga clara, Copa amarilla, Copa de
     Europa/Champions verde, UEFA violeta; cualquier otra cae al
     salmón del banco. */
  const compColor = id => ({ liga: '#9dbce8', copa: '#ffd43b', ucl: '#5ab45a', uefa: '#b06ac8' })[id] || '#d99080';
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
    const ready = s.xi.length === 11 && s.xi.every(id => { const p = L.player(id); return p && !p.injured && !p.suspended && !p.intlAway; });
    const xiStatus = $('#xi-status');
    xiStatus.textContent = t(ready ? 'Once listo' : 'Revisa el once');
    xiStatus.classList.toggle('is-warn', !ready);
    $('#money-head').textContent = `${fmtMoney(s.money)} ${unitM()}`;
    $('#budget-head').textContent = `${mMoney(s.budget)} ${t('para fichar')}`;
    $('#position-head').textContent = s.results.length ? t('{n}º en Liga', { n: L.positionOf(U) }) : (D.leagueName || t('1ª División'));
    $('#money-display').textContent = `${t('Caja')}: ${fmtMoney(s.money)} ${unitM()}`;
    /* El chip de la junta junto al ticker (factory F-11/F-12, spec
       directiva §Flujo): objetivo + confianza a la vista en el desk;
       urgente cuando hay ultimátum vivo o la carrera ya murió. */
    const chip = $('#board-chip');
    if (chip) {
      const b = L.boardRead ? L.boardRead() : null;
      if (b && b.objective) {
        chip.innerHTML = b.fired
          ? `${esc(t('La Junta'))}: <b>${esc(t('Cesado'))}</b>`
          : b.ultimatum
            ? `${esc(t('Ultimátum'))}: <b>${esc(t('{n} semanas', { n: b.ultimatum.weeks }))}</b> · ${Math.round(b.confidence)}%`
            : `${esc(t('Objetivo'))}: <b>${esc(t(b.objective.label))}</b> · ${Math.round(b.confidence)}%`;
        chip.classList.toggle('is-urgent', !!(b.fired || b.ultimatum || b.status === 'failed' || b.confidence < 25));
        chip.hidden = false;
      } else chip.hidden = true;
    }
    $('#caption-stadium').textContent = t('{stadium} · {n} plazas', { stadium: L.team(U).stadium, n: fmt(s.capacity) });

    const badge = $('#news-badge');
    badge.hidden = !s.unread;
    badge.textContent = s.unread;

    const play = $('#btn-play');
    const fired = L.boardFired && L.boardFired();
    if (fired) {
      /* La carrera murió: SEGUIR ya no juega, lleva a la pantalla de
         cese; el repaso de la temporada sigue abierto por el resto de
         accesos (spec F-12: el save queda). */
      play.dataset.tip = t('La junta te ha cesado: la carrera en este club ha terminado.');
      $('#play-meta').textContent = t('Cesado');
    } else if (L.over) {
      play.dataset.tip = t('Temporada terminada: consulta la clasificación final o empieza otra.');
      $('#play-meta').textContent = t('Fin de temporada');
    } else {
      /* Pretemporada (F-18): mientras la fase está viva SEGUIR juega el
         amistoso que toca — el chip anuncia el partido de verano, no la
         J1 que espera detrás. */
      const pre = L.preseasonPending && L.preseasonPending();
      const pn = pre && L.preseasonNext ? L.preseasonNext() : null;
      if (pn && pn.next) {
        const rv = L.team(pn.next.rid);
        const kind = pn.next.pres ? t('Presentación') : t('Amistoso');
        play.dataset.tip = `${t('¡Seguir!')} ${t('Pretemporada')} · ${kind}: ${t(pn.next.home ? 'en casa' : 'fuera')} · ${rv ? esc(rv.name) : ''}`;
        $('#play-meta').textContent = `${kind} · ${rv ? rv.short : ''}`;
        play.dataset.comp = 'amistoso';
      } else {
        const fx = L.fixtureAt(s.ev);
        const comp = compOf(s.ev);
        const rival = L.team(fx.h === U ? fx.a : fx.h);
        play.dataset.tip = `${t('¡Seguir!')} ${compName(comp)} · ${fxLabel(fx)}: ${L.team(fx.h).name} - ${L.team(fx.a).name}`;
        $('#play-meta').textContent = `${compShort(comp)} · ${rival.short}`;
        play.dataset.comp = fx.comp;
      }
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
  function staffPhotoFor(emp, roleId) {
    const faces = window.STAFFFACE;
    if (!emp || !faces || typeof faces.faceFor !== 'function') return null;
    return faces.faceFor({ ...emp, role: roleId }) || null;
  }

  function staffPerson(roleId) {
    const base = D.staff.find(e => e.id === roleId);
    if (!base) return null;
    const emp = window.STAFF && S().staff2 ? S().staff2[roleId] : null;
    if (!emp) return { ...base, vacant: true, name: t('Vacante') };
    return { ...base, name: emp.name, look: emp.look || base.look, photo: staffPhotoFor(emp, roleId), emp };
  }

  /* Icono 3D del rol en la tarjeta del desk (F-33): el empleado se lee
     por su símbolo de icons3d, como los objetos del menú — nunca
     iconos genéricos (ESTILO §4). */
  const ROLE_ICON = {
    secretario: 'i3-sign', segundo: 'i3-tactics', medico: 'i3-medic',
    financiero: 'i3-cash', ojeador: 'i3-scout', preparador: 'i3-lineup',
    director: 'i3-decisions', instalaciones: 'i3-stadium', cantera: 'i3-youth'
  };
  const roleIcon = id => {
    const ic = ROLE_ICON[id] || 'i3-staff';
    return G.icon(ic, 'staff-card__ric', PCF.icons3d.viewBox(ic));
  };
  /* Icono de familia para los avisos del feed (F-03): mapea el destino del
     acceso a un símbolo de icons3d — nunca iconos genéricos (ESTILO §4). */
  const FEED_ICON = {
    lesionados: 'i3-medic', decisiones: 'i3-decisions', caja: 'i3-cash',
    fichar: 'i3-sign', salidas: 'i3-sign', empleados: 'i3-staff', estadio: 'i3-stadium',
    filial: 'i3-youth', tacticas: 'i3-tactics', entrenamiento: 'i3-lineup',
    plantilla: 'i3-squad', bandeja: 'i3-tray'
  };
  const feedIcon = a => {
    const id = FEED_ICON[a.act && a.act.open] || 'i3-news';
    return G.icon(id, 'feedpop__ic', PCF.icons3d.viewBox(id));
  };
  /* etiqueta del destino del acceso directo (nombres de sección ya i18n) */
  const FEED_DEST = { lesionados: 'Lesionados', decisiones: 'Decisiones', caja: 'Caja', fichar: 'Fichar', salidas: 'Salidas', empleados: 'Empleados', empleado: 'Ficha', estadio: 'Estadio', filial: 'Filial', tacticas: 'Tácticas', entrenamiento: 'Entrenamiento', plantilla: 'Plantilla', alineacion: 'Alineación', negociar: 'Negociación', futuro: 'Futuro del mánager', pretemporada: 'Pretemporada', bandeja: 'Bandeja', noticias: 'Noticias' };
  const feedDest = a => a.act ? t(FEED_DEST[a.act.open] || LINK_LABEL[a.act.open] || a.act.open) : '';

  function renderStaff() {
    const s = S();
    closeFeedPop();
    $('#staff-strip').innerHTML = D.staff.map(e => {
      const r = staffReport(e);
      const person = staffPerson(e.id);
      const lvl5 = person.emp ? Math.round(person.emp.level / 2) : 0;
      const q = L.deskFeed ? L.deskFeed(e.id) : [];
      const unread = L.feedUnread ? L.feedUnread(e.id) : 0;
      const urgent = q.some(a => a.urg === 'urgent');
      const top = q[0];
      /* F-33: la tarjeta es todo retrato — la cara llena el tile y el
         chrome va superpuesto (banda de rol + píldora de aviso arriba,
         burbuja corta y barra de nombre abajo). La frase del aviso vive
         en el popover, no en la tarjeta (ESTILO §0.1.2). */
      return `<button class="staff-card${r.alert ? ' is-alert' : ''}${person.vacant ? ' is-vacant' : ''}${urgent ? ' is-urgent' : ''}" data-staff="${e.id}"
          data-tip="${esc(`${t(e.role)} (${person.name}): ${r.quote}`)}" data-speech="${esc(r.short)}"${q.length ? ' aria-haspopup="dialog"' : ''}>
        <span class="staff-card__portrait">${G.portrait(person, true)}
          <span class="staff-card__head">
            <span class="staff-card__role">${roleIcon(e.id)}${esc(t(e.tag))}</span>
            <span class="staff-card__hud">
              ${top ? `<span class="staff-card__feed urg-${top.urg}${unread ? ' is-unread' : ''}" data-tip="${esc(t(top.key, top.params))}">${feedIcon(top)}${q.length > 1 ? `<span class="staff-card__feedn">+${q.length - 1}</span>` : ''}</span>`
                : (unread || r.alert) ? `<span class="staff-card__alert" aria-label="${esc(t('Aviso'))}"></span>` : ''}
            </span>
          </span>
          <span class="staff-card__bubble">${esc(r.short)}</span>
          <span class="staff-card__bar"><span class="staff-card__name">${esc(person.name)}</span>${levelBars(lvl5)}</span>
        </span>
      </button>`;
    }).join('');
    $('#caption-speech').textContent = staffReport(D.staff[0]).short;
  }

  /* ---------- popover del feed del desk (factory F-03) ----------
     La tarjeta abre un panel anclado sobre el strip: la cola del rol
     (máx ~5 filas visibles, scroll si hay más) con el acceso directo de
     cada aviso y un pie con la ficha del empleado. Abrir marca leídos;
     fuera/Escape cierra. */
  let feedPopRole = null;
  function feedPopEl() {
    let p = $('#feedpop');
    if (!p) {
      p = document.createElement('div');
      p.id = 'feedpop';
      p.className = 'feedpop';
      p.setAttribute('role', 'dialog');
      p.hidden = true;
      $('.bottom').appendChild(p);
      p.addEventListener('click', ev => {
        if (ev.target.closest('[data-feedx]')) { Sound.click(); closeFeedPop(); return; }
        if (ev.target.closest('[data-feedhire]')) {
          const role = feedPopRole;
          Sound.click(); closeFeedPop(); open('contratar', role); return;
        }
        if (ev.target.closest('[data-feedficha]')) {
          const role = feedPopRole;
          Sound.click(); closeFeedPop(); open('staff', role); return;
        }
        const row = ev.target.closest('[data-feedi]');
        if (row) {
          const a = L.deskFeed(feedPopRole)[Number(row.dataset.feedi)];
          Sound.click(); closeFeedPop();
          if (a && a.act) feedLand(a.act);
        }
      });
    }
    return p;
  }
  function closeFeedPop() {
    feedPopRole = null;
    const p = $('#feedpop');
    if (p) p.hidden = true;
  }
  /* Destino exacto del acceso: abre la pantalla y, cuando el ítem está
     pintado con su ancla, hace scroll + destello. Las vías:
     decisiones/fichar → atributo data-offer/data-tr del ítem;
     plantilla → fila data-arg; empleados → tarjeta data-role;
     lesionados → inj-card[data-pid] dentro del shadow de alipro
     (id de página via aliIdMap); tacticas/avisos → tarjeta del asesor. */
  function feedLand(act) {
    open(act.open, act.arg);
    if (!act.arg && act.open !== 'tacticas') return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      let el = null;
      if (act.open === 'tacticas' && act.arg === 'avisos') {
        const doc = tacProFrame() && tacProFrame().contentDocument;
        const card = doc && doc.getElementById('assistant-card');
        if (card && !card.hidden) card.click();
        return;
      }
      if (act.open === 'lesionados') {
        const doc = aliProFrame() && aliProFrame().contentDocument;
        const pid = aliIdMap && aliIdMap.byReal[act.arg];
        if (doc && pid) el = doc.querySelector(`.inj-card[data-pid="${pid}"]`);
      } else {
        /* el contenedor se elige por el destino, no por lo que esté
           abierto: una pantalla puede quedar debajo de un modal. */
        const root = (SCREEN_VIEWS[act.open] ? $('#scr-body') : $('#modal-body')) || document;
        const sel = act.open === 'decisiones' ? `[data-offer="${CSS.escape(act.arg)}"]`
          : act.open === 'fichar' ? `[data-tr="${CSS.escape(act.arg)}"]`
          : act.open === 'salidas' ? `[data-sale="${CSS.escape(act.arg)}"]`
          : act.open === 'empleados' ? `[data-role="${CSS.escape(act.arg)}"]`
          : act.open === 'bandeja' ? `[data-dil="${CSS.escape(act.arg)}"]`
          : `[data-arg="${CSS.escape(act.arg)}"]`;
        el = root.querySelector(sel);
      }
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'auto' });
        el.classList.add('feed-hl');
        setTimeout(() => el.classList.remove('feed-hl'), 1700);
      }
    }));
  }
  function openFeedPop(role, card) {
    const pop = feedPopEl();
    if (feedPopRole === role && !pop.hidden) { closeFeedPop(); return; }
    feedPopRole = role;
    const e = D.staff.find(x => x.id === role);
    const person = staffPerson(role);
    const q = L.deskFeed(role);
    const r = staffReport(e);
    /* F-33: cabecera con retrato + nivel (el empleado se ve, no solo se
       nombra); el estado en reposo lleva la línea corta y la frase
       larga pasa al tooltip — el popover no muestra párrafos
       (ESTILO §0.1.2). */
    const lvl5 = person.emp ? Math.round(person.emp.level / 2) : 0;
    pop.innerHTML = `<div class="feedpop__head">
        <span class="feedpop__face">${G.portrait(person, true)}</span>
        <span class="feedpop__who">${esc(t(e.role))} · <b>${esc(person.name)}</b>${lvl5 ? levelBars(lvl5) : ''}</span>
        <button type="button" class="feedpop__x" data-feedx aria-label="${esc(t('Cerrar'))}">✕</button>
      </div>
      <div class="feedpop__list">${person.vacant ? `
        <button type="button" class="feedpop__row urg-warn feedpop__row--hire" data-feedhire data-tip="${esc(t('Función sin cubrir: nadie vigila este frente del club.'))}">
          ${G.icon('i3-staff', 'feedpop__ic', PCF.icons3d.viewBox('i3-staff'))}
          <span class="feedpop__txt">${esc(t('Función sin cubrir'))}</span>
          <span class="feedpop__go">${esc(t('Contratar'))} ›</span>
        </button>` : ''}${q.length ? q.map((a, i) => `
        <button type="button" class="feedpop__row urg-${a.urg}${a.unread ? ' is-unread' : ''}" data-feedi="${i}"${a.act ? '' : ' disabled'}>
          ${feedIcon(a)}
          <span class="feedpop__txt">${esc(t(a.key, a.params))}</span>
          ${a.act ? `<span class="feedpop__go">${esc(feedDest(a))} ›</span>` : ''}
        </button>`).join('')
        : person.vacant ? '' : `<div class="feedpop__row feedpop__row--rest" data-tip="${esc(r.quote)}">${G.icon(ROLE_ICON[e.id] || 'i3-staff', 'feedpop__ic', PCF.icons3d.viewBox(ROLE_ICON[e.id] || 'i3-staff'))}<span class="feedpop__txt">${esc(r.short)}</span></div>`}
      </div>
      <div class="feedpop__foot"><button type="button" class="feedpop__ficha" data-feedficha>${t('Ficha')} · ${esc(person.name)} ›</button></div>`;
    /* anclaje: .bottom es el contenedor posicionado; el strip está escalado
       con el stage, así que las coordenadas locales se sacan del rect
       dividiendo por la escala visible */
    const bottom = $('.bottom');
    const scale = bottom.getBoundingClientRect().width / bottom.offsetWidth || 1;
    const br = bottom.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const pw = Math.min(380, bottom.offsetWidth - 16);
    const cx = (cr.left + cr.width / 2 - br.left) / scale;
    pop.style.width = pw + 'px';
    pop.style.left = Math.max(8, Math.min(cx - pw / 2, bottom.offsetWidth - pw - 8)) + 'px';
    pop.style.bottom = (bottom.offsetHeight - $('#staff-strip').offsetTop + 6) + 'px';
    pop.hidden = false;
    L.feedRead(role);
    /* el punto de no leído cae al instante sin repintar el strip — el
       popover sigue anclado a la tarjeta vieja */
    const dot = card.querySelector('.staff-card__alert');
    if (dot && !staffReport(e).alert) dot.remove();
    pop.querySelector('.feedpop__row') && pop.querySelector('.feedpop__row').focus({ preventScroll: true });
  }

  function renderAll() {
    renderHeader();
    renderInfo();
    renderStaff();
    /* El cese abre su pantalla en cuanto el estado lo declara (una sola
       vez por carga): tras cerrarla queda el desk congelado de repaso. */
    if (!ceseShown && L.boardFired && L.boardFired()) {
      ceseShown = true;
      open('cese');
    }
    /* La escena de campeón (F-16) abre su pantalla en cuanto el estado
       declara un título sin celebrar — una vez por trofeo. Si el modal
       del partido está abierto queda registrado como retorno: cerrar la
       celebración devuelve a la crónica de la final, como en el cese. */
    const pendTitle = L.championPending && L.championPending();
    if (pendTitle && screenName !== 'campeon') {
      L.championSeen(pendTitle.comp);
      open('campeon', pendTitle.comp);
    }
    /* La pretemporada (F-18) abre su pantalla al arrancar la temporada
       nueva y la reabre tras cada amistoso jugado — el cierre manual no
       fuerza la reapertura (preUiSeen guarda el marcador visto). Si la
       pantalla ya estaba abierta bajo el modal del partido, solo se
       repinta SU capa: refresh() repintaría también el modal y pisaría
       la crónica con la previa del siguiente amistoso. */
    const prePend = L.preseasonPending && L.preseasonPending();
    if (prePend) {
      const played = (prePend.friendlies || []).filter(f => f.played).length;
      if (screenName !== 'pretemporada' && played > preUiSeen) { preUiSeen = played; open('pretemporada'); }
      else if (screenName === 'pretemporada' && played !== preUiSeen) {
        preUiSeen = played;
        const cfg = SECTIONS.pretemporada();
        paintScreenHeader('pretemporada', cfg);
        $('#scr-body').innerHTML = cfg.html;
      }
    }
  }

  /* ---------------------------------------------------------------------
     VENTANAS
  --------------------------------------------------------------------- */
  let current = null, currentArg = null, lastFocus = null;
  /* Pantallas propias (no modales): clasificacion y resultados ocupan el
     escritorio entero como en el PCF original — la capa #screen cubre el
     desk y los modales de verdad (fichas, copas) siguen abriendose encima. */
  /* F-27 (spec estilo-pantallas, respuesta 13): las secciones principales
     del desk son pantallas independientes con su cabecera y su «Volver»;
     el modal queda para sub-flujos dentro de ellas (fichas, negociación,
     crédito) y diálogos de utilidad (opciones, abandonar, partido). */
  const SCREEN_VIEWS = { clasificacion: 1, resultados: 1, calendario: 1, plantilla: 1, rival: 1, caja: 1, decisiones: 1, bandeja: 1, estadio: 1, noticias: 1, club: 1, fichar: 1, salidas: 1, goles: 1, competicion: 1, empleados: 1, tacticas: 1, tiradores: 1, tiradorespro: 1, dorsales: 1, alineacion: 1, entrenamiento: 1, lesionados: 1, estadisticas: 1, seguros: 1, calificacion: 1, cese: 1, futuro: 1, campeon: 1, pretemporada: 1, partidocfg: 1, fin: 1 };
  /* Marcador de auto-apertura de la pretemporada (F-18): cuántos
     amistosos jugados ya vio la pantalla en esta carga — efímero, cada
     recarga la muestra una vez. */
  let preUiSeen = -1;
  let screenName = null, screenArg = null, screenReturn = null, screenLeaving = null;
  /* El cese (F-12) abre su pantalla UNA vez por carga de la carrera:
     al cerrarla queda el escritorio congelado para el repaso — el save
     muere como carrera pero se conserva (spec directiva regla 3). */
  let ceseShown = false;
  let resultsView = null, clasView = null, calView = null, rivView = 'info', selSlot = null, matchTimer = null, vizCtl = null, tkKind = 'pen', ficharTab = 'entradas';
  /* PV-11 — solapas de la ficha pjug: tramo superior (perfil/técnicas/
     palmarés/trayectoria) y mini-solapa de PERFIL (datos/seguimiento/notas). */
  let fichaTab = 'perfil', fichaSub = 'datos';
  /* Estado de la ventana News extra (PV-05): competición del papel,
     sección del pie y semana — resets al entrar como rivView/calView. */
  let newsScope = 'liga', newsSec = 'fichajes', newsSem = 'actual';
  /* Caja (PV-13): vista (ambos/ing/gas), periodo (semana/temporada) y
     la semana hojeada — resets al entrar como rivView/calView. */
  let cajaView = 'ambos', cajaPeriodo = 'semana', cajaSem = null;
  /* Info manager (PV-17): fila elegida de la tabla de carrera —
     índice o 'total' (el icono TOTALES de PCF5). */
  let mgrSel = null;
  /* Goleadores (PV-18): los 3 huecos de COMPARA guardan la clave
     `equipo|corto` del pichichi elegido; `golArm` es el hueco armado
     que espera el clic sobre una fila de la tabla. */
  let golSlots = [null, null, null], golArm = null;
  /* Competición (PV-19): la ronda hojeada en el selector ◀▶ de cada
     copa — memoria por competición mientras dure la vista. */
  let cmpSel = {};
  /* Junta (PV-14): los campos de prima del calco PCF5 llevan el valor
     pendiente (los ◀▶ lo preparan y el ok lo firma) y la tabla de
     créditos recuerda la fila marcada con el checkbox rosa. */
  let juntaPrima = null, juntaPrimaObj = null, juntaCred = null;
  /* F-19 (spec mapa-componente): filtro por origen de la agenda de
     fichajes con el worldmap compartido. Estado de vista efímero como
     ficharTab — no viaja al save: fmapOpen (panel plegable),
     fmapCountry/fmapClub (filtro activo), fmapRegion (lente del mapa) y
     fmap (la instancia viva montada tras cada render del modal). */
  let fmapOpen = false, fmapCountry = '', fmapClub = '', fmapRegion = 'mundo', fmap = null;
  /* F-29 (spec mapa-componente §F-29): el panel tiene dos modos —
     'agenda' (el filtro de F-19 + lectura del director) e 'historial'
     (operaciones del mánager por país). Estado de vista efímero. */
  let fmapMode = 'agenda';
  /* PV-07 (calco OFERTAS de PCF5): el navegador de clubes de la
     pestaña Salidas — ámbito país/europa, bolsa divisional viva
     (liga|segunda|ucl|uefa), filtro por club comprador y lente de país
     del mapa. Efímeros como ficharTab; ofmap es la instancia del
     worldmap montada tras cada render. */
  let ofrScope = 'pais', ofrPool = 'liga', ofrClub = '', ofrCountry = '', ofmap = null;
  /* PV-28 (calco PRETEMPORADA de PCF5): la bolsa activa del navegador
     de escudos ('liga'|'segunda'|'pais:ISO2') y la fila armada de la
     tabla que recibe el rival elegido — el número negro del original.
     Efímeros como los de ofr. */
  let prePool = 'liga', preArm = null;
  /* pestaña activa del modal de empleado (F4.1) — se reinicia al cerrar
     el modal como la de opciones: cada apertura aterriza en Resumen */
  let empTab = 'resumen';
  /* F4.4: la conmutación Tarjetas|Comparación de la bolsa de empleo —
     estado de vista efímero, muere al cerrar el modal como la pestaña
     de la ficha (cada apertura aterriza en Tarjetas). */
  let contratarCmp = false;
  /* candidato seleccionado en la bolsa (panel lateral de la maqueta) */
  let empHireSel = 0;
  let empHireSelRole = null;
  /* Estado del visor del árbol (F4.2): zoom 0 = auto-ajuste al ancho del
     panel (se calcula en cada construcción y se conserva en empTreeFitZ
     para que los botones partan del zoom visible), nodo seleccionado y
     filtro de resaltado. Los tres se reinician al cerrar el modal: cada
     apertura aterriza en la vista de conjunto sin selección. */
  let empTreeZoom = 0, empTreeFitZ = 1, empTreeSel = null, empTreeFilter = 'todos';
  let tacPhase = 'atk';   // fase editada en la pizarra simple: atk (con balón) | def (sin balón)
  /* Configuración del partido (F-39): acción armada esperando la tecla
     que la redefine (la captura va por un keydown en fase de captura) y
     el último conflicto detectado para avisarlo en la propia pantalla.
     vizKey es el escuchador de la tecla de pausa durante el partido
     visual — se retira al acabar. Todo estado de vista efímero. */
  let mcfgArmed = null, mcfgWarn = null, vizKey = null;

  /* F-39: etiqueta legible de un KeyboardEvent.code para las teclas —
     flechas y teclas con nombre propio mapeadas, los prefijos
     Key/Digit/Numpad recortados al carácter. */
  const KEY_LABEL = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Space: '␣', Escape: 'Esc', Enter: '↵', Backspace: '⌫', Tab: '⇥',
    CapsLock: 'Bloq', ShiftLeft: 'Mayús', ShiftRight: 'Mayús',
    ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt',
    Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
    Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/',
    Backquote: 'º', IntlBackslash: 'º', NumpadEnter: '↵',
  };
  const KEYCAP_WIDE = new Set(['Tab', 'CapsLock', 'ShiftLeft', 'ShiftRight', 'Enter', 'Backspace']);
  const keyLabel = code => {
    if (KEY_LABEL[code]) return KEY_LABEL[code];
    const m = /^(Key|Digit|Numpad)(.+)$/.exec(code || '');
    return m ? m[2].toUpperCase() : String(code || '?');
  };
  /* Nombres i18n de las nueve acciones redefinibles (spec PI-1). */
  const MCFG_ACT_LABEL = {
    up: 'Arriba', down: 'Abajo', left: 'Izquierda', right: 'Derecha',
    pass: 'Pase', shoot: 'Tiro', sprint: 'Regate, entrada y rápido',
    change: 'Cambio de jugador', pause: 'Pausa',
  };
  /* Botones de arranque de la previa (F-39/F-40): el modo por defecto de
     S.mcfg lleva el énfasis btn--go; los cuatro modos están vivos — el
     interactivo juega sobre el visor 2D con las teclas redefinibles. */
  function matchActionBtns() {
    const mc = L.matchCfg();
    const modes = [['interactive', 'interactive', 'Partido interactivo'], ['viz', 'viz', 'Partido visual'], ['cronica', 'kickoff', 'Jugar partido'], ['quick', 'quick', 'Resultado rápido']]
      .map(([m, a, lab]) => `<button class="btn${mc.mode === m ? ' btn--go' : ''}" data-action="${a}">${t(lab)}</button>`).join('');
    return modes;
  }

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
  const tacProFrame = () => document.querySelector('#scr-body [data-tacpro]');
  const r4 = v => Math.round((Number(v) || 0) * 10000) / 10000;

  /* Lee el estado de la página y lo traduce al blob de persistencia:
     flechas por SLOT de sistema (el id local es slot+1 por construcción de
     la siembra), marcaje por SLOT RIVAL (el rival cambia cada semana — la
     instrucción honesta es «marca al que ocupe esa demarcación»), roles por
     id real de jugador. Null si la página no está lista o está malformada. */
  function readTacProBlob(win) {
    const pro = win && win.PCFPRO;
    if (!pro || !pro.state || !Array.isArray(pro.state.slots) || pro.state.slots.length < 3) return null;
    const st = typeof pro.snapshot === 'function' ? pro.snapshot() : pro.state;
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
        const out = { slot: sl, type: a.type, toX: r4(a.toX), toY: r4(a.toY) };
        if (a.toPlayerId != null) {
          const toSl = Math.round(Number(a.toPlayerId) - 1);
          if (toSl >= 0 && toSl <= 10 && toSl !== sl) out.toSlot = toSl;
        }
        if (a.shotX != null && a.shotY != null) { out.shotX = r4(a.shotX); out.shotY = r4(a.shotY); }
        return out;
      }).filter(Boolean),
    }));
    const roles = {};
    (st.players || []).forEach(p => {
      const rid = realIds[p.id];
      if (rid != null && pro.ROLES[p.role]) roles[rid] = p.role;
    });
    const boardSlots = Array.isArray(st.boardSlots) ? JSON.parse(JSON.stringify(st.boardSlots.slice(0, 3))) : [];
    const schemes = Array.isArray(st.schemes) ? JSON.parse(JSON.stringify(st.schemes.slice(0, 8))) : [];
    return {
      v: 1,
      activeSlot: clamp(Number(st.activeSlot) || 0, 0, 2),
      roles,
      slots,
      boardSlots,
      schemes,
      formSig: s.formation,
    };
  }

  /* Vuelco página→estado: si el digest diverge de la referencia hay edición
     real y el blob pasa a S.tactics.pro — mutar S es lo correcto: dibujar ES
     progreso y unsavedProgress() debe avisar de él. Los roles de jugadores
     fuera del once se conservan dormidos en el mapa (vuelven si el jugador
     retorna al xi). */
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
     tras cada carga del iframe con la verdad del manager. Desde el paso 4
     la migración forzosa de la carga garantiza que S.tactics.pro existe
     siempre: la ida es la restauración VERBATIM del dibujo guardado (regla
     de oro: cerrar y abrir Tácticas muestra exactamente lo que el míster
     dejó). El motor LEE ese mismo modelo rico: tacticalReport() de
     league.js consume el slot activo de pro — el dibujo de esta pantalla
     es el que gobierna el partido, y ya no hay ningún otro.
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
    /* doc es el shadowRoot del host (ShadowRoot tiene getElementById pero
       no createElement — ese sigue en document) */
    const doc = (tacProFrame() && tacProFrame().contentDocument) || win.document;
    const assistant = s.staff2 && s.staff2.segundo;
    /* Empleados F3.6 — el nivel del asesor se deriva del árbol de
       aprendizajes (matriz C1 y contrato E5 de docs/PENDIENTE-EMPLEADOS,
       gramática documentada en stafftree.js): la veteranía profesional y
       la profundidad investigada pesan IGUAL en el mismo rango 0-5 del
       contrato T2 —
         nivel = 0.6 × (lvl5 del profesional + Σ fx asesor_*)
       Las cinco claves asesor_* solo las producen nodos del segundo en
       composición por máximo (effectsOf), así que la lectura agregada del
       plantel ES la del propio profesional: si el segundo se va, todo el
       efecto muere solo (principio 4). La cobertura por área se sigue
       sembrando como antes (la escuela de nacimiento viaja en specialtyId
       y la vía spec de tacpro la lee); lo nuevo es coverageBoost — la
       extensión del árbol: cada área investigada por el segundo queda
       cubierta aunque no sea su escuela. En la partida fresca el boost
       está vacío porque las anclas compat no producen estas claves. */
    const staffFxSegundo = window.STAFF && typeof window.STAFF.fxOf === 'function'
      ? window.STAFF.fxOf(s.staff2 || {})
      : {};
    const senioritySegundo = clamp(
      Number(L.level ? L.level('segundo') : assistant && assistant.level / 2) || 0,
      0,
      5
    );
    const treeFxSegundo = (staffFxSegundo.asesor_metodo || 0)
      + (staffFxSegundo.asesor_ofensiva || 0) + (staffFxSegundo.asesor_defensiva || 0)
      + (staffFxSegundo.asesor_analisis || 0) + (staffFxSegundo.asesor_desarrollo || 0);
    const assistantLevel = clamp(Math.round((senioritySegundo + treeFxSegundo) * 0.6 * 100) / 100, 0, 5);
    const assistantRole = window.STAFFDEF && window.STAFFDEF.ROLES && window.STAFFDEF.ROLES.segundo;
    const assistantSpec = assistantRole && assistantRole.specs && assistant && assistantRole.specs[assistant.spec];
    st.assistant = {
      name: assistant && assistant.name || 'Vacante',
      role: 'Segundo entrenador',
      level: assistantLevel,
      photo: assistant ? staffPhotoFor(assistant, 'segundo') : null,
      specialtyId: assistant && assistant.spec || '',
      specialty: assistantSpec ? assistantSpec.name : '',
      /* F3.6 — honestidad de la tarjeta: el ajuste de fuerza del partido
         lo produce la VETERANÍA del profesional (el consumidor real es
         (level('segundo') − 3) × 0.6 de league.js, que no se recablea —
         el árbol nunca es multiplicador de partido). Derivarlo del nivel
         del asesor inflado por la investigación mostraría un efecto en
         el partido que no existe. */
      strengthDelta: Math.round((senioritySegundo - 3) * 6) / 10,
      hasTacticalAnalyst: !!(assistant && assistant.spec === 'analista_tactico'),
      coverageBoost: {
        ofensiva: (staffFxSegundo.asesor_ofensiva || 0) > 0,
        defensiva: (staffFxSegundo.asesor_defensiva || 0) > 0,
        analisis: (staffFxSegundo.asesor_analisis || 0) > 0,
        desarrollo: (staffFxSegundo.asesor_desarrollo || 0) > 0
      }
    };
    /* Preparador físico como staff complementario del asesor (T2,
       docs/TACTICA-ESPECIALIDADES.md §2/§6): la lectura fina del esfuerzo
       en la categoría Energía depende de que el club tenga la plaza
       cubierta, no de la especialidad del segundo. Se re-siembra en cada
       carga del iframe igual que el asistente; no viaja al save. */
    const fitnessCoach = s.staff2 && s.staff2.preparador;
    /* Empleados F3.7: el nivel del puente murió — lo honesto es la
       profundidad de la metodología investigada (fisico_equilibrado en la
       escala familiar 0-5, la misma derivación documentada que el
       prepLevel de positionTrainingEstimate). */
    const prepFxTac = window.STAFF && s.staff2 ? (STAFF.fxOf(s.staff2).fisico_equilibrado || 0) : 0;
    st.fitnessCoach = fitnessCoach ? {
      name: fitnessCoach.name || 'Preparador físico',
      role: 'Preparador físico',
      level: clamp(Math.round(Math.min(prepFxTac, 1) * 5 * 10) / 10, 0, 5),
      photo: staffPhotoFor(fitnessCoach, 'preparador')
    } : null;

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
    /* Código fino de la PLAZA en el vocabulario de la insignia de
       Alineación — réplica de slotCode() de alipro.js sobre el slot
       grueso del sistema (la misma lectura que hace fit() con F[form]). */
    const slotFineOf = sl => {
      if (!sl) return null;
      const x = sl.x, y = sl.y;
      if (sl.pos === 'POR') return 'POR';
      if (sl.pos === 'DEF') return x <= 22 ? 'LI' : x >= 78 ? 'LD' : 'DFC';
      if (sl.pos === 'MED') {
        if (y >= 56) return 'MCD';
        if (y <= 35) return 'MP';
        if (x <= 22) return 'MI';
        if (x >= 78) return 'MD';
        return 'MC';
      }
      if (sl.pos === 'DEL') return x <= 24 ? 'EI' : x >= 76 ? 'ED' : 'DC';
      return sl.pos || null;
    };
    /* La insignia de Alineación (fit de alipro.js) habla el vocabulario
       PCF; la evidencia fina de los packs es FC26. El aviso «fuera de
       puesto» de Tácticas replica fit() verbatim — hace falta la misma
       moneda en la semilla. */
    const FINE2ALI = {
      GK: 'POR', RB: 'LD', CB: 'DFC', LB: 'LI', RWB: 'LD', LWB: 'LI',
      CDM: 'MCD', CM: 'MC', RM: 'MD', LM: 'MI', CAM: 'MP', RW: 'ED', LW: 'EI', ST: 'DC', CF: 'DC'
    };
    const aliFine = code => FINE2ALI[String(code || '').toUpperCase()] || null;
    /* Roles: la inferencia vive en el motor (inferRole, portada verbatim en
       el slice 3 — la misma función determinista que tipa el desgaste real
       del partido); la página solo adapta la firma. tacsim.js murió en el
       paso 4 y este era su último consumidor vivo. */
    const roleOfPage = (pl, sl) => {
      try {
        const r = L.inferRole ? L.inferRole(pl, sl) : 'ORG';
        return pro.ROLES[r] ? r : 'ORG';
      } catch (e) { return 'ORG'; }
    };

    /* La pizarra dibuja solo el once; el selector de reconversión recibe la
       plantilla completa. Las fotos enlazan únicamente medios locales. */
    const realIds = {};
    const qidOf = pl => {
      const sid = String(pl && pl.id || '');
      if (/-[py]\d+$/.test(sid)) return null;
      return /Q\d+/.exec(sid)?.[0] || pl.qid || null;
    };
    const makePagePlayer = (pl, sl, id) => {
      const natural = { x: NATX[pl.pos] != null ? NATX[pl.pos] : 0.5, y: 0.5 };
      const h = sl ? v2h(sl.x, sl.y) : natural;
      realIds[id] = pl.id;
      const nat = natCanon(pl.nat);
      const qid = qidOf(pl);
      const photo = qid && aliPhotoIdx && aliPhotoIdx.has(qid) ? `media/jugadores/${qid}.webp` : null;
      const positionTraining = L.positionTrainingOf ? L.positionTrainingOf(pl.id) : null;
      return {
        id,
        num: pl.num || id,
        name: pl.name || pl.short || `#${pl.num || id}`,
        age: Math.max(0, Math.round(Number(pl.age) || 0)),
        moral: clamp(Math.round(Number(pl.moral) || 85), 1, 100),
        posCode: posCodeOf(pl.pos, h),
        posGroup: POSG[pl.pos] || 'MF',
        primaryPosition: pl.pos,
        primaryFine: positionTraining?.primaryFine || pl.pf || null,
        historicalFine: pl.pf || null,
        secondaryFine: Array.isArray(pl.pf2) ? pl.pf2.slice(0, 4) : [],
        /* Espejo de la insignia ▲/◆ de Alineación para el asesor:
           código fino de la plaza y del jugador en vocabulario PCF. */
        slotFine: sl ? slotFineOf(sl) : null,
        naturalFine: aliFine(positionTraining?.primaryFine || pl.pf) || pl.pos,
        secFines: (Array.isArray(pl.pf2) ? pl.pf2 : []).map(aliFine).filter(Boolean),
        positionTraining,
        naturalZone: { x: NATX[pl.pos] != null ? NATX[pl.pos] : h.x, y: cy(h.y) },
        role: roleOfPage(pl, sl || null),
        baseOvr: clamp(Math.round(pl.med || 70), 40, 99),
        stats: {
          VEL: attrOf(pl, 'VE'), RES: attrOf(pl, 'RE'), DEF: attrOf(pl, 'EN'),
          PAS: attrOf(pl, 'PA'), REG: attrOf(pl, 'AG'), REM: attrOf(pl, 'TI')
        },
        energy: clamp(Math.round(pl.form || 90), 5, 100),
        flag: nat || '',
        photo
      };
    };
    const xiPagePlayers = xiPlayers.map(({ pl, sl }, i) => makePagePlayer(pl, sl, i + 1));
    const xiPagesByRealId = new Map(xiPlayers.map(({ pl }, i) => [pl.id, xiPagePlayers[i]]));
    const positionPlayers = s.squad.map((pl, i) => {
      const pagePlayer = xiPagesByRealId.get(pl.id) || makePagePlayer(pl, null, 1000 + i);
      return {
        ...pagePlayer,
        dem: POSG[pl.pos] || 'MED',
        primaryPosition: pl.pos,
        primaryFine: pagePlayer.primaryFine || pl.pf || null,
        historicalFine: pl.pf || null,
        secondaryFine: Array.isArray(pl.pf2) ? pl.pf2.slice(0, 4) : [],
        injured: !!pl.injured
      };
    });
    st.players = xiPagePlayers;
    st.positionPlayers = positionPlayers;
    pro.startPositionTraining = (pageId, target) => {
      const id = realIds[Number(pageId)];
      if (!id || !L.setPositionTraining) return 'jugador-no-disponible';
      const result = L.setPositionTraining(id, target);
      return result;
    };
    pro.positionTrainingOf = pageId => {
      const id = realIds[Number(pageId)];
      return id && L.positionTrainingOf ? L.positionTrainingOf(id) : null;
    };
    pro.setPositionTrainingPaused = (pageId, paused) => {
      const id = realIds[Number(pageId)];
      if (!id || !L.setPositionTrainingPause) return 'jugador-no-disponible';
      const result = L.setPositionTrainingPause(id, paused);
      return result;
    };
    pro.stopPositionTraining = pageId => {
      const id = realIds[Number(pageId)];
      if (!id || !L.stopPositionTraining) return 'jugador-no-disponible';
      const result = L.stopPositionTraining(id);
      return result;
    };
    pro.positionEvidenceOf = (pageId, target) => {
      const id = realIds[Number(pageId)];
      return id && L.positionEvidenceOf ? L.positionEvidenceOf(id, target) : null;
    };
    pro.positionDefinitions = () => Array.isArray(L.POSITION_FINE_TARGETS) && L.positionDefinition
      ? L.POSITION_FINE_TARGETS.map(code => L.positionDefinition(code)).filter(Boolean)
      : [];
    pro.positionTrainingEstimate = (pageId, target) => {
      const id = realIds[Number(pageId)];
      return id && L.positionTrainingEstimate ? L.positionTrainingEstimate(id, target) : null;
    };
    st.selectedPlayerId = (xiPagePlayers.find(player => player.photo) || xiPagePlayers[0] || {}).id || 1;
    win.__pcfRealIds = realIds;

    /* Paso 3c: si el save ya tiene dibujo propio (tactics.pro) manda él —
       la restauración verbatim es la regla de oro. Los roles elegidos por
       el míster se aplican por id real sobre la inferencia de params. */
    const tc = s.tactics || {};
    const tpro = tc.pro && tc.pro.v === 1 && Array.isArray(tc.pro.slots) && tc.pro.slots.length === 3 ? tc.pro : null;
    st.schemes = tpro && Array.isArray(tpro.schemes) ? JSON.parse(JSON.stringify(tpro.schemes.slice(0, 8))) : [];
    st.boardSlots = tpro && Array.isArray(tpro.boardSlots) ? JSON.parse(JSON.stringify(tpro.boardSlots.slice(0, 3))) : [];
    const pageIdFor = realId => {
      const key = Object.keys(realIds).find(localId => realIds[localId] === realId);
      return key == null ? null : Number(key);
    };
    const firstTaker = kind => {
      const configured = (((s.tactics || {}).takers || {})[kind] || [])[0];
      const resolved = configured || ((L.takersInXI && L.takersInXI(kind)[0]) || {}).id;
      return resolved ? pageIdFor(resolved) : null;
    };
    st.takers = { fki: firstTaker('fki'), cki: firstTaker('cki'), pen: firstTaker('pen') };
    if (tpro && tpro.roles && typeof tpro.roles === 'object') {
      st.players.forEach(p => {
        const rid = realIds[p.id];
        const r = rid != null ? tpro.roles[rid] : null;
        if (r && pro.ROLES[r]) p.role = r;
      });
    }

    /* Desde el paso 4 la migración forzosa de la carga garantiza que pro
       existe siempre — la restauración verbatim es el ÚNICO camino y el
       viejo puente advanced→pro de 3b murió con el modelo que traducía.
       Si aun así faltara (save corrupto que esquivara la migración —
       imposible en uso real), la degeneración honesta es la síntesis
       geométrica pelada de la formación viva, sin leer ningún resto del
       modelo viejo. */
    if (!tpro) {
      const fslots = D.formations[s.formation] || [];
      st.slots.forEach(pageSlot => {
        pageSlot.formation = s.formation;
        pageSlot.attackPos = fslots.slice(0, 11).map(sl => {
          const h = v2h(sl.x, sl.y);
          return { x: cx(h.x), y: cy(h.y) };
        });
        while (pageSlot.attackPos.length < 11) pageSlot.attackPos.push({ x: 0.5, y: 0.5 });
        pageSlot.defensePos = pageSlot.attackPos.map((p2, i) => i === 0
          ? { x: 0.05, y: 0.50 }
          : { x: cx(Math.max(0.14, p2.x * 0.63)), y: p2.y });
        pageSlot.pressureLineX = 0.48;
        pageSlot.attackLanes = [true, true, true];
        pageSlot.arrows = [];
      });
      st.activeSlot = 0;
    }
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
          if (a.type === 'arrow_mark') {
            out.push({ playerId: a.slot + 1, type: a.type, targetOpponentId: 101 + clamp(Math.round(Number(a.opp) || 0), 0, 10) });
          } else {
            const arrow = { playerId: a.slot + 1, type: a.type, toX: cx(Number(a.toX) || 0.5), toY: cy(Number(a.toY) || 0.5) };
            const toSl = Math.round(Number(a.toSlot));
            if (toSl >= 0 && toSl <= 10 && toSl !== a.slot) arrow.toPlayerId = toSl + 1;
            if (a.shotX != null && a.shotY != null) { arrow.shotX = cx(Number(a.shotX) || 0.96); arrow.shotY = cy(Number(a.shotY) || 0.5); }
            out.push(arrow);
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
    }
    /* Códigos finos de plaza por formación (vocabulario de la insignia
       ▲/◆ de Alineación): el aviso «fuera de puesto» del asesor resuelve
       contra el plan ACTIVO — cada slot A/B/C declara su propia formación
       y el slotFine horneado por jugador solo describe la de arranque. */
    st.slotFines = {};
    Object.keys(D.formations || {}).forEach(fname => {
      st.slotFines[fname] = (D.formations[fname] || []).map(slotFineOf);
    });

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

    /* El registro de Tácticas solo confirma que la pizarra está lista. El
       análisis del próximo rival vive en la opción «Ver rival» del manager. */
    const log = doc.getElementById('event-log');
    if (log) {
      log.innerHTML = '';
      const e2 = document.createElement('div');
      e2.className = 'text-emerald-300';
      e2.innerHTML = `<span class="font-sport font-bold">[PIZARRA LISTA]</span> Tu once y tus planes ya están dibujados: arrastra las chapas, traza flechas desde ellas o ilumina un carril.`;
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
        const opt = document.createElement('option');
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
    if (typeof pro.applyManagerSeed === 'function') {
      const setTaker = (kind, localId) => {
        const realId = realIds[localId];
        if (!realId || !L.player(realId)) return;
        const twins = kind === 'fki' ? ['fki', 'fkd'] : kind === 'cki' ? ['cki', 'ckd'] : [kind];
        twins.forEach(takerKind => {
          const old = ((S().tactics || {}).takers || {})[takerKind] || [];
          L.setTakers(takerKind, [realId, ...old.filter(id => id !== realId)]);
        });
      };
      const syncNumbers = changes => {
        (changes || []).forEach(change => {
          const realId = realIds[change.id], player = realId && L.player(realId);
          if (player) player.num = clamp(Math.round(Number(change.num) || player.num || 1), 1, 99);
        });
        seedTacPro(win);
      };
      pro.onTakerChange = (kind, localId) => {
        dumpTacPro();
        setTaker(kind, localId);
        seedTacPro(win);
      };
      pro.onTakersChanged = selected => {
        dumpTacPro();
        Object.entries(selected || {}).forEach(([kind, localId]) => setTaker(kind, localId));
        seedTacPro(win);
      };
      pro.onApplyPredefined = (presetId, coords, presetName) => {
        dumpTacPro();
        if (!Array.isArray(coords) || coords.length < 22) return false;
        const normalize = value => String(value || '').toLowerCase().normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        const keys = Object.keys(D.formations || {});
        const idNorm = normalize(presetId), nameNorm = normalize(presetName);
        const idMatch = keys.find(key => normalize(key) === idNorm);
        const nameMatch = keys.find(key => normalize(key) === nameNorm);
        const code = normalize((String(presetId).match(/^\d+(?:-\d+)+/) || [])[0]);
        const codeMatches = code ? keys.filter(key => normalize(key).startsWith(code)) : [];
        const formation = idMatch || nameMatch
          || codeMatches.find(key => normalize(key) === code)
          || codeMatches.find(key => key === S().formation)
          || codeMatches[0];
        const proState = S().tactics && S().tactics.pro;
        const activeSlot = clamp(Number(proState && proState.activeSlot) || 0, 0, 2);
        const slot = proState && proState.slots && proState.slots[activeSlot];
        if (!formation || !slot) return false;

        L.setFormation(formation);
        const attackPos = [];
        for (let i = 0; i < 11; i++) {
          attackPos.push({
            x: cx(Number(coords[i * 2]) / 100),
            y: cy(Number(coords[i * 2 + 1]) / 100),
          });
        }
        slot.attackPos = attackPos;
        slot.defensePos = attackPos.map((pos, i) => i === 0
          ? { x: 0.05, y: pos.y }
          : { x: cx(Math.max(0.14, pos.x * 0.72)), y: pos.y });
        slot.formation = formation;
        proState.formSig = formation;
        const livePro = S().tactics && S().tactics.pro || proState;
        if (!Array.isArray(livePro.boardSlots)) livePro.boardSlots = [];
        livePro.boardSlots[activeSlot] = {
          ...(livePro.boardSlots[activeSlot] || {}),
          formationPreset: String(presetId || ''),
        };
        return seedTacPro(win);
      };
      pro.onStateChange = () => dumpTacPro();
      pro.onTacticalCommit = () => {
        /* Antes este commit grababa la liga entera en silencio — con el
           multihueco la aplicación de una táctica es progreso sin grabar
           como cualquier otro: se vuelca a S y el usuario decide el hueco
           desde «Grabar liga». */
        dumpTacPro();
        return true;
      };
      pro.onSound = () => Sound.click();
      pro.onPlayerNumber = (localId, num) => { dumpTacPro(); syncNumbers([{ id: localId, num }]); };
      pro.onRenumber = changes => { dumpTacPro(); syncNumbers(changes); };
      pro.onSwap = (starterLocalId, benchLocalId) => {
        dumpTacPro();
        const starterId = realIds[starterLocalId], incomingId = realIds[benchLocalId];
        const at = S().xi.indexOf(starterId), incoming = incomingId && L.player(incomingId);
        if (at < 0 || !incoming || incoming.injured || incoming.suspended || incoming.intlAway || !L.isConvocado(incomingId)) return false;
        if (!L.setSlot(at, incomingId)) return false;
        return seedTacPro(win);
      };
      pro.applyManagerSeed();
    }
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
  /* ---------- trasplante de alineación: puente con la página ----------
     public/alipro.html es la gestión de plantilla original del usuario
     con parches mínimos [PCF7] (internals expuestos en window.PCFALI,
     Z/fit bilingües por zonas, cabecera y pie dinámicos vía PCFALI_META,
     pestañas recortadas al alcance pedido). Mismo patrón que el puente
     de tácticas: siembra tras la carga, digest de referencia y vigilante
     de vuelco cada 500 ms. Los ids de la página son numéricos sintéticos
     (su lógica los coerciona con '+') y el puente traduce con aliIdMap. */
  let aliProDigest = null, aliIdMap = null;

  /* El host de la familia de alineación: un div del documento del manager
     cuyo ShadowRoot monta la página (alipro.js). Los expandos contentWindow/
     contentDocument que le pone mountAliPro son compatibilidad para los
     harnesses escritos contra el viejo iframe. */
  const aliProFrame = () => document.querySelector('#scr-body [data-alipro], #modal-body [data-alipro]');
  const ALI_POS_MAP = { GK: 'POR', RB: 'LD', LB: 'LI', CB: 'DFC', RWB: 'CAD', LWB: 'CAI', CDM: 'MCD', CM: 'MC', RM: 'MD', LM: 'MI', CAM: 'MP', RW: 'ED', LW: 'EI', ST: 'DC', CF: 'DC' };

  /* Nacionalidades: la evidencia de los packs llega salvaje (códigos FIFA,
     ISO, nombres completos en varios idiomas — hasta «Vlag van Nederland»).
     Traducción al vocabulario canónico de banderas de la página; lo que no
     se reconoce cae en la bandera neutra — honesto, nunca disfrazado. */
  const ALI_NAT_MAP = {
    NED: 'HOL', ENG: 'ING', GER: 'ALE', DEU: 'ALE', UKR: 'UCR', URY: 'URU', NGR: 'NGA',
    HRV: 'CRO', DNK: 'DEN', CHE: 'SUI', ROU: 'ROM',
    Spain: 'ESP', Argentina: 'ARG', Portugal: 'POR', Belgium: 'BEL', France: 'FRA',
    Brazil: 'BRA', Sweden: 'SWE', France2: 'FRA', 'Türkiye': 'TUR', Turkey: 'TUR',
    Norway: 'NOR', Italy: 'ITA', Russia: 'RUS', Croatia: 'CRO', Denmark: 'DEN',
    Finland: 'FIN', Japan: 'JPN', Mexico: 'MEX', Colombia: 'COL', England: 'ING',
    Germany: 'ALE', 'United States': 'USA', Chile: 'CHI', 'South Korea': 'KOR',
    'Vlag van Nederland': 'HOL', 'Vlag van België': 'BEL', Holland: 'HOL',
    Netherlands: 'HOL', Poland: 'POL', Austria: 'AUT', Greece: 'GRE', Serbia: 'SRB',
    'FR Yugoslavia': 'SCG', 'YUG 1992-2003': 'SCG', Yugoslavia: 'SCG', FRY: 'SCG',
    Scotland: 'SCO', Ireland: 'IRL', Australia: 'AUS', Morocco: 'MAR', Algeria: 'ALG',
    Tunisia: 'TUN', Egypt: 'EGY', Cameroon: 'CMR', Senegal: 'SEN', Ghana: 'GHA',
    'Ivory Coast': 'CIV', Nigeria: 'NGA', Ukraine: 'UCR', Switzerland: 'SUI',
    'Czech Republic': 'CZE', Slovakia: 'SVK', Hungary: 'HUN', Bulgaria: 'BUL',
    Romania: 'ROM', Iran: 'IRN', Israel: 'ISR', 'Saudi Arabia': 'KSA',
    Azerbaijan: 'AZE', Kazakhstan: 'KAZ', Uzbekistan: 'UZB', China: 'CHN',
    'South Africa': 'RSA', Peru: 'PER', Bolivia: 'BOL', Ecuador: 'ECU',
    Venezuela: 'VEN', Paraguay: 'PAR', Iceland: 'ISL', Wales: 'WAL',
    'Bosnia and Herzegovina': 'BIH', 'Bosnia-Herzegovina': 'BIH',
    ESPANA: 'ESP', BRASIL: 'BRA', BELGICA: 'BEL', FRANCIA: 'FRA',
    ALEMANIA: 'ALE', INGLATERRA: 'ING', PAISESBAJOS: 'HOL', HOLANDA: 'HOL',
    TURQUIA: 'TUR', UCRANIA: 'UCR', MARRUECOS: 'MAR', COSTADEMARFIL: 'CIV',
    CAMERUN: 'CMR', ARGELIA: 'ALG', CABOVERDE: 'CPV', GUINEABISAU: 'GNB',
    ESLOVENIA: 'SLO', ESLOVAQUIA: 'SVK', MACEDONIADELNORTE: 'MKD',
    REPUBLICADOMINICANA: 'DOM', INDONESIA: 'IDN', KENIA: 'KEN',
    ITALIA: 'ITA', CROACIA: 'CRO', GRECIA: 'GRE', IRLANDA: 'IRL',
    ESCOCIA: 'SCO', GALES: 'WAL', SUIZA: 'SUI', POLONIA: 'POL',
    NORUEGA: 'NOR', SUECIA: 'SWE', DINAMARCA: 'DEN', FINLANDIA: 'FIN',
    ISLANDIA: 'ISL', RUMANIA: 'ROM', BULGARIA: 'BUL', HUNGRIA: 'HUN',
    ALBANIA: 'ALB', CHEQUIA: 'CZE', AUSTRIA: 'AUT', ESTADOSUNIDOS: 'USA',
    COREADELSUR: 'KOR', SUDAFRICA: 'RSA', JAPON: 'JPN', CANADA: 'CAN',
    MEXICO: 'MEX',
    'SLOVENIA': 'SLO', 'SLOVAKIA': 'SVK', 'CAPE VERDE': 'CPV',
    'GUINEA-BISSAU': 'GNB', 'DOMINICAN REPUBLIC': 'DOM',
    SVN: 'SLO', DZA: 'ALG', GLP: 'FRA',
    /* Trigramas FIFA/IOC y nombres en otros idiomas que traen los packs:
       canonizan al código interno para bandera y plaza UE correctas. */
    JAP: 'JPN', CHL: 'CHI', PRY: 'PAR', DRC: 'COD', CRI: 'CRC', ZWE: 'ZIM',
    LTU: 'LIT', PRT: 'POR', SWI: 'SUI', SER: 'SRB', GBR: 'ING', UK: 'ING',
    BRD: 'ALE', NIR: 'NIR', ESA: 'SLV', TRI: 'TRI',
    Uruguay: 'URU', Mali: 'MLI', 'North Macedonia': 'MKD', Montenegro: 'MNE',
    Malta: 'MLT', 'United Kingdom': 'ING', 'Northern Ireland': 'NIR',
    'Côte d\'Ivoire': 'CIV', 'Congo DR': 'COD',
    Grèce: 'GRE', Maroc: 'MAR', Slovénie: 'SLO', Autriche: 'AUT',
    Argentine: 'ARG', Égypte: 'EGY', Brésil: 'BRA', Roumanie: 'ROM',
    'République démocratique du Congo': 'COD', 'RD Congo': 'COD',
    'Vlag van Kameroen': 'CMR', 'Vlag van Slovenië': 'SLO',
    Gana: 'GHA', Ukrayna: 'UCR', Ermenistan: 'ARM', Slovenya: 'SLO',
    Fas: 'MAR', 'Kuzey Makedonya': 'MKD', Rusya: 'RUS', Japonya: 'JPN',
    İsviçre: 'SUI', Cezayir: 'ALG', İngiltere: 'ING', ABD: 'USA',
    Avusturya: 'AUT', 'Kosta Rika': 'CRC', 'Bosna-Hersek': 'BIH',
    Bulgaristan: 'BUL', Danimarka: 'DEN', Gürcistan: 'GEO', Jamaika: 'JAM',
    Arnavutluk: 'ALB', Litvanya: 'LIT', Ekvador: 'ECU', Zimbabve: 'ZIM',
    Kazakistan: 'KAZ', Azerbaycan: 'AZE', Özbekistan: 'UZB', Karadağ: 'MNE',
    Finlandiya: 'FIN', Panamá: 'PAN', 'Hollanda Krallığı': 'HOL',
    'Birleşik Krallık': 'ING', Avustralya: 'AUS', Çekya: 'CZE',
    Armenia: 'ARM', Moldova: 'MDA', Georgia: 'GEO', Estonia: 'EST',
    Latvia: 'LAT', Lithuania: 'LIT', Macedonia: 'MKD', Bosnia: 'BIH',
    'New Zealand': 'NZL',
    'Vlag van Kroatië': 'CRO', 'Vlag van Brazilië': 'BRA',
    'Vlag van Peru': 'PER', 'Vlag van Noorwegen': 'NOR',
    'Vlag van Albanië': 'ALB', 'Vlag van Griekenland': 'GRE',
    'Vlag van Algerije': 'ALG', 'Vlag van Frankrijk': 'FRA',
    'Vlag van Denemarken': 'DEN', 'Vlag van Egypte': 'EGY',
    'Vlag van Hongarije': 'HUN', 'Vlag van Finland': 'FIN',
    'Vlag van Australië': 'AUS', 'Vlag van Marokko': 'MAR',
    'Vlag van Italië': 'ITA', 'Vlag van Nigeria': 'NGA',
    'Vlag van Ivoorkust': 'CIV', 'Vlag van Argentinië': 'ARG',
    'Vlag van Iran': 'IRN', 'Vlag van Servië': 'SRB',
    'Vlag van Senegal': 'SEN', 'Vlag van Polen': 'POL',
    'Vlag van Tsjechië': 'CZE', 'Vlag van Zuid-Korea': 'KOR',
    'Vlag van Oekraïne': 'UCR', 'Vlag van Japan': 'JPN',
    'Vlag van Cyprus': 'CYP', 'Vlag van IJsland': 'ISL',
    'Vlag van Zuid-Afrika': 'RSA', 'Vlag van Congo-Kinshasa': 'COD',
    'Vlag van Servië en Montenegro': 'SCG', 'Vlag van Joegoslavië': 'SCG',
    'Vlag van Joegoslavië (1992-2003)': 'SCG',
    'Vlag van Bosnië en Herzegovina': 'BIH',
    /* Nombres de país localizados (los prefijos «Vlag van…»/«Drapeau du…»
       se quitan en natCanon antes de consultar este mapa). */
    Kroatië: 'CRO', Brazilië: 'BRA', Noorwegen: 'NOR', Albanië: 'ALB',
    Griekenland: 'GRE', Algerije: 'ALG', Frankrijk: 'FRA', Denemarken: 'DEN',
    Egypte: 'EGY', Hongarije: 'HUN', Australië: 'AUS', Marokko: 'MAR',
    Italië: 'ITA', Ivoorkust: 'CIV', Argentinië: 'ARG', Servië: 'SRB',
    Polen: 'POL', Tsjechië: 'CZE', 'Zuid-Korea': 'KOR', Oekraïne: 'UCR',
    Japan: 'JPN', Cyprus: 'CYP', IJsland: 'ISL', 'Zuid-Afrika': 'RSA',
    'Congo-Kinshasa': 'COD', 'Servië en Montenegro': 'SCG',
    Joegoslavië: 'SCG', 'Bosnië en Herzegovina': 'BIH', Slovenië: 'SLO',
    Kameroen: 'CMR', Nederland: 'HOL', België: 'BEL', Slowakije: 'SVK',
    Roemenië: 'ROM', Turkije: 'TUR', 'Verenigde Staten': 'USA',
    Ierland: 'IRL', 'Guinee-Bissau': 'GNB', Chili: 'CHI',
    'Costa Rica': 'CRC', 'Noord-Macedonië': 'MKD', Israël: 'ISR',
    Zweden: 'SWE', Guinee: 'GUI', Duitsland: 'ALE', Tunesië: 'TUN',
    Georgië: 'GEO', Indonesië: 'IDN', Macedonië: 'MKD', Moldavië: 'MDA',
    'Saoedi-Arabië': 'KSA', Kaapverdië: 'CPV',
    Algérie: 'ALG', Arménie: 'ARM', 'Bosnie-Herzégovine': 'BIH',
    Guinée: 'GUI', 'Guinée-Bissau': 'GNB', Géorgie: 'GEO',
    Indonésie: 'IDN', Jamaïque: 'JAM', Norvège: 'NOR',
    'Nouvelle-Zélande': 'NZL', Ouzbékistan: 'UZB', Pérou: 'PER',
    'République dominicaine': 'DOM', 'République tchèque': 'CZE',
    Tchéquie: 'CZE', 'Serbie-et-Monténégro': 'SCG', Suède: 'SWE',
    'Trinité-et-Tobago': 'TRI', Écosse: 'SCO', Équateur: 'ECU',
    'États-Unis': 'USA', Monténégro: 'MNE', 'Macédoine du Nord': 'MKD',
    'Corée du Sud': 'KOR', 'République d\'Irlande': 'IRL',
    'Pays-Bas': 'HOL', Cameroun: 'CMR', Paraguay: 'PAR',
    'Amerika Birleşik Devletleri': 'USA', Belçika: 'BEL',
    'Fildişi Sahili': 'CIV', 'Güney Kore': 'KOR', Hırvatistan: 'CRO',
    Mısır: 'EGY', Norveç: 'NOR', 'Yeşil Burun Adaları': 'CPV',
    İskoçya: 'SCO', İspanya: 'ESP', İsveç: 'SWE', İtalya: 'ITA',
    Şili: 'CHI', Sırbistan: 'SRB', 'Groot Brittannië': 'ING',
    Brazilian: 'BRA', Croatian: 'CRO', Korean: 'KOR',
    Zimbabwe: 'ZIM', Spanje: 'ESP', Zwitserland: 'SUI', Honduras: 'HON',
    Engeland: 'ING', Schotland: 'SCO', Jamaica: 'JAM', Letland: 'LAT',
    Angola: 'ANG', Oostenrijk: 'AUT', 'Afrique du Sud': 'RSA',
    Bulgarije: 'BUL', Litouwen: 'LIT', Oezbekistan: 'UZB', Estland: 'EST',
    Rusland: 'RUS', Luxemburg: 'LUX', 'Serbia and Montenegro': 'SCG',
    'DR Congo': 'COD', 'Democratic Republic of the Congo': 'COD',
    'Republic of Macedonia': 'MKD', 'South Korean': 'KOR',
    Danemark: 'DEN', 'Republic of Ireland': 'IRL', 'Cap-Vert': 'CPV',
    'RF Yougoslavie': 'SCG', 'Nueva Zelanda': 'NZL', Mexique: 'MEX',
    'Serbia e Montenegro': 'SCG', "Costa d'Avorio": 'CIV',
    'Georgia (country)': 'GEO', 'Georgia 1990-2004': 'GEO',
    'Nieuw-Zeeland': 'NZL', 'Arabie saoudite': 'KSA',
    'Kongo Demokratik Cumhuriyeti': 'COD',
    'Federal Republic of Yugoslavia': 'SCG', 'Trinidad and Tobago': 'TRI',
    'Trinidad en Tobago': 'TRI', 'El Salvador': 'SLV', Zambia: 'ZAM',
    Zambian: 'ZAM', HND: 'HON',
  };
  const natKey = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z0-9]/g, '');
  const ALI_NAT_NORMALIZED = Object.fromEntries(
    Object.entries(ALI_NAT_MAP).map(([name, code]) => [natKey(name), code])
  );
  /* Los packs traen la nacionalidad en varios idiomas y formatos («Vlag van
     Kroatië», «Drapeau du Maroc», «Groot Brittannië 🇬🇧»): se quita el
     prefijo "bandera de" y los emoji antes de canonizar por el mapa. */
  const natCanon = n => {
    const raw = String(n || '').trim();
    if (!raw) return '';
    const stripped = raw
      .replace(/^(vlag( van)?|drapeau (du|des|de la|de l'|d')|bandera de|flag of)\s+/i, '')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
      .replace(/\s+\d{4}(-\d{4})?$/, '')
      .trim();
    const whole = ALI_NAT_NORMALIZED[natKey(raw)]
      || ALI_NAT_NORMALIZED[natKey(stripped)];
    if (whole) return whole;
    /* Doble nacionalidad o forma compuesta («Chile Argentina»,
       «Brazilian/Croatian»): manda la primera parte reconocida — la
       doble nacionalidad no existe en la evidencia. */
    for (const part of raw.split(/[\s,/|]+/)) {
      const hit = ALI_NAT_NORMALIZED[natKey(part)];
      if (hit) return hit;
    }
    return raw.toUpperCase();
  };
  /* Países de la UE/EEE a efectos de plazas de extranjeros (EXT) — lista
     razonable era-agnóstica documentada; la doble nacionalidad no existe
     en la evidencia y la aproximación queda asumida. */
  const ALI_EU = new Set(['ESP', 'FRA', 'ALE', 'ITA', 'POR', 'HOL', 'BEL', 'ING', 'IRL', 'SCO', 'WAL', 'NIR', 'DEN', 'SWE', 'NOR', 'FIN', 'ISL', 'AUT', 'GRE', 'CZE', 'SVK', 'POL', 'HUN', 'ROM', 'BUL', 'CRO', 'SRB', 'SUI', 'SLO', 'CYP', 'MLT', 'EST', 'LAT', 'LIT']);
  const ALI_COARSE_FINE = { POR: 'POR', DEF: 'DFC', MED: 'MC', DEL: 'DC' };

  /* Fotos reales cosechadas: el índice de qids se pide una vez por sesión;
     la siembra solo asigna foto cuando el webp existe publicado — cero
     404s (la regla de database.js). */
  let aliPhotoIdx = null;
  (function precargaFotos() {
    try {
      fetch('media/jugadores/indice.json').then(r => (r.ok ? r.json() : null)).then(idx => {
        aliPhotoIdx = idx ? new Set(Array.isArray(idx) ? idx : (idx.qids || [])) : new Set();
      }).catch(() => { aliPhotoIdx = new Set(); });
    } catch (e) { aliPhotoIdx = new Set(); }
  })();

  function readAliProBlob(win) {
    const A = win && win.PCFALI;
    if (!A || !A.PL || !aliIdMap) return null;
    const S1 = A.state;
    const ids = arr => arr.slice();
    const train = {};
    Object.keys(S1.train || {}).forEach(pid => {
      const t = S1.train[pid];
      if (t && t.type) train[pid] = t.type;
    });
    const nums = Object.keys(A.PL).map(pid => [Number(pid), A.PL[pid].num]);
    return {
      form: S1.form,
      xi: ids(S1.xi), bench: ids(S1.bench), out: ids(S1.out),
      nums, train,
      tk: { ...S1.tk },
      ins: { ...S1.ins },
    };
  }

  function seedAliPro(win) {
    const A = win && win.PCFALI;
    if (!A) return false;
    const s = S();
    if (!s || !Array.isArray(s.squad) || s.squad.length < 11) return false;
    try {
      /* los contratos los normaliza normalizeContracts del motor al cargar
         el estado (feature de la línea de evolución) — aquí solo se leen. */
      aliIdMap = { byReal: {}, byPage: {} };
      s.squad.forEach((pl, i) => { aliIdMap.byReal[pl.id] = i + 1; aliIdMap.byPage[i + 1] = pl.id; });
      const pg = id => aliIdMap.byReal[id];

      /* jugadores en la forma de la página — evidencia pf/pf2 para la
         demarcación fina y las secundarias, params reales en las columnas,
         energía = forma física, valor con la fórmula base del mercado,
         ficha real del modelo, contrato del ladrillo nuevo (o guion
         honesto), foto cosechada cuando existe. */
      const stats = id => { try { return L.statsOf(id) || {}; } catch (e) { return {}; } };
      const POS_COARSE_FINE = { POR: 'POR', DEF: 'DFC', MED: 'MC', DEL: 'DC' };
      const alignName = value => String(value || '').replace(/(^|\s)(\p{Lu}{2,})(?=\s|$)/gu, (_, gap, word) => gap + word[0] + word.slice(1).toLocaleLowerCase('es')).trim();
      const mapPlayer = pl => {
        const prm = pl.params || {};
        const g = (k, fb) => prm[k] != null ? prm[k] : clamp(Math.round((pl.med || 70) * 0.92), 40, 99);
        const learning = L.positionTrainingOf ? L.positionTrainingOf(pl.id) : null;
        const evidenceFine = (pl.pf && ALI_POS_MAP[pl.pf]) || POS_COARSE_FINE[pl.pos] || 'MC';
        const learnedFine = learning && learning.primaryFine ? ALI_POS_MAP[learning.primaryFine] : null;
        const posFine = learnedFine || evidenceFine;
        const sec = [pl.pf, ...(Array.isArray(pl.pf2) ? pl.pf2 : [])]
          .map(x => ALI_POS_MAP[x]).filter((x, i, all) => x && x !== posFine && all.indexOf(x) === i);
        let role = '';
        try { const r = L.inferRole(pl, null); role = typeof r === 'string' ? r : ((r && r.name) || ''); } catch (e) { role = ''; }
        const ROLE_ES = { LIB: 'Portero ágil', POR: 'Portero seguro', CAR: 'Carrilero', SAL: 'Central con salida', MAR: 'Central marcador', PIV: 'Pivote', TOD: 'Todoterreno', ORG: 'Organizador', ENG: 'Enganche', EXA: 'Extremo abierto', EXI: 'Extremo interior', OBJ: 'Delantero referencia', CAZ: 'Cazagoles', F9: 'Falso nueve' };
        const roleEs = ROLE_ES[role] || role;
        const info = pl.injured ? L.injuryInfo(pl) : null;
        const base = ((pl.med || 65) - 60) * 40 - 380 + ((pl.med || 65) >= 90 ? ((pl.med || 65) - 89) * 60 : 0);
        const valor = Math.max(280, Math.round(base / 5) * 5);
        const st = stats(pl.id);
        const zone = posFine === 'POR' ? 'POR' : ['LD', 'DFC', 'LI', 'CAD', 'CAI', 'DEF'].includes(posFine) ? 'DEF' : ['ED', 'DC', 'EI', 'DEL'].includes(posFine) ? 'DEL' : 'MED';
        const natC = natCanon(pl.nat);
        /* qid del jugador por su id runtime — la misma regla del motor
           (league.js qidOfId): el Q\d+ va dentro del id salvo en los
           posicionales sintéticos, donde el qid es del club. */
        const qid = (() => {
          const sid = String(pl.id || '');
          if (/-[py]\d+$/.test(sid)) return null;
          const mq = /Q\d+/.exec(sid);
          return mq ? mq[0] : (pl.qid || null);
        })();
        return {
          id: pg(pl.id), num: pl.num, name: alignName(pl.name || pl.short),
          nat: natC, ex: natC && !ALI_EU.has(natC) ? 'EXT' : '', age: pl.age || 0,
          pos: posFine, sec, role: roleEs, media: pl.med || 65,
          vel: g('VE'), res: g('RE'), def: g('EN'), pa: g('PA'), rg: g('AG'), rm: g('FE'),
          en: pl.form != null ? Math.round(pl.form) : 85, mo: pl.moral || 85,
          goals: st.g || 0,
          value: (Math.round(valor / 10) / 100).toFixed(2).replace('.', ',') + 'M €',
          salary: (Math.round(L.wageOf(pl) * 100) / 100).toFixed(1).replace('.', ',') + 'M €',
          contract: pl.contractEnd ? String(pl.contractEnd) : '—',
          clause: '—',
          clause: '—',
          injury: pl.injured ? ((info ? t(info.name) : 'Lesión') + ' · ' + pl.injured + ' sem') : '',
          away: !!pl.intlAway,
          z: zone,
          photo: qid && aliPhotoIdx && aliPhotoIdx.has(qid) ? 'media/jugadores/' + qid + '.webp' : null,
        };
      };
      const inXi = new Set(s.xi);
      const titulares = s.xi.map(id => L.player(id)).filter(Boolean);
      const banquillo = s.squad.filter(pl => L.isConvocado(pl.id) && !inXi.has(pl.id));
      const fuera = s.squad.filter(pl => !L.isConvocado(pl.id));

      /* PL keyed — sustitución completa de la muestra */
      Object.keys(A.PL).forEach(k => delete A.PL[k]);
      [...titulares, ...banquillo, ...fuera].forEach(pl => {
        const mp = mapPlayer(pl);
        A.PL[mp.id] = mp;
      });

      /* formaciones: las doce reales — mismas coordenadas (portería abajo) */
      Object.keys(A.F).forEach(k => delete A.F[k]);
      Object.keys(D.formations).forEach(f => {
        A.F[f] = D.formations[f].slice(0, 11).map(sl => [sl.pos, sl.x, sl.y]);
      });

      const St = A.state;
      St.form = s.formation;
      St.xi = titulares.map(pl => pg(pl.id));
      St.bench = banquillo.map(pl => pg(pl.id));
      St.out = fuera.map(pl => pg(pl.id));

      /* parte médico vivo — coste en euros para la visualización de la
         página (nuestro modelo lo lleva en millones) */
      St.inj = s.squad.filter(pl => pl.injured).map(pl => {
        const info = L.injuryInfo(pl);
        const coste = info ? info.cost : 1;
        return {
          id: pg(pl.id), reason: info ? t(info.name) : 'Lesión', w: pl.injured,
          total: info ? info.total : pl.injured,
          sev: coste >= 3 ? 'grave' : coste >= 2 ? 'moderada' : 'leve',
          cost: Math.round(coste * 1e6), t: true,
        };
      });

      /* especialistas: lo que el motor usará de verdad (takersInXI) */
      const efectivo = kind => {
        try {
          const orden = L.takersInXI(kind) || [];
          const sinPor = orden.find(pl => pl.pos !== 'POR') || orden[0];
          return sinPor ? (pg(sinPor.id) || 0) : 0;
        } catch (e) { return 0; }
      };
      St.tk = {
        penalties: efectivo('pen'), freeKicks: efectivo('fki') || efectivo('fkd'),
        leftCorner: efectivo('cki'), rightCorner: efectivo('ckd'),
      };

      /* seguros por nivel del modelo */
      St.ins = {};
      s.squad.forEach(pl => {
        const tier = L.insuranceTier ? L.insuranceTier(pl.id) : (L.isInsured(pl.id) ? 3 : 0);
        if (tier) St.ins[pg(pl.id)] = tier;
      });

      /* entrenamiento del motor: categoría real y progreso en puntos */
      St.train = {};
      Object.keys(A.PL).forEach(pid => { A.PL[pid] && (St.train[pid] = { type: '', prog: 0 }); });
      Object.keys(s.training || {}).forEach(rid => {
        const tr = s.training[rid];
        const pid = pg(rid);
        if (pid && tr) St.train[pid] = { type: tr.cat, prog: clamp(Math.round(tr.pts || 0), 0, 100) };
      });

      /* cabecera y pie con la verdad computada */
      const teamObj = L.team(D.userTeam);
      const DY = A.PL && win.PCFALI ? (win.DYN_REF = win.DYN_REF || null) : null;
      const DYN = (function () {
        /* DYN vive fuera del objeto expuesto — acceso por el scope de la
           página a través de la clave inyectada en la transformación. */
        return win.PCFALI_DYN || null;
      })();
      const dynData = computaDynAli(s, titulares, banquillo);
      if (DYN) Object.keys(dynData).forEach(k => { DYN[k] = dynData[k]; });
      win.PCFALI_STAFF_PHOTO = role => {
        try {
          const emp = (S().staff2 || {})[role];
          const photo = emp ? staffPhotoFor(emp, role) : null;
          const field = ({ segundo: 'segundoPhoto', medico: 'fisioPhoto', fisioterapeuta: 'fisioPhoto', preparador: 'prepPhoto' })[role];
          if (photo && field && win.PCFALI_DYN && !win.PCFALI_DYN[field]) win.PCFALI_DYN[field] = photo;
          return photo;
        } catch (e) { return null; }
      };
      if (typeof win.seedStaff === 'function') win.seedStaff();

      /* hooks inyectados: prima por jugador con la fórmula canónica del
         motor y autoentrenamiento gobernado por el preparador real */
      win.premiumOf = (pl, tier) => {
        const real = aliIdMap && aliIdMap.byPage[pl.id];
        const p2 = real && L.player(real);
        if (!p2 || !L.insurePremium) return 0;
        return Math.round(L.insurePremium(p2, tier) * 1e6);
      };
      win.PCFALI_AUTOCALL = () => {
        /* la convocatoria automática la hace el motor de verdad — fitness,
           lesionados, dos porteros y el tope MAX_CONV — no un sort por
           media de demostración; después la página se resiembra sola por
           el vigilante al volcar el estado nuevo. */
        try {
          L.autoConvocatoria();
          seedAliPro(win);
        } catch (e) { /* sin autocall */ }
      };
      win.PCFALI_BEST_TK = () => {
        /* el mejor lanzador real según el motor: puntería (shootingOf)
           ordenando la lista que el partido consumiría — takersInXI ya
           mezcla la designación guardada con la calidad del once. */
        const out = {};
        try {
          /* el mejor por puntería real de toda la plantilla — la misma
             medida que el partido usa para resolver las jugadas a balón
             parado; las cuatro especialidades comparten la métrica en
             este modelo, como en el motor */
          const orden = (s.squad || []).slice().sort((a, b) => L.shootingOf(b) - L.shootingOf(a));
          const mejor = orden.length ? aliIdMap.byReal[orden[0].id] : null;
          if (mejor) {
            out.penalties = mejor;
            out.freeKicks = mejor;
            out.leftCorner = mejor;
            out.rightCorner = mejor;
          }
        } catch (e) { /* sin tiradores */ }
        Object.keys(out).forEach(k => { if (!out[k]) delete out[k]; });
        return out;
      };
      win.PCFALI_AUTO = () => {
        try {
          L.autoTraining();
          Object.keys(s.training || {}).forEach(rid => {
            const tr = s.training[rid];
            const pid = aliIdMap.byReal[rid];
            if (pid && tr && A.state.train[pid]) {
              A.state.train[pid].type = tr.cat;
              A.state.train[pid].prog = clamp(Math.round(tr.pts || 0), 0, 100);
            }
          });
          const cnt = Object.keys(s.training || {}).length;
          const DYN2 = win.PCFALI_DYN;
          if (DYN2) DYN2.trainCount = cnt;
        } catch (e) { /* sin auto */ }
      };

      St.sel = St.xi.length ? St.xi[St.xi.length - 1] : 0;
      St.arm = null;

      /* la pestaña interna que pide la pantalla montada (familia
         unificada): entrenamiento/lesionados/seguros/estadísticas abren
         la misma página directamente en su sección */
      const fr0 = aliProFrame();
      const tabQuerida = fr0 && fr0.dataset ? fr0.dataset.alitab : null;
      if (tabQuerida && tabQuerida !== 'alineacion') St.tab = tabQuerida;
      /* modo integrado: la navegación la da la barra de familia del juego
         (completa, con dorsales y tiradores); las píldoras internas se
         ocultan para no duplicar la fila de secciones — lo marca la clase
         .integrado del contenedor .ali-v2 que inyecta mountAliPro. */

      A.render();
      try { aliProDigest = JSON.stringify(readAliProBlob(win)); } catch (e) { aliProDigest = null; }
      return true;
    } catch (e) {
      console.warn('seedAliPro', e);
      return false;
    }
  }

  /* La verdad computada de cabecera y pie — los mismos cálculos honestos
     del trasplante anterior, ahora al objeto DYN de la nueva página. */
  function computaDynAli(s, titulares, banquillo) {
    const todos = s.squad;
    const total = todos.length;
    const stats = id => { try { return L.statsOf(id) || {}; } catch (e) { return {}; } };
    const teamObj = L.team(D.userTeam);
    let next = '';
    try {
      const fx = L.fixtureAt(s.ev);
      if (fx) {
        const rival = L.team(fx.h === D.userTeam ? fx.a : fx.h);
        next = (fx.label || '') + ' · ' + (fx.h === D.userTeam ? 'vs ' : '@ ') + (rival ? rival.name : '?');
      }
    } catch (e) { next = ''; }
    const racha = [];
    (s.results || []).slice().reverse().forEach(round => {
      if (racha.length >= 5) return;
      const um = round.find(mr => mr.h === D.userTeam || mr.a === D.userTeam);
      if (!um) return;
      const gf = um.h === D.userTeam ? um.hg : um.ag;
      const gc = um.h === D.userTeam ? um.ag : um.hg;
      racha.unshift(gf > gc ? 'V' : gf < gc ? 'D' : 'E');
    });
    const ages = todos.filter(pl => pl.age).map(pl => pl.age);
    const nExt = todos.filter(pl => { const c = natCanon(pl.nat); return c && !ALI_EU.has(c); }).length;
    /* staff real del club: segundo, médico/fisio y preparador por nivel */
    let segundoNombre = null, segundoDesc = null, segundoFoto = null, fisioNombre = null, fisioFoto = null, prepNivel = 0, prepNombre = null, prepFoto = null;
    try {
      if (s.staff2) {
        const seg = s.staff2.segundo;
        if (seg && seg.name) {
          segundoNombre = seg.name;
          segundoFoto = staffPhotoFor(seg, 'segundo');
          segundoDesc = 'Analiza al rival y cubre las bajas del once antes de cada partido';
        }
        const prep = s.staff2.preparador;
        if (prep && prep.name) {
          prepNombre = prep.name;
          prepFoto = staffPhotoFor(prep, 'preparador');
        }
        const med = s.staff2.medico || s.staff2.fisioterapeuta;
        if (med && med.name) {
          fisioNombre = med.name;
          fisioFoto = staffPhotoFor(med, s.staff2.medico ? 'medico' : 'fisioterapeuta');
        }
      }
      /* Empleados F3.7: prepNivel ya no es el nivel del puente (muerto)
         sino la profundidad de la metodología de cargas en la escala
         familiar 0-5 — la derivación documentada de
         positionTrainingEstimate. Coherencia numérica aprovechada y
         documentada: la fórmula de la pizarra de alineación
         (0.7+0.15×prepNivel) compone EXACTAMENTE la gramática nueva del
         ritmo (0.7 + min(fx,1)×0.75), porque 0.15×5 = 0.75. */
      const fxmPrep = window.STAFF && s.staff2 ? STAFF.fxOf(s.staff2) : {};
      prepNivel = Math.round(Math.min(fxmPrep.fisico_equilibrado || 0, 1) * 5 * 10) / 10;
    } catch (e) { /* sin staff */ }
    return {
      club: (teamObj && teamObj.name) || '', crest: ((teamObj && teamObj.short) || (teamObj && teamObj.name) || '?').replace(/[^A-Za-zÁÉÍÓÚÜÑ]/g, '').slice(0, 2).toUpperCase() || '?',
      next,
      convTotal: total,
      racha, moral: Math.round(todos.reduce((a, pl) => a + (pl.moral || 85), 0) / total),
      edadMedia: ages.length ? (Math.round(ages.reduce((a, x) => a + x, 0) / ages.length * 10) / 10).toFixed(1).replace('.', ',') : '—',
      ext: nExt + '/3',
      fisioNombre, fisioFoto, segundoNombre, segundoDesc, segundoFoto, prepNivel, prepNombre, prepFoto,
      trainCount: Object.keys(s.training || {}).length, trainMax: 30,
      gf: (s.table && s.table[D.userTeam] && typeof s.table[D.userTeam].gf === 'number') ? s.table[D.userTeam].gf : null,
      gc: (s.table && s.table[D.userTeam] && typeof s.table[D.userTeam].gc === 'number') ? s.table[D.userTeam].gc : null,
      estadoFisico: (function () {
        const fs = todos.map(pl => pl.form).filter(x => typeof x === 'number');
        if (!fs.length) return '';
        const m = fs.reduce((a, x) => a + x, 0) / fs.length;
        return m >= 88 ? 'Óptimo' : m >= 78 ? 'Bueno' : m >= 68 ? 'Regular' : 'Bajo';
      })(),
    };
  }

  /* Vuelco página → modelo: once y convocatoria validados como siempre,
     más los canales nuevos — dorsales, entrenamiento, tiradores y seguros.
     Las lesiones no se vuelcan: la enfermería es del motor. */
  function dumpAliPro() {
    const frame = aliProFrame();
    if (!frame || !window.PCFALI) return false;
    let blob = null;
    try { blob = readAliProBlob(window); } catch (e) { return false; }
    if (!blob) return false;
    const digest = JSON.stringify(blob);
    if (digest === aliProDigest) return false;
    const s = S();
    if (!s) return false;
    const rl = n => aliIdMap && aliIdMap.byPage[n];
    let rechazado = false;

    /* Los diffs ajenos a la convocatoria (dorsales, entrenamiento,
       tiradores y seguros) se aplican SIEMPRE, incluso con el once
       inválido: son ejes independientes y el snapback del XI no debe
       tragarse una baja de póliza o un plan de trabajo. */
    blob.nums.forEach(pair => {
      const pl = L.player(rl(pair[0]));
      if (pl && pl.num !== pair[1]) pl.num = pair[1];
    });

    /* entrenamiento: diffs de categoría por jugador — setTraining del
       motor valida categorías y tope de plazas */
    if (s.training) {
      const actuales = {};
      Object.keys(s.training).forEach(rid => { actuales[rid] = s.training[rid].cat; });
      const queridos = {};
      Object.keys(blob.train).forEach(pid => {
        const rid = rl(Number(pid));
        if (rid) queridos[rid] = blob.train[pid];
      });
      const todos = new Set([...Object.keys(actuales), ...Object.keys(queridos)]);
      todos.forEach(rid => {
        const q = queridos[rid] || '';
        const a = actuales[rid] || '';
        if (q === a) return;
        if (!q) { L.setTraining(rid, null); return; }
        if ((L.TRAIN_CATS || []).includes(q)) {
          const r = L.setTraining(rid, q);
          if (r !== true) rechazado = true;
        }
      });
    }

    /* tiradores: el elegido pasa al frente de la lista conservando el
       resto del orden — el motor consume la lista ordenada entera */
    const escribeTaker = (kind, pid) => {
      const rid = rl(Number(pid));
      if (!rid) return;
      const cur = ((s.tactics || {}).takers || {})[kind] || [];
      if (cur[0] === rid) return;
      const nueva = [rid].concat(cur.filter(x => x !== rid));
      if (L.setTakers) L.setTakers(kind, nueva);
    };
    if (s.tactics && s.tactics.takers) {
      escribeTaker('pen', blob.tk.penalties);
      escribeTaker('fki', blob.tk.freeKicks);
      escribeTaker('fkd', blob.tk.freeKicks);
      escribeTaker('cki', blob.tk.leftCorner);
      escribeTaker('ckd', blob.tk.rightCorner);
    }

    /* seguros: nivel por jugador vía la API del motor */
    if (L.setInsuranceTier) {
      const actualesIns = {};
      s.squad.forEach(pl => { actualesIns[pl.id] = L.insuranceTier(pl.id); });
      Object.keys(A_PL_IDS()).forEach(() => {});
      Object.keys(blob.ins).forEach(pid => {
        const rid = rl(Number(pid));
        const tier = Number(blob.ins[pid]) || 0;
        if (rid && tier !== (actualesIns[rid] || 0)) L.setInsuranceTier(rid, tier);
      });
      /* los que no aparecen en blob.ins llevan nivel 0 — la página solo
         guarda niveles > 0, así que no hay nada que cancelar aquí salvo
         diff real: se recorre la plantilla entera */
      s.squad.forEach(pl => {
        const pid = aliIdMap.byReal[pl.id];
        const tierPagina = pid && blob.ins[pid] ? Number(blob.ins[pid]) : 0;
        if (tierPagina !== (actualesIns[pl.id] || 0)) {
          const r = L.setInsuranceTier(pl.id, tierPagina);
          if (r !== true) rechazado = true;
        }
      });
    }

    /* El once solo se graba si es sano y completo — con un lesionado
       convocado la alineación de la página no es publicable y se
       resiembra desde el modelo (los diffs anteriores ya quedaron). */
    const xiReal = blob.xi.map(rl).filter(Boolean);
    const benchReal = blob.bench.map(rl).filter(Boolean);
    const unicos = new Set(xiReal);
    const sanos = id => { const pl = L.player(id); return pl && !pl.injured; };
    const valido = xiReal.length === 11 && unicos.size === 11 && xiReal.every(sanos) && benchReal.every(sanos)
      && xiReal.length + benchReal.length <= L.MAX_CONV;
    if (!valido) {
      try { seedAliPro(window); } catch (e) { /* snapback silencioso */ }
      return false;
    }
    if (blob.form !== s.formation && D.formations[blob.form]) L.setFormation(blob.form);
    s.xi = xiReal.slice(0, 11);
    s.squad18 = xiReal.concat(benchReal);

    aliProDigest = digest;
    /* Si el motor rechazó algo (asegurar a un lesionado, tope de plazas de
       entrenamiento…), la página se resiembra con la verdad del modelo —
       nunca se queda enseñando un estado que no existe. */
    if (rechazado) {
      try { seedAliPro(window); } catch (e) { /* snapback silencioso */ }
    }
    return true;
  }

  function A_PL_IDS() {
    try { return window.PCFALI.PL; } catch (e) { return {}; }
  }

  function flushAliPro() {
    try { dumpAliPro(); } catch (e) { /* nunca romper la navegación */ }
  }

  /* Montaje integrado: la página vive en un ShadowRoot del host — un solo
     documento, un solo modelo de estado, sin clon ni vigilante. La
     sincronía página → modelo la dispara la propia página al final de cada
     render vía window.PCFALI_SYNC; la navegación a Tácticas va por
     window.PCFALI_NAVIGATE. Los expandos contentWindow/contentDocument del
     host son compatibilidad para los harnesses escritos contra el iframe. */
  function mountAliPro() {
    const host = aliProFrame();
    if (!host || !window.PCF || !PCF.alipro || !PCF.alipro.mount) return;
    let shadow = host.shadowRoot;
    if (!shadow) shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<link rel="stylesheet" href="css/alipro.css">
      <link rel="stylesheet" href="css/manager-table.css">
      <style>:host{display:block;height:100%;min-height:0;container-type:size}</style>
      <div class="ali-v2 integrado"><div id="app"></div><div id="toast" role="status"></div></div>`;
    host.contentWindow = window;
    host.contentDocument = shadow;
    window.PCFALI_NAVIGATE = screen => { try { Sound.click(); open(screen); } catch (e) { /* sin nav */ } };
    /* El render inicial del montaje pinta la plantilla de DEMOSTRACIÓN que
       trae la página — si el SYNC de la sesión anterior sigue enchufado,
       ese render volcaría los datos falsos al modelo antes de la siembra.
       Se desenchufa antes de montar y se reconecta tras la primera siembra:
       desde entonces cada render es un commit. */
    window.PCFALI_SYNC = null;
    PCF.alipro.mount(shadow);
    try {
      if (seedAliPro(window)) {
        window.PCFALI_SYNC = () => { try { dumpAliPro(); } catch (e) { /* nunca rompe la página */ } };
        if (host.dataset.aliEntryPlayed !== 'true') {
          host.dataset.aliEntryPlayed = 'true';
          requestAnimationFrame(() => window.PCFALI?.playEntry?.());
        }
      }
    } catch (e) { console.warn('seedAliPro', e); }
  }

  /* Arrastre de la pizarra simple (nivel general): las chapas escriben
     attackPos/defensePos del plan activo en coordenadas horizontales del
     modelo rico (la pantalla pinta vertical: left = hy·100, top = (1−hx)·100)
     y la línea dorada escribe pressureLineX — el mismo canal que el slider,
     que se sincroniza en vivo. Se guarda al soltar; el modelo lo lee el
     partido y lo ve la pizarra pro tal cual. */
  function mountTacG() {
    const pitch = document.querySelector('[data-tacg-pitch]');
    if (!pitch) return;
    const proSlot = () => {
      const pro = (S().tactics || {}).pro;
      return pro && pro.v === 1 ? pro.slots[clamp(Number(pro.activeSlot) || 0, 0, 2)] : null;
    };
    const arrastre = (el, alMover, alSoltar) => {
      el.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        try { el.setPointerCapture(ev.pointerId); } catch (e) { /* captura opcional */ }
        const move = e2 => alMover(e2);
        const up = e2 => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          alSoltar(e2);
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      });
    };
    const rel = (e2) => {
      const r = pitch.getBoundingClientRect();
      return { rx: (e2.clientX - r.left) / r.width, ry: (e2.clientY - r.top) / r.height };
    };
    const r4 = v => Math.round(v * 10000) / 10000;
    const PRESSN = ['Muy baja', 'Baja', 'Media ', 'Alta', 'Asfixiante'];

    pitch.querySelectorAll('[data-tacg-slot]').forEach(tok => {
      arrastre(tok, e2 => {
        const ps = proSlot();
        if (!ps) return;
        const arr = tacPhase === 'atk' ? ps.attackPos : ps.defensePos;
        const i = Number(tok.dataset.tacgSlot);
        if (!arr || !arr[i]) return;
        const { rx, ry } = rel(e2);
        const hx = clamp(1 - ry, 0.03, 0.97);
        const hy = clamp(rx, 0.05, 0.95);
        arr[i] = { x: r4(hx), y: r4(hy) };
        tok.style.left = (arr[i].y * 100).toFixed(2) + '%';
        tok.style.top = ((1 - arr[i].x) * 100).toFixed(2) + '%';
      }, () => {});
    });

    const line = pitch.querySelector('[data-tacg-press]');
    if (line) arrastre(line, e2 => {
      const ps = proSlot();
      if (!ps) return;
      const { ry } = rel(e2);
      ps.pressureLineX = r4(clamp(1 - ry, 0.24, 0.72));
      line.style.top = ((1 - ps.pressureLineX) * 100).toFixed(2) + '%';
      const val = clamp(Math.round((ps.pressureLineX - 0.24) / 0.48 * 4), 0, 4);
      const rng = document.querySelector('input[data-bind="propx"]');
      if (rng) rng.value = String(val);
      const txt = t(PRESSN[val]).trim();
      const out = document.querySelector('#out-propx');
      if (out) out.textContent = txt;
      const lab = line.querySelector('.tacg__presslabel');
      if (lab) lab.textContent = txt;
    }, () => {});
  }

  /* F-19: el filtro-mapa del mercado es el único componente vivo dentro
     de un modal — se monta tras cada render de showModal como mountTacG
     lo hace en las pantallas. El onPick conmuta el país (un segundo clic
     lo quita) y repinta la lista ya acotada vía refresh. */
  /* Foto real del recinto (factory F-24, flag mediaflag): el arte SVG se
     pinta síncrono como siempre y, cuando el índice resuelve una foto del
     estadio del club — por club_qid, que en los packs reales es el propio
     team.id —, se sustituye ya precargada por resolver()+probar(). Sin
     asset o con el flag apagado nada cambia: el arte procedural es la
     cara honesta del hueco. El barrido vale para modal y pantalla, así
     sobrevive a una migración de la sección Estadio a pantalla propia. */
  function mountStadiumPhoto() {
    const art = document.querySelector('.stadium-hero__art:not([data-foto])');
    if (!art || !window.PCFMediaFlag || !PCFMediaFlag.resolver) return;
    const tm = L.team(U);
    if (!tm) return;
    art.dataset.foto = '1';
    PCFMediaFlag.resolver({ cid: tm.id, stadium: tm.stadium }).then(url => {
      if (!url || !art.isConnected) return;
      const img = document.createElement('img');
      img.className = 'stadium-hero__foto';
      img.src = url;
      img.alt = tm.stadium || '';
      art.replaceWith(img);
    }).catch(() => {});
  }

  function mountFicharMap() {
    /* F-27b: el mercado es pantalla — el host vive en #scr-body; se sigue
       mirando el modal por compatibilidad con cualquier montaje antiguo. */
    const host = document.querySelector('#scr-body [data-fmap]') || document.querySelector('#modal-body [data-fmap]');
    fmap = null;
    if (!host || !window.PCF || !PCF.worldmap || !PCF.MAP) return;
    fmap = PCF.worldmap.create(host, {
      label: t('Mapa del mundo'),
      /* opts.none acepta función (worldmap.js): el rótulo del país
         apagado cambia con el modo — agenda o historial. */
      none: () => t(fmapMode === 'historial' ? 'Sin operaciones en este país' : 'Sin jugadores de este país en la agenda'),
      onPick: (code, isLit) => {
        Sound.click();
        if (!isLit) return;
        fmapCountry = fmapCountry === code ? '' : code;
        fmapClub = '';
        refresh();
      }
    });
    fmap.setLit(fmapMode === 'historial' ? fmapHistLit() : fmapLit(L.visibleTransfers()));
    fmap.setSelected(fmapCountry);
    fmap.setRegion(fmapRegion || 'mundo', true);
  }

  /* PV-07: el mapa de la pantalla OFERTAS es otro componente vivo —
     el worldmap compartido retinte PCF5 bajo .p5ofr, montado tras cada
     render como mountFicharMap (no-op en cualquier otra pantalla).
     Ilumina los países con clubes en la bolsa visible y clava la
     bandera sobre el centro de cada silueta — como las flags del
     original — con el zoom constante de .wm-pin__in. */
  function mountOfrMap() {
    const host = document.querySelector('#scr-body [data-ofmap]');
    ofmap = null;
    if (!host || !window.PCF || !PCF.worldmap || !PCF.MAP) return;
    ofmap = PCF.worldmap.create(host, {
      label: t('Mapa del mundo'),
      none: () => t('Sin clubes en esta zona.'),
      onPick: (code, isLit) => {
        Sound.click();
        if (!isLit) return;
        ofrCountry = ofrCountry === code ? '' : code;
        ofrClub = '';
        refresh();
      }
    });
    const teams = (ofrPools().find(p => p[0] === ofrPool) || [])[2] || [];
    const lit = {};
    teams.forEach(tm => {
      const c = ofrCountryOf(tm);
      if (c) (lit[c] = lit[c] || { title: fmapName(c), sub: '', n: 0 }).n++;
    });
    Object.keys(lit).forEach(c => { lit[c].sub = t('{n} clubes', { n: lit[c].n }); });
    ofmap.setLit(lit);
    ofmap.setSelected(ofrCountry);
    const propio = ((PCF.MAP.countries || []).find(x => x.id === String(D.country)) || {}).r;
    ofmap.setRegion(ofrScope === 'europa' ? 'europa' : (propio || 'mundo'), true);
    const pinsG = host.querySelector('.wm__pins');
    if (!pinsG || !window.PCFFlagIcons) return;
    Object.keys(lit).forEach(code => {
      const paths = [...host.querySelectorAll(`.wm-c[data-c="${code}"]`)];
      if (!paths.length) return;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      paths.forEach(p => { const b = p.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
      const tmp = document.createElement('div');
      tmp.innerHTML = PCFFlagIcons.html(code);
      const fl = tmp.querySelector('svg');
      if (!fl) return;
      fl.setAttribute('x', '-11'); fl.setAttribute('y', '-8');
      fl.setAttribute('width', '22'); fl.setAttribute('height', '15');
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('transform', `translate(${((x0 + x1) / 2).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)})`);
      const inner = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      inner.setAttribute('class', 'wm-pin__in ofr-flag');
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', '-12'); rect.setAttribute('y', '-9');
      rect.setAttribute('width', '24'); rect.setAttribute('height', '17');
      rect.setAttribute('rx', '1.6'); rect.setAttribute('fill', '#f4f4f4');
      rect.setAttribute('stroke', '#1a1608'); rect.setAttribute('stroke-width', '.8');
      inner.appendChild(rect);
      inner.appendChild(fl);
      g.appendChild(inner);
      pinsG.appendChild(g);
    });
  }

  function mountTacPro() {
    const host = document.querySelector('#scr-body [data-tacpro]');
    if (!host) return;
    if (!host.shadowRoot) {
      const shadow = host.attachShadow({ mode: 'open' });
      /* expandos de compatibilidad para los harnesses escritos contra el
         viejo iframe: contentWindow = el documento compartido (ahí vive
         PCFPRO y los expandos de siembra), contentDocument = la raíz del
         shadow para el DOM de la página */
      host.contentWindow = window;
      host.contentDocument = shadow;
      PCF.tacpro.mount(shadow);
      /* mount() fija innerHTML — los recursos se anteponen DESPUÉS:
         container-type:size hace que las @container de tacpro.css se midan
         contra el host como antes lo hacían las @media contra el iframe */
      const hostStyle = document.createElement('style');
      hostStyle.textContent = ':host{container-type:size}';
      const l1 = document.createElement('link');
      l1.rel = 'stylesheet'; l1.href = '/css/tacpro.css';
      const l2 = document.createElement('link');
      l2.rel = 'stylesheet'; l2.href = '/css/manager-table.css';
      shadow.prepend(hostStyle, l1, l2);
    }
    const trySeed = () => {
      try { seedTacPro(window); } catch (e) { console.warn('seedTacPro', e); }
    };
    trySeed();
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

  /* Rail PCF5 de copas (calco PV): las que el club disputa de verdad con
     su trofeo webp (botón navy → ficha de la competición). Compartido por
     las pantallas calcadas (PV-01 resultados, PV-02 clasificación). Una
     copa sin el usuario tiene alive:false y eliminatorias vacías — ese
     es el filtro exacto. */
  const railCopas = () => {
    const s = S();
    return Object.keys(s.cups).filter(k => {
      const c = s.cups[k];
      return c && (c.alive || c.champion || Object.keys(c.ties || {}).length);
    }).map(compId => {
      const comp = L.COMPS[compId];
      if (!comp || !s.cups[compId]) return '';
      return `<button class="p5railbtn" data-open="competicion" data-arg="${compId}">
          <span class="p5railbtn__t">${esc(compShort(comp))}</span>
          <img class="p5railbtn__ic" src="${comp.trophy}" alt="" loading="lazy"></button>`;
    }).join('');
  };

  /* La familia de pantallas de plantilla al estilo PCF: alineacion,
     lesionados y estadisticas son una sola seccion con navegacion interna;
     en el escritorio solo se entra por Alineacion. */
  const alifamTabs = activa => `<div class="toolbar toolbar--comptabs toolbar--alifam">
      <button class="btn ${activa === 'alineacion' ? '' : 'btn--ghost'}" data-open="alineacion" ${activa === 'alineacion' ? 'disabled' : ''}>${t('Alineación')}</button>
      <button class="btn ${activa === 'dorsales' ? '' : 'btn--ghost'}" data-open="dorsales" ${activa === 'dorsales' ? 'disabled' : ''}>${t('Dorsales')}</button>
      <button class="btn ${activa === 'tiradores' ? '' : 'btn--ghost'}" data-open="tiradores" ${activa === 'tiradores' ? 'disabled' : ''}>${t('Tiradores')}</button>
      <button class="btn ${activa === 'entrenamiento' ? '' : 'btn--ghost'}" data-open="entrenamiento" ${activa === 'entrenamiento' ? 'disabled' : ''}>${t('Entrenamiento')}</button>
      <button class="btn ${activa === 'lesionados' ? '' : 'btn--ghost'}" data-open="lesionados" ${activa === 'lesionados' ? 'disabled' : ''}>${t('Lesionados')}</button>
      <button class="btn ${activa === 'seguros' ? '' : 'btn--ghost'}" data-open="seguros" ${activa === 'seguros' ? 'disabled' : ''}>${t('Seguros')}</button>
      <button class="btn ${activa === 'estadisticas' ? '' : 'btn--ghost'}" data-open="estadisticas" ${activa === 'estadisticas' ? 'disabled' : ''}>${t('Estadísticas')}</button>
      <button class="btn ${activa === 'calificacion' ? '' : 'btn--ghost'}" data-open="calificacion" ${activa === 'calificacion' ? 'disabled' : ''}>${t('Calificación')}</button>
    </div>`;

  /* El bloque de cedidos en curso en Plantilla (slice 16): lectura
     honesta — nombre, destino y la vuelta segura al final de la
     temporada. Sin ficha interactiva en v1: el cedido no entrena, no
     juega y no cobra del club mientras está fuera. PV-10: sección
     «CEDIDOS» al pie de la tabla PCF5, mismo molde de rótulo navy. */
  function cedidosHtml() {
    if (!L.userLoanList) return '';
    const list = L.userLoanList();
    if (!list.length) return '';
    const rows = list.map(x => `<div class="p5plant__cedrow">
      <span class="p5plant__cedwho">${mktFaceHtml(x.id, x.pos)}<b>${esc(x.name)}</b><span class="p5plant__cedmeta">${t(POS[x.pos] || x.pos)} · ${x.med}</span></span>
      <span class="p5plant__cedto">${(typeof x.loanOpt === 'number' && x.loanOpt > 0)
        ? t('Cedido en el {club} — vuelve al final de la temporada; el destino tiene opción de compra de {n}', { club: x.loanToName || '', n: mMoney(x.loanOpt) })
        : t('Cedido en el {club} — vuelve al final de la temporada', { club: x.loanToName || '' })}</span></div>`).join('');
    return `<div class="p5plant__ced"><div class="p5plant__sec p5plant__sec--ced">${t('Cedidos')}</div>${rows}</div>`;
  }

  /* El aviso de la ventana de cesiones en el cierre (slice 16): nadie
     pulsa «Jugar la temporada» sin saber que la ventana existe. Cuenta
     las ofertas sin decidir — ni aceptadas ni negadas por el jugador —
     porque ignorar es una decisión legítima (el default pasivo). */
  function loansFinAviso() {
    if (!L.loanOffers) return '';
    const pendientes = L.loanOffers().filter(o => !o.accepted && !o.refused).length;
    const opciones = L.loanOptOffers ? L.loanOptOffers().length : 0;
    let out = '';
    if (pendientes) out += `<p class="fin__next">${t('{n} jugadores podrían salir cedidos en busca de minutos: la ventana se cierra al pasar de temporada — decídelo en Decisiones.', { n: pendientes })}</p>`;
    if (opciones) out += `<p class="fin__next">${t('{n} cedidos tienen opción de compra ejercitable este verano: si no decides, vuelven a su club al pasar de temporada.', { n: opciones })}</p>`;
    return out;
  }

  /* ---------------------------------------------------------------------
     EMPLEADOS — helpers de la pantalla-rejilla y sus submodales (F2,
     línea del árbol de aprendizajes, 2026-12-16; contrato en
     docs/sistema empleados/10-INTERFAZ-Y-EXPERIENCIA.md y el análisis de
     la referencia visual en docs/PENDIENTE-EMPLEADOS §B8).

     La pantalla EMPLEADOS es el hogar real del sistema (entra en
     SCREEN_VIEWS: todos los data-open="empleados" aterrizan aquí sin
     tocar los emisores). La geometría trasplanta la referencia: rejilla
     de fichas en lectura de columnas, banda-pestaña clara con el rótulo
     del puesto naciendo del avatar circular solapado, cuerpo oscuro
     translúcido y barra inferior VOLVER / EMPLEADOS / CONTRATAR. Todo se
     pinta con las variables de tema del motor (--panel, --th…-rgb, --tb…-rgb)
     y las fuentes registradas — nada de colores sueltos.

     Adaptaciones documentadas (no simulaciones):
     · La referencia dice MEJORAR; nuestra acción real de mejora es
       INVESTIGAR y vive en la ficha individual del empleado (submodal
       `empleado`, la ficha viva trasplantada de F1.3 — no se rehace;
       el visor de seis pestañas es trabajo de F4).
     · CONTRATAR de la barra inferior abre la bolsa de la primera vacante
       en el orden de la rejilla (la acción más útil: un clic menos); si
       no hay vacantes queda deshabilitado.
     · El hueco de «indicador de sinergias» del doc 10 se omite: las
       sinergias entre empleados no existen hasta F7 — no se fingen.

     Orden determinista de la rejilla (documentado): primero los puestos
     del núcleo en el orden de GAME_ROLES del catálogo staffdef; después
     los puestos open ordenados por departamento (A→H) y, dentro de cada
     uno, por orden de declaración en el catálogo. La rejilla fluye por
     filas de tres columnas — la lectura es la del organigrama del club.
     En ventanas estrechas auto-fit deja caer a dos/una columnas; el
     ancho máximo del contenedor mantiene la lectura de tres en el
     escenario fijo del proyecto (1440×900 y 1920×1080).
     --------------------------------------------------------------------- */
  const EMP_ATTR_ES = { investigacion: 'Investigación', analisis: 'Análisis', negociacion: 'Negociación', descubrimiento: 'Descubrimiento',
    asistencia_tactica: 'Asistencia táctica', observacion: 'Observación', entrenamiento: 'Entrenamiento', motivacion: 'Motivación',
    comunicacion: 'Comunicación', empatia: 'Empatía',
    diagnostico: 'Diagnóstico', prevencion: 'Prevención', evaluacion: 'Evaluación', seguimiento: 'Seguimiento::medico',
    planificacion: 'Planificación', control_gastos: 'Control de gastos', financiacion: 'Financiación', inversiones: 'Inversiones',
    organizacion: 'Organización', deteccion: 'Detección', resistencia: 'Resistencia', fuerza: 'Fuerza', velocidad: 'Velocidad',
    recuperacion: 'Recuperación', gestion: 'Gestión', mantenimiento: 'Mantenimiento', recursos: 'Recursos',
    organizacion_cantera: 'Org. cantera', formacion: 'Formación', planificacion_juvenil: 'Planif. juvenil',
    reflejos: 'Reflejos', colocacion: 'Colocación', juego_aereo: 'Juego aéreo', tecnica: 'Técnica', vision: 'Visión',
    analisis_partidos: 'Análisis de partidos', debilidades: 'Debilidades', interpretacion: 'Interpretación', informes: 'Informes',
    tactica: 'Táctica', desarrollo: 'Desarrollo', evaluacion_juvenil: 'Evaluación juvenil',
    seguimiento_juvenil: 'Seguimiento juvenil',
    rehabilitacion: 'Rehabilitación', tratamiento: 'Tratamiento',
    recuperacion_funcional: 'Recuperación funcional', readaptacion: 'Readaptación',
    conocimiento: 'Conocimiento', evaluacion_tecnica: 'Evaluación técnica',
    evaluacion_potencial: 'Evaluación de potencial',
    conocimiento_int: 'Conocimiento internacional', oportunidades: 'Oportunidades',
    habilidades: 'Habilidades', proyeccion: 'Proyección',
    /* F2-5 — las características del gabinete de comunicación */
    relaciones: 'Relaciones', imagen: 'Imagen', crisis: 'Gestión de crisis' };
  const empAttrName = k => t(EMP_ATTR_ES[k] || k);

  /* Las estrellas de la ficha son VISUALIZACIÓN honesta derivada del árbol
     — nunca mecánica nueva ni puntuación universal (regla 7 del paquete).
     Derivación documentada: cada aprendizaje del empleado en knowledge
     puntúa por su tier — las anclas del oficio (nodos legacy) y los
     fundamentos valen 1, intermedio 2, avanzado 3, experto 4 y maestría
     5 — y la suma se lee en una escala ABSOLUTA conservadora:
     0 pts 0 estrellas · 1 pt 1 · 2-3 pts 2 · 4-6 pts 3 · 7-9 pts 4 ·
     10 o más 5. No se normaliza por rol porque la profundidad alcanzable
     depende del contenido implementado de cada puesto (los árboles
     completos llegan en F3): las 4-5 estrellas quedan reservadas a quien
     invierte en formación por encima de los fundamentos, y un puesto sin
     árbol implementado no puede pasar de la primera — la verdad de hoy,
     no un déficit del profesional. */
  const EMP_TIER_PTS = { fundamentos: 1, intermedio: 2, avanzado: 3, experto: 4, maestria: 5 };
  function empTreeStars(emp) {
    if (!window.STAFFTREE) return 0;
    let pts = 0;
    (emp.knowledge || []).forEach(nid => {
      const n = window.STAFFTREE.nodes[nid];
      if (!n) return;
      pts += n.legacy ? 1 : (EMP_TIER_PTS[n.tier] || 1);
    });
    return pts >= 10 ? 5 : pts >= 7 ? 4 : pts >= 4 ? 3 : pts >= 2 ? 2 : pts >= 1 ? 1 : 0;
  }

  /* La rama principal del empleado: la rama del árbol con más aprendizajes
     adquiridos (solo cuentan los nodos de rama — las anclas del oficio no
     tienen rama). Sin conocimiento de rama devuelve null y la ficha nombra
     el ancla de su oficio (su especialidad de nacimiento). */
  function empMainBranch(emp) {
    if (!window.STAFFTREE) return null;
    const T = window.STAFFTREE;
    const count = {};
    (emp.knowledge || []).forEach(nid => {
      const n = T.nodes[nid];
      if (n && n.branch) count[n.branch] = (count[n.branch] || 0) + 1;
    });
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return top && T.branches[top[0]] ? T.branches[top[0]].name : null;
  }

  /* Barras valor/potencial de las tres mejores características — viven en
     la ficha individual (submodal), la rejilla solo muestra las cifras. */
  function empAttrBars(emp) {
    const top = Object.entries(emp.attrs).sort((a, b) => b[1].v - a[1].v).slice(0, 3);
    return top.map(([k, a]) => `<div class="emp__attr"><span class="emp__attrk">${esc(empAttrName(k))}</span>
      <span class="emp__attrbar"><i style="width:${Math.round(a.v)}%"></i><u style="width:${Math.round(a.pot)}%"></u></span>
      <b>${Math.round(a.v)}</b><small>${a.pot}</small></div>`).join('');
  }

  /* Icono y sigla del puesto — la anatomía de la referencia: pestaña
     clara con icono de color de la paleta del tema y, en las vacantes,
     insignia circular con la sigla del rol. Nunca hex: los tonos salen
     de --th/--tb y --gold-d. */
  const empRoleIcon = roleId => {
    const FAMILY = {
      secretario: 'secretario',
      segundo: 'entrenador', entrenador: 'entrenador', porteros: 'entrenador',
      entrenador_pase: 'entrenador', entrenador_entradas: 'entrenador', entrenador_remate: 'entrenador',
      entrenador_regate: 'entrenador', entrenador_tiro: 'entrenador',
      medico: 'medico', fisioterapeuta: 'medico', rehabilitador: 'rehabilitador',
      financiero: 'financiero', contable: 'financiero',
      ojeador: 'ojeador', oj_nacional: 'ojeador', oj_internacional: 'ojeador', oj_juvenil: 'ojeador', analista_mercado: 'ojeador',
      preparador: 'preparador',
      director: 'director', director_general: 'director',
      cantera: 'cantera', coord_inferiores: 'cantera', entrenador_juvenil: 'cantera',
      instalaciones: 'instalaciones', estadio: 'instalaciones', mantenimiento: 'instalaciones', seguridad: 'instalaciones',
      cesped: 'cesped',
      psicologo: 'psicologo',
      asistente: 'asistente',
      analista: 'analista',
      administracion: 'administracion',
      comunicacion: 'comunicacion', prensa: 'comunicacion',
      marketing: 'marketing', comercial: 'marketing'
    };
    const ICONS = {
      secretario: ['b', '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'],
      entrenador: ['c', '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 11l3-3 3 2 4-3"/>'],
      medico: ['a', '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>'],
      rehabilitador: ['a', '<path d="M3 12h4l2.5-6 5 12 2.5-6H21"/>'],
      financiero: ['e', '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 1-3 2.3 0 3 6 1.4 6 4.4 0 1.3-1.3 2.3-3 2.3-1.3 0-2.4-.5-3-1.5M12 6v12"/>'],
      ojeador: ['e', '<circle cx="11" cy="11" r="6"/><path d="m21 21-4.3-4.3"/>'],
      preparador: ['a', '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/>'],
      director: ['c', '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'],
      cantera: ['e', '<path d="m12 3 2.6 5.3 5.9.9-4.3 4.2 1 5.8L12 16.5 6.8 19.2l1-5.8-4.3-4.2 5.9-.9L12 3Z"/>'],
      instalaciones: ['d', '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9h13v-9"/>'],
      cesped: ['a', '<path d="M12 21v-8"/><path d="M12 13C12 8 7 5 3 6c0 5 4 7 9 7Z"/><path d="M12 13c0-5 5-8 9-7 0 5-4 7-9 7Z"/>'],
      psicologo: ['c', '<circle cx="12" cy="10" r="6"/><path d="M12 16v5M9 19h6"/>'],
      asistente: ['b', '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.4-4.4 4.6-6.6 8-6.6s6.6 2.2 8 6.6"/>'],
      analista: ['b', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
      administracion: ['d', '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>'],
      comunicacion: ['c', '<path d="M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1Z"/><path d="M14 9a4 4 0 0 1 0 6M17 6a8 8 0 0 1 0 12"/>'],
      marketing: ['a', '<path d="M20.6 13.4 11 3.8H4v7l9.6 9.6a2 2 0 0 0 2.8 0l4.2-4.2a2 2 0 0 0 0-2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/>']
    };
    const [tone, body] = ICONS[FAMILY[roleId] || roleId] || ['b', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>'];
    return `<span class="empcard__ico empcard__ico--${tone}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
  };
  const empRoleAbbr = name => {
    const clean = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/^segundo/i.test(clean)) return '2.º';
    const stop = /^(de|del|la|el|los|las|y|en|al)$/i;
    const word = clean.split(/\s+/).find(w => w && !stop.test(w)) || clean;
    return word.slice(0, 3).toUpperCase();
  };

  /* ————— F4.1 · el modal de empleado por pestañas —————
     La cuenta es la del doc 10 (SIETE pestañas: Resumen, Árboles,
     Investigación activa, Rasgos y talento, Sinergias, Historial,
     Contrato) — la matriz §F abreviaba «seis» y el doc 10 es la verdad
     (reconciliación documentada en PENDIENTE-EMPLEADOS). Vivas: Resumen
     e Investigación activa desde F4.1, Árboles desde F4.2 y las cuatro
     restantes desde F4.3 — el modal queda COMPLETO en navegación, sin
     una sola pestaña deshabilitada: Rasgos y talento y Sinergias viven
     en estado honesto documentado (su mecánica de diseño no existe en
     el motor y la pestaña lo dice sin fingirla), Historial lee la
     cronología real de emp.history y Contrato la verdad contractual
     viva. Los tooltips honestos de «entrega próxima» murieron con la
     tanda — eran copy de superficie en construcción, no compat — y con
     ellos el tercer elemento «ready» de la tabla: ya no hay pestañas
     deshabilitadas. */
  const EMP_TABS = [
    ['resumen', 'Resumen'],
    ['arboles', 'Árboles'],
    ['investigacion', 'Investigación activa'],
    ['rasgos', 'Rasgos y talento'],
    ['sinergias', 'Sinergias'],
    ['historial', 'Historial'],
    ['contrato', 'Contrato'],
  ];
  const EMP_TAB_ICONS = {
    resumen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6"/></svg>',
    arboles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22v-7"/><circle cx="12" cy="8" r="4"/><path d="M6 15h12"/></svg>',
    investigacion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    rasgos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m12 3 2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8L12 3Z"/></svg>',
    sinergias: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="m8.7 10.7 6.6-3.4M8.7 13.3l6.6 3.4"/></svg>',
    historial: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/></svg>',
    contrato: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>'
  };
  /* Cambio de pestaña con repintado del modal y devolución del foco a la
     pestaña activa cuando la activación vino del teclado (sin el foco la
     navegación por flechas moriría en el primer repintado). */
  function empTabGo(k, focus) {
    const def = EMP_TABS.find(([id]) => id === k);
    if (!def || empTab === k) return;
    empTab = k;
    Sound.click();
    refresh();
    swapAnim();
    if (focus) {
      const b = document.getElementById('empt-' + k);
      if (b) b.focus({ preventScroll: true });
    }
  }

  /* Strip de la investigación en curso, SIEMPRE visible en la ficha viva
     cualquiera que sea la pestaña (matriz F4: «investigación siempre
     visible con cancelar armado»): trasplante del .empinv--active de
     F1.3 reubicado fuera de los paneles — progreso real, cuota y lo ya
     pagado, pausa visible por fondos y cancelación armada. La pestaña
     de investigación no lo duplica: ella es el catálogo operativo. */
  function empResearchStripHtml(roleId, emp) {
    if (!window.STAFF || !window.STAFFTREE) return '';
    const T = window.STAFFTREE;
    const r = emp.research;
    if (!r || !T.nodes[r.nodeId]) return '';
    const n = T.nodes[r.nodeId];
    const pct = Math.round((r.totalWeeks - r.leftWeeks) / r.totalWeeks * 100);
    return `<div class="empinv empinv--active empinv--strip" data-node="${r.nodeId}">
      <div class="empinv__info"><b>${esc(t(n.name))}</b>
        <span>${t('semana {x} de {y}', { x: r.totalWeeks - r.leftWeeks + 1, y: r.totalWeeks })} · ${mMoney1(r.weeklyCost)}/${t('semana')} · ${t('{n} invertidos', { n: mMoney1(r.paid) })}</span>
        ${r.pausedByFunds ? `<span class="empinv__paused">${t('pausada por falta de fondos')}</span>` : ''}
      </div>
      <div class="empinv__bar"><i style="width:${pct}%"></i></div>
      <button class="btn btn--ghost empinv__cancel" data-action="cancel-research" data-arg="${roleId}">${t('Cancelar')}</button>
    </div>`;
  }

  /* Pestaña INVESTIGACIÓN ACTIVA: el catálogo operativo del árbol
     (trasplante de la superficie viva de F1.3 — los cursos del sistema
     anterior murieron con la migración de F1.2): los fundamentos
     disponibles de su rol con el presupuesto REAL del profesional (su
     afinidad ya modula semanas y coste — nunca números genéricos) y los
     bloqueados compactos con el requisito que falta, para decidir ANTES
     de invertir. Cambio honesto de F4.1 documentado: con una
     investigación en curso los disponibles YA NO desaparecen — se
     muestran deshabilitados con la nota de la invariante (una sola
     activa por profesional), porque planificar la siguiente forma parte
     de la decisión y esconder el catálogo era lo contrario de «no
     esconder complejidad» (doc 10). Los nodos compat del oficio de
     origen no son formación visible: son su oficio. El puesto sin árbol
     lo dice honesto en vez de esconder la sección. */
  function empResearchTabHtml(roleId, emp) {
    if (!window.STAFF || !window.STAFFTREE || !L.canStartResearch) return '';
    const T = window.STAFFTREE;
    const coef = L.econCoef ? L.econCoef() : 1;
    const nodos = STAFF.nodesForRole(roleId);
    let html = '<div class="emp__learn">';
    const activa = emp.research && T.nodes[emp.research.nodeId];
    if (!nodos.length) {
      html += `<div class="empinv__empty">${t('sin plan de formación en este puesto')}</div>`;
    } else {
      if (activa) {
        html += `<div class="empinv__note">${t('Una sola investigación activa por profesional — termina o cancela la actual para empezar otra.')}</div>`;
      }
      const avail = [], blocked = [], excluded = [];
      nodos.forEach(n => {
        const st = STAFF.stateOf(emp, n.id);
        if (st === 'available') avail.push(n);
        else if (st === 'blocked') blocked.push(n);
        else if (st === 'excluded') excluded.push(n);
      });
      html += avail.map(n => {
        const q = STAFF.researchQuote(emp, n.id, coef);
        if (!q) return '';
        const why = L.canStartResearch(roleId, n.id);
        const poor = why === 'dinero';
        return `<div class="empinv" data-node="${n.id}">
          <div class="empinv__info"><b>${esc(t(n.name))}</b>
            ${n.desc ? `<span class="empinv__desc">${esc(t(n.desc))}</span>` : ''}
            <span>${t('{n} semanas', { n: q.weeks })} · ${mMoney1(q.weekly)}/${t('semana')} · ${mMoney1(q.total)} ${t('total')}</span>
          </div>
          <div class="empinv__act">
            <button class="btn btn--ghost" data-action="start-research" data-arg="${roleId}:${n.id}" ${why ? 'disabled' : ''}>${t('Investigar')}</button>
            ${poor ? `<span class="empinv__why">${t('fondos insuficientes')}</span>` : ''}
          </div>
        </div>`;
      }).join('');
      html += blocked.map(n => {
        const k = emp.knowledge || [];
        const allMiss = ((n.requires && n.requires.all) || []).filter(x => k.indexOf(x) < 0);
        let reqTxt = '';
        if (allMiss.length) {
          const rn = T.nodes[allMiss[0]];
          reqTxt = t('requiere {name}', { name: rn ? '@' + rn.name : allMiss[0] });
        } else {
          const any = (n.requires && n.requires.any) || [];
          if (any.length && !any.some(x => k.indexOf(x) >= 0)) {
            const lista = any.map(x => { const rn = T.nodes[x]; return rn ? t(rn.name) : x; }).join(' / ');
            reqTxt = t('requiere uno de: {lista}', { lista });
          }
        }
        return `<div class="empinv empinv--blocked" data-node="${n.id}">
          <div class="empinv__info"><b>${esc(t(n.name))}</b>
            ${reqTxt ? `<span class="empinv__req">${esc(reqTxt)}</span>` : ''}
          </div>
        </div>`;
      }).join('');
      /* F5.7: los excluidos por la elección de especialización se muestran
         compactos con su verdad — no desaparecen en silencio (doc 10: no
         esconder complejidad). El grupo cerrado lo dice la propia fila. */
      html += excluded.map(n => `<div class="empinv empinv--blocked" data-node="${n.id}">
        <div class="empinv__info"><b>${esc(t(n.name))}</b>
          <span class="empinv__req">${t('excluido por la especialización elegida')}</span>
        </div>
      </div>`).join('');
    }
    const learnt = (emp.knowledge || []).filter(nid => {
      const n = T.nodes[nid];
      return n && !n.legacy;
    });
    if (learnt.length) {
      html += `<div class="empinv__done">${learnt.map(nid => {
        const n = T.nodes[nid];
        return `<span class="empinv__chip">${esc(t(n.name))}</span>`;
      }).join('')}</div>`;
    }
    return html + '</div>';
  }

  /* ————— F4.2 · pestaña ÁRBOLES: el visor de diagrama del árbol —————
     Diseño validado contra el doc 10 («Vista de árbol») y la verdad
     estructural del catálogo (doc 01/03/05, stafftree.js):
     · LAS RAMAS SON CARRILES HORIZONTALES apilados en el orden de
       declaración del rol, con su nombre en la cabecera del carril. El
       eje X NO es el tier crudo: es la PROFUNDIDAD TOPOLÓGICA real del
       DAG — dentro de un mismo tier hay cadenas (sec.mercado encadena
       fundamentos→investigación→negociación, los tres tier fundamentos),
       así que la columna de un nodo es 1 + la máxima profundidad de
       TODOS sus requisitos (all y any). La profundidad se alinea
       globalmente entre carriles: las aristas siempre fluyen de
       izquierda a derecha y el hueco vacío de una rama que arranca
       profunda (sec.negociacion exige antes inversión en mercado) es la
       verdad del catálogo, no un defecto de maquetación. El tier se
       muestra como etiqueta en el detalle. Los nodos de una misma
       columna se apilan centrados en el carril.
     · NODOS HTML (botones accesibles con foco, clic y tooltip) sobre una
       capa SVG que solo dibuja aristas — la gramática del motor, sin
       frameworks. Arista continua = requisito obligatorio (all);
       discontinua = puerta any (una de varias vías, como la dirección
       metodológica del segundo entrenador, que se abre desde cualquiera
       de las cuatro ramas de área).
     · ESTADOS DE UN VISTAZO, color + etiqueta textual (nunca solo
       color): aprendido (oro, ✓), en curso (borde vivo con barra de
       progreso real), disponible (borde luminoso), bloqueado (atenuado,
       tooltip con el requisito que falta), excluido (rojizo — la
       maquinaria de exclusividad existe aunque el catálogo aún no tenga
       ningún grupo; se muestra honesto si llega). Los nodos compat del
       oficio de origen NO están en el diagrama: son el oficio, no
       formación — la misma regla de la pestaña Investigación.
     · ZOOM/SCROLL INTERNO sin romper el modal: el viewport es un
       overflow nativo (la rueda desplaza, shift+rueda en horizontal) y
       el zoom va por botones +/−/fit y ctrl+rueda sobre el lienzo
       (listener delegado no pasivo). Patrón elegido y documentado: NO
       hay arrastre para pan — el scroll nativo con barras visibles es
       más simple, accesible y honesto, y el ctrl+rueda es el gesto de
       zoom estándar de los visores de diagrama. El zoom inicial ajusta
       el ancho del lienzo al del panel (estimación documentada: el
       panel del modal es min(980, vw−48) menos los paddings de body y
       ficha), y los botones parten del zoom efectivamente visible.
     · FILTROS REALES como RESALTADO que atenúa lo que no cumple — el
       árbol completo jamás se recorta (doc 10: «No recortar nodos para
       simplificar visualmente»): todos / aprendidos / en curso /
       disponibles / bloqueados / avanzados+ (tier avanzado o superior).
       Los filtros del doc 10 «excluyentes» y «sinergias» NO se
       implementan porque no existen en el catálogo vivo (los grupos
       excluyentes llegan con las maestrías de F7 y las sinergias son
       mecánica futura del doc 04) — un filtro sin verdad sería
       decoración, contra la regla de la línea.
     · SELECCIÓN CON LA VERDAD ANTES DE INVERTIR (doc 10: «Al seleccionar
       un nodo: descripción, requisitos, coste, duración, efecto real y
       contrapartidas»): el panel de detalle bajo el visor muestra
       nombre, rama, tier, estado, la descripción que narra el efecto,
       los requisitos con marca de cumplido/pendiente (all y la puerta
       any desglosada), el presupuesto REAL del profesional — las
       semanas ya moduladas por su afinidad con researchQuote, la cuota
       semanal escalada y el total — con nota honesta cuando la afinidad
       modula, y las contrapartidas cuando existen (grupos excluyentes:
       hoy ninguno). La acción de INVESTIGAR se ofrece también desde el
       diagrama — decisión documentada: es el MISMO data-action con el
       MISMO invariante (una sola investigación activa por profesional;
       la verdad de estado es única en STAFF.canStart/L.canStartResearch,
       ambas superficies solo la leen) y la advertencia nombra la activa
       con lo ya invertido antes de dejar pulsar nada. */
  const EMP_TREE_TIERS = ['fundamentos', 'intermedio', 'avanzado', 'experto', 'maestria'];
  const EMP_TREE_FILTER_KEYS = ['todos', 'aprendidos', 'en curso', 'disponibles', 'bloqueados', 'avanzados+'];

  /* Layout del DAG: carriles por rama, columnas por profundidad
     topológica alineada globalmente. Devuelve posiciones, medidas del
     lienzo y los carriles — puro, sin tocar el DOM. */
  function empTreeLayout(roleId) {
    const T = window.STAFFTREE;
    const rd = T && T.roles[roleId];
    if (!rd) return null;
    /* Disposición de la maqueta: una columna por rama, con las tarjetas
       apiladas de fundamentos a maestría dentro de su columna. El DAG
       real manda las dependencias (aristas SVG entre columnas o dentro de
       la misma) — el orden vertical es por tier y nombre, estable. */
    const NW = 292, NH = 90, GAPX = 14, GAPY = 18, PADX = 12, PADY = 10, HEADH = 32;
    const lanes = [];
    rd.branches.forEach(bid => {
      const b = T.branches[bid];
      if (!b) return;
      const items = b.nodes.map(nid => T.nodes[nid]).filter(n => n && !n.legacy);
      if (!items.length) return;
      items.sort((a, b2) => (EMP_TREE_TIERS.indexOf(a.tier) - EMP_TREE_TIERS.indexOf(b2.tier))
        || String(a.name).localeCompare(String(b2.name)));
      lanes.push({ id: bid, name: b.name, items: items });
    });
    if (!lanes.length) return null;
    const pos = {};
    let maxH = 0;
    lanes.forEach((lane, ci) => {
      lane.x = PADX + ci * (NW + GAPX);
      lane.y = PADY;
      lane.h = HEADH + lane.items.length * (NH + GAPY) - GAPY + 12;
      lane.items.forEach((n, i) => {
        pos[n.id] = { x: lane.x, y: PADY + HEADH + i * (NH + GAPY), d: i, col: ci };
      });
      if (lane.h > maxH) maxH = lane.h;
    });
    return {
      lanes: lanes, pos: pos, NW: NW, NH: NH, HEADH: HEADH,
      W: PADX * 2 + lanes.length * (NW + GAPX) - GAPX,
      H: PADY * 2 + maxH
    };
  }

  /* Zoom efectivo del visor: 0 = ajuste al ancho estimado del panel del
     modal (min(980px, vw−48) según styles.css, menos los paddings del
     body y la ficha). Se conserva en empTreeFitZ para que los botones y
     el ctrl+rueda partan del zoom realmente visible. */
  function empTreeZoomNow(canvasW) {
    const avail = Math.min(980, window.innerWidth - 48) - 36 - 26;
    empTreeFitZ = Math.max(0.4, Math.min(1, Math.floor(avail / canvasW * 20) / 20));
    return empTreeZoom || empTreeFitZ;
  }

  function empTreeNodeTip(emp, n) {
    const T = window.STAFFTREE;
    const k = emp.knowledge || [];
    const allMiss = ((n.requires && n.requires.all) || []).filter(x => k.indexOf(x) < 0);
    if (allMiss.length) {
      const rn = T.nodes[allMiss[0]];
      return t('requiere {name}', { name: rn ? '@' + rn.name : allMiss[0] });
    }
    const any = (n.requires && n.requires.any) || [];
    if (any.length && !any.some(x => k.indexOf(x) >= 0)) {
      const lista = any.map(x => { const rn = T.nodes[x]; return rn ? t(rn.name) : x; }).join(' / ');
      return t('requiere uno de: {lista}', { lista: lista });
    }
    return '';
  }

  /* Estado de un nodo para el filtro de resaltado: devuelve true si el
     nodo cumple el filtro activo (el árbol nunca se recorta — solo se
     atenúa lo que no cumple). */
  function empTreeMatch(state, n) {
    if (empTreeFilter === 'todos') return true;
    if (empTreeFilter === 'aprendidos') return state === 'acquired';
    if (empTreeFilter === 'en curso') return state === 'in-progress';
    if (empTreeFilter === 'disponibles') return state === 'available';
    if (empTreeFilter === 'bloqueados') return state === 'blocked';
    if (empTreeFilter === 'avanzados+') return EMP_TREE_TIERS.indexOf(n.tier) >= 2;
    return true;
  }

  /* Panel de detalle del nodo seleccionado: la verdad antes de invertir.
     La acción de investigar es la misma de la pestaña Investigación —
     mismo data-action, mismo invariante, una sola verdad de estado. */
  function empTreeDetailHtml(roleId, emp, coef) {
    const T = window.STAFFTREE;
    const n = empTreeSel && T.nodes[empTreeSel];
    if (!n) return `<div class="emptree__detail emptree__detail--hint">${t('pulsa un nodo para ver su detalle')}</div>`;
    const st = STAFF.stateOf(emp, n.id);
    const branch = T.branches[n.branch];
    const k = emp.knowledge || [];
    const tierKey = n.tier === 'maestria' ? 'maestría' : n.tier;
    const q = STAFF.researchQuote(emp, n.id, coef);
    const stateLabel = { acquired: 'aprendido', 'in-progress': 'en curso', available: 'disponible', blocked: 'bloqueado', excluded: 'excluido' }[st] || st;
    /* Requisitos EN LÍNEA (detalle compacto): la misma verdad — cumplido
       o pendiente, vía única u opciones — en una sola tira de chips, sin
       la lista vertical que disparaba la altura del panel. */
    let reqsHtml = '';
    const all = (n.requires && n.requires.all) || [];
    const any = (n.requires && n.requires.any) || [];
    if (all.length || any.length) {
      const rq = x => {
        const rn = T.nodes[x];
        const ok = k.indexOf(x) >= 0;
        return `<span class="emptree__rq ${ok ? 'is-ok' : 'is-miss'}"><i>${ok ? '✓' : '✗'}</i> ${rn ? esc(t(rn.name)) : esc(x)}</span>`;
      };
      reqsHtml = `<div class="emptree__reqs"><span class="emptree__reqsh">${t('Requisitos')}</span>` +
        all.map(rq).join('') +
        (any.length ? `<span class="emptree__anyh">${t('al menos una de estas vías')}:</span>` + any.map(rq).join('') : '') +
        `</div>`;
    }
    let accion = '';
    if (st === 'available' && q) {
      const why = L.canStartResearch ? L.canStartResearch(roleId, n.id) : 'incompatible';
      const activa = emp.research && T.nodes[emp.research.nodeId];
      accion = `<div class="emptree__invest">
        <button class="btn btn--go" data-action="start-research" data-arg="${roleId}:${n.id}" ${why ? 'disabled' : ''}>${t('Investigar')}</button>
        ${why === 'dinero' ? `<span class="empinv__why">${t('fondos insuficientes')}</span>` : ''}
        ${activa ? `<span class="emptree__warn">${t('Ya investiga «{node}» — lleva {n} invertidos. Termina o cancela la actual para empezar otra.', { node: '@' + T.nodes[emp.research.nodeId].name, n: mMoney1(emp.research.paid) })}</span>` : ''}
      </div>`;
    } else if (st === 'in-progress' && emp.research) {
      const r = emp.research;
      accion = `<div class="emptree__invest"><span class="emptree__curso">${t('semana {x} de {y}', { x: r.totalWeeks - r.leftWeeks + 1, y: r.totalWeeks })} · ${mMoney1(r.weeklyCost)}/${t('semana')} · ${t('{n} invertidos', { n: mMoney1(r.paid) })}</span></div>`;
    }
    /* efecto real (doc 10: «descripción, requisitos, coste, duración,
       efecto real y contrapartidas»): la DESCRIPCIÓN del nodo es la
       narrativa honesta del efecto — la misma representación que el panel
       de despido de F2 y la pestaña Investigación, escrita en términos de
       juego y con la escalada cualitativa entre tiers — y aquí se completa
       con lo que solo este detalle puede computar: cuánto rinde con ESTE
       profesional. La fracción de la magnitud de catálogo realizada es
       STAFF.scaleOf (calidad en la característica de escalado +
       experiencia), nunca la magnitud cruda — un «0.85» sin consumidor no
       significa nada para el usuario y sería falsa precisión. Una línea
       por característica de escalado distinta del nodo (el catálogo actual
       siempre usa quality y una sola por nodo). Las contrapartidas viven
       abajo: la advertencia de la activa con lo invertido y la del grupo
       excluyente — son las únicas reales del sistema. */
    const fxAttrs = [];
    (n.effects || []).forEach(fx => {
      if (fx.scaling === 'quality' && fxAttrs.indexOf(fx.scalingAttr) < 0) fxAttrs.push(fx.scalingAttr);
    });
    /* El dato se muestra compacto y la explicación larga («escala con su
       X y su experiencia», «duración modulada por su afinidad») va en el
       tooltip — las frases completas ya traducidas, sin claves nuevas:
       una línea de píldoras en vez de tres líneas de prosa. */
    const fxHtml = window.STAFF && STAFF.scaleOf ? fxAttrs.map(sa => {
      const fx0 = n.effects.find(fx => fx.scalingAttr === sa);
      const pct = Math.round(STAFF.scaleOf(fx0, emp) * 100);
      const full = t('efecto real con este profesional: {pct}% — escala con su {attr} y su experiencia', { pct, attr: '@' + (EMP_ATTR_ES[sa] || sa) });
      return `<span class="emptree__stat emptree__stat--fx" data-tip="${esc(full)}">${t('efecto real')} ~${pct}%</span>`;
    }).join('') : '';
    const modTip = q && q.mod ? t('duración modulada por su afinidad con {attr}', { attr: '@' + (EMP_ATTR_ES[n.affinityAttr] || n.affinityAttr) }) : '';
    const quoteHtml = q ? `<span class="emptree__stat"${modTip ? ` data-tip="${esc(modTip)}"` : ''}>${t('{n} semanas', { n: q.weeks })} · ${mMoney1(q.weekly)}/${t('semana')} · ${mMoney1(q.total)} ${t('total')}${q.mod ? ` <b class="emptree__modv">${q.mod > 0 ? '−' : '+'}${Math.round(Math.abs(q.mod) * 100)}%</b>` : ''}</span>` : '';
    return `<div class="emptree__detail" data-node="${n.id}">
      <div class="emptree__dhead"><b>${esc(t(n.name))}</b>
        <span class="emptree__chip emptree__chip--branch">${branch ? esc(t(branch.name)) : ''}</span>
        <span class="emptree__chip emptree__chip--tier">${t(tierKey)}</span>
        <span class="emptree__chip emptree__chip--st emptree__chip--${st}">${t(stateLabel)}</span>
      </div>
      ${n.desc ? `<p class="emptree__desc">${esc(t(n.desc))}</p>` : ''}
      ${(fxHtml || quoteHtml) ? `<div class="emptree__stats">${fxHtml}${quoteHtml}</div>` : ''}
      ${reqsHtml}
      ${n.exclusiveGroup ? `<div class="emptree__warn">${t('al aprenderlo cierra las alternativas de su grupo excluyente')}</div>` : ''}
      ${accion}
    </div>`;
  }

  /* La pestaña completa: barra de filtros y zoom, leyenda honesta de
     aristas, lienzo con scroll/zoom interno y el detalle del seleccionado. */
  function empTreeTabHtml(roleId, emp) {
    if (!window.STAFF || !window.STAFFTREE) return '';
    const T = window.STAFFTREE;
    const lay = empTreeLayout(roleId);
    if (!lay) return `<div class="empinv__empty">${t('sin plan de formación en este puesto')}</div>`;
    const coef = L.econCoef ? L.econCoef() : 1;
    const z = empTreeZoomNow(lay.W);
    /* aristas: continuas para los requisitos all, discontinuas para las
       puertas any — la leyenda lo dice visible */
    const edges = [];
    Object.keys(lay.pos).forEach(nid => {
      const n = T.nodes[nid];
      const p2 = lay.pos[nid];
      const draw = (src, isAny) => {
        const p1 = lay.pos[src];
        if (!p1) return;
        const hot = empTreeSel && (empTreeSel === nid || empTreeSel === src);
        let d;
        if (Math.abs(p1.x - p2.x) < 1) {
          /* misma columna: el requisito entra por arriba */
          const cx = p1.x + lay.NW / 2;
          const y1 = p1.y + lay.NH, y2 = p2.y;
          const bend = Math.max(10, (y2 - y1) / 2);
          d = `M ${cx} ${y1} C ${cx} ${y1 + bend}, ${cx} ${y2 - bend}, ${cx} ${y2}`;
        } else {
          const goRight = p2.x > p1.x;
          const x1 = goRight ? p1.x + lay.NW : p1.x;
          const y1 = p1.y + lay.NH / 2;
          const x2 = goRight ? p2.x : p2.x + lay.NW;
          const y2 = p2.y + lay.NH / 2;
          const bend = Math.max(30, Math.abs(x2 - x1) / 2) * (goRight ? 1 : -1);
          d = `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
        }
        edges.push(`<path class="emptree__edge${isAny ? ' emptree__edge--any' : ''}${hot ? ' is-hot' : ''}" d="${d}"/>`);
      };
      ((n.requires && n.requires.all) || []).forEach(x => draw(x, false));
      ((n.requires && n.requires.any) || []).forEach(x => draw(x, true));
    });
    const lanesHtml = lay.lanes.map(lane =>
      `<i class="emptree__lanesep" style="left:${lane.x}px;top:${lane.y}px;width:${lay.NW}px;height:${lane.h}px"></i>
       <span class="emptree__lane" style="left:${lane.x + 12}px;top:${lane.y + 9}px;width:${lay.NW - 24}px">${esc(t(lane.name))}</span>`
    ).join('');
    const nodosHtml = Object.keys(lay.pos).map(nid => {
      const n = T.nodes[nid];
      const p = lay.pos[nid];
      const st = STAFF.stateOf(emp, nid);
      const match = empTreeMatch(st, n);
      const sel = empTreeSel === nid;
      const r = emp.research && emp.research.nodeId === nid ? emp.research : null;
      const pct = r ? Math.round((r.totalWeeks - r.leftWeeks) / r.totalWeeks * 100) : 0;
      const tip = st === 'blocked' ? empTreeNodeTip(emp, n) : '';
      const q = STAFF.researchQuote ? STAFF.researchQuote(emp, nid, coef) : null;
      const stateLabel = { acquired: 'aprendido', 'in-progress': 'en curso', available: 'disponible', blocked: 'bloqueado', excluded: 'excluido' }[st] || st;
      return `<button class="emptree__node emptree__node--${st}${match ? '' : ' is-dim'}${sel ? ' is-sel' : ''}" style="left:${p.x}px;top:${p.y}px;width:${lay.NW}px;height:${lay.NH}px"
        data-action="emp-tree-node" data-arg="${nid}"${tip ? ` data-tip="${esc(tip)}"` : ''} aria-pressed="${sel ? 'true' : 'false'}">
        <span class="emptree__ntop"><span class="emptree__nstate">${st === 'acquired' ? '✓ ' : ''}${t(stateLabel)}</span>${q && st !== 'acquired' ? `<span class="emptree__ncost">${t('{n} semanas', { n: q.weeks })} · ${mMoney1(q.total)}</span>` : ''}</span>
        <span class="emptree__nname">${esc(t(n.name))}</span>
        ${n.desc ? `<span class="emptree__ndesc">${esc(t(n.desc))}</span>` : ''}
        ${r ? `<span class="emptree__nprog"><i style="width:${pct}%"></i></span>` : ''}
      </button>`;
    }).join('');
    const chips = EMP_TREE_FILTER_KEYS.map(f =>
      `<button class="emptree__fchip${empTreeFilter === f ? ' is-on' : ''}" data-action="emp-tree-filter" data-arg="${f}" aria-pressed="${empTreeFilter === f}">${t(f)}</button>`
    ).join('');
    return `<div class="emptree" data-role="${roleId}">
      <div class="emptree__bar">
        <div class="emptree__filters" role="group" aria-label="${esc(t('resaltar por estado'))}">${chips}</div>
        <div class="emptree__zoom">
          <button class="emptree__zbtn" data-action="emp-tree-zoom" data-arg="out" data-tip="${esc(t('Alejar'))}" aria-label="${esc(t('Alejar'))}">−</button>
          <span class="emptree__zval">${Math.round(z * 100)}%</span>
          <button class="emptree__zbtn" data-action="emp-tree-zoom" data-arg="in" data-tip="${esc(t('Acercar'))}" aria-label="${esc(t('Acercar'))}">+</button>
          <button class="emptree__zbtn emptree__zbtn--fit" data-action="emp-tree-zoom" data-arg="fit" data-tip="${esc(t('Ajustar al ancho'))}" aria-label="${esc(t('Ajustar al ancho'))}">⇤⇥</button>
        </div>
      </div>
      <div class="emptree__legend"><i class="emptree__sample"></i> ${t('requisito obligatorio')} · <i class="emptree__sample emptree__sample--any"></i> ${t('una de varias vías')}</div>
      <div class="emptree__viewport" role="region" aria-label="${esc(t('Diagrama del árbol de aprendizajes'))}" data-zoom="${z}">
        <div class="emptree__sizer" style="width:${Math.ceil(lay.W * z)}px;height:${Math.ceil(lay.H * z)}px">
          <div class="emptree__canvas" style="width:${lay.W}px;height:${lay.H}px;transform:scale(${z})">
            <svg class="emptree__edges" width="${lay.W}" height="${lay.H}" aria-hidden="true">${edges.join('')}</svg>
            ${lanesHtml}
            ${nodosHtml}
          </div>
        </div>
      </div>
      ${empTreeDetailHtml(roleId, emp, coef)}
    </div>`;
  }

  /* Interacción del visor: seleccionar un nodo, filtrar o hacer zoom son
     gestos de VISTA que no tocan el modelo — el repintado es LIGERO: se
     reconstruye solo el subárbol .emptree (nada de refresh() global, que
     era el parpadeo de página entera que se notaba al pulsar nodos). El
     scroll interno del viewport se conserva a mano; en el zoom se escala
     por el ratio para que el punto del lienzo siga siendo el mismo. Si el
     árbol no está montado se cae al repintado completo de siempre. */
  function empTreeRepaint(ratio) {
    const host = document.querySelector('.emptree');
    const roleId = host && host.getAttribute('data-role');
    const emp = roleId && S() && S().staff2 ? S().staff2[roleId] : null;
    const vp = host ? host.querySelector('.emptree__viewport') : null;
    const sx = vp ? vp.scrollLeft : 0, sy = vp ? vp.scrollTop : 0;
    if (host && emp) host.outerHTML = empTreeTabHtml(roleId, emp);
    else { refresh(); swapAnim(); }
    const vp2 = document.querySelector('.emptree__viewport');
    if (vp2) { vp2.scrollLeft = sx * (ratio || 1); vp2.scrollTop = sy * (ratio || 1); }
  }
  /* Paso de zoom compartido por botones y ctrl+rueda: parte del zoom
     efectivamente visible (empTreeFitZ cuando el modo es auto), en
     pasos discretos de ±20% acotados — nunca tan pequeño que el texto
     sea ilegible ni tan grande que el lienzo sea ingobernable. fit
     devuelve el modo auto (0). */
  function empTreeZoomStep(dir) {
    const cur = empTreeZoom || empTreeFitZ || 1;
    let z = empTreeZoom;
    if (dir === 'in') z = Math.min(2, Math.round(cur * 1.2 * 100) / 100);
    else if (dir === 'out') z = Math.max(0.4, Math.round(cur / 1.2 * 100) / 100);
    else if (dir === 'fit') z = 0;
    const next = z || empTreeFitZ || 1;
    if (z === empTreeZoom) return;
    empTreeZoom = z;
    Sound.click();
    empTreeRepaint(next / cur);
  }

  /* ————— F4.3 · las cuatro pestañas restantes —————
     Rasgos y talento y Sinergias viven en ESTADO HONESTO DOCUMENTADO: la
     mecánica que el diseño les reserva no existe en el motor y la pestaña
     lo dice sin fingirla ni decorarla — pero muestran todo lo que SÍ es
     verdad hoy. Historial lee la cronología real de emp.history (los
     eventos que el motor apunta de verdad: investigaciones y, desde esta
     tanda, fichajes y renovaciones — nunca eventos inventados). Contrato
     es la lectura contractual viva; las acciones del ciclo de vida NO se
     trasplantan ni se duplican: siguen al pie de la ficha con su armado
     explicado (la decisión de F4.1 se mantiene — una sola superficie de
     confirmación, la pestaña informa la decisión y lo dice). */

  /* RASGOS Y TALENTO: lo que el profesional trajo de nacimiento y lo que
     el juego usa de verdad. Sin puntuación universal de talento (doc 10
     explícito: los empleados no se comparan como una única cifra).
     · Especialidad de origen con su efecto (spec y spec2 si la hubiera —
       la secundaria solo existe en legados).
     · El talento innato por característica: valor actual, techo (pot —
       hasta dónde madura con la progresión semanal) y la AFINIDAD real
       del motor — STAFF.affinityMod exportado en esta tanda, la misma
       modulación ±25% de semanas que researchQuote aplica a los
       aprendizajes afines a esa característica, jamás una copia del
       cálculo. El signo se muestra como variación de semanas: −12% es
       más rápido, +8% más lento.
     · Las universales con consumidor real: experiencia (calidad de
       aplicación de los aprendizajes vía scaling y valoración) y
       profesionalidad (valoración). Liderazgo y lealtad NO se muestran:
       se generan en el alta pero ninguna mecánica los consume — un
       número sin efecto sería decoración que finge mecánica.
     · El cierre honesto: los rasgos de personalidad nombrados del
       diseño (doc 02) no existen hoy como mecánica. */
  function empRasgosTabHtml(roleId, emp) {
    const def = window.STAFFDEF ? STAFFDEF.ROLES[roleId] : null;
    if (!def || !window.STAFF) return '';
    const spec = def.specs[emp.spec];
    const spec2 = emp.spec2 && def.specs[emp.spec2] ? def.specs[emp.spec2] : null;
    const rows = Object.entries(emp.attrs).sort((a, b) => b[1].pot - a[1].pot).map(([k, a]) => {
      const mod = STAFF.affinityMod ? STAFF.affinityMod(emp, { affinityAttr: k }) : 0;
      const pct = Math.round(mod * 100);
      /* el mod del motor descuenta semanas (weeks = base · (1 − mod)):
         positivo es investigación más rápida y se lee «−N%», negativo es
         más lenta y se lee «+N%» — variación de semanas, no de calidad */
      const modTxt = pct === 0 ? '±0%' : (pct > 0 ? '−' : '+') + Math.abs(pct) + '%';
      return `<div class="emprt__row">
        <span class="emprt__attr">${esc(empAttrName(k))}</span>
        <span class="emprt__nums"><b>${Math.round(a.v)}</b><small>/${a.pot}</small></span>
        <span class="emprt__mod${pct > 0 ? ' emprt__mod--fast' : pct < 0 ? ' emprt__mod--slow' : ''}">${modTxt}</span>
      </div>`;
    }).join('');
    const u = emp.univ || {};
    return `<div class="emprt">
      ${spec ? `<div class="emprt__spec"><span class="emprt__specTag">${t('Especialidad de origen')}</span><b>${esc(t(spec.name))}</b> — ${esc(t(spec.desc))}${spec2 ? `<br><b>${esc(t(spec2.name))}</b> — ${esc(t(spec2.desc))}` : ''}</div>` : ''}
      <div class="emprt__head"><span>${t('característica')}</span><span>${t('valor · techo')}</span><span>${t('afinidad')}</span></div>
      ${rows}
      <p class="emprt__note">${t('El techo marca hasta dónde madura cada característica; la afinidad modula las semanas de las investigaciones afines (±25% como máximo).')}</p>
      <div class="emprt__univ">
        <span class="emprt__urow"><b>${t('Experiencia')}</b> ${Math.round(u.experiencia || 0)}</span>
        <span class="emprt__urow"><b>${t('Profesionalidad')}</b> ${Math.round(u.profesionalidad || 0)}</span>
      </div>
      <p class="emprt__note">${t('La experiencia mejora la calidad de aplicación de sus aprendizajes; ambas alimentan su valoración profesional.')}</p>
      <p class="emprt__honest">${t('Los rasgos de personalidad nombrados del diseño —aprendiz veloz, innovador, meticuloso— no existen hoy como mecánica: ningún profesional tiene rasgos con efectos propios más allá de lo que muestra esta ficha.')}</p>
    </div>`;
  }

  /* SINERGIAS: estado honesto vacío documentado (doc 04 — la mecánica no
     existe en el motor: nada la computa, nada la aplica y aquí no se
     simula). La única cifra viva es la verdad del catálogo: cuántas
     combinaciones sinérgicas declara hoy (ninguna — el campo synergyWith
     del esquema está vacío en todos los nodos). Cuando la mecánica llegue,
     la regla del doc 04 manda la superficie: explicar qué combinación la
     activa y qué efecto aporta. */
  function empSinergiasTabHtml(roleId, emp) {
    const ncomb = window.STAFFTREE
      ? Object.values(STAFFTREE.nodes).filter(n => (n.synergyWith || []).length).length : 0;
    return `<div class="empsy">
      <p class="empsy__truth">${t('La mecánica de sinergias no existe todavía en el juego: ningún efecto combinado se produce — ni dentro del aprendizaje de un profesional ni entre compañeros — y esta pestaña no simula ninguno.')}</p>
      <p class="empsy__truth">${ncomb === 0
        ? t('El catálogo de aprendizajes no declara hoy ninguna combinación sinérgica.')
        : t('El catálogo declara {n} combinaciones sinérgicas, pero ninguna mecánica las activa todavía.', { n: ncomb })}</p>
      <p class="empsy__future">${t('Cuando la mecánica exista, esta pestaña explicará qué combinación activa cada sinergia y qué efecto aporta — el diseño las recoge dentro del propio aprendizaje y entre profesionales.')}</p>
    </div>`;
  }

  /* HISTORIAL: la cronología real del profesional desde emp.history,
     reciente primero. Cada entrada se renderiza desde sus campos
     estructurados (tipo, nodo, importe, fecha) con plantillas i18n — los
     detail en español horneado que la migración guarda en saves antiguos
     NO se leen como texto: son dato interno del motor. Tipos vivos:
     fichaje/renovacion (fechados en esta tanda — la automática del verano
     lleva ev null honesto: «entre temporadas»), investigacion-iniciada/
     cancelada/aprendizaje del motor de investigación, y los de la
     migración de legados (fichaje-legado/migracion/migrado-nivel/
     investigacion-migrada) que los saves traducidos traen. El tipo
     desconocido se muestra crudo, nunca inventado. La cancelación distingue
     la voluntaria (lo invertido se pierde) de la extinción por catálogo
     (el club devuelve lo pagado) por la presencia del detail — es la
     asimetría de diseño de F1.4/F1.5. */
  function empHistWhen(h) {
    if (typeof h.ev !== 'number') return h.type === 'renovacion' ? t('entre temporadas') : '';
    const e = L.eventAt(h.ev);
    if (!e) return '';
    const fecha = I.dateLong(e.date);
    return e.comp === 'liga' ? esc(t('Jornada {n}', { n: e.round + 1 })) + ' · ' + fecha : fecha;
  }
  function empHistLine(h) {
    const T = window.STAFFTREE;
    /* el nodo vivo se interpola con '@' para que flexione en el idioma;
       el id muerto de un save viejo se muestra crudo como texto plano —
       prefijarlo con '@' lo anotaría como deuda i18n fantasma */
    const node = h.nodeId ? (T && T.nodes[h.nodeId] ? '@' + T.nodes[h.nodeId].name : h.nodeId) : '';
    switch (h.type) {
      case 'fichaje': return t('Fichaje por el club · {n} temporadas de contrato', { n: h.years });
      case 'fichaje-legado': return t('Fichaje anterior al registro del club');
      case 'renovacion': return h.auto
        ? t('Renovación automática al expirar el contrato · {n} temporadas', { n: h.years })
        : t('Renovación de contrato · {n} temporadas más', { n: h.years });
      case 'aprendizaje': return t('Completó la investigación «{node}»', { node });
      case 'investigacion-iniciada': return t('Empezó a investigar «{node}»', { node });
      case 'investigacion-cancelada':
        if (h.detail) return t('La investigación «{node}» se canceló al desaparecer del catálogo — el club devolvió los {n} invertidos', { node, n: mMoney1(h.amount || 0) });
        return h.amount > 0
          ? t('Abandonó la investigación «{node}» — los {n} invertidos no se recuperaron', { node, n: mMoney1(h.amount) })
          : t('Abandonó la investigación «{node}» antes de la primera cuota', { node });
      case 'investigacion-migrada': return t('La investigación en curso se recondujo a «{node}» al actualizarse el catálogo', { node });
      case 'migrado-nivel': return t('Su experiencia anterior quedó reconocida en «{node}»', { node });
      case 'migracion': return t('Su experiencia anterior quedó reconocida en el sistema de aprendizaje');
      /* F2-3 — carrera de empleados: la mejora por hacer (logro), la
         demanda de subida, la promesa, la oferta de fuera y la marcha.
         Todos llevan sus campos estructurados (club, cifras) para que la
         línea flexione por idioma como el resto del historial. */
      case 'logro':
        if (h.k === 'titulo') return t('Logró el título de {comp} con el club', { comp: h.params && h.params.comp });
        if (h.k === 'canterano') return t('Vio debutar en el primer equipo a {p}', { p: h.params && h.params.p });
        if (h.k === 'informe') return t('Su informe de {p} resultó certero: el fichaje cuajó', { p: h.params && h.params.p });
        return t('Logro deportivo');
      case 'subida': return t('Renovó con la mejora pedida · {n} al año por {y} temporadas más', { n: mMoney1(h.salary || 0), y: h.years });
      case 'promesa': return t('El club le prometió revisar su contrato');
      case 'promesa-cumplida': return t('La promesa de revisión se cumplió con la firma');
      case 'promesa-incumplida': return t('La promesa de revisión venció sin cumplirse');
      case 'oferta': return t('Recibió una oferta del {club} · {n} al año', { club: h.club, n: mMoney1(h.offer || 0) });
      case 'oferta-rechazada': return t('Rechazó la oferta del {club}', { club: h.club });
      case 'retenida': return t('Aceptó la contraoferta y se quedó · {n} al año', { n: mMoney1(h.salary || 0) });
      case 'retencion-fallida': return t('Rechazó la contraoferta del club: la marcha siguió en pie');
      case 'marcha': return h.club
        ? t('Dejó el club para unirse al {club}', { club: h.club })
        : t('Dejó su puesto en el club');
      default: return h.type;
    }
  }
  function empHistorialTabHtml(roleId, emp) {
    const hist = (emp.history || []).slice();
    if (!hist.length) {
      return `<div class="empinv__empty">${t('Sin eventos registrados todavía — el historial se llena con lo que ocurre de verdad: fichajes, investigaciones y renovaciones.')}</div>`;
    }
    return `<div class="emph">${hist.reverse().map(h => {
      const when = empHistWhen(h);
      return `<div class="emph__row emph__row--${h.type}">
        ${when ? `<span class="emph__when">${when}</span>` : ''}
        <span class="emph__txt">${esc(empHistLine(h))}</span>
      </div>`;
    }).join('')}</div>`;
  }

  /* CONTRATO: la verdad contractual viva en lectura — nada de esto es
     copia de la lógica: sueldo y años del propio empleado, indemnización
     de STAFF.severance (el mismo cálculo que cobra el despido), términos
     de renovación de L.staffRenewalInfo (la misma tirada determinista que
     firma el botón) y la política de expiración de STAFF.seasonPass (el
     club renueva solo salvo «no renovar»). Las acciones NO viven aquí:
     renovar/despedir siguen al pie de la ficha con su armado explicado
     — la pestaña lo dice para que la lectura y la decisión queden
     conectadas sin duplicar superficies de confirmación. */
  function empContratoTabHtml(roleId, emp) {
    if (!window.STAFF) return '';
    const sev = STAFF.severance(emp);
    const rinfo = L.staffRenewalInfo ? L.staffRenewalInfo(roleId) : null;
    const yearsLeft = emp.retireAt - emp.age;
    const moneyDelta = n => (n >= 0 ? '+' : '-') + mMoney1(Math.abs(n));
    const fila = (k, v) => `<div class="empct__row"><span>${k}</span><b>${v}</b></div>`;
    let renovar = '';
    if (rinfo && rinfo.lastYear && rinfo.renewable) {
      /* los términos deterministas siempre se leen — son los que firmaría
         el botón — y si la decisión de no renovar está marcada se nombra
         la verdad completa: se marcha libre salvo que se firme. F2-3:
         con demanda viva la cifra que se lee ES la pedida (la firma la
         honra — staffRenewalInfo ya la mezcla). */
      renovar = fila(t('Renovación'), `${rinfo.years} ${t('años')} · ${mMoney1(rinfo.salary)}/${t('año')} (${moneyDelta(rinfo.delta)}/${t('año')})`)
        + (rinfo.demand ? `<div class="empct__row empct__row--note"><span>${t('La cifra honra su demanda de subida — firmar cierra la negociación.')}</span></div>` : '')
        + (rinfo.noRenew ? `<div class="empct__row empct__row--warn"><span>${t('se marchará libre al terminar contrato')}</span></div>
          <div class="empct__row empct__row--note"><span>${t('Tenías marcada la decisión de no renovar: firmar la deshace.')}</span></div>` : '');
    } else {
      renovar = `<div class="empct__row empct__row--note"><span>${t('La renovación se negocia en su último año de contrato.')}</span></div>`;
    }
    /* F2-3 — carrera visible también en el contrato: la promesa viva
       con su plazo, la marcha anunciada con su ventana y la marca de
       intocable. La estimación del financiero (retener vs reemplazar)
       solo existe con empleado medio/alto en ese puesto — staffRetainCost
       devuelve null sin él y la fila simplemente no aparece. */
    let carrera = '';
    if (emp.promise) {
      const w = Math.max(0, emp.promise.until - ((S().results || []).length));
      carrera += `<div class="empct__row empct__row--note"><span>${t('Promesa de revisión pendiente: vence en {n} jornadas.', { n: w })}</span></div>`;
    }
    if (emp.exitPending) {
      const w = Math.max(0, emp.exitPending.until - ((S().results || []).length));
      carrera += `<div class="empct__row empct__row--warn"><span>${emp.exitPending.club
        ? t('Marcha cerrada al {club} — te quedan {n} jornadas para intentar retenerlo.', { club: emp.exitPending.club, n: w })
        : t('Marcha anunciada — te quedan {n} jornadas para intentar retenerlo.', { n: w })}</span></div>`;
    }
    if (emp.untouchable) carrera += `<div class="empct__row"><span>${t('Declarado intocable')}</span><b>${t('sin ofertas de fuera')}</b></div>`;
    if (L.staffRetainCost) {
      const est = L.staffRetainCost(roleId);
      if (est) carrera += fila(t('Estimación del financiero'), t('retener {r} vs reemplazar {x}', { r: mMoney1(est.retain), x: mMoney1(est.replace) }));
    }
    return `<div class="empct">
      ${fila(t('Sueldo'), `${mMoney1(emp.salary)}/${t('año')}`)}
      ${fila(t('contrato'), `${emp.contractYears} ${t('años')}`)}
      ${fila(t('Coste de despido hoy'), mMoney1(sev))}
      <div class="empct__row empct__row--note"><span>${t('Media temporada de sueldo por temporada restante, con un mínimo de media.')}</span></div>
      ${carrera}
      ${renovar}
      <div class="empct__row empct__row--note"><span>${t('Al expirar el contrato el club renueva automáticamente por dos o tres temporadas, salvo decisión de no renovar.')}</span></div>
      ${fila(t('Jubilación prevista'), t('en {n} temporadas · a los {age} años', { n: yearsLeft, age: emp.retireAt }))}
      <p class="empct__foot">${t('Las decisiones —renovar, despedir— se toman al pie de esta ficha, siempre con su explicación previa antes de confirmar.')}</p>
    </div>`;
  }

  /* Los puestos de la rejilla en su orden determinista documentado:
     núcleo GAME_ROLES en orden de catálogo, luego los open por
     departamento (A→H) conservando el orden de declaración en staffdef
     dentro de cada departamento. */
  function empGridSlots() {
    const ROLES = window.STAFFDEF ? STAFFDEF.ROLES : {};
    const slots = (window.STAFFDEF && STAFFDEF.GAME_ROLES ? STAFFDEF.GAME_ROLES : []).slice();
    Object.entries(ROLES).filter(([, def]) => def.open)
      .sort((a, b) => (a[1].dept < b[1].dept ? -1 : a[1].dept > b[1].dept ? 1 : 0))
      .forEach(([id]) => slots.push(id));
    return slots;
  }

  /* Armado de doble activación con panel de la verdad (F2): el primer
     clic desarma la familia fire/renew/hire (solo una decisión de
     personal armada a la vez), oculta los paneles abiertos, convierte el
     botón en su confirmación y despliega la explicación dentro de la
     tarjeta — el panel vive en el .empcf de la tarjeta/candidato/ficha
     del propio botón, nunca en otra superficie. Devuelve siempre true:
     aunque el panel no existiera en la superficie, el armado textual del
     botón sigue exigiendo el segundo clic. */
  function empArmExplain(el, html, armText) {
    document.querySelectorAll('[data-action="fire-staff"].is-armed, [data-action="renew-staff"].is-armed, [data-action="hire-staff"].is-armed').forEach(b => {
      b.classList.remove('is-armed');
      if (b.dataset.label) { b.textContent = b.dataset.label; delete b.dataset.label; }
    });
    document.querySelectorAll('.empcf').forEach(b => { b.hidden = true; b.replaceChildren(); });
    if (!el.dataset.label) el.dataset.label = el.textContent;
    el.classList.add('is-armed');
    el.textContent = armText;
    const scope = el.closest('.empcard') || el.closest('.empcand') || el.closest('.emp') || el.closest('.empcmp') || null;
    const box = scope ? scope.querySelector('.empcf') : null;
    if (box) { box.innerHTML = html; box.hidden = false; }
    return true;
  }

  /* Confirmación bloqueante por modal para las decisiones destructivas
     del personal (despido y cancelación de investigación con progreso):
     sustituye al armado de doble clic — un diálogo pregunta con la misma
     verdad (las filas .empcf__row del panel armado, sin duplicar la
     lógica) y los botones Cancelar / confirmar resuelven. Vive en una
     capa fija sobre el modal abierto; Esc o clic en el fondo solo
     cierran la pregunta, nunca la ficha de debajo. */
  let appConfirmCb = null;
  function closeAppConfirm() {
    document.querySelectorAll('.appcf').forEach(x => x.remove());
    appConfirmCb = null;
  }
  function askAppConfirm(title, bodyHtml, yesLabel, cb) {
    closeAppConfirm();
    const el = document.createElement('div');
    el.className = 'appcf';
    el.innerHTML = `<div class="appcf__card" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="appcf__title">${esc(title)}</div>
      <div class="appcf__body">${bodyHtml}</div>
      <div class="appcf__btns">
        <button class="btn btn--ghost" data-appcf="no">${t('Volver')}</button>
        <button class="btn btn--danger" data-appcf="yes">${esc(yesLabel)}</button>
      </div>
    </div>`;
    appConfirmCb = cb || null;
    el.querySelector('[data-appcf="no"]').addEventListener('click', () => { Sound.click(); closeAppConfirm(); });
    el.querySelector('[data-appcf="yes"]').addEventListener('click', () => { const cb2 = appConfirmCb; closeAppConfirm(); if (cb2) cb2(); });
    el.addEventListener('click', e => { if (e.target === el) closeAppConfirm(); });
    document.body.appendChild(el);
    Sound.click();
    const no = el.querySelector('[data-appcf="no"]');
    if (no) no.focus({ preventScroll: true });
  }

  /* La verdad ANTES de despedir (prueba 13 del doc 12, deuda saldada en
     F2): coste de la indemnización, los efectos reales que dejan de
     rendir en el club y la investigación en curso que muere con lo
     invertido — sin reembolso jamás (contrato de F1.5). Los efectos se
     nombran por trazabilidad real (STAFF.effectsTrace): solo se lista lo
     que desaparece del club con su salida — el efecto que otro
     profesional también aporta NO se pierde y no se nombra —, con la
     descripción honesta de cada nodo, nunca texto genérico inventado.
     Las sinergias no se mencionan: no existen hasta F7 (omitido
     deliberadamente, no simulado). */
  function empFireExplainHtml(roleId) {
    const s = S();
    const emp = s.staff2 && s.staff2[roleId];
    if (!emp || !window.STAFF) return '';
    const sev = STAFF.severance(emp);
    let html = `<div class="empcf__row"><span>${t('Indemnización')}</span><b>${mMoney(sev)}</b></div>`;
    const perdidas = [];
    if (window.STAFFTREE) {
      const T = window.STAFFTREE;
      const trace = STAFF.effectsTrace(s.staff2);
      const muere = fx => {
        const lista = trace[fx] || [];
        return lista.length === 1 && lista[0].emp === emp.id;
      };
      (emp.knowledge || []).forEach(nid => {
        const n = T.nodes[nid];
        if (!n) return;
        if ((n.effects || []).some(fx => muere(fx.key))) perdidas.push({ name: t(n.name), desc: n.desc ? t(n.desc) : '' });
      });
    }
    if (perdidas.length) {
      html += `<div class="empcf__row empcf__row--fx"><span>${t('Dejan de rendir en el club')}</span></div>`
        + perdidas.map(p => `<div class="empcf__fx"><b>${esc(p.name)}</b>${p.desc ? `<small>${esc(p.desc)}</small>` : ''}</div>`).join('');
    } else {
      html += `<div class="empcf__row"><span>${t('Sin efectos activos que perder')}</span></div>`;
    }
    const r = emp.research;
    if (r && window.STAFFTREE && STAFFTREE.nodes[r.nodeId]) {
      const nname = t(STAFFTREE.nodes[r.nodeId].name);
      html += `<div class="empcf__row empcf__row--warn"><span>${r.paid > 0
        ? t('Tiene una investigación en curso («{node}») que morirá con su salida: los {n} invertidos no se recuperan.', { node: nname, n: mMoney1(r.paid) })
        : t('Tiene una investigación en curso («{node}») que morirá con su salida; aún no se había invertido en ella.', { node: nname })}</span></div>`;
    }
    return html;
  }

  /* La verdad ANTES de renovar: duración determinista (la misma tirada
     que firmará — renewalYears compartido con la automática del verano)
     y sueldo revaluado al nivel presente con su delta. */
  function empRenewExplainHtml(roleId) {
    const rinfo = L.staffRenewalInfo ? L.staffRenewalInfo(roleId) : null;
    if (!rinfo || !rinfo.renewable) return '';
    const moneyDelta = n => (n >= 0 ? '+' : '-') + mMoney1(Math.abs(n));
    return `<div class="empcf__row"><span>${t('Duración')}</span><b>${rinfo.years} ${t('años')}</b></div>
      <div class="empcf__row"><span>${t('Sueldo nuevo')}</span><b>${mMoney1(rinfo.salary)}/${t('año')} (${moneyDelta(rinfo.delta)}/${t('año')})</b></div>
      ${rinfo.noRenew ? `<div class="empcf__row empcf__row--warn"><span>${t('Tenías marcada la decisión de no renovar: firmar la deshace.')}</span></div>` : ''}`;
  }

  /* La verdad ANTES de contratar (doc 10 «Confirmaciones»): coste total
     — la firma de media año ahora y el sueldo por temporada —, la duración
     del contrato y los efectos que se ganan, que son los del ancla de su
     oficio (su especialidad de nacimiento se convierte en nodo al
     fichar — la misma verdad que rinde en el motor). */
  function empHireExplainHtml(roleId, idx) {
    const cands = L.staffMarket(roleId);
    const c = cands && cands[idx];
    if (!c || !window.STAFFDEF) return '';
    const def = STAFFDEF.ROLES[roleId];
    const spec = def && def.specs[c.spec];
    const costeFirma = Math.round(c.salary * 0.5 * 10) / 10;
    return `<div class="empcf__row"><span>${t('Coste de la firma')}</span><b>${mMoney(costeFirma)}</b></div>
      <div class="empcf__row"><span>${t('Sueldo')}</span><b>${mMoney(c.salary)}/${t('año')} · 3 ${t('temporadas')}</b></div>
      ${spec ? `<div class="empcf__row empcf__row--fx"><span>${t('Su especialidad ya rinde al fichar')}</span></div>
        <div class="empcf__fx"><b>${esc(t(spec.name))}</b><small>${esc(t(spec.desc))}</small></div>` : ''}`;
  }

  /* ————— F4.4 · el comparador titular↔candidato del mismo puesto —————
     La superficie de comparación del doc 10 («Comparación de candidatos»):
     dimensiones homogéneas lado a lado, JAMÁS puntuación total — el
     «Nivel X/10» no aparece aquí aunque las tarjetas lo sigan mostrando
     como valoración: comparar es mirar las dimensiones, no una cifra
     universal (doc 02/10 explícito). La verdad es homogénea en los dos
     lados porque el candidato del mercado ES un empleado completo del
     mismo modelo (genEmployee): mismas características con techo, misma
     especialidad de origen, mismo árbol por delante — no existe versión
     empobrecida. Toda cifra nace de los mismos helpers del motor que
     usan las pestañas de la ficha (affinityMod, severance, el catálogo
     STAFFTREE): misma verdad en varias columnas, nunca lógica duplicada.
     Dimensiones: especialidad de origen con su efecto; características
     del oficio en el orden declarado del rol — homogéneo entre columnas,
     porque el orden por techo de Rasgos es propio de cada profesional y
     aquí rompería la lectura cruzada — con valor·techo y la afinidad
     real en variación de semanas; las universales con consumidor
     (experiencia/profesionalidad — liderazgo/lealtad fuera, coherente
     con la pestaña Rasgos); ramas útiles — una fila por rama del
     catálogo del rol con los aprendizajes adquiridos sobre los
     investigables, verdad del knowledge contra el catálogo: el candidato
     llega con 0 en todo porque su ancla de oficio no es formación (la
     verdad del alta de seedBirthTree hecha visible, y la del doc 02: lo
     aprendido no se transfiere al sustituto) —; conocimientos que faltan
     contra el catálogo real del oficio; jubilación prevista; sueldo;
     coste de la firma y, en puesto ocupado, el coste total del cambio
     (firma + indemnización del titular). Encaje con el club y sinergias
     con la plantilla técnica se nombran en el pie honesto: no existen
     hoy como mecánica y aquí no se simulan — la comparación se decide
     en las dimensiones visibles. */
  function empComparatorHtml(roleId, titular, cands, conAccion) {
    const s = S();
    const def = STAFFDEF.ROLES[roleId];
    const T = window.STAFFTREE;
    const cols = [];
    if (titular) cols.push({ emp: titular, titular: true, idx: -1 });
    (cands || []).forEach((c, i) => cols.push({ emp: c, titular: false, idx: i }));
    /* cobertura de ramas contra el catálogo real del oficio: una entrada
       por rama con sus nodos investigables (los compat del oficio no son
       formación — mismo criterio que la ficha y la rejilla) */
    const branchRows = [];
    let invTotal = 0;
    if (T && T.roles[roleId]) {
      T.roles[roleId].branches.forEach(bid => {
        const b = T.branches[bid];
        if (!b) return;
        const inv = b.nodes.filter(nid => T.nodes[nid] && !T.nodes[nid].legacy);
        branchRows.push({ name: b.name, nodes: inv });
        invTotal += inv.length;
      });
    }
    const covered = (emp, nodes) => (emp.knowledge || []).filter(nid => nodes.indexOf(nid) >= 0).length;
    const coveredTotal = emp => branchRows.reduce((n, br) => n + covered(emp, br.nodes), 0);
    const affOf = (emp, k) => {
      const mod = window.STAFF && STAFF.affinityMod ? STAFF.affinityMod(emp, { affinityAttr: k }) : 0;
      const pct = Math.round(mod * 100);
      return { txt: pct === 0 ? '±0%' : (pct > 0 ? '−' : '+') + Math.abs(pct) + '%',
        cls: pct > 0 ? ' empcmp__aff--fast' : pct < 0 ? ' empcmp__aff--slow' : '' };
    };
    const sev = titular && window.STAFF ? STAFF.severance(titular) : 0;
    const firma = emp => Math.round(emp.salary * 0.5 * 10) / 10;
    const row = (label, cells, cls) => `<tr${cls ? ' class="' + cls + '"' : ''}><th scope="row">${label}</th>${cells.join('')}</tr>`;
    const headCells = cols.map(c => {
      const cara = c.emp.look ? `<span class="empcmp__avatar">${G.portrait({ look: c.emp.look, photo: staffPhotoFor(c.emp, roleId) })}</span>` : '';
      const marca = c.titular ? `<span class="empcmp__tag empcmp__tag--titular">${t('En el puesto')}</span>`
        : c.emp.tag === 'elite' ? `<span class="empcmp__tag empcmp__tag--elite">${t('Élite')}</span>` : '';
      return `<th scope="col" class="empcmp__pro" data-idx="${c.idx}">${cara}<span class="empcmp__id"><b>${esc(c.emp.name)}</b><small>${c.emp.age} ${t('años')}</small>${marca}</span></th>`;
    }).join('');
    const rows = [];
    rows.push(row(t('Especialidad de origen'), cols.map(c => {
      const sp = def.specs[c.emp.spec];
      const sp2 = c.emp.spec2 && def.specs[c.emp.spec2] ? def.specs[c.emp.spec2] : null;
      return `<td class="empcmp__spec">${sp ? `<b>${esc(t(sp.name))}</b><small>${esc(t(sp.desc))}</small>` : '—'}${sp2 ? `<b>${esc(t(sp2.name))}</b><small>${esc(t(sp2.desc))}</small>` : ''}</td>`;
    }), 'empcmp__r--spec'));
    (def.attrs || []).forEach(k => {
      rows.push(row(esc(empAttrName(k)), cols.map(c => {
        const a = c.emp.attrs[k];
        if (!a) return '<td>—</td>';
        const af = affOf(c.emp, k);
        return `<td class="empcmp__attr"><b>${Math.round(a.v)}</b><small>/${a.pot}</small> <span class="empcmp__aff${af.cls}">${af.txt}</span></td>`;
      }), 'empcmp__r--attr'));
    });
    rows.push(row(t('Experiencia'), cols.map(c => `<td>${Math.round((c.emp.univ || {}).experiencia || 0)}</td>`)));
    rows.push(row(t('Profesionalidad'), cols.map(c => `<td>${Math.round((c.emp.univ || {}).profesionalidad || 0)}</td>`)));
    branchRows.forEach(br => {
      rows.push(row(esc(t(br.name)), cols.map(c => `<td>${covered(c.emp, br.nodes)}/${br.nodes.length}</td>`), 'empcmp__r--branch'));
    });
    if (invTotal > 0) {
      rows.push(row(t('Conocimientos que faltan'), cols.map(c => `<td>${invTotal - coveredTotal(c.emp)}/${invTotal}</td>`)));
    }
    rows.push(row(t('Jubilación prevista'), cols.map(c => `<td>${t('a los {age} años', { age: c.emp.retireAt })}</td>`)));
    rows.push(row(t('Sueldo'), cols.map(c => `<td>${mMoney1(c.emp.salary)}/${t('año')}</td>`)));
    rows.push(row(t('Coste de la firma'), cols.map(c => `<td>${c.titular ? '—' : mMoney1(firma(c.emp))}</td>`)));
    if (titular) {
      rows.push(row(t('Coste total del cambio'), cols.map(c => `<td>${c.titular ? '—' : mMoney1(Math.round((firma(c.emp) + sev) * 10) / 10)}</td>`), 'empcmp__r--total'));
    }
    const acciones = conAccion ? `<tr class="empcmp__actions"><th scope="row"></th>${cols.map(c => {
      if (c.titular) return '<td></td>';
      const coste = firma(c.emp);
      return `<td><button class="btn" data-action="hire-staff" data-arg="${roleId}:${c.idx}" ${coste > s.money ? 'disabled' : ''}>${t('Fichar')} · ${mMoney1(coste)}</button></td>`;
    }).join('')}</tr>` : '';
    return `<div class="empcmp">
      <table class="empcmp__tbl">
        <thead><tr><th scope="col" class="empcmp__dim"></th>${headCells}</tr></thead>
        <tbody>${rows.join('')}${acciones}</tbody>
      </table>
      <div class="empcf" data-cfbox hidden></div>
      <p class="empcmp__honest">${t('El encaje con el club y las sinergias con la plantilla técnica no existen hoy como mecánica: la comparación se decide en las dimensiones visibles.')}</p>
    </div>`;
  }

  /* ---------- F-19 · mapa-filtro del mercado (spec mapa-componente) ----------
     El worldmap compartido se embebe en la pestaña Entradas de Fichar:
     los países iluminados son los que aportan jugadores a la agenda VIVA
     (visibleTransfers — lo que el ojeador revela también enciende el mapa),
     y elegir país → club acota la lista. La entrada doméstica sin
     leagueCountry (payloads antiguos) cae a D.country, la misma regla
     que isDomesticEntry. */
  const FMAP_REGIONS = { mundo: 'Mundo', europa: 'Europa', america_norte: 'América N.', america_sur: 'América S.', africa: 'África', asia: 'Asia', oceania: 'Oceanía' };
  const fmapCountryOf = tr => String(tr.leagueCountry || D.country || '');
  const fmapName = code => ((PCF.MAP && PCF.MAP.countries.find(x => x.id === code)) || {}).n || code;
  /* PV-07 — país ISO2 del club para el mapa de OFERTAS: la bolsa
     europea transporta el país como nombre (lo deriva packboot) y las
     divisionales caen al país de la liga jugada. */
  const OFR_ISO2_EXC = { 'Inglaterra': 'GB', 'Escocia': 'GB', 'Gales': 'GB', 'Irlanda del Norte': 'GB', 'Macedonia': 'MK' };
  function ofrCountryOf(tm) {
    if (!tm) return '';
    if (!tm.euro) return String(D.country || '');
    const nm = String(tm.country || '');
    if (OFR_ISO2_EXC[nm]) return OFR_ISO2_EXC[nm];
    const c = (PCF.MAP && PCF.MAP.countries || []).find(x => x.n === nm);
    return c ? c.id : '';
  }
  /* Bolsas navegables del ámbito: país = tu división y su Segunda;
     europa = los dos pisos continentales reales del registro. */
  function ofrPools() {
    if (ofrScope === 'europa') {
      const ut = Array.isArray(D.uefaTeams) ? D.uefaTeams : [];
      return [['ucl', t('Liga de Campeones'), ut.filter(x => x.euro === 'ucl')],
              ['uefa', t('Copa de la UEFA'), ut.filter(x => x.euro === 'uefa')]];
    }
    const seg = Array.isArray(D.segundaTeams) ? D.segundaTeams : [];
    return [['liga', D.leagueName || t('Primera división'), D.teams || []],
            ['segunda', (seg.find(x => x.league) || {}).league || t('Segunda División'), seg]];
  }
  function fmapLit(vis) {
    const lit = {};
    vis.forEach(tr => {
      const c = fmapCountryOf(tr);
      if (!c) return;
      (lit[c] = lit[c] || { title: fmapName(c), n: 0 }).n++;
    });
    Object.values(lit).forEach(l => { l.sub = t('{n} en la agenda', { n: l.n }); });
    return lit;
  }
  /* F-29b · modo Historial: los países se iluminan por las operaciones
     del mánager — el libro vivo (S.signLog) más el de carrera
     (career.signings, que cruza el verano y el cambio de banquillo). */
  const fmapHistCountryOf = op => String((op && op.country) || D.country || '');
  const FMAP_KINDS = { fichaje: 'Fichaje', cesion: 'Cesión', venta: 'Venta', recompra: 'Recompra', clausula: 'Clausulazo' };
  function fmapHistLit() {
    const lit = {};
    (L.signHistory ? L.signHistory() : []).forEach(op => {
      const c = fmapHistCountryOf(op);
      if (!c) return;
      (lit[c] = lit[c] || { title: fmapName(c), n: 0 }).n++;
    });
    Object.values(lit).forEach(l => { l.sub = t('{n} operaciones', { n: l.n }); });
    return lit;
  }
  /* F-29a · lectura del director deportivo por mercado (tabla de la
     spec): la tarjeta firma lo que el director ve del país elegido
     sobre la agenda viva — el detalle crece con la banda y el puesto
     vacante se declara honesto (patrón F-04). El precio se compara
     contra marketPriceFlat, la gramática de tasación del mundo, sobre
     la base que pide el club (t.price), no el ya rebajado: medir el
     mercado con el descuento del propio director sería circular. */
  function fmapReportHtml(vis) {
    const band = L.feedLevel ? L.feedLevel('director') : 'vac';
    if (band === 'vac') return `<div class="fmap__report fmap__report--vac"><span class="fmap__reptag">${esc(t('Director deportivo'))}</span> ${esc(t('Función sin cubrir: el mercado no tiene lectura.'))}</div>`;
    const list = vis.filter(tr => fmapCountryOf(tr) === fmapCountry);
    if (!list.length) return '';
    const meds = list.map(tr => tr.med || 0);
    const avg = meds.reduce((a, b) => a + b, 0) / Math.max(1, meds.length);
    const nivel = avg < 66 ? t('mercado modesto') : avg < 76 ? t('mercado de nivel medio') : t('mercado potente');
    let out = `<div class="fmap__report"><span class="fmap__reptag">${esc(t('Lectura del director'))}</span>
      <div class="fmap__repline">${esc(t('{n} jugadores en agenda', { n: list.length }))} · ${esc(nivel)}</div>`;
    if (band === 'low') return out + `<div class="fmap__repdim">${esc(t('Su nivel no distingue nombres ni precios.'))}</div></div>`;
    const MPF = PCF.packboot && PCF.packboot.marketPriceFlat;
    const lo = Math.min.apply(null, meds), hi = Math.max.apply(null, meds);
    const porPos = {};
    let sumP = 0, sumV = 0, ganga = null;
    list.forEach(tr => {
      porPos[tr.pos] = (porPos[tr.pos] || 0) + 1;
      const v = MPF ? MPF(tr.med || 65, tr.id) : (tr.price || 0);
      sumP += tr.price || 0; sumV += v || 0;
      if (v > 0 && (tr.price || 0) / v <= 0.9 && (!ganga || tr.price / v < ganga.k)) ganga = { name: tr.name, k: tr.price / v };
    });
    const POS_PL = { POR: 'Porteros', DEF: 'Defensas', MED: 'Medios', DEL: 'Delanteros' };
    const dom = Object.keys(porPos).sort((a, b) => porPos[b] - porPos[a])[0];
    const k = sumV > 0 ? sumP / sumV : 1;
    const verdict = k > 1.15 ? t('precios inflados') : k < 0.9 ? t('con gangas') : t('en precio');
    out += `<div class="fmap__repline">${esc(t('Medias {a}–{b}', { a: lo, b: hi }))} · ${esc(t('Predominan: {pos}', { pos: t(POS_PL[dom] || 'Medios') }))} · ${esc(verdict)}</div>`;
    if (band === 'mid') return out + `<div class="fmap__repdim">${esc(t('Un director de más nivel nombraría al mejor y a la ganga.'))}</div></div>`;
    const best = list.slice().sort((a, b) => (b.med || 0) - (a.med || 0))[0];
    if (best) out += `<div class="fmap__repline">${esc(t('El mejor del mercado: {name} ({med})', { name: best.name, med: best.med }))}</div>`;
    out += `<div class="fmap__repline">${esc(t('Precio medio: {p}% del valor', { p: Math.round(k * 100) }))}</div>`;
    if (ganga) out += `<div class="fmap__repline fmap__repline--ganga">${esc(t('La ganga del mercado: {name} ({p}% del valor)', { name: ganga.name, p: Math.round(ganga.k * 100) }))}</div>`;
    return out + '</div>';
  }
  /* Sin país elegido: la lista «Lectura por mercados» resume lo que el
     director ve de cada origen iluminado — conteo y palabra de nivel,
     y con el top el nombre del mejor de cada mercado. Sin director no
     hay línea (ausencia honesta: nadie firma la lectura). */
  function fmapMarketsHtml(vis) {
    const band = L.feedLevel ? L.feedLevel('director') : 'vac';
    if (band === 'vac') return '';
    const por = {};
    vis.forEach(tr => { const c = fmapCountryOf(tr); if (c) (por[c] = por[c] || []).push(tr); });
    const rows = Object.keys(por).sort((a, b) => por[b].length - por[a].length).map(c => {
      const meds = por[c].map(tr => tr.med || 0);
      const avg = meds.reduce((a, b) => a + b, 0) / meds.length;
      const nivel = avg < 66 ? t('modesto') : avg < 76 ? t('medio') : t('potente');
      const best = band === 'top' ? ` · ${esc(por[c].slice().sort((a, b) => (b.med || 0) - (a.med || 0))[0].name)}` : '';
      return `<button class="fmap-club" data-action="fichar-map-pick" data-arg="${esc(c)}">${esc(fmapName(c))} <small>${por[c].length} · ${esc(nivel)}${best}</small></button>`;
    });
    return `<div class="fmap__ctry">${esc(t('Lectura por mercados'))}</div><div class="fmap__clubs">${rows.join('')}</div>`;
  }
  /* Columna del país elegido: los clubes que alimentan la agenda desde
     él, con su conteo real — «Todo el país» desata el filtro de club.
     F2-1b: la columna es también el tablero de expediciones — con país
     elegido ofrece mandar el especialista a ESA zona (o su cuenta
     atrás y retirada); sin país lista los viajes vivos y los últimos
     informes recibidos. */
  /* Columna del modo Historial (F-29b): sin país, las últimas
     operaciones del libro; con país, solo las de ese origen. Cada fila
     lleva la etiqueta del tipo, el nombre, la dirección (de/a club),
     el importe y la temporada — n en unidades internas → fmtMoney. */
  function fmapHistSideHtml() {
    const hist = (L.signHistory ? L.signHistory() : []).slice().reverse();
    if (!hist.length) return `<p class="fmap__hint">${esc(t('Todavía no hay operaciones en el libro del mánager.'))}</p>`;
    const ops = fmapCountry ? hist.filter(o => fmapHistCountryOf(o) === fmapCountry) : hist.slice(0, 8);
    const head = fmapCountry
      ? `<div class="fmap__ctry">${esc(fmapName(fmapCountry))}</div>`
      : `<div class="fmap__ctry">${esc(t('Últimas operaciones'))}</div>`;
    if (!ops.length) return head + `<p class="fmap__hint">${esc(t('Sin operaciones en este país todavía.'))}</p>`;
    return head + `<div class="fmap__ops">${ops.map(o => {
      const precio = o.n > 0 ? `${fmtMoney(o.n)} ${unitM()}` : '—';
      return `<div class="fmap-op">
        <span class="fmap-op__kind fmap-op__kind--${o.dir}">${esc(t(FMAP_KINDS[o.kind] || o.kind))}</span>
        <span class="fmap-op__name">${esc(o.name)}</span>
        <span class="fmap-op__club">${o.dir === 'out' ? esc(t('a {club}', { club: o.club })) : esc(t('de {club}', { club: o.club }))}</span>
        <span class="fmap-op__meta">${esc(precio)} · ${esc(o.s || '')}</span>
      </div>`;
    }).join('')}</div>`;
  }
  function fmapSideHtml(vis) {
    if (fmapMode === 'historial') return fmapHistSideHtml();
    const exps = L.expeditionList ? L.expeditionList() : [];
    const expZoneHtml = zone => {
      const ex = L.expeditionFor ? L.expeditionFor(zone) : null;
      if (ex) return `<div class="fmap__exp"><span class="fmap__exptag">${esc(t('Expedición en curso'))}</span> ${esc(t('quedan {n} semanas', { n: Math.max(0, ex.dur - (ex.weeks || 0)) }))}
        <button class="fmap-club fmap-expbtn" data-action="fichar-exp-stop" data-arg="${esc(zone)}">${esc(t('Retirar'))}</button></div>`;
      return `<button class="fmap-club fmap-expbtn" data-action="fichar-exp" data-arg="${esc(zone)}">${esc(t('Enviar expedición'))}</button>`;
    };
    if (!fmapCountry) {
      const log = S().expLog || [];
      const logHtml = log.length ? `<div class="fmap__clubs">${log.slice(0, 4).map(g =>
        `<span class="fmap-log">${esc(fmapName(g.zone))} <small>${g.aborted ? esc(t('sin informe')) : esc(t('{n} informes', { n: g.n }))}</small></span>`).join('')}</div>` : '';
      return `${exps.length || logHtml ? `<div class="fmap__ctry">${esc(t('Expediciones'))}</div>
        <div class="fmap__clubs">${exps.map(e =>
          `<button class="fmap-club is-on" data-action="fichar-exp-stop" data-arg="${esc(e.zone)}" title="${esc(t('Retirar expedición'))}">${esc(fmapName(e.zone))} <small>${esc(t('{n} semanas', { n: e.left }))}</small></button>`).join('')}</div>${logHtml}` : ''}
        ${fmapMarketsHtml(vis)}
        <p class="fmap__hint">${esc(t('Pulsa un país iluminado del mapa para ver solo sus jugadores.'))}</p>`;
    }
    const clubs = {};
    vis.filter(tr => fmapCountryOf(tr) === fmapCountry).forEach(tr => { const c = tr.club || '—'; clubs[c] = (clubs[c] || 0) + 1; });
    const rows = Object.keys(clubs).sort((a, b) => clubs[b] - clubs[a] || a.localeCompare(b));
    return `<div class="fmap__ctry">${esc(fmapName(fmapCountry))}</div>
      ${fmapReportHtml(vis)}
      <div class="fmap__clubs">
        <button class="fmap-club${!fmapClub ? ' is-on' : ''}" data-action="fichar-map-club" data-arg="">${esc(t('Todo el país'))}</button>
        ${rows.map(c => `<button class="fmap-club${fmapClub === c ? ' is-on' : ''}" data-action="fichar-map-club" data-arg="${esc(c)}">${esc(c)} <small>${clubs[c]}</small></button>`).join('')}
      </div>
      <div class="fmap__expzone">${expZoneHtml(fmapCountry)}</div>`;
  }
  function fmapHtml(vis) {
    const lit = fmapLit(vis);
    const paises = Object.keys(lit).length;
    return `<div class="fmap${fmapOpen ? ' is-open' : ''}">
      <div class="fmap__bar">
        <button class="fmap__toggle" data-action="fichar-map-toggle" aria-expanded="${fmapOpen ? 'true' : 'false'}">
          ${G.icon('i3-scout', 'fmap__ic', PCF.icons3d.viewBox('i3-scout'))}
          <span class="fmap__chev">${fmapOpen ? '▾' : '▸'}</span> ${esc(t('Filtrar por origen'))} <small>${esc(t('{n} países en la agenda', { n: paises }))}</small>
        </button>
        ${fmapCountry ? `<span class="fmap__sel">${esc(fmapName(fmapCountry))}${fmapClub ? ` · ${esc(fmapClub)}` : ''}</span>
          <button class="fmap__clear" data-action="fichar-map-clear">${esc(t('Quitar filtro'))}</button>` : ''}
      </div>
      ${fmapOpen ? `<div class="fmap__panel">
        ${(() => {
          /* PV-06 · calco de sectec.png: la figura del secretario técnico
             preside la búsqueda — retrato, sueldo real y metro de nivel;
             la vacante se declara con Contratar (patrón F-04). */
          const sec = staffPerson('secretario');
          return `<div class="fmap__sec">
            ${sec && sec.emp ? `<span class="fmap__face">${G.portrait(sec, true)}</span>` : '<span class="fmap__face fmap__face--vac"></span>'}
            <div class="fmap__secwho"><b>${esc(sec && sec.emp ? sec.name : t('Función sin cubrir'))}</b>
              <span>${esc(t('Secretario técnico'))}${sec && sec.emp ? ` · ${esc(t('Sueldo'))} ${mMoney1(sec.emp.salary)}/${esc(t('año'))}` : ''}</span>
              ${sec && sec.emp ? `<span class="fmap__secmeter"><i style="width:${clamp((sec.emp.level || 1) * 10, 0, 100)}%"></i></span>`
                : `<button class="btn btn--small" data-open="empleados">${t('Contratar')}</button>`}</div>
            <div class="fmap__secrit">${esc(t('Criterios de búsqueda'))}</div>
          </div>`;
        })()}
        <div class="fmap__modes" role="tablist">
          <button class="fmap-club${fmapMode === 'agenda' ? ' is-on' : ''}" role="tab" aria-selected="${fmapMode === 'agenda'}" data-action="fichar-map-mode" data-arg="agenda">${esc(t('Agenda'))}</button>
          <button class="fmap-club${fmapMode === 'historial' ? ' is-on' : ''}" role="tab" aria-selected="${fmapMode === 'historial'}" data-action="fichar-map-mode" data-arg="historial">${esc(t('Historial'))}</button>
        </div>
        <div class="ts__regions">${Object.keys(FMAP_REGIONS).map(k => `<button class="ts-reg${fmapRegion === k ? ' is-on' : ''}" data-action="fichar-map-region" data-arg="${k}">${esc(t(FMAP_REGIONS[k]))}</button>`).join('')}</div>
        <div class="fmap__body">
          <div class="fmap__canvas" data-fmap></div>
          <div class="fmap__side">${fmapSideHtml(vis)}</div>
        </div>
      </div>` : ''}
    </div>`;
  }

  /* ---------- mercado visual (factory F-35, ESTILO §0.1) ----------
     La fila-tarjeta del mercado: la cara del jugador de protagonista —
     foto real del índice cosechado o busto vectorial determinista con
     la camiseta del tipo de entrada — la media como chip de lectura,
     el precio en cifra grande y el detalle reducido a píldoras. */
  const mktQid = (id) => {
    const s = String(id || '');
    if (/-[py]\d+$/.test(s)) return null;
    const q = /Q\d+/.exec(s);
    return q ? q[0] : null;
  };
  const mktHash = (id) => { let h = 0; const s = String(id || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  /* Busto vectorial del mercado (espíritu del avatar de la Base de
     datos): rostro determinista por identidad sobre la camiseta
     genérica del tipo de entrada — dorsal canónico por demarcación. */
  function mktFaceSvg(seed, kind, pos) {
    const h = mktHash(seed + '|' + kind + '|' + pos);
    const skin = ['#f0c8a0', '#d9a066', '#a06a40', '#7a4a28', '#f5d0b0'][h % 5];
    const hair = ['#222', '#4a3018', '#7a4a20', '#999', '#d8b060'][h % 5];
    const kit = {
      liga:    ['#e8eef2', '#1b2a4a'],
      intl:    ['#8b1f2f', '#f0e6d0'],
      inferior:['#2d5a3d', '#e8f2e0'],
      agente:  ['#3d3a52', '#c8b060'],
      none:    ['#44546a', '#dfe5ea']
    }[kind || 'none'];
    const num = ({ POR: 1, DEF: 4, MED: 8, DEL: 9 })[pos] || 8;
    return `<svg class="mkt-face__svg" viewBox="0 0 60 68" aria-hidden="true">
      <rect width="60" height="68" fill="rgba(8,14,26,.5)"/>
      <path d="M8 68 v-18 q0-9 10-12 l12-4 12 4 q10 3 10 12 v18 z" fill="${kit[0]}"/>
      <path d="M8 55 h44" stroke="${kit[1]}" stroke-width="4" opacity=".5"/>
      <text x="30" y="63" text-anchor="middle" font-family="var(--font-tech)" font-size="11" font-weight="800" fill="${kit[1]}">${num}</text>
      <ellipse cx="30" cy="26" rx="12" ry="14" fill="${skin}"/>
      <path d="M18 24 q0-14 12-14 q12 0 12 14 l-3-2 q-9-5-18 0 z" fill="${hair}"/>
      <circle cx="25" cy="26" r="1.6" fill="#222"/><circle cx="35" cy="26" r="1.6" fill="#222"/>
      <path d="M26 34 q4 3 8 0" stroke="#222" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    </svg>`;
  }
  /* La cara del mercado: foto si el índice la tiene, el busto debajo
     siempre (cero 404s — el img solo sale cuando indice.json lo jura). */
  function mktFaceHtml(id, pos, big) {
    const s = String(id || '');
    const kind = /-y-/.test(s) ? 'inferior' : /agente/.test(s) ? 'agente' : 'liga';
    const qid = mktQid(id);
    const foto = (qid && aliPhotoIdx.has(qid))
      ? `<img class="mkt-face__img" src="media/jugadores/${qid}.webp" alt="" loading="lazy" onerror="this.remove()">` : '';
    const chip = pos ? `<span class="tag tag--sm pos-${pos} mkt-face__pos">${t(POS_SHORT[pos] || pos)}</span>` : '';
    return `<span class="mkt-face${big ? ' mkt-face--lg' : ''}">${mktFaceSvg(s, kind, pos)}${foto}${chip}</span>`;
  }
  /* Tarjeta KPI del mercado: icono 3D + cifra grande. */
  const kpiCard = (ic, k, v, s = '') =>
    `<div class="card card--kpi">${G.icon(ic, 'card__ic', PCF.icons3d.viewBox(ic))}
      <div class="card__body"><div class="card__k">${k}</div><div class="card__v">${v}</div>${s ? `<div class="card__s">${s}</div>` : ''}</div></div>`;
  /* F-37 (premios): la clave de galardón «team|nombre» no trae qid — si el
     premiado es nuestro se resuelve su pid (foto real en la cara) y si no
     la semilla vale para el busto vectorial. */
  const premioPid = (team, key) => {
    if (team !== U) return key;
    const p = (S().squad || []).find(x => (U + '|' + x.short) === key);
    return p ? p.id : key;
  };

  const SECTIONS = {
    /* PV-01 — calco PCF5 de RESULTADOS (referencia ~/pcf5-work/res_nav0.png):
       tira «LIGA · {división}» con trofeo, barra navy «PARTIDOS DE LA
       JORNADA» con selector ◀n▶, filas [escudo|local|marcador|visitante|
       escudo] con la del usuario en navy+oro, rail derecho de copas con su
       trofeo y fila inferior con la división activa. */
    resultados() {
      const s = S();
      const hayJornadas = s.results.length > 0;
      const j = hayJornadas ? clamp(resultsView ?? s.results.length - 1, 0, s.results.length - 1) : 0;
      resultsView = j;
      const lista = hayJornadas ? s.results[j] : L.round(0);
      const filaP5 = m => {
        const H = L.team(m.h), A = L.team(m.a);
        const user = m.h === U || m.a === U;
        const marcador = m.hg != null ? `<b>${m.hg}</b><i>-</i><b>${m.ag}</b>` : '<i>vs</i>';
        return `<div class="p5res__row${user ? ' is-user' : ''}">
          <span class="p5res__c">${G.crest(H, 'mini-crest')}</span>
          <span class="p5res__team p5res__team--h">${esc(H.name)}</span>
          <span class="p5res__score">${marcador}</span>
          <span class="p5res__team p5res__team--a">${esc(A.name)}</span>
          <span class="p5res__c">${G.crest(A, 'mini-crest')}</span>
        </div>`;
      };
      /* Rail derecho: las copas del club con su trofeo (botón navy → ficha
         de la competición) + navegación de sección como en PCF5. */
      const rail = `<aside class="p5rail">
          ${railCopas()}
          <button class="p5railbtn p5railbtn--nav" data-open="goles"><span class="p5railbtn__t">${t('Goleadores')}</span></button>
          <button class="p5railbtn p5railbtn--nav" data-open="clasificacion"><span class="p5railbtn__t">${t('Clasificación')}</span></button>
        </aside>`;
      const flecha = (dir, off) => `<button class="p5selnav" data-action="res-week" data-arg="${off}" ${dir < 0 && j <= 0 ? 'disabled' : ''}${dir > 0 && j >= s.results.length - 1 ? 'disabled' : ''} aria-label="${dir < 0 ? t('Anterior') : t('Siguiente')}">${dir < 0 ? '◀' : '▶'}</button>`;
      return {
        tag: t('Resultados'), title: t('Resultados'), p5: true,
        html: `<div class="p5res">
          <div class="p5res__main">
            <div class="p5strip"><img class="p5strip__ic" src="${(L.COMPS.liga && L.COMPS.liga.trophy) || 'img/trofeo-liga.webp'}" alt="" loading="lazy"><b>${t('Liga')} · ${esc(D.leagueName || t('Primera división'))}</b></div>
            <div class="p5bar"><span class="p5bar__t">${t('Partidos de la jornada')}</span>
              <span class="p5sel">${flecha(-1, -1)}<b class="p5sel__n">${j + 1}</b>${flecha(1, 1)}</span>
            </div>
            <div class="p5panel p5res__list">${lista.map(filaP5).join('')}</div>
            ${hayJornadas ? '' : `<div class="p5res__meta">${t('Aún no se ha disputado ninguna jornada. Estos son los partidos de la primera:')}</div>`}
            <div class="p5divrow"><button class="p5divbtn is-on" disabled>${esc(D.leagueName || t('Primera división'))}</button></div>
          </div>
          ${rail}
        </div>`
      };
    },

    /* PV-02 — calco PCF5 de CLASIFICACIÓN (~/pcf5-work/clasif_shot.png,
       colores muestreados del original): tira «LIGA · {división}» con
       trofeo + bloque khaki «Jornada ◀ n ▶» que muestra la tabla a fecha
       de cada jornada (standingsAt), canalillo de zonas con chips lima
       (plazas europeas reales / descenso con flecha roja), columnas
       exactas POS·EQUIPO·PTS·PJ·PG·PE·PP·GF·GC con las cifras en
       píldoras (PTS marino-oro, stats acero/oliva/salmón), la fila del
       usuario en oro y el rail con LÍDER + escudo grande, botón de
       división, copas, GOLEADORES y Resultados. La carrera
       Pichichi/Zamora y los premios del mes (su pantalla PCF5 es
       GOLEADORES, PV-18) quedan bajo la tabla por scroll. */
    clasificacion() {
      const s = S();
      const jugadas = s.results.length;
      const j = jugadas ? clamp(clasView ?? jugadas, 1, jugadas) : 0;
      clasView = jugadas ? j : null;
      const rows = jugadas ? L.standingsAt(j) : L.standings();
      const C = L.COMPS;
      const hayEuro = (D.div || 1) === 1;
      /* Canalillo de zonas: plaza continental real (la regla de
         userEuroComp: 1-4 Champions con ucl, sin él 1-6 UEFA) y descenso
         en las 3 últimas — cada fila de la zona repite su chip. */
      const zoneOf = i => {
        if (i >= rows.length - 3) return 'down';
        if (!hayEuro) return '';
        if (C.ucl) return i < 4 ? 'ucl' : i < 6 ? 'uefa' : '';
        return C.uefa && i < 6 ? 'uefa' : '';
      };
      const zoneChip = z => z
        ? `<span class="p5zone__chip p5zone__chip--${z}">${z === 'down' ? '<i class="p5zone__arr">▼</i>' : ''}${esc(z === 'down' ? t('Descenso') : compShort(C[z]))}</span>`
        : '';
      /* Tinte de cada píldora muestreado del original: acero / oliva /
         salmón en ciclo (PJ·PP acero, PG·CF oliva, PE·GC salmón). */
      const PILL = ['a', 'b', 'c', 'a', 'b', 'c'];
      const flecha = (dir, off) => `<button class="p5selnav p5selnav--khaki" data-action="cls-week" data-arg="${off}" ${dir < 0 && j <= 1 ? 'disabled' : ''}${dir > 0 && j >= jugadas ? 'disabled' : ''} aria-label="${dir < 0 ? t('Anterior') : t('Siguiente')}">${dir < 0 ? '◀' : '▶'}</button>`;
      return {
        tag: t('Clasificación'), title: t('Clasificación'), p5: true,
        html: `<div class="p5cls">
          <div class="p5cls__main">
            <div class="p5clstop">
              <div class="p5strip"><img class="p5strip__ic" src="${(C.liga && C.liga.trophy) || 'img/trofeo-liga.webp'}" alt="" loading="lazy"><b>${t('Liga')} · ${esc(D.leagueName || t('Primera división'))}</b></div>
              <div class="p5jor"><span class="p5jor__lbl">${t('Jornada')}</span>
                <span class="p5sel p5sel--khaki">${flecha(-1, -1)}<b class="p5sel__n p5sel__n--navy">${Math.max(1, j)}</b>${flecha(1, 1)}</span>
              </div>
            </div>
            <div class="p5panel p5cls__panel">
              <div class="p5cls__labels"><span></span><span>${t('Pos')}</span><span>${t('Equipo')}</span><span>${t('Pts')}</span>
                <span>${t('PJ')}</span><span>${t('PG')}</span><span>${t('PE')}</span><span>${t('PP')}</span><span>${t('GF')}</span><span>${t('GC')}</span></div>
              <div class="p5cls__band"></div>
              <table class="p5tbl"><colgroup><col class="c-zone"><col class="c-pos"><col><col class="c-pts"><col class="c-num"><col class="c-num"><col class="c-num"><col class="c-num"><col class="c-num"><col class="c-num"></colgroup>
              <tbody>${rows.map((r, i) => {
                const isU = r.team.id === U;
                return `<tr class="${isU ? 'is-user' : ''}${i === 0 ? ' is-lead' : ''}">
                  <td class="p5zone">${zoneChip(zoneOf(i))}</td>
                  <td class="p5pos"><b>${i + 1}</b></td>
                  <td class="p5team"><span class="team-cell">${G.crest(r.team, 'mini-crest')}<span class="team-cell__n">${esc(r.team.name)}</span></span></td>
                  <td class="p5num"><span class="p5cell p5cell--pts">${r.pts}</span></td>
                  ${[r.pj, r.pg, r.pe, r.pp, r.gf, r.gc].map((v, k) => `<td class="p5num"><span class="p5cell p5cell--${PILL[k]}">${v}</span></td>`).join('')}
                </tr>`;
              }).join('')}</tbody></table></div>
            ${SECTIONS.trofeosLiga()}
          </div>
          <aside class="p5rail">
            <div class="p5lider"><span class="p5lider__band">${t('Líder')}</span><span class="p5lider__crest">${G.crest(rows[0].team)}</span></div>
            <button class="p5divbtn p5divbtn--rail is-on" disabled>${esc(D.leagueName || t('Primera división'))}</button>
            ${railCopas()}
            <button class="p5railbtn p5railbtn--nav" data-open="goles"><span class="p5railbtn__t">${t('Goleadores')}</span></button>
            <button class="p5railbtn p5railbtn--nav" data-open="resultados"><span class="p5railbtn__t">${t('Resultados')}</span></button>
          </aside>
        </div>`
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
      /* Meses sin ganador dejan playerTeam/managerClub vacíos: el
         escudo cae al genérico en vez de romper el render. */
      const equipo = id => L.team(id) || { name: '', colors: ['#64748b', '#f8fafc'], pattern: 'solid' };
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
      /* El historial del mes (F-15): los galardones ya publicados con su
         sello — cada fila es el jugador y el mánager del tramo. F-37:
         la cara del premiado acompaña al nombre (foto real si es nuestro). */
      const monthly = L.awardsMonthly ? L.awardsMonthly() : [];
      const bloquePremios = monthly.length ? `<section class="trofeo-cat trofeo-cat--premios">
          <h4 class="trofeo-cat__t">${t('Premios del mes')}</h4>
          <table class="tbl tbl--mini"><thead><tr><th class="num">${t('Mes')}</th><th>${t('Jugador')}</th><th>${t('Mánager')}</th></tr></thead>
          <tbody>${monthly.map(m => `<tr>
            <td class="num"><b class="premm__m">${m.month}</b></td>
            <td><span class="team-cell">${m.playerKey ? mktFaceHtml(premioPid(m.playerTeam, m.playerKey)) : ''}${G.crest(equipo(m.playerTeam), 'mini-crest')}<span class="team-cell__n">${esc(m.playerName)}</span></span></td>
            <td><span class="team-cell">${G.crest(equipo(m.managerClub), 'mini-crest')}<span class="team-cell__n">${esc(m.managerName)}</span></span></td></tr>`).join('')}</tbody></table>
        </section>` : '';
      return `<div class="trofeos-liga">${bloquePich}${bloqueZam}${bloquePremios}</div>`;
    },

    /* La ceremonia del cierre (F-15, spec premios-ceremonias regla 2):
       jugador del año, mánager del año y el XI ideal — solo cuando la
       opción `awards` está viva y la liga terminó. */
    premiosAno() {
      const y = L.awardsYearly ? L.awardsYearly() : null;
      if (!y) return '';
      const equipo = id => L.team(id);
      /* F-37 — la ceremonia en visual: los dos galardones como cartas con
         medalla y cara grande, y el XI ideal dibujado como el mini-campo
         1-4-4-2 que formó el año. Todo sigue siendo .fin__coparow. */
      const cartaPremio = (titulo, nombre, teamId, pidLike) => `<div class="fin__coparow premio">
          <span class="premio__medal">${G.icon('i3-shield', 'premio__ic', PCF.icons3d.viewBox('i3-shield'))}</span>
          <span class="premio__body"><span class="premio__k">${esc(t(titulo))}</span>
            <span class="premio__who">${pidLike ? mktFaceHtml(pidLike, null, true) : ''}<b>${esc(nombre)}</b></span>
            <span class="premio__team">${G.crest(equipo(teamId), 'mini-crest')}${esc(equipo(teamId).name)}</span></span></div>`;
      const chipXI = x => `<div class="fin__coparow premios__chip">
          <span class="tag pos-${x.pos}">${esc(t(POS[x.pos] || x.pos))}</span>
          ${mktFaceHtml(premioPid(x.team, x.team + '|' + x.name), x.pos)}
          <span class="premios__chipname">${esc(x.name)}</span>
          ${G.crest(equipo(x.team), 'mini-crest')}</div>`;
      const lineas = ['DEL', 'MED', 'DEF', 'POR'].map(pos =>
        `<div class="premios__line">` +
        (y.xi || []).filter(x => x.pos === pos).map(chipXI).join('') + '</div>').join('');
      return `<section class="fin__sec fin__sec--premios">
        <h4 class="fin__sect">${t('Premios del año')}</h4>
        <div class="premios__win">
        ${y.player ? cartaPremio('Jugador del año', y.player.name, y.player.team, premioPid(y.player.team, y.player.key)) : ''}
        ${y.manager ? cartaPremio('Mánager del año', y.manager.name, y.manager.team, null) : ''}
        </div>
        ${(y.xi || []).length ? `<h4 class="fin__sect fin__sect--sub">${t('XI ideal de la temporada')}</h4>
        <div class="premios__pitch">${lineas}</div>` : ''}
      </section>`;
    },

    /* PV-03 — calco PCF5 de EL CALENDARIO (~/pcf5-work/real640/cal.png):
       dos meses en rejilla «L M X J V S D» con flechas de página, los
       días con partido teñidos del color de su competición (leyenda del
       rail) y el día vivo marcado; banda HOY con el partido de la
       jornada (escudos + competición/ronda con trofeos) y lista
       PRÓXIMOS de filas trofeo|escudo|partido|tira comp|fecha; el
       resultado jugado queda como insignia V/E/D sobre el día. La nota
       de días por competición vive en la status-bar del pie (cromo
       documentado en ESTILO-PCF5 §3). */
    calendario() {
      const s = S();
      const E = L.EVENTS;
      const cur = Math.min(s.ev, E.length - 1);
      const hoy = E.length ? E[cur].date : new Date(D.seasonStart.y, D.seasonStart.m, D.seasonStart.d);
      /* día → evento visible: el calendario solo mancha lo que le toca
         al usuario (la copa muerta o ajena no tiñe el mes). */
      const evOfDay = {};
      E.forEach(e => { if (L.visible(e.i)) evOfDay[e.date.getFullYear() * 10000 + e.date.getMonth() * 100 + e.date.getDate()] = e.i; });
      /* Ventana de dos meses que arranca en el mes vivo y pagina de dos
         en dos como el original, topada por el calendario real. */
      const ymOf = d => d.getFullYear() * 12 + d.getMonth();
      const m0 = ymOf(E[0].date), m1 = ymOf(E[E.length - 1].date);
      calView = clamp(calView ?? ymOf(hoy), m0, Math.max(m0, m1 - 1));
      const cap = s2 => s2 ? s2.charAt(0).toUpperCase() + s2.slice(1) : '';
      const dows = Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(I.localeOf ? I.localeOf() : 'es-ES', { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i)));
      const badgeRes = i => {
        const res = userResult(i);
        if (!res) return '';
        const home = res.h === U;
        const ug = home ? res.hg : res.ag, rg = home ? res.ag : res.hg;
        const o = ug > rg ? 'V' : ug < rg ? 'D' : 'E';
        return `<i class="st st--${o}">${outcomeLetter(o)}</i>`;
      };
      const monthPanel = mAbs => {
        const y = Math.floor(mAbs / 12), m = mAbs % 12;
        const first = new Date(y, m, 1);
        const lead = (first.getDay() + 6) % 7;
        const dim = new Date(y, m + 1, 0).getDate();
        const title = new Intl.DateTimeFormat(I.localeOf ? I.localeOf() : 'es-ES', { month: 'long', year: 'numeric' }).format(first);
        const cells = [];
        for (let k = 0; k < 42; k++) {
          const d = k - lead + 1;
          if (d < 1 || d > dim) { cells.push('<i class="p5mon__d is-off"></i>'); continue; }
          const i = evOfDay[y * 10000 + m * 100 + d];
          cells.push(i != null
            ? `<button class="p5mon__d has-ev${i === cur ? ' is-hoy' : ''}" style="--cc:${compColor(E[i].comp)}" data-action="view-week" data-arg="${i}">${d}${badgeRes(i)}</button>`
            : `<span class="p5mon__d">${d}</span>`);
        }
        return `<div class="p5mon p5panel">
          <div class="p5mon__t">${cap(title)}</div>
          <div class="p5mon__dow">${dows.map(d2 => `<span>${d2}</span>`).join('')}</div>
          <div class="p5mon__grid">${cells.join('')}</div>
        </div>`;
      };
      /* Caja de fecha de PCF5: día de la semana sobre «28 AGO». */
      const dateBox = d => {
        const p = new Intl.DateTimeFormat(I.localeOf ? I.localeOf() : 'es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).formatToParts(d);
        const get = k => (p.find(x => x.type === k) || {}).value || '';
        return `<span>${cap(get('weekday'))}</span><b>${get('day')} ${get('month').toUpperCase().replace(/\.$/, '')}</b>`;
      };
      /* HOY: el evento vivo con escudos grandes y la competición entre
         trofeos, dos líneas como la banda central del original. */
      const eCur = E[cur];
      const compCur = L.COMPS[eCur.comp];
      const fx = L.fixtureAt(cur);
      const H = fx ? L.team(fx.h) : L.team(U), A = fx ? L.team(fx.a) : PENDING;
      const hoyBand = `<button class="p5calhoy" data-action="view-week" data-arg="${cur}">
        <span class="p5calhoy__crest">${G.crest(H)}</span>
        <span class="p5calhoy__mid">
          <span class="p5calhoy__teams">${esc(H.name)} - ${esc(fx ? A.name : t('Por sortear'))}</span>
          <span class="p5calhoy__comp"><img src="${compCur.trophy}" alt="" loading="lazy"><b>${esc(compName(compCur))} · ${esc(fx ? fxLabel(fx) : roundLabelOf(cur))}</b><img src="${compCur.trophy}" alt="" loading="lazy"></span>
        </span>
        <span class="p5calhoy__crest">${G.crest(A)}</span>
      </button>`;
      /* PRÓXIMOS: los cuatro eventos visibles que vienen detrás. */
      const nxt = [];
      for (let i = cur + 1; i < E.length && nxt.length < 4; i++) if (L.visible(i)) nxt.push(i);
      const rowNxt = i => {
        const e = E[i], comp = L.COMPS[e.comp];
        const f = L.fixtureAt(i);
        const h = f ? L.team(f.h) : L.team(U), a = f ? L.team(f.a) : PENDING;
        return `<button class="p5calnxt__row" data-action="view-week" data-arg="${i}">
          <span class="p5calnxt__cup"><img src="${comp.trophy}" alt="" loading="lazy"></span>
          <span class="p5calnxt__crest">${G.crest(h, 'mini-crest')}</span>
          <span class="p5calnxt__mid">
            <span class="p5calnxt__match">${esc(h.name)} - ${esc(f ? a.name : t('Por sortear'))}</span>
            <span class="p5calnxt__comp" style="--cc:${compColor(e.comp)}">${esc(compName(comp))} · ${esc(f ? fxLabel(f) : roundLabelOf(i))}</span>
          </span>
          <span class="p5calnxt__crest">${G.crest(a, 'mini-crest')}</span>
          <span class="p5calnxt__date">${dateBox(e.date)}</span>
        </button>`;
      };
      /* Rail: leyenda de competiciones con el chip de su color (todas
         las del mundo, como el original) + navegación de sección. */
      const compsList = Object.keys(L.COMPS).sort((a, b) => (a === 'liga' ? -1 : b === 'liga' ? 1 : 0)).map(k => L.COMPS[k]);
      const navBtn = (dir, off) => `<button class="p5calnav" data-action="cal-month" data-arg="${off}" ${dir < 0 && calView <= m0 ? 'disabled' : ''}${dir > 0 && calView + 1 >= m1 ? 'disabled' : ''} aria-label="${dir < 0 ? t('Anterior') : t('Siguiente')}">${dir < 0 ? '◀' : '▶'}</button>`;
      return {
        tag: t('Calendario'), title: t('El calendario'), p5: true,
        html: `<div class="p5cal">
          <div class="p5cal__main">
            <div class="p5cal__months">${navBtn(-1, -2)}${monthPanel(calView)}${monthPanel(calView + 1)}${navBtn(1, 2)}</div>
            <div class="p5cal__block">
              <span class="p5calvt">${t('Hoy')}</span>
              ${hoyBand}
            </div>
            ${nxt.length ? `<div class="p5cal__block">
              <span class="p5calvt">${t('Próximos')}</span>
              <div class="p5calnext">${nxt.map(rowNxt).join('')}</div>
            </div>` : ''}
            <div class="p5status">${t('Liga los domingos, Copa del Rey los miércoles y Copa de la UEFA los jueves. Pulsa un partido para verlo en la cabecera.')}</div>
          </div>
          <aside class="p5rail">
            <div class="p5leg">${compsList.map(c => `<span class="p5leg__row"><i class="p5leg__chip" style="--cc:${compColor(c.id)}"></i>${esc(compName(c))}</span>`).join('')}</div>
            <button class="p5railbtn p5railbtn--nav" data-open="resultados"><span class="p5railbtn__t">${t('Resultados')}</span></button>
            <button class="p5railbtn p5railbtn--nav" data-open="clasificacion"><span class="p5railbtn__t">${t('Clasificación')}</span></button>
          </aside>
        </div>`
      };
    },

    /* PV-19 — calco PCF5 de COMPETICIÓN: la pantalla de copa del mánager
       (preserve/uefa_tmp.png · europa_tmp.png · rey_tmp.png — tira de la
       competición con su trofeo, selector de ronda ◀▶, cajas
       IDA/VUELTA/TOTAL con sede y escudos, la final como rey_tmp:
       banda RESULTADO + CAMPEÓN) con el panel PARTICIPANTES de «EQUIPOS
       EN COMPETICIONES» (real640/competiciones.png: escudo | equipo |
       ORDENADOR — el mánager firma su propia fila) y el rail de
       competiciones. Honesto: el motor solo simula la eliminatoria del
       club — el resto del cuadro no se inventa (el hueco de sorteo o la
       eliminación quedan explícitos). */
    competicion(compId) {
      const s = S();
      const comp = L.COMPS[compId] || L.COMPS.copa || Object.values(L.COMPS).find(c => c.id !== 'liga');
      const cid = comp.id;
      const cup = (s.cups || {})[cid] || { alive: false, champion: false, ties: {} };
      const cc = compColor(cid);
      const isUser = !!(cup.alive || cup.champion || Object.keys(cup.ties || {}).length);
      const nR = comp.rounds.length;
      const lastTie = () => { let m = -1; for (let i = 0; i < nR; i++) if (cup.ties[i]) m = i; return m; };
      /* La ronda vista: la que está en juego (tie sin ganador), la
         siguiente por sortear si el club sigue en pie, la que lo
         eliminó si cayó y la primera si no la disputa. Se recuerda por
         competición mientras dure la visita a la pantalla. */
      const defRound = () => {
        if (!isUser) return 0;
        for (let i = 0; i < nR; i++) if (cup.ties[i] && !cup.ties[i].winner) return i;
        if (cup.alive) return Math.min(lastTie() + 1, nR - 1);
        return Math.max(0, lastTie());
      };
      if (cmpSel[cid] == null || cmpSel[cid] < 0 || cmpSel[cid] >= nR) cmpSel[cid] = defRound();
      const ri = cmpSel[cid];
      const r = comp.rounds[ri];
      const tie = cup.ties[ri] || null;

      const chip = cup.champion ? `<span class="p5cmp__state is-ok">${t('¡Campeones!')}</span>`
        : cup.alive ? `<span class="p5cmp__state is-ok">${t('En competición')}</span>`
        : isUser ? `<span class="p5cmp__state is-bad">${t('Eliminados')}</span>`
        : `<span class="p5cmp__state">${t('No disputada')}</span>`;
      const navR = dir => `<button class="p5selnav" data-action="cmp-round" data-arg="${cid}:${dir}" ${ri + dir < 0 || ri + dir >= nR ? 'disabled' : ''} aria-label="${dir < 0 ? t('Anterior') : t('Siguiente')}">${dir < 0 ? '◀' : '▶'}</button>`;

      const teamOf = tid => L.team(tid) || { id: tid, name: '?', short: '·', colors: ['#334155', '#64748b'], pattern: 'solid' };
      const trow = (tid, sc) => {
        const tm = teamOf(tid);
        return `<div class="p5cmp__trow${tid === U ? ' is-user' : ''}">
          <span class="p5cmp__tc">${G.crest(tm, 'mini-crest')}</span><b>${esc(tm.name)}</b><span class="p5cmp__sc">${sc}</span></div>`;
      };
      const legBox = (label, h, a, venue, lg) => `<div class="p5cmp__leg">
          <div class="p5cmp__legband"><b>${esc(label)}</b><i>${esc(venue || '·')}</i></div>
          ${trow(h, lg ? lg.hg : '·')}${trow(a, lg ? lg.ag : '·')}
        </div>`;

      const tieBody = () => {
        if (!tie) {
          /* Hueco honesto: el club no la disputa, cayó una ronda antes
             o el sorteo todavía no se celebró — la caja queda con sus
             celdas vacías como en el original. */
          const nota = !isUser ? t('El club no disputa {comp} esta temporada.', { comp: compName(comp) })
            : (!cup.alive && !cup.champion && ri > lastTie())
              ? t('Eliminados en {round}', { round: t(comp.rounds[Math.max(0, lastTie())].name) })
              : t('Pendiente de sorteo');
          return `<div class="p5cmp__tie is-void">
            <div class="p5cmp__leg">
              <div class="p5cmp__legband"><b>${esc(t(r.name))}</b><i>·</i></div>
              <div class="p5cmp__trow is-void"><span class="p5cmp__tc"></span><b>·</b><span class="p5cmp__sc">·</span></div>
              <div class="p5cmp__trow is-void"><span class="p5cmp__tc"></span><b>·</b><span class="p5cmp__sc">·</span></div>
            </div>
            <div class="p5cmp__note">${esc(nota)}</div>
          </div>`;
        }
        const opp = teamOf(tie.opp);
        /* La final es la caja de rey_tmp: banda RESULTADO, escudos a lo
           grande con la sede y la banda CAMPEÓN cuando ya cayó. */
        if (r.final) {
          const lg = (tie.legs || [])[0];
          return `<div class="p5cmp__tie p5cmp__tie--final">
            <div class="p5cmp__band">${esc(t('Resultado'))}</div>
            <div class="p5cmp__fmid">
              <span class="p5cmp__fd">${G.crest(teamOf(U), 'mini-crest mini-crest--lg')}<b>${esc(teamOf(U).name)}</b></span>
              <span class="p5cmp__fsc">${lg ? `${lg.hg} - ${lg.ag}` : '· - ·'}${tie.pens ? `<i> · ${t('penaltis')} ${tie.pens[0]}-${tie.pens[1]}</i>` : ''}</span>
              <span class="p5cmp__fd">${G.crest(opp, 'mini-crest mini-crest--lg')}<b>${esc(opp.name)}</b></span>
            </div>
            <div class="p5cmp__venue">${esc(t('Estadio'))} · ${esc(comp.finalVenue || '')}</div>
            ${cup.champion
              ? `<div class="p5cmp__champ"><i>◆</i><b>${esc(t('Campeón'))}</b><i>◆</i></div>`
              : `<div class="p5cmp__note">${lg ? (tie.winner === U ? t('¡Campeones!') : t('Eliminados')) : t('Por jugar')}</div>`}
          </div>`;
        }
        /* Ronda normal: cajas IDA/VUELTA (o PARTIDO ÚNICO) con su sede,
           escudos y marcador; el TOTAL agrega desde la perspectiva del
           equipo que abrió la eliminatoria. */
        const legsHtml = r.weeks.map((_, k) => {
          const userHome = r.weeks.length === 1 ? tie.homeFirst : (k === 0 ? tie.homeFirst : !tie.homeFirst);
          const h = userHome ? U : tie.opp, a = userHome ? tie.opp : U;
          return legBox(t(r.weeks.length === 1 ? 'Partido único' : k === 0 ? 'Ida' : 'Vuelta'),
            h, a, teamOf(h).stadium, (tie.legs || [])[k] || null);
        }).join('');
        let g1 = 0, g2 = 0, any = false;
        (tie.legs || []).forEach(m => {
          const h0 = tie.homeFirst ? U : tie.opp;
          if (m.h === h0) { g1 += m.hg; g2 += m.ag; } else { g1 += m.ag; g2 += m.hg; }
          any = true;
        });
        const verdict = tie.winner === U ? `<span class="p5cmp__state is-ok">${t('Superada')}</span>`
          : tie.winner ? `<span class="p5cmp__state is-bad">${t('Eliminados')}</span>`
          : `<span class="p5cmp__state">${t('En juego')}</span>`;
        return `<div class="p5cmp__tie">
          <div class="p5cmp__legs">${legsHtml}</div>
          <div class="p5cmp__tot"><b>${t('Total')}</b><span class="p5cmp__totsc">${any ? `${g1} - ${g2}` : '· - ·'}${tie.pens ? `<i> · ${t('penaltis')} ${tie.pens[0]}-${tie.pens[1]}</i>` : ''}</span>${verdict}</div>
        </div>`;
      };

      /* PARTICIPANTES — las filas de «EQUIPOS EN COMPETICIONES»: la bolsa
         real de la copa (Primera + Segunda en la Copa del Rey; la bancada
         euro:* del pack en las continentales). El club del usuario firma
         su fila con el nombre del mánager aunque no venga en la bolsa
         (en Europa compite sin estar en uefaTeams). */
      const seen = new Set();
      const pool = [];
      const pushTm = tm => { if (tm && tm.id && !seen.has(tm.id)) { seen.add(tm.id); pool.push(tm); } };
      if (cid === 'copa') { (D.teams || []).forEach(pushTm); (D.segundaTeams || []).forEach(pushTm); }
      else (D.uefaTeams || []).filter(x => (x.euro || 'uefa') === cid).forEach(pushTm);
      if (isUser && !seen.has(U)) pool.unshift(L.team(U));
      const mgrCtl = esc(D.userManager || t('Mánager'));
      const poolRow = tm => `<div class="p5cmp__prow${tm.id === U ? ' is-user' : ''}">
          <span class="p5cmp__pc">${G.crest(tm, 'mini-crest')}</span>
          <b>${esc(tm.name)}</b>
          <i>${tm.id === U ? mgrCtl : esc(t('Ordenador'))}</i>
        </div>`;

      const rail = Object.keys(L.COMPS).filter(k => k !== 'liga').map(k => {
        const c = L.COMPS[k];
        return `<button class="p5railbtn${k === cid ? ' is-on' : ''}" data-open="competicion" data-arg="${k}">
          <span class="p5railbtn__t">${esc(compShort(c))}</span>
          <img class="p5railbtn__ic" src="${c.trophy}" alt="" loading="lazy"></button>`;
      }).join('');

      return {
        tag: compShort(comp), title: t('Equipos en competiciones'), p5: true,
        html: `<div class="p5cmp" style="--cc:${cc}">
          <div class="p5strip p5cmp__strip">
            <img class="p5strip__ic" src="${comp.trophy}" alt="">
            <b>${esc(compName(comp))}</b>
            ${chip}
            <span class="p5sel p5cmp__rsel">${navR(-1)}<span class="p5sel__n">${esc(t(r.name))}</span>${navR(1)}</span>
          </div>
          <div class="p5cmp__main">
            <section class="p5panel p5cmp__play">
              <div class="p5cmp__lbl"><b>${esc(t('Eliminatoria'))}</b></div>
              ${tieBody()}
            </section>
            <section class="p5panel p5cmp__side">
              <div class="p5cmp__lbl"><b>${esc(t('Participantes'))}</b><span>${pool.length} ${t('clubes')}</span></div>
              <div class="p5cmp__pool">${pool.map(poolRow).join('')}</div>
            </section>
            <aside class="p5rail">
              ${rail}
              <button class="p5railbtn p5railbtn--nav" data-open="resultados"><span class="p5railbtn__t">${t('Resultados')}</span></button>
              <button class="p5railbtn p5railbtn--nav" data-open="clasificacion"><span class="p5railbtn__t">${t('Clasificación')}</span></button>
            </aside>
          </div>
          <div class="p5status">${t('Los equipos dirigidos por jugadores muestran su nombre; el resto los controla el ordenador.')}</div>
        </div>`
      };
    },

    fichar(arg) {
      const s = S();
      /* Pestañas del mercado (F-05): Entradas es la agenda de siempre;
         Salidas es el mercado saliente — transferibles propios y las
         ofertas que llegan por ellos. */
      const abiertas = L.transferOffers ? L.transferOffers().filter(o => o.status === 'open').length : 0;
      const tabs = `<div class="opt-tabs" role="tablist">
        <button class="opt-tab${ficharTab !== 'salidas' ? ' is-on' : ''}" role="tab" aria-selected="${ficharTab !== 'salidas'}" data-action="fichar-tab" data-arg="entradas">${t('Fichajes')}</button>
        <button class="opt-tab${ficharTab === 'salidas' ? ' is-on' : ''}" role="tab" aria-selected="${ficharTab === 'salidas'}" data-action="fichar-tab" data-arg="salidas">${t('Salidas')}${abiertas ? ` <span class="opt-tab__n">${abiertas}</span>` : ''}</button>
      </div>`;
      if (ficharTab === 'salidas') {
        return { tag: t('Fichar'), title: t('Ofertas'), p5: true, html: SECTIONS.salidasP5Html() };
      }
      /* F-19: el mapa filtra la agenda por origen — país iluminado y,
         dentro de él, club vendedor. La lista pinta el subconjunto
         elegido; sin filtro es la agenda entera de siempre. */
      const vis = L.visibleTransfers();
      const fvis = fmapCountry
        ? vis.filter(tr => fmapCountryOf(tr) === fmapCountry && (!fmapClub || tr.club === fmapClub))
        : vis;
      /* F2-1a: los informes encargados a la red — tarjeta honesta con
         el cupo real que da la organización del jefe de ojeadores. */
      const focusN = Array.isArray(s.scoutFocus) ? s.scoutFocus.length : 0;
      const focusCap = L.scoutFocusCap ? L.scoutFocusCap() : 0;
      /* La ventana del título es la de la temporada en curso (F-27b: la
         cabecera de pantalla la lleva siempre a la vista — «Verano 1999»
         era la del pack inventado por defecto): verano = primera vuelta,
         invierno = el mercado corto tras el cruce. */
      const winTitle = (s.results || []).length < (L.WINTER_ROUND || 19)
        ? t('Mercado de fichajes · Verano {y}', { y: parseInt(D.season, 10) || 2000 })
        : t('Mercado de fichajes · Invierno {y}', { y: (parseInt(D.season, 10) || 2000) + 1 });
      /* PV-06 — calco PCF5 «JUGADORES A LA VENTA» (~/pcf5-work/real640/
         venta.png + fichar_real.png; cromo de sectec.png): panel blanco
         con la tabla por demarcaciones, rótulos ME/MO/RESCISIÓN/FICHA/
         EDAD (los AÑOS del original eran contrato — dato que la agenda
         no transporta; la edad real sí), y rail con SECRETARIO (pliega
         el panel de búsqueda F-19) + las pestañas del mercado. */
      const POS_SEC = [['POR', 'Porteros'], ['DEF', 'Defensas'], ['MED', 'Medios'], ['DEL', 'Delanteros']];
      const teamOf = tr => (D.teams || []).find(x => x && (x.name === tr.club || x.short === tr.club));
      const rowP5 = tr => {
        const done = s.signed.includes(tr.id);
        /* La negativa del jugador (slice 15) queda visible el resto de
           la temporada — no hay re-intento infinito: el futbolista ya
           dijo que no y su respuesta es de la temporada, no del día. */
        const refused = !done && Array.isArray(s.signRefused) && s.signRefused.includes(tr.id);
        const price = L.transferPrice(tr);
        /* F2-1a: la media se ve como RANGO hasta el informe completo
           (la incertidumbre de la spec, nunca una cifra inventada). */
        const sr = L.scoutRange ? L.scoutRange(tr) : { lo: tr.med, hi: tr.med, med: tr.med, exact: true, stage: 'informe' };
        const enFoco = focusN > 0 && s.scoutFocus.indexOf(tr.id) >= 0;
        const pr = L.potReadEntry ? L.potReadEntry(tr) : null;
        /* F-07: fichar es negociar — la fila abre el modal de la
           operación; una negociación rota deja veto unas semanas y
           la abierta se reanuda donde quedó. */
        const neg = L.negotiationFor ? L.negotiationFor(tr.id) : null;
        const negOpen = neg && neg.status === 'open';
        const negLocked = neg && !negOpen && (neg.closedUntil || 0) > (s.results || []).length;
        const negTxt = done ? 'Fichado' : refused ? 'No quiere venir' : negLocked ? 'En espera' : negOpen ? 'Negociando…' : 'Negociar';
        const can = !done && !refused && !negLocked && price <= s.budget;
        /* F-28 §10: la llamada del agente dejó la entrada en la
           agenda — el sello honesto de que él la ofreció. */
        const agentCall = L.agentCalls && L.agentCalls()[tr.id];
        const rep = L.reportOf ? L.reportOf(tr.id) : null;
        const flags =
          (tr.scout === 'inferior' ? `<b class="mkt-flag">${esc(t('Cantera'))}</b>` : '') +
          (tr.note && tr.note.trim() ? `<b class="mkt-flag">${esc(t(tr.note))}</b>` : '') +
          (rep && rep.kind === 'exp' ? `<b class="item__scouttag">${esc(t('informe de expedición'))}</b>`
            : sr.stage === 'informe' ? `<b class="item__scouttag">${esc(t('informe completo'))}</b>`
            : tr.scout ? `<b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : '') +
          (agentCall ? `<b class="item__scouttag">${esc(t('ofrecido por su agente'))}</b>` : '') +
          (refused ? `<b class="item__refused">${esc(t('no quiere venir'))}</b>` : '') +
          (negLocked ? `<b class="item__refused">${esc(t('negociación rota'))}</b>` : '');
        const tm = teamOf(tr);
        const chip = tm ? G.crest(tm, 'mini-crest p5mkt__chip')
          : `<span class="tag tag--sm pos-${tr.pos}">${esc(t(POS_SHORT[tr.pos] || tr.pos))}</span>`;
        const medRead = sr.exact ? String(sr.med) : `${sr.lo}-${sr.hi}`;
        const starN = clamp(Math.round((sr.exact ? sr.med : (sr.lo + sr.hi) / 2) / 20), 1, 5);
        const clausula = L.buyClauseOf ? L.buyClauseOf(tr) : null;
        return `<div class="item item--mkt${tr.scout ? ' item--scouted' : ''}${done ? ' is-done' : ''}${negOpen ? ' is-neg' : ''}${(refused || negLocked) ? ' is-off' : ''}" data-tr="${tr.id}"${tr.scout ? ` data-scout="${tr.scout}"` : ''}>
          <span class="p5mkt__c">${chip}</span>
          <div class="item__main p5mkt__who"><div class="item__title">${esc(tr.name)}</div>
            <div class="item__sub">${esc(tr.club)}${tr.league ? ` · ${esc(tr.league)}` : ''}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''}</div>
            ${flags ? `<div class="mkt-flags">${flags}</div>` : ''}</div>
          <span class="p5mkt__stars${sr.exact ? '' : ' is-ghost'}" title="${esc(t(sr.exact ? 'Media' : 'Media {n}', { n: medRead }))}">${'★'.repeat(starN)}<i>${'★'.repeat(5 - starN)}</i></span>
          <span class="p5mkt__me"><span class="item__media">${medRead}</span></span>
          <span class="p5mkt__mo">${pr ? (pr.exact ? pr.pot : '≈' + pr.pot) : '·'}</span>
          <span class="p5mkt__clau">${clausula != null ? mMoney(clausula) : '·'}</span>
          <span class="p5mkt__wage">${mMoney1(L.marketWage(tr.med, tr.age))}</span>
          <span class="p5mkt__age">${tr.age != null ? tr.age : '·'}</span>
          <span class="p5mkt__ops"><span class="item__price" data-tip="${esc(t('El {club} pide {n}', { club: tr.club, n: mMoney(price) }))}">${mMoney(price)}</span>
          ${sr.exact ? '' : `<button class="btn btn--ghost btn--small" data-action="tr-scout" data-arg="${tr.id}" title="${esc(t(enFoco ? 'Ojeo encargado: la red lo sigue de cerca' : 'Encargar informe de ojeadores'))}">${esc(t(enFoco ? 'Ojeando' : 'Ojear'))}</button>`}
          <button class="btn p5mkt__neg" data-open="negociar" data-arg="${tr.id}" ${can || negOpen ? '' : 'disabled'}>${t(negTxt)}</button></span></div>`;
      };
      const secRows = POS_SEC.map(([pos, lbl]) => {
        const rows = fvis.filter(tr => tr.pos === pos);
        if (!rows.length) return '';
        return `<div class="p5mkt__sec">${t(lbl)}</div>${rows.map(rowP5).join('')}`;
      }).join('');
      /* Rail del original: SECRETARIO abre el panel de búsqueda del
         secretario técnico (nuestro mapa-filtro F-19 con la figura del
         responsable dentro) y las pestañas del mercado se llevan como
         botones negro+oro (la clase opt-tab conserva el contrato). */
      const rail = `<aside class="p5rail">
        <button class="p5railbtn${fmapOpen ? ' is-on' : ''}" data-action="fichar-sec" aria-expanded="${fmapOpen ? 'true' : 'false'}">
          ${G.icon('i3-scout', 'p5railbtn__ic', PCF.icons3d.viewBox('i3-scout'))}
          <span class="p5railbtn__t">${t('Secretario')}</span></button>
        <button class="p5railbtn p5railbtn--nav opt-tab is-on" role="tab" aria-selected="true" data-action="fichar-tab" data-arg="entradas"><span class="p5railbtn__t">${t('Fichajes')}</span></button>
        <button class="p5railbtn p5railbtn--nav opt-tab" role="tab" aria-selected="false" data-action="fichar-tab" data-arg="salidas"><span class="p5railbtn__t">${t('Salidas')}</span>${abiertas ? ` <span class="opt-tab__n">${abiertas}</span>` : ''}</button>
        <div class="p5mkt__info">
          ${kpiCard('i3-cash', t('Presupuesto de fichajes'), `${fmtMoney(s.budget)} ${unitM()}`, t('{u} disponibles', { u: unitW() }))}
          ${kpiCard('i3-stadium', t('Caja del club'), `${mMoney(s.money)}`, t('saldo total'))}
          ${kpiCard('i3-sign', t('Fichados'), s.signed.length, t('esta temporada'))}
          ${kpiCard('i3-scout', t('Informes de ojeadores'), `${focusN}/${focusCap}`, t('en curso'))}
        </div>
      </aside>`;
      return {
        tag: t('Fichar'), title: winTitle, p5: true,
        html: `<div class="p5mkt">
          <div class="p5mkt__main">
            <div class="p5bar"><span class="p5bar__t">${t('Jugadores a la venta')}</span>
              <span class="p5mkt__bud">${t('Presupuesto de fichajes')}: <b>${fmtMoney(s.budget)} ${unitM()}</b></span></div>
            ${fmapHtml(vis)}
            <div class="p5panel p5mkt__panel">
              <div class="p5mkt__head">
                <span class="p5mkt__h p5mkt__h--who">${t('Jugador')}</span>
                <span class="p5mkt__h"></span>
                <span class="p5mkt__h">${t('ME')}</span>
                <span class="p5mkt__h">${t('MO')}</span>
                <span class="p5mkt__h p5mkt__h--red">${t('Rescisión')}</span>
                <span class="p5mkt__h">${t('Ficha semanal')}</span>
                <span class="p5mkt__h">${t('Edad')}</span>
                <span class="p5mkt__h"></span>
              </div>
              <div class="list p5mkt__list">${fvis.length ? secRows : `<p class="note">${esc(t('Sin jugadores de {o} en la agenda.', { o: fmapClub || fmapName(fmapCountry) }))}</p>`}</div>
            </div>
            <div class="p5status">${(() => {
              const ocultos = (D.transfers || []).filter(tr => tr.scout).length - L.visibleTransfers().filter(tr => tr.scout).length;
              return ocultos > 0 ? `<span class="list__foot">${esc(t('{n} jugadores sin rastrear — un mejor ojeador ampliaría la agenda.', { n: ocultos }))}</span>` : '';
            })()}</div>
          </div>
          ${rail}
        </div>`
      };
    },

    /* Salidas (F-05): nombre propio de sección para que los avisos del
       feed aterricen en la pestaña del mercado saliente — fuerza la
       pestaña y delega en la vista de Fichar. */
    salidas(arg) {
      ficharTab = 'salidas';
      return SECTIONS.fichar(arg);
    },

    /* PV-07 — calco de la pantalla OFERTAS de PCF5
       (~/pcf5-work/real640/ofertas.png): columna izquierda con las
       pestañas verticales de ámbito (tu país / EUROPA), el mapa con
       las banderas clavadas sobre los países de la bolsa, la banda
       negra y el panel blanco de escudos; columna derecha con el panel
       blanco «ME ROL» del negocio vendedor — ofertas recibidas,
       transferibles y derechos de recompra — y el rail de divisiones.
       El clic en un escudo filtra las ofertas a ese comprador (su badge
       oro cuenta las abiertas); el clic en el mapa filtra la rejilla
       de escudos por país. */
    salidasP5Html() {
      const s = S();
      const T = (s.transfers && typeof s.transfers === 'object') ? s.transfers : { listed: {} };
      const week = (s.results || []).length;
      const offersAll = L.transferOffers ? L.transferOffers() : [];
      const listed = Object.keys(T.listed || {});
      const vendidos = offersAll.filter(o => o.status === 'sold').length;
      const winOpen = L.transferWindowOpen ? L.transferWindowOpen() : true;
      const abiertas = offersAll.filter(o => o.status === 'open').length;
      const pools = ofrPools();
      if (!pools.some(p => p[0] === ofrPool)) ofrPool = pools[0][0];
      const pool = pools.find(p => p[0] === ofrPool);
      const clubes = (pool[2] || []).filter(tm => tm && (!ofrCountry || ofrCountryOf(tm) === ofrCountry));
      const offers = ofrClub ? offersAll.filter(o => o.clubId === ofrClub) : offersAll;
      const allTeams = [...(D.teams || []), ...(D.segundaTeams || []), ...(D.uefaTeams || [])];
      const clubSel = ofrClub ? allTeams.find(x => x.id === ofrClub) : null;
      const offersPorClub = {};
      offersAll.forEach(o => { if (o.status === 'open') offersPorClub[o.clubId] = (offersPorClub[o.clubId] || 0) + 1; });
      const hayEuro = (D.uefaTeams || []).length > 0;
      const paisName = fmapName(String(D.country || ''));

      const estadoChip = o => o.status === 'sold' ? `<span class="status status--ok">${t('Vendido')}</span>`
        : o.status === 'clause' ? `<span class="status status--bad">${t('Cláusula ejecutada')}</span>`
        : o.status === 'rejected' ? `<span class="status">${t('Rechazada')}</span>`
        : o.status === 'refused' ? `<span class="status status--bad">${t('El jugador dijo que no')}</span>`
        : o.status === 'withdrawn' ? `<span class="status">${t('Retirada')}</span>`
        : o.status === 'closed' ? `<span class="status">${t('Cerrada')}</span>`
        : `<span class="status">${t('Caducada')}</span>`;

      const offerRow = o => {
        const restan = Math.max(0, o.expires - week);
        const tmBuyer = o.clubId ? L.team(o.clubId) : null;
        const sub = (o.status === 'clause'
          ? t('el {club} ejecutó la cláusula de rescisión', { club: o.clubName })
          : t('el {club} ofrece', { club: o.clubName }));
        const flags = (o.status !== 'clause' && !o.listed ? `<b class="mkt-flag mkt-flag--warn">${esc(t('no estaba en venta'))}</b>` : '')
          + (o.rounds ? `<b class="mkt-flag">${esc(t('ya subió una vez'))}</b>` : '')
          + (o.status === 'open' ? `<b class="mkt-flag mkt-flag--${restan <= 1 ? 'bad' : 'warn'}">${esc(t(restan <= 1 ? 'caduca esta semana' : 'caduca en {n} semanas', { n: restan }))}</b>` : '');
        return `<div class="item item--mkt p5ofr__row" data-sale="${o.id}">${mktFaceHtml(o.pid, o.pos)}
          <div class="item__main"><div class="item__title">${esc(o.name)}</div>
            <div class="item__sub">${tmBuyer ? G.crest(tmBuyer, 'mini-crest mkt-crest') : ''}${esc(sub)}</div>
            ${flags ? `<div class="mkt-flags">${flags}</div>` : ''}</div>
          <span class="p5ofr__me">${o.med}</span><span class="p5ofr__rol">${esc(t(POS_SHORT[o.pos] || o.pos || '—'))}</span>
          <span class="p5ofr__amt">${mMoney(o.amount)}</span>
          <div class="item__side">${o.status === 'open'
            ? `<div class="item__btns"><button class="btn" data-open="negociar" data-arg="sale:${o.id}">${t('Negociar')}</button>
               <button class="btn btn--go" data-action="sale-accept" data-arg="${o.id}">${t('Vender')}</button>
               <button class="btn btn--ghost" data-action="sale-reject" data-arg="${o.id}">${t('Rechazar')}</button></div>`
            : estadoChip(o)}</div></div>`;
      };

      const secOfertas = `<div class="p5ofr__sec">${t('Ofertas recibidas por tus jugadores')}${clubSel
          ? ` <b class="p5ofr__unf" data-action="ofr-club" data-arg="" title="${esc(t('Ver todas'))}">${esc(clubSel.short || clubSel.name)} ×</b>` : ''}</div>`
        + (offers.length ? offers.map(offerRow).join('')
          : `<p class="note">${esc(t(clubSel ? 'Este club no ha llamado todavía.' : 'Sin ofertas recibidas aún.'))}</p>`);

      const secLista = `<div class="p5ofr__sec">${t('Jugadores a la venta')}</div>`
        + (listed.length ? listed.map(pid => {
            const p = L.player(pid);
            if (!p) return '';
            const pr = T.listed[pid] && T.listed[pid].price;
            return `<div class="item item--mkt p5ofr__row">${mktFaceHtml(p.id, p.pos)}
              <div class="item__main"><div class="item__title">${esc(p.name)}</div>
                <div class="item__sub">${pr ? esc(t('precio orientativo {n}', { n: mMoney(pr) })) : esc(t('escuchando ofertas'))}</div></div>
              <span class="p5ofr__me">${p.med}</span><span class="p5ofr__rol">${esc(t(POS_SHORT[p.pos] || p.pos))}</span>
              <span class="p5ofr__amt">${pr ? mMoney(pr) : '·'}</span>
              <div class="item__side"><button class="btn btn--ghost" data-action="transfer-unlist" data-arg="${p.id}">${t('Quitar de la lista')}</button></div></div>`;
          }).join('')
          : `<p class="note">${esc(t('Nadie está en la lista de transferibles: se marca a cada jugador desde su ficha en Plantilla.'))}</p>`);

      const bbs = L.buyBackList ? L.buyBackList() : [];
      const secBb = bbs.length ? `<div class="p5ofr__sec">${t('Derechos de recompra')}</div>` + bbs.map(b => {
        const tmBb = b.clubId ? L.team(b.clubId) : null;
        return `<div class="item item--mkt p5ofr__row" data-buyback="${b.pid}">${mktFaceHtml(b.pid, b.pos)}
          <div class="item__main"><div class="item__title">${esc(b.name)}</div>
            <div class="item__sub">${tmBb ? G.crest(tmBb, 'mini-crest mkt-crest') : ''}${b.ours
              ? esc(t('lo puedes recuperar del {club} por {n} · hasta {y}', { club: b.club, n: mMoney(b.price), y: b.until }))
              : esc(t('el {club} puede recomprarlo por {n} · hasta {y}', { club: b.club, n: mMoney(b.price), y: b.until }))}</div></div>
          <span class="p5ofr__me">${b.med != null ? b.med : '·'}</span><span class="p5ofr__rol">${b.pos ? esc(t(POS_SHORT[b.pos] || b.pos)) : '·'}</span>
          <span class="p5ofr__amt">${mMoney(b.price)}</span>
          <div class="item__side">${b.ours ? `<button class="btn" data-action="buyback-exec" data-arg="${b.pid}"${b.can ? '' : ' disabled'}>${t('Ejecutar recompra')}</button>` : ''}</div></div>`;
      }).join('') : '';

      const crestBtn = tm => {
        const n = offersPorClub[tm.id] || 0;
        return `<button class="p5ofr__club${ofrClub === tm.id ? ' is-on' : ''}${n ? ' has' : ''}" data-action="ofr-club" data-arg="${esc(String(tm.id))}" title="${esc(tm.name)}">
          ${G.crest(tm, 'mini-crest')}${n ? `<b class="p5ofr__n">${n}</b>` : ''}</button>`;
      };

      const rail = `<aside class="p5rail">
        ${pools.map(([pid, lbl]) => `<button class="p5railbtn${ofrPool === pid ? ' is-on' : ''}" data-action="ofr-pool" data-arg="${pid}"><span class="p5railbtn__t">${esc(lbl)}</span></button>`).join('')}
        <button class="p5railbtn p5railbtn--nav opt-tab" role="tab" aria-selected="false" data-action="fichar-tab" data-arg="entradas"><span class="p5railbtn__t">${t('Fichajes')}</span></button>
        <button class="p5railbtn p5railbtn--nav opt-tab is-on" role="tab" aria-selected="true" data-action="fichar-tab" data-arg="salidas"><span class="p5railbtn__t">${t('Salidas')}</span>${abiertas ? ` <span class="opt-tab__n">${abiertas}</span>` : ''}</button>
        <div class="p5mkt__info">
          ${kpiCard('i3-sign', t('Transferibles'), listed.length, t('en la lista'))}
          ${kpiCard('i3-decisions', t('Ofertas abiertas'), abiertas, t('por decidir'))}
          ${kpiCard('i3-cash', t('Vendidos'), vendidos, t('esta temporada'))}
        </div>
      </aside>`;

      return `<div class="p5ofr">
        <div class="p5ofr__main">
          <div class="p5ofr__mapbox">
            <div class="p5ofr__vts">
              <button class="p5ofr__vt${ofrScope === 'pais' ? ' is-on' : ''}" data-action="ofr-scope" data-arg="pais"><span>${esc(paisName)}</span></button>
              ${hayEuro ? `<button class="p5ofr__vt${ofrScope === 'europa' ? ' is-on' : ''}" data-action="ofr-scope" data-arg="europa"><span>${t('Europa')}</span></button>` : ''}
            </div>
            <div class="p5ofr__map"><div data-ofmap></div></div>
          </div>
          <div class="p5ofr__strip"><i></i><i></i><i></i></div>
          <div class="p5panel p5ofr__clubs">
            <div class="p5ofr__pool">${esc(pool[1])}${ofrCountry ? ` · ${esc(fmapName(ofrCountry))}` : ''}</div>
            <div class="p5ofr__grid">${clubes.map(crestBtn).join('') || `<p class="note">${esc(t('Sin clubes en esta zona.'))}</p>`}</div>
          </div>
          <div class="p5status"><span class="p5ofr__win${winOpen ? ' is-open' : ''}"></span>${esc(winOpen ? t('Mercado abierto') : t('Mercado cerrado · solo cláusulas'))}</div>
        </div>
        <div class="p5ofr__side">
          <div class="p5panel p5ofr__list">
            <div class="p5ofr__head">
              <span class="p5ofr__h p5ofr__h--who">${t('Jugador')}</span>
              <span class="p5ofr__h p5ofr__h--red">${t('ME')}</span>
              <span class="p5ofr__h">${t('Rol')}</span>
              <span class="p5ofr__h p5ofr__h--red">${t('Oferta')}</span>
              <span class="p5ofr__h"></span>
            </div>
            <div class="list p5ofr__rows">${secOfertas}${secLista}${secBb}</div>
          </div>
          ${rail}
        </div>
      </div>`;
    },

    /* Filas de ofertas de venta, compartidas por Salidas y Decisiones:
       abiertas con Vender/Rechazar directos y Negociar — que sienta la
       contraoferta en la mesa compartida (F-08, modal de negociación) —
       decididas con su chip de estado.
       anchor es el atributo de anclaje del ítem (data-sale en Salidas,
       data-offer en Decisiones — el del feed llega por Salidas). */
    saleOffersHtml(anchor) {
      const offers = L.transferOffers ? L.transferOffers() : [];
      if (!offers.length) return '';
      const week = (S().results || []).length;
      const estadoChip = o => o.status === 'sold' ? `<span class="status status--ok">${t('Vendido')}</span>`
        : o.status === 'clause' ? `<span class="status status--bad">${t('Cláusula ejecutada')}</span>`
        : o.status === 'rejected' ? `<span class="status">${t('Rechazada')}</span>`
        : o.status === 'refused' ? `<span class="status status--bad">${t('El jugador dijo que no')}</span>`
        : o.status === 'withdrawn' ? `<span class="status">${t('Retirada')}</span>`
        : o.status === 'closed' ? `<span class="status">${t('Cerrada')}</span>`
        : `<span class="status">${t('Caducada')}</span>`;
      const rows = offers.map(o => {
        const restan = Math.max(0, o.expires - week);
        const tmBuyer = o.clubId ? L.team(o.clubId) : null;
        const sub = (o.status === 'clause'
          ? t('el {club} ejecutó la cláusula de rescisión', { club: o.clubName })
          : t('el {club} ofrece', { club: o.clubName }));
        const flags = (o.status !== 'clause' && !o.listed ? `<b class="mkt-flag mkt-flag--warn">${esc(t('no estaba en venta'))}</b>` : '')
          + (o.rounds ? `<b class="mkt-flag">${esc(t('ya subió una vez'))}</b>` : '')
          + (o.status === 'open' ? `<b class="mkt-flag mkt-flag--${restan <= 1 ? 'bad' : 'warn'}">${esc(t(restan <= 1 ? 'caduca esta semana' : 'caduca en {n} semanas', { n: restan }))}</b>` : '');
        return `<div class="item item--mkt" data-${anchor || 'sale'}="${o.id}">${mktFaceHtml(o.pid, o.pos)}
          <div class="item__main"><div class="item__title">${esc(o.name)} <span class="item__media">${t('Media {n}', { n: o.med })}</span></div>
          <div class="item__sub">${tmBuyer ? G.crest(tmBuyer, 'mini-crest mkt-crest') : ''}${esc(sub)}</div>
          ${flags ? `<div class="mkt-flags">${flags}</div>` : ''}</div>
          <div class="item__side"><span class="item__price">${mMoney(o.amount)}</span>
          ${o.status === 'open'
            ? `<div class="item__btns"><button class="btn" data-open="negociar" data-arg="sale:${o.id}">${t('Negociar')}</button>
               <button class="btn btn--go" data-action="sale-accept" data-arg="${o.id}">${t('Vender')}</button>
               <button class="btn btn--ghost" data-action="sale-reject" data-arg="${o.id}">${t('Rechazar')}</button></div>`
            : estadoChip(o)}</div></div>`;
      }).join('');
      return `<div class="field"><span class="field__label">${t('Ofertas recibidas por tus jugadores')}</span>
        <div class="list">${rows}</div></div>`;
    },

    /* Negociación de fichaje (factory F-07, spec negociacion): el modal
       compartido del mercado — cabecera del jugador, panel del club
       (tramo 1), panel del jugador (tramo 2), historial de rondas
       narradas y plazo restante. La misma pieza que usará el tramo de
       ventas cuando la contraoferta se siente a esta mesa (F-08). */
    negociar(tid) {
      /* Mesa compartida (F-08): el prefijo sale: sienta la contraoferta
         de una oferta entrante en este mismo modal. */
      if (typeof tid === 'string' && tid.indexOf('sale:') === 0) {
        return SECTIONS.negociarVenta(tid.slice(5));
      }
      const s = S();
      const tr = (D.transfers || []).find(x => x.id === tid);
      if (!tr || !L.negotiationOpen) {
        return { tag: t('Fichar'), title: t('Negociación'), html: `<p class="note">${t('Jugador no encontrado.')}</p>` };
      }
      const res = L.negotiationOpen(tid);
      const sr = L.scoutRange ? L.scoutRange(tr) : { lo: tr.med, hi: tr.med, med: tr.med, exact: true };
      /* F2-1b: el informe recibido queda en la ficha — media real,
         potencial (si la entrada lo transporta) y valor tasado, con su
         procedencia y su semana. */
      const rep = L.reportOf ? L.reportOf(tr.id) : null;
      const repHtml = rep ? `<p class="neg__report"><b>${esc(t('Informe de ojeadores'))}</b> · ${esc(fmapName(rep.zone))} · ${esc(t('Semana {n}', { n: rep.week }))} — ${esc(t('Media {n}', { n: rep.med }))}${rep.pot != null ? ` · ${esc(t('Potencial {n}', { n: rep.pot }))}` : ''} · ${esc(t('valor {v}', { v: mMoney(rep.price) }))}</p>` : '';
      const tmSeller = (D.teams || []).find(x => x.name === tr.club || x.short === tr.club);
      /* PV-08: la cabecera se compone como una fila de la tabla de
         JUGADORES A LA VENTA — cara, nombre, estrellas de la media
         leída y el escudo del vendedor en marco metálico. */
      const starN = clamp(Math.round((sr.exact ? sr.med : (sr.lo + sr.hi) / 2) / 20), 1, 5);
      const cab = `<div class="neg__head">
        ${mktFaceHtml(tr.id, tr.pos, true)}
        <div class="neg__who"><b>${esc(tr.name)}</b>
          <span class="neg__stars${sr.exact ? '' : ' is-ghost'}">${'★'.repeat(starN)}<i>${'★'.repeat(5 - starN)}</i></span>
          <span>${esc(tr.club)}${tr.league ? ` · ${esc(tr.league)}` : ''}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''} · ${t('Media {n}', { n: sr.exact ? String(sr.med) : `${sr.lo}-${sr.hi}` })}</span></div>
        ${tmSeller ? `<span class="neg__club">${G.crest(tmSeller, 'mini-crest mini-crest--lg')}<small>${esc(tmSeller.short || tmSeller.name)}</small></span>` : ''}
      </div>${repHtml}`;
      const fin = (txt) => ({ tag: t('Fichar'), title: t('Negociación · {name}', { name: tr.name }), cls: 'modal--neg5', html: cab + `<p class="note">${txt}</p>` });
      if (res === 'signed') return fin(t('{name} ya es jugador del {u}.', { name: tr.name, u: L.team(U).name }));
      if (res === 'refused') return fin(t('{name} no quiere fichar por el {u} esta temporada.', { name: tr.name, u: L.team(U).name }));
      if (res === 'locked') {
        const n0 = L.negotiationFor(tr.id);
        const restan = Math.max(0, (n0 && n0.closedUntil || 0) - (s.results || []).length);
        return fin(t('La negociación quedó rota: el {club} no volverá a la mesa hasta dentro de {n} semanas.', { club: tr.club, n: restan }));
      }
      const n = res;
      if (!n || n.status !== 'open') return fin(t('La negociación no está disponible ahora mismo.'));
      const week = (s.results || []).length;
      const restan = Math.max(0, n.expires - week);
      const hint = L.negotiationHint ? L.negotiationHint(n) : null;
      const clausula = L.buyClauseOf ? L.buyClauseOf(tr) : null;
      const dirOk = !!(s.staff2 && s.staff2.director);
      const cfg = (window.STAFFDEF && STAFFDEF.NEGOT) || {};
      /* Tramo 1 — el club: la petición viva, la lectura del secretario
         (o la ceguera honesta de la vacante), la oferta con sus
         variables y el clausulazo que salta el regateo. */
      let clubHtml = '';
      if (n.phase === 'club') {
        const sellOnOpts = [];
        for (let p = 0; p <= (cfg.sellOnMax || 20); p += (cfg.sellOnStep || 5)) sellOnOpts.push(p);
        clubHtml = `<div class="neg__pane">
          <div class="neg__pane-title">${t('Tramo 1 · el club')}</div>
          ${n.pending
            ? `<p class="note">${t('Oferta enviada: sin director deportivo la respuesta del {club} llega la próxima jornada de liga.', { club: n.club })}</p>`
            : `<p class="neg__ask">${t('El {club} pide {n}', { club: n.club, n: `<b class="neg__fig">${mMoney(n.ask)}</b>` })}${n.lastOffer ? ` · <span class="neg__last">${t('tu última oferta: {n}', { n: mMoney(n.lastOffer) })}</span>` : ''}</p>
          ${hint
            ? `<p class="note">${t('Tu secretario estima que bajarán hasta {a}–{b}.', { a: mMoney(hint.lo), b: mMoney(hint.hi) })}</p>`
            : `<p class="note">${t('Sin secretario técnico negocias a ciegas: nadie lee el techo del club.')}</p>`}
          <div class="neg__form">
            <label class="neg__fld"><span>${t('Tu oferta')} (${unitM()})</span>
              <input class="neg__in" type="number" min="${useEuros() ? '0.1' : '5'}" step="${useEuros() ? '0.1' : '5'}" data-negbid value="${moneyOut(Math.max(5, Math.round(n.ask * 0.92 / 5) * 5))}"></label>
            <label class="neg__fld"><span>${t('Plazos')}</span>
              <select class="neg__in" data-negterms>${[1, 2, 3].map(k =>
                `<option value="${k}"${k === (n.terms || 1) ? ' selected' : ''}>${k === 1 ? t('Al contado') : t('{n} plazos', { n: k })}</option>`).join('')}</select></label>
            <label class="neg__fld"><span>${t('% futura venta')}</span>
              <select class="neg__in" data-negsellon ${dirOk ? '' : 'disabled'}>${sellOnOpts.map(p =>
                `<option value="${p}"${p === (n.sellOn || 0) ? ' selected' : ''}>${p}%</option>`).join('')}</select></label>
            <label class="neg__fld"><span>${t('Recompra del vendedor')}</span>
              <select class="neg__in" data-negbuyback ${dirOk ? '' : 'disabled'}>
                <option value="0">${t('Sin cláusula de recompra')}</option>
                <option value="1"${n.buyBack ? ' selected' : ''}>${t('Sí · {p}% del precio pactado', { p: Math.round((cfg.buyBackK || 1.4) * 100) })}</option>
              </select></label>
          </div>
          ${dirOk ? '' : `<p class="note">${t('El % de futura venta y la recompra solo entran en la mesa con un director deportivo.')}</p>`}
          ${n.buyBack ? `<p class="note">${t('Con la recompra ofrecida el {club} baja su petición de hoy — se reserva el derecho de recuperarlo más caro.', { club: n.club })}</p>` : ''}
          <div class="neg__actions">
            <button class="btn btn--go" data-action="neg-bid" data-arg="${n.id}">${t('Ofertar')}</button>
            ${clausula != null ? `<button class="btn" data-action="neg-clause" data-arg="${n.id}" ${clausula > s.budget || clausula > s.money ? 'disabled' : ''}>${t('Pagar cláusula')} · ${mMoney(clausula)}</button>` : ''}
            <button class="btn btn--ghost" data-action="neg-walk" data-arg="${n.id}">${t('Abandonar')}</button>
          </div>
          ${clausula != null ? `<p class="note">${t('Pagar la cláusula de rescisión salta el regateo con el club: solo quedará el contrato del jugador.')}</p>` : ''}`}
        </div>`;
      }
      /* Tramo 2 — el jugador: el traspaso ya pactado y el contrato que
         el representante sopesa contra su ficha de mercado. */
      let playerHtml = '';
      if (n.phase === 'player') {
        const ref = L.marketWage(tr.med, tr.age);
        /* F-28 §7-§9: la mesa la lleva el agente — comisión sembrada
           sobre el precio pactado, rebajada por el director, y si es de
           trato duro encarece la ficha de referencia. */
        const fee = L.agentFeeEff ? L.agentFeeEff(n) : (n.agentFee || 0);
        const hard = n.agent && typeof n.agent.grip === 'number' && n.agent.grip >= (cfg.agentHard ?? 0.66);
        playerHtml = `<div class="neg__pane neg__pane--player">
          <div class="neg__pane-title">${t('Tramo 2 · el jugador')}</div>
          <p class="neg__ask">${t('Traspaso acordado: {n}', { n: `<b class="neg__fig">${mMoney(n.agreed)}</b>` })}${n.viaClause ? ` · ${t('por cláusula')}` : ''}${(n.terms || 1) > 1 ? ` · ${t('en {n} plazos', { n: n.terms })}` : ''}${n.sellOn ? ` · ${t('+{p}% de una reventa', { p: n.sellOn })}` : ''}${n.buyBack ? ` · ${t('con recompra del {club}', { club: n.club })}` : ''}</p>
          ${n.agent ? `<p class="note">${t('Su agente, {agent}, pide una comisión de {n} por la operación.', { agent: n.agent.name, n: mMoney(n.agentFee || 0) })}${fee > 0 && fee < (n.agentFee || 0) ? ` ${t('Tu director la negocia: queda en {m}.', { m: mMoney(fee) })}` : (n.agentFee || 0) > 0 ? ` ${t('Sin rebaja: se paga entera.')}` : ''}${hard ? ` ${t('De trato duro: exige más ficha de la referencia.')}` : ''}</p>` : ''}
          <p class="note">${t('Su ficha de referencia es de {n} a la semana.', { n: mMoney(ref) })}${n.wageAsk ? ` ${t('Su representante pide {n}.', { n: mMoney(n.wageAsk) })}` : ''} ${t('Garantizarle un rol rebaja su exigencia de ficha.')}</p>
          <div class="neg__form">
            <label class="neg__fld"><span>${t('Ficha semanal')} (${unitM()})</span>
              <input class="neg__in" type="number" min="0.1" step="${useEuros() ? '0.1' : '5'}" data-negwage value="${moneyOut(Math.round((n.wageAsk || ref) * 10) / 10)}"></label>
            <label class="neg__fld"><span>${t('Años de contrato')}</span>
              <select class="neg__in" data-negyears>${[1, 2, 3, 4, 5].map(y =>
                `<option value="${y}"${y === 3 ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
            <label class="neg__fld"><span>${t('Rol prometido')}</span>
              <select class="neg__in" data-negprom>
                <option value="">${t('Sin promesa de rol')}</option>
                ${['rotacion', 'titular', 'indispensable'].map(r => {
                  const vcfg = (window.STAFFDEF && STAFFDEF.VESTUARIO) || {};
                  const disc = (vcfg.promDisc || {})[r] || 0;
                  const ROL = { rotacion: 'rotación', titular: 'titular', indispensable: 'indispensable' };
                  return `<option value="${r}">${t(ROL[r])} · −${Math.round(disc * 100)}%</option>`;
                }).join('')}
              </select></label>
          </div>
          <div class="neg__actions">
            <button class="btn btn--go" data-action="neg-sign" data-arg="${n.id}">${t('Ofrecer contrato')}</button>
            <button class="btn btn--ghost" data-action="neg-walk" data-arg="${n.id}">${t('Abandonar')}</button>
          </div>
        </div>`;
      }
      /* Historial de rondas narradas — la conversación tal como pasó. */
      const LOG_TXT = {
        open: p => t('El {club} se sienta a negociar por {name}.', p),
        bid: p => p.bb ? t('Ofreces {n} millones con recompra para el vendedor.', p) : t('Ofreces {n} millones.', p),
        sent: () => t('El club recibe la oferta: sin director deportivo, la respuesta llega la próxima jornada.'),
        counter: p => t('Ronda {r}/{m} — el club baja su petición a {n} millones.', p),
        accept: p => t('El {club} acepta {n} millones: queda el contrato del jugador.', p),
        clause: p => t('Ejecutas la cláusula de rescisión: {n} millones sin regateo.', p),
        withdrawn: () => t('El club se retira de la negociación.'),
        broken: () => t('Las negociaciones se rompen: no hubo acuerdo en el precio.'),
        wagecounter: p => p.agent
          ? t('Ronda {r}/{m} — {agent} pide {n} millones a la semana.', p)
          : t('Ronda {r}/{m} — el representante pide {n} millones a la semana.', p),
        agent: p => t('Su agente {agent} se sienta a la mesa: pide {n} de comisión.', p),
        agentfee: p => t('{agent} cobra {n} millones de comisión.', p),
        buyback: p => t('El {club} se reserva una recompra por {n} hasta {y}.', p),
        signed: p => t('Firma cerrada: {n} millones y una ficha de {w} durante {y} años.', p),
        expired: () => t('El plazo expiró: el club retira la operación de la mesa.'),
        walk: () => t('Abandonas la negociación.'),
      };
      const logHtml = (n.log || []).length
        ? `<div class="neg__log"><div class="neg__pane-title">${t('La conversación')}</div>
            <ul class="neg__log-list">${n.log.map(e => `<li>${esc((LOG_TXT[e.k] || (() => e.k))(e.params || {}))}</li>`).join('')}</ul></div>`
        : '';
      return {
        tag: t('Fichar'), title: t('Negociación · {name}', { name: tr.name }), cls: 'modal--neg5',
        html: `${cab}
          <p class="neg__deadline">${t(restan <= 1 ? 'El club se retira de la mesa esta semana' : 'Plazo de la operación: {n} semanas', { n: restan })}</p>
          ${clubHtml}${playerHtml}${logHtml}`
      };
    },

    /* La otra orilla de la mesa compartida (F-08, spec mercado-ventas
       §Flujo «Modal de negociación: cifra del CPU, tu contra, respuesta,
       plazo»): la oferta entrante se negocia aquí — el comprador con su
       cifra viva, la lectura del secretario de su techo (o la ceguera
       honesta), el aviso del % de reventa que aún debes al club origen,
       tu contra en la unidad visible, las acciones y la conversación
       narrada ronda a ronda. */
    negociarVenta(oid) {
      const s = S();
      const o = (L.transferOffers ? L.transferOffers() : []).find(x => x.id === oid);
      if (!o) {
        return { tag: t('Salidas'), title: t('Negociación'), html: `<p class="note">${t('La oferta ya no existe.')}</p>` };
      }
      const week = (s.results || []).length;
      const restan = Math.max(0, o.expires - week);
      const tmBuyer = o.clubId ? L.team(o.clubId) : null;
      /* PV-09: mismas estrellas de la cabecera de la mesa compradora —
         aquí la media siempre es exacta (el jugador es nuestro). */
      const starN = clamp(Math.round(o.med / 20), 1, 5);
      const cab = `<div class="neg__head">
        ${mktFaceHtml(o.pid, o.pos, true)}
        <div class="neg__who"><b>${esc(o.name)}</b>
          <span class="neg__stars">${'★'.repeat(starN)}<i>${'★'.repeat(5 - starN)}</i></span>
          <span>${esc(L.team(U).name)}${o.age != null ? ` · ${o.age} ${esc(t('años'))}` : ''} · ${t('Media {n}', { n: o.med })}</span></div>
        ${tmBuyer ? `<span class="neg__club">${G.crest(tmBuyer, 'mini-crest mini-crest--lg')}<small>${esc(tmBuyer.short || tmBuyer.name)}</small></span>` : ''}
      </div>`;
      /* El club comprador: oferta viva, lectura del techo, obligación de
         reventa y tu contra con las tres salidas de la mesa. */
      let paneHtml = '';
      if (o.status === 'open') {
        const hint = L.saleHint ? L.saleHint(o) : null;
        const so = s.futureSellOn && s.futureSellOn[o.pid];
        const neto = so ? Math.round(o.amount * (1 - so.pct / 100) * 10) / 10 : null;
        paneHtml = `<div class="neg__pane">
          <div class="neg__pane-title">${t('El club comprador')}</div>
          <p class="neg__ask">${t('El {club} ofrece {n}', { club: o.clubName, n: `<b class="neg__fig">${mMoney(o.amount)}</b>` })}${o.listed ? '' : ` · <span class="neg__last">${t('no estaba en venta')}</span>`}${o.rounds ? ` · <span class="neg__last">${t('ya subió una vez')}</span>` : ''}</p>
          ${hint
            ? `<p class="note">${t('Tu secretario estima que llegarán hasta {a}–{b}.', { a: mMoney(hint.lo), b: mMoney(hint.hi) })}</p>`
            : `<p class="note">${t('Sin secretario técnico negocias a ciegas: nadie lee el techo del comprador.')}</p>`}
          ${so ? `<p class="note">${t('Ojo: el {origen} cobrará el {p}% de la venta por el pacto de su fichaje — de {n} quedarían {m} netos.', { origen: so.to, p: so.pct, n: mMoney(o.amount), m: mMoney(neto) })}</p>` : ''}
          <div class="neg__form">
            <label class="neg__fld"><span>${t('Tu contraoferta')} (${unitM()})</span>
              <input class="neg__in" type="number" min="${useEuros() ? '0.1' : '5'}" step="${useEuros() ? '0.1' : '5'}" data-counter="${o.id}" value="${moneyOut(Math.max(o.amount + 5, Math.round(o.amount * 1.1 / 5) * 5))}"></label>
            <label class="neg__fld"><span>${t('Recompra a tu favor')}</span>
              <select class="neg__in" data-salebuyback="${o.id}">
                <option value="0">${t('Sin cláusula de recompra')}</option>
                <option value="1"${o.buyBack ? ' selected' : ''}>${t('Sí · {p}% del precio final', { p: Math.round(((window.STAFFDEF && STAFFDEF.NEGOT && STAFFDEF.NEGOT.buyBackSaleK) || 1.4) * 100) })}</option>
              </select></label>
          </div>
          <p class="note">${t('Con recompra pactada podrás recuperarlo al precio fijado durante dos temporadas.')}</p>
          <div class="neg__actions">
            <button class="btn btn--go" data-action="sale-accept" data-arg="${o.id}">${t('Vender')}</button>
            <button class="btn" data-action="sale-counter" data-arg="${o.id}">${t('Contraofertar')}</button>
            <button class="btn btn--ghost" data-action="sale-reject" data-arg="${o.id}">${t('Rechazar')}</button>
          </div>
        </div>`;
      } else {
        const finTxt = o.status === 'sold' ? t('Venta cerrada: {n} millones del {club}.', { n: mMoney(o.amount), club: o.clubName })
          : o.status === 'clause' ? t('El {club} ejecutó la cláusula de rescisión por {n}.', { club: o.clubName, n: mMoney(o.amount) })
          : o.status === 'rejected' ? t('Oferta rechazada.')
          : o.status === 'refused' ? t('{name} dijo que no a esta salida.', { name: o.name })
          : o.status === 'withdrawn' ? t('El {club} se retiró de la negociación.', { club: o.clubName })
          : o.status === 'closed' ? t('La oferta se cerró al vender al jugador.')
          : t('La oferta caducó sin respuesta.');
        paneHtml = `<div class="neg__pane"><div class="neg__pane-title">${t('El club comprador')}</div><p class="note">${esc(finTxt)}</p></div>`;
      }
      /* La conversación de la oferta — los hechos se narran donde nacen
         (league.js empuja cada entrada al o.log). */
      const SALE_LOG_TXT = {
        offer: p => t('El {club} ofrece {n} millones por {name}.', p),
        counter_bid: p => t('Pides {n} millones.', p),
        improve: p => t('El {club} sube a {n} millones: dice que es su última palabra.', p),
        sold: p => t('{club} paga {n} millones: traspaso cerrado.', p),
        sellon: p => t('El {origen} cobra {n} millones por el {p}% de reventa pactado.', p),
        buyback: p => t('Tu recompra queda a {n} hasta {y}.', p),
        withdrawn: p => t('El {club} se retira de la negociación.', p),
        refused: p => t('{name} no quiere marcharse.', p),
        rejected: () => t('Rechazas la oferta.'),
        expired: () => t('La oferta caducó sin respuesta.'),
      };
      const logHtml = (o.log || []).length
        ? `<div class="neg__log"><div class="neg__pane-title">${t('La conversación')}</div>
            <ul class="neg__log-list">${o.log.map(e => `<li>${esc((SALE_LOG_TXT[e.k] || (() => e.k))(e.params || {}))}</li>`).join('')}</ul></div>`
        : '';
      return {
        tag: t('Salidas'), title: t('Negociación · {name}', { name: o.name }), cls: 'modal--neg5',
        html: `${cab}
          ${o.status === 'open' ? `<p class="neg__deadline">${t(restan <= 1 ? 'El comprador se retira esta semana' : 'La oferta caduca en {n} semanas', { n: restan })}</p>` : ''}
          ${paneHtml}${logHtml}`
      };
    },

    empleados() {
      const s = S();
      const ROLES = window.STAFFDEF ? STAFFDEF.ROLES : {};
      const useStaff = window.STAFF && s.staff2;

      /* Ficha OCUPADA de la rejilla (doc 10 + §B8): nombre, estrellas
         derivadas del árbol (visualización documentada en empTreeStars —
         nunca mecánica), sueldo, especialización/rama principal (la rama
         con más conocimiento; si no tiene, el ancla de su oficio), las
         dos fortalezas visibles del doc 10, aprendizajes de un vistazo,
         investigación activa con su progreso real y las alertas de
         contrato/jubilación/decisión. Las acciones viven en píldoras:
         FICHA abre el submodal individual, RENOVAR solo se activa en el
         último año de contrato (la verdad del sistema: no hay otra
         ventana) y DESPEDIR pide confirmación armada. */
      const empAlertsOf = emp => {
        const out = [];
        const yearsLeft = emp.retireAt - emp.age;
        if (emp.contractYears <= 1) out.push(t('último año de contrato'));
        if (yearsLeft <= 5) out.push(t(yearsLeft <= 1 ? 'se jubila al final de la próxima temporada' : 'se jubila en {n} temporadas', { n: yearsLeft }));
        if (emp.noRenew) out.push(t('no renovará'));
        /* F2-3 — carrera: la marcha anunciada y la demanda de subida son
           el aviso más útil de la tarjeta (la ventana corre). */
        if (emp.exitPending) out.push(t('marcha anunciada'));
        if (emp.raiseAsk) out.push(t('pide una mejora'));
        if (emp.refusedRenew) out.push(t('no renovará'));
        return out;
      };


      const gridCard = (roleId, emp) => {
        const def = ROLES[roleId];
        const spec = def && def.specs[emp.spec];
        const T = window.STAFFTREE;
        const stars = empTreeStars(emp);
        const rama = empMainBranch(emp);
        const ramaTxt = rama ? t(rama) : (spec ? t(spec.name) : '');
        const knowledge = (emp.knowledge || []).filter(nid => T && T.nodes[nid]);
        const realNodes = knowledge.filter(nid => !T.nodes[nid].legacy);
        /* chips de la formación investigada (nunca la ancla: el oficio de
           nacimiento ya lo nombra la línea de rama/especialidad — repetirlo
           sería ruido, no información) */
        const chips = realNodes.slice(0, 1);
        const rinfo = L.staffRenewalInfo ? L.staffRenewalInfo(roleId) : null;
        const sev = STAFF.severance(emp);
        const r = emp.research;
        const researchRow = r && T && T.nodes[r.nodeId] ? (() => {
          const pct = Math.round((r.totalWeeks - r.leftWeeks) / r.totalWeeks * 100);
          return `<div class="empcard__research${r.pausedByFunds ? ' is-paused' : ''}" data-node="${r.nodeId}">
            <div class="empcard__restext"><b>${esc(t(T.nodes[r.nodeId].name))}</b>
              <span>${t('semana {x} de {y}', { x: r.totalWeeks - r.leftWeeks + 1, y: r.totalWeeks })}${r.pausedByFunds ? ` · ${t('pausada por falta de fondos')}` : ''}</span><em>${pct}%</em></div>
            <div class="empcard__resbar"><i style="width:${pct}%"></i></div>
          </div>`;
        })() : (() => {
          const total = T ? Object.values(T.nodes).filter(n => n.role === roleId && !n.legacy).length : 0;
          const pct = total ? Math.min(100, Math.round(realNodes.length / total * 100)) : 0;
          return `<div class="empcard__prog">
            <div class="empcard__restext"><span>${t('Progreso de estudio')}</span><em>${pct}%</em></div>
            <div class="empcard__resbar"><i style="width:${pct}%"></i></div>
          </div>`;
        })();
        const alerts = empAlertsOf(emp);
        return `<article class="empcard" data-role="${roleId}">
          <span class="empcard__avatar">${G.portrait({ look: emp.look, photo: staffPhotoFor(emp, roleId) })}</span>
          <div class="empcard__body">
            <span class="empcard__tab">${empRoleIcon(roleId)}${esc(t(def.name))}</span>
            <div class="empcard__box">
              <div class="empcard__head">
                <div class="empcard__who">
                  <div class="empcard__name">${esc(emp.name)}</div>
                  <div class="empcard__branch">${esc(ramaTxt)}${ramaTxt && r ? ' · ' : ''}${r ? esc(t('⏳ {x}/{y} sem', { x: r.leftWeeks, y: r.totalWeeks })) : ''}</div>
                </div>
                <div class="empcard__meta">
                  <span class="empcard__stars" data-tip="${esc(t('Las estrellas reflejan el aprendizaje acumulado en el árbol de su puesto'))}">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</span>
                  <span class="empcard__wage"><b>${mMoney(emp.salary)}</b><small>/${t('año')}</small></span>
                </div>
              </div>
              <div class="empcard__learn">
                <span class="empcard__count">${knowledge.length === 1 ? t('1 aprendizaje') : t('{n} aprendizajes', { n: knowledge.length })}</span>
                ${chips.map(nid => `<span class="empcard__chip">${esc(t(T.nodes[nid].name))}</span>`).join('')}
              </div>
              ${researchRow}
              ${alerts.length ? `<div class="empcard__alerts">${alerts.map(a => `<span class="empcard__alert">${esc(a)}</span>`).join('')}</div>` : ''}
              <div class="empcard__actions">
                <button class="empg-btn empg-btn--ficha" data-open="empleado" data-arg="${roleId}">${t('Ficha')}</button>
                <button class="empg-btn" data-action="renew-staff" data-arg="${roleId}" ${rinfo && rinfo.renewable ? '' : 'disabled'}>${t('Renovar')}</button>
                <button class="empg-btn empg-btn--danger" data-action="fire-staff" data-arg="${roleId}" ${sev > s.money ? 'disabled' : ''}>${t('Despedir')}</button>
              </div>
              <div class="empcf" data-cfbox hidden></div>
            </div>
          </div>
        </article>`;
      };

      /* Ficha VACANTE: misma geometría atenuada; la insignia circular lleva
         la sigla del rol (como la referencia) y la caja muestra el texto
         honesto del puesto sin cubrir con la acción CONTRATAR en oro a la
         derecha. CONTRATAR abre la bolsa del puesto en el submodal. */
      const gridVacant = roleId => {
        const def = ROLES[roleId];
        const open = !STAFFDEF.GAME_ROLES.includes(roleId);
        return `<article class="empcard empcard--vacant" data-role="${roleId}">
          <span class="empcard__avatar empcard__avatar--vacant">${esc(empRoleAbbr(t(def.name)))}</span>
          <div class="empcard__body">
            <span class="empcard__tab">${empRoleIcon(roleId)}${esc(t(def.name))}</span>
            <div class="empcard__box">
              <div class="empcard__vacantrow">
                <span class="empcard__vacantxt">${t(open ? 'Función sin cubrir — nadie trabaja en ella en el club todavía' : 'Puesto vacante — el club no disfruta de sus ventajas')}</span>
                <button class="empcard__hire" data-open="contratar" data-arg="${roleId}">＋ ${t('Contratar')}</button>
              </div>
            </div>
          </div>
        </article>`;
      };

      const slots = empGridSlots();
      const firstVacant = slots.find(id => !(useStaff && s.staff2[id]));
      /* la síntesis económica que la barra vieja daba de un vistazo — «no
         esconder complejidad» (doc 10): el coste de la estructura y las
         jubilaciones cercanas se leen sin abrir ninguna ficha */
      const empCost = useStaff ? Object.values(s.staff2).reduce((a, x) => a + (x ? x.salary : 0), 0) : 0;
      const jubilaciones = useStaff ? Object.values(s.staff2).filter(x => x && x.retireAt - x.age <= 5).length : 0;
      const ocupados = useStaff ? slots.filter(id => s.staff2[id]).length : 0;
      const alertas = useStaff ? slots.filter(id => s.staff2[id] && empAlertsOf(s.staff2[id]).length).length : 0;

      /* Cabecera del juego: el mismo esqueleto del escritorio (.topbar) con
         los datos vivos del evento en vista — equipos, fecha, competición y
         semana. Clases compartidas con el desk y sin ids para no duplicarlos */
      const i = s.view;
      const e = L.eventAt(i);
      const comp = L.COMPS[e.comp];
      const fx = L.fixtureAt(i);
      const homeTm = fx ? L.team(fx.h) : L.team(U);
      const awayTm = fx ? L.team(fx.a) : PENDING;
      /* cabecera idéntica a la maqueta: equipo local con «Mánager: nombre» y
         temporada, rival con «Ordenador / Próx.», fecha + Jornada y cápsulas
         de competición y caja del club */
      const empTeam = (tm, side) => {
        const tbd = tm.id === 'TBD';
        const home = side === 'home';
        const lineA = home ? `${t('Mánager')}: ${D.userManager || ''}` : t('Ordenador');
        const lineB = home ? D.season : t('Próx.');
        return `<div class="team team--${side}${tm.id === U ? ' is-user' : ''}">
          <div class="crest-bay">${G.crest(tm)}</div>
          <div class="team__bars">
            <div class="team__name"><span>${esc(tbd ? t('Por sortear') : tm.name)}</span><span class="chip chip--${home ? 'home' : 'away'}">${t(home ? 'Local' : 'Rival')}</span></div>
            <div class="team__manager"><span>${esc(tbd ? t('Pendiente') : lineA)}</span><span class="team__role">${esc(tbd ? t('Sorteo') : lineB)}</span></div>
          </div>
        </div>`;
      };
      const jornada = e.comp === 'liga'
        ? `<span class="empg-jorn"> · ${t('Jornada')} <b>${e.week + 1}</b></span>`
        : ` · ${esc(fx ? fxLabel(fx) : roundLabelOf(i))}`;
      const empBar = `<header class="empg-bar">
        ${empTeam(homeTm, 'home')}
        <div class="fixture">
          <div class="datebar"><div class="datebar__text">${dateHtml(i)}${jornada}</div></div>
          <div class="capsules">
            <button class="capsule" data-open="${e.comp === 'liga' ? 'clasificacion' : 'competicion'}" data-arg="${e.comp}">${esc(compName(comp))}</button>
            <button class="capsule" data-open="caja" data-tip="${esc(t('Caja'))}">${esc(mMoney(Math.round(s.money)))}</button>
          </div>
        </div>
        ${empTeam(awayTm, 'away')}
      </header>`;
      const mgrName = D.userManager || t('Mánager');
      const mgrWords = mgrName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(w => w && !/^\d+$/.test(w));
      const mgrIni = mgrWords.length >= 2 ? (mgrWords[0][0] + mgrWords[1][0]).toUpperCase() : (mgrWords[0] || 'M').slice(0, 3).toUpperCase();
      const sinergiaTip = t('La mecánica de sinergias no existe todavía en el juego: ningún efecto combinado se produce — ni dentro del aprendizaje de un profesional ni entre compañeros — y esta pestaña no simula ninguno.');
      const empStrip = `<div class="empg-strip">
        <span class="empg-strip__avatar empg-strip__avatar--ini" aria-hidden="true">${esc(mgrIni)}</span>
        <span class="empg-strip__tab">${esc(mgrName)}</span>
        <div class="empg-strip__kpis">
          <span class="empg-kpi empg-kpi--ok">${t('Contratados')}: <b>${ocupados} / ${slots.length}</b></span>
          <span class="empg-kpi empg-kpi--info">${t('Masa salarial')}: <b>${mMoney(Math.round(empCost))}</b></span>
          <span class="empg-kpi empg-kpi--syn" data-tip="${esc(sinergiaTip)}">${t('Sinergias')}: <b>0</b></span>
          <span class="empg-kpi empg-kpi--alerts${alertas ? ' empg-kpi--warn' : ''}">${t('Alertas')} (${alertas})</span>
          <span class="empg-strip__hint">${esc(t('Pulsa CONTRATAR o haz clic en un puesto para fichar.'))}</span>
        </div>
      </div>`;
      return {
        tag: t('Empleados'), title: t('Empleados'),
        html: `<div class="empg">
          ${empBar}
          ${empStrip}
          <div class="empg__grid">${slots.map(id => {
            const emp = useStaff ? s.staff2[id] : null;
            return emp ? gridCard(id, emp) : gridVacant(id);
          }).join('')}</div>
          <div class="empg-bottom">
            <span class="empg-bottom__lead">
              <span class="empg-bottom__title">${t('Empleados')}</span>
              <span class="empg-bottom__meta">${t('Grafo de Conocimientos')} · ${t('Sinergias')} · ${t('{n} puestos en mercado', { n: slots.length })} · ${t('coste anual')} <b>${mMoney(Math.round(empCost))}</b>${jubilaciones ? ` · <em class="empg-bottom__warn">${t('{n} cerca de jubilarse', { n: jubilaciones })}</em>` : ''}</span>
            </span>
            <span class="empg-bottom__actions">
              <button class="empg-pill empg-pill--hire" data-action="emp-firstvacancy" ${firstVacant ? '' : 'disabled'}>＋ ${t('Contratar')}</button>
              <button class="empg-pill empg-pill--back" data-action="close-screen">${t('Volver')} →</button>
            </span>
          </div>
        </div>`
      };
    },

    /* La ficha individual del empleado (submodal de la rejilla), POR
       PESTAÑAS desde F4.1 — la cuenta del doc 10 es SIETE (la matriz §F
       abreviaba «seis») y desde F4.3 las siete están vivas: el modal
       queda completo en navegación. Estructura:
       · cabecera KPI siempre visible: puesto, nombre, especialidad,
         estrellas actuales por aprendizaje (visualización documentada,
         nunca mecánica — el «Nivel X/10» legado congelado sale de la
         superficie: solo vive en el save para auditoría de migración, §E)
         y estado de contrato con sus avisos;
       · strip de la investigación en curso siempre visible con cancelar
         armado (matriz F4), fuera de los paneles;
       · pestañas con roles ARIA y navegación por teclado (flechas,
         Home/End, activación automática, foco devuelto tras el repintado);
       · renovación y despido FUERA de las pestañas: son operaciones del
         ciclo de vida del profesional, no contenido de una sección — la
         decisión de F4.1 se mantiene en F4.3 (una sola superficie de
         confirmación armada) y la pestaña Contrato es su lectura
         informada: misma verdad (staffRenewalInfo/severance/seasonPass),
         jamás lógica duplicada;
       · los data-arg de las acciones son el ROL (la ranura del staffdef),
         no el id personal — regla permanente de la línea. */
    empleado(roleId) {
      const s = S();
      const ROLES = window.STAFFDEF ? STAFFDEF.ROLES : {};
      const def = ROLES[roleId];
      const emp = window.STAFF && s.staff2 ? s.staff2[roleId] : null;
      if (!def) return { tag: t('Empleado'), title: t('Empleados'), html: `<p class="note">${t('Puesto desconocido.')}</p>` };
      if (!emp) return { tag: t('Empleado'), title: def ? t(def.name) : t('Empleados'), html: `<p class="note">${t('El puesto está vacante.')}</p>` };
      const spec = def.specs[emp.spec];
      const yearsLeft = emp.retireAt - emp.age;
      const sev = STAFF.severance(emp);
      const rinfo = L.staffRenewalInfo ? L.staffRenewalInfo(roleId) : null;
      const moneyDelta = n => (n >= 0 ? '+' : '-') + mMoney1(Math.abs(n));
      const stars = empTreeStars(emp);
      const renewHtml = rinfo && rinfo.lastYear ? `<div class="emp__renew${rinfo.noRenew ? ' emp__renew--off' : ''}">
        <div class="emp__renewinfo"><span class="emp__renewtag">${t('Último año')}</span>
          ${rinfo.noRenew
            ? `<span class="emp__renewstate">${t('se marchará libre al terminar contrato')}</span>`
            : `<span class="emp__renewterms">${rinfo.years} ${t('años')} · ${mMoney1(rinfo.salary)}/${t('año')} (${moneyDelta(rinfo.delta)}/${t('año')})</span>`}
        </div>
        <div class="emp__renewactions">
          <button class="btn btn--go btn--small" data-action="renew-staff" data-arg="${roleId}">${t('Renovar')}</button>
          <button class="btn btn--ghost btn--small${rinfo.noRenew ? ' is-on' : ''}" data-action="toggle-norenew-staff" data-arg="${roleId}" aria-pressed="${rinfo.noRenew ? 'true' : 'false'}">${t('No renovar')}</button>
        </div>
      </div>` : '';
      const tabsHtml = `<div class="emp__tabs" role="tablist" aria-label="${esc(t('Secciones de la ficha del empleado'))}">${EMP_TABS.map(([k, label], idx) =>
        `<button class="emp__tab${empTab === k ? ' is-on' : ''}" role="tab" id="empt-${k}" aria-selected="${empTab === k}" aria-controls="empp-${k}" data-action="emp-tab" data-arg="${k}"><span class="emp__tabico" aria-hidden="true">${EMP_TAB_ICONS[k] || ''}</span>${idx + 1}. ${t(label)}</button>`).join('')}</div>`;
      /* selector de empleados de la maqueta: una píldora por profesional
         contratado — abre su ficha con el mismo data-open del motor */
      const hiredRoles = Object.keys(ROLES).filter(rid => s.staff2 && s.staff2[rid]);
      const switchHtml = `<div class="emp__switch"><span class="emp__switchlbl">${t('Empleado')}:</span>${hiredRoles.map(rid => {
        const e2 = s.staff2[rid];
        const surname = String(e2.name || '').trim().split(/\s+/).slice(-1)[0];
        return `<button class="emp__swpill${rid === roleId ? ' is-on' : ''}" data-open="empleado" data-arg="${rid}">${esc(t(ROLES[rid].name))} - ${esc(surname)}</button>`;
      }).join('')}</div>`;
      const panel = (k, inner) => `<div class="emp__panel" role="tabpanel" id="empp-${k}" aria-labelledby="empt-${k}"${empTab === k ? '' : ' hidden'}>
        ${inner}
      </div>`;
      /* F5.7 — la superficie propia del asistente: el informe completo de
         la semana vive en su ficha (el diario solo publica los avisos que
         caben en el cupo del método; el resto queda aquí, honesto y
         ordenado, con la marca de cuáles salieron al diario). No es una
         duplicación del panel de noticias: es la lectura de gabinete —
         todo lo detectado, publicado o no, con su tipo visible. */
      const adviceHtml = (() => {
        if (roleId !== 'asistente') return '';
        const rep = s.advice && s.advice.report;
        if (!rep || !rep.items) return `<div class="emp__advice"><div class="emp__advicetitle">${t('Informe de la semana')}</div><p class="note">${t('el primer informe llegará al pasar la próxima jornada')}</p></div>`;
        if (!rep.items.length) return `<div class="emp__advice"><div class="emp__advicetitle">${t('Informe de la semana')}</div><p class="note">${t('sin avisos esta semana — el club está en orden')}</p></div>`;
        return `<div class="emp__advice"><div class="emp__advicetitle">${t('Informe de la semana')}</div>
          ${rep.items.map(it => `<div class="emp__adviceitem">
            <span class="emp__advicekind emp__advicekind--${it.kind}">${t(it.kind)}</span>
            <span class="emp__advicetxt">${esc(t(it.key, it.params))}</span>
            <span class="emp__advicepub">${t(it.pub ? 'en el diario' : 'solo en el informe')}</span>
          </div>`).join('')}
        </div>`;
      })();
      const rama = empMainBranch(emp);
      const ramaTxt = rama ? t(rama) : (spec ? t(spec.name) : '—');
      const estadoTxt = emp.research
        ? `${t('Estudiando')} · ${t('{n} semanas', { n: emp.research.leftWeeks })}`
        : t('Disponible');
      const T0 = window.STAFFTREE;
      const aprendidos = (emp.knowledge || []).filter(nid => T0 && T0.nodes[nid] && !T0.nodes[nid].legacy).length;
      /* F2-3 — trayectoria anterior (regla 5): los clubes por los que
         pasó antes de llegar, derivados por hash estable de su identidad
         (careerPrevOf) — cero estado y la misma lectura en cada sesión. */
      const prevClubs = L.careerPrevOf ? L.careerPrevOf(emp) : [];
      const trayTxt = prevClubs.length
        ? prevClubs.map(c => esc(c)).join(' → ') + ' → ' + esc(D.teams[U] ? D.teams[U].name : '')
        : esc(D.teams[U] ? D.teams[U].name : '—');
      const resumenPanel = panel('resumen', `<div class="emp__grid2">
          <div class="emp__info">
            <h4 class="emp__infoh">${empRoleIcon(roleId)}${t('Perfil y cobertura')}</h4>
            <div class="emp__line"><span>${t('Puesto')}:</span> <b>${esc(t(def.name))}</b></div>
            <div class="emp__line"><span>${t('Rama principal')}:</span> <b>${esc(ramaTxt)}</b></div>
            <div class="emp__line"><span>${t('Estado actual')}:</span> <b>${esc(estadoTxt)}</b></div>
            <div class="emp__line"><span>${t('Trayectoria')}:</span> <b>${trayTxt}</b></div>
            ${spec ? `<div class="emp__spec"><b>${esc(t(spec.name))}</b> — ${esc(t(spec.desc))}</div>` : ''}
          </div>
          <div class="emp__info">
            <h4 class="emp__infoh"><span class="emp__infohico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="m8.7 10.7 6.6-3.4M8.7 13.3l6.6 3.4"/></svg></span>${t('Sinergias y descubrimientos')}</h4>
            <div class="emp__line"><span>${t('Sinergias activas')}:</span> <b>0</b></div>
            <div class="emp__line"><span>${t('Aprendizajes')}:</span> <b>${aprendidos}</b></div>
          </div>
        </div>
        <div class="emp__info emp__info--wide">
          <h4 class="emp__infoh">${t('Capacidades')}</h4>
          <div class="emp__attrs">${empAttrBars(emp)}<span class="emp__attrsnote">${t('valor · potencial')}</span></div>
        </div>
        ${adviceHtml}`);
      const invPanel = panel('investigacion', empResearchTabHtml(roleId, emp));
      const arbolesPanel = panel('arboles', empTreeTabHtml(roleId, emp));
      const rasgosPanel = panel('rasgos', empRasgosTabHtml(roleId, emp));
      const sinergiasPanel = panel('sinergias', empSinergiasTabHtml(roleId, emp));
      const historialPanel = panel('historial', empHistorialTabHtml(roleId, emp));
      const contratoPanel = panel('contrato', empContratoTabHtml(roleId, emp));
      return {
        tag: t('Empleado'), title: `${t('Ficha y árbol tech')} — ${t(def.name)}`,
        html: `<div class="emp">
          ${tabsHtml}
          ${switchHtml}
          <div class="emp__root">
            <div class="emp__head"><span class="emp__avatar">${G.portrait({ look: emp.look, photo: staffPhotoFor(emp, roleId) })}</span>
              <div class="emp__id"><div class="emp__name">${esc(emp.name)}</div>
                <div class="emp__role">${esc(t(def.name))}${spec ? ` · ${esc(t(spec.name))}` : ''}</div>
                <div class="emp__meta">${emp.age} ${t('años')} · ${mMoney(emp.salary)}/${t('año')} · ${t('contrato')} ${emp.contractYears} ${t('años')}</div>
              </div>
              <span class="emp__stars" data-tip="${esc(t('Las estrellas reflejan el aprendizaje acumulado en el árbol de su puesto'))}">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</span>
              ${yearsLeft <= 5 ? `<span class="emp__retire${yearsLeft <= 2 ? ' emp__retire--soon' : ''}">${t(yearsLeft <= 1 ? 'se jubila al final de la próxima temporada' : 'se jubila en {n} temporadas', { n: yearsLeft })}</span>` : ''}
            </div>
            <div class="emp__budget"><span>${t('Presupuesto')}</span><b>${mMoney(Math.round(s.money))}</b></div>
          </div>
          ${empResearchStripHtml(roleId, emp)}
          <div class="emp__panels">${resumenPanel}${arbolesPanel}${invPanel}${rasgosPanel}${sinergiasPanel}${historialPanel}${contratoPanel}</div>
          ${renewHtml}
          <div class="emp__foot">
            ${emp.exitPending ? `<button class="btn btn--go" data-action="emp-retain" data-arg="${roleId}" ${emp.retainTried ? 'disabled' : ''}>${t('Igualar oferta')}${emp.exitPending.offer ? ` · ${mMoney1(emp.exitPending.offer)}/${t('año')}` : ''}</button>` : ''}
            <button class="btn" data-open="contratar" data-arg="${roleId}">${t('Comparar con el mercado')}</button>
            <button class="btn btn--ghost${emp.untouchable ? ' is-on' : ''}" data-action="emp-untouchable" data-arg="${roleId}" aria-pressed="${emp.untouchable ? 'true' : 'false'}" data-tip="${esc(t('Declararlo intocable corta las ofertas de otros clubes'))}">${t(emp.untouchable ? 'Intocable ✓' : 'Intocable')}</button>
            <button class="btn btn--danger" data-action="fire-staff" data-arg="${roleId}" ${sev > s.money ? 'disabled' : ''}>${t('Despedir')} · ${mMoney(sev)}</button>
          </div>
          <div class="empcf" data-cfbox hidden></div>
        </div>`
      };
    },

    /* La bolsa de empleo de un puesto (submodal): los tres candidatos
       reales de S.staffMarket. FICHAR pide confirmación armada con la
       verdad de la operación — coste total y efectos que se ganan — antes
       de consumirla; al fichar, la bolsa queda consumida y el submodal se
       cierra solo: la rejilla ya muestra al profesional en su puesto.
       F4.4 — el comparador del doc 10 vive aquí dentro, en dos lecturas:
       · VACANTE: la conmutación Tarjetas|Comparación (patrón nativo de
         comptabs) alterna las tarjetas de siempre con la tabla
         dimensional lado a lado — la acción de fichar existe en las dos
         (misma operación, misma verdad armada).
       · OCUPADO: la bolsa se abre desde la ficha del titular («Comparar
         con el mercado») y el comparador enfrenta al profesional del
         club con los tres candidatos — lectura pura para decidir ANTES
         de actuar (doc 10): fichar en puesto ocupado no existe como
         flujo y no se finge — la tabla nombra el coste total del cambio
         (firma + indemnización) y la nota explica la vía real. El
         mercado que se materializa al consultarlo es ESTABLE: despedir
         ya no lo regenera, los profesionales comparados son los que
         esperan tras el despido. */
    contratar(roleId) {
      const s = S();
      const ROLES = window.STAFFDEF ? STAFFDEF.ROLES : {};
      const def = ROLES[roleId];
      if (!def) return { tag: t('Contratar'), title: t('Empleados'), html: `<p class="note">${t('Puesto desconocido.')}</p>` };
      const titular = window.STAFF && s.staff2 && s.staff2[roleId] ? s.staff2[roleId] : null;
      const cands = L.staffMarket(roleId);
      if (titular) {
        const sev = window.STAFF ? STAFF.severance(titular) : 0;
        return {
          tag: t('Comparación'), title: `${t(def.name)} · ${titular.name}`, cls: 'modal--comp',
          html: `<p class="note">${t('Fichar a un candidato exige despedir antes al titular del puesto (indemnización de {n} hoy): el coste total del cambio suma esa indemnización y la firma, y lo aprendido por el titular no se transfiere al sustituto.', { n: mMoney1(sev) })}</p>
            ${empComparatorHtml(roleId, titular, cands, false)}`
        };
      }
      /* la conmutación sigue la gramática nativa de las comptabs: la vista
         activa es la píldora deshabilitada y la alternativa la ghost
         clicable — mismo patrón que Clasificación/Resultados */
      const toolbar = `<div class="toolbar toolbar--comptabs empcmp__tabs">
          <button class="btn${contratarCmp ? ' btn--ghost' : ''}" data-action="emp-cmpmode" data-arg="cards" ${contratarCmp ? '' : 'disabled'}>${t('Tarjetas')}</button>
          <button class="btn${contratarCmp ? '' : ' btn--ghost'}" data-action="emp-cmpmode" data-arg="cmp" ${contratarCmp ? 'disabled' : ''}>${t('Comparación')}</button>
        </div>`;
      if (contratarCmp) {
        return {
          tag: t('Contratar'), title: t(def.name), cls: 'modal--comp',
          html: `<p class="note">${t('Tres profesionales libres esperan una llamada. La firma cuesta media año de contrato y el puesto no se puede cubrir dos veces.')}</p>
            ${toolbar}
            ${empComparatorHtml(roleId, null, cands, true)}`
        };
      }
      if (empHireSelRole !== roleId) { empHireSel = 0; empHireSelRole = roleId; }
      const rows = cands.map((c, i) => {
        const spec = def.specs[c.spec];
        const costeFirma = Math.round(c.salary * 0.5 * 10) / 10;
        const best = Object.entries(c.attrs).sort((a, b) => b[1].v - a[1].v)[0];
        const cface = c.look ? `<span class="empcand__avatar">${G.portrait({ look: c.look, photo: staffPhotoFor(c, roleId) })}</span>` : '';
        return `<div class="empcand${c.tag === 'elite' ? ' empcand--elite' : ''}${i === empHireSel ? ' is-sel' : ''}" data-action="emp-hire-sel" data-arg="${i}">
          <div class="empcand__top">${cface}<b>${esc(c.name)}</b><span>${c.age} ${t('años')}</span></div>
          <div class="empcand__row">${t('Nivel')} <b>${c.level}</b>/10 · ${spec ? esc(t(spec.name)) : ''}${c.tag === 'elite' ? ' · ' + t('Élite') : ''}</div>
          <div class="empcand__row">${esc(empAttrName(best[0]))} ${Math.round(best[1].v)}/${best[1].pot}</div>
          <div class="empcand__row">${mMoney(c.salary)}/${t('año')}</div>
          <button class="btn" data-action="hire-staff" data-arg="${roleId}:${i}" ${costeFirma > s.money ? 'disabled' : ''}>${t('Fichar')} · ${mMoney(costeFirma)}</button>
          <div class="empcf" data-cfbox hidden></div>
        </div>`;
      }).join('');
      /* la maqueta de contratación: lista de puestos a la izquierda,
         candidatos al centro y la ficha del seleccionado a la derecha */
      const deptList = empGridSlots().map(rid => {
        const d2 = ROLES[rid];
        if (!d2) return '';
        const hired = !!(s.staff2 && s.staff2[rid]);
        return `<button class="empg-hire__dept${rid === roleId ? ' is-on' : ''}" data-open="contratar" data-arg="${rid}">
          <span class="empg-hire__deptl">${empRoleIcon(rid)}${esc(t(d2.name))}</span><span>${hired ? '✓' : '—'}</span>
        </button>`;
      }).join('');
      const sel = cands[empHireSel] || cands[0];
      const selSpec = sel ? def.specs[sel.spec] : null;
      const selCost = sel ? Math.round(sel.salary * 0.5 * 10) / 10 : 0;
      const selAttrs = sel ? Object.entries(sel.attrs).sort((a, b) => b[1].v - a[1].v).slice(0, 3) : [];
      const sideHtml = sel ? `<div class="empg-hire__card">
          <div class="empg-hire__who">${sel.look ? `<span class="empcand__avatar">${G.portrait({ look: sel.look, photo: staffPhotoFor(sel, roleId) })}</span>` : ''}
            <div><b>${esc(sel.name)}</b><span>${esc(selSpec ? t(selSpec.name) : '')}</span></div>
            <span class="empg-hire__lvl">${t('Nivel')} ${sel.level}/10</span>
          </div>
          <div class="empg-hire__row"><span>${t('Fichaje')}:</span><b>${mMoney(selCost)}</b></div>
          <div class="empg-hire__row"><span>${t('Sueldo')}:</span><b>${mMoney(sel.salary)}/${t('año')}</b></div>
          ${selAttrs.map(([k, a]) => `<div class="empg-hire__row"><span>${esc(empAttrName(k))}:</span><b>${Math.round(a.v)}/${a.pot}</b></div>`).join('')}
          ${selSpec && selSpec.desc ? `<p class="empg-hire__desc">${esc(t(selSpec.desc))}</p>` : ''}
        </div>
        <div class="empg-hire__syn" data-tip="${esc(t('La mecánica de sinergias no existe todavía en el juego: ningún efecto combinado se produce — ni dentro del aprendizaje de un profesional ni entre compañeros — y esta pestaña no simula ninguno.'))}"><b>${t('Sinergias')}</b><b class="empg-hire__synv">0</b></div>
        <button class="empg-hire__confirm" data-action="emp-hire-side" data-arg="${roleId}">${t('Confirmar contratación')}</button>
        <button class="empg-hire__cancel" data-action="close">${t('Cancelar')}</button>` : '';
      return {
        tag: t('Contratar'), title: `${t('Contratar empleado')} — ${t(def.name)}`,
        html: `<div class="empg-hire">
          <div class="empg-hire__list">${deptList}</div>
          <div class="empg-hire__center">
            <div class="empg-hire__head"><b>${esc(t(def.name))}</b>${toolbar}</div>
            <p class="note">${t('Tres profesionales libres esperan una llamada. La firma cuesta media año de contrato y el puesto no se puede cubrir dos veces.')}</p>
            <div class="emp__cands">${rows}</div>
          </div>
          <div class="empg-hire__side">${sideHtml}</div>
        </div>`
      };
    },

    /* PV-10 — calco PCF5 de «GESTION DE LA PLANTILLA» (referencia
       ~/pcf5-work/real640/plantilla.png + análisis del preserve
       docs/PCF5-log 2026-12-03): panel blanco con la tabla por
       demarcaciones — rótulo navy PORTEROS/DEFENSAS/MEDIOS/DELANTEROS,
       orden por media descendente dentro de cada sección —, dorsal navy,
       nombre navy con bandera del extranjero y estrellas oro con medias
       (floor((med+1)/10) medias-estrellas, la regla medida en el
       original), ME rojo · MO acero · CED oliva · FICHA granate ·
       AÑOS navy en pareja QUEDAN/TOTAL (la celda TOTAL amarilla con
       dígito rojo cuando queda un año — la llamada a renovar del
       original). La fila conserva la © del capitán, los chips reales
       (cedido/nuevo/transferible/INT) y el estado en la banda derecha;
       JUVENILES y el ambiente del vestuario viven en el rail como en el
       cromo original. */
    plantilla() {
      const s = S();
      const xi = new Set(s.xi);
      const aLaVenta = new Set(L.transferListed ? L.transferListed() : []);
      const caps = new Map((L.captains ? L.captains() : []).map((id, i) => [id, i + 1]));
      const mood = L.lockerMood ? L.lockerMood() : null;
      const intlOut = s.squad.filter(p => p.intlAway);
      const intlBar = intlOut.length ? `<div class="p5panel p5plant__intl">
        <span class="p5plant__intlb">${t('Parón FIFA')}</span>
        <div class="intlbar">
          ${intlOut.map(p => `<span class="intlbar__p" data-tip="${esc(p.name)}${p.nat ? ' · ' + esc(p.nat) : ''}">${mktFaceHtml(p.id, p.pos)}${window.PCFFlagIcons ? PCFFlagIcons.html(natCanon(p.nat)) : ''}</span>`).join('')}
        </div>
        <span class="intlbar__n">${t('{n} con la selección', { n: intlOut.length })}</span></div>` : '';
      const y0 = parseInt(D.season, 10) || 2000;
      const targetYear = L.contractTargetYear ? L.contractTargetYear() : null;
      /* La bandera del original es la del extranjero de la liga jugada
         (country!=22 en la DB de PCF5); la nuestra es el país del mundo
         canonizado a ISO3 como hace la alineación. */
      const ligaNat = natCanon(fmapName(String(D.country || '')));
      const flagOf = p => {
        const c = natCanon(p.nat);
        return (c && c !== ligaNat && window.PCFFlagIcons) ? PCFFlagIcons.html(c) : '';
      };
      const stars5 = med => {
        const halves = clamp(Math.floor(((med || 0) + 1) / 10), 0, 10);
        return `<span class="p5plant__stars" title="${esc(t('Media'))} ${med}"><i>★★★★★</i><b style="width:${halves * 10}%">★★★★★</b></span>`;
      };
      const SEC = [['POR', 'Porteros'], ['DEF', 'Defensas'], ['MED', 'Medios'], ['DEL', 'Delanteros']];
      const anyosCells = p => {
        const end = (typeof p.contractEnd === 'number' && isFinite(p.contractEnd)) ? p.contractEnd : null;
        if (p.loanFrom || end == null) return `<td class="p5plant__y"><span class="p5plant__yv">—</span></td><td class="p5plant__y"><span class="p5plant__yv">—</span></td>`;
        const quedan = Math.max(1, end - y0);
        const total = (typeof p.contractTotal === 'number' && isFinite(p.contractTotal) && p.contractTotal >= quedan)
          ? p.contractTotal : quedan;
        return `<td class="p5plant__y"><span class="p5plant__yv">${quedan}</span></td>`
          + `<td class="p5plant__y"><span class="p5plant__yv${quedan === 1 ? ' is-last' : ''}">${total}</span></td>`;
      };
      const statusCell = p => {
        const st = p.injured ? `<span class="status status--bad">${t('Lesionado · {n} sem.', { n: p.injured })}</span>`
          : p.suspended ? `<span class="status status--bad">${t('Sancionado')}</span>`
          : p.intlAway ? `<span class="status status--warn">${window.PCFFlagIcons ? PCFFlagIcons.html(natCanon(p.nat)) : ''}${t('Con la selección')}</span>`
          : xi.has(p.id) ? `<span class="status status--ok">${t('Titular')}</span>`
          : `<span class="status">${t('Suplente')}</span>`;
        /* El tag de último año vive en la banda de estado: en el cromo
           original la celda TOTAL amarilla ya es la llamada, y el tag
           narrado no debe pisar la pareja de cifras navy. */
        const end = p.contractEnd;
        const last = !p.loanFrom && end === targetYear;
        const refused = last && p.contractRefusal === targetYear;
        const tag = last ? ` <span class="ctr__tag${refused ? ' ctr__tag--refused' : ''}">${t(refused ? 'No renueva' : 'Último año')}</span>` : '';
        return `<td class="p5plant__st">${st}${tag}</td>`;
      };
      const rowP5 = p => `<tr class="is-click" data-action="open-ficha" data-arg="${p.id}">
        <td class="p5plant__num">${p.num}</td>
        <td class="p5plant__name">${flagOf(p)}<b>${esc(p.name)}</b>${caps.has(p.id) ? ` <span class="tag tag--cap" title="${esc(t('Capitán'))}">©${caps.get(p.id) > 1 ? caps.get(p.id) : ''}</span>` : ''}${p.loanFrom ? ` <span class="tag tag--loan">${t('Cedido')}</span>` : p.signed ? ` <span class="tag tag--new">${t('Nuevo')}</span>` : ''}${aLaVenta.has(p.id) ? ` <span class="tag tag--sale">${t('Transferible')}</span>` : ''}${p.intlAway ? ` <span class="tag tag--int">${window.PCFFlagIcons ? PCFFlagIcons.html(natCanon(p.nat)) : ''}INT</span>` : ''}</td>
        <td class="p5plant__s">${stars5(p.med)}</td>
        <td class="p5plant__me">${p.med}</td>
        <td class="p5plant__mo">${p.moral}</td>
        <td class="p5plant__ced">${p.loanFrom ? t('Sí') : t('No')}</td>
        <td class="p5plant__fich">${p.loanFrom ? '—' : mMoney1(L.wageOf(p))}</td>
        ${anyosCells(p)}
        ${statusCell(p)}
      </tr>`;
      const secRows = SEC.map(([pos, lbl]) => {
        const sec = s.squad.filter(p => p.pos === pos).sort((a, b) => b.med - a.med);
        if (!sec.length) return '';
        return `<tr class="p5plant__sec"><td colspan="10">${t(lbl)}</td></tr>${sec.map(rowP5).join('')}`;
      }).join('');
      return {
        tag: t('Plantilla'), title: t('Gestión de la plantilla'), p5: true,
        html: `<div class="p5plant">
          <div class="p5plant__main">
            <div class="p5panel p5plant__panel">
              <div class="p5plant__labels"><span class="p5plant__h p5plant__h--n">${t('Nº')}</span><span></span><span></span>
                <span class="p5plant__h">${t('ME')}</span><span class="p5plant__h">${t('MO')}</span><span class="p5plant__h">${t('Cedido')}</span>
                <span class="p5plant__h p5plant__h--red">${t('Ficha semanal')}</span><span class="p5plant__h p5plant__h--y" >${t('Años')}</span><span></span></div>
              <div class="p5plant__scroll">
                <table class="tbl tbl--p5plant"><colgroup><col class="c-num"><col><col class="c-st"><col class="c-fig"><col class="c-fig"><col class="c-fig"><col class="c-fich"><col class="c-y"><col class="c-y"><col class="c-st2"></colgroup>
                <tbody>${secRows}</tbody></table>
                ${cedidosHtml()}
              </div>
            </div>
            <div class="plantilla__bar p5status">${t('Pulsa un jugador para ver su ficha.')}</div>
          </div>
          <aside class="p5rail">
            <button class="p5railbtn" data-open="filial"><span class="p5railbtn__t">${t('Ver filial')}</span></button>
            ${mood != null ? `<div class="p5panel p5plant__mood"><span class="p5plant__moodband">${t('Ambiente del vestuario:')}</span><span class="plantilla__mood">${meter(Math.round(mood))}</span></div>` : ''}
            ${intlBar}
          </aside>
        </div>`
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
        : p.intlAway ? `<span class="status status--warn">${window.PCFFlagIcons ? PCFFlagIcons.html(natCanon(p.nat)) : ''}${t('Con la selección')}</span>`
        : xi.has(p.id) ? `<span class="status status--ok">${t('Titular')}</span>` : `<span class="status">${t('Suplente')}</span>`;
      const chip = (k, v, c) => `<div class="ficha__chip${c ? ' ' + c : ''}"><span class="ficha__k">${k}</span><b>${v}</b></div>`;
      const ri = L.renewalInfo ? L.renewalInfo(id) : null;
      const moneyDelta = n => (n >= 0 ? '+' : '-') + mMoney1(Math.abs(n));
      const contractTxt = p.loanFrom
        ? t('en cesión desde el {club} — vuelve al final de la temporada', { club: p.loanFromName || '' })
        : ri && ri.contractEnd
          ? `${ri.contractEnd}${ri.lastYear ? ' · ' + t('Último año') : ''}`
          : '—';
      /* F2-4 — el vestuario en la ficha: la palabra dada como moneda de
         renovación (cada rol rebaja la ficha lo que su promesa vale) y la
         confianza como puerta — perdida la confianza ni siquiera hay
         mesa. */
      const vcfg = (window.STAFFDEF && STAFFDEF.VESTUARIO) || {};
      const promDisc = vcfg.promDisc || {};
      const ROL_TXT = { rotacion: 'rotación', titular: 'titular', indispensable: 'indispensable' };
      const confianza = L.trustOf ? L.trustOf(p) : null;
      const confCierra = confianza != null && confianza < (vcfg.trustRenew || 35);
      const promSelHtml = ri && ri.renewable ? `<label class="neg__fld"><span>${t('Rol prometido')}</span>
        <select class="neg__in" data-renewprom>
          <option value="">${t('Sin promesa de rol')}</option>
          ${['rotacion', 'titular', 'indispensable'].map(r => {
            const w = Math.max(0.3, Math.round(ri.wage * (1 - (promDisc[r] || 0)) * 10) / 10);
            return `<option value="${r}">${t(ROL_TXT[r])} · −${Math.round((promDisc[r] || 0) * 100)}% → ${mMoney1(w)}/${t('semana')}</option>`;
          }).join('')}
        </select></label>` : '';
      const renewalHtml = ri && ri.lastYear ? (ri.refused || confCierra
        ? `<div class="renew renew--refused"><strong>${t('No quiere renovar')}</strong><span>${t(confCierra && !ri.refused ? 'ya no confía en el proyecto' : 'se marchará libre al terminar contrato')}</span></div>`
        : ri.renewable ? `<div class="renew">
            <button class="btn btn--go" data-action="renew-preview" data-arg="${p.id}">${t('Renovar contrato')}</button>
            <div class="renew__box" data-renewbox hidden>
              <div class="renew__title">${t('Oferta de renovación')}</div>
              <p class="renew__terms">${t('{n} años más, hasta {y}', { n: ri.years, y: ri.contractEndNew })}</p>
              <div class="renew__facts">
                ${chip(t('Nuevo sueldo'), `${mMoney1(ri.wage)}/${t('semana')}`)}
                ${chip(t('Diferencia salarial'), `${moneyDelta(ri.delta)}/${t('semana')}`)}
              </div>
              ${promSelHtml}
              <div class="renew__actions">
                <button class="btn btn--go" data-action="renew-confirm" data-arg="${p.id}">${t('Confirmar renovación')}</button>
                <button class="btn btn--ghost" data-action="renew-cancel" data-arg="${p.id}">${t('Cancelar')}</button>
              </div>
            </div>
          </div>` : '') : '';
      /* El brazalete y la palabra vivos (F2-4): rango del brazalete con
         su botón de ida y vuelta, la recomendación del segundo cuando
         aún no lo porta y la marcha de la promesa sobre su umbral. */
      const capR = L.captainRank ? L.captainRank(p.id) : 0;
      const lid = L.liderazgoOf ? L.liderazgoOf(p) : null;
      const prom = L.promiseInfo ? L.promiseInfo(p) : null;
      const capAdv = !capR && !p.loanFrom && L.captainAdvice ? L.captainAdvice() : null;
      const promTxt = prom
        ? (prom.grace > 0
          ? t('Palabra dada: {r} — en periodo de gracia ({n} jornadas más)', { r: t(ROL_TXT[prom.role] || prom.role), n: prom.grace })
          : t('Palabra dada: {r} — cumple el {a}% de titularidad sobre el {b}% prometido', { r: t(ROL_TXT[prom.role] || prom.role), a: Math.round(prom.share * 100), b: Math.round(prom.thr * 100) }))
        : '';
      /* F-36 — la palabra en visual: medidor de titularidad real contra
         el umbral prometido (la frase completa queda en el tooltip); en
         gracia se lee como chip, sin barra que aún no mide nada. */
      const promHtml = prom
        ? (prom.grace > 0
          ? `<span class="prom prom--grace" data-tip="${esc(promTxt)}"><i class="prom__k">${esc(t('Palabra: {r}', { r: t(ROL_TXT[prom.role] || prom.role) }))}</i><b>${esc(t('gracia {n}J', { n: prom.grace }))}</b></span>`
          : `<span class="prom" data-tip="${esc(promTxt)}"><i class="prom__k">${esc(t('Palabra: {r}', { r: t(ROL_TXT[prom.role] || prom.role) }))}</i>
              <span class="prom__bar"><i style="--v:${Math.round(prom.share * 100)}%"></i><em style="left:${Math.round(prom.thr * 100)}%"></em></span>
              <b class="prom__v">${Math.round(prom.share * 100)}/${Math.round(prom.thr * 100)}%</b></span>`)
        : '';
      const vestuarioHtml = `<div class="renew renew--vestuario">
        ${!p.loanFrom ? `<button class="btn" data-action="captain-toggle" data-arg="${p.id}">${capR ? t('Quitar el brazalete') : t('Dar el brazalete')}</button>` : ''}
        ${capAdv && capAdv.pid === p.id ? `<span class="note">${t('El segundo le recomienda para el brazalete.')}</span>` : ''}
        ${promHtml}
      </div>`;
      /* La salida a la venta (F-05): marca/quita transferible desde la
         ficha — el cedido ajeno no es propiedad del club y no se vende.
         El precio orientativo es la lectura del secretario del momento. */
      const st = S();
      const listado = st.transfers && st.transfers.listed && st.transfers.listed[p.id];
      const saleHtml = p.loanFrom ? '' : listado
        ? `<div class="renew"><div class="renew__box" style="display:flex;align-items:center;gap:10px">
            <span class="tag tag--sale">${t('Transferible')}</span>
            <span class="renew__terms">${listado.price ? esc(t('a la venta con precio orientativo de {n}', { n: mMoney(listado.price) })) : esc(t('escuchando ofertas'))}</span>
            <button class="btn btn--ghost" data-action="transfer-unlist" data-arg="${p.id}">${t('Quitar de la lista')}</button>
          </div></div>`
        : `<div class="renew"><button class="btn" data-action="transfer-list" data-arg="${p.id}">${t('Poner transferible')}</button>
            <span class="note"> ${t('Precio orientativo: {n}', { n: mMoney(L.transferSuggest ? L.transferSuggest(p.id) : 0) })}</span></div>`;
      /* F-28 §14: el derecho de recompra vivo del club vendedor sobre
         este jugador — el aviso honesto de que puede llevárselo. */
      const bbFicha = L.buyBackOf ? L.buyBackOf(p.id) : null;
      const buyBackHtml = bbFicha && !bbFicha.ours
        ? `<div class="renew"><div class="renew__box" style="display:flex;align-items:center;gap:10px">
            <span class="tag tag--sale">${t('Recompra')}</span>
            <span class="renew__terms">${esc(t('el {club} puede recomprarlo por {n} · hasta {y}', { club: bbFicha.club, n: mMoney(bbFicha.price), y: bbFicha.until }))}</span>
          </div></div>`
        : '';
      /* Los galardones de la temporada en la ficha (F-15, regla 4):
         la línea de premios solo existe cuando el jugador ganó algo. */
      const premiosJug = L.awardPlayerHonours ? L.awardPlayerHonours(p) : [];
      const premiosHtml = premiosJug.length ? `<div class="ficha__premios">${premiosJug.map(x => `<span class="tag tag--award">${esc(t(x.name))}${x.n > 1 ? ' ×' + x.n : ''}</span>`).join('')}</div>` : '';
      /* F2-6 — marcas del club en la ficha: el dueño de un récord de la
         era y el inscrito en el panteón llevan su chip, como los premios. */
      const recTags = L.recordTagOf ? L.recordTagOf(p) : [];
      const recTagsHtml = recTags.length ? `<div class="ficha__premios">${recTags.map(x =>
        x === 'Leyenda' ? `<span class="tag tag--legend">${esc(t('Leyenda del club'))}</span>`
          : `<span class="tag tag--record" title="${esc(t(x))}">${esc(t('Récord del club'))}</span>`).join('')}</div>` : '';
      /* PV-11 — calco de la ficha pjug del DBASE de PCF5 (referencia
         ~/pcf5-work/assets/dbase_ui/pjug_perfil.png y hermanas):
         solapas PERFIL|C.TÉCNICAS|PALMARÉS|TRAYECTORIA sobre panel
         blanco, banda navy con el título del tramo, foto a la izquierda
         y campos etiqueta-blanca/barra-color; mini-solapas
         DATOS|SEGUIMIENTO|NOTAS dentro de PERFIL e IMPRIMIR|VOLVER al
         pie como en el original. La zona GESTIÓN queda fija debajo del
         panel: las acciones del mánager (renovar, brazalete, lista de
         transferibles) siempre a mano. */
      const f = p.f || {};
      const y0f = parseInt(D.season, 10) || 2000;
      const teamN = L.team(U).name;
      const prevClub = f.pcl ? (PCF.packboot && PCF.packboot.alias ? PCF.packboot.alias(f.pcl) : f.pcl) : null;
      const procedencia = p.loanFrom ? (p.loanFromName || '—')
        : prevClub || (f.hg0 ? t('Cantera') : teamN);
      /* Bandera del extranjero de la liga, mismo criterio que la
         plantilla (nacionalidad canonizada distinta del país jugado). */
      const ligaNatF = natCanon(fmapName(String(D.country || '')));
      const natFlag = (() => {
        const c = natCanon(p.nat);
        return (c && c !== ligaNatF && window.PCFFlagIcons) ? ' ' + PCFFlagIcons.html(c) : '';
      })();
      const band5 = txt => `<div class="pf5band"><span>${txt}</span><i></i><i></i><i></i><i></i><i></i></div>`;
      /* Las demarcaciones finas reales (pf principal + pf2): el punto del
         campo y el pie de la foto salen de positionDefinition, que ya
         normaliza los códigos heredados (LD→RB, DFC→CB…). */
      const pfDefs = [];
      [p.pf, p.pf2].forEach(x => {
        (Array.isArray(x) ? x : [x]).forEach(v => {
          const d = v && L.positionDefinition ? L.positionDefinition(v) : null;
          if (d && !pfDefs.some(o => o.code === d.code)) pfDefs.push(d);
        });
      });
      const pfTxt = pfDefs.length ? pfDefs.map(d => t(d.label)).join(' / ') : t(POS[p.pos]);
      const photo = `<figure class="pf5__photo">${mktFaceHtml(p.id, null, true)}<figcaption>${esc(pfTxt)}</figcaption></figure>`;
      /* PERFIL · datos personales — los campos etiqueta+barra del
         original (slate los datos, verde la procedencia, malva la
         economía y el vestuario). */
      const datosHtml = `<div class="pf5__pd">${photo}
          <div class="pf5__grid">
            ${chip(t('Demarcación'), `<span class="tag pos-${p.pos}">${t(POS[p.pos])}</span>`, 'pf5f--slate')}
            ${chip(t('Edad'), p.age != null ? t('{n} años', { n: p.age }) : '—', 'pf5f--slate')}
            ${chip(t('Nacionalidad'), esc(p.nat || '—') + natFlag, 'pf5f--slate pf5f--wide')}
            ${chip(t('Dorsal'), p.num, 'pf5f--slate')}
            ${chip(t('Media'), p.med, 'pf5f--slate2')}
            ${chip(t('Procedencia'), esc(procedencia), 'pf5f--green pf5f--wide')}
            ${chip(t('Contrato'), contractTxt, 'pf5f--plum pf5f--wide')}
            ${!p.loanFrom && L.clauseOf ? chip(t('Cláusula'), mMoney(L.clauseOf(p)), 'pf5f--plum') : ''}
            ${chip(t('Ficha semanal'), p.loanFrom ? '—' : mMoney1(L.wageOf(p)), 'pf5f--plum')}
            ${chip(t('Vestuario'), capR ? t(capR === 1 ? '© capitán' : '© {n}º capitán', { n: capR }) : t('sin brazalete'), 'pf5f--plum')}
            ${lid != null ? chip(t('Liderazgo'), lid, 'pf5f--plum') : ''}
            ${chip(t('Estado'), status, 'pf5f--slate2')}
          </div></div>
        ${bio.length ? `<section class="pf5__hist"><h3>${t('Su historia')}</h3><div class="ficha__bio">${bio.map(sent => `<p>${sent}</p>`).join('')}</div></section>` : ''}
        <div class="ficha__meters">
          <div class="ficha__meter"><span class="ficha__k">${t('Moral')}</span>${meter(Math.round(p.moral))}</div>
          <div class="ficha__meter"><span class="ficha__k">${t('Forma')}</span>${meter(Math.round(p.form))}</div>
          ${confianza != null ? `<div class="ficha__meter"><span class="ficha__k">${t('Confianza')}</span>${meter(Math.round(confianza))}</div>` : ''}
        </div>
        ${premiosHtml}${recTagsHtml}`;
      /* PERFIL · seguimiento — la fila de estadísticas de la temporada. */
      const stt = L.statsOf(p.id);
      const stCols = p.pos === 'POR'
        ? [[t('Partidos'), stt.pj], [t('Minutos'), stt.mj], [t('Paradas'), stt.paradas], [t('Amarillas'), stt.ta], [t('Rojas'), stt.exp]]
        : [[t('Partidos'), stt.pj], [t('Minutos'), stt.mj], [t('Goles'), stt.g], [t('Tiros'), stt.tiros], [t('Entradas'), stt.entradas], [t('Amarillas'), stt.ta], [t('Rojas'), stt.exp]];
      const segHtml = `<div class="pf5tblw"><table class="pf5tbl"><thead><tr>${stCols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody><tr>${stCols.map(c => `<td>${c[1]}</td>`).join('')}</tr></tbody></table></div>`;
      /* PERFIL · notas — el bloc del original, persistido por jugador. */
      let noteTxt = '';
      try { noteTxt = localStorage.getItem(`pcf7-fichanote-${p.id}`) || ''; } catch (e) { /* sin almacenamiento */ }
      const notasHtml = `<textarea class="pf5notes" data-bind="fichanote" data-pid="${p.id}" placeholder="${esc(t('Escribe aquí tus notas…'))}" spellcheck="false">${esc(noteTxt)}</textarea>`;
      /* C.TÉCNICAS — campo con su zona y las barras de facetas. */
      const prim = pfDefs[0] || (L.positionDefinition ? L.positionDefinition({ DEF: 'CB', MED: 'CM', DEL: 'ST' }[p.pos] || '') : null);
      const px = p.pos === 'POR' ? 50 : (prim ? Math.round(prim.lane * 100) : 50);
      const py = p.pos === 'POR' ? 133 : (prim ? Math.round((1 - prim.depth) * 150) : 105);
      const secDots = pfDefs.slice(1).map(d =>
        `<circle cx="${Math.round(d.lane * 100)}" cy="${Math.round((1 - d.depth) * 150)}" r="3.6" fill="none" stroke="#fde047" stroke-width="1.6" opacity=".8"/>`).join('');
      const prm = L.ensureParams(p);
      const FAC = p.pos === 'POR'
        ? [['PO', 'Portero'], ['RE', 'Reflejos'], ['CA', 'Calidad'], ['PA', 'Pase'], ['VE', 'Velocidad'], ['TI', 'Tiro']]
        : [['VE', 'Velocidad'], ['RE', 'Reflejos'], ['CA', 'Calidad'], ['PA', 'Pase'], ['AG', 'Regate'], ['FE', 'Remate'], ['EN', 'Entradas'], ['TI', 'Tiro']];
      const tecHtml = `<div class="pf5__tec">
          <figure class="pf5__tecpitch"><svg viewBox="0 0 100 150" class="db-pitch" aria-hidden="true">
            <rect width="100" height="150" fill="#2f8f3a"/><g fill="#000" opacity=".08">${[0, 2, 4, 6, 8].map(i => `<rect y="${i * 16.6}" width="100" height="16.6"/>`).join('')}</g>
            <g stroke="#fff" stroke-width="1" fill="none" opacity=".9"><rect x="2" y="2" width="96" height="146"/><line x1="2" y1="75" x2="98" y2="75"/><circle cx="50" cy="75" r="11"/>
            <rect x="26" y="2" width="48" height="22"/><rect x="38" y="2" width="24" height="8"/><rect x="26" y="126" width="48" height="22"/><rect x="38" y="140" width="24" height="8"/></g>
            ${secDots}<circle cx="${px}" cy="${py}" r="11" fill="#fde047" opacity=".16"/><circle cx="${px}" cy="${py}" r="5.5" fill="#fff" stroke="#111" stroke-width="1.2"/></svg>
            <figcaption>${t('Por dónde juega')}…<b>${esc(pfTxt)}</b></figcaption></figure>
          <div class="pf5__facs">${FAC.map(([k, lab]) => `<div class="pf5fac"><span class="pf5fac__l">${t(lab)}</span><span class="pf5fac__bar"><i style="width:${prm[k]}%"></i></span><b>${prm[k]}</b></div>`).join('')}</div>
        </div>`;
      /* PALMARÉS — los honores de la temporada y las marcas del club. */
      const palRows = [
        ...premiosJug.map(x => [PCF.perfil.seasonFmt(y0f), t(x.name) + (x.n > 1 ? ' ×' + x.n : '')]),
        ...recTags.map(x => ['·', t(x === 'Leyenda' ? 'Leyenda del club' : 'Récord del club')])
      ];
      const palHtml = `<div class="pf5__palm">${photo}${palRows.length
        ? `<div class="pf5tblw"><table class="pf5tbl"><thead><tr><th>${t('Temp.')}</th><th>${t('Título')}</th></tr></thead><tbody>${palRows.map(r => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>`
        : `<p class="pf5empty">${t('Sin datos para esta temporada.')}</p>`}</div>`;
      /* TRAYECTORIA — la temporada anterior, la en curso y los totales
         honestos (ha/hg y ca/cg son semilla del pack; lo jugado en la
         partida se suma encima como hace el libro de récords). */
      const sfmt = PCF.perfil.seasonFmt;
      const haTot = (p.signed ? 0 : (f.ha || 0)) + (stt.pj || 0);
      const hgTot = (p.signed ? 0 : (f.hg || 0)) + (stt.g || 0);
      const caTot = (f.ca || 0) + (stt.pj || 0);
      const cgTot = (f.cg || 0) + (stt.g || 0);
      const trayRows = [];
      if (f.pa) trayRows.push([sfmt(y0f - 1), (f.j === y0f && prevClub) ? prevClub : teamN, f.pa, f.pg || 0]);
      trayRows.push([sfmt(y0f), teamN, stt.pj || 0, stt.g || 0]);
      if (haTot > (stt.pj || 0)) trayRows.push([t('Con esta camiseta'), teamN, haTot, hgTot]);
      if (caTot > haTot) trayRows.push([t('Carrera'), '—', caTot, cgTot]);
      const trayHtml = `<div class="pf5__palm">${photo}<div class="pf5tblw"><table class="pf5tbl">
          <thead><tr><th>${t('Temp.')}</th><th>${t('Equipo')}</th><th>${t('Part.')}</th><th>${t('Gol.')}</th></tr></thead>
          <tbody>${trayRows.map(r => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div></div>`;
      const TABS5 = [['perfil', 'Perfil'], ['tecnicas', 'C.Técnicas'], ['palmares', 'Palmarés'], ['trayectoria', 'Trayectoria']];
      const SUBS5 = [['datos', 'Datos'], ['seguimiento', 'Seguimiento'], ['notas', 'Notas']];
      if (!TABS5.some(x => x[0] === fichaTab)) fichaTab = 'perfil';
      if (!SUBS5.some(x => x[0] === fichaSub)) fichaSub = 'datos';
      const views5 = {
        perfil: [t('Datos personales'), ({ datos: datosHtml, seguimiento: segHtml, notas: notasHtml })[fichaSub]],
        tecnicas: [t('Características técnicas'), tecHtml],
        palmares: [t('Palmarés'), palHtml],
        trayectoria: [t('Trayectoria'), trayHtml]
      };
      const [bandTxt, viewHtml] = views5[fichaTab];
      return {
        tag: t('Ficha de jugador'), title: `${p.num}. ${p.name}`, cls: 'modal--ficha5',
        html: `<div class="ficha pf5">
          <nav class="pf5__tabs" role="tablist">${TABS5.map(([k, lab]) => `<button type="button" role="tab" aria-selected="${fichaTab === k}" class="pf5__tab${fichaTab === k ? ' is-on' : ''}${k === 'palmares' && !palRows.length ? ' is-empty' : ''}" data-action="ficha-tab" data-arg="${k}">${t(lab)}</button>`).join('')}</nav>
          <div class="pf5__panel">${band5(bandTxt)}${viewHtml}</div>
          <div class="pf5__row">
            ${fichaTab === 'perfil' ? `<nav class="pf5__subs">${SUBS5.map(([k, lab]) => `<button type="button" class="pf5__sub${fichaSub === k ? ' is-on' : ''}" data-action="ficha-sub" data-arg="${k}">${t(lab)}</button>`).join('')}</nav>` : '<span class="pf5__rowspace"></span>'}
            <div class="pf5__btns"><button class="btn pf5__bprint" data-action="ficha-print" data-arg="${p.id}">${t('Imprimir')}</button><button class="btn pf5__bback" data-action="close">${t('Volver')}</button></div>
          </div>
          <div class="pf5__gest">${band5(t('Gestión'))}<div class="pf5__gestin">${renewalHtml}${vestuarioHtml}${saleHtml}${buyBackHtml}</div></div>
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
    /* LA FAMILIA UNIFICADA (2026-12-12, alcance elegido por el usuario:
       «Todo funcional dentro de la página»). Las cinco pantallas de la
       familia son la misma página trasplantada montada con la pestaña
       interna que corresponde a cada entrada — la página ES la pantalla
       en todas, no hay sistemas paralelos compitiendo. aliProShell
       construye el shell común; data-alitab le dice a la siembra qué
       pestaña interna activar; la navegación entre entradas de la
       familia conmuta la pestaña dentro del iframe vivo sin remontarlo
       (intercepción en open()). */
    aliProShell(activa, tabPagina, titulo) {
      return {
        tag: t('Plantilla'), title: titulo,
        html: `${alifamTabs(activa)}<div class="alipro-shell">
          <div class="alipro-host" data-alipro data-alitab="${tabPagina}"></div>
        </div>`
      };
    },
    alineacion() {
      const s = S();
      /* TRASPLANTE DE ALINEACIÓN (2026-12-12, petición expresa del usuario:
         «en descargas tenemos esto que es la alineacion — adaptalo, quiero
         la misma visual pero con datos dinamicos nuestros». Y el alcance:
         «alineacion lo que te pase pero lesionados etc me quedo con lo
         tuyo — pero añade dorsales tambien»). La pantalla es la página
         original del usuario (public/alipro.html) montada en iframe
         same-origin; al cargar, mountAliPro la siembra con la plantilla
         real (posiciones finas de la evidencia pf/pf2, rol inferido,
         stats reales), la formación viva y la convocatoria real; el
         vigilante vuelca swaps/formación/dorsales al modelo del juego.
         La familia de pantallas queda intacta arriba: Entrenamiento,
         Lesionados, Seguros, Estadísticas y Calificación siguen siendo
         las nuestras — solo Alineación (y Dorsales dentro de la página)
         es la página trasplantada. */
      return SECTIONS.aliProShell('alineacion', 'alineacion', t('Alineación y convocatoria'));
    },
    dorsales() {
      return SECTIONS.aliProShell('dorsales', 'dorsales', t('Dorsales'));
    },
    entrenamiento() {
      return SECTIONS.aliProShell('entrenamiento', 'entrenamiento', t('Entrenamiento'));
    },
    lesionados() {
      return SECTIONS.aliProShell('lesionados', 'lesionados', t('Lesionados'));
    },
    estadisticas() {
      return SECTIONS.aliProShell('estadisticas', 'estadisticas', t('Estadísticas'));
    },
    seguros() {
      return SECTIONS.aliProShell('seguros', 'seguros', t('Seguros'));
    },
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
      return {
        tag: t('Tácticas'),
        title: `${t('Tácticas')} · ${fName(s.formation)}`,
        html: `<div class="tacpro-shell"><div class="tacpro-host" data-tacpro title="${esc(t('Pizarra'))}"></div></div>`
      };
    },

    tiradores() {
      return SECTIONS.aliProShell('tiradores', 'tiradores', t('Tiradores'));
    },
    tiradorespro() {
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

    /* PV-04 — calco PCF5 de VER RIVAL (~/pcf5-work/real640/verrival.png):
       el panel blanco lleva el informe — los jugadores del rival solo se
       ven cuando el informe cierra la niebla (rivalScout exacto); con la
       niebla abierta sale el mensaje «necesitas analista» del original —,
       las seis facetas navy del once probable, el campo con el once
       dibujado, la figura del responsable del informe con su metro, la
       caja navy del rival (media equipo + posición/procedencia) y el rail
       con PARÁMETROS/CALIFICACIÓN (vistas del panel) y TÁCTICAS. */
    rival() {
      const s = S();
      const j = L.fixtureAt(s.view) ? s.view : s.ev;
      const fx = L.fixtureAt(j);
      const railBase = inner => `<aside class="p5rail">${inner}
          <button class="p5railbtn p5railbtn--nav" data-open="tacticas"><span class="p5railbtn__t">${t('Tácticas')}</span></button>
        </aside>`;
      if (!fx) return {
        tag: t('Ver rival'), title: t('Ver rival'), p5: true,
        html: `<div class="p5riv"><div class="p5riv__main">
          <div class="p5panel p5riv__board"><p class="p5riv__need">${t('El rival de esta eliminatoria aún no se ha sorteado.')}</p></div>
          </div>${railBase('')}</div>`
      };
      const r = L.team(fx.h === U ? fx.a : fx.h);
      const row = s.table[r.id];
      /* La valoración de la fuerza del rival es la estimación del cuerpo
         técnico (empleados F3.1): la cierran el analista de rivales y el
         segundo analista; sin ellos puede mentir. La tabla y los resultados
         son hechos y van exactos siempre. El detalle de jugadores solo se
         descubre con el informe cerrado (rs.exact): la regla 4 de la
         investigación de club — sin cobertura el panel dice lo mismo que
         la pantalla original, «necesitas un analista». */
      const rs = L.rivalScout(r);
      const stars = clamp(Math.round((rs.est - 64) / 5), 1, 5);
      const diff = L.userStrength() - rs.est;
      const verdict = t(diff > 4 ? 'Somos favoritos: hay que imponer nuestro ritmo desde el principio.'
        : diff < -4 ? 'Rival superior. Conviene juntar líneas y salir a la contra.'
        : 'Partido muy igualado: los detalles decidirán.');
      const where = fx.neutral
        ? t('Final en {venue}', { venue: fx.venue })
        : fx.h === U ? t('Juega en {stadium}', { stadium: L.team(U).stadium }) : t('Juega en casa');
      const squad = (D.leaguePlayers && D.leaguePlayers[r.id]) || [];
      const xi = rs.exact ? L.rivalXI(r) : [];
      const asp = rs.exact ? L.rivalAspects(r) : null;
      const FACETS = [['PO', 'Portero'], ['PA', 'Pase'], ['AG', 'Regate'], ['FE', 'Remate'], ['EN', 'Entradas'], ['TI', 'Tiro']];
      const boardHead = `<div class="p5riv__boardhead"><b>${esc(t('Informe del rival'))}</b><span>${esc(compShort(compOf(j)))} · ${esc(fxLabel(fx))} · ${esc(where)}</span></div>`;
      const needMsg = squad.length
        ? t('Necesitas un analista de rivales o más conocimiento del club para descubrir a sus jugadores.')
        : t('No hay registro de su plantilla en esta competición.');
      const boardInfo = () => {
        const ver = `<p class="p5riv__verdict"><strong>${t('Ojeador')}:</strong> ${esc(verdict)}</p>`;
        if (!asp) return boardHead + ver + `<p class="p5riv__need">${esc(needMsg)}</p>`;
        /* La lista de jugadores del informe: secciones por demarcación,
           media real y el once probable marcado con el triángulo oro. */
        const inXi = new Set(xi.map(p => p.s));
        const secciones = ['POR', 'DEF', 'MED', 'DEL'].map(pos => {
          const lista = squad.filter(p => p.pos === pos).sort((a, b) => b.med - a.med);
          if (!lista.length) return '';
          return `<tr class="p5riv__posrow"><td colspan="4">${esc(t(POS[pos] || pos))}</td></tr>`
            + lista.map(p => `<tr class="${inXi.has(p.s) ? 'is-xi' : ''}">
              <td class="p5pos"><span class="tag pos-${pos}">${esc(t(POS_SHORT[pos] || pos))}</span></td>
              <td class="p5riv__pname">${esc(p.s)}</td>
              <td class="p5num"><span class="p5cell p5cell--pts">${p.med}</span></td>
              <td class="p5mark">${inXi.has(p.s) ? '◀' : ''}</td></tr>`).join('');
        }).join('');
        return boardHead + ver + `<div class="p5riv__tblwrap"><table class="p5tbl p5riv__tbl"><colgroup><col class="c-pos"><col><col class="c-num"><col class="c-mark"></colgroup>
            <thead><tr><th></th><th>${t('Jugador')}</th><th class="num">${t('Media')}</th><th></th></tr></thead>
            <tbody>${secciones}</tbody></table></div>`;
      };
      const boardParams = () => {
        if (!asp) return boardHead + `<p class="p5riv__need">${esc(needMsg)}</p>`;
        const rows = FACETS.map(([k, lbl]) => `<div class="p5riv__frow">
            <span class="p5riv__flbl">${t(lbl)}</span>
            <span class="p5riv__fbar"><i style="width:${clamp(asp[k], 0, 99)}%"></i></span>
            <b>${asp[k]}</b></div>`).join('');
        const orden = FACETS.slice().sort((a, b) => asp[b[0]] - asp[a[0]]);
        return boardHead + `<div class="p5riv__params">${rows}</div>
          <p class="p5riv__verdict">${t('Su mejor faceta')}: <strong>${t(orden[0][1])} ${asp[orden[0][0]]}</strong> · ${t('Su flanco')}: <strong>${t(orden[5][1])} ${asp[orden[5][0]]}</strong></p>`;
      };
      const boardCalif = () => {
        /* Hechos de la temporada: últimos resultados de liga y sus
           goleadores — siempre visibles, no los cubre la niebla. */
        const ultimos = [];
        (s.results || []).forEach(jor => (jor || []).forEach(m => {
          if (m.h !== r.id && m.a !== r.id) return;
          const home = m.h === r.id;
          const gf = home ? m.hg : m.ag, gc = home ? m.ag : m.hg;
          ultimos.push({ opp: L.team(home ? m.a : m.h), gf, gc, o: gf > gc ? 'V' : gf < gc ? 'D' : 'E' });
        }));
        const last5 = ultimos.slice(-5);
        const goles = Object.values(s.pstats || {}).filter(x => x.team === r.id && x.g > 0)
          .sort((a, b) => b.g - a.g || a.name.localeCompare(b.name)).slice(0, 5);
        const colRes = `<div class="p5riv__col"><div class="p5riv__colt">${t('Últimos resultados')}</div>
          ${last5.length ? last5.map(x => `<div class="p5riv__res"><i class="st st--${x.o}">${outcomeLetter(x.o)}</i><span class="p5riv__resn">${esc(x.opp.name)}</span><b class="p5riv__ress">${x.gf}-${x.gc}</b></div>`).join('')
            : `<p class="note">${t('Aún sin resultados en liga.')}</p>`}</div>`;
        const colGol = `<div class="p5riv__col"><div class="p5riv__colt">${t('Goleadores')}</div>
          ${goles.length ? goles.map(g => `<div class="p5riv__res"><span class="p5riv__resn">${esc(g.name)}</span><b class="p5riv__ress">${g.g}</b></div>`).join('')
            : `<p class="note">${t('Sin goles anotados.')}</p>`}</div>`;
        const ficha = `<div class="p5riv__fichacal">
            ${row ? `<span>${t('Posición')}: <strong>${L.positionOf(r.id)}º</strong> (${t('{n} puntos', { n: row.pts })})</span>` : `<span>${esc(r.country ? t(r.country) : r.league || '')}</span>`}
            ${row ? `<span>${t('Goles')}: <strong>${row.gf} / ${row.gc}</strong></span>` : ''}
            ${row ? `<span>${t('Racha')}: ${streak(row.last)}</span>` : ''}
          </div>`;
        return boardHead + ficha + `<div class="p5riv__calif">${colRes}${colGol}</div>`;
      };
      /* Seis facetas navy del once probable — cifra con informe cerrado,
         signo de incógnita con la niebla abierta (como el original). */
      const facets = FACETS.map(([k, lbl]) => `<div class="p5riv__fac"><span>${t(lbl)}</span><b${asp ? '' : ' class="is-off"'}>${asp ? asp[k] : '?'}</b></div>`).join('');
      /* El responsable del informe: quien más aporta a la niebla
         (debilidades_rival del analista / info_rival del segundo). */
      const fxm = window.STAFF && s.staff2 ? STAFF.fxOf(s.staff2) : {};
      const rolInf = (fxm.debilidades_rival || 0) > (fxm.info_rival || 0) && s.staff2 && s.staff2.analista ? 'analista' : 'segundo';
      const empInf = s.staff2 && s.staff2[rolInf];
      const person = rolInf === 'segundo' ? staffPerson('segundo')
        : empInf ? { name: empInf.name, look: empInf.look, photo: staffPhotoFor(empInf, 'analista'), emp: empInf } : staffPerson('segundo');
      const rolLabel = rolInf === 'analista' ? t('Analista táctico') : t('Segundo entrenador');
      const staffHtml = person && person.emp
        ? `<span class="p5riv__face">${G.portrait(person, true)}</span>
           <span class="p5riv__who"><b>${esc(person.name)}</b><span>${esc(rolLabel)}</span>
           <span class="p5riv__meter"><i style="width:${clamp((person.emp.level || 1) * 10, 0, 100)}%"></i></span></span>`
        : `<span class="p5riv__face"></span><span class="p5riv__who"><b>${t('Función sin cubrir')}</b>
           <button class="p5railbtn p5railbtn--nav p5riv__hire" data-open="empleados"><span class="p5railbtn__t">${t('Contratar')}</span></button></span>`;
      /* Campo con el once probable — dibujado solo con el informe
         cerrado; sin cobertura queda el césped vacío, como el original. */
      const pitchSvg = () => {
        const W = 118, H = 44;
        const stripes = Array.from({ length: 12 }, (_, i) => `<rect x="${i * 10}" y="0" width="10" height="${H}" fill="${i % 2 ? '#4c8f38' : '#57a13f'}"/>`).join('');
        const linesSvg = `<g fill="none" stroke="#e8f4e0" stroke-width=".7">
            <rect x="1" y="1" width="116" height="42"/><line x1="59" y1="1" x2="59" y2="43"/>
            <circle cx="59" cy="22" r="6"/><circle cx="59" cy="22" r=".8" fill="#e8f4e0"/>
            <rect x="1" y="13" width="10" height="18"/><rect x="107" y="13" width="10" height="18"/>
            <rect x="1" y="18" width="4" height="8"/><rect x="113" y="18" width="4" height="8"/>
          </g>`;
        const lineas = [xi.filter(p => p.pos === 'POR'), xi.filter(p => p.pos === 'DEF'),
          xi.filter(p => p.pos === 'MED'), xi.filter(p => p.pos === 'DEL')].filter(l => l.length);
        const nOut = Math.max(1, lineas.length - 1);
        const dots = lineas.map((line, li) => {
          const x = li === 0 ? 8 : 26 + (li - 1) * (70 / Math.max(1, nOut - 1));
          return line.map((p, i) => {
            const y = line.length === 1 ? H / 2 : 7 + (H - 14) * (i / (line.length - 1));
            const nm = String(p.s || '').split(' ').pop().slice(0, 11);
            return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.7" fill="${(r.colors && r.colors[0]) || '#333'}" stroke="#fff" stroke-width=".6"/>
              <text x="${x.toFixed(1)}" y="${(y + 5.2).toFixed(1)}" class="p5riv__pnum">${esc(nm)}</text>`;
          }).join('');
        }).join('');
        return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${stripes}${linesSvg}${dots}</svg>`;
      };
      const teamBox = `<div class="p5rivteam">
          <div class="p5rivteam__n">${esc(r.name)}</div>
          <div class="p5rivteam__row"><span class="p5rivteam__crest">${G.crest(r)}</span>
            <span class="p5rivteam__med"><span class="p5rivteam__lbl">${t('Media equipo')}</span>
              <span class="stars" aria-label="${esc(t('Nivel {n} de {m}', { n: stars, m: 5 }))}">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span></span>
              <b class="p5rivteam__est">${rs.exact ? rs.est : `${rs.lo}-${rs.hi}`}</b></span></div>
          <div class="p5rivteam__pos">${row ? t('{n}º en Liga', { n: L.positionOf(r.id) }) : esc(r.country ? t(r.country) : r.league || '')}</div>
        </div>`;
      const board = rivView === 'params' ? boardParams() : rivView === 'calif' ? boardCalif() : boardInfo();
      return {
        tag: t('Ver rival'), title: t('Ver rival'), p5: true,
        html: `<div class="p5riv">
          <div class="p5riv__main">
            <div class="p5panel p5riv__board">${board}</div>
            <div class="p5riv__low">
              <div class="p5riv__side">
                <div class="p5riv__facets">${facets}</div>
                <div class="p5riv__staff">${staffHtml}</div>
              </div>
              <div class="p5riv__pitchbox">
                ${xi.length ? `<div class="p5riv__pitcht">${t('Once probable')}</div>` : ''}
                <div class="p5riv__pitch">${pitchSvg()}</div>
              </div>
            </div>
          </div>
          <aside class="p5rail">
            <button class="p5railbtn p5railbtn--nav${rivView === 'params' ? ' is-on' : ''}" data-action="riv-view" data-arg="params"><span class="p5railbtn__t">${t('Parámetros')}</span></button>
            <button class="p5railbtn p5railbtn--nav${rivView === 'calif' ? ' is-on' : ''}" data-action="riv-view" data-arg="calif"><span class="p5railbtn__t">${t('Calificación')}</span></button>
            ${teamBox}
            <button class="p5railbtn p5railbtn--nav" data-open="tacticas"><span class="p5railbtn__t">${t('Tácticas')}</span></button>
          </aside>
        </div>`
      };
    },

    /* La hoja «INGRESOS Y GASTOS» (PV-13, calco del ingresos.png de
       PCF5): solapas INGR.+GAST./INGRESOS/GASTOS y POR SEMANA/TEMPORADA,
       selector de semana con su rango de fechas, paneles de categorías
       con barras, totales por banda, la tabla de balances por semana y
       las cajas SEMANA ANTERIOR/ACTUAL — todo lee los buckets que el
       ledger estampa por semana (F.weeks), no inventa cifras. Debajo,
       la banca del club conserva sus paneles funcionales. */
    caja() {
      const s = S();
      const F = L.finance ? L.finance() : { loans: [], inv: [], red: 0, hist: [], weeks: {} };
      const weeks = F.weeks || {};
      /* La semana hojeada es la en curso (la del evento del calendario)
         salvo hojeado — las liquidaciones de la jornada n caen en la
         semana n y los hechos del día a día en la semana abierta. */
      const evWk = ((L.eventAt ? L.eventAt(s.ev) : null) || {}).week;
      const cur = (typeof evWk === 'number' ? evWk : (s.results || []).length) + 1;
      cajaSem = cajaSem === null ? cur : clamp(cajaSem, 1, cur);
      const per = cajaPeriodo === 'temporada' ? 'temporada' : 'semana';
      const view = { ing: 'ing', gas: 'gas' }[cajaView] || 'ambos';
      const sem = cajaSem;

      const bucket = w => weeks[w] || null;
      const bagOf = (w, side) => (bucket(w) && bucket(w)[side]) || {};
      const sumBag = bag => Math.round(Object.values(bag).reduce((a, v) => a + v, 0) * 10) / 10;
      /* El bucket del periodo elegido: la semana o la temporada entera
         agregada categoría a categoría. */
      const bagPer = side => {
        if (per === 'semana') return bagOf(sem - 1, side);
        const acc = {};
        Object.values(weeks).forEach(w => Object.entries(w[side] || {})
          .forEach(([k, v]) => { acc[k] = Math.round(((acc[k] || 0) + v) * 10) / 10; }));
        return acc;
      };
      /* Las filas que PCF5 dibuja: cada rótulo cubre una o varias
         categorías del bucket — «Otros» recoge además lo no previsto,
         así el TOTAL siempre cuadra con la bolsa. */
      const ROWS_I = [
        { cats: ['taq'], l: 'Taquilla' }, { cats: ['pub'], l: 'Publicidad' },
        { cats: ['tv'], l: 'Televisión' }, { cats: ['cred'], l: 'Crédito' },
        { cats: ['inv'], l: 'Inversiones' }, { cats: ['vent'], l: 'Venta y cesiones' }];
      const ROWS_O = [
        { cats: ['fich'], l: 'Contratar jugador' },
        { cats: ['nomj', 'nom'], l: 'Salario jugadores' },
        { cats: ['nome'], l: 'Salario empleados' },
        { cats: ['primas'], l: 'Primas jugadores' },
        { cats: ['seg'], l: 'Seguros jugadores' },
        { cats: ['hosp'], l: 'Hospitales' },
        { cats: ['obras'], l: 'Remodelar estadio' },
        { cats: ['cred'], l: 'Créditos e intereses' },
        { cats: ['inv'], l: 'Inversiones' },
        { cats: ['emp'], l: 'Contratar empleados' }];
      const rowsOf = (side, bag) => {
        const rows = (side === 'i' ? ROWS_I : ROWS_O).map(r => ({
          l: r.l, cats: r.cats,
          amt: Math.round(r.cats.reduce((a, c) => a + (bag[c] || 0), 0) * 10) / 10
        }));
        const named = new Set(rows.flatMap(r => r.cats));
        const resto = Math.round(Object.entries(bag)
          .filter(([c]) => !named.has(c)).reduce((a, [, v]) => a + v, 0) * 10) / 10;
        rows.push({ l: side === 'i' ? 'Otros ingresos' : 'Otros gastos', cats: [], amt: resto });
        return rows;
      };

      /* Panel de categorías con la barra proporcional a la derecha —
         espejo de la columna del original. */
      const panel = (side, title) => {
        const bag = bagPer(side);
        const rows = rowsOf(side, bag);
        const max = Math.max(0.1, ...rows.map(r => Math.abs(r.amt)));
        return `<div class="p5caja__box p5caja__box--${side}">
          <div class="p5caja__boxt">${t(title)}</div>
          ${rows.map(r => `<div class="p5caja__ln${r.amt === 0 ? ' is-zero' : ''}">
            <span class="p5caja__lbl">${t(r.l)}</span>
            <i class="p5caja__bar"><b style="--v:${Math.round(Math.abs(r.amt) / max * 100)}%"></b></i>
            <b class="p5caja__amt">${mMoney(Math.abs(r.amt))}</b>
          </div>`).join('')}
        </div>`;
      };
      /* El detalle de las solapas INGRESOS/GASTOS: los movimientos del
         periodo agrupados bajo su banda de categoría. En temporada el
         cargo que se repite con el mismo rótulo (nóminas, tele, cuotas)
         se compacta a «×n»; el que lleva nombre propio queda asiento a
         asiento. */
      const catLbl = (side, cat) => {
        const rows = side === 'i' ? ROWS_I : ROWS_O;
        const hit = rows.find(r => r.cats.includes(cat));
        return hit ? hit.l : (side === 'i' ? 'Otros ingresos' : 'Otros gastos');
      };
      const detalle = (side, title) => {
        let items = [];
        if (per === 'temporada') {
          const acc = new Map();
          Object.keys(weeks).sort((a, b) => a - b).forEach(w => (weeks[w].items || []).forEach(it => {
            if ((side === 'i') !== (it.amount >= 0)) return;
            const soloTag = !it.params || Object.keys(it.params).every(k => k === 'tag');
            if (soloTag) {
              const k = `${it.cat}|${it.key}`;
              const a = acc.get(k) || { cat: it.cat, key: it.key, params: it.params, amount: 0, n: 0 };
              a.amount += it.amount; a.n++;
              acc.set(k, a);
            } else {
              items.push({ cat: it.cat, key: it.key, params: it.params, amount: it.amount, n: 1 });
            }
          }));
          items = items.concat([...acc.values()].map(a => ({ ...a, amount: Math.round(a.amount * 10) / 10 })));
        } else {
          items = ((bucket(sem - 1) || {}).items || [])
            .filter(it => (side === 'i') === (it.amount >= 0));
        }
        const por = new Map();
        items.forEach(it => {
          const l = catLbl(side, it.cat);
          if (!por.has(l)) por.set(l, []);
          por.get(l).push(it);
        });
        const body = [...por.entries()].map(([l, its]) =>
          `<tr class="p5caja__cat"><td colspan="2">${t(l)}</td></tr>` +
          its.map(it => `<tr>
            <td>${esc(textOf({ key: it.key, params: it.n > 1 ? { ...(it.params || {}), tag: '' } : it.params }))}${it.n > 1 ? ` <b class="p5caja__cnt">×${it.n}</b>` : ''}</td>
            <td class="num ${it.amount < 0 ? 'neg' : 'pos'}">${(it.amount < 0 ? '' : '+') + mMoney(Math.abs(it.amount))}</td>
          </tr>`).join('')).join('');
        return `<div class="p5caja__box p5caja__box--${side} p5caja__box--detail">
          <div class="p5caja__boxt">${t(title)}</div>
          ${body ? `<table class="tbl tbl--mini p5caja__det"><tbody>${body}</tbody></table>`
            : `<p class="p5caja__empty">${t('Sin movimientos en este periodo.')}</p>`}
        </div>`;
      };

      /* El rango «Del {a} al {b}» de la semana n: sus días van del día
         siguiente a la jornada n-1 al día de la jornada n. */
      const day = w => new Date(D.seasonStart.y, D.seasonStart.m, D.seasonStart.d + 7 * w);
      const span = t('Del {a} al {b}', {
        a: I.dateShort(new Date(day(sem - 1).getTime() - 6 * 86400000)),
        b: I.dateShort(day(sem - 1)) });

      const totI = sumBag(bagPer('i')), totO = sumBag(bagPer('o'));

      /* La tabla de balances por semana: el neto de cada bucket — y en
         partidas legadas sin desglose, la variación que el histórico
         del saldo (F.hist) ya grababa jornada a jornada. */
      const balWeeks = [];
      for (let n = 1; n <= cur; n++) {
        const b = bucket(n - 1);
        let net = null;
        if (b) net = Math.round((sumBag(b.i) + sumBag(b.o)) * 10) / 10;
        else {
          const h = (F.hist || []).find(p => p.w === n);
          const hAnt = (F.hist || []).find(p => p.w === n - 1);
          if (h) net = Math.round((h.m - (hAnt ? hAnt.m : (D.career && D.career.money) || s.money)) * 10) / 10;
        }
        balWeeks.push({ n, net });
      }
      const maxNet = Math.max(0.1, ...balWeeks.map(w => Math.abs(w.net || 0)));
      const BW = 1000, BH = 132, BP = 8;
      const nWks = Math.max(cur, D.teams ? (D.teams.length - 1) * 2 : cur);
      const step = (BW - 2 * BP) / nWks;
      const midY = BH - 26;
      const bars = balWeeks.map(w => {
        const h = w.net === null ? 2 : Math.max(2, Math.round(Math.abs(w.net) / maxNet * (midY - BP)));
        const y = (w.net || 0) >= 0 ? midY - h : midY;
        return `<rect class="p5caja__bbar${w.net === null ? ' is-nil' : w.net < 0 ? ' is-neg' : ''}${w.n === sem && per === 'semana' ? ' is-sel' : ''}"
          x="${(BP + (w.n - 1) * step + step * 0.18).toFixed(1)}" y="${y.toFixed(1)}"
          width="${(step * 0.64).toFixed(1)}" height="${h.toFixed(1)}"/>`;
      }).join('');
      /* El eje de semanas del original: marcas para toda la temporada y
         número cada 10. */
      const axis = Array.from({ length: nWks }, (_, i) => {
        const x = BP + i * step + step / 2;
        return `<line class="p5caja__tick" x1="${x.toFixed(1)}" y1="${BH - 18}" x2="${x.toFixed(1)}" y2="${BH - 12}"/>` +
          ((i + 1) % 10 === 1 ? `<text class="p5caja__wnum" x="${x.toFixed(1)}" y="${BH - 2}">${i + 1}</text>` : '');
      }).join('');
      const balChart = `<div class="p5caja__bal">
        <div class="p5caja__boxt">${t('Balance')}</div>
        <svg viewBox="0 0 ${BW} ${BH}" preserveAspectRatio="none" aria-hidden="true">
          <line class="p5caja__zero" x1="${BP}" y1="${midY}" x2="${BW - BP}" y2="${midY}"/>
          ${bars}
          ${axis}
          <text class="p5caja__axlbl" x="${BP + 4}" y="${BP + 4}">${t('Sem')}</text>
        </svg>
        <span class="p5caja__balcap">${t('Tabla de balances por semana')}</span>
      </div>`;

      /* Las cajas del pie: SEMANA ANTERIOR cierra restando de la caja
         viva los netos de las semanas posteriores — la taquilla del
         partido diferido asienta después del pulso del histórico y las
         cuentas tienen que cuadrar; si falta un bucket (partida legada)
         queda el histórico como colchón. */
      const netOf = w => {
        const b = bucket(w);
        return b ? Math.round((sumBag(b.i) + sumBag(b.o)) * 10) / 10 : null;
      };
      const cajaAlCierre = n => {
        let caja = s.money, ok = true;
        for (let w = n; w <= cur - 1; w++) {
          const net = netOf(w);
          if (net === null) { ok = false; break; }
          caja -= net;
        }
        if (ok) return Math.round(caja * 10) / 10;
        const h = (F.hist || []).find(p => p.w === n);
        return h ? h.m : null;
      };
      const wkBox = (n, titulo, caja) => {
        const i = sumBag(bagOf(n - 1, 'i')), o = sumBag(bagOf(n - 1, 'o'));
        return `<div class="p5caja__wk">
          <div class="p5caja__wkt">${t(titulo)}</div>
          <table class="tbl tbl--mini"><tbody>
            <tr><td>${t('Ingresos')}</td><td class="num pos">${n < 1 ? '—' : '+' + mMoney(i)}</td></tr>
            <tr><td>${t('Gastos')}</td><td class="num neg">${n < 1 ? '—' : mMoney(o)}</td></tr>
            <tr><td>${t('Caja')}</td><td class="num">${caja === null ? '—' : `<b>${mMoney(caja)}</b>`}</td></tr>
          </tbody></table>
          ${n === cur ? `<span class="caja__sub">${t(s.money < 300 ? '¡Saldo bajo!' : '{u} disponibles', { u: unitW() })}
            ${F.red > 0 ? `<em class="caja__redflag">${t('{n} semanas en rojo', { n: F.red })}</em>` : ''}</span>` : ''}
        </div>`;
      };

      const tab = (act, arg, l, on) => `<button class="p5caja__tab${on ? ' is-on' : ''}" data-action="${act}" data-arg="${arg}">${t(l)}</button>`;
      const mains = view === 'ambos'
        ? `<div class="p5caja__duo">${panel('i', 'Ingresos')}${panel('o', 'Gastos')}</div>`
        : view === 'ing' ? detalle('i', 'Ingresos') : detalle('o', 'Gastos');
      const totals = `<div class="p5caja__tot p5caja__tot--i${view === 'gas' ? ' is-off' : ''}">
          <span>${t('Total ingresos')}</span><b>${(totI >= 0 ? '+' : '') + mMoney(totI)}</b></div>
        <div class="p5caja__tot p5caja__tot--o${view === 'ing' ? ' is-off' : ''}">
          <span>${t('Total gastos')}</span><b>${mMoney(totO)}</b></div>`;

      return {
        tag: t('Caja'), title: t('Ingresos y gastos'), p5: true,
        html: `<div class="p5caja">
          <div class="p5caja__tabs">
            <div class="p5caja__tgrp">
              ${tab('caja-view', 'ambos', 'Ingr.+gast.', view === 'ambos')}
              ${tab('caja-view', 'ing', 'Ingresos', view === 'ing')}
              ${tab('caja-view', 'gas', 'Gastos', view === 'gas')}
            </div>
            <div class="p5caja__tgrp">
              ${tab('caja-periodo', 'semana', 'Por semana', per === 'semana')}
              ${tab('caja-periodo', 'temporada', 'Temporada', per === 'temporada')}
            </div>
          </div>
          <div class="p5caja__head">
            <b class="p5caja__title">${t(view === 'ing' ? 'Ingresos' : view === 'gas' ? 'Gastos' : 'Ingresos y gastos')}</b>
            ${per === 'semana'
              ? `<span class="p5caja__semk">${t('Semana')}</span>
                 <span class="p5caja__sel">
                   <button class="p5selnav" data-action="caja-sem" data-arg="-1" ${sem <= 1 ? 'disabled' : ''}>◀</button>
                   <b>${sem === cur ? `${t('Actual')} ${fmt(sem)}` : fmt(sem)}</b>
                   <button class="p5selnav" data-action="caja-sem" data-arg="1" ${sem >= cur ? 'disabled' : ''}>▶</button>
                 </span>
                 <span class="p5caja__span">${span}</span>`
              : `<span class="p5caja__span">${t('Temporada {s}', { s: D.season })}</span>`}
          </div>
          ${mains}
          <div class="p5caja__tots">${totals}</div>
          ${view === 'ambos' ? `<div class="p5caja__low">
            <div class="p5caja__wkrow">
              ${wkBox(sem - 1, 'Semana anterior', sem > 1 ? cajaAlCierre(sem - 1) : null)}
              ${wkBox(sem, 'Semana actual', s.money)}
            </div>
            ${balChart}
          </div>` : ''}
          <div class="p5caja__bank">${SECTIONS.finHtml ? SECTIONS.finHtml() : ''}</div>
          <div class="p5status">${t('Los asientos se anotan al cerrarse cada semana; la semana en curso engorda en vivo.')}</div>
        </div>`
      };
    },

    /* La banca del club dentro de Caja (factory F-09, spec finanzas):
       los créditos vivos con sus cuotas y la amortización anticipada,
       las inversiones a plazo con su vencimiento y el rescate sin
       rendimiento, el acceso al modal de tramos y la nota honesta de la
       vacante — sin financiero no hay quien gestione el excedente. La
       alarma de números rojos se ve aquí mismo, donde nace el hecho. */
    finHtml() {
      const s = S();
      if (!L.finance) return '';
      const F = L.finance();
      const cfg = (window.STAFFDEF && STAFFDEF.FIN) || {};
      const finOk = !!(s.staff2 && s.staff2.financiero);
      /* Tarjetas de banca (F-34): el crédito con su barra de amortización
         y la inversión con la cuenta atrás — cifra protagonista, la frase
         larga queda debajo en una línea. */
      const loans = F.loans.map(ln => {
        const pay = L.loanPayoff ? L.loanPayoff(ln.id) : null;
        const pct = pay && ln.principal
          ? Math.max(0, Math.min(100, Math.round((1 - pay.capital / ln.principal) * 100))) : 0;
        return `<div class="finc">
          ${G.icon('i3-cash', 'finc__ic', PCF.icons3d.viewBox('i3-cash'))}
          <div class="finc__main">
            <div class="finc__name">${t('Crédito de {n}', { n: mMoney(ln.principal) })}</div>
            <div class="finc__bar"><i style="--v:${pct}%"></i></div>
            <div class="finc__sub">${t('quedan {w} cuotas de {c} · capital pendiente {p}', { w: ln.left, c: mMoney(ln.weekly), p: pay ? mMoney(pay.capital) : '—' })}</div>
          </div>
          <span class="finc__fig"><b>${ln.left}</b><i>${t('cuotas')}</i></span>
          ${pay ? `<button class="btn btn--ghost" data-action="loan-amortize" data-arg="${ln.id}" ${pay.capital + pay.penalty > s.money ? 'disabled' : ''}>${t('Amortizar')}</button>` : ''}
        </div>`;
      }).join('');
      const invs = F.inv.map(iv => {
        const restan = Math.max(0, iv.ends - (s.results || []).length);
        const pct = iv.weeks ? Math.max(0, Math.min(100, Math.round((1 - restan / iv.weeks) * 100))) : 0;
        return `<div class="finc">
          ${G.icon('i3-cash', 'finc__ic', PCF.icons3d.viewBox('i3-cash'))}
          <div class="finc__main">
            <div class="finc__name">${t('Inversión de {n} a {w} semanas', { n: mMoney(iv.amount), w: iv.weeks })}</div>
            <div class="finc__bar finc__bar--inv"><i style="--v:${pct}%"></i></div>
            <div class="finc__sub">${t('vence en {n} semanas · devuelve {m}', { n: restan, m: mMoney(Math.round(iv.amount * (1 + iv.y) * 10) / 10) })}</div>
          </div>
          <span class="finc__fig finc__fig--inv"><b>${restan}</b><i>${t('semanas')}</i></span>
          <button class="btn btn--ghost" data-action="inv-cancel" data-arg="${iv.id}">${t('Rescatar')}</button>
        </div>`;
      }).join('');
      const llenos = F.loans.length >= (cfg.loanMax || 2);
      const plans = L.invTerms ? L.invTerms() : [];
      const invForm = finOk
        ? `<div class="neg__form">
            <label class="neg__fld"><span>${t('Invertir excedente')} (${unitM()})</span>
              <input class="neg__in" type="number" min="1" step="1" data-invamount value="${moneyOut(Math.max(5, Math.floor(s.money / 4)))}"></label>
            ${plans.map(p => `<button class="btn" data-action="inv-make" data-arg="${p.weeks}" ${F.inv.some(x => x.weeks === p.weeks) ? 'disabled' : ''}>${t('a {w} semanas · +{y}%', { w: p.weeks, y: Math.round(p.yield * 1000) / 10 })}</button>`).join('')}
          </div>`
        : `<p class="note">${t('Sin director financiero el club no gestiona inversiones.')}</p>`;
      /* La banda de previsión (spec finanzas §Flujo): el saldo proyectado
         a 4/8/12 semanas con la horquilla del oficio del financiero y
         los próximos vencimientos — sin profesional la banda se queda
         honestamente vacía («sin previsión»). */
      const cf = L.cashForecast ? L.cashForecast() : null;
      const vencs = F.loans.map(ln => ({ at: (s.results || []).length + ln.left,
          txt: t('última cuota del crédito de {n}', { n: mMoney(ln.principal) }) }))
        .concat(F.inv.map(iv => ({ at: iv.ends,
          txt: t('vence la inversión de {n}', { n: mMoney(iv.amount) }) })))
        .sort((a, b) => a.at - b.at);
      /* Las horquillas como bandas sobre una escala común (F-34): cada
         horizonte es un tramo lo→hi con el punto medio marcado, no una
         frase. La tabla conserva el contrato de las 3 filas. */
      const scale = cf
        ? { lo: Math.min(...cf.rows.map(r => r.lo)), hi: Math.max(...cf.rows.map(r => r.hi)) }
        : null;
      if (scale && scale.hi - scale.lo < 1) scale.hi = scale.lo + 1;
      const prevRows = cf ? cf.rows.map(r => {
        const x0 = (r.lo - scale.lo) / (scale.hi - scale.lo) * 100;
        const x1 = (r.hi - scale.lo) / (scale.hi - scale.lo) * 100;
        const xm = (r.mid - scale.lo) / (scale.hi - scale.lo) * 100;
        return `<tr>
            <td class="prevw__w">${t('a {n} semanas', { n: r.weeks })}</td>
            <td class="prevw__scale"><span class="prevw__band" style="left:${x0.toFixed(1)}%;width:${(x1 - x0).toFixed(1)}%"><i style="left:${xm.toFixed(1)}%"></i></span></td>
            <td class="num"><b>${mMoney(r.mid)}</b><small>${t('entre {a} y {b}', { a: mMoney(r.lo), b: mMoney(r.hi) })}</small></td>
          </tr>`;
      }).join('') : '';
      const prevHtml = `<div class="field caja__prev"><span class="field__label">${t('Previsión de caja')}</span>
        ${cf
          ? `${cf.redIn !== null ? `<p class="caja-warn" data-forecast-red>${t('La previsión ve números rojos en {n} semanas.', { n: cf.redIn })}</p>` : ''}
            <table class="tbl tbl--mini prevw"><tbody>${prevRows}</tbody></table>
            <p class="caja-note">${t('Horquilla del ±{n}% según tu financiero.', { n: cf.band })}</p>
            ${vencs.length ? `<div class="vencs">${vencs.map(v => `<span class="venc" data-tip="${esc(t('en la jornada {n}', { n: v.at + 1 }))}">
              ${G.icon('i3-calendar', 'venc__ic', PCF.icons3d.viewBox('i3-calendar'))}
              <span class="venc__tx">${esc(v.txt)}</span><b class="venc__j">J${v.at + 1}</b></span>`).join('')}</div>` : ''}`
          : `<p class="caja-vac">${G.icon('i3-cash', 'caja-vac__ic', PCF.icons3d.viewBox('i3-cash'))}${t('Sin director financiero no hay previsión: la caja se mira al día.')}</p>`}
        </div>`;
      return `<div class="field caja__bank"><span class="field__label">${t('Créditos e inversiones')}</span>
        ${F.red > 0 ? `<p class="caja-warn">${t('La caja lleva {n} semanas en números rojos: la junta empieza a mirar la cuenta.', { n: F.red })}</p>` : ''}
        ${loans || invs ? `<div class="fincs">${loans}${invs}</div>` : ''}
        <div class="neg__actions">
          <button class="btn" data-open="credito" ${llenos ? 'disabled' : ''}>${t(llenos ? 'Tope de créditos vivos' : 'Pedir crédito')}</button>
        </div>
        ${invForm}</div>${prevHtml}`;
    },

    /* Modal del crédito (spec finanzas §Flujo): los tramos abiertos por
       reputación con la cuota semanal resultante y el coste total — la
       condición que el financiero ya apretó si tiene oficio. */
    credito() {
      const s = S();
      const F = L.finance ? L.finance() : { loans: [] };
      const cfg = (window.STAFFDEF && STAFFDEF.FIN) || {};
      const rep = L.reputationInfo ? Math.round(L.reputationInfo().rep) : 0;
      const llenos = F.loans.length >= (cfg.loanMax || 2);
      const rows = (L.loanTerms ? L.loanTerms() : []).map(tr => `<div class="item"><div class="item__main">
          <div class="item__title">${t('Crédito de {n}', { n: mMoney(tr.amount) })}</div>
          <div class="item__sub">${tr.open
            ? t('cuota semanal de {c} durante {w} semanas · coste total {t} ({r}% de interés)', { c: mMoney(tr.weekly), w: cfg.loanWeeks || 20, t: mMoney(tr.total), r: tr.rate })
            : t('el banco solo lo firma a clubes de reputación {r}', { r: tr.needRep })}</div></div>
          <button class="btn btn--go" data-action="loan-take" data-arg="${tr.amount}" ${tr.open && !llenos ? '' : 'disabled'}>${t('Firmar')}</button>
        </div>`).join('');
      return {
        tag: t('Caja'), title: t('Pedir crédito'), cls: 'modal--neg5',
        html: `<div class="neg__pane">
            <div class="neg__pane-title">${t('El banco')}</div>
            <p class="note">${t('El banco presta según la reputación del club (la tuya: {r}). El interés lo negocia tu director financiero.', { r: rep })}</p>
            ${llenos ? `<p class="note">${t('Ya tienes {n} créditos vivos: amortiza uno antes de pedir otro.', { n: F.loans.length })}</p>` : ''}
          </div>
          <div class="list">${rows}</div>`
      };
    },

    /* La fila superior del calco «JUNTA DIRECTIVA» (PV-14, ref
       real640/junta.png): el panel MANAGER con la confianza de los
       directivos (barra de tiles dithered + celda flecha con el nivel)
       y el panel EVALUACIÓN COMO MANAGER con la reputación y la
       confianza del público. El objetivo de la temporada, los avisos y
       los comunicados viven en el panel del palco — contrato del
       smoke-directiva intacto (data-board, .card de objetivo,
       .field__label «La Junta», data-boardstatus/notices/ult). */
    juntaHtml() {
      if (!L.boardRead) return '';
      const s = S();
      const b = L.boardRead();
      if (!b || !b.objective) return '';
      const obj = b.objective;
      const espera = obj.key === 'nodescender' ? t('la junta pide no caer al descenso')
        : obj.key === 'permanencia' ? t('la junta pide alejarse del descenso')
        : obj.key === 'copa' ? t('la junta pide la Copa sin descuidar la Liga')
        : obj.key === 'ascenso' ? t('la junta pide subir a Primera')
        : t('la junta espera al equipo entre los {n} primeros', { n: obj.target });
      const stCls = { ontrack: '', risk: 'status--warn', done: 'status--go', failed: 'status--bad' }[b.status] || '';
      const stTxt = { ontrack: 'En el objetivo', risk: 'En riesgo', done: 'Cumplido', failed: 'Fracasado' }[b.status] || '';
      const trend = b.confidence > b.prev + 0.5 ? t('al alza') : b.confidence < b.prev - 0.5 ? t('a la baja') : t('estable');
      const trendCls = b.confidence > b.prev + 0.5 ? 'is-up' : b.confidence < b.prev - 0.5 ? 'is-down' : '';
      const lectura = b.read === 'exact'
        ? t('Tu asistente la lee en el {n}%: {t}.', { n: Math.round(b.confidence), t: trend })
        : b.read === 'range'
          ? t('Tu asistente la sitúa en torno al {n}%.', { n: Math.round(b.confidence / 10) * 10 })
          : t('Sin asistente, el palco solo susurra: nadie lee a la junta con precisión.');
      const rojos = (s.finance && s.finance.red > 0)
        ? `<p class="caja-warn">${t('La junta también lee la cuenta: {n} semanas en números rojos.', { n: s.finance.red })}</p>` : '';
      /* El ultimátum vivo y el cese consumado (F-12) se leen también en
         el bloque: el palco no esconde sus plazos ni sus decisiones. */
      const ultimLine = b.ultimatum
        ? `<p class="caja-warn caja-warn--ult" data-boardult>${t('Ultimátum del palco por {causa}: quedan {n} semanas para revertir la situación.', { causa: t({ rendimiento: 'el rendimiento deportivo', economico: 'la economía del club', plantilla: 'la plantilla' }[b.ultimatum.kind] || b.ultimatum.kind), n: b.ultimatum.weeks })}</p>`
        : b.fired
          ? `<p class="caja-warn caja-warn--ult" data-boardult>${t('La junta cesó al mánager: la carrera en el club ha terminado.')}</p>` : '';
      /* Comunicados como líneas de teletipo con el sello del palco —
         una fila, nunca un párrafo (ESTILO §0.1). */
      const comunicados = b.notices.length
        ? `<div class="junta-nots" data-boardnotices>${b.notices.slice(0, 4).map(n =>
            `<div class="junta-not"><span class="junta-not__txt">${esc(t(n.key, n.params))}</span></div>`).join('')}</div>` : '';
      /* Las barras PCF5: 10 celdas (las 5 primeras con su tile dithered
         propio del strip cosechado, las 6-10 repiten la quinta como en
         el original) y la celda-flecha celeste con el nivel en navy.
         La lectura del asistente sigue siendo el tooltip de la barra. */
      const jmeter = (v, tip) => `<span class="p5junta__meter" data-tip="${esc(tip || '')}">${Array.from({ length: 10 }, (_, i) =>
        `<i${i < v ? ` class="is-on p5jt${Math.min(i + 1, 5)}"` : ''}></i>`).join('')}<b class="p5junta__mnum">${v}</b></span>`;
      /* Los figurines: directivos en chaqueta de palco y afición en
         chaqueta de grada — retratos STAFFFACE deterministas. */
      const figs = (role, n, semilla) => {
        if (!window.STAFFFACE) return '';
        let out = '';
        for (let i = 0; i < n; i++) {
          const src = STAFFFACE.faceFor({ id: 'junta:' + semilla + ':' + i, role, name: role === 'ojeador' ? 'Socio ' + i : 'Directivo ' + i });
          if (src) out += `<img class="p5junta__fig" src="${src}" alt="" onerror="this.remove()">`;
        }
        return out ? `<span class="p5junta__figs">${out}</span>` : '';
      };
      const conf10 = clamp(Math.round(b.confidence / 10), 0, 10);
      const rep = L.reputationInfo ? Math.round(L.reputationInfo().rep) : 0;
      const rep10 = clamp(Math.round(rep / 10), 0, 10);
      const mood = L.pressFansMood ? L.pressFansMood() : null;
      const fansPct = mood ? Math.round(Math.min(1, Math.max(0, ((mood.fans || 0) - 0.6) / 0.7)) * 100) : 0;
      const fans10 = clamp(Math.round(fansPct / 10), 0, 10);
      /* F-36 — la grada en palabras y medidores (contrato del harness:
         la píldora se lee por innerText intacta). */
      const grada = mood ? (() => {
        const heat = Math.round(mood.heat || 0);
        return `<div class="grada">
          <span class="grada__pill${mood.crisis ? ' is-crisis' : ''}">${G.icon('i3-news', 'grada__ic', PCF.icons3d.viewBox('i3-news'))}<span>${t('Ánimo de la grada: {mood}.', { mood: t(mood.key) })}${mood.crisis ? ' ' + t('La prensa habla de crisis en el club.') : ''}</span></span>
          <span class="grada__meter" data-tip="${esc(t('La afición responde a resultados y expectativa: su ánimo mueve la demanda de la entrada'))}"><i style="--v:${fansPct}%"></i><em style="left:${Math.round(0.4 / 0.7 * 100)}%"></em></span>
          <span class="grada__heat${heat >= 60 ? ' is-hot' : ''}" data-tip="${esc(t('Termómetro de la prensa: el ruido acumulado de la campaña'))}"><i style="--v:${heat}%"></i><b>${heat}</b></span>
        </div>`;
      })() : '';
      return `<div class="p5junta__top">
        <div class="p5panel p5junta__palco" data-board>
          <div class="p5junta__band">${t('Manager')}</div>
          <div class="p5junta__mgr">${esc(D.userManager || '')}</div>
          <div class="p5junta__confrow">
            ${figs('secretario', 2, 'dir')}
            <span class="p5junta__clbl">${t('Confianza de los directivos')}</span>
            ${jmeter(conf10, lectura)}
            <span class="caja__delta ${trendCls}">${trendCls === 'is-up' ? '▲' : trendCls === 'is-down' ? '▼' : '▮'} ${esc(trend)}</span>
          </div>
          <div class="card junta__obj">
            ${G.icon('i3-decisions', 'junta__ic', PCF.icons3d.viewBox('i3-decisions'))}
            <div class="caja-kpi__tx"><div class="card__k">${t('Objetivo de la temporada')}</div>
            <div class="card__v card__v--obj">${esc(t(obj.label))} <span class="status ${stCls}" data-boardstatus>${esc(t(stTxt))}</span></div>
            <div class="card__s">${esc(espera)} · ${s.results.length ? t('{n}º en Liga', { n: b.pos }) : t('sin jornadas jugadas')}</div></div>
          </div>
          ${rojos}${ultimLine}
          <span class="field__label p5junta__notlbl">${t('La Junta')}</span>
          ${comunicados}
        </div>
        <div class="p5panel p5junta__eval">
          <div class="p5junta__band">${t('Evaluación como manager')}</div>
          <div class="p5junta__confrow p5junta__confrow--rep">
            ${jmeter(rep10, t('La reputación del mánager: la nota que te da el fútbol'))}
            <span class="p5junta__evsub">${t('Reputación {n}', { n: rep })}</span>
          </div>
          <div class="p5junta__confrow">
            ${figs('ojeador', 3, 'pub')}
            <span class="p5junta__clbl">${t('Confianza del público')}</span>
            ${jmeter(fans10, t('La afición responde a resultados y expectativa: su ánimo mueve la demanda de la entrada'))}
          </div>
          ${grada}
        </div>
      </div>`;
    },

    /* Pantalla del cese (factory F-12, spec directiva §Flujo; PV-25
       calco PCF5): el navydlg de la destitución — banda rayada navy
       «PC FÚTBOL» con el icono «i» sobre un cuerpo claro (post_alarma
       .png: «La Directiva… ha decidido CESARTE») —, el récord del
       mánager como panel de campos biselados en la línea del selector
       post-cese (prom_menudim.png) y la botonera negra. La partida
       muere como carrera pero el save queda: «Volver» devuelve al
       escritorio congelado para el repaso. */
    cese() {
      const s = S();
      const b = L.boardRead ? L.boardRead() : null;
      const f = b && b.fired;
      if (!f) {
        return {
          tag: t('La Junta'), title: t('El palco'), p5: true,
          html: `<div class="cese p5cese"><div class="p5panel p5cese__quiet"><p class="note">${t('La junta siguió la temporada sin sobresaltos: no hay comunicado de cese que leer.')}</p></div></div>`
        };
      }
      const tm = L.team(U) || {};
      const mgrName = D.userManager || t('el mánager');
      const causa = {
        rendimiento: t('la pésima racha de resultados, que dejó el objetivo de la temporada fuera de alcance'),
        economico: t('la situación económica del club, con demasiadas semanas seguidas en números rojos'),
        plantilla: t('la pésima gestión de la plantilla, que se quedó por debajo del número mínimo de jugadores disponibles'),
      }[f.kind] || '';
      const chip = (k, v, cls = '') => `<div class="cls-chipstat"><span>${k}</span><b${cls ? ` class="${cls}"` : ''}>${v}</b></div>`;
      return {
        tag: t('La Junta'), title: t('Comunicado oficial del club'), p5: true,
        html: `<div class="cese p5cese" data-cese="${esc(f.kind)}">
          <div class="p5cese__dlg">
            <div class="p5cese__band"><span class="p5cese__info">i</span><b>${t('PC Fútbol')}</b></div>
            <div class="cese__doc">
              <p class="cese__texto">${t('La junta directiva del {team} ha decidido cesar a {mgr} como entrenador del primer equipo, con efecto inmediato, debido a {causa}.', { team: tm.name, mgr: mgrName, causa })}</p>
              <p class="cese__firma">${t('El palco agradece el trabajo realizado y desea al técnico la mejor de las suertes en su futuro profesional.')}</p>
            </div>
          </div>
          <div class="p5cese__rec">
            <div class="p5cese__rect">${t('Tu récord en el club')}</div>
            <div class="p5cese__slot">
              ${G.crest(tm, 'mini-crest')}
              <span class="p5cese__slotn">${esc(tm.name || '')} — ${esc(mgrName)}</span>
              <span class="p5cese__slotm">${esc(D.season)} · ${f.round ? t('Jornada {n}', { n: f.round }) : t('Pretemporada')}</span>
            </div>
            <div class="p5cese__chips">
              ${chip(t('Posición'), s.results.length ? `${L.positionOf(U)}º` : '—')}
              ${chip(t('Jornadas'), s.results.length)}
              ${chip(t('Confianza'), `${Math.round(b.confidence)}%`, b.confidence < 40 ? 'neg' : 'pos')}
              ${chip(t('Objetivo'), esc(t(b.objective.label)))}
            </div>
          </div>
          <div class="p5cese__act">
            <button class="p5cese__btn p5cese__btn--rep" data-open="clasificacion">${t('Revisar la clasificación')}</button>
            <button class="p5cese__btn p5cese__btn--go" data-action="to-launcher" data-cese-new>${t('Empezar una nueva carrera')}</button>
          </div>
        </div>`
      };
    },

    /* Escena de campeón (factory F-16, spec premios-ceremonias regla
       3): pantalla propia que renderAll abre sola cuando el estado
       declara un título sin celebrar — el trofeo real del pack, los
       titulares del alirón y el palmarés de la carrera ya actualizado
       (champRecord lo escribe en el momento; closeSeason deduplica al
       cruzar el verano). La opción `champion` del setup gobierna la
       apertura; sin ella el título cuenta igual — no hay ceremonia.
       PV-27: calco de la escena del alirón de PCF5
       (~/pcf5-work/real640/supercopa.png) — la vitrina de trofeos
       velada en azul detrás (aquí con el palmarés REAL del mánager:
       cada copa del estante es un título de su carrera, la nueva
       marcada), el diálogo oscuro con banda navy «CAMPEÓN {comp}»,
       campeón con escudo+club+míster, el subcampeón bajo su rótulo,
       el trofeo grande a la derecha y el OK abajo a la izquierda. */
    campeon(arg) {
      const s = S();
      const list = L.championTitles ? L.championTitles() : [];
      const tit = list.find(x => x.comp === arg) || list[list.length - 1];
      if (!tit) {
        return {
          tag: t('Celebración'), title: t('¡Campeones!'), p5: true,
          html: `<div class="champ p5champ"><div class="p5panel p5champ__quiet"><p class="note">${t('Aún no hay títulos que celebrar esta temporada.')}</p></div></div>`
        };
      }
      const tm = L.team(U) || {};
      const comp = L.COMPS[tit.comp] || {};
      const compNom = tit.name || comp.name || tit.comp;
      const esLiga = tit.comp === 'liga';
      const contexto = esLiga
        ? (tit.restan > 0
          ? t('Alirón matemático a {n} jornadas del final · {p} puntos', { n: tit.restan, p: tit.pts })
          : t('El título certificado en la última jornada · {p} puntos', { p: tit.pts }))
        : t('Final ante el {rv} en {venue}', { rv: tit.rival || '', venue: tit.venue || '' })
          + (tit.agg ? t(' (global {a}-{b})', { a: tit.agg[0], b: tit.agg[1] }) : '')
          + (tit.pens ? t(' en los penaltis ({a}-{b})', { a: tit.pens[0], b: tit.pens[1] }) : '');
      /* Los titulares: la portada que el título genera — el hecho, el
         contexto que lo decidió y la firma del mánager campeón. */
      const mgrName = D.userManager || t('el mánager');
      const titulares = esLiga
        ? [t('El {team} se proclama campeón de {comp}', { team: tm.name, comp: compNom }),
           tit.restan > 0
             ? t('{n} puntos y el alirón a {r} jornadas del final', { n: tit.pts, r: tit.restan })
             : t('{n} puntos cierran la temporada del título', { n: tit.pts })]
        : [t('El {team} levanta la {comp} en {venue}', { team: tm.name, comp: compNom, venue: tit.venue || '' }),
           t('El {rv} cae en la final{pens}', {
             rv: tit.rival || '',
             pens: tit.pens ? t(' en los penaltis ({a}-{b})', { a: tit.pens[0], b: tit.pens[1] }) : ''
           })];
      titulares.push(t('{mgr} ya es historia del club: su nombre queda ligado al título', { mgr: mgrName }));
      /* El subcampeón: el finalista vencido en las copas (runnerUp lo
         sella champRecord; los títulos legados se resuelven por la
         eliminatoria guardada o por el nombre) o el segundo de la
         tabla en la liga. Con alirón matemático aún no es subcampeón
         oficial — la etiqueta honesta es «perseguidor». */
      let subId = tit.runnerUp || null;
      if (!subId && !esLiga) {
        const ties = ((s.cups || {})[tit.comp] || {}).ties || {};
        const finTie = Object.keys(ties).map(k => ties[k]).filter(x => x && x.winner === U).pop();
        if (finTie) subId = finTie.opp;
      }
      if (!subId && esLiga && L.standings) {
        const r = (L.standings() || [])[1];
        if (r && r.team) subId = r.team.id;
      }
      let sub = (subId && L.team(subId)) || null;
      if (!sub && tit.rival) sub = (D.teams || []).find(x => x.name === tit.rival) || null;
      const subLabel = (esLiga && tit.restan > 0) ? t('Perseguidor') : t('Subcampeón');
      /* La vitrina del fondo es el palmarés real de la carrera — cada
         copa del estante es un título del mánager y la de hoy brilla
         marcada (primera temporada sin career: representa la nueva). */
      const palm = (s.career && Array.isArray(s.career.palmares)) ? s.career.palmares.filter(p => p.comp !== 'award') : [];
      const esNuevo = p => p.season === D.season && p.comp === (tit.palmComp || tit.comp) && p.name === compNom;
      const nTitulos = Math.max(1, palm.length);
      const shelfSrc = palm.length ? palm.slice(-9) : [{ season: D.season, comp: tit.palmComp || tit.comp, name: compNom }];
      const shelf = shelfSrc.map(w => {
        const c = L.COMPS[w.comp] || {};
        const nw = palm.length ? esNuevo(w) : true;
        return `<div class="p5champ__trof${nw ? ' is-new' : ''}" title="${esc(tData(w.name))} · ${esc(w.season)}">
          ${c.trophy ? `<img src="${c.trophy}" alt="" loading="lazy">` : ''}
          <span class="p5champ__trofcap">${w.n > 1 ? `${w.n}× ` : ''}${esc(w.season)}${nw ? ` · <b>${esc(t('Nuevo'))}</b>` : ''}</span>
        </div>`;
      }).join('');
      const cta = L.over
        ? `<button class="p5champ__btn p5champ__btn--ok" data-open="partido">${t('Ir al cierre de temporada')}</button>`
        : `<button class="p5champ__btn p5champ__btn--ok" data-action="close-screen">${t('Seguir con la temporada')}</button>`;
      return {
        tag: t('Celebración'), title: t('¡Campeones!'), p5: true,
        html: `<div class="champ p5champ" data-champ="${esc(tit.comp)}">
          <div class="p5champ__stage">
            <div class="champ__palm p5champ__shelf">${shelf}
              <span class="p5champ__palmcap">${nTitulos > 1 ? t('{n} títulos en tu palmarés de mánager', { n: nTitulos }) : t('Tu primer título como mánager')}</span>
            </div>
            <div class="p5champ__dlg">
              <div class="p5champ__band">${esc(t('Campeón'))} ${esc(tData(compNom))}</div>
              <div class="p5champ__main">
                <div class="p5champ__info">
                  <div class="fin__hero fin__hero--user champ__hero">
                    ${G.crest(tm, 'mini-crest p5champ__crest')}
                    <span class="p5champ__who">
                      <b class="p5champ__club">${esc(tm.name || '')}</b>
                      <i class="p5champ__mgr">${esc(mgrName)}</i>
                      <span class="champ__comp">${esc(tData(compNom))} · ${esc(D.season)}</span>
                    </span>
                  </div>
                  ${sub ? `<div class="p5champ__sub">
                    <span class="p5champ__sublbl">${esc(subLabel)}</span>
                    <div class="p5champ__subrow">
                      ${G.crest(sub, 'mini-crest p5champ__crest p5champ__crest--sub')}
                      <span class="p5champ__who">
                        <b class="p5champ__club">${esc(sub.name || '')}</b>
                        ${sub.coach ? `<i class="p5champ__mgr">${esc(sub.coach)}</i>` : ''}
                      </span>
                    </div>
                  </div>` : ''}
                </div>
                <span class="p5champ__ped">
                  <img class="champ__copa" src="${comp.trophy || ''}" alt="">
                  <span class="fin__hero__meta p5champ__meta">${esc(contexto)}</span>
                </span>
              </div>
              <div class="p5champ__ok">${cta}
                <button class="p5champ__btn" data-open="club">${t('Ver el palmarés')}</button></div>
            </div>
          </div>
          <div class="p5status champ__press">
            ${titulares.map(x => `<p class="champ__headline">${esc(x)}</p>`).join('')}
          </div>
        </div>`
      };
    },

    /* La mesa de ofertas del verano (factory F-13, spec directiva regla
       4): renovación del club si el palco la ofrece, llamadas de la
       liga y del extranjero escaladas por reputación — cada oferta con
       el objetivo que esa junta fijaría y la ficha implícita. La firma
       decide el banquillo de la próxima temporada y la transición la
       ejecuta; sin renovación ni llamadas, el punto muerto es honesto:
       la carrera queda en el aire con salida a una nueva.
       PV-26: calco del «SELECCIÓN DE OFERTAS» de PCF5
       (~/pcf5-work/real640/selofertas.png) — tabla del mánager arriba
       (slot navy/acero con el objetivo resuelto) y mesa de ofertas en
       filas claras con su acción al final. */
    futuro() {
      const of = L.boardOffers ? L.boardOffers() : null;
      const mgrName = D.userManager || t('el mánager');
      const nextSeason = (window.PCF && PCF.evolution && PCF.evolution.pack)
        ? PCF.evolution.pack.nextSeasonLabel(D.season) : '';
      const tm = L.team(U) || {};
      if (!of) {
        return {
          tag: t('La Junta'), title: t('Selección de ofertas'), p5: true,
          html: `<div class="fut p5fut"><div class="p5panel p5fut__quiet"><p class="note">${t('La temporada sigue en curso: el mercado de banquillos se mueve cuando cae el telón.')}</p></div></div>`
        };
      }
      const decided = of.decided;
      const b = L.boardRead ? L.boardRead() : null;
      const crestOf = o => {
        const tt = o.kind === 'foreign'
          ? { id: o.teamId, name: o.name, colors: o.colors || ['#666', '#ddd'], pattern: o.pattern || 'solid' }
          : L.team(o.teamId);
        return tt ? G.crest(tt, 'mini-crest') : '';
      };
      /* La fila del mánager es el slot que negocia (en PCF5 la tabla de
         arriba lista las carreras guardadas: la nuestra es una sola) —
         nombre, club, división y el objetivo de la junta ya resuelto al
         cerrar la temporada. */
      const stObj = { done: ['is-ok', t('Cumplido')], failed: ['is-bad', t('Fracasado')],
        risk: ['is-mid', t('En riesgo')], ontrack: ['is-mid', t('En el objetivo')] };
      const objCell = b && b.objective
        ? `${esc(t(b.objective.label))}${b.status && stObj[b.status]
            ? ` <i class="p5fut__st ${stObj[b.status][0]}">${stObj[b.status][1]}</i>` : ''}`
        : '·';
      const mgrTbl = `<div class="p5fut__mgr">
        <div class="p5fut__hrow p5fut__hrow--mgr">
          <span class="p5fut__ix"></span><span>${t('Mánager')}</span><span>${t('Equipo')}</span><span>${t('División')}</span><span>${t('Objetivo')}</span>
        </div>
        <div class="p5fut__mrow">
          <span class="p5fut__ix"><b>1</b></span>
          <span class="p5fut__c p5fut__c--mgr p5fut__mgrname">${esc(mgrName)}</span>
          <span class="p5fut__c p5fut__c--eq">${G.crest(tm, 'mini-crest')}<b>${esc(tm.name || '')}</b></span>
          <span class="p5fut__c p5fut__c--dv">${esc(D.leagueName || '')}</span>
          <span class="p5fut__c p5fut__c--ob">${objCell}</span>
        </div>
      </div>`;
      /* Cada oferta como fila de la mesa (selofertas): índice en el
         carril oscuro, escudo+equipo con la ficha y los años en la meta,
         la división que ficharía y el objetivo que esa junta fija; la
         acción vive en la celda final — Firmar/Renovar hasta decidir,
         sello después. */
      const ofrRow = (o, i) => {
        const own = o.kind === 'renew';
        const firmada = decided && decided.id === o.id;
        const liga = o.kind === 'foreign' ? o.league : (D.leagueName || '');
        const meta = `${own ? `${t('Renovación del club')} · ` : ''}${t('Ficha')} ${mMoney(o.salary)} · ${t('{n} años', { n: o.years })}`;
        return `<div class="p5fut__ofr${own ? ' is-renew' : ''}${decided ? (firmada ? ' is-signed' : ' is-off') : ''}">
          <span class="p5fut__ix"><b>${i + 1}</b></span>
          <span class="p5fut__c p5fut__c--eq">${crestOf(o)}<span class="p5fut__ofrn"><b>${esc(o.name)}</b><small>${esc(meta)}</small></span></span>
          <span class="p5fut__c p5fut__c--dv">${esc(liga || '—')}</span>
          <span class="p5fut__c p5fut__c--ob">${esc(t(o.objective.label))}</span>
          <span class="p5fut__c p5fut__c--go">${decided
            ? `<span class="p5fut__stamp${firmada ? '' : ' is-off'}">${t(firmada ? 'Firmado' : 'Descartada')}</span>`
            : `<button class="p5fut__sign" data-action="oferta-sign" data-arg="${esc(o.id)}">${t(own ? 'Renovar' : 'Firmar')}</button>`}</span>
        </div>`;
      };
      const sinRenov = of.list.length && !of.list.some(o => o.kind === 'renew') && !decided;
      const vacio = !of.list.length;
      const accion = decided
        ? `<div class="p5fut__act"><button class="p5fut__btn p5fut__btn--go" data-action="next-season">${decided.kind === 'renew'
            ? t('Jugar la {season}', { season: nextSeason })
            : t('Jugar la {season} en el {club}', { season: nextSeason, club: decided.name })}</button></div>`
        : vacio
          ? `<div class="p5fut__act"><button class="p5fut__btn p5fut__btn--go" data-action="to-launcher">${t('Empezar una nueva carrera')}</button></div>`
          : '';
      const estado = vacio
        ? t('El club deja expirar tu contrato y ningún otro banquillo ha llamado: la carrera se queda en el aire. Puedes repasar la temporada desde el escritorio o empezar una nueva.')
        : decided
          ? (decided.kind === 'renew'
              ? t('El mánager renueva su contrato con el club para la próxima temporada.')
              : `${t('El mánager firma su marcha: la próxima temporada dirigirá al {club}.', { club: decided.name })} ${t('El equipo de trabajo se queda en el {club}: en el banquillo nuevo tocará contratar de nuevo.', { club: tm.name || '' })}`)
          : `${sinRenov ? `${t('El club no te ofrece la renovación: las sillas que se mueven son las de otros.')} ` : ''}${t('Firma una de las ofertas para fijar tu banquillo la próxima temporada.')}`;
      return {
        tag: t('La Junta'), title: t('Selección de ofertas'), p5: true,
        html: `<div class="fut p5fut" data-fut>
          ${mgrTbl}
          <div class="p5fut__box">
            <div class="p5fut__band"><b>${t('Ofertas para {name}', { name: mgrName })}</b>
              <span class="p5fut__bandn">${esc(D.season)} · ${of.list.length === 1 ? t('1 oferta sobre la mesa') : t('{n} ofertas sobre la mesa', { n: of.list.length })}</span></div>
            <div class="p5fut__hrow p5fut__hrow--ofr">
              <span class="p5fut__ix"></span><span>${t('Equipo')}</span><span>${t('División')}</span><span>${t('Objetivo')}</span><span class="p5fut__go"></span>
            </div>
            <div class="p5fut__list">
              ${of.list.length ? of.list.map(ofrRow).join('')
                : `<div class="p5fut__empty">${t('{n} ofertas sobre la mesa', { n: 0 })}</div>`}
              <div class="p5fut__fill" aria-hidden="true"><i></i><b></b></div>
            </div>
          </div>
          ${accion}
          <div class="p5status">${estado}</div>
        </div>`
      };
    },

    /* La ventana de amistosos tras la transición (factory F-18, spec
       pretemporada): el calco PV-28 de real640/pretemp.png — navegador
       de rivales por bolsas (divisiones de ESPAÑA y banderas de PAÍSES),
       la tabla RIVALES PARA con su columna de números coloreados y los
       botones acero BORRAR/SEGUIR. El rival se asigna pinchando un
       escudo (IF5MANPT), NO JUGAR tacha el partido marcado y BORRAR
       re-sortea los pendientes. Cada amistoso se juega por el modal de
       siempre y la pantalla se reabre con el marcador puesto; «Empezar
       liga» cierra la fase con lo jugado. */
    pretemporada() {
      const s = S();
      const tm = L.team(U) || {};
      const pre = s.preseason;
      const info = L.preseasonNext ? L.preseasonNext() : { list: [], next: null, played: 0, total: 0 };
      const rows = L.preseasonRows ? L.preseasonRows() : info.list;
      if (!pre || !rows.length) {
        return {
          tag: t('Pretemporada'), title: t('Pretemporada'), p5: true,
          html: `<div class="pre p5pre" data-pre><div class="p5panel p5pre__quiet"><p class="note">${t('La temporada ya está en marcha: la pretemporada quedó atrás.')}</p>
            <div class="confirm__actions"><button class="p5pre__btn p5pre__btn--go" data-action="close-screen">${t('Volver al escritorio')}</button></div></div></div>`
        };
      }
      const pend = !!(L.preseasonPending && L.preseasonPending());
      const started = rows.some(f => f.played);
      /* La fila armada recibe el escudo pinchado; por defecto es el
         próximo partido vivo — el número negro del original. */
      if (!(typeof preArm === 'number' && rows[preArm] && !rows[preArm].played))
        preArm = rows.findIndex(f => !f.played);
      const armF = preArm >= 0 ? rows[preArm] : null;

      /* Bolsas del navegador: las divisiones españolas del mundo y una
         bandera por país europeo con club en la bolsa (el «ESPAÑA /
         PAÍSES» del original — sin Segunda B en el registro: no se
         dibuja lo que no hay). */
      const pools = [['liga', D.leagueName || t('Primera división'), D.teams || []]];
      const seg = D.segundaTeams || [];
      if (seg.length) pools.push(['segunda', (seg.find(x => x.league) || {}).league || t('Segunda División'), seg]);
      const porPais = {};
      (D.uefaTeams || []).forEach(utm => {
        const c = ofrCountryOf(utm);
        if (c) (porPais[c] = porPais[c] || []).push(utm);
      });
      const paises = Object.keys(porPais).sort((a, b) => fmapName(a).localeCompare(fmapName(b), 'es'));
      const esPais = prePool.indexOf('pais:') === 0;
      if ((esPais && !porPais[prePool.slice(5)]) || (prePool === 'segunda' && !seg.length)) prePool = 'liga';
      const poolAct = esPais && porPais[prePool.slice(5)]
        ? [prePool, fmapName(prePool.slice(5)), porPais[prePool.slice(5)]]
        : pools.find(p => p[0] === prePool) || pools[0];
      const usados = new Set(rows.map(f => f.rid));

      const crestGrid = (poolAct[2] || []).filter(x => x && x.id !== U)
        .map(x => `<button type="button" class="p5pre__crest${usados.has(x.id) ? ' is-used' : ''}" data-action="pre-pick" data-arg="${x.id}" data-prv="${esc(x.name)}" data-tip="${esc(x.name)}" ${!pend ? 'disabled' : ''}>${G.crest(x)}</button>`).join('');
      const armTxt = armF
        ? `${preArm + 1} · ${esc((L.team(armF.rid) || {}).name || '')}`
        : esc(t('Elige un partido de la tabla'));
      const kitMini = cols => `<svg class="p5pre__kit" viewBox="0 0 16 18" aria-hidden="true"><path d="M5.2 1.4 2.2 3.6l1.7 2.6 1.3-.9v10.3h5.6V5.3l1.3.9 1.7-2.6-3-2.2h-2Q8.8 3.1 8 3.1T7.2 1.4Z" fill="${(cols || [])[0] || '#fff'}" stroke="${(cols || [])[1] || '#1e293b'}" stroke-width=".8" stroke-linejoin="round"/></svg>`;

      /* Filas RIVALES PARA: fechas derivadas del calendario real — la
         presentación cae la semana antes de la J1 y cada preparación
         la anterior (J1 − 7·(total−i)). */
      const d0 = D.seasonStart || { y: 2000, m: 7, d: 15 };
      const fechaOf = i => {
        const dd = new Date(d0.y, d0.m, d0.d - 7 * (rows.length - i));
        return `${dd.getDate()}-${dd.getMonth() + 1}-${dd.getFullYear()}`;
      };
      const rowHtml = (f, i) => {
        const rv = L.team(f.rid) || {};
        const nCls = f.played ? 'is-done' : f.pres ? 'is-pres' : (i === preArm ? 'is-arm' : 'is-pend');
        const rival = f.skip && !f.played
          ? `<span class="p5pre__noga">${t('No jugar')}</span>`
          : `${G.crest(rv, 'mini-crest')}<b>${esc(rv.name || '')}</b>`;
        const estadio = f.skip ? '·' : (f.home ? (tm.stadium || '·') : (rv.stadium || '·'));
        return `<tr class="pre__card p5pre__row${f.pres ? ' is-pres' : ''}${f.played ? ' is-played' : ''}${f.skip ? ' is-skip' : ''}${i === preArm ? ' is-arm' : ''}${info.next === f ? ' is-next' : ''}"
            data-action="pre-arm" data-arg="${i}">
          <td class="p5pre__n ${nCls}">${i + 1}</td>
          <td class="p5pre__t">${t(f.pres ? 'Presentación' : 'Preparación')}</td>
          <td class="p5pre__rv"><span class="p5pre__rvin">${rival}${f.played ? ` <b class="pre__res">${f.hg} - ${f.ag}</b>` : ''}</span></td>
          <td class="p5pre__st">${esc(estadio)}</td>
          <td class="p5pre__f">${fechaOf(i)}</td>
        </tr>`;
      };

      const presPend = rows.some(f => f.pres && !f.played && !f.skip);
      const gate = presPend && L.preseasonGate ? L.preseasonGate() : null;
      const estimacion = gate
        ? gate.band === 'top'
          ? t('El financiero estima ~{n} espectadores y {m} de taquilla.', { n: fmt(gate.lo), m: mMoney(gate.income) })
          : gate.band === 'mid'
            ? t('El financiero estima entre {a} y {b} espectadores.', { a: fmt(gate.lo), b: fmt(gate.hi) })
            : t('Sin un financiero al nivel, la asistencia de la presentación no se puede estimar.')
        : '';
      const precio = presPend ? `<div class="p5pre__price">
        <span class="p5pre__plab">${t('Precio de la presentación')}</span>
        <span class="p5pre__pfield"><input id="rng-presprice" type="range" min="1500" max="9000" step="250" value="${pre.presPrice}" data-bind="presprice"><b id="out-presprice">${fmtTicket(pre.presPrice)}</b></span>
        <span class="p5pre__pgate" id="out-pregate">${esc(estimacion)}</span>
      </div>` : '';
      const pacto = !started && pend ? `<span class="p5pre__pact">${t('Amistosos pactados')}</span>
        <span class="seg p5pre__seg">${[3, 4, 5].map(n => `<button type="button" class="${pre.planned === n ? 'is-on' : ''}" data-action="pre-count" data-arg="${n}">${n}</button>`).join('')}</span>` : '';
      const lectura = !pend && info.total
        ? t('La fase quedó congelada con la opción de pretemporada apagada.')
        : t('Pincha un escudo para asignarlo al partido marcado');

      return {
        tag: t('Pretemporada'), title: t('Pretemporada'), p5: true,
        html: `<div class="pre p5pre" data-pre>
          <div class="p5pre__top">
            <section class="p5pre__pick">
              <div class="p5pre__pname">${esc(poolAct[1])}</div>
              <div class="p5pre__crests">${crestGrid || `<span class="p5pre__nopool">${t('Sin clubes en esta bolsa')}</span>`}</div>
              <div class="p5pre__pickfoot">
                <button type="button" class="p5pre__nojug" data-action="pre-drop" data-tip="${esc(t('Tacha el partido marcado: no se disputará'))}" ${!pend || !armF ? 'disabled' : ''}>✕&nbsp;${t('No jugar')}</button>
                <span class="p5pre__field" data-prvfield>${armTxt}</span>
              </div>
            </section>
            <section class="p5pre__pools">
              <div class="p5pre__es">
                <div class="p5pre__oband">${t('España')}</div>
                <div class="p5pre__eslist">${pools.map(([pid]) => `<button type="button" class="p5pre__div${prePool === pid ? ' is-on' : ''}" data-action="pre-pool" data-arg="${pid}">${t(pid === 'liga' ? 'Primera' : 'Segunda')}</button>`).join('')}</div>
              </div>
              <div class="p5pre__pa">
                <div class="p5pre__oband">${t('Países')}</div>
                <div class="p5pre__flags">${paises.map(c => `<button type="button" class="p5pre__flag${prePool === 'pais:' + c ? ' is-on' : ''}" data-action="pre-pool" data-arg="pais:${c}" data-prv="${esc(fmapName(c))}" data-tip="${esc(fmapName(c))}">${window.PCFFlagIcons ? PCFFlagIcons.html(c) : esc(fmapName(c))}</button>`).join('')}</div>
                <div class="p5pre__pfield">${esPais ? esc(fmapName(prePool.slice(5))) : ''}</div>
              </div>
            </section>
          </div>
          <div class="p5pre__band">
            <span class="p5pre__rlab"><i></i><i></i><i></i><b>${t('Rivales para')}</b></span>
            <span class="p5pre__rmgr">${esc(D.userManager || '')}</span>
            <span class="p5pre__rclub"><b>${esc(tm.name || '')}</b>${kitMini(tm.colors)}</span>
          </div>
          <table class="p5pre__tbl">
            <thead><tr><th class="p5pre__h0"></th><th>${t('Partido')}</th><th>${t('Rival')}</th><th>${t('Estadio')}</th><th>${t('Fecha')}</th></tr></thead>
            <tbody>${rows.map(rowHtml).join('')}</tbody>
          </table>
          <div class="p5pre__bot">
            ${precio}
            <div class="p5pre__btns">
              ${pend ? `<button type="button" class="p5pre__btn" data-action="pre-reseed" data-tip="${esc(t('Sortea otros emparejamientos para los partidos pendientes'))}"><i class="p5pre__bx">✕</i>${t('Borrar')}</button>` : ''}
              ${pend && info.next ? `<button type="button" class="p5pre__btn" data-action="pre-skip">${t('Empezar liga')}</button>` : ''}
              <button type="button" class="p5pre__btn p5pre__btn--go" data-action="${pend && info.next ? 'pre-play' : 'close-screen'}"${pend && info.next ? ` data-tip="${esc(t(info.next.pres ? 'Jugar la presentación' : 'Jugar el amistoso'))}"` : ''}><i class="p5pre__ball"></i>${t('Seguir')}</button>
            </div>
          </div>
          <div class="p5status">${pacto}<span class="p5pre__stxt">${esc(lectura)} · ${esc(D.season)} · ${info.played} ${t('de')} ${info.total} ${t('jugados')} · ${t('Rodaje')} +${pre.chem}</span></div>
        </div>`
      };
    },

    /* «JUNTA DIRECTIVA» — calco PV-14 de real640/junta.png: arriba los
       paneles MANAGER y EVALUACIÓN (juntaHtml), debajo la tabla de
       CRÉDITOS con sus checkboxes rosa y el bloque PRIMAS con campos
       ◀▶ y botón ok; la taquilla completa el panel inferior como en la
       composición original, y el cierre es el botón ? INFO MANAGER. */
    decisiones() {
      const s = S();
      const g = L.gateEstimate();
      const F = L.finance ? L.finance() : { loans: [], red: 0 };
      /* Los campos de prima preparan el valor pendiente (◀▶) y el ok
         lo firma — el estado es efímero de pantalla como cajaView. */
      if (juntaPrima === null) juntaPrima = s.bonus;
      if (juntaPrimaObj === null) juntaPrimaObj = s.bonusObj || 0;
      if (juntaCred != null && !F.loans.some(ln => ln.id === juntaCred)) juntaCred = null;
      const fill = Math.round(g.fill * 100);
      const cfgFin = (window.STAFFDEF && STAFFDEF.FIN) || {};
      const llenos = F.loans.length >= (cfgFin.loanMax || 2);
      const paySel = juntaCred != null && L.loanPayoff ? L.loanPayoff(juntaCred) : null;
      /* CRÉDITOS — la tabla rosa del original: checkbox de selección
         (amarillo al marcar) + cifras en celdas celeste/oliva; el
         amortizar del pie actúa sobre la fila marcada. */
      const credN = Math.max(4, F.loans.length);
      const credRows = Array.from({ length: credN }, (_, i) => {
        const ln = F.loans[i];
        if (!ln) return `<tr class="is-empty"><td class="p5jc0"></td><td class="p5jc1"></td><td class="p5jc2"></td><td class="p5jc3"></td><td class="p5jc4"></td></tr>`;
        const sel = juntaCred === ln.id;
        return `<tr${sel ? ' class="is-sel"' : ''}>
          <td class="p5jc0"><button class="p5junta__chk${sel ? ' is-on' : ''}" data-action="junta-cred" data-arg="${ln.id}">${sel ? '✓' : ''}</button></td>
          <td class="p5jc1">${i + 1}</td>
          <td class="p5jc2">${mMoney(ln.principal)}</td>
          <td class="p5jc3">${mMoney(ln.weekly)}</td>
          <td class="p5jc4">${ln.left}</td>
        </tr>`;
      }).join('');
      /* PRIMAS — el campo celeste con ◀▶ prepara el valor y el ok lo
         firma; la nota informa del coste real del valor vigente. */
      const primaFila = (lbl, pend, cur, stepAct, okAct) => `<div class="p5junta__prow">
        <span class="p5junta__plbl">${t(lbl)}</span>
        <span class="p5junta__pfield">
          <button class="p5selnav" data-action="${stepAct}" data-arg="-1" ${pend <= 0 ? 'disabled' : ''}>◀</button>
          <b>${t('{n} mill.', { n: pend })}</b>
          <button class="p5selnav" data-action="${stepAct}" data-arg="1" ${pend >= 3 ? 'disabled' : ''}>▶</button>
        </span>
        <button class="p5junta__ok" data-action="${okAct}" ${pend === cur ? 'disabled' : ''}>ok</button>
      </div>`;
      return {
        tag: t('Decisiones'), title: t('Junta directiva'), p5: true,
        html: `<div class="p5junta">
          ${SECTIONS.juntaHtml ? SECTIONS.juntaHtml() : ''}
          <div class="p5junta__mid">
            <div class="p5panel p5junta__cred">
              <div class="p5junta__band">${t('Créditos bancarios')}</div>
              <table class="p5junta__ctbl">
                <thead><tr><th class="p5jh0"></th><th class="p5jh1">${t('Nº')}</th><th class="p5jh2">${t('Cantidad')}</th><th class="p5jh3">${t('A pagar')}</th><th class="p5jh4">${t('Sem')}</th></tr></thead>
                <tbody>${credRows}</tbody>
              </table>
              ${F.loans.length === 0 ? `<p class="p5junta__cempty">${t('Sin créditos vivos.')}</p>` : ''}
              <div class="p5junta__cfoot">
                <button class="p5junta__cbtn" data-action="loan-amortize" data-arg="${juntaCred || ''}" ${!paySel || paySel.capital + paySel.penalty > s.money ? 'disabled' : ''}>${t('Amortizar')}${paySel ? ` · ${mMoney(paySel.capital + paySel.penalty)}` : ''}</button>
                <button class="p5junta__cbtn" data-open="credito" ${llenos ? 'disabled' : ''}>${t(llenos ? 'Tope de créditos vivos' : 'Pedir crédito')}</button>
              </div>
            </div>
            <div class="p5junta__midcol">
              <div class="p5panel p5junta__primas">
                <div class="p5junta__band">${t('Primas del vestuario')}</div>
                ${primaFila('Por partido', juntaPrima, s.bonus, 'prima-step', 'prima-ok')}
                ${primaFila('Por objetivo', juntaPrimaObj, s.bonusObj || 0, 'primaobj-step', 'primaobj-ok')}
                <p class="p5junta__pnote">${t('Cada victoria cuesta {n} M en primas y sube la moral del vestuario.', { n: s.bonus * 11 })}</p>
                <p class="p5junta__pnote">${t('La prima por objetivo se abona si el equipo cumple la meta de la junta: {n} M para el vestuario.', { n: (s.bonusObj || 0) * 11 })}</p>
              </div>
              <div class="p5junta__offers">
                ${SECTIONS.loanInOffersHtml ? SECTIONS.loanInOffersHtml() : ''}
                ${SECTIONS.loanOptOffersHtml ? SECTIONS.loanOptOffersHtml() : ''}
                ${SECTIONS.loanOffersHtml ? SECTIONS.loanOffersHtml() : ''}
                ${SECTIONS.saleOffersHtml ? SECTIONS.saleOffersHtml('offer') : ''}
              </div>
            </div>
          </div>
          <div class="p5panel p5junta__taq">
            <div class="p5junta__band">${t('Precio medio de la entrada')}</div>
            <div class="p5junta__taqrow">
              <div class="p5junta__taqprice">
                <b class="taq__price" id="out-ticket">${fmtTicket(s.ticket)}</b>
                <label class="sr-only" for="rng-ticket">${t('Precio medio de la entrada')}</label>
                <input id="rng-ticket" type="range" min="1500" max="9000" step="250" value="${s.ticket}" data-bind="ticket">
              </div>
              <div class="p5junta__taqcell">
                <span class="p5junta__taqk">${t('Asistencia prevista')}</span>
                <b class="p5junta__taqv"><span id="out-att">${fmt(g.attendance)}</span></b>
                <span class="aforo"><i style="--v:${fill}%"></i></span>
                <span class="p5junta__taqs"><span id="out-fill">${t('{n}% del aforo', { n: fill })}</span></span>
              </div>
              <div class="p5junta__taqcell">
                <span class="p5junta__taqk">${t('Taquilla prevista')}</span>
                <b class="p5junta__taqv"><span id="out-income">${mMoney(g.income)}</span></b>
                <span class="p5junta__taqs">${t('por partido en casa')}</span>
              </div>
              <div class="p5junta__taqcell">
                <span class="p5junta__taqk">${t('Aforo')}</span>
                <b class="p5junta__taqv">${fmt(s.capacity)}</b>
                <span class="p5junta__taqs">${esc(L.team(U).stadium)}</span>
              </div>
            </div>
          </div>
          <div class="p5junta__foot">
            <button class="p5junta__info" data-open="club">? ${t('Info manager')}</button>
          </div>
          <div class="p5status">${t('El ok firma la prima preparada en cada campo; la del objetivo solo se abona si la junta da la meta por cumplida.')}</div>
        </div>`
      };
    },

    /* La bandeja de decisiones (factory F2-2, spec f2-bandeja): los
       paneles del desk traen dilemas con decisión — cada tarjeta expone
       el asunto, quién lo levanta, su recomendación (con la puntería de
       su banda), la cuenta atrás y el coste visible de cada opción.
       El asistente ordena la pila por impacto con el error de su banda;
       debajo queda el cierre reciente con el desenlace narrado. */
    bandeja() {
      const s = S();
      const week = (s.results || []).length;
      const list = L.dilemmaList ? L.dilemmaList() : { open: [], closed: [] };
      const TXT = {
        medico: 'El médico desaconseja convocar a {p}: forzar su vuelta puede acabar en recaída.',
        perla: 'El {club} ofrece {n} millones por {p}: una perla que aún puede crecer.',
        nominas: 'El financiero pide recortar la masa salarial: a este ritmo la caja aguanta unas {n} semanas.',
        /* F2-3 — carrera de empleados: la demanda de subida y la pesca. */
        subida: '{p}, tu {role}, pide una mejora de contrato para renovar: {n} millones al año (+{pct}%).',
        pesca: 'El {club} quiere llevarse a {p}, tu {role}: le ofrece {n} millones al año (cobra {w}).',
        /* F2-4 — vestuario: el conflicto llega con su asunto sembrado. */
        'conflicto:perla': '{p} está quemado con su falta de minutos y empieza a pensar en la salida.',
        'conflicto:veterano': '{p} no encaja su nueva condición de suplente y el malestar se nota en el grupo.',
        'conflicto:enfrentamiento': 'La tensión entre {p} y {q} empieza a partir el vestuario.',
        conflicto: 'Hay malestar en el vestuario: mejor atajarlo a tiempo.',
        /* F2-5 — la rueda de prensa de la previa grande. */
        'prensa:derbi': 'La prensa convoca al míster antes del derbi ante el {rv} (J{j}): el tono de la comparecencia ya es noticia.',
        'prensa:gigante': 'Sala de prensa llena antes del partido ante el {rv} (J{j}): los micrófonos esperan el mensaje del míster.',
        'prensa:directo': 'Duelo directo con el {rv} en la zona baja (J{j}): la prensa quiere titulares del míster.',
        'prensa:crisis': 'Con el club en crisis, la prensa exige comparecencia del míster antes del partido ante el {rv} (J{j}).',
        prensa: 'La prensa convoca al míster antes del partido ante el {rv} (J{j}).'
      };
      const txtKeyOf = d => (d.sub && TXT[d.kind + ':' + d.sub]) ? d.kind + ':' + d.sub : d.kind;
      const ROLE_TAG = { medico: 'Médico', secretario: 'Secretario técnico', financiero: 'Financiero', asistente: 'Asistente', psicologo: 'Psicólogo deportivo', club: 'La prensa' };
      const roleTagOf = r => ROLE_TAG[r] || (window.STAFFDEF && STAFFDEF.ROLES[r] ? STAFFDEF.ROLES[r].name : r);
      const OPTS = {
        medico: ['forzar', 'prudencia'],
        perla: ['vender', 'rechazar', 'esperar'],
        nominas: ['listar', 'austeridad', 'aguantar'],
        subida: ['subir', 'mantener', 'promesa'],
        pesca: ['contraofertar', 'rechazar', 'dejar'],
        conflicto: ['mediar', 'alinear', 'sancionar', 'ignorar'],
        prensa: ['confiado', 'prudente', 'provocador', 'delegar']
      };
      const OPT_LABEL = {
        forzar: 'Forzar el alta', prudencia: 'Esperar al alta natural',
        vender: 'Vender ahora', rechazar: 'Rechazar la oferta', esperar: 'Esperar — la oferta sigue viva',
        listar: 'Poner a {p} en la lista', austeridad: 'Plan de austeridad', aguantar: 'Aguantar sin recortes',
        subir: 'Subir a {n} M/año', mantener: 'Mantener la oferta estándar', promesa: 'Prometer una revisión',
        contraofertar: 'Igualar la oferta', dejar: 'Dejarle marchar',
        mediar: 'Mediar entre las partes', alinear: 'Alinear al vestuario',
        sancionar: 'Sancionar a los implicados', ignorar: 'Mirar para otro lado',
        confiado: 'Comparecencia confiada', prudente: 'Perfil prudente',
        provocador: 'Reto abierto al {rv}', delegar: 'Delegar en el gabinete'
      };
      const OPT_COST = {
        'medico:forzar': 'Si juega y el médico acierta: recaída de 3-6 semanas',
        'medico:prudencia': 'Pierde el próximo partido seguro',
        'perla:vender': '+{n} millones a caja — pierdes a la perla',
        'perla:rechazar': 'La oferta muere — el jugador se queda contento',
        'perla:esperar': 'La oferta puede caducar sola',
        'nominas:listar': 'Posible salida — el vestuario lo nota (−moral)',
        'nominas:austeridad': '−{pct}% en nóminas durante {w} semanas — moral del vestuario −3',
        'nominas:aguantar': 'La junta apunta el desplante (−confianza)',
        'subida:subir': '{n} M/año de nómina nueva — renovado {y} temporadas',
        'subida:mantener': 'Renueva al precio estándar… o anuncia que se marcha libre',
        'subida:promesa': 'Ganas {pw} jornadas — si la palabra cae, se lo tomará mal',
        'pesca:contraofertar': 'Le pagas {n} M/año — si no basta, el aviso te da días para reaccionar',
        'pesca:rechazar': 'La oferta muere sin gesto: su lealtad decide sola',
        'pesca:dejar': 'Se marcha ya — el {club} paga la rescisión de su contrato',
        'conflicto:mediar': 'La mano del psicólogo más la voz del capitán — si falla, estalla',
        'conflicto:alinear': 'La autoridad del grupo decide — sin un capitán de verdad, difícil',
        'conflicto:sancionar': 'Cierra siempre — moral −{s} y confianza −{c} en los implicados',
        'conflicto:ignorar': 'El foco se pudre {w} jornadas y acaba estallando',
        'prensa:confiado': 'Moral del vestuario +{mc} — si pierdes, la confianza pregonada sale cara',
        'prensa:prudente': 'Sin riesgo — el perfil bajo amortigua una eventual derrota',
        'prensa:provocador': 'Moral +{mp} — si ganas es épica; si pierdes, la bravata se cobra',
        'prensa:delegar': 'El gabinete lee el partido por ti — su juicio vale lo que vale su nivel'
      };
      const OUT_TXT = {
        agravada: '{p} recayó al forzar la vuelta ({n} semanas de baja).',
        heroica: '{p} firmó un partido heroico tras el alta forzada.',
        pasada: 'El riesgo pasó sin que jugara un minuto.',
        vendida: 'Venta cerrada.', refused: '{p} no quiso marcharse.',
        muerta: 'El asunto se resolvió sin tu firma.',
        rechazada: 'Oferta rechazada: se queda.',
        espera: 'Decidiste esperar: el asunto siguió su curso.',
        listado: '{p} salió a la venta.', austeridad: 'Plan de austeridad en marcha.',
        aguantado: 'Aguantaste sin recortes — la junta lo notó.',
        prudencia: 'La recuperación siguió su cauce, sin forzar.',
        alta: 'El alta llegó por su cauce.',
        forzado: 'Alta forzada: el juicio llega cuando juegue.',
        subida: 'Renovó con la mejora pedida.',
        acepta: 'Aceptó la renovación estándar.',
        'marcha-anuncia': 'Anuncia que no renovará: se marcha libre en verano.',
        prometida: 'Le prometiste revisar su contrato — la palabra corre plazo.',
        retenido: 'La contraoferta bastó: se queda.',
        'se-marcha': 'Su marcha está anunciada — la ventana de retención corre.',
        liberado: 'Le dejaste marchar: la rescisión ya está cobrada.',
        mediado: 'La mediación sentó: el grupo respira.',
        alineado: 'El vestuario se alineó: la tensión se desinfla.',
        sancionado: 'Sanción aplicada: orden a cambio de cicatriz.',
        ignorado: 'Lo dejaste pasar: el foco siguió pudriéndose.',
        estalla: 'El conflicto estalló en el vestuario: la moral lo notó.',
        convocada: 'La comparecencia quedó firmada: el resultado la juzgará.',
        'conf-ok': 'El tono de la previa quedó refrendado por la victoria.',
        'conf-media': 'El empate dejó el mensaje de la previa a medio camino.',
        'conf-mal': 'La derrota cobró el tono de la previa.',
        ausente: 'La previa pasó sin comparecencia: la prensa anotó el silencio.'
      };
      /* F-36 — la tarjeta visual de la bandeja (ESTILO §0.1): el
         protagonista con cara — jugador por `mktFaceHtml`, empleado por
         `G.portrait`, escudo del rival/comprador — y el medallón del
         empleado que levanta el asunto (megáfono cuando es la prensa
         externa). La cuenta atrás viaja como chip dentro de `.item__sub`
         (contrato de los harnesses: «caduca…» y «recomienda:» siguen
         siendo texto del sub). */
      const plById = id => (s.squad || []).find(p => p.id === id);
      const tmByName = name => (D.teams || []).find(x => x && (x.name === name || x.short === name));
      /* Regla transversal PV: nada de muñecotes — la cara del jugador
         es su foto real o no_player.jpg dentro del marco .mkt-face. */
      const dilFace = (id, pos) => {
        const qid = mktQid(id);
        const foto = (qid && aliPhotoIdx && aliPhotoIdx.has(qid))
          ? `<img class="mkt-face__img" src="media/jugadores/${qid}.webp" alt="" loading="lazy" onerror="this.onerror=null;this.src='img/no_player.jpg'">`
          : `<img class="mkt-face__img" src="img/no_player.jpg" alt="" loading="lazy">`;
        const chip = pos ? `<span class="tag tag--sm pos-${pos} mkt-face__pos">${t(POS_SHORT[pos] || pos)}</span>` : '';
        return `<span class="mkt-face">${foto}${chip}</span>`;
      };
      const empFace = (roleId, cls) => {
        const e = roleId && s.staff2 && s.staff2[roleId];
        return e ? `<span class="${cls}">${G.portrait({ look: e.look, photo: staffPhotoFor(e, roleId) })}</span>` : '';
      };
      const castOf = d => {
        let faces = '';
        if (d.kind === 'conflicto' && Array.isArray(d.pids)) {
          const ps = d.pids.map(plById).filter(Boolean);
          faces = ps.length > 1
            ? `<span class="dil__duel">${ps.slice(0, 2).map(p => dilFace(p.id, p.pos)).join('<i class="dil__vs">⚡</i>')}</span>`
            : ps.length ? dilFace(ps[0].id, ps[0].pos) : '';
        } else if (d.pid) {
          const p = plById(d.pid);
          if (p) faces = dilFace(p.id, p.pos);
        }
        let repRole = d.role !== 'club' ? d.role : null;
        if (!faces && d.empRole) { faces = empFace(d.empRole, 'dil__emp'); if (d.empRole === repRole) repRole = null; }
        if (!faces && repRole && d.kind !== 'prensa') { faces = empFace(repRole, 'dil__emp'); repRole = null; }
        if (d.kind === 'prensa') {
          const tm = tmByName(d.params && d.params.rv);
          if (tm) faces = `<span class="dil__crest">${G.crest(tm)}</span>` + faces;
        }
        /* el otro club en escudo pequeño: el comprador de la perla (la
           oferta viva por offerId, el nombre de respaldo) y el que pesca
           al empleado por su clubId. */
        let crest2 = '';
        if (d.kind === 'pesca' && d.clubId) {
          const tm = L.team(d.clubId);
          if (tm && tm.id !== 'TBD') crest2 = G.crest(tm, 'mini-crest dil__club');
        } else if (d.kind === 'perla') {
          const o = ((s.transfers && s.transfers.offers) || []).find(x => x.id === d.offerId);
          const tmLive = (o && o.club) ? L.team(o.club) : null;
          const tm = (tmLive && tmLive.id !== 'TBD') ? tmLive : tmByName(d.params && d.params.club);
          if (tm && tm.id !== 'TBD') crest2 = G.crest(tm, 'mini-crest dil__club');
        }
        const rep = repRole
          ? empFace(repRole, 'dil__rep')
          : (d.role === 'club' ? `<span class="dil__rep dil__rep--ico">${empRoleIcon('comunicacion')}</span>` : '');
        return `<div class="dil__cast">${faces}${crest2}${rep}</div>`;
      };
      const cardOf = d => {
        const left = Math.max(0, d.expires - week);
        /* F2-3: el financiero medio/alto estima retener vs reemplazar en
           las tarjetas de carrera — la cifra llega a params para que la
           línea de coste la nombre (misma verdad, ninguna duplicada). */
        const params = { ...(d.params || {}) };
        if ((d.kind === 'subida' || d.kind === 'pesca') && d.empRole) {
          if (L.staffRetainCost) {
            const est = L.staffRetainCost(d.empRole);
            if (est) params.m = mMoney1(est.replace);
          }
          const emp = s.staff2 && s.staff2[d.empRole];
          if (emp && window.STAFF && L.contractTargetYear)
            params.y = STAFF.renewalYears(emp, L.contractTargetYear());
          params.pw = (window.STAFFDEF && STAFFDEF.CAREER ? STAFFDEF.CAREER.promiseWeeks : 4);
        }
        /* F2-4: la tarjeta del conflicto nombra su cicatriz y su plazo
           de pudrición con los números de la config — la verdad del
           precio de cada salida a la vista. */
        if (d.kind === 'conflicto') {
          const vcfg = (window.STAFFDEF && STAFFDEF.VESTUARIO) || {};
          params.s = vcfg.sancMoral || 6;
          params.c = vcfg.sancTrust || 5;
          params.w = vcfg.festerWeeks || 3;
        }
        /* F2-5: la tarjeta de la rueda de prensa nombra la carga de
           moral de cada tono con los números de la config — y «delegar»
           solo existe con gabinete contratado (sin él no hay a quién
           pasarle el micrófono). */
        if (d.kind === 'prensa') {
          const pcfg = (window.STAFFDEF && STAFFDEF.PRENSA) || {};
          params.mc = pcfg.confMoralConfiado || 2;
          params.mp = pcfg.confMoralProvocador || 3;
        }
        const opts = (OPTS[d.kind] || [])
          .filter(opt => !(d.kind === 'prensa' && opt === 'delegar' && !(s.staff2 && s.staff2.comunicacion)))
          .map(opt => `
          <button class="btn dil__opt${opt === d.advice ? ' is-adv' : ''}" data-action="dil-pick" data-arg="${d.id}:${opt}">
            <b>${esc(t(OPT_LABEL[opt] || opt, params))}</b>
            <small>${esc(t(OPT_COST[d.kind + ':' + opt] || '', params))}</small>
          </button>`).join('');
        const adviceTxt = d.advice
          ? t('recomienda: {opt}', { opt: t(OPT_LABEL[d.advice] || d.advice, params) })
          : t('sin lectura del director');
        const finTxt = params.m ? ' · ' + t('reemplazar ≈ {m}', { m: params.m }) : '';
        const expChip = `<span class="dil__exp${left <= 1 ? ' dil__exp--hot' : ''}">${left <= 0 ? esc(t('caduca esta jornada')) : left === 1 ? esc(t('caduca en 1 jornada')) : esc(t('caduca en {n} jornadas', { n: left }))}</span>`;
        return `<div class="item item--dil dil--${d.kind}" data-dil="${d.id}">${castOf(d)}<div class="item__main">
          <div class="item__title">${esc(t(TXT[txtKeyOf(d)] || '', params))}</div>
          <div class="item__sub"><span class="dil__who">${esc(t(roleTagOf(d.role)))}</span> · ${esc(adviceTxt)}${esc(finTxt)} ${expChip}</div>
          </div><div class="dil__opts">${opts}</div></div>`;
      };
      const closedOf = d => {
        const done = d.status === 'decided';
        const status = done
          ? t('Decidiste: {opt}', { opt: t(OPT_LABEL[d.choice] || d.choice || '', d.params) })
          : t('Caducó sin decisión ({opt})', { opt: t(OPT_LABEL[d.choice] || '', d.params) });
        const out = d.outcome ? t(OUT_TXT[d.outcome] || '', Object.assign({}, d.params, { n: d.outcomeN != null ? d.outcomeN : (d.params && d.params.n) })) : '';
        return `<div class="item item--dil dil--${d.kind} is-closed" data-dil="${d.id}">${castOf(d)}<div class="item__main">
          <div class="item__title">${esc(t(TXT[txtKeyOf(d)] || '', d.params))}</div>
          <div class="item__sub">${esc(status)}${out ? ' — ' + esc(out) : ''}</div>
          </div><span class="status ${done ? 'status--ok' : 'status--warn'}">${done ? t('Decidido') : t('Caducó')}</span></div>`;
      };
      /* PV-15 — cromo PCF5 libre (no hay pantalla equivalente en el
         original): el panel blanco con banda navy «SOBRE LA MESA» lleva
         las tarjetas de siempre; el rail lo ocupa el asistente que
         ordena la pila (o su vacante con Contratar), la caja navy de
         cifras y la navegación de sección. */
      const asis = s.staff2 && s.staff2.asistente;
      const asisHtml = asis
        ? `<div class="p5dil__asis">
            <span class="p5dil__aface">${G.portrait({ look: asis.look, photo: staffPhotoFor(asis, 'asistente') })}</span>
            <span class="p5dil__awho"><b>${esc(asis.name)}</b><span>${esc(t('Asistente'))}</span>
            <span class="p5dil__ameter"><i style="width:${clamp((asis.level || 1) * 10, 0, 100)}%"></i></span>
            <em>${esc(t('Ordena la mesa por impacto real.'))}</em></span>
          </div>`
        : `<div class="p5dil__asis">
            <span class="p5dil__aface p5dil__aface--vac">${empRoleIcon('asistente')}</span>
            <span class="p5dil__awho"><b>${esc(t('Función sin cubrir'))}</b><span>${esc(t('Asistente'))}</span>
            <em>${esc(t('Sin asistente la pila es de llegada.'))}</em>
            <button class="p5railbtn p5railbtn--nav p5dil__hire" data-open="empleados"><span class="p5railbtn__t">${t('Contratar')}</span></button></span>
          </div>`;
      const hot = list.open.length ? Math.min(...list.open.map(d => Math.max(0, d.expires - week))) : null;
      const kpiHtml = `<div class="p5dil__kpi">
          <span class="p5dil__kpit">${t('Pendientes')}</span><b class="p5dil__kpin">${list.open.length}</b>
          <span class="p5dil__kpit">${t('Próxima caducidad')}</span>
          <span class="p5dil__kpv">${hot === null ? '—' : hot <= 0 ? esc(t('caduca esta jornada')) : hot === 1 ? esc(t('caduca en 1 jornada')) : esc(t('caduca en {n} jornadas', { n: hot }))}</span>
        </div>`;
      return {
        tag: t('Bandeja'), title: t('Bandeja del míster'), p5: true,
        html: `<div class="p5dil">
          <div class="p5dil__row">
            <div class="p5dil__main">
              <div class="p5panel p5dil__board">
                <div class="p5dil__band">${G.icon('i3-tray', 'p5dil__ic', PCF.icons3d.viewBox('i3-tray'))}
                  <span>${esc(t('sobre la mesa'))}</span><b class="p5dil__n">${list.open.length}</b></div>
                <div class="p5dil__scroll">${list.open.length ? list.open.map(cardOf).join('')
                  : `<p class="p5dil__empty">${t('Sin dilemas pendientes: el cuerpo técnico no trae decisiones a tu mesa esta jornada.')}</p>`}</div>
              </div>
              ${list.closed.length ? `<div class="p5panel p5dil__done">
                <div class="p5dil__band p5dil__band--done">${t('Últimas decisiones')}</div>
                <div class="p5dil__cscroll">${list.closed.map(closedOf).join('')}</div>
              </div>` : ''}
            </div>
            <aside class="p5rail">
              ${asisHtml}${kpiHtml}
              <button class="p5railbtn p5railbtn--nav" data-open="decisiones"><span class="p5railbtn__t">${t('Junta directiva')}</span></button>
              <button class="p5railbtn p5railbtn--nav" data-open="empleados"><span class="p5railbtn__t">${t('Empleados')}</span></button>
            </aside>
          </div>
          <div class="p5status" data-tip="${esc(t('Tus empleados traen decisiones que no se toman solas. Cada dilema caduca: dejarlo pasar también es decidir, y el mundo lo cuenta. La recomendación vale lo que vale su oficio y el orden de la mesa lo pone el asistente.'))}">${t('caducan solas · el asistente ordena')}</div>
        </div>`
      };
    },

    /* Las ofertas de cesión entrantes (slice 17): comparecen en la vista
       de directiva durante la primera vuelta — la pretemporada del mundo,
       espejo temporal del mercado. Aceptar materializa al jugador al
       momento y no tiene deshacer: la llegada es un hecho como un
       fichaje. Ignorar es dejar morir la oferta; la negativa del jugador
       se muestra con su textura, sin re-tirada. */
    loanInOffersHtml() {
      if (!L.loanInOffers) return '';
      const offers = L.loanInOffers();
      if (!offers.length) return '';
      const rows = offers.map(o => {
        const fichaTxt = `${esc(o.name)} · ${t(POS[o.pos] || o.pos)} · ${o.med} · ${t('{n} años', { n: o.age })}`;
        const orgTxt = t('cedido por una temporada desde el {club}', { club: o.fromName });
        const optTxt = (typeof o.optPrice === 'number' && o.optPrice > 0)
          ? ` · ${t('opción de compra de {n}', { n: mMoney(o.optPrice) })}` : '';
        const accion = o.materializado
          ? `<span class="status">${t('En el club — cedido')}</span>`
          : o.refused
            ? `<span class="status status--bad">${t('No quiere venir cedido')}</span>`
            : `<button class="btn btn--go" data-action="loanin-accept" data-arg="${o.id}">${t('Aceptar cesión')}</button>`;
        return `<div class="item item--mkt" data-offer="${o.id}">${mktFaceHtml(o.qid || o.id, o.pos)}<div class="item__main"><div class="item__title">${fichaTxt}</div>
          <div class="item__sub">${esc(orgTxt)}${esc(optTxt)}</div></div><div class="item__side">${accion}</div></div>`;
      }).join('');
      return `<div class="field"><span class="field__label">${t('Cesiones ofrecidas al club')}</span>
        <p class="note">${t('Los clubes grandes ofrecen en pretemporada a las perlas que no caben en sus plantillas: juegan contigo una temporada, cobran de tu nómina y vuelven a su club al terminar el año. Las ofertas se retiran al llegar el mercado de invierno.')}</p>
        <div class="list">${rows}</div></div>`;
    },

    /* La ventana de la opción de compra (slice 21): comparece en la vista
       de directiva solo al cerrar la temporada — la opción de la era se
       ejercía en el verano del fin del préstamo. Cada cedido en curso con
       opción transporta su precio preacordado congelado; ejercer es el
       fichaje de verano sin negociación (descuenta presupuesto y caja
       como cualquier fichaje) y no ejercer es dejarlo volver, el default
       pasivo de la casa. La escasez queda visible en el botón
       deshabilitado, espejo del mercado. */
    loanOptOffersHtml() {
      if (!L.loanOptOffers) return '';
      const offers = L.loanOptOffers();
      if (!offers.length) return '';
      const rows = offers.map(o => {
        const fichaTxt = `${esc(o.name)} · ${t(POS[o.pos] || o.pos)} · ${o.med} · ${t('{n} años', { n: o.age })}`;
        const subTxt = t('cedido desde el {club} — vuelve en verano si no se ejerce la opción', { club: o.fromName });
        return `<div class="item item--mkt" data-offer="${o.id}">${mktFaceHtml(o.id, o.pos)}<div class="item__main"><div class="item__title">${fichaTxt}</div>
          <div class="item__sub">${esc(subTxt)}</div></div>
          <div class="item__side"><span class="item__price">${mMoney(o.optPrice)}</span>
          <button class="btn btn--go" data-action="loanopt-exercise" data-arg="${o.id}" ${o.afford ? '' : 'disabled'}>${t('Fichar en propiedad')}</button></div></div>`;
      }).join('');
      return `<div class="field"><span class="field__label">${t('Opciones de compra de los cedidos')}</span>
        <p class="note">${t('Los cedidos con opción pueden quedarse en propiedad al precio preacordado en el contrato de cesión. Si no ejerces, vuelven a su club al pasar de temporada.')}</p>
        <div class="list">${rows}</div></div>`;
    },

    /* La ventana de cesiones del usuario (slice 16): comparece en la
       vista de directiva solo al cerrar la temporada, cuando la
       gramática viva ofrece salida a las perlas sin minutos. Aceptar es
       toggle reversible mientras la ventana esta abierta; ignorar es
       dejar morir la oferta — el default pasivo es el mundo de hoy. La
       negativa del jugador se muestra con su textura, sin re-tirada. */
    loanOffersHtml() {
      if (!L.loanOffers) return '';
      const offers = L.loanOffers();
      if (!offers.length) return '';
      const rows = offers.map(o => {
        const pj = Math.round(o.share * (S().results || []).length);
        const fichaTxt = `${esc(o.name)} · ${t(POS[o.pos] || o.pos)} · ${o.med} · ${t('{n} años', { n: o.age })}`;
        const destTxt = t('{pj} partidos esta temporada — destino: {club}', { pj, club: o.destName })
          + (typeof o.optPrice === 'number' && o.optPrice > 0
            ? ` · ${t('opción de compra de {n}', { n: mMoney(o.optPrice) })}` : '');
        const accion = o.refused
          ? `<span class="status status--bad">${t('No quiere salir cedido')}</span>`
          : o.accepted
            ? `<button class="btn is-on" data-action="loan-toggle" data-arg="${o.id}">${t('Cedido — deshacer')}</button>`
            : `<button class="btn btn--go" data-action="loan-toggle" data-arg="${o.id}">${t('Ceder')}</button>`;
        return `<div class="item item--mkt" data-offer="${o.id}">${mktFaceHtml(o.id, o.pos)}<div class="item__main"><div class="item__title">${fichaTxt}</div>
          <div class="item__sub">${esc(destTxt)}</div></div><div class="item__side">${accion}</div></div>`;
      }).join('');
      return `<div class="field"><span class="field__label">${t('Cesiones de verano')}</span>
        <p class="note">${t('Las perlas que no han tenido minutos pueden salir cedidas una temporada a un club donde sí jueguen. El destino cubre la ficha y el jugador vuelve al final de la próxima temporada.')}</p>
        <div class="list">${rows}</div></div>`;
    },

    /* El recinto como obra viva (factory F-14, spec estadio): aforo con
       su techo estructural y su merma mientras dura la obra de grada,
       césped que se degrada con partidos y lluvia y se renueva, catálogo
       de obras con plazo real — nada es instantáneo ya. El pago a plazos
       lo habilita el financiero medio/alto y la vacante de instalaciones
       deja solo la obra básica a precio de tarifa.
       PV-16 — calco de «ESTADO DE LAS OBRAS» de PCF5
       (real640/obras.png): panel izquierdo con las familias de obras
       (GRADAS/PARKING/EQUIPAMIENTO/SERVICIOS) en barras navy y las
       columnas POR PAGAR/SEM, TOTAL REMODELACIÓN al pie; panel derecho
       con la ficha del recinto (AFORO/PARKING/CÉSPED) sobre la foto y
       el catálogo de remodelar en filas. Los selectores contractuales
       se conservan: .stadium-hero__art/__foto (mountStadiumPhoto),
       .card__k, los .field__label de sección, .stcard y sus chips,
       data-action build/build-terms y la palabra «semanas». */
    estadio() {
      const s = S();
      const tm = L.team(U);
      const st = L.stadiumState();
      const catalog = L.stadiumCatalog();
      const cfg = (window.STAFFDEF && STAFFDEF.STADIUM) || {};
      const debtName = d => (d.name && typeof d.name === 'object')
        ? t(d.name.key, d.name.params) : t(String(d.name).replace(/^@/, ''));
      const merma = st.effective < st.capacity;
      const pitchBad = st.pitch < (cfg.pitchBad || 40);
      const pitchWarn = !pitchBad && st.pitch < (cfg.pitchWarn || 55);
      const pitchWord = pitchBad ? t('Muy deteriorado') : pitchWarn ? t('Deteriorado') : t('Bueno');
      /* Las familias de la tabla PCF5: GRADAS cubre aforo y estructura
         (la cubierta cierra las gradas), PARKING sus niveles, y el
         catálogo 'servicios' se reparte entre EQUIPAMIENTO (césped,
         focos, marcador, megafonía, calefacción) y SERVICIOS (tienda,
         museo, palcos, restaurante). */
      const SERV_IDS = ['tienda', 'museo', 'palcos', 'palcos2', 'restaurante'];
      const famOf = (kind, id) =>
        kind === 'aforo' || kind === 'estructura' ? 'gradas'
        : kind === 'parking' ? 'parking'
        : kind === 'cesped' ? 'equip'
        : SERV_IDS.includes(id) ? 'serv' : 'equip';
      const sameName = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const famOfDebt = d => {
        const it = catalog.find(c => sameName(c.upId ? '@' + c.name : { key: c.name, params: c.params || {} }, d.name));
        return it ? famOf(it.kind, it.id) : 'serv';
      };
      const FAMS = [
        ['gradas', t('Gradas'), 'i3-stadium'],
        ['parking', t('Parking'), 'i3-decisions'],
        ['equip', t('Equipamiento'), 'i3-lineup'],
        ['serv', t('Servicios'), 'i3-goals'],
      ];
      /* Filas del libro de obras (calco de la tabla PCF5): cada familia
         lista TODAS sus líneas posibles — como los rótulos fijos de la
         referencia (FOCOS, CALEF. CESPED…) — y cada una marca su estado
         real en POR PAGAR (cuota viva; 0 si se pagó al contado y sigue
         en marcha) y SEM (semanas que le quedan a la obra). La línea
         sin obra ni deuda deja las celdas vacías, como en PCF5. Las
         cuotas huérfanas (obra cerrada sin línea en el catálogo) se
         apuntan al final de su familia. */
      const catNameObj = it => it.upId ? '@' + it.name : { key: it.name, params: it.params || {} };
      const itemDebt = it => st.debts.find(d => sameName(d.name, catNameObj(it)));
      const workOf = it => st.works.find(w => w.id === it.id);
      const itemName = it => (it.params ? t(it.name, it.params) : t(it.name));
      const famRows = fam => {
        const items = catalog.filter(c => famOf(c.kind, c.id) === fam);
        const rows = items.map(it => {
          const w = workOf(it), dd = itemDebt(it);
          const prog = w
            ? `<span class="p5obras__pr"><i style="--v:${Math.round((w.weeksTotal - w.weeksLeft) / w.weeksTotal * 100)}%"></i></span>` : '';
          return `<div class="p5obras__r${it.done ? ' is-done' : ''}"${w && w.merma ? ` data-tip="${esc(t('Quedan {n} semanas — la grada merma un {p}% el aforo vendible', { n: w.weeksLeft, p: Math.round(w.merma * 100) }))}"` : ''}>
            <span class="p5obras__n">${esc(itemName(it))}${prog}</span>
            <i class="p5obras__pp">${dd ? mMoney(dd.left) : w ? mMoney(0) : '·'}</i>
            <i class="p5obras__sm">${w ? w.weeksLeft : '·'}</i></div>`;
        }).concat(st.debts
          .filter(d => famOfDebt(d) === fam && !items.some(it => sameName(catNameObj(it), d.name)))
          .map(d => `<div class="p5obras__r" data-tip="${esc(t('{n} por jornada — quedan {m}', { n: mMoney(d.weekly), m: mMoney(d.left) }))}">
            <span class="p5obras__n">${esc(debtName(d))}</span>
            <i class="p5obras__pp">${mMoney(d.left)}</i>
            <i class="p5obras__sm">·</i></div>`));
        return rows.join('') || `<div class="p5obras__r is-empty"><span class="p5obras__n">·</span><i class="p5obras__pp">·</i><i class="p5obras__sm">·</i></div>`;
      };
      const totalRemodel = st.debts.reduce((a, d) => a + d.left, 0);
      const obrasPanel = `<section class="p5panel p5obras" id="p5est-obras">
          <div class="p5obras__head">
            <svg class="p5obras__warn" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 23 21H1Z" fill="#ffdf00" stroke="#8a8ab0" stroke-width="1.6"/><rect x="11" y="8.5" width="2" height="6.4" fill="#000"/><rect x="11" y="16.4" width="2" height="2.2" fill="#000"/></svg>
            <b>${t('Estado de las obras')}</b>
            <span class="field__label p5obras__cnt">${esc(t('Obras en curso ({n} de {m})', { n: st.works.length, m: st.worksMax }))}</span>
          </div>
          <div class="p5obras__book">${FAMS.map(([f, label, ic]) =>
            `<div class="p5obras__fam">
              <div class="p5obras__sec">${G.icon(ic, 'p5obras__sic', PCF.icons3d.viewBox(ic))}<b>${esc(label)}</b>
                <span class="p5obras__cols"><i>${esc(t('Por pagar'))}</i><i>${esc(t('Sem'))}</i></span></div>
              ${famRows(f)}
            </div>`).join('')}</div>
          <div class="p5obras__total"><b>${t('Total remodelación')}</b><b class="p5obras__tn">${mMoney(totalRemodel)}</b></div>
        </section>`;
      /* F-38: el catálogo PCF5 — el icono sigue a la obra concreta y el
         kind queda de respaldo (zonas comparten el del estadio). */
      const icoId = {
        megafonia: 'i3-news', focos: 'i3-stadium', marcador: 'i3-table',
        pitch: 'i3-lineup', cesped: 'i3-lineup', calefaccion: 'i3-medic',
        parking: 'i3-decisions', cubierta: 'i3-stadium', tienda: 'i3-cash',
        palcos: 'i3-shield', restaurante: 'i3-goals', museo: 'i3-shield',
      };
      const icoKind = { aforo: 'i3-stadium', cesped: 'i3-lineup', parking: 'i3-decisions', servicios: 'i3-goals', estructura: 'i3-stadium' };
      const ico3 = (ic, id) => { const k = icoId[id] || icoKind[ic] || 'i3-stadium'; return G.icon(k, 'stico', PCF.icons3d.viewBox(k)); };
      const lleno = st.works.length >= st.worksMax;
      const cardOf = it => {
        const nm = it.params ? t(it.name, it.params) : t(it.name);
        const plazo = it.weeks[0] === it.weeks[1]
          ? t('{n} semanas de obra', { n: it.weeks[0] })
          : t('{a}-{b} semanas de obra', { a: it.weeks[0], b: it.weeks[1] });
        /* Chips de lectura: plazo, fase de la zona, localidades que suma,
           ingreso que rinde (jornada o partido en casa), requisito que
           falta y merma de la grada en obra estructural. */
        const chips = [
          it.done ? '' : `<span class="stcard__chip">${esc(plazo)}</span>`,
          it.faseMax ? `<span class="stcard__chip">${esc(t('fase {n} de {m}', { n: it.fase, m: it.faseMax }))}</span>` : '',
          it.seats && !it.done ? `<span class="stcard__chip">+${esc(fmt(it.seats))} ${esc(t('localidades'))}</span>` : '',
          it.gainWeek ? `<span class="stcard__chip stcard__chip--cash">+${mMoney(it.gainWeek)}<small> ${esc(t('por jornada'))}</small></span>` : '',
          it.gainHome ? `<span class="stcard__chip stcard__chip--cash">+${mMoney(it.gainHome)}<small> ${esc(t('por partido en casa'))}</small></span>` : '',
          it.locked ? `<span class="stcard__chip stcard__chip--lock">${esc(it.reqTxt.map(r => t(r.key, r.params)).join(' · '))}</span>` : '',
          it.merma ? `<span class="stcard__chip stcard__chip--warn">${esc(t('{n}% del aforo', { n: '−' + Math.round(it.merma * 100) }))}</span>` : '',
        ].filter(Boolean).join('');
        const lado = it.done
          ? `<span class="status stcard__done">${t('Hecho')}</span>`
          : it.locked
            ? `<b class="stcard__cost is-off">${mMoney(it.cost)}</b>`
            : `<div class="stcard__buy"><b class="stcard__cost">${mMoney(it.cost)}</b>
               <div class="stcard__btns">
               <button class="btn btn--go" data-action="build" data-arg="${it.id}" ${lleno || it.cost > s.money ? 'disabled' : ''}>${t('Construir')}</button>
               ${st.terms && it.cost >= (cfg.termMin || 40)
                 ? `<button class="btn" data-action="build-terms" data-arg="${it.id}" ${lleno ? 'disabled' : ''}>${t('A plazos')}</button>` : ''}
               </div></div>`;
        return `<article class="stcard${it.done ? ' is-done' : ''}${it.locked ? ' is-locked' : ''}" data-tip="${esc(t(it.desc))}">
          ${ico3(it.kind, it.id)}
          <b class="stcard__name">${esc(nm)}</b>
          <div class="stcard__chips">${chips}</div>
          ${lado}</article>`;
      };
      /* Dos secciones como en PCF5: el aforo por zonas aparte de las
         instalaciones; la que queda vacía no se pinta (la vacante deja
         solo la zona más barata). */
      const sec = (label, items) => items.length
        ? `<div class="field"><span class="field__label">${t(label)}</span><div class="stgrid">${items.map(cardOf).join('')}</div></div>` : '';
      const gridAforo = sec('Ampliación de aforo', catalog.filter(i => i.kind === 'aforo'));
      const gridInstal = sec('Instalaciones', catalog.filter(i => i.kind !== 'aforo'));
      const vacante = st.vacant
        ? `<p class="note">${t('Sin responsable de instalaciones solo se puede encargar la mejora básica de aforo, y a coste de tarifa.')}</p>` : '';
      const tope = lleno
        ? `<p class="note">${t(st.worksMax > 1
            ? 'Ya hay {n} obras en marcha: es el máximo que el encargado coordina a la vez.'
            : 'Ya hay una obra en marcha: es el máximo que el club coordina a la vez.', { n: st.worksMax })}</p>` : '';
      /* Ficha del recinto al estilo del cajón de datos de PCF5:
         AFORO/PARKING/CÉSPED en celdas navy+blanco. Los niveles de
         parking construidos se leen del registro de instalaciones. */
      const parkingLvl = ['parking', 'parking2', 'parking3'].filter(id => s.upgrades && s.upgrades.includes(id)).length;
      return {
        tag: t('Estadio'), title: t('Estadio'), p5: true,
        html: `<div class="p5est">
          <div class="p5est__row">
            ${obrasPanel}
            <div class="p5est__right">
              <section class="p5panel p5est__venue">
                <div class="p5est__vband">${esc(tm.stadium)}</div>
                <div class="p5est__info">
                  <div class="p5est__ir"><span class="p5est__ik card__k">${t('Aforo actual')}</span>
                    <b class="p5est__iv">${fmt(st.capacity)} ${esc(t('asientos'))}</b>
                    ${merma ? `<span class="p5est__im">${esc(t('{n} vendibles mientras duren las obras', { n: fmt(st.effective) }))}</span>` : ''}</div>
                  <div class="p5est__ir"><span class="p5est__ik card__k">${t('Parking')}</span>
                    <b class="p5est__iv">${parkingLvl ? `${esc(t('Nivel'))} ${parkingLvl}` : t('Sin parking')}</b></div>
                  <div class="p5est__ir"><span class="p5est__ik card__k">${t('Estado del césped')}</span>
                    <b class="p5est__iv p5est__iv--${pitchBad ? 'bad' : pitchWarn ? 'warn' : 'ok'}">${pitchWord}</b>
                    <span class="p5est__pm" data-tip="${esc(pitchBad ? t('Muy deteriorado: lesiona y estropea el juego en casa') : pitchWarn ? t('Deteriorado: conviene renovarlo') : t('El terreno está en buen estado'))}"><i style="--v:${Math.round(st.pitch)}%"></i></span></div>
                </div>
                <div class="stadium-hero"><div class="stadium-hero__media">
                    <span class="stadium-hero__art t-stadium">${G.icon('i3-stadium', 'stadium-hero__svg', PCF.icons3d.viewBox('i3-stadium'))}</span>
                    <div class="stadium-hero__plate"><b class="stadium-hero__name">${esc(tm.stadium)}</b>
                      <span class="stadium-hero__cap">${fmt(st.capacity)} ${esc(t('localidades'))}${st.real ? ` / ${fmt(st.real)}` : ''}</span></div>
                </div></div>
                <div class="p5est__acts">
                  <button class="p5railbtn" data-action="est-anchor" data-arg="p5est-cat">${G.icon('i3-stadium', 'p5railbtn__ic', PCF.icons3d.viewBox('i3-stadium'))}<span class="p5railbtn__t">${t('Remodelar')}</span></button>
                  <button class="p5railbtn" data-action="est-anchor" data-arg="p5est-obras"><span class="p5railbtn__t">${t('Obras')}</span></button>
                  <button class="p5railbtn p5railbtn--nav" data-open="partido"><span class="p5railbtn__t">${t('Día de partido')}</span></button>
                </div>
              </section>
              <div class="p5est__cat" id="p5est-cat">${gridAforo}${gridInstal}${vacante}${tope}</div>
              <div class="p5status">${t('Cada obra tarda sus semanas de plazo — la grada merma el aforo mientras se levanta.')}</div>
            </div>
          </div>
        </div>`
      };
    },

    /* PV-17 — calco de la pantalla «INFO MANAGER» de PCF5 (la que abre
       el botón «? INFO MANAGER» de la junta). No hay captura de la
       pantalla real: la spec es su página de ayuda del CD
       (cd_fake/INFOFUT/IF5PRINF.HTM) — arriba, tabla scrollable
       temporada a temporada con el equipo, la división, la posición
       final, si se cumplió el objetivo y las valoraciones de
       directivos y afición; abajo, al pinchar una temporada, el
       detalle: partidos jugados/ganados/empatados/perdidos, goles a
       favor/en contra y la posición final en cada competición; el
       icono TOTALES enseña el acumulado de toda la carrera.
       Las columnas EQUIPO/OBJ/DIR/AFI leen los campos que el cierre
       sella en career.history desde esta tarea (evolution.closeSeason
       + snap del «Jugar la temporada»); las entradas legadas muestran
       '·', honesto. La temporada viva se añade como última fila
       marcada — la tabla nunca nace hueca en agosto. La derecha
       conserva lo que la pantalla ya era: el prestigio deportivo con
       su desglose (contrato .card__k), el libro de récords del club
       (.rcbook intacto) y el palmarés del mánager. Lo que NO se
       muestra nunca: números de otros clubes — la comparación la hace
       el jugador al mirar plantillas, como siempre. */
    club() {
      const s = S();
      const tm = L.team(U);
      const info = L.reputationInfo ? L.reputationInfo() : { rep: 0, S: 0, rhist: null, bonus: 0, memory: false };
      const memoriaTxt = info.rhist == null ? '—' : numDec1(info.rhist);
      const notaArranque = info.memory ? ''
        : info.rhist != null
          ? t('Primera temporada al mando: la memoria arranca de lo que el club hizo de verdad el año pasado.')
          : t('Recién llegado sin historial que certificar: el prestigio es solo lo que la plantilla dice.');
      const career = s.career;
      const hist = career && Array.isArray(career.history) ? career.history : [];
      const palm = career && Array.isArray(career.palmares) ? career.palmares : [];
      /* La fila viva: la temporada en curso con los números reales de
         la tabla y las valoraciones del momento — directivos = la
         confianza de la junta, afición = el ánimo de la grada, misma
         escala 0-10 que el cierre sella en el historial. */
      const played = (s.results || []).length;
      const me = s.table && s.table[U];
      const rows = hist.slice();
      if (me && played) rows.push({
        live: true, season: D.season, div: Number(D.div) || 1, league: D.leagueName || '',
        club: tm.name, clubId: U,
        pos: L.positionOf(U), pts: me.pts, pg: me.pg, pe: me.pe, pp: me.pp, gf: me.gf, gc: me.gc,
        obj: L.boardStatus(),
        dir: Math.round(clamp((L.board().confidence || 0) / 10, 0, 10)),
        afi: Math.round(clamp(((L.pressFansMood().fans || 0.85) - 0.6) / 0.7 * 10, 0, 10)),
      });
      if (mgrSel !== 'total') {
        const n = typeof mgrSel === 'number' && isFinite(mgrSel) ? Math.round(mgrSel) : rows.length - 1;
        mgrSel = rows.length ? clamp(n, 0, rows.length - 1) : 'total';
      }
      const objCell = o => o === 'done' ? `<i class="p5mgr__obj is-ok">${esc(t('Sí'))}</i>`
        : o === 'failed' ? `<i class="p5mgr__obj is-bad">${esc(t('No'))}</i>` : '<i class="p5mgr__obj">·</i>';
      const rowHtml = (hh, i) => {
        const tmo = hh.clubId ? L.team(hh.clubId) : null;
        return `<div class="p5mgr__r${i === mgrSel ? ' is-on' : ''}${hh.live ? ' is-live' : ''}" data-action="mgr-pick" data-arg="${i}">
          <span class="p5mgr__temp">${esc(hh.season)}${hh.live ? ` <em>${esc(t('en curso'))}</em>` : ''}</span>
          <span class="p5mgr__eq">${tmo ? G.crest(tmo, 'mini-crest') : ''}<b>${esc(hh.club || '·')}</b></span>
          <span class="p5mgr__lg">${hh.league ? esc(tData(hh.league)) : '·'}</span>
          <i class="p5mgr__c">${hh.div ? hh.div + 'ª' : '·'}</i>
          <i class="p5mgr__c p5mgr__pos">${hh.pos ? hh.pos + 'º' : '·'}</i>
          ${objCell(hh.obj)}
          <i class="p5mgr__c" data-tip="${esc(t('Confianza de los directivos'))}">${hh.dir != null ? hh.dir : '·'}</i>
          <i class="p5mgr__c" data-tip="${esc(t('Confianza del público'))}">${hh.afi != null ? hh.afi : '·'}</i>
        </div>`;
      };
      /* El detalle de PCF5: fila de números + posición final por
         competición. En la temporada cerrada lo que el juego certifica
         son los títulos (el archivo no guardaba rondas eliminadas); en
         la viva, el estado real de cada copa como en el cierre. */
      const stat = (k, v) => `<span class="p5mgr__st"><small>${esc(k)}</small><b>${v}</b></span>`;
      const statRow = hh => `<div class="p5mgr__stats">` +
        stat(t('PJ'), (hh.pg || 0) + (hh.pe || 0) + (hh.pp || 0)) + stat(t('PG'), hh.pg || 0) +
        stat(t('PE'), hh.pe || 0) + stat(t('PP'), hh.pp || 0) +
        stat(t('GF'), hh.gf || 0) + stat(t('GC'), hh.gc || 0) + stat(t('Pts'), hh.pts || 0) + `</div>`;
      const trophyOf = w => {
        const c = (L.COMPS && (L.COMPS[w.comp] || (w.comp === 'liga2' && L.COMPS.liga))) || null;
        return c && c.trophy ? `<img class="p5mgr__copaic" src="${c.trophy}" alt="" loading="lazy">` : '';
      };
      const compRow = (icon, name, right) =>
        `<div class="p5mgr__prow">${icon}<span class="p5mgr__pname">${name}</span><span class="p5mgr__pvs">${right}</span></div>`;
      const detSeason = hh => {
        const compRows = [compRow(trophyOf({ comp: 'liga' }),
          `<b>${esc(hh.league ? tData(hh.league) : t('Liga'))}</b>`,
          `<b>${hh.pos ? hh.pos + 'º' : '·'}</b>${hh.live ? ` <em class="p5mgr__live">${esc(t('en curso'))}</em>` : ''}`)];
        if (hh.live) {
          Object.keys(s.cups || {}).forEach(k => {
            const cup = s.cups[k], comp = L.COMPS[k];
            if (!cup || !comp) return;
            if (!(cup.champion || cup.alive || Object.keys(cup.ties || {}).length)) return;
            let st;
            if (cup.champion) st = `<span class="status status--ok">${t('¡Campeones!')}</span>`;
            else {
              let idx = -1;
              comp.rounds.forEach((r, ri) => { const tie = cup.ties[ri]; if (tie && tie.winner && tie.winner !== U) idx = ri; });
              st = idx >= 0
                ? `<span class="status status--bad">${t('Eliminados en {round}', { round: t(comp.rounds[idx].name) })}</span>`
                : `<span class="status status--ok">${t('En juego')}</span>`;
            }
            compRows.push(compRow(comp.trophy ? `<img class="p5mgr__copaic" src="${comp.trophy}" alt="" loading="lazy">` : '', esc(compName(comp)), st));
          });
        } else {
          palm.filter(w => w.season === hh.season && w.comp !== 'award').forEach(w => {
            compRows.push(compRow(trophyOf(w), esc(tData(w.name)), `<span class="status status--ok">${t('Campeón')}</span>`));
          });
          palm.filter(w => w.season === hh.season && w.comp === 'award').forEach(w => {
            compRows.push(compRow('', esc(tData(w.name)), `<i class="p5mgr__award">${w.n > 1 ? w.n + '×' : ''}</i>`));
          });
        }
        return statRow(hh) + `<div class="p5mgr__comps">${compRows.join('')}</div>`;
      };
      const detTotal = () => {
        const sum = hist.reduce((a, h) => {
          a.pj += (h.pg || 0) + (h.pe || 0) + (h.pp || 0); a.pg += h.pg || 0; a.pe += h.pe || 0; a.pp += h.pp || 0;
          a.gf += h.gf || 0; a.gc += h.gc || 0; a.pts += h.pts || 0; return a;
        }, { pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, pts: 0 });
        const titulos = palm.filter(w => w.comp !== 'award');
        const comps = titulos.map(w =>
          compRow(trophyOf(w), `${w.n > 1 ? w.n + '× ' : ''}${esc(tData(w.name))}`, `<span class="p5mgr__pvs__s">${esc(w.season)}</span>`)).join('');
        return `<div class="p5mgr__stats">${stat(t('PJ'), sum.pj)}${stat(t('PG'), sum.pg)}${stat(t('PE'), sum.pe)}${stat(t('PP'), sum.pp)}${stat(t('GF'), sum.gf)}${stat(t('GC'), sum.gc)}${stat(t('Pts'), sum.pts)}</div>` +
          `<div class="p5mgr__comps">${titulos.length
            ? `<div class="p5mgr__phead">${t('Títulos')}: ${titulos.length}</div>` + comps
            : `<p class="note">${t('Todavía sin títulos.')}</p>`}</div>`;
      };
      const detLabel = mgrSel === 'total' ? `${t('Totales')} · ${t('Carrera')}`
        : rows[mgrSel] ? `${rows[mgrSel].season}${rows[mgrSel].league ? ' · ' + tData(rows[mgrSel].league) : ''}${rows[mgrSel].live ? ' · ' + t('en curso') : ''}` : t('Totales');
      /* F2-6 — el libro de récords del club: las marcas vigentes con su
         dueño (la era las marca con TU ERA cuando las batió tu gestión)
         y el panteón — los históricos del archivo más los que retiró tu
         era. Solo se pinta cuando el pack trajo archivo. */
      const rb = L.recordBook ? L.recordBook() : null;
      const rcbookHtml = rb && (rb.marks.length || rb.legends.length)
        ? `<section class="p5panel p5mgr__side"><div class="p5mgr__band"><b>${t('Libro de récords')}</b></div><div class="rcbook">` +
          rb.marks.map(m => `<div class="rcbook__mark">
            <span class="rcbook__k">${esc(t(m.label))}</span>
            <span class="rcbook__name">${esc(m.name)}</span>
            ${m.era ? `<span class="rcbook__era">${esc(t('TU ERA'))}</span>` : ''}
            <span class="rcbook__n">${m.n}${m.season ? ` <small>${esc((PCF.perfil && PCF.perfil.seasonFmt ? PCF.perfil.seasonFmt(parseInt(m.season, 10)) : m.season))}</small>` : ''}</span>
            ${m.prev ? `<span class="note"> · ${m.prev.name ? t('antes {n} de {name}', { n: m.prev.n, name: m.prev.name }) : t('antes {n}', { n: m.prev.n })}</span>` : ''}
          </div>`).join('') +
          (rb.run > 2 ? `<p class="note">${t('Racha viva: {n} partidos sin perder.', { n: rb.run })}</p>` : '') +
          (rb.legends.length ? `<div class="p5mgr__leg"><b>${t('Leyendas del club')}</b><div class="rcbook__leg">` +
            rb.legends.map(l => `<span class="tag ${l.era ? 'tag--legend' : 'tag--award'}" title="${esc(t('{pj} partidos · {g} goles', { pj: l.pj, g: l.g }))}">${esc(l.name)}${l.era ? ' · ' + esc(t('TU ERA')) : ''}</span>`).join('') + '</div></div>' : '') +
          `</div></section>`
        : '';
      const palmRows = palm.length
        ? `<section class="p5panel p5mgr__side"><div class="p5mgr__band"><b>${t('Tu palmarés con el club')}</b></div><div class="p5mgr__plist">` +
          palm.map(w => `<div class="p5mgr__prow"><span class="p5mgr__pname">${w.n > 1 ? `${w.n}× ` : ''}${esc(tData(w.name))}</span>
            <span class="p5mgr__pvs">${esc(w.season)}</span></div>`).join('') + '</div></section>'
        : '';
      const sinMemoria = !hist.length && !played
        ? `<p class="note">${t('Aún no hay historial escrito: la primera temporada se está escribiendo.')}</p>` : '';
      return {
        tag: t('Club'), title: `${t('Club')} · ${tm.name} ${D.season}`, p5: true,
        html: `<div class="p5mgr">
          <div class="p5mgr__main">
            <section class="p5panel p5mgr__histp">
              <div class="p5mgr__band"><b>${t('Tu historial en el club')}</b>
                <button class="p5mgr__tot${mgrSel === 'total' ? ' is-on' : ''}" data-action="mgr-pick" data-arg="total">${t('Totales')}</button>
              </div>
              <div class="p5mgr__head">
                <span>${t('Temp.')}</span><span>${t('Equipo')}</span><span>${t('Liga')}</span>
                <i>${t('Div.')}</i><i>${t('Pos.')}</i><i>${t('Obj.')}</i>
                <i data-tip="${esc(t('Confianza de los directivos'))}">${t('Dir.')}</i>
                <i data-tip="${esc(t('Confianza del público'))}">${t('Afi.')}</i>
              </div>
              <div class="p5mgr__book">${rows.map(rowHtml).join('') ||
                `<p class="note">${t('Aún no hay historial escrito: la primera temporada se está escribiendo.')}</p>`}</div>
            </section>
            <section class="p5panel p5mgr__det">
              <div class="p5mgr__band"><b>${esc(detLabel)}</b></div>
              ${mgrSel === 'total' ? detTotal() : rows[mgrSel] ? detSeason(rows[mgrSel]) : ''}
            </section>
            <div class="p5status">${esc(notaArranque || t('Pincha una temporada para ver su detalle; TOTALES acumula la carrera.'))}</div>
            ${sinMemoria}
          </div>
          <aside class="p5rail p5mgr__rail">
            <div class="cards cards--3">
              ${card(t('Prestigio deportivo'), numDec1(info.rep), t('lo que el club es a ojos de los futbolistas'))}
              ${card(t('Plantilla actual'), numDec1(info.S), t('la mitad del prestigio'))}
              ${card(t('Memoria y títulos'), memoriaTxt + (info.bonus ? ` <small>+${numDec1(info.bonus)}</small>` : ''), t('la otra mitad: resultados recientes'))}
            </div>
            ${rcbookHtml}
            ${palmRows}
          </aside>
        </div>`
      };
    },

    /* La Moviola del post-partido: antes vivía en la sección `goles`,
       que desde PV-18 es la pantalla GOLEADORES del calco PCF5 — el
       nombre viejo quedaba reservado a su pantalla natural. */
    moviola() {
      const m = S().lastMatch;
      if (!m) return { tag: t('Goles'), title: t('Moviola'), html: `<p class="note">${t('Todavía no se ha disputado ningún partido. Pulsa SEGUIR para jugar la jornada.')}</p>` };
      const goals = m.events.filter(e => e.type === 'goal');
      /* El amistoso de pretemporada no tiene jornada ni competición que
         nombrar (F-18): la Moviola lo titula con su etiqueta de verano. */
      const compTxt = m.comp === 'amistoso'
        ? `${t('Pretemporada')} · ${t(m.pres ? 'Presentación' : 'Amistoso')}`
        : `${compShort(L.COMPS[m.comp])} · ${fxLabel(L.fixtureAt(m.i))}`;
      return {
        tag: t('Goles'), title: `${t('Moviola')} · ${compTxt}`,
        html: `<div class="match">${scoreboard(L.team(m.h), L.team(m.a), `${m.hg} - ${m.ag}`, t('Final'))}</div>
          <div class="list">${goals.length
            ? goals.map(g => `<div class="item item--goal${g.user ? ' is-user' : ''}"><span class="minute">${g.min}'</span><span class="item__main"><span class="item__title">${esc(textOf(g))}</span></span>${G.icon('i-ball', 'goal-ball')}</div>`).join('')
            : `<p class="note">${t('Partido sin goles: los porteros fueron los protagonistas.')}</p>`}</div>`
      };
    },

    /* PV-18 — calco PCF5 de GOLEADORES (~/pcf5-work/real640/gol.png +
       rk_e2e_gol.png/gol_cmp.png; spec del CD INFOFUT/IF5MAGOL.HTM):
       «en la parte izquierda de la pantalla existe una gráfica para
       establecer comparaciones de evolución. Para ello pincha primero
       sobre el icono de compara y, a continuación, sobre el jugador.
       Podrás comparar hasta a tres jugadores distintos.»
       Izquierda: gráfica GOLES (vertical) × JORNADAS (horizontal) sobre
       trama punteada khaki, con la evolución acumulada de cada jugador
       comparado en el color de su hueco (acero/rojo/azul del original).
       Derecha: tabla GOL.|JUGADOR|EQUIPO con TODOS los goleadores de la
       liga — la barra navy de la celda GOL. es proporcional al máximo.
       Debajo, los tres huecos subrayados por color y sus botones
       COMPARA negros con flechas del color del hueco.
       Datos: `hist` de pstats sella goles por jornada en noteGoal; las
       entradas legadas sin hist se marcan «sin evolución» y no se
       dibujan — degradación honesta, como la cantera. */
    goles() {
      const s = S();
      const SLOT_C = ['#4a72b0', '#d20000', '#1a1ab4'];
      /* Honestidad de la liga inventada (misma regla que trofeosLiga):
         sin plantillas rivales la tabla sería una media verdad. */
      if (!D.leaguePlayers || !Object.keys(D.leaguePlayers).length) {
        return {
          tag: t('Liga'), title: t('Goleadores'), p5: true,
          html: `<div class="p5gol"><div class="p5panel p5gol__void"><p class="note">${t('La carrera de goleadores necesita las plantillas de la liga: esta partida de emergencia no las trae.')}</p></div></div>`
        };
      }
      const lista = L.scorers ? L.scorers() : [];
      const maxG = Math.max(1, lista.length ? lista[0].g : 1);
      const played = s.results.length;
      const equipo = id => L.team(id) || { name: '', short: '·', colors: ['#64748b', '#f8fafc'], pattern: 'solid' };
      const slotKey = i => golSlots[i] && (s.pstats || {})[golSlots[i]] ? golSlots[i] : null;

      /* ── gráfica SVG: acumulado de goles por jornada ── */
      const W = 470, H = 330, ML = 34, MR = 10, MT = 10, MB = 34;
      const pw = W - ML - MR, ph = H - MT - MB;
      const xMax = Math.max(played, L.ROUNDS || played, 1);
      const cumOf = st => {
        let c = 0; const pts = [];
        for (let j = 0; j < played; j++) { c += (st.hist && st.hist[j]) || 0; pts.push([j + 1, c]); }
        return pts;
      };
      const serieOf = i => {
        const k = slotKey(i);
        const st = k && s.pstats[k];
        return st && Array.isArray(st.hist) ? cumOf(st) : null;
      };
      const series = [0, 1, 2].map(serieOf);
      const topLine = Math.max(maxG, ...series.filter(Boolean).map(p => p.length ? p[p.length - 1][1] : 0));
      const yStep = topLine > 30 ? 10 : topLine > 12 ? 5 : 2;
      const yMax = Math.max(yStep * 2, Math.ceil(topLine / yStep) * yStep);
      const xStep = xMax > 30 ? 5 : xMax > 14 ? 4 : 2;
      const X = j => ML + (j / xMax) * pw;
      const Y = g => MT + ph - (g / yMax) * ph;
      const grid = [];
      for (let g = yStep; g <= yMax; g += yStep)
        grid.push(`<line class="gl" x1="${ML}" y1="${Y(g)}" x2="${W - MR}" y2="${Y(g)}"/><text class="gt" x="${ML - 5}" y="${Y(g) + 4}" text-anchor="end">${g}</text>`);
      for (let j = xStep; j <= xMax; j += xStep)
        grid.push(`<line class="gl gl--v" x1="${X(j)}" y1="${MT}" x2="${X(j)}" y2="${MT + ph}"/><text class="gt" x="${X(j)}" y="${MT + ph + 15}" text-anchor="middle">${j}</text>`);
      const paths = series.map((pts, i) => {
        if (!pts || !pts.length) return '';
        let d = `M ${X(0)} ${Y(0)}`;
        pts.forEach(([j, g]) => { d += ` L ${X(j)} ${Y(g)}`; });
        const dots = pts.filter(([j]) => j <= played).map(([j, g]) =>
          `<circle class="gp" cx="${X(j)}" cy="${Y(g)}" r="3"/>`).join('');
        return `<g class="p5gol__ser" style="--sc:${SLOT_C[i]}"><path d="${d}"/>${dots}</g>`;
      }).join('');
      const svg = `<svg class="p5gol__svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs><pattern id="p5golgrid" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="1.4" cy="1.4" r="1.1" fill="#8a8a52"/></pattern></defs>
        <rect class="plot" x="${ML}" y="${MT}" width="${pw}" height="${ph}"/>
        <rect x="${ML}" y="${MT}" width="${pw}" height="${ph}" fill="url(#p5golgrid)" opacity=".8"/>
        ${grid.join('')}${paths}
        <line class="ax" x1="${ML}" y1="${MT + ph}" x2="${W - MR}" y2="${MT + ph}"/>
      </svg>`;

      /* ── tabla GOL.|JUGADOR|EQUIPO de todos los goleadores ── */
      const pickOf = k => golSlots.indexOf(k);
      const fila = p => {
        const k = pickOf(p.k);
        const tm = equipo(p.team);
        const cls = `p5gol__row${k >= 0 ? ' is-pick' : ''}${p.team === U ? ' is-user' : ''}${golArm != null ? ' is-armable' : ''}`;
        const sty = k >= 0 ? ` style="--sc:${SLOT_C[k]}"` : '';
        return `<div class="${cls}"${sty} data-action="gol-pick" data-arg="${esc(p.k)}" ${golArm != null ? `data-tip="${esc(t('Comparar en el hueco {n}', { n: golArm + 1 }))}"` : ''}>
          <span class="p5gol__g"><b>${p.g}</b><i style="--w:${Math.max(6, Math.round(p.g / maxG * 100))}%"></i></span>
          <span class="p5gol__p">${k >= 0 ? `<i class="p5gol__dot" style="--sc:${SLOT_C[k]}"></i>` : ''}${esc(p.name)}</span>
          <span class="p5gol__e"><span class="team-cell">${G.crest(tm, 'mini-crest')}<span class="team-cell__n">${esc(tm.short || tm.name)}</span></span></span>
        </div>`;
      };

      /* ── los 3 huecos de COMPARA con su botón coloreado ── */
      const hueco = i => {
        const k = slotKey(i);
        const st = k && s.pstats[k];
        const cuerpo = st
          ? `<b>${esc(st.name)}</b><span class="p5gol__steam">${G.crest(equipo(st.team), 'mini-crest')} ${esc(equipo(st.team).short || equipo(st.team).name)} · ${st.g} ${t('Goles').toLowerCase()}${!Array.isArray(st.hist) ? ` <i class="p5gol__nohist">${t('sin evolución registrada')}</i>` : ''}</span>`
          : `<span class="p5gol__fre">${golArm === i ? t('Elige un jugador…') : t('Hueco libre')}</span>`;
        return `<div class="p5gol__cs" style="--sc:${SLOT_C[i]}">
          <button class="p5gol__slot${st ? ' is-full' : ''}${golArm === i ? ' is-arm' : ''}" data-action="${st ? 'gol-clear' : 'gol-arm'}" data-arg="${i}"
            data-tip="${esc(st ? t('Quitar de la comparación') : t('Pulsa y luego elige un jugador de la tabla'))}">${cuerpo}</button>
          <button class="p5gol__cmpb${golArm === i ? ' is-arm' : ''}" data-action="gol-arm" data-arg="${i}"
            data-tip="${esc(t('Arma este hueco y pincha un jugador de la tabla'))}"><i>◀</i><span>${t('Compara')}</span><i>▶</i></button>
        </div>`;
      };

      return {
        tag: t('Liga'), title: t('Goleadores'), p5: true,
        html: `<div class="p5gol">
          <div class="p5gol__cols">
            <section class="p5panel p5gol__chart">
              <span class="p5gol__ylab">${t('Goles')}</span>
              ${svg}
              <span class="p5gol__xlab">${t('Jornadas')}</span>
              <span class="p5gol__ball">${G.icon('i-ball', 'goal-ball')}</span>
            </section>
            <section class="p5panel p5gol__board">
              <div class="p5gol__labels"><span>${t('Gol.')}</span><span>${t('Jugador')}</span><span>${t('Equipo')}</span></div>
              <div class="p5gol__band"></div>
              <div class="p5gol__rows">${lista.length
                ? lista.map(fila).join('')
                : `<p class="note">${t('Todavía no hay goleadores: la tabla se llena al jugar la primera jornada.')}</p>`}</div>
            </section>
          </div>
          <div class="p5gol__cmp">${[0, 1, 2].map(hueco).join('')}</div>
          <div class="p5status">${esc(golArm != null
            ? t('Hueco {n} armado: pincha un jugador de la tabla para dibujar su evolución.', { n: golArm + 1 })
            : t('La tabla recoge a todos los goleadores de la liga. Pulsa COMPARA y luego un jugador para comparar su evolución (hasta 3).'))}</div>
        </div>`
      };
    },

    /* PV-05 — calco PCF5 de NOTICIAS: la ventana «News extra»
       (~/pcf5-work/rk_notextra.png y variantes rk_notsimple/rk_not_les):
       papel blanco en marco gris biselado; masthead «News extra» (balón +
       News sobre bloque rojo + extra de máquina de escribir) SOLO en la
       edición de la Liga — la variante simple de otras divisiones no lo
       lleva; X de cierre y columna interior de pestañas verticales de
       competición (Liga + las copas que el club disputa, mismo filtro que
       railCopas); titular «{competición} : {SECCIÓN}» navy subrayado;
       líneas de texto navy con su fecha; pie «SEMANAS:» ANTERIOR/ACTUAL;
       pestañas de sección con la activa fundida al papel y la cuña verde.
       El diario real S.news se reparte: FICHAJES (cat Fichajes/Cantera +
       las claves de mercado que viajan con cat 'Liga' — los harness de
       cesiones/invierno blindan esa cat, la vista reclasifica sin tocar
       el dato), LESIONES (Enfermería), SANCIONES (Sanciones/Secretaría) y
       GENERAL (el resto) — la cuarta pestaña no existía en PCF5, pero sin
       ella más de la mitad del diario quedaría inalcanzable. */
    noticias() {
      const s = S();
      s.unread = 0;
      renderInfo();
      const cupShort = {};
      Object.keys(L.COMPS).forEach(k => { if (k !== 'liga') cupShort[String(L.COMPS[k].short)] = k; });
      const scopeOf = n => cupShort[String(n.cat)] || 'liga';
      const scopes = ['liga'].concat(Object.keys(s.cups || {}).filter(k => {
        const c = s.cups[k];
        return c && (c.alive || c.champion || Object.keys(c.ties || {}).length);
      }));
      if (scopes.indexOf(newsScope) < 0) newsScope = 'liga';
      const TR_KEY = /ficha|cedid|mercado|propiedad|traspas|renova|contrato/i;
      const secOf = n => {
        if (n.cat === 'Fichajes' || n.cat === 'Cantera' || ((n.cat === 'Liga' || n.cat === 'Club') && TR_KEY.test(n.key || ''))) return 'fichajes';
        if (n.cat === 'Enfermería') return 'lesiones';
        if (n.cat === 'Sanciones' || n.cat === 'Secretaría') return 'sanciones';
        return 'general';
      };
      const SEC_LBL = { fichajes: 'Fichajes', lesiones: 'Lesiones', sanciones: 'Sanciones', general: 'General' };
      const items = (s.news || []).filter(n => scopeOf(n) === newsScope && secOf(n) === newsSec
        && (newsSem === 'actual' ? n.played === s.results.length : n.played < s.results.length));
      const comp = L.COMPS[newsScope] || L.COMPS.liga;
      const fecha = n => n.played ? t('Tras la jornada {n}', { n: n.played }) : t('Pretemporada');
      const lines = items.length
        ? items.map(n => `<div class="p5news__ln"><span class="p5news__txt">${esc(textOf(n))}</span>
            <span class="p5news__meta">${newsSec === 'general' ? `${esc(t(n.cat))} · ` : ''}${esc(fecha(n))}</span></div>`).join('')
        : `<p class="p5news__void">${t('Sin noticias en esta sección.')}</p>`;
      const mast = newsScope === 'liga'
        ? `<div class="p5news__mast"><img src="img/balon.webp" alt="" loading="lazy"><span class="p5news__news">News</span><span class="p5news__extra">extra</span></div>`
        : '';
      return {
        tag: t('Noticias'), title: t('Diario deportivo'), p5: true,
        html: `<div class="p5news">
          <div class="p5news__win">
            <div class="p5news__inner">
              <div class="p5news__page">
                ${mast}
                <div class="p5news__head">${esc(compName(comp))} : ${esc(t(SEC_LBL[newsSec]))}</div>
                <div class="p5news__body">${lines}</div>
                <div class="p5news__foot"><span class="p5news__semlbl">${t('Semanas')}:</span>
                  <button class="p5news__sem${newsSem === 'anterior' ? ' is-on' : ''}" data-action="news-sem" data-arg="anterior">${t('Anterior')}</button>
                  <button class="p5news__sem${newsSem === 'actual' ? ' is-on' : ''}" data-action="news-sem" data-arg="actual">${t('Actual')}</button>
                </div>
              </div>
              <div class="p5news__rail">
                <button class="p5news__x" data-action="close-screen" aria-label="${esc(t('Cerrar'))}">✕</button>
                ${scopes.map(k => `<button class="p5news__div${newsScope === k ? ' is-on' : ''}" data-action="news-scope" data-arg="${k}">${esc(compShort(L.COMPS[k]))}</button>`).join('')}
              </div>
            </div>
            <div class="p5news__tabs">${Object.keys(SEC_LBL).map(k =>
              `<button class="p5news__tab${newsSec === k ? ' is-on' : ''}" data-action="news-sec" data-arg="${k}">${t(SEC_LBL[k])}</button>`).join('')}</div>
            <div class="p5news__wedge" aria-hidden="true"></div>
          </div>
        </div>`
      };
    },

    abandonar() {
      // El boton de salida del manager significa "volver al menu principal".
      // Grabación real implementada: el aviso solo se abre cuando hay
      // progreso sin grabar (open() vuelve directo si no lo hay), así que
      // aquí siempre hay algo que perder — la frase distingue partida ya
      // grabada (lo avanzado desde entonces) de partida nunca grabada.
      /* PV-30 — navydlg de PCF5 (post_alarma): banda navy rayada con la
         «i» amarilla y la pregunta en plata, cuerpo claro, botones
         claros biselados — «Salir sin grabar» va en rojo de peligro. */
      return {
        tag: t('Menú principal'), title: t('¿Volver al menú principal?'),
        cls: 'modal--util5',
        html: `<div class="confirm">
          <p>${t(L.hasSave() ? 'Hay progreso sin grabar desde la última grabación: si sales sin grabar, lo perderás.' : 'No hay ninguna partida grabada: si sales sin grabar perderás el progreso de la liga actual.')}</p>
          <div class="confirm__actions"><button class="btn btn--ghost" data-action="close">${t('Cancelar')}</button>
          <button class="btn" data-action="save-exit">${t('Grabar y salir')}</button>
          <button class="btn btn--danger" data-action="to-launcher">${t('Salir sin grabar')}</button></div></div>`
      };
    },

    /* PV-29 — FIN DE TEMPORADA (pantalla p5): calco de la cadena de
       cierre real de PCF5 documentada en el preserve (FINAL DE LIGA con
       sus filas verdes de honores + la hoja FINAL DE TEMPORADA con el
       veredicto del mánager, spec IF5PAFIN). El hero CAMPEÓN y todas las
       clases .fin__* se conservan: son el contrato de los harnesses. */
    fin() {
      const s = S();
      const nextSeasonLabel = () => (window.PCF && PCF.evolution ? PCF.evolution.pack.nextSeasonLabel(D.season) : D.season);
      const rows = L.standings();
      const champ = rows[0];
      const esUser = champ.team.id === U;
      const me = rows.find(r => r.team.id === U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
      const pos = L.positionOf(U);
      const gd = me.gf - me.gc;
      const sgn = v => (v > 0 ? '+' + v : '' + v);
      const chip = (k, v, cls = '') => `<div class="cls-chipstat"><span>${k}</span><b${cls ? ` class="${cls}"` : ''}>${v}</b></div>`;
      const C = L.COMPS;
      const hayEuro = (D.div || 1) === 1;
      /* Plazas de honor de la tabla cerrada — la misma regla de la
         clasificación viva: 1-4 Champions con ucl, 1-6 UEFA sin él; en
         Segunda la zona de honor es el ascenso; las 3 últimas descienden. */
      const zoneOf = i => {
        if (i >= rows.length - 3) return 'down';
        if (!hayEuro) return i < 3 ? 'up' : '';
        if (C.ucl) return i < 4 ? 'ucl' : i < 6 ? 'uefa' : '';
        return C.uefa && i < 6 ? 'uefa' : '';
      };
      const zoneLbl = z => ({
        ucl: C.ucl ? compShort(C.ucl) : '', uefa: C.uefa ? compShort(C.uefa) : '',
        up: t('Ascenso'), down: t('Descenso'),
      })[z] || '';
      const hero = `<div class="fin__hero${esUser ? ' fin__hero--user' : ''}">
        <img class="fin__copa" src="${L.COMPS.liga.trophy}" alt="">
        <span class="fin__hero__id">
          <span class="fin__hero__k">${t(esUser ? '¡Campeones de Liga!' : 'Campeón de Liga')}</span>
          <span class="fin__hero__name">${G.crest(champ.team, 'mini-crest mini-crest--lg')}${esc(champ.team.name)}</span>
          <span class="fin__hero__meta">${t('{n} puntos', { n: champ.pts })} · ${esc(D.season)}</span>
        </span>
      </div>`;
      /* Tabla de honores del FINAL DE LIGA: la fila del campeón (hero) y
         debajo las plazas europeas/ascenso y los descensos — las filas
         verdes C0DCC0 del original, con la del usuario destacada si cae
         dentro. */
      const honorRow = (r, i) => {
        const z = zoneOf(i);
        const isU = r.team.id === U;
        const lbl = i === 1 ? t('Subcampeón') : zoneLbl(z);
        return `<div class="p5fin__hrow${z ? ` is-${z}` : ''}${isU ? ' is-user' : ''}">
          <span class="p5fin__hrk">${i + 1}</span>
          <span class="p5fin__htm">${G.crest(r.team, 'mini-crest')}<b>${esc(r.team.name)}</b></span>
          <span class="p5fin__hzone">${esc(lbl)}</span>
          <span class="p5fin__hpts">${r.pts} ${t('Pts')}</span>
        </div>`;
      };
      const corte = Math.max(0, rows.length - 3);
      const limite = Math.min(corte, 6);
      const honorRows = rows.slice(1, limite).map((r, i) => honorRow(r, i + 1)).join('')
        + (corte > limite ? '<div class="p5fin__cut"></div>' : '')
        + rows.slice(corte).map((r, i) => honorRow(r, corte + i)).join('');
      /* El veredicto del palco (IF5PAFIN: «objetivo cumplido, posición N,
         la Directiva está contenta») con los datos reales de la junta. */
      const b = L.boardRead ? L.boardRead() : null;
      const stTxt = { done: t('Cumplido'), failed: t('Fracasado'), risk: t('En riesgo'), ontrack: t('En el objetivo') };
      const stCls = { done: 'is-ok', failed: 'is-bad', risk: 'is-mid', ontrack: 'is-mid' };
      const conf = b ? Math.round(b.confidence) : null;
      const juntaTxt = conf == null ? ''
        : t(conf >= 62 ? 'La Directiva está contenta con tu gestión.'
          : conf >= 45 ? 'La Directiva esperaba más de esta temporada.'
          : 'La Directiva cuestiona tu gestión.');
      const veredicto = b && b.objective ? `<p class="p5fin__verdict">
          <b>${esc(D.userManager)}</b> — ${esc(L.team(U).name)}: ${t('Objetivo')}
          <i class="p5fin__st ${stCls[b.status] || 'is-mid'}">${stTxt[b.status] || ''}</i>
          (${esc(t(b.objective.label))}) · <b>${pos}º</b>${juntaTxt ? ` — ${esc(juntaTxt)}` : ''}</p>` : '';
      const ficha = `<section class="fin__sec p5fin__me">
        <h4 class="fin__sect">${t('Tu temporada')}</h4>
        <div class="fin__chips">
          ${chip(t('Posición'), `${pos}º`)}
          ${chip(t('Puntos'), me.pts)}
          ${chip(t('Diferencia'), sgn(gd), gd >= 0 ? 'pos' : 'neg')}
          ${chip(t('Goles'), `${me.gf}:${me.gc}`)}
        </div>
        <p class="fin__balance">${me.pg} ${t('PG')} · ${me.pe} ${t('PE')} · ${me.pp} ${t('PP')}</p>
        ${veredicto}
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
          career.palmares.map(w => `<div class="fin__coparow"><span class="fin__copaname">${w.n > 1 ? `${w.n}× ` : ''}${esc(tData(w.name))}</span>
            <span class="fin__vs">${esc(w.season)}</span></div>`).join('') + '</section>'
        : '';
      const histRows = career && career.history && career.history.length
        ? `<section class="fin__sec"><h4 class="fin__sect">${t('Tu historial en el club')}</h4>` +
          career.history.map(hh => `<div class="fin__coparow"><span class="fin__copaname">${esc(hh.season)}${hh.league ? ' · ' + esc(tData(hh.league)) : ''}</span>
            <span class="fin__vs">${hh.pos}º — ${t('{n} puntos', { n: hh.pts })} (${hh.pg}-${hh.pe}-${hh.pp})</span></div>`).join('') + '</section>'
        : '';
      return {
        tag: t('Temporada'), title: t('Fin de la temporada {season}', { season: D.season }), p5: true,
        html: `<div class="fin p5fin">
          <div class="p5fin__main">
            <div class="p5panel p5fin__liga">
              <div class="p5fin__band"><b>${t('Final de Liga')}</b><span>${esc(compName(C.liga))} · ${esc(D.season)}</span></div>
              <div class="p5fin__honor">${hero}${honorRows}</div>
              ${ficha}
            </div>
            <div class="p5panel p5fin__paper">
              <div class="p5fin__band p5fin__band--news"><i>NEWS</i><b>${t('Fin de temporada')}</b></div>
              <div class="p5fin__scroll">${copas}${SECTIONS.premiosAno()}${palmRows}${histRows}${SECTIONS.trofeosLiga()}</div>
            </div>
          </div>
          <div class="p5status p5fin__status">${loansFinAviso()}<span class="p5fin__statusnote">${t('El mundo seguirá girando: tu plantilla envejece un año, los veteranos cuelgan las botas y el mercado se regenera.')}</span></div>
          <div class="match__actions p5fin__acts">
            <button class="btn" data-open="clasificacion">${t('Ver clasificación')}</button>
            ${L.boardOffers && L.boardOffers() ? `<button class="btn" data-open="futuro">${t('Futuro del mánager')}</button>` : ''}
            <button class="btn btn--ghost" data-action="reset">${t('Repetir la temporada')}</button>
            <button class="btn p5fin__go" data-action="next-season">${t('Jugar la {season}', { season: nextSeasonLabel() })}</button>
          </div>
        </div>`
      };
    },

    partido() {
      const s = S();
      /* PV-29 — el cierre de temporada vive en la pantalla `fin`: open()
         redirige allí; la delegación queda por si algún camino llama a
         la sección directamente (p. ej. screenReturn a un modal). */
      if (L.over) return SECTIONS.fin();
      /* PV-20 — la previa calcada al «PANEL DE CONTROL MANAGER» de PCF5
         (~/pcf5-work/panelo.png): el careo de los dos equipos con su
         controlador (ORDENADOR / TECLADO + teclas reales) y, dentro del
         registro que se borra al arrancar, los onces completos con fotos
         como enseñaba el PREVIO del original. */
      const mc = L.matchCfg();
      const kshort = c => ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: '␣' })[c] || keyLabel(c);
      /* Cara del jugador (regla transversal: nada de muñecotes) — foto
         real del índice o no_player.jpg dentro del marco .mkt-face. */
      const panFace = (qid, pos) => {
        const foto = (qid && aliPhotoIdx && aliPhotoIdx.has(qid))
          ? `<img class="mkt-face__img" src="media/jugadores/${qid}.webp" alt="" loading="lazy" onerror="this.onerror=null;this.src='img/no_player.jpg'">`
          : `<img class="mkt-face__img" src="img/no_player.jpg" alt="" loading="lazy">`;
        const chip = pos ? `<span class="tag tag--sm pos-${pos} mkt-face__pos">${t(POS_SHORT[pos] || pos)}</span>` : '';
        return `<span class="mkt-face mkt-face--pan">${foto}${chip}</span>`;
      };
      /* Columna del careo: banda navy con escudo+nombre, campo biselado
         «n · entrenador» y el controlador — ORDENADOR para la CPU,
         TECLADO para el míster con la pista de sus teclas. */
      const panCol = (tm, num, isUser) => {
        const who = isUser ? D.userManager : (tm.coach || t('Ordenador'));
        const keys = isUser ? `<div class="p5pan__keys">
            <span class="p5pan__kpad"><kbd>${kshort(mc.keys.up)}</kbd><kbd>${kshort(mc.keys.left)}</kbd><kbd>${kshort(mc.keys.down)}</kbd><kbd>${kshort(mc.keys.right)}</kbd></span>
            <span class="p5pan__key"><small>${t('Pase')}</small><kbd>${kshort(mc.keys.pass)}</kbd></span>
            <span class="p5pan__key"><small>${t('Tiro')}</small><kbd>${kshort(mc.keys.shoot)}</kbd></span>
          </div>` : '';
        return `<div class="p5pan__col${isUser ? ' p5pan__col--user' : ''}">
          <div class="p5pan__tband">${G.crest(tm, 'mini-crest')}<b>${esc(tm.name)}</b></div>
          <div class="p5pan__body">
            <span class="p5pan__crest">${G.crest(tm)}</span>
            <div class="p5pan__mgr">
              <span class="p5pan__field"><i>${num}</i><b>${esc(who)}</b></span>
              <span class="p5pan__ctl">${t(isUser ? 'Teclado' : 'Ordenador')}</span>
              ${keys}
            </div>
          </div>
        </div>`;
      };
      /* Once por líneas: foto|nombre|chip de demarcación — el real del
         míster (S.xi sobre los slots de su sistema) o el probable del
         rival (L.rivalXI). Sin datos, nota honesta. */
      const POS_ORD = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
      const panXi = (titulo, rows, vacio) => `<div class="p5pan__xi">
        <div class="p5pan__xiband">${esc(titulo)}</div>
        ${rows.length ? rows.join('') : `<div class="p5pan__xinote">${esc(vacio)}</div>`}
      </div>`;
      const panRow = (face, nombre, pos, extra = '') =>
        `<div class="p5pan__row">${face}<span class="p5pan__name">${esc(nombre)}</span>${extra}<span class="p5pan__rpos">${t(POS_SHORT[pos] || pos || 'MED')}</span></div>`;
      const userXiHtml = () => {
        const slots = D.formations[s.formation] || [];
        const rows = slots.map((sl, i) => {
          const p = s.squad.find(pl => pl.id === s.xi[i]);
          const pos = sl.pos || (p && p.pos) || 'MED';
          return p ? { pos, o: i, html: panRow(panFace(mktQid(p.id), null), p.name, pos) }
                   : { pos, o: i, html: `<div class="p5pan__row p5pan__row--void"><span class="p5pan__name">${t('Sin asignar')}</span><span class="p5pan__rpos">${t(POS_SHORT[pos] || pos)}</span></div>` };
        }).sort((a, b) => (POS_ORD[a.pos] - POS_ORD[b.pos]) || (a.o - b.o));
        return panXi(`${t('Once inicial')} · ${esc(fName(s.formation))}`, rows.map(r => r.html), t('Once no disponible'));
      };
      const rivalXiHtml = rTeam => {
        const rows = (L.rivalXI ? L.rivalXI(rTeam) : []).slice()
          .sort((a, b) => (POS_ORD[a.pos] - POS_ORD[b.pos]) || (b.med - a.med))
          .map(p => panRow(panFace(p.q || mktQid(p.id), null), p.s || p.name, p.pos));
        return panXi(t('Once probable'), rows, t('Once no disponible'));
      };
      const previoHtml = (hh, aa, metaLine) => {
        const userHome = hh.id === U;
        const cols = [panCol(hh, 1, userHome), panCol(aa, 2, !userHome)];
        const xis = [userHome ? userXiHtml() : rivalXiHtml(hh), userHome ? rivalXiHtml(aa) : userXiHtml()];
        return `<div class="match p5pan">
          <div class="match__board p5pan__careo">
            ${cols[0]}
            <div class="match__center p5pan__mid">
              <div class="match__score" id="m-score">0 - 0</div>
              <div class="match__clock" id="m-clock">${t('Previa')}</div>
            </div>
            ${cols[1]}
          </div>
          <div class="match__venue p5pan__meta">${metaLine}</div>
          <ol class="match__log" id="match-log"><li class="p5pan__pre">
            <p class="p5pan__saltan">${t('Los equipos saltan al terreno de juego…')}</p>
            <div class="p5pan__xis">${xis.join('')}</div>
          </li></ol>
          <div class="match__actions" id="match-actions">
            <div class="p5pan__modebox">
              <span class="p5pan__band">${t('Opciones de juego')}</span>
              <div class="p5pan__modes">${matchActionBtns()}</div>
            </div>
            <div class="p5pan__optbox">
              <span class="p5pan__band p5pan__band--opts">${t('Opciones')}</span>
              <div class="p5pan__opts">
                <button data-open="alineacion">${t('Revisar alineación')}</button>
                <button data-open="tacticas">${t('Tácticas')}</button>
                <button data-open="partidocfg">${t('Configurar partido')}</button>
                <button data-open="rival">${t('Ver rival')}</button>
              </div>
            </div>
          </div>
        </div>`;
      };
      /* Pretemporada (F-18): SEGUIR con la fase viva juega el amistoso
         que toca — previa con el marcador a cero como cualquier partido,
         sin jornada ni competición que nombrar. */
      const prePend = L.preseasonPending && L.preseasonPending();
      const pn = prePend && L.preseasonNext ? L.preseasonNext() : null;
      if (pn && pn.next) {
        const f = pn.next;
        const hh = f.home ? L.team(U) : L.team(f.rid);
        const aa = f.home ? L.team(f.rid) : L.team(U);
        const kind = f.pres ? t('Presentación') : t('Amistoso');
        return {
          tag: t('Pretemporada'), title: t('Panel de control'), cls: 'modal--panel5',
          html: previoHtml(hh, aa,
            `${esc(hh.stadium || '')} · ${t(f.home ? 'en casa' : 'fuera')} · ${kind} ${pn.played + 1}/${pn.total}`)
        };
      }
      s.ev = L.nextPlayable(s.ev);
      s.view = s.ev;
      renderHeader();
      const fx = L.fixtureAt(s.ev);
      const comp = compOf(s.ev);
      const H = L.team(fx.h), A = L.team(fx.a);
      const tie = fx.comp !== 'liga' && fx.event.leg === 1 ? s.cups[fx.comp].ties[fx.event.round] : null;
      const first = tie && tie.legs[0] ? ` · <span class="match__agg">${t('Ida')}: ${L.team(tie.legs[0].h).short} ${tie.legs[0].hg}-${tie.legs[0].ag} ${L.team(tie.legs[0].a).short}</span>` : '';
      return {
        tag: compShort(comp), title: t('Panel de control'), cls: 'modal--panel5',
        html: previoHtml(H, A, `${esc(compName(comp))} · ${esc(fxLabel(fx))} · ${esc(fx.venue)} · ${dateHtml(s.ev)}${first}`)
      };
    },

    /* Opciones del juego (PV-23): calco del diálogo OPCIONES de PCF5
       (pcf5-work/assets/opciones_fondo.png) — panel único azul noche
       con trama diagonal, etiquetas amarillas itálicas, barras de
       volumen segmentadas verde→amarillo→rojo, casillas blancas ON/OFF
       y el OK negro-rojo (el «Cerrar» del pie). PCF5 enseñaba todas las
       opciones a la vez — sin pestañas; nuestras opciones extra (fondo,
       color, idioma, partido) van en la misma gramática de filas. La
       entrada de idioma del launcher aterriza en su sección por
       scroll (optionsTab → [data-opc5]).
       Contratos: .opt-group h3, .opt-color__txt, color-reset,
       .opt-mcfg [data-open=partidocfg], .opt-speed/.seg/tspeed,
       data-setting/data-vol/#out-*, .lang-card. */
    opciones() {
      const v = SET.all();
      const mc = L.matchCfg();
      /* casilla ON/OFF — la caja blanca con check navy del original */
      const chk = (key, lab) => `<label class="opc5-sw">
        <input type="checkbox" data-setting="${key}"${v[key] ? ' checked' : ''} aria-label="${esc(t(lab))}"><span class="opc5-sw__box" aria-hidden="true"></span><i class="on">ON</i><i class="off">OFF</i></label>`;
      /* barra de volumen segmentada (el range real lleva la pista) */
      const vol = (key, swKey, lab) => `<span class="opc5-vol${v[swKey] ? '' : ' is-off'}" data-vol="${key}">
        <button class="opc5-vol__step" data-action="vol" data-arg="${key}:-5" aria-label="${esc(t('Bajar'))}">−</button><input type="range" min="1" max="100" step="1" value="${v[key]}" data-setting="${key}" aria-label="${esc(t(lab))}" style="--v:${v[key]}%"><button class="opc5-vol__step" data-action="vol" data-arg="${key}:5" aria-label="${esc(t('Subir'))}">+</button><output class="opc5-vol__out" id="out-${key}">${v[key]}</output></span>`;
      const row = (lab, ctl, tip) => `<div class="opc5-row"><span class="opc5-row__lab"${tip ? ` data-tip="${esc(t(tip))}"` : ''}>${t(lab)}</span><span class="opc5-row__ctl">${ctl}</span></div>`;
      return {
        tag: t('Opciones'), title: t('Opciones'), cls: 'modal--opc5',
        html: `<div class="options opc5">
          <section class="opt-group opc5__grp" data-opc5="sonido"><h3>${t('Sonido')}</h3>
            ${row('Música', vol('musicVol', 'music', 'Volumen de música') + chk('music', 'Música'), 'Música del menú')}
            ${row('Sonido FX', vol('sfxVol', 'sfx', 'Volumen de efectos') + chk('sfx', 'Sonido FX'), 'Efectos de sonido')}
          </section>
          <section class="opt-group opc5__grp" data-opc5="pantalla"><h3>${t('Pantalla')}</h3>
            ${row('Transiciones', chk('transitions', 'Transiciones entre pantallas') + `<span class="opt-speed${v.transitions ? '' : ' is-off'}" data-vol="transitionsVol"><span class="seg">${[['muy-lenta', 'Muy lenta'], ['lenta', 'Lenta'], ['normal', 'Normal'], ['rapida', 'Rápida']].map(([k, n]) =>
              `<button class="${v.transitionSpeed === k ? 'is-on' : ''}" data-action="tspeed" data-arg="${k}">${t(n)}</button>`).join('')}</span><button class="opc5-btn" data-action="try-transition">${t('Probar')}</button></span>`, 'Barrido de izquierda a derecha que se desvanece poco a poco')}
            ${row('Mostrar fondo', chk('background', 'Mostrar fondo'), 'Estadio difuminado detrás del menú')}
          </section>
          <section class="opt-group opc5__grp"><h3>${t('Color del juego')}</h3>
            <div class="opt-color">
              <input type="color" data-setting="themeColor" value="${typeof v.themeColor === 'string' && v.themeColor ? v.themeColor : '#2244aa'}" aria-label="${esc(t('Color principal'))}">
              <div class="opt-color__txt"><b>${t('Color principal')}</b><span class="muted">${t('Recolorea la interfaz manteniendo el contraste. Las fotos y los dorados no cambian.')}</span></div>
              <button class="opc5-btn" data-action="color-reset">${t('Azul por defecto')}</button>
            </div>
          </section>
          <section class="opt-group opc5__grp" data-opc5="idioma"><h3>${t('Idioma del juego')}</h3>
            <div class="lang-grid" role="radiogroup" aria-label="${esc(t('Idioma del juego'))}">
              ${I.LANGS.map(l => `<button class="lang-card${l.code === I.lang ? ' is-on' : ''}" role="radio" aria-checked="${l.code === I.lang}" data-action="lang" data-arg="${l.code}" lang="${l.code}">
                <span class="lang-card__flag">${I.flag(l.code)}</span><span class="lang-card__name">${l.name}</span></button>`).join('')}
            </div>
          </section>
          <section class="opt-group opc5__grp" data-opc5="partido"><h3>${t('Partido')}</h3>
            <div class="opt-mcfg">
              ${G.icon('i3-keys', 'opt-mcfg__ic', PCF.icons3d.viewBox('i3-keys'))}
              <div class="opt-mcfg__chips">
                <span class="opt-mcfg__chip">${t({ quick: 'Resultado rápido', cronica: 'Crónica', viz: 'Partido visual', interactive: 'Partido interactivo' }[mc.mode])}</span>
                <span class="opt-mcfg__chip">×${mc.speed}</span>
                <span class="opt-mcfg__chip">${t(mc.comments ? 'Comentarios' : 'Sin comentarios')}</span>
              </div>
              <button class="opc5-btn" data-open="partidocfg">${t('Configuración del partido')}</button>
            </div>
          </section>
          <div class="opc5-status">${t('Las opciones se guardan en este navegador.')}</div>
        </div>`
      };
    },

    /* Configuración del partido (F-39, spec partido-interactivo PI-1;
       PV-22 calco PCF5 del «Panel de control» — panelo.png): panel
       TECLADO con el diagrama retintado al teclado del original (base
       oscura, caps beige, teclas ligadas iluminadas), columna
       «OPCIONES DE JUEGO» con las secciones reales SONIDO (FX / AMBIENTE
       / COMENTARIOS con ON-OFF, calco de grid_son.png) y TIEMPO DE JUEGO
       (la velocidad ×1/×2/×4), y la banda inferior con los 4 modos en
       tiles ilustrados como el original. Las opciones del PCF5 que no
       existen en el motor 2D (resolución, calidad gráfica, cámaras,
       joystick) se omiten — nada de placeholders. S.mcfg viaja en el
       save; sfx/music son del navegador (data-setting genérico). */
    partidocfg() {
      const c = L.matchCfg();
      /* Escenas de los tiles de modo (calco de las ilustraciones del
         panelo.png: joystick / monitor / micro / marcador). */
      const scene = k => `<svg viewBox="0 0 100 56" aria-hidden="true">${{
        interactive: `<rect width="100" height="56" fill="#232c3f"/><ellipse cx="50" cy="45" rx="34" ry="8" fill="#141b2a"/><rect x="36" y="34" width="28" height="9" rx="2" fill="#3a4a66" stroke="#77839c"/><path d="M47 36 L49 16 h3 l2 20 Z" fill="#c8ccd4"/><circle cx="50" cy="13" r="7" fill="#d20000"/><circle cx="47.5" cy="10.5" r="2" fill="#ff7a7a"/>`,
        viz: `<rect width="100" height="56" fill="#232c3f"/><rect x="24" y="5" width="52" height="37" rx="3" fill="#3a3f4a" stroke="#14181f" stroke-width="2"/><rect x="28" y="9" width="44" height="27" rx="1" fill="#1a7a1a"/><line x1="50" y1="9" x2="50" y2="36" stroke="#e8f0e8"/><circle cx="50" cy="22.5" r="5" fill="none" stroke="#e8f0e8"/><rect x="28" y="18" width="8" height="9" fill="none" stroke="#e8f0e8"/><rect x="64" y="18" width="8" height="9" fill="none" stroke="#e8f0e8"/><rect x="43" y="42" width="14" height="4" fill="#3a3f4a"/><rect x="34" y="46" width="32" height="4" rx="1" fill="#2a2f3a"/>`,
        cronica: `<rect width="100" height="56" fill="#232c3f"/><rect x="44" y="6" width="12" height="20" rx="6" fill="#c8ccd4" stroke="#6a7488"/><line x1="44" y1="13" x2="56" y2="13" stroke="#6a7488"/><line x1="44" y1="17" x2="56" y2="17" stroke="#6a7488"/><line x1="44" y1="21" x2="56" y2="21" stroke="#6a7488"/><path d="M40 21 v5 a10 10 0 0 0 20 0 v-5" stroke="#8a94a8" fill="none" stroke-width="2.5"/><rect x="49" y="34" width="2" height="9" fill="#8a94a8"/><rect x="37" y="43" width="26" height="5" rx="2" fill="#5a6478"/>`,
        quick: `<rect width="100" height="56" fill="#232c3f"/><rect x="22" y="11" width="56" height="32" rx="3" fill="#101418" stroke="#3a4a66" stroke-width="2"/><rect x="28" y="17" width="10" height="18" fill="#0a3a0a"/><rect x="62" y="17" width="10" height="18" fill="#0a3a0a"/><text x="50" y="34" text-anchor="middle" font-size="17" font-weight="bold" fill="#ffdf00" font-family="monospace">0-0</text><circle cx="33" cy="26" r="3" fill="#d20000"/><circle cx="67" cy="26" r="3" fill="#d20000"/>`
      }[k]}</svg>`;
      /* Iconos del SONIDO (calco de grid_son.png: altavoz, grada, micro). */
      const sndIc = k => `<svg viewBox="0 0 60 44" aria-hidden="true">${{
        fx: `<rect width="60" height="44" fill="#141a28"/><rect x="20" y="4" width="20" height="36" rx="3" fill="#3a3f4a" stroke="#14181f"/><circle cx="30" cy="15" r="7" fill="#14181f" stroke="#5a6478" stroke-width="1.5"/><circle cx="30" cy="15" r="2.5" fill="#5a6478"/><circle cx="30" cy="31" r="5" fill="#14181f" stroke="#5a6478" stroke-width="1.5"/><circle cx="30" cy="31" r="1.8" fill="#5a6478"/>`,
        amb: `<rect width="60" height="44" fill="#141a28"/><path d="M8 40 Q30 16 52 40 Z" fill="#3a4a66"/><g fill="#d8b46a"><circle cx="18" cy="34" r="1.7"/><circle cx="26" cy="29" r="1.7"/><circle cx="34" cy="29" r="1.7"/><circle cx="42" cy="34" r="1.7"/><circle cx="22" cy="38" r="1.7"/><circle cx="30" cy="35" r="1.7"/><circle cx="38" cy="38" r="1.7"/><circle cx="30" cy="24" r="1.7"/><circle cx="30" cy="30" r="1.7"/></g><rect x="8" y="40" width="44" height="3" fill="#232c3f"/>`,
        mic: `<rect width="60" height="44" fill="#141a28"/><rect x="25" y="3" width="10" height="17" rx="5" fill="#c8ccd4" stroke="#6a7488"/><line x1="25" y1="9" x2="35" y2="9" stroke="#6a7488"/><line x1="25" y1="13" x2="35" y2="13" stroke="#6a7488"/><path d="M21 16 v4 a9 9 0 0 0 18 0 v-4" stroke="#8a94a8" fill="none" stroke-width="2"/><rect x="29.5" y="28" width="1.5" height="8" fill="#8a94a8"/><rect x="21" y="36" width="18" height="4" rx="2" fill="#5a6478"/>`
      }[k]}</svg>`;
      const MODES = [
        ['interactive', 'Partido interactivo', 'Juega tú con el teclado'],
        ['viz', 'Partido visual', 'El partido sobre el campo 2D'],
        ['cronica', 'Crónica', 'El partido narrado minuto a minuto'],
        ['quick', 'Resultado rápido', 'El resultado se decide al instante'],
      ];
      const byCode = {};
      L.MCFG_ACTIONS.forEach(a => { byCode[c.keys[a]] = a; });
      const KBD_ROWS = [
        ['Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'Backspace'],
        ['CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Enter'],
        ['ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'ShiftRight'],
      ];
      const kcap = code => {
        const act = byCode[code];
        return `<kbd class="keycap${KEYCAP_WIDE.has(code) ? ' keycap--wide' : ''}${code === 'Space' ? ' keycap--space' : ''}${act ? ' is-bound' : ''}"${act ? ` data-tip="${esc(t(MCFG_ACT_LABEL[act]))}"` : ''}><i>${keyLabel(code)}</i>${act ? `<small>${esc(t(MCFG_ACT_LABEL[act]))}</small>` : ''}</kbd>`;
      };
      const warn = mcfgWarn
        ? `<div class="mcfg__warn">⚠ ${esc(t('«{k}» ya está asignada a {a}', { k: keyLabel(mcfgWarn.code), a: t(MCFG_ACT_LABEL[mcfgWarn.other] || mcfgWarn.other) }))}</div>`
        : '';
      /* Columna ON/OFF del panel SONIDO (calco grid_son): FX y AMBIENTE
         son settings del navegador (data-setting, :checked los enciende
         sin repintar); COMENTARIOS viaja en S.mcfg (un solo elemento con
         data-action — playwright strict). */
      const sndCol = (ic, lab, ctrl) => `<div class="p5snd__col">
        <span class="p5snd__lab">${lab}</span>${sndIc(ic)}${ctrl}</div>`;
      const sndSw = (key, on) => `<label class="p5snd__sw">
        <input type="checkbox" data-setting="${key}"${on ? ' checked' : ''}><i class="on">ON</i><i class="off">OFF</i></label>`;
      return {
        tag: t('Partido'), title: t('Configuración del partido'), p5: true,
        html: `<div class="mcfg p5mcfg">
          <div class="p5mcfg__top">
            <section class="p5mcfg__keysp p5panel">
              <div class="p5mcfg__band"><span>${t('Teclado')}</span>
                <button class="p5mcfg__def" data-action="mcfg-keys-reset">${t('Restaurar defectos')}</button></div>
              <div class="p5mcfg__kbdc">
                <div class="keybd">
                  ${KBD_ROWS.map(r => `<div class="keybd__row">${r.map(kcap).join('')}</div>`).join('')}
                  <div class="keybd__row keybd__row--low">${kcap('Space')}
                    <div class="keybd__arrows">${kcap('ArrowUp')}${kcap('ArrowLeft')}${kcap('ArrowDown')}${kcap('ArrowRight')}</div>
                  </div>
                </div>
                <div class="mcfg__acts">
                  <div class="mcfg__acts-head"><h3>${t('Redefinir teclas')}</h3></div>
                  ${warn}
                  ${L.MCFG_ACTIONS.map(a => `<button class="mcfg-act${mcfgArmed === a ? ' is-armed' : ''}" data-action="mcfg-key" data-arg="${a}">
                    <span class="mcfg-act__name">${t(MCFG_ACT_LABEL[a])}</span>
                    ${mcfgArmed === a ? `<span class="mcfg-act__wait">${t('Pulsa una tecla…')}</span>` : `<kbd class="keycap keycap--act"><i>${keyLabel(c.keys[a])}</i></kbd>`}
                  </button>`).join('')}
                  <p class="mcfg__hint">${mcfgArmed ? t('Pulsa una tecla…') + ' · ' + t('Esc para cancelar') : t('Pulsa una acción para redefinir su tecla')}</p>
                </div>
              </div>
            </section>
            <aside class="p5mcfg__side">
              <div class="p5mcfg__menuhead">${t('Opciones de juego')}</div>
              <div class="p5mcfg__mrow">${t('Sonido')}</div>
              <div class="p5snd">
                ${sndCol('fx', 'FX', sndSw('sfx', SET.get('sfx')))}
                ${sndCol('amb', t('Ambiente'), sndSw('music', SET.get('music')))}
                ${sndCol('mic', t('Comentarios'), `<button class="p5snd__sw${c.comments ? ' is-on' : ''}" data-action="mcfg-comments"><i class="on">ON</i><i class="off">OFF</i></button>`)}
              </div>
              <div class="p5mcfg__mrow">${t('Tiempo de juego')}</div>
              <div class="p5tmp">
                ${[1, 2, 4].map(k => `<button class="p5tmp__v${c.speed === k ? ' is-on' : ''}" data-action="mcfg-speed" data-arg="${k}">×${k}</button>`).join('')}
              </div>
            </aside>
          </div>
          <section class="p5mcfg__modes p5panel">
            <div class="p5mcfg__band"><span>${t('Opciones de juego')}</span>
              <span class="p5mcfg__bnote">${t('Modo por defecto')}</span></div>
            <div class="mcfg__modes" role="radiogroup" aria-label="${esc(t('Modo por defecto'))}">
              ${MODES.map(([m, lab, tipTxt]) => `<button class="mcfg-mode mcfg-mode--${m}${c.mode === m ? ' is-on' : ''}" role="radio" aria-checked="${c.mode === m}" data-action="mcfg-mode" data-arg="${m}" data-tip="${esc(t(tipTxt))}">
                <span class="mcfg-mode__scene">${scene(m)}</span>
                <b>${t(lab)}</b>
                ${m === 'interactive' ? `<span class="mcfg-mode__soon">${t('jugable')}</span>` : ''}
              </button>`).join('')}
            </div>
          </section>
          <div class="p5status">${t('El modo, la velocidad y las teclas se guardan con la partida.')}</div>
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
    /* El filtro-mapa de Fichar (F-19) y la foto real del recinto (F-24)
       son componentes vivos: se montan tras el innerHTML; en cualquier
       otro modal son un no-op. */
    mountFicharMap();
    mountStadiumPhoto();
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

  const SQUAD_HEADER_SCREENS = new Set([
    'alineacion', 'dorsales', 'tiradores', 'entrenamiento',
    'lesionados', 'seguros', 'estadisticas'
  ]);
  function paintScreenHeader(name, cfg) {
    /* Fase PV (PRIORIDAD-VISUAL): las secciones clonadas al PCF5 devuelven
       cfg.p5 y la capa .scr cambia de cromo (placa mánager/club, barra de
       título metal, ticket de fecha, caja de competición, VOLVER negro).
       Las 4 intocables nunca devuelven p5 — su cromo queda intacto. */
    const sc = $('#screen');
    if (sc) sc.classList.toggle('scr--p5', !!(cfg && cfg.p5));
    const mgr = $('#scr-manager');
    if (mgr) mgr.textContent = D.userManager || '';
    const pclub = $('#scr-placaclub');
    if (pclub) pclub.textContent = cfg && cfg.p5 ? L.team(U).name : '';
    const inSquadFamily = SQUAD_HEADER_SCREENS.has(name);
    const tag = $('#scr-tag');
    if (tag) {
      tag.hidden = !inSquadFamily;
      tag.textContent = inSquadFamily ? t('Plantilla') : cfg.tag;
    }
    const title = $('#scr-title');
    if (title) title.textContent = cfg.title;
    const formation = $('#scr-formation');
    if (formation) {
      formation.hidden = name !== 'alineacion';
      formation.textContent = name === 'alineacion' ? fName(S().formation) : '';
    }
    const club = $('#scr-club');
    if (club) {
      club.hidden = !inSquadFamily;
      club.textContent = inSquadFamily ? L.team(U).name : '';
    }
  }

  function showScreen(name, arg) {
    /* La selección de jugador/slot no viaja entre pantallas: cada una empieza
       limpia; dentro de la misma se conserva al refrescar. */
    if (name !== screenName) selSlot = null;
    const cfg = SECTIONS[name](arg);
    const sc = $('#screen'), body = $('#scr-body');
    const scrCrest = $('#scr-crest');
    if (scrCrest) scrCrest.innerHTML = G.crest(L.team(U));
    /* cabecera de pantalla: fecha del evento y semana en la barra secundaria */
    const sd = $('#scr-date');
    if (sd) sd.innerHTML = cfg.p5 ? p5Ticket(L.eventAt(S().ev).date) : dateHtml(S().ev);
    const sw = $('#scr-week');
    if (sw) {
      const ev = L.eventAt(S().ev);
      sw.textContent = ev && ev.comp === 'liga' ? t('Semana {n}', { n: ev.week + 1 }) : '';
    }
    paintScreenHeader(name, cfg);
    $('#scr-cap-comp').textContent = D.leagueName || t('Primera división');
    $('#scr-cap-season').textContent = D.season;
    flushTacPro();
    flushAliPro();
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
    mountTacPro();
    mountTacG();
    mountAliPro();
    mountStadiumPhoto();
    mountFicharMap();
    mountOfrMap();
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
    const screenBody = $('#scr-body');
    if (sc.hidden) return;
    /* El iframe sigue vivo detrás, pero no se debe depender del vigilante:
       cerrar y grabar en el mismo gesto conserva el último cambio. */
    flushAliPro();
    flushTacPro();
    screenName = null; screenArg = null;
    selSlot = null;
    /* una captura de tecla armada muere con su pantalla (F-39) */
    mcfgArmed = null; mcfgWarn = null;
    $('#stage').classList.remove('has-screen');
    renderAll();
    /* Si renderAll abrió otra pantalla (la escena de campeón con un
       título pendiente, F-16 — o el cese), este cierre no la tumba:
       screenReturn queda vivo para cuando esa pantalla se cierre. */
    if (screenName) return;
    if (!instant && SET.get('transitions')) {
      sc.classList.remove('is-entering', 'is-leaving');
      void sc.offsetWidth;
      sc.classList.add('is-leaving');
      Sound.swoosh();
      clearTimeout(screenLeaving);
      screenLeaving = setTimeout(() => {
        screenLeaving = null;
        /* Si la pantalla se reabrió antes de que llegara este cierre
           diferido, no se toca: ocultarla ahora dejaría el escritorio
           colapsado (has-screen) sin pantalla visible. */
        if (!sc.classList.contains('is-leaving')) return;
        if (screenBody) screenBody.replaceChildren();
        sc.classList.remove('is-leaving');
        sc.hidden = true;
      }, transitionMs() + 120);
    } else {
      if (screenBody) screenBody.replaceChildren();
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
    /* Carrera muerta (F-12): SEGUIR ya no juega partidos — lleva a la
       pantalla de cese. El resto de accesos sigue abierto al repaso. */
    if (name === 'partido' && L.boardFired && L.boardFired()) name = 'cese';
    else if (name === 'partido' && L.over) name = 'fin';
    /* El futuro del mánager (F-13): las llamadas del extranjero se
       mezclan en la mesa al abrirla — el registro del mundo carga
       perezoso y la pantalla se repinta cuando llegan. */
    if (name === 'futuro' && L.boardOffersLoad) {
      L.boardOffersLoad().then(() => { if (screenName === 'futuro') refresh(); });
    }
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
    /* Familia unificada: navegar entre alineación/entrenamiento/
       lesionados/seguros/estadísticas no remonta el iframe — conmuta la
       pestaña dentro de la página viva y actualiza el cromo (barra de
       familia, título, tag). Si el iframe no está montado (p.ej. se viene
       de fuera de la familia) se monta la pantalla como siempre. */
    const ALI_FAM_TAB = { alineacion: 'alineacion', dorsales: 'dorsales', tiradores: 'tiradores', entrenamiento: 'entrenamiento', lesionados: 'lesionados', seguros: 'seguros', estadisticas: 'estadisticas' };
    if (SCREEN_VIEWS[name] && ALI_FAM_TAB[name] && ALI_FAM_TAB[screenName] && screenOpen()) {
      const fr = aliProFrame();
      const w = fr && window;
      if (w && w.PCFALI && w.PCFALI.state) {
        flushAliPro();
        w.PCFALI.switchTab(ALI_FAM_TAB[name]);
        screenName = name; screenArg = arg || null;
        /* cromo: la barra de familia refleja la entrada activa y la
           cabecera de la pantalla toma el título de la sección nueva */
        document.querySelectorAll('.toolbar--alifam [data-open]').forEach(b => {
          const act = b.dataset.open === name;
          b.disabled = act;
          b.classList.toggle('btn--ghost', !act);
        });
        const cfg = SECTIONS[name](arg);
        paintScreenHeader(name, cfg);
        return;
      }
    }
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
      if (name === 'clasificacion' && screenName !== 'clasificacion') clasView = null;
      if (name === 'calendario' && screenName !== 'calendario') calView = null;
      if (name === 'rival' && screenName !== 'rival') rivView = 'info';
      if (name === 'noticias' && screenName !== 'noticias') { newsScope = 'liga'; newsSec = 'fichajes'; newsSem = 'actual'; }
      if (name === 'caja' && screenName !== 'caja') { cajaView = 'ambos'; cajaPeriodo = 'semana'; cajaSem = null; }
      if (name === 'decisiones' && screenName !== 'decisiones') { juntaPrima = null; juntaPrimaObj = null; juntaCred = null; }
      if (name === 'salidas' && screenName !== 'salidas' && screenName !== 'fichar') { ofrScope = 'pais'; ofrPool = 'liga'; ofrClub = ''; ofrCountry = ''; }
      if (name === 'club' && screenName !== 'club') mgrSel = null;
      if (name === 'goles' && screenName !== 'goles') { golSlots = [null, null, null]; golArm = null; }
      if (name === 'competicion' && screenName !== 'competicion') cmpSel = {};
      showScreen(name, arg);
      return;
    }
    if (name === 'resultados') resultsView = null;
    if (name === 'clasificacion') clasView = null;
    if (name === 'calendario') calView = null;
    if (name === 'rival') rivView = 'info';
    if (name === 'noticias') { newsScope = 'liga'; newsSec = 'fichajes'; newsSem = 'actual'; }
    if (name === 'caja') { cajaView = 'ambos'; cajaPeriodo = 'semana'; cajaSem = null; }
    if (name === 'ficha' && (current !== 'ficha' || String(currentArg) !== String(arg))) { fichaTab = 'perfil'; fichaSub = 'datos'; }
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
      /* la rejilla de empleados rueda dentro de .empg__grid: su posición se
         conserva igual que la del cuerpo de la pantalla */
      const gEl = body.querySelector('.empg__grid');
      const gst = gEl ? gEl.scrollTop : 0;
      const cfg = SECTIONS[screenName](screenArg);
      paintScreenHeader(screenName, cfg);
    const scrCrest = $('#scr-crest');
    if (scrCrest) scrCrest.innerHTML = G.crest(L.team(U));
    /* cabecera de pantalla: fecha del evento y semana en la barra secundaria */
    const sd = $('#scr-date');
    if (sd) sd.innerHTML = cfg.p5 ? p5Ticket(L.eventAt(S().ev).date) : dateHtml(S().ev);
    const sw = $('#scr-week');
    if (sw) {
      const ev = L.eventAt(S().ev);
      sw.textContent = ev && ev.comp === 'liga' ? t('Semana {n}', { n: ev.week + 1 }) : '';
    }
      flushTacPro();
      body.innerHTML = cfg.html;
      body.scrollTop = st;
      const g2 = body.querySelector('.empg__grid');
      if (g2) g2.scrollTop = gst;
      mountTacPro();
      mountTacG();
      mountAliPro();
      mountStadiumPhoto();
      mountFicharMap();
      mountOfrMap();
    }
    if (!current || $('#modal').hidden) return;
    const body = $('#modal-body');
    const st = body.scrollTop;
    showModal(SECTIONS[current](currentArg));
    body.scrollTop = st;
  }

  function stopMatch() {
    if (matchTimer) { clearTimeout(matchTimer); matchTimer = null; }
    if (vizCtl) { vizCtl.stop(); vizCtl = null; }
    if (vizKey) { document.removeEventListener('keydown', vizKey); vizKey = null; }
    /* Partido abierto (F-22): abandonar el modal a mitad fuerza el pitido
       final — liveCommit sortea lo que queda y cierra la jornada. */
    if (L.liveMatch && L.liveMatch()) L.liveCommit();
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
    closeAppConfirm();
    const m = $('#modal');
    if (m.hidden || leaving) return;
    current = null;
    selSlot = null;
    /* la pestaña de la ficha de empleado no persiste entre aperturas:
       cada ficha aterriza en Resumen (F4.1), y el visor del árbol vuelve
       a la vista de conjunto sin selección ni filtro (F4.2) */
    empTab = 'resumen';
    empTreeZoom = 0; empTreeSel = null; empTreeFilter = 'todos';
    contratarCmp = false;
    /* la captura de una tecla en vuelo no sobrevive a un cierre (F-39) */
    mcfgArmed = null; mcfgWarn = null;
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
  /* Modelo del visor 2D (F-21): equipos con colores, el once del usuario
     por posición y el del rival estimado desde el índice ligero del pack
     (D.leaguePlayers); sin él, matchviz cae al 4-4-2 honesto. La semilla
     fija el dibujo del partido. */
  function vizTeams(h, a) {
    /* PI-5: identidad real para la placa del jugador controlado. El qid
       suele SER el id runtime del pack; en los sintéticos posicionales no
       hay persona real y la foto cae honestamente a no_player.jpg. */
    const qidOfViz = p => {
      const sid = String(p && p.id || '');
      if (/-[py]\d+$/.test(sid)) return null;
      const mq = /Q\d+/.exec(sid);
      return mq ? mq[0] : (p && p.qid) || null;
    };
    const xiOf = tid => {
      if (tid === U) return S().xi.map(id => L.player(id)).filter(Boolean).map(p => ({
        id: p.id, pos: p.pos, name: p.short, num: p.num, med: p.med, form: p.form,
        qid: qidOfViz(p),
        /* Referencia viva, no copia congelada: el interactivo comparte los
           params reales del jugador. Así una corrección legítima del motor o
           un fixture que restaura lo que tocó no deja al partido entero
           contaminado con valores de laboratorio. */
        params: p.params || null,
      }));
      return ((D.leaguePlayers || {})[tid] || []).slice(0, 11).map((p, i) => ({ id: 'r' + i, pos: p.pos, name: p.s, med: p.med, qid: p.q || null,
        params: p.params || null }));
    };
    /* PI-10: el rival ligero sí tiene banquillo visible para retirar a
       sus lesionados. Son los mismos jugadores del índice real, solo que
       no hacía falta materializarlos hasta que la lesión existió. */
    const benchOf = tid => tid === U ? [] : ((D.leaguePlayers || {})[tid] || []).slice(11, 17)
      .map((p, i) => ({ id: 'rb' + i, pos: p.pos, name: p.s, med: p.med, qid: p.q || null }));
    const H = L.team(h), A = L.team(a);
    return {
      home: { name: H.name, short: H.short, colors: H.colors, strength: H.strength, xi: xiOf(h), bench: benchOf(h) },
      away: { name: A.name, short: A.short, colors: A.colors, strength: A.strength, xi: xiOf(a), bench: benchOf(a) },
    };
  }
  /* Modelo del partido abierto (F-22): sin resultado ni eventos — la
     semilla la fijan equipos y fecha, los eventos llegan por feed. */
  function vizModelLive(open) {
    const seedStr = `${open.h}|${open.a}|${open.e ? S().ev : 'p'}`;
    let seed = 0;
    for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    const model = { seed, userHome: open.userHome, events: [], ...vizTeams(open.h, open.a) };
    /* PI-9: orden real de lanzadores designados. El visor elige solo entre
       los que siguen en el campo; los ausentes/expulsados quedan fuera por
       la propia lista de puntos vivos. */
    model.penTakers = L.takersInXI('pen').map(p => p.id);
    /* PI-11: designación real de córneres de la pizarra. El visor elige
       solo entre puntos vivos; si el designado salió/expulsado, degrada
       al mejor oficio PA/CA sin inventar una lista universal. */
    model.cornerTakers = {
      left: L.takersInXI('cki').map(p => p.id),
      right: L.takersInXI('ckd').map(p => p.id),
    };
    /* PI-13: designación real de faltas directas de la pizarra. El visor
       solo puede elegir entre puntos vivos; si el designado salió o fue
       expulsado, degrada por oficio sin inventar otro lanzador universal. */
    model.freeTakers = {
      left: L.takersInXI('fki').map(p => p.id),
      right: L.takersInXI('fkd').map(p => p.id),
    };
    /* V3 (spec partido-visual regla 4): las flechas del plan activo
       viajan con el modelo — el visor las pinta pegadas a los puntos y
       les hace recorrer su vector. proAdvancedView las agrega rotadas a
       la orientación de la pizarra (dxh = -dy/100, dyh = dx/100); aquí
       se desrotan a deltas normalizados (x = profundidad hacia el ataque,
       y = anchura) y el visor aplica el espejo del lado del usuario. */
    const av = L.proAdvancedView && L.proAdvancedView();
    if (av) {
      const arrows = {};
      const add = (slot, r, kind) => {
        const a = arrows[slot] || (arrows[slot] = { x: 0, y: 0, kind });
        a.x += -(r.dy || 0) / 100; a.y += (r.dx || 0) / 100;
      };
      Object.entries((av.runs && av.runs.attack) || {}).forEach(([s, r]) => add(s, r, 'run'));
      Object.entries((av.runs && av.runs.defense) || {}).forEach(([s, r]) => add(s, r, 'back'));
      Object.keys(av.marking || {}).forEach(s => { arrows[s] = { x: -0.05, y: 0, kind: 'mark' }; });
      model.pro = { arrows, lanes: av.lanes || [true, true, true] };
    }
    return model;
  }

  /* V3: el globo que nombra la jugada firmada mientras se recrea —
     los canales ya tienen clave propia en i18n. */
  const VIZ_PLAY_LABEL = e => {
    if (!e || !e.user) return null;
    if (e.type === 'goal') {
      if (e.pattern) return 'Jugada ensayada';
      return { run: 'Desmarque', pressure: 'Presión', lane: 'Amplitud', shape: 'Estructura' }[e.tactical] || null;
    }
    if (e.type === 'tactic' && e.min < 90 && !/^Informe/.test(e.key || ''))
      return e.tactical ? 'Intervención' : 'El equipo no se entiende';
    return null;
  };

  /* Panel de cambios en vivo (F-22): dentro del .mviz — abrirlo pone el
     partido en pausa y cada cambio re-sortea en el motor lo dibujado no
     narrado. Un titular seleccionado espera a su relevo del banquillo. */
  let vizSubOut = null;
  /* Evidencia del tramo jugado para el consejo del segundo (PI-3): solo
     existe en el partido interactivo — posesión real y volumen de tiro
     de la capa arcade. */
  function vizArcStats() {
    if (!vizCtl) return null;
    const st = vizCtl.state();
    const a = st && st.arcade;
    if (!a || !a.stats) return null;
    return { poss: a.stats.poss, shotsU: a.stats.shotsU, shotsR: a.stats.shotsR, min: st.min };
  }
  function paintVizPanel() {
    const panel = $('.mviz__panel');
    if (!panel || panel.hidden) return;
    const lm = L.liveMatch();
    if (!lm) return;
    const adv = L.liveAdvice(vizArcStats());
    const advEl = panel.querySelector('[data-mviz-adv]');
    if (advEl) {
      advEl.textContent = adv ? t(adv.key, adv.params) : '';
      advEl.hidden = !adv;
    }
    const pro = S().tactics && S().tactics.pro;
    const plansEl = panel.querySelector('[data-mviz-plans]');
    if (plansEl) {
      plansEl.innerHTML = pro
        ? `<span class="mviz__lab">${t('Plan')}:</span>` + [0, 1, 2].map(k =>
          `<button type="button" class="${pro.activeSlot === k ? 'is-on' : ''}" data-action="viz-plan" data-arg="${k}">${'ABC'[k]}</button>`).join('')
        : '';
    }
    const subsEl = panel.querySelector('[data-mviz-subs]');
    if (subsEl) {
      const xi = S().xi.map((id, i) => ({ id, i, p: L.player(id) })).filter(r => r.p);
      const bench = L.liveBench();
      const sentOff = L.liveSentOff ? L.liveSentOff() : new Set();
      if (vizSubOut != null && sentOff.has(S().xi[vizSubOut])) vizSubOut = null;
      subsEl.innerHTML = `<div class="mviz__col"><b>${t('Sale::campo')}</b>${xi.map(r =>
        `<button type="button" class="mviz__pick${vizSubOut === r.i ? ' is-sel' : ''}" data-action="viz-out" data-arg="${r.i}"${sentOff.has(r.p.id) ? ' disabled' : ''}><i>${r.p.pos}</i> ${esc(r.p.short)}${sentOff.has(r.p.id) ? `<span class="mviz__redcard" title="${esc(t('Expulsado'))}"></span>` : ''} <em>${r.p.form}</em></button>`).join('')}</div>
        <div class="mviz__col"><b>${t('Entra::campo')} · ${lm.subs.length}/${L.liveMaxSubs}</b>${bench.map(p =>
        `<button type="button" class="mviz__pick" data-action="viz-in" data-arg="${p.id}"${vizSubOut == null ? ' disabled' : ''}><i>${p.pos}</i> ${esc(p.short)} <em>${p.form}</em></button>`).join('') || `<span class="muted">${t('Sin relevos')}</span>`}</div>`;
    }
  }

  function runMatch(mode) {
    const arcadeMode = mode === 'interactive';
    const vizMode = (mode === 'viz' || arcadeMode) && window.PCF && PCF.matchviz;
    /* F-22: el modo visual abre el partido SIN sortear — se decide por
       tramos con el once y el plan vivos; quick/crónica siguen por la
       vía rápida (mismo partido abierto corrido a toda prisa). En el
       interactivo (F-40) el sorteo no produce goles del usuario: los
       marca el míster en el campo (LIVE.arcade). */
    const open = vizMode ? L.playOpen(arcadeMode ? { arcade: true } : undefined) : null;
    let res = vizMode ? null : L.playNext();
    if (vizMode ? !open : !res) return;
    const instant = mode === 'quick';
    const log = $('#match-log');
    const scoreEl = $('#m-score'), clockEl = $('#m-clock');
    $('#match-actions').innerHTML = `<span class="muted">${t('Partido en juego…')}</span>`;
    log.innerHTML = '';
    vizSubOut = null;
    let hg = 0, ag = 0, min = 0, idx = 0;
    Sound.whistle();

    const emit = e => {
      if (e.type === 'goal') {
        if (e.side === 'h') hg++; else ag++;
        scoreEl.textContent = `${hg} - ${ag}`;
        scoreEl.classList.remove('flash');
        void scoreEl.offsetWidth;
        scoreEl.classList.add('flash');
        if (!instant) Sound.goal();
      }
      log.insertAdjacentHTML('afterbegin', `<li class="ev ev--${e.type}${e.user ? ' is-user' : ''}"><b>${e.min}'</b> ${esc(textOf(e))}</li>`);
    };

    const finish = () => {
      matchTimer = null;
      vizCtl = null;
      if (vizKey) { document.removeEventListener('keydown', vizKey); vizKey = null; }
      /* Pitido final del partido abierto: el commit aplica lo decidido
         por tramos (junta, tabla, Pichichi, crónica) tal cual lo hacía
         playNext — res nace aquí en modo visual. */
      if (!res) res = L.liveCommit();
      if (!res) return;
      clockEl.textContent = t('Final');
      if (!instant) Sound.whistle();
      log.insertAdjacentHTML('afterbegin', `<li class="ev ev--end"><b>90'</b> ${t('Final del partido')}</li>`);
      /* El amistoso de pretemporada no tiene jornada ni copa detrás: su
         acceso natural es la pantalla de la fase (F-18). */
      const compBtn = res.comp === 'amistoso'
        ? `<button class="btn" data-open="pretemporada">${t('Pretemporada')}</button>`
        : res.comp === 'liga' ? `<button class="btn" data-open="resultados">${t('Resultados de la jornada')}</button>` : `<button class="btn" data-open="competicion" data-arg="${res.comp}">${compName(L.COMPS[res.comp])}</button>`;
      /* PV-21: al 90' el cromo en vivo cede a la vista de resultado —
         la botonera de acciones vuelve y la crónica se despliega para
         que el repaso quede a la vista. */
      $('#match-actions').hidden = false;
      if (log) log.hidden = false;
      $('#match-actions').innerHTML = `<button class="btn btn--go" data-action="close">${t('Continuar')}</button>
        <button class="btn btn--ghost" data-open="moviola">${t('Moviola')}</button>
        ${compBtn}
        <button class="btn btn--ghost" data-open="clasificacion">${t('Clasificación')}</button>`;
      renderAll();
      const lead = S().news[0];
      /* Comentarios (F-39): la narración hablada del titular la gobierna
         la preferencia del save — apagada, el partido cierra en silencio. */
      if (lead && L.matchCfg().comments) speak(textOf(lead));
    };

    /* Partido visual (F-21/F-22): el visor reproduce sobre el campo 2D lo
       que el partido abierto narra por tramos — la crónica sigue al lado
       y el panel de Cambios (pausa) deja tocar once y plan en vivo.
       PV-21 — el cromo del directo calcado al 3D de PCF5
       (docs/pcf5-partido.bmp): valla publicitaria sobre el campo con la
       competición y el estadio reales, la placa del portador abajo a la
       derecha (mini-kit + dorsal + nombre, como «9 Ouedec»), la posesión
       del tramo en la botonera, el careo compactado a banda+escudo y la
       crónica plegada — el visor es todo campo (botón Crónica la abre). */
    if (vizMode) {
      const stage = document.createElement('div');
      stage.className = 'mviz';
      stage.innerHTML = `<div class="mviz__stage"></div>
        <div class="mviz__panel" hidden>
          <div class="mviz__panel-head"><b>${t('Cambios en directo')}</b><span class="mviz__adv" data-mviz-adv></span></div>
          <div class="seg mviz__plans" data-mviz-plans></div>
          <div class="mviz__subs" data-mviz-subs></div>
        </div>
        ${arcadeMode ? `<div class="mviz__keys">${['up', 'pass', 'shoot', 'sprint', 'change', 'pause'].map(a =>
          `<kbd class="keycap"><i>${a === 'up' ? '↑↓←→' : keyLabel(L.matchCfg().keys[a])}</i></kbd> ${t(a === 'up' ? 'Mover' : MCFG_ACT_LABEL[a])}`).join('')}</div>` : ''}
        <div class="mviz__bar">
          <button class="btn btn--ghost" data-action="viz-pause">${t('Pausa')}</button>
          <span class="seg mviz__seg" role="group" aria-label="${esc(t('Velocidad'))}">${[1, 2, 4]
            .map(k => `<button type="button" class="${k === L.matchCfg().speed ? 'is-on' : ''}" data-action="viz-speed" data-arg="${k}">×${k}</button>`).join('')}</span>
          <button class="btn btn--ghost" data-action="viz-next">${t('Siguiente evento')}</button>
          <button class="btn btn--ghost" data-action="viz-changes">${t('Cambios')}</button>
          <button class="btn btn--ghost" data-action="viz-log">${t('Crónica')}</button>
          <span class="mviz__poss" data-mviz-poss>${t('Posesión')} <b>–</b></span>
        </div>`;
      log.insertAdjacentElement('beforebegin', stage);
      const stageEl = stage.firstElementChild;
      const model = vizModelLive(open);
      const possEl = stage.querySelector('[data-mviz-poss]');
      const paintPoss = () => {
        if (!possEl || !vizCtl) return;
        const p = vizCtl.state().poss;
        possEl.querySelector('b').textContent = p == null ? '–'
          : `${model.userHome ? p : 100 - p} · ${model.userHome ? 100 - p : p}`;
      };
      /* La placa del portador: mini-kit procedural del club + dorsal real
         (el rival no tiene numeración en los datos — solo nombre). */
      /* PI-5: mini-equipación tipo PCF5 — camiseta y pantalón en una sola
         insignia. Los packs solo documentan dos colores: la franja central
         es la lectura procedural honesta del par, no un escudo inventado. */
      const kitChip = cols => {
        const c1 = cols[0] || '#ffffff', c2 = cols[1] || '#1e293b';
        return `<svg class="mviz__kit" viewBox="0 0 22 28" aria-hidden="true">
          <path d="M7 1.8 2.8 4.7l2 3.1 1.7-1.1v10.1h9V6.7l1.7 1.1 2-3.1L15 1.8h-2.4q-.6 1.8-1.6 1.8T9.4 1.8Z" fill="${c1}" stroke="rgba(0,0,0,.72)" stroke-width=".9" stroke-linejoin="round"/>
          <path d="M10.1 1.8h1.8v15h-1.8Z" fill="${c2}" opacity=".92"/>
          <path d="M6.5 17.5h9v7.2h-3.6l-.9-2.7-.9 2.7H6.5Z" fill="${c2}" stroke="rgba(0,0,0,.72)" stroke-width=".9" stroke-linejoin="round"/>
        </svg>`;
      };
      const tagEl = document.createElement('div');
      tagEl.className = 'mviz__tag';
      tagEl.hidden = true;
      const paintTag = info => {
        if (!info || !info.name) return;
        const cols = (info.side === 'h' ? model.home : model.away).colors || [];
        const qid = info.qid || null;
        const photo = qid ? `media/jugadores/${qid}.webp` : 'img/no_player.jpg';
        const fit = Number.isFinite(Number(info.form)) ? clamp(Math.round(Number(info.form)), 0, 100) : null;
        tagEl.innerHTML = `${kitChip(cols)}${info.num != null ? `<b class="mviz__tag-num">${info.num}</b>` : ''}<span class="mviz__tag-name">${esc(info.name)}</span><img class="mviz__tag-photo" src="${photo}" data-qid="${esc(qid || '')}" alt="" onerror="this.onerror=null;this.src='img/no_player.jpg'"><span class="mviz__tag-meter"${fit == null ? ' hidden' : ''}><i style="width:${fit}%"></i></span>`;
        tagEl.hidden = false;
      };
      vizCtl = PCF.matchviz.mount(stageEl, model, {
        onMinute: m => { clockEl.textContent = `${m}'`; paintPoss(); },
        onEvent: emit,
        onFinish: finish,
        feed: upto => L.liveFeed(upto),
        peek: upto => L.livePeek(upto),
        peekAll: upto => L.livePeekAll(upto),
        playLabel: e => { const k = VIZ_PLAY_LABEL(e); return k ? t(k) : null; },
        onCarrier: paintTag,
        onHalfResume: () => {
          const pb = $('[data-action="viz-pause"]');
          if (pb) pb.textContent = t('Pausa');
        },
        /* PI-2: el interactivo corre un reloj mucho más lento (el partido
           se JUEGA, no se repasa a los 75ms/minuto del visor) y la capa
           arcade con las teclas redefinibles de S.mcfg — los goles que
           marca el míster entran al motor como eventos reales. */
        tickMs: arcadeMode ? 2100 : undefined,
        arcade: arcadeMode ? {
          keys: L.matchCfg().keys,
          onUserGoal: (pid, m) => L.liveArcadeGoal(pid, m),
          onFoul: (f, m) => L.liveArcadeFoul(f, m),
          onPenalty: (p, m) => L.liveArcadePenalty(p, m),
          onFreekick: (p, m) => L.liveArcadeFreekick(p, m),
          /* PI-10: la lesión del jugador del usuario detiene el partido
             y abre la vía real de cambio. No hay sustitución automática:
             el míster decide con el parte ya nacido en enfermería. */
          onInjury: (inj, m) => {
            const r = L.liveArcadeInjury(inj, m);
            if (r && r.applied && inj.victimUser && vizCtl) {
              if (!vizCtl.state().paused) {
                vizCtl.pause();
                const pb = $('[data-action="viz-pause"]');
                if (pb) pb.textContent = t('Reanudar');
              }
              const panel = $('.mviz__panel');
              if (panel) {
                panel.hidden = false;
                paintVizPanel();
              }
              toast(`${t('Lesión')}: ${inj.name || ''}`, false);
            }
            return r;
          },
          /* PI-3: la resistencia trabajada con el preparador sostiene a
             los compañeros movidos por IA en el tramo final. */
          fit: L.enduranceFormMul(),
          maxSubs: L.liveMaxSubs,
        } : null,
      });
      /* La valla: banda sobre el campo con la competición real al centro
         y el estadio a la izquierda — como la tira de publicidad del 3D. */
      const compTxt = open.e ? `${compName(L.COMPS[open.e.comp])} · ${fxLabel(open.fx)}` : t(open.f && open.f.pres ? 'Presentación' : 'Amistoso');
      const venueTxt = (open.fx && open.fx.venue) || L.team(open.h).stadium || '';
      stageEl.insertAdjacentHTML('afterbegin', `<div class="mviz__hoard">
        <span class="mviz__hoard-b">${esc(venueTxt)}</span>
        <span class="mviz__hoard-c">${esc(compTxt)}</span>
        <span class="mviz__hoard-b mviz__hoard-b--r">${t('PC Fútbol')}</span></div>`);
      stageEl.appendChild(tagEl);
      const p5panEl = log.closest('.p5pan');
      if (p5panEl) p5panEl.classList.add('is-live');
      $('#match-actions').hidden = true;
      log.hidden = true;
      /* La velocidad por defecto de la configuración (F-39) arranca el
         visor; la tecla de pausa redefinible ya manda aquí. */
      vizCtl.setSpeed(L.matchCfg().speed);
      vizKey = e => {
        if (!vizCtl) return;
        if (e.code !== L.matchCfg().keys.pause) return;
        if (e.target && e.target.closest && e.target.closest('input,textarea,select')) return;
        e.preventDefault();
        const paused = vizCtl.toggle();
        const pb = $('[data-action="viz-pause"]');
        if (pb) pb.textContent = t(paused ? 'Reanudar' : 'Pausa');
      };
      document.addEventListener('keydown', vizKey);
      return;
    }

    /* La velocidad configurada (F-39) también pisa el acelerador de la
       crónica: ×2/×4 acortan el latido por minuto. */
    const cronMs = () => Math.max(12, Math.round(75 / (L.matchCfg().speed || 1)));
    const step = () => {
      min++;
      while (idx < res.events.length && res.events[idx].min <= min) emit(res.events[idx++]);
      clockEl.textContent = `${min}'`;
      if (min >= 90) { finish(); return; }
      if (!instant) matchTimer = setTimeout(step, cronMs());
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
      if (pA && pA.intlAway && (!convA || xiB >= 0)) {
        toast(t('{p} está con su selección: no puede entrar en la convocatoria', { p: pA.short }), false);
        return false;
      }
      if (pB && pB.intlAway && (!convB || xiA >= 0)) {
        toast(t('{p} está con su selección: no puede entrar en la convocatoria', { p: pB.short }), false);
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
          seleccion: t('{p} está con su selección: no puede ser convocado', { p: p ? p.short : '' }),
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
    /* Pretemporada (F-18): el calendario se pacta antes del primer
       pitido, cada amistoso se juega por el modal de siempre y «Empezar
       liga» cierra la fase con lo jugado (spec regla 6). */
    'pre-count'(arg) {
      if (L.preseasonPlan && L.preseasonPlan(Number(arg))) { Sound.click(); refresh(); }
    },
    'pre-play'() { open('partido'); },
    'pre-skip'() {
      if (L.preseasonSkip && L.preseasonSkip()) {
        Sound.click();
        /* La fase muere aquí: la pantalla se cierra y el escritorio
           recibe al mánager con la J1 ya anunciada en el chip. */
        closeScreen();
        renderAll();
      }
    },
    /* PV-28 — el navegador de rivales del calco: la bolsa se conmuta
       por divisiones y banderas, la fila se arma pinchando su número
       (o cualquier celda de la fila), el escudo la rescribe y NO JUGAR
       / BORRAR van a las funciones del motor. */
    'pre-pool'(arg) { prePool = String(arg || 'liga'); Sound.click(); refresh(); },
    'pre-arm'(arg) {
      const rows = L.preseasonRows ? L.preseasonRows() : [];
      const i = Number(arg);
      if (rows[i] && !rows[i].played) { preArm = i; Sound.click(); refresh(); }
    },
    'pre-pick'(arg) {
      const rows = L.preseasonRows ? L.preseasonRows() : [];
      if (preArm == null || !rows[preArm] || rows[preArm].played) return;
      if (L.preseasonSetRival && L.preseasonSetRival(preArm, arg)) {
        Sound.click();
        /* Tras asignar, el foco baja al siguiente partido vivo — el
           mismo gesto secuencial del original. */
        const libres = rows.map((f, i) => (!f.played ? i : -1)).filter(i => i >= 0);
        preArm = libres.find(i => i > preArm);
        if (preArm == null) preArm = libres.length ? libres[0] : null;
        refresh();
      }
    },
    'pre-drop'() {
      if (preArm != null && L.preseasonDrop && L.preseasonDrop(preArm)) { Sound.click(); refresh(); }
    },
    'pre-reseed'() {
      if (L.preseasonReseed && L.preseasonReseed()) { Sound.click(); refresh(); }
    },
    close: closeModal,
    'prev-week'() { const k = prevVisible(S().view); if (k < 0) return; Sound.click(); S().view = k; renderHeader(); announceView(); },
    'next-week'() { const k = nextVisible(S().view); if (k < 0) return; Sound.click(); S().view = k; renderHeader(); announceView(); },
    save() {
      /* El dibujo de la pizarra es progreso como cualquier otro: se vuelca
         antes de grabar para que «Grabar liga» capture la última edición
         aunque el vigilante no haya llegado a verla. La grabación es
         multihueco estilo PCF: el diálogo de saveui elige el slot. */
      flushTacPro();
      if (PCF.saveui) PCF.saveui.open({ mode: 'grabar', onDone: r => {
        if (r && r.action === 'saved') toast(t('Partida «{name}» grabada en el hueco {n}', { name: r.name, n: r.n }), true);
      } });
    },
    'save-close'() {
      flushTacPro();
      if (PCF.saveui) PCF.saveui.open({ mode: 'grabar', onDone: r => {
        if (r && r.action === 'saved') { closeModal(); toast(t('Partida «{name}» grabada en el hueco {n}', { name: r.name, n: r.n }), true); }
      } });
    },
    'save-exit'() {
      flushTacPro();
      if (PCF.saveui) PCF.saveui.open({ mode: 'grabar', onDone: r => {
        if (r && r.action === 'saved') {
          closeModal();
          if (PCF.launcher && PCF.launcher.show) PCF.launcher.show();
          toast(t('Partida «{name}» grabada en el hueco {n}', { name: r.name, n: r.n }), true);
        }
      } });
    },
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
    reset() { L.reset(); closeModal(); closeScreen(true); renderAll(); toast(t('Nueva temporada {season} lista', { season: D.season })); tip(); },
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
      /* El futuro del mánager (factory F-13, spec directiva regla 4): con
         la temporada cerrada el banquillo se decide antes de viajar —
         sin firma el botón lleva a la mesa de ofertas; con oferta
         extranjera firmada, la rama de carrera arranca en el SeasonPack
         de esa liga conservando la memoria del mánager. */
      const decidido = L.boardDecided && L.boardDecided();
      if (!decidido && L.boardPending && L.boardPending()) { open('futuro'); return; }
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
        /* Los premios del año también cruzan al palmarés (F-15, regla
           4): las claves de interfaz se guardan en español crudo y las
           traduce el mismo tData del pintado. */
        awardsWon: L.awardUserHonours ? L.awardUserHonours() : [],
        /* El libro de operaciones del mánager (factory F-29b): la
           temporada cerrada se funde en career.signings — la memoria
           del historial de fichajes por país del mapa de Fichar. */
        signings: Array.isArray(s.signLog) ? s.signLog.slice() : [],
        /* PV-17 (INFO MANAGER): el cierre sella en la entrada del
           historial el equipo, el objetivo resuelto y las valoraciones
           finales de directivos y grada — las columnas de la tabla
           temporada a temporada del calco PCF5. */
        club: L.team(U).name, clubId: U,
        obj: L.boardStatus(),
        dir: Math.round(clamp((L.board().confidence || 0) / 10, 0, 10)),
        afi: Math.round(clamp(((L.pressFansMood().fans || 0.85) - 0.6) / 0.7 * 10, 0, 10)),
      };
      if (decidido && decidido.kind === 'foreign') {
        PCF.packboot.prepare({
          season: decidido.season, country: decidido.country, tier: decidido.tier,
          team: decidido.teamId,
          name: (PCF.DATA && (PCF.DATA.userManager || PCF.DATA.manager)) || '',
        }, { career: s.career || null, snap }).then(ok => {
          if (!ok) toast(t('No se pudo cerrar la temporada — inténtalo de nuevo.'));
        });
        return;
      }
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
        training: s.training || null,
        positionTraining: s.positionTraining || null,
        /* Las cesiones aceptadas en la ventana de verano (slice 16):
           claves estables + destino — el desvío del cedido fuera de la
           plantilla corre en packboot con esta lista. */
        loanOut: Array.isArray(s.loanOut) ? s.loanOut.slice() : null,
        /* El libro de récords del club (F2-6): tot/era/racha/log/panteón
           viajan en claves estables — packboot no traduce nada. Con
           cambio de club no se lleva (carryFx lo filtra): es del club. */
        records: s.records || null
      };
      PCF.packboot.continueSeason(L.state.squad, L.state.youthPlus, tablaFinal, snap, carry,
        decidido && decidido.kind === 'club' ? { switchTeam: decidido.teamId } : null).then(ok => {
        if (!ok) toast(t('No se pudo cerrar la temporada — inténtalo de nuevo.'));
      });
    },
    /* La firma en la mesa de ofertas (F-13): guarda la decisión — la
       transición la ejecuta al comenzar la temporada nueva. */
    'oferta-sign'(id) {
      const o = L.boardSign && L.boardSign(id);
      if (!o) { toast(t('Esa oferta ya no está sobre la mesa.'), false); return; }
      Sound.click();
      refresh();
    },
    sound() {
      SET.set('sfx', !SET.get('sfx'));
      if (SET.get('sfx')) Sound.click();
      refresh();
    },
    /* ---------- configuración del partido (F-39) ---------- */
    'mcfg-mode'(m) { L.matchCfgSet({ mode: m }); Sound.click(); refresh(); },
    'mcfg-speed'(k) { L.matchCfgSet({ speed: Number(k) }); Sound.click(); refresh(); },
    'mcfg-comments'() { const c = L.matchCfgSet({ comments: !L.matchCfg().comments }); Sound.click(); refresh(); },
    /* Armar una acción para la captura: un clic la activa, otro la
       desactiva; la tecla llega por el keydown en fase de captura. */
    'mcfg-key'(a) {
      mcfgArmed = mcfgArmed === a ? null : a;
      mcfgWarn = null;
      Sound.click();
      refresh();
    },
    'mcfg-keys-reset'() {
      L.matchCfgKeysReset();
      mcfgArmed = null; mcfgWarn = null;
      Sound.click();
      refresh();
    },
    /* Pestaña del modal de empleado (F4.1): la activación por clic y la
       del teclado comparten el mismo camino — la guarda de empTabGo
       rechaza las deshabilitadas aunque el markup cambiara. */
    'emp-tab'(k) { empTabGo(k, false); },
    /* Visor del árbol (F4.2): selección de nodo (toggle — repetir el clic
       lo deselecciona), zoom en pasos discretos y filtro de resaltado.
       Los tres conservan el scroll interno del viewport en el repintado. */
    'emp-tree-node'(nid) {
      empTreeSel = empTreeSel === nid ? null : nid;
      Sound.click();
      empTreeRepaint(1);
    },
    'emp-tree-zoom'(dir) { empTreeZoomStep(dir); },
    'emp-tree-filter'(f) {
      if (EMP_TREE_FILTER_KEYS.indexOf(f) < 0 || empTreeFilter === f) return;
      empTreeFilter = f;
      Sound.click();
      empTreeRepaint(1);
    },
    /* ---------- táctica simple: todo escribe el modelo vivo tactics.pro ---------- */
    'tac-phase'(k) { tacPhase = k; Sound.click(); refresh(); },
    'pro-plan'(i) {
      /* el plan activo es el dibujo que gobierna el partido — conmutarlo
         aquí es el mismo gesto que en la cabecera de la pizarra pro */
      const st = S().tactics, pro = st && st.pro;
      if (!pro || pro.v !== 1) return;
      pro.activeSlot = clamp(i, 0, 2);
      Sound.click(); refresh();
    },
    'pro-lane'(i) {
      /* carriles de ataque del plan activo — el mismo interruptor que el
         clic de carril de la pizarra, en versión simple */
      const st = S().tactics, pro = st && st.pro;
      if (!pro || pro.v !== 1) return;
      const ps = pro.slots[clamp(Number(pro.activeSlot) || 0, 0, 2)];
      if (!ps) return;
      if (!Array.isArray(ps.attackLanes) || ps.attackLanes.length !== 3) ps.attackLanes = [true, true, true];
      ps.attackLanes[i] = !ps.attackLanes[i];
      Sound.click(); refresh();
    },
    'pro-preset'(key) {
      /* tácticas predefinidas: el dibujo de fábrica del sistema más su
         altura de bloque y sus carriles — escribe el plan activo entero */
      const PRE = {
        equilibrado: { f: '4-4-2', px: 0.48, lanes: [true, true, true] },
        cerrojo: { f: '5-4-1', px: 0.28, lanes: [false, true, false] },
        contragolpe: { f: '4-4-2', px: 0.34, lanes: [true, false, true] },
        asedio: { f: '4-3-3', px: 0.68, lanes: [true, true, true] },
      };
      const pre = PRE[key];
      const st = S().tactics, pro = st && st.pro;
      if (!pre || !pro || pro.v !== 1) return;
      if (D.formations[pre.f]) L.setFormation(pre.f);
      const ps = pro.slots[clamp(Number(pro.activeSlot) || 0, 0, 2)];
      if (!ps) return;
      /* forzar el dibujo de fábrica aunque el sistema no cambie: aplicar
         una predefinida es adoptar su forma, no solo mover los mandos */
      const pos = L.proFactoryPositions(pre.f);
      if (pos) {
        ps.attackPos = pos.attackPos.map(p2 => ({ ...p2 }));
        ps.defensePos = pos.defensePos.map(p2 => ({ ...p2 }));
        ps.formation = pre.f;
      }
      ps.pressureLineX = pre.px;
      ps.attackLanes = pre.lanes.slice();
      Sound.click();
      toast(t('Táctica {nombre} aplicada al plan {plan}', { nombre: t(key[0].toUpperCase() + key.slice(1)), plan: 'ABC'[clamp(Number(pro.activeSlot) || 0, 0, 2)] }));
      refresh();
    },
    'pro-scheme-save'() {
      /* guardar el dibujo vivo como esquema nombrado — la instantánea
         completa del plan activo: sistema, posiciones de las dos fases,
         altura de bloque, carriles y flechas */
      const st = S().tactics, pro = st && st.pro;
      if (!pro || pro.v !== 1) return;
      if (!Array.isArray(pro.schemes)) pro.schemes = [];
      if (pro.schemes.length >= 8) { toast(t('Ocho esquemas guardados ya: borra alguno antes'), false); return; }
      const inp = document.querySelector('[data-scheme-name]');
      const name = ((inp && inp.value) || '').trim() || t('Esquema {n}', { n: pro.schemes.length + 1 });
      const idx = clamp(Number(pro.activeSlot) || 0, 0, 2);
      const ps = pro.slots[idx];
      if (!ps) return;
      pro.schemes.push({
        name: name.slice(0, 24),
        formation: ps.formation || S().formation,
        pressureLineX: clamp(Number(ps.pressureLineX) || 0.48, 0.24, 0.72),
        attackLanes: (Array.isArray(ps.attackLanes) ? ps.attackLanes : [true, true, true]).slice(0, 3),
        attackPos: JSON.parse(JSON.stringify(ps.attackPos || [])),
        defensePos: JSON.parse(JSON.stringify(ps.defensePos || [])),
        arrows: JSON.parse(JSON.stringify(ps.arrows || [])),
      });
      Sound.click();
      toast(t('Esquema «{name}» guardado', { name }));
      refresh();
    },
    'pro-scheme-apply'(i) {
      /* aplicar un esquema guardado: el sistema cambia por la vía canónica
         y después la instantánea pisa la geometría entera del plan activo */
      const st = S().tactics, pro = st && st.pro;
      if (!pro || pro.v !== 1 || !Array.isArray(pro.schemes)) return;
      const sc = pro.schemes[i];
      if (!sc) return;
      if (sc.formation && D.formations[sc.formation]) L.setFormation(sc.formation);
      const ps = pro.slots[clamp(Number(pro.activeSlot) || 0, 0, 2)];
      if (!ps) return;
      ps.formation = sc.formation || ps.formation;
      if (Array.isArray(sc.attackPos) && sc.attackPos.length >= 11) ps.attackPos = JSON.parse(JSON.stringify(sc.attackPos));
      if (Array.isArray(sc.defensePos) && sc.defensePos.length >= 11) ps.defensePos = JSON.parse(JSON.stringify(sc.defensePos));
      ps.pressureLineX = clamp(Number(sc.pressureLineX) || 0.48, 0.24, 0.72);
      ps.attackLanes = (Array.isArray(sc.attackLanes) && sc.attackLanes.length === 3 ? sc.attackLanes : [true, true, true]).slice();
      ps.arrows = JSON.parse(JSON.stringify(Array.isArray(sc.arrows) ? sc.arrows : []));
      Sound.click();
      toast(t('Esquema «{name}» al mando del plan {plan}', { name: sc.name, plan: 'ABC'[clamp(Number(pro.activeSlot) || 0, 0, 2)] }));
      refresh();
    },
    'pro-scheme-del'(i) {
      const st = S().tactics, pro = st && st.pro;
      if (!pro || !Array.isArray(pro.schemes) || !pro.schemes[i]) return;
      pro.schemes.splice(i, 1);
      Sound.click(); refresh();
    },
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
    kickoff() { runMatch('cronica'); },
    quick() { runMatch('quick'); },
    viz() { runMatch('viz'); },
    interactive() { runMatch('interactive'); },
    'viz-pause'(arg, el) {
      if (!vizCtl) return;
      const paused = vizCtl.toggle();
      Sound.click();
      if (el) el.textContent = t(paused ? 'Reanudar' : 'Pausa');
    },
    'viz-speed'(k, el) {
      if (!vizCtl) return;
      vizCtl.setSpeed(k);
      Sound.click();
      $$('[data-action="viz-speed"]').forEach(b => b.classList.toggle('is-on', b === el));
    },
    'viz-next'() { if (vizCtl) { Sound.click(); vizCtl.jumpNext(); } },
    'viz-log'() {
      const log = $('#match-log');
      if (!log) return;
      Sound.click();
      log.hidden = !log.hidden;
    },
    /* ---------- cambios en vivo (F-22): solo en pausa, dentro del .mviz ---------- */
    'viz-changes'() {
      const panel = $('.mviz__panel');
      if (!panel || !vizCtl) return;
      Sound.click();
      const opening = panel.hidden;
      panel.hidden = !opening;
      if (opening) {
        if (!vizCtl.state().paused) {
          vizCtl.pause();
          const pb = $('[data-action="viz-pause"]');
          if (pb) pb.textContent = t('Reanudar');
        }
        paintVizPanel();
      }
    },
    'viz-plan'(k) {
      if (!vizCtl || !L.liveMatch() || !vizCtl.state().paused) return;
      const m = vizCtl.state().min;
      if (L.livePlan(Number(k), m)) {
        Sound.click();
        vizCtl.fork(m);
        paintVizPanel();
      }
    },
    'viz-out'(i) {
      if (!vizCtl) return;
      vizSubOut = vizSubOut === Number(i) ? null : Number(i);
      Sound.click();
      paintVizPanel();
    },
    'viz-in'(id) {
      if (!vizCtl || vizSubOut == null || !L.liveMatch() || !vizCtl.state().paused) return;
      const m = vizCtl.state().min;
      const outId = S().xi[vizSubOut];
      const r = L.liveSub(vizSubOut, id, m);
      if (r === true) {
        const inn = L.player(id);
        vizCtl.fork(m);
        vizCtl.subDot(outId, inn ? { id: inn.id, name: inn.short, pos: inn.pos, num: inn.num, form: inn.form, qid: /Q\d+/.exec(String(inn.id || ''))?.[0] || inn.qid || null, params: inn.params ? { ...inn.params } : null } : null);
        /* La narración del cambio entra ya en la crónica aunque el partido
           siga en pausa. */
        vizCtl.addEvents(L.liveFeed(m));
        vizSubOut = null;
        Sound.click();
        paintVizPanel();
      } else {
        toast(r === 'tope' ? t('Ya hiciste los {n} cambios', { n: L.liveMaxSubs })
          : r === 'reingreso' ? t('El jugador que salió no puede volver')
          : r === 'expulsado' ? t('El expulsado no puede ser sustituido')
          : t('Cambio no disponible'), false);
      }
    },
    'res-week'(d) { resultsView += Number(d); Sound.click(); refresh(); },
    'cls-week'(d) { clasView += Number(d); Sound.click(); refresh(); },
    'cal-month'(d) { calView += Number(d); Sound.click(); refresh(); },
    'riv-view'(d) { rivView = rivView === d ? 'info' : d; Sound.click(); refresh(); },
    'ofr-scope'(d) { ofrScope = d === 'europa' ? 'europa' : 'pais'; ofrPool = ''; ofrClub = ''; ofrCountry = ''; Sound.click(); refresh(); },
    'ofr-pool'(d) { ofrPool = String(d); ofrClub = ''; Sound.click(); refresh(); },
    'ofr-club'(d) { ofrClub = ofrClub === String(d) ? '' : String(d); Sound.click(); refresh(); },
    'mgr-pick'(d) { mgrSel = d === 'total' ? 'total' : Number(d); Sound.click(); refresh(); },
    /* Goleadores (PV-18): COMPARA arma un hueco (otro clic lo desarma),
       gol-pick coloca en él al jugador de la fila pinchada y gol-clear
       vacía un hueco lleno — la mecánica del spec del CD. */
    'gol-arm'(d) { const i = Number(d); golArm = golArm === i ? null : i; Sound.click(); refresh(); },
    'gol-pick'(d) {
      if (golArm == null) { Sound.click(); return; }
      const s = S();
      if (!(s.pstats || {})[d]) return;
      /* el mismo jugador no puede ocupar dos huecos */
      const old = golSlots.indexOf(d);
      if (old >= 0 && old !== golArm) golSlots[old] = null;
      golSlots[golArm] = d; golArm = null; Sound.click(); refresh();
    },
    'gol-clear'(d) { golSlots[Number(d)] = null; Sound.click(); refresh(); },
    /* Competición (PV-19): el selector ◀▶ de ronda por copa —
       `arg = "comp:dir"`; cmpSel recuerda la ronda hojeada de cada
       competición mientras dure la vista. */
    'cmp-round'(d) {
      const [cid, dir] = String(d).split(':');
      const nR = (L.COMPS[cid] && L.COMPS[cid].rounds.length) || 0;
      if (nR) cmpSel[cid] = clamp((cmpSel[cid] ?? 0) + Number(dir), 0, nR - 1);
      Sound.click(); refresh();
    },
    'news-scope'(d) { newsScope = d; Sound.click(); refresh(); },
    'news-sec'(d) { newsSec = d; Sound.click(); refresh(); },
    'news-sem'(d) { newsSem = d; Sound.click(); refresh(); },
    'caja-view'(d) { cajaView = ['ambos', 'ing', 'gas'].includes(d) ? d : 'ambos'; Sound.click(); refresh(); },
    'caja-periodo'(d) { cajaPeriodo = d === 'temporada' ? 'temporada' : 'semana'; Sound.click(); refresh(); },
    'caja-sem'(d) { const ev = L.eventAt ? L.eventAt(S().ev) : null; cajaSem = (cajaSem ?? (((ev && ev.week) ?? (S().results || []).length) + 1)) + Number(d); Sound.click(); refresh(); },
    'view-week'(j) { S().view = Number(j); closeModal(); closeScreen(); announceView(); },
    sign(id) {
      const res = L.sign(id);
      if (res === true) { Sound.save(); toast(t('¡Fichaje cerrado!')); }
      else if (res === 'refused') {
        const tr = (D.transfers || []).find(x => x.id === id);
        Sound.click();
        toast(t('{name} no quiere fichar por el {u}: prefiere seguir en el {club}.', { name: tr ? tr.name : '', u: L.team(U).name, club: tr ? tr.club : '' }), false);
      }
      refresh(); renderAll();
    },
    promote(id) {
      const y = (D.youth || []).find(x => x.id === id);
      if (L.promote(id)) { Sound.save(); toast(t('{name} ya es jugador del primer equipo', { name: y ? y.name : '' })); }
      refresh(); renderAll();
    },
    'renew-preview'(id, el) {
      const box = el && el.closest('.renew') ? el.closest('.renew').querySelector('[data-renewbox]') : null;
      if (!box) return;
      box.hidden = false;
      el.hidden = true;
      Sound.click();
    },
    'renew-cancel'(id, el) {
      const wrap = el && el.closest('.renew');
      const box = wrap ? wrap.querySelector('[data-renewbox]') : null;
      const opener = wrap ? wrap.querySelector('[data-action="renew-preview"]') : null;
      if (box) box.hidden = true;
      if (opener) opener.hidden = false;
      Sound.click();
    },
    'renew-confirm'(id) {
      const p = L.player(id);
      /* F2-4: el rol prometido sale del select de la oferta — la palabra
         dada rebaja la ficha y queda escrita en el jugador. */
      const sel = document.querySelector('select[data-renewprom]');
      const promRol = sel && sel.value ? sel.value : null;
      const res = L.renewPlayer(id, promRol);
      if (res === true && p) {
        Sound.save();
        toast(t('{name} renueva su contrato con el club hasta {y}.', { name: p.name, y: p.contractEnd }));
      } else if (res === 'refused' && p) {
        Sound.click();
        const vcfg = (window.STAFFDEF && STAFFDEF.VESTUARIO) || {};
        const sinConfianza = L.trustOf && L.trustOf(p) < (vcfg.trustRenew || 35);
        toast(t(sinConfianza
          ? '{name} no quiere renovar: ya no confía en el proyecto.'
          : '{name} no quiere renovar: se marchará libre al terminar contrato.', { name: p.name }), false);
      } else {
        toast(t('No se pudo renovar el contrato'), false);
      }
      refresh(); renderAll();
    },
    /* F2-4 — el brazalete va y viene desde la ficha: nombrar hasta el
       tercer capitán, quitar sin coste, el tope se narra honesto. */
    'captain-toggle'(id) {
      const r = L.captainToggle ? L.captainToggle(id) : false;
      const p = L.player(id);
      if (r === 'on') { Sound.click(); toast(t('{name} recibe el brazalete.', { name: p ? p.name : '' })); }
      else if (r === 'off') { Sound.click(); toast(t('{name} entrega el brazalete.', { name: p ? p.name : '' })); }
      else if (r === 'tope') { Sound.click(); toast(t('Ya hay {n} capitanes: quita uno antes de nombrar otro.', { n: ((window.STAFFDEF || {}).VESTUARIO || {}).capMax || 3 }), false); }
      else { toast(t('Ese jugador ya no está en la plantilla.'), false); }
      refresh(); renderAll();
    },
    /* Confirmaciones previas de la prueba 13 del doc 12 (F2 — salda la
       deuda documentada en F1.5: el despido se consumía en un clic sin
       superficie honesta donde anunciar lo que se pierde). El patrón es
       el armado de doble activación que F1.3 usa en «Cancelar
       investigación» — primer clic arma, segundo confirma, se desarma al
       salir — extendido con el panel de la verdad dentro de la propia
       tarjeta: el despido es irreversible y el texto de un botón no basta
       para explicar coste, efectos que se pierden e investigación que
       muere. La familia fire/renew/hire se desarma cruzada: solo una
       decisión de personal puede estar armada a la vez. El armado muere
       con cualquier re-render, como el de cancelar investigación. */
    'renew-staff'(id, el) {
      if (el && !el.classList.contains('is-armed')) {
        empArmExplain(el, empRenewExplainHtml(id), t('Confirmar renovación'));
        Sound.click();
        return;
      }
      if (L.renewStaff(id)) Sound.save(); refresh(); renderAll();
    },
    'toggle-norenew-staff'(id) { if (L.toggleStaffNoRenew(id) !== null) Sound.click(); refresh(); renderAll(); },
    /* F2-3 — intocable: marca reversible que corta las llamadas de
       fuera (la pesca no llega mientras dure). Toggle directo, sin
       confirmación: no destruye nada. */
    'emp-untouchable'(id) {
      const on = L.staffToggleUntouchable ? L.staffToggleUntouchable(id) : null;
      if (on === null) return;
      Sound.click();
      toast(t(on ? 'Declarado intocable: ninguna oferta de fuera le llegará.' : 'Intocable retirado: vuelve a ser elegible para ofertas.'));
      refresh(); renderAll();
    },
    /* F2-3 — contraoferta en la ventana de aviso: iguala la oferta que
       le tentó y la lealtad vuelve a tirar (una sola vez — retainTried
       lo marca; el botón se desactiva solo). */
    'emp-retain'(id) {
      const r = L.staffRetain ? L.staffRetain(id) : false;
      Sound.click();
      toast(t(r === 'retenido' ? 'Aceptó la contraoferta: se queda.'
        : r === 'marcha' ? 'No bastó: su marcha sigue en pie.'
        : 'No hay marcha anunciada que frenar.'), r !== 'retenido');
      refresh(); renderAll();
    },
    /* Despedir ya no se arma en dos clics: el modal bloqueante
       askAppConfirm muestra la misma verdad (indemnización, efectos que
       se pierden, investigación que muere) y exige la confirmación
       explícita antes de ejecutar. */
    'fire-staff'(id) {
      const emp = S().staff2 && S().staff2[id];
      if (!emp) return;
      askAppConfirm(t('¿Despedir a {name}?', { name: emp.name }), empFireExplainHtml(id), t('Despedir'), () => {
        if (L.fireStaff(id)) Sound.save();
        refresh(); renderAll();
      });
    },
    'hire-staff'(arg, el) {
      const [role, idx] = arg.split(':');
      if (el && !el.classList.contains('is-armed')) {
        empArmExplain(el, empHireExplainHtml(role, +idx), t('Confirmar fichaje'));
        Sound.click();
        return;
      }
      if (L.hireStaff(role, +idx)) {
        Sound.save();
        /* la bolsa del puesto queda consumida al fichar: el submodal se
           cierra solo y la rejilla ya muestra al profesional en su
           puesto — quedarse en la bolsa vacía sería mentir el estado. */
        if (current === 'contratar') closeModal();
      }
      refresh(); renderAll();
    },
    /* F4.4: conmutación Tarjetas|Comparación dentro de la bolsa — estado
       de vista efímero que repinta el mismo submodal (refresh vuelve a
       invocar SECTIONS.contratar con el mismo puesto). */
    'emp-cmpmode'(arg) {
      contratarCmp = arg === 'cmp';
      Sound.click();
      refresh();
    },
    /* selección de candidato en la bolsa (panel lateral de la maqueta) */
    'emp-hire-sel'(arg) {
      empHireSel = +arg || 0;
      Sound.click();
      refresh();
    },
    /* «Confirmar contratación» del panel lateral: dispara el FICHAR del
       candidato seleccionado (mismo armado explicado de siempre) */
    'emp-hire-side'(arg) {
      const b = document.querySelector(`#modal-body .empcand [data-action="hire-staff"][data-arg="${arg}:${empHireSel}"]`);
      if (b) b.click();
    },
    /* CONTRATAR de la barra inferior: abre la bolsa de la primera vacante
       en el orden de la rejilla (adaptación documentada — la acción más
       útil: un clic menos que buscar la tarjeta). */
    'emp-firstvacancy'() {
      const s = S();
      const first = empGridSlots().find(rid => !(window.STAFF && s.staff2 && s.staff2[rid]));
      if (first) { Sound.click(); open('contratar', first); }
    },
    /* Investigación en el árbol de aprendizajes (F1.3): iniciar es directo
       (la cuota semanal se cobra sola en la semana de la liga); cancelar
       pregunta con el modal solo cuando hay algo que perder. */
    'start-research'(arg) {
      const i = arg.indexOf(':');
      if (L.startResearch(arg.slice(0, i), arg.slice(i + 1))) Sound.save();
      refresh(); renderAll();
    },
    /* Cancelar la investigación: el modal bloqueante solo pregunta
       cuando hay algo que perder — progreso real (semanas cursadas) o
       dinero invertido; una investigación recién arrancada sin coste aún
       se cancela directo, sin preguntar de más. */
    'cancel-research'(arg) {
      const emp = S().staff2 && S().staff2[arg];
      const r = emp && emp.research;
      const done = () => { if (L.cancelResearch(arg)) Sound.save(); refresh(); renderAll(); };
      if (!r || !(r.paid > 0 || r.leftWeeks < r.totalWeeks)) { done(); return; }
      const nname = window.STAFFTREE && STAFFTREE.nodes[r.nodeId] ? t(STAFFTREE.nodes[r.nodeId].name) : '';
      askAppConfirm(t('¿Cancelar la investigación?'),
        `<div class="empcf__row"><span>«${esc(nname)}»</span><b>${t('semana {x} de {y}', { x: r.totalWeeks - r.leftWeeks + 1, y: r.totalWeeks })}</b></div>
         <div class="empcf__row empcf__row--warn"><span>${r.paid > 0
           ? t('Se pierden los {n} invertidos — no hay reembolso.', { n: mMoney1(r.paid) })
           : t('Se pierde el progreso acumulado.')}</span></div>`,
        t('Cancelar investigación'), done);
    },
    build(id) { if (L.buyUpgrade(id)) { Sound.save(); toast(t('Obras adjudicadas')); } refresh(); renderAll(); },
    /* PV-16 — los botones OBRAS/REMODELAR del calco solo desplazan la
       zona del panel que ya está en pantalla (en PCF5 eran dos vistas
       del mismo recinto; aquí conviven en una). */
    'est-anchor'(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ block: 'nearest' }); Sound.click(); },
    /* El pago a plazos de la obra (F-14): solo aparece cuando el
       financiero medio/alto lo habilita — dentro, buyUpgrade decide si
       aplica de verdad. */
    'build-terms'(id) { if (L.buyUpgrade(id, { terms: true })) { Sound.save(); toast(t('Obras adjudicadas a plazos')); } refresh(); renderAll(); },
    bonus(b) { S().bonus = Number(b); Sound.click(); refresh(); },
    /* PV-14 — los campos de prima del calco JUNTA: los ◀▶ mueven el
       valor pendiente del campo y el ok lo firma en el estado real. */
    'prima-step'(d) { juntaPrima = clamp((juntaPrima == null ? S().bonus : juntaPrima) + Number(d), 0, 3); Sound.click(); refresh(); },
    'prima-ok'() { const s = S(); if (juntaPrima != null) s.bonus = juntaPrima; Sound.click(); refresh(); },
    'primaobj-step'(d) { juntaPrimaObj = clamp((juntaPrimaObj == null ? (S().bonusObj || 0) : juntaPrimaObj) + Number(d), 0, 3); Sound.click(); refresh(); },
    'primaobj-ok'() { const s = S(); if (juntaPrimaObj != null) s.bonusObj = juntaPrimaObj; Sound.click(); refresh(); },
    /* El checkbox rosa de CRÉDITOS marca la fila sobre la que actúa
       el botón amortizar — un solo crédito a la vez, como en PCF5. */
    'junta-cred'(id) { juntaCred = juntaCred === id ? null : id; Sound.click(); refresh(); },
    /* El toggle de la cesión (slice 16): aceptar, deshacer o chocar con
       la negativa del jugador — la gramática viva decide dentro de
       loanToggle y el toast narra lo que pasó de verdad. */
    'loan-toggle'(id) {
      const r = L.loanToggle ? L.loanToggle(id) : false;
      if (r === 'refused') toast(t('No quiere salir cedido: prefiere quedarse a pelear por un puesto.'));
      Sound.click();
      refresh();
    },
    /* Pestañas del mercado (F-05): Entradas/Salidas — estado de vista
       efímero que repinta la misma vista (patrón optionsTab). F-27b: la
       pantalla madre sigue a la pestaña — quien aterriza en Salidas por
       un aviso del feed puede pasar a Fichajes sin salir del mercado
       (salidas() fija la pestaña al renderizar: sin este sync volvería
       a caer en Salidas). */
    'fichar-tab'(k) {
      ficharTab = String(k) === 'salidas' ? 'salidas' : 'entradas';
      /* la pantalla madre es la sección, no la pestaña: entradas → fichar */
      const dest = ficharTab === 'salidas' ? 'salidas' : 'fichar';
      if (screenName === 'fichar' || screenName === 'salidas') screenName = dest;
      if (current === 'fichar' || current === 'salidas') current = dest;
      Sound.click();
      refresh();
    },
    /* F-19 · filtro por origen del mercado: el panel se pliega, las
       lentes solo mueven el zoom del mapa vivo (sin repintar el modal —
       el patrón swapSide de la Base de datos) y país/club repintan la
       lista ya acotada. */
    'fichar-map-toggle'() { fmapOpen = !fmapOpen; Sound.click(); refresh(); },
    'fichar-sec'() { fmapOpen = !fmapOpen; Sound.click(); refresh(); },
    'fichar-map-region'(k) {
      fmapRegion = String(k) || 'mundo';
      Sound.click();
      document.querySelectorAll('#scr-body .fmap .ts-reg, #modal-body .fmap .ts-reg').forEach(b => b.classList.toggle('is-on', b.dataset.arg === fmapRegion));
      if (fmap) fmap.setRegion(fmapRegion);
    },
    'fichar-map-club'(c) { fmapClub = String(c || ''); Sound.click(); refresh(); },
    'fichar-map-clear'() { fmapCountry = ''; fmapClub = ''; Sound.click(); refresh(); },
    /* F-29: los dos modos del panel — Agenda (filtro+lectura del
       director) e Historial (operaciones por país). El país elegido
       sobrevive al cambio de modo: en historial filtra el libro, en
       agenda filtra el mercado. El filtro de club solo existe en agenda. */
    'fichar-map-mode'(m) {
      fmapMode = m === 'historial' ? 'historial' : 'agenda';
      if (fmapMode !== 'agenda') fmapClub = '';
      Sound.click(); refresh();
    },
    /* F-29a: el chip de la «Lectura por mercados» es un atajo — pulsar
       el mercado equivale a pulsar su país en el mapa. */
    'fichar-map-pick'(code) {
      fmapCountry = fmapCountry === String(code || '') ? '' : String(code || '');
      fmapClub = '';
      Sound.click(); refresh();
    },
    /* F2-1b — expedición de ojeo a la zona elegida del mapa: el
       especialista viaja con duración y el informe aterriza al
       terminar; el toast narra la respuesta honesta de la mesa
       (sin profesional que cubra la zona, cupo lleno, zona sin
       candidatos, viaje ya en marcha). */
    'fichar-exp'(code) {
      const z = String(code || '');
      const r = L.expeditionStart ? L.expeditionStart(z) : 'sin-ojeador';
      if (r && r.ok) { Sound.click(); toast(t('Expedición enviada a {z}: el informe llega en {n} semanas.', { z: fmapName(z), n: r.dur })); }
      else if (r === 'ya') { Sound.click(); toast(t('Ya hay una expedición trabajando ese país.'), false); }
      else if (r === 'tope') { Sound.click(); toast(t('La mesa de expediciones está llena ({n} viajes en curso).', { n: L.expeditionCap ? L.expeditionCap() : 0 }), false); }
      else if (r === 'vacia') { Sound.click(); toast(t('No hay jugadores que ojear en ese país.'), false); }
      else {
        Sound.click();
        toast(t(L.expeditionNeed && L.expeditionNeed(z) === 'internacional'
          ? 'Esa expedición necesita el ojeador internacional: el puesto está vacante.'
          : 'Esa expedición necesita un ojeador nacional o juvenil contratado.'), false);
      }
      refresh();
    },
    'fichar-exp-stop'(code) {
      if (L.expeditionCancel && L.expeditionCancel(String(code || ''))) {
        Sound.click(); toast(t('Expedición retirada.'));
      }
      refresh();
    },
    /* F2-2 — la firma en la bandeja: ejecuta la opción elegida y narra
       el resultado honesto (venta cerrada, jugador que no quiso salir,
       alta forzada pendiente de juicio, plan en marcha, desplante que
       la junta apunta, asunto que ya se resolvió sin firma). */
    'dil-pick'(arg) {
      const a = String(arg || ''), i = a.lastIndexOf(':');
      const r = L.dilemmaDecide ? L.dilemmaDecide(a.slice(0, i), a.slice(i + 1)) : 'no-existe';
      const TXT = {
        forzado: 'Alta forzada firmada: el próximo partido será el juicio del médico.',
        prudencia: 'Prudencia: el alta llegará por su cauce, sin riesgos.',
        alta: 'Ya está sano: el alta llegó antes que tu firma.',
        vendida: 'Venta cerrada: el dinero ya está en caja.',
        refused: 'El jugador no quiso marcharse.',
        muerta: 'El asunto ya se había resuelto sin tu firma.',
        rechazada: 'Oferta rechazada: la perla se queda y lo sabe.',
        espera: 'Esperas: la oferta sigue su curso sobre la mesa.',
        listado: 'Orden firmada: el jugador sale a la venta.',
        austeridad: 'Plan de austeridad en marcha: la plantilla aprieta los dientes.',
        aguantado: 'Aguantas: la junta apunta la advertencia sin respuesta.',
        subida: 'Renovado con la mejora pedida: la nómina sube, la firma también.',
        acepta: 'Aceptó la renovación estándar: la demanda quedó en conversación.',
        'marcha-anuncia': 'Anuncia que no renovará: se marchará libre en verano.',
        prometida: 'Palabra dada: la revisión corre plazo — que no caiga.',
        retenido: 'La contraoferta bastó: rechaza la llamada y se queda.',
        'se-marcha': 'Su marcha está anunciada: la ventana de retención corre en su ficha.',
        liberado: 'Le dejaste marchar: la rescisión ya está cobrada.',
        mediado: 'La mediación sentó: el vestuario respira.',
        alineado: 'El vestuario se alineó: la tensión cae por su peso.',
        sancionado: 'Sanción aplicada: el asunto se cierra y la cicatriz queda.',
        ignorado: 'Miras para otro lado: el foco seguirá pudriéndose.',
        estalla: 'Estalló en el vestuario: nadie lo atajó a tiempo.',
        'convocada-confiado': 'Comparecencia confiada firmada: el vestuario sale reforzado.',
        'convocada-prudente': 'Perfil bajo firmado: sin titulares que pagar.',
        'convocada-provocador': 'Reto lanzado: el vestuario se enciende y la prensa frota las manos.',
        'sin-delegado': 'No hay gabinete de comunicación que gestione la comparecencia.',
        cerrado: 'Ese dilema ya estaba cerrado.',
        'no-existe': 'Ese asunto ya no está sobre la mesa.'
      };
      Sound.click();
      toast(t(TXT[r] || 'Hecho.'), ['refused', 'muerta', 'cerrado', 'no-existe', 'desconocido'].includes(r));
      refresh(); renderAll();
    },
    /* F2-1a — encargo de informe a la red sobre una entrada de la agenda:
       el foco multiplica su investigación (scoutRate ×focusMul); el toast
       narra la respuesta honesta de la mesa (sin red que llegue a ese
       mercado, cupo lleno, informe ya completo…). */
    'tr-scout'(id) {
      const r = L.scoutFocusToggle ? L.scoutFocusToggle(id) : false;
      const tr = (D.transfers || []).find(x => x.id === id);
      const nm = tr ? tr.name : '';
      if (r === true) { Sound.click(); toast(t('Informe encargado: la red sigue a {name} de cerca.', { name: nm })); }
      else if (r === 'drop') { Sound.click(); toast(t('Se cancela el seguimiento de {name}.', { name: nm })); }
      else if (r === 'informe') { Sound.click(); toast(t('El informe de {name} ya está completo.', { name: nm })); }
      else if (r === 'tope') { Sound.click(); toast(t('La mesa de ojeo está llena ({n} informes en curso).', { n: L.scoutFocusCap ? L.scoutFocusCap() : 0 }), false); }
      else { Sound.click(); toast(t('No hay red de ojeadores que llegue a ese mercado.'), false); }
      refresh();
    },
    /* Marcar transferible desde la ficha (F-05): captura el precio
       orientativo sugerido por el secretario y lo anuncia con toast. */
    'transfer-list'(id) {
      if (L.transferList && L.transferList(id)) {
        const p = L.player(id);
        Sound.save();
        toast(t('{name} sale a la venta: las ofertas llegarán a Salidas.', { name: p ? p.name : '' }));
      }
      refresh(); renderAll();
    },
    'transfer-unlist'(id) {
      if (L.transferUnlist && L.transferUnlist(id)) Sound.click();
      refresh(); renderAll();
    },
    /* Decidir la oferta entrante (F-05): el motor cobra, saca al jugador
       y narra la noticia; el toast cuenta lo que pasó de verdad —
       incluida la negativa del futbolista. */
    'sale-accept'(id) {
      /* F-28 §13: la recompra a tu favor pactada en la mesa viaja en
         la aceptación directa — el motor la registra sobre el importe
         final del traspaso. */
      const bbSel = document.querySelector(`select[data-salebuyback="${CSS.escape(String(id))}"]`);
      const r = L.transferAccept ? L.transferAccept(id, { buyBack: bbSel ? bbSel.value === '1' : false }) : false;
      if (r === true) { Sound.save(); toast(t('¡Traspaso cerrado!')); }
      else if (r === 'refused') { Sound.click(); toast(t('El jugador no quiere marcharse a ese club.'), false); }
      else { Sound.click(); toast(t('La oferta ya no está disponible.'), false); }
      refresh(); renderAll();
    },
    'sale-reject'(id) {
      if (L.transferReject && L.transferReject(id)) Sound.click();
      refresh(); renderAll();
    },
    /* Ejecutar la recompra a favor (F-28 §13): el motor comprueba
       ventana, presupuesto y caja; el jugador vuelve del comprador. */
    'buyback-exec'(pid) {
      const r = L.buyBackExercise ? L.buyBackExercise(pid) : false;
      if (r === true) { Sound.save(); toast(t('Recompra ejecutada: el jugador vuelve a casa.')); }
      else { Sound.click(); toast(t('La recompra no se puede ejecutar ahora.'), false); }
      refresh(); renderAll();
    },
    /* La contraoferta del míster (F-06): pedir más por la misma oferta.
       El club acepta (venta a tu cifra), mejora una vez, o se retira si
       pasas de su techo — y el jugador habla antes de firmar. El toast
       narra lo que pasó de verdad leyendo la oferta tras la respuesta. */
    'sale-counter'(id) {
      const inp = document.querySelector(`input[data-counter="${CSS.escape(String(id))}"]`);
      const n = inp ? moneyIn(Number(inp.value)) : NaN;
      const bbSel = document.querySelector(`select[data-salebuyback="${CSS.escape(String(id))}"]`);
      const r = (isFinite(n) && n > 0 && L.transferCounter) ? L.transferCounter(id, n, { buyBack: bbSel ? bbSel.value === '1' : false }) : false;
      const oferta = (L.transferOffers ? L.transferOffers() : []).find(x => x.id === id);
      if (r === true) { Sound.save(); toast(t('¡Traspaso cerrado por {n}!', { n: mMoney(n) })); }
      else if (r === 'refused') { Sound.click(); toast(t('El jugador no quiere marcharse a ese club.'), false); }
      else if (r === 'improved') { Sound.click(); toast(t('El {club} sube a {n}: su última palabra.', { club: oferta ? oferta.clubName : '', n: mMoney(oferta ? oferta.amount : n) })); }
      else if (r === 'withdrawn') { Sound.click(); toast(t('El {club} se retira de la negociación.', { club: oferta ? oferta.clubName : '' }), false); }
      else { Sound.click(); toast(t('La oferta ya no está disponible.'), false); }
      refresh(); renderAll();
    },
    /* La puja del tramo 1 (F-07): cantidad + plazos + % futura venta en
       la unidad que VE el usuario (misma conversión moneyIn/moneyOut de
       la contraoferta). El toast narra la respuesta del club de verdad:
       aceptó y toca el contrato, contraofertó, se retiró o la mesa se
       rompió — o que la oferta sigue viajando sin director. */
    'neg-bid'(id) {
      const n0 = (L.negotiations ? L.negotiations() : []).find(x => x.id === id);
      const inp = document.querySelector('input[data-negbid]');
      const bid = inp ? moneyIn(Number(inp.value)) : NaN;
      const terms = Number((document.querySelector('[data-negterms]') || {}).value) || 1;
      const sellOn = Number((document.querySelector('[data-negsellon]') || {}).value) || 0;
      /* F-28 §11: la recompra ofrecida al vendedor rebaja su petición —
         misma vía de privilegio del director que el % de futura venta. */
      const buyBack = (document.querySelector('[data-negbuyback]') || {}).value === '1';
      const r = (isFinite(bid) && bid > 0 && L.negotiationOffer) ? L.negotiationOffer(id, bid, { terms, sellOn, buyBack }) : false;
      const n = n0 || (L.negotiations ? L.negotiations() : []).find(x => x.id === id);
      if (r === true) { Sound.save(); toast(t('El {club} acepta {n}: queda el contrato de {name}.', { club: n ? n.club : '', n: mMoney(bid), name: n ? n.name : '' })); }
      else if (r === 'counter') {
        const last = n && (n.log || []).filter(e => e.k === 'counter').pop();
        Sound.click();
        toast(t('El {club} contraoferta: pide {n}.', { club: n ? n.club : '', n: last ? `${last.params.n} ${unitM()}` : '' }));
      }
      else if (r === 'withdrawn') { Sound.click(); toast(t('El {club} se retira de la negociación.', { club: n ? n.club : '' }), false); }
      else if (r === 'closed') { Sound.click(); toast(t('Las negociaciones se rompen: sin acuerdo en el precio.'), false); }
      else if (r === 'waiting') { Sound.click(); toast(t('Oferta enviada: la respuesta llega la próxima jornada.')); }
      else { Sound.click(); toast(t('La oferta no es viable: revisa el presupuesto.'), false); }
      refresh(); renderAll();
    },
    /* El clausulazo comprador (F-07): salta el tramo de club — queda el
       contrato del jugador. */
    'neg-clause'(id) {
      const r = L.negotiationClause ? L.negotiationClause(id) : false;
      if (r === true) { Sound.save(); toast(t('Cláusula ejecutada: el club no puede negociar. Falta el contrato del jugador.')); }
      else { Sound.click(); toast(t('No puedes pagar la cláusula ahora mismo.'), false); }
      refresh(); renderAll();
    },
    /* El contrato del tramo 2 (F-07): ficha semanal y años — la
       gramática viva decide dentro de negotiationContract. */
    'neg-sign'(id) {
      const n = (L.negotiations ? L.negotiations() : []).find(x => x.id === id);
      const wIn = document.querySelector('input[data-negwage]');
      const wage = wIn ? moneyIn(Number(wIn.value)) : NaN;
      const years = Number((document.querySelector('[data-negyears]') || {}).value) || 3;
      /* F2-4: el rol prometido de la mesa pasa al tramo — rebaja la
         ficha de referencia y viaja con la firma. */
      const promRol = (document.querySelector('[data-negprom]') || {}).value || null;
      const r = (isFinite(wage) && wage > 0 && L.negotiationContract) ? L.negotiationContract(id, wage, years, promRol) : false;
      if (r === true) { Sound.save(); toast(t('¡Fichaje cerrado! {name} ya es del {u}.', { name: n ? n.name : '', u: L.team(U).name })); }
      else if (r === 'counter') { Sound.click(); toast(t('El representante pide más ficha: {n}.', { n: n && n.wageAsk ? mMoney(n.wageAsk) : '' })); }
      else if (r === 'refused') { Sound.click(); toast(t('{name} no acepta el contrato.', { name: n ? n.name : '' }), false); }
      else { Sound.click(); toast(t('La operación no se pudo cerrar.'), false); }
      refresh(); renderAll();
    },
    /* Abandonar la negociación (F-07): cierra la operación unas semanas;
       con el jugador ya en la mesa y sin director puede quemar el
       fichaje del todo. */
    'neg-walk'(id) {
      if (L.negotiationWalk && L.negotiationWalk(id)) { Sound.click(); toast(t('Abandonas la negociación.')); }
      refresh(); renderAll();
    },
    /* La banca del club (F-09): firmar el tramo del crédito entra a caja
       al instante; amortizar pregunta por modal con el capital pendiente
       y su penalización — la verdad antes de soltar el dinero. */
    'loan-take'(amount) {
      if (L.loanTake && L.loanTake(Number(amount))) { Sound.save(); toast(t('Crédito firmado: el dinero ya está en caja.')); }
      else { Sound.click(); toast(t('El banco no concede ese crédito ahora mismo.'), false); }
      refresh(); renderAll();
    },
    'loan-amortize'(id) {
      const p = L.loanPayoff ? L.loanPayoff(id) : null;
      if (!p) { refresh(); return; }
      askAppConfirm(t('Amortización anticipada'),
        `<div class="empcf__row"><span>${t('Capital pendiente')}</span><b>${mMoney(p.capital)}</b></div>
         <div class="empcf__row"><span>${t('Penalización por cancelación')}</span><b>${mMoney(p.penalty)}</b></div>
         <div class="empcf__row"><span>${t('Te ahorras el interés de las cuotas que no correrán.')}</span></div>`,
        t('Amortizar'), () => {
          if (L.loanAmortize(id)) { Sound.save(); toast(t('Crédito cancelado por anticipado.')); }
          else toast(t('No hay caja suficiente para amortizarlo.'), false);
          refresh(); renderAll();
        });
    },
    /* Inversión a plazo (F-09): la cantidad en la unidad visible (misma
       conversión moneyIn/moneyOut de la mesa de negociación) y el
       horizonte elegido; el rescate anticipado devuelve el capital sin
       rendimiento — también pregunta antes de romper el plazo. */
    'inv-make'(weeks) {
      const inp = document.querySelector('input[data-invamount]');
      const n = inp ? moneyIn(Number(inp.value)) : NaN;
      const r = (isFinite(n) && n > 0 && L.invMake) ? L.invMake(n, Number(weeks)) : false;
      if (r === true) { Sound.save(); toast(t('Inversión contratada: vence en {w} semanas.', { w: weeks })); }
      else { Sound.click(); toast(t('No se pudo abrir la inversión.'), false); }
      refresh(); renderAll();
    },
    'inv-cancel'(id) {
      askAppConfirm(t('Rescate anticipado'),
        `<div class="empcf__row"><span>${t('Recuperas el capital invertido, pero pierdes todo el rendimiento del plazo.')}</span></div>`,
        t('Rescatar'), () => {
          if (L.invCancel(id)) { Sound.save(); toast(t('Inversión rescatada: capital de vuelta, sin rendimiento.')); }
          refresh(); renderAll();
        });
    },
    /* Aceptar la cesión entrante (slice 17): el jugador habla primero —
       la gramática viva decide dentro de loanInAccept y el toast narra lo
       que pasó de verdad. Si entra, es un jugador más desde este momento. */
    'loanin-accept'(id) {
      const r = L.loanInAccept ? L.loanInAccept(id) : false;
      if (r === 'refused') toast(t('No quiere venir cedido: prefiere seguir peleando por un puesto en su club.'));
      else if (r === true) toast(t('Cedido incorporado a la plantilla.'));
      Sound.click();
      refresh();
    },
    /* Ejercer la opción de compra del cedido (slice 21): el fichaje de
       verano sin negociación — la gramática viva decide dentro de
       loanOptExercise y el toast narra lo que pasó de verdad. */
    'loanopt-exercise'(id) {
      const r = L.loanOptExercise ? L.loanOptExercise(id) : false;
      if (r === true) { Sound.save(); toast(t('Fichado en propiedad: se queda en el club.')); }
      else toast(t('No se puede ejercer la opción ahora mismo.'), false);
      refresh(); renderAll();
    },
    formation(f) {
      L.setFormation(f); selSlot = null; Sound.click(); refresh(); renderInfo();
    },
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
    'open-ficha'(id) { Sound.click(); open('ficha', id); },
    /* PV-11 — solapas de la ficha pjug e imprimir (botón del cromo PCF5). */
    'ficha-tab'(k) { fichaTab = String(k); Sound.click(); refresh(); },
    'ficha-sub'(k) { fichaSub = String(k); Sound.click(); refresh(); },
    'ficha-print'() { Sound.click(); window.print(); }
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
    root.style.setProperty('--manager-transition-duration', `${transitionMs()}ms`);
    root.style.setProperty('--manager-motion-duration', `${Math.max(70, Math.min(280, transitionMs() * .22))}ms`);
    /* la pizarra vive en el mismo documento: las custom properties del
       tema y las duraciones las hereda el shadow por sí solo */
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
    /* Notas de la ficha pjug (PV-11): se graban directas en localStorage
       sin repintar — el textarea conservaría el foco y el texto vivo. */
    if (k === 'fichanote') {
      try { localStorage.setItem(`pcf7-fichanote-${e.target.dataset.pid}`, e.target.value); } catch (err) { /* sin almacenamiento */ }
      return;
    }
    const v = Number(e.target.value);
    const s = S();
    const set = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
    if (k === 'ticket') {
      s.ticket = v;
      const g = L.gateEstimate();
      set('#out-ticket', fmtTicket(v));
      set('#out-att', fmt(g.attendance));
      set('#out-fill', t('{n}% del aforo', { n: Math.round(g.fill * 100) }));
      set('#out-income', `${mMoney(g.income)}`);
      const af = $('.aforo i');
      if (af) af.style.setProperty('--v', `${Math.round(g.fill * 100)}%`);
    }
    /* Precio de la presentación (F-18): mismo rango que la taquilla de
       liga, la estimación la refirma el financiero al moverlo. */
    if (k === 'presprice') {
      if (s.preseason) s.preseason.presPrice = v;
      set('#out-presprice', fmtTicket(v));
      const pg = L.preseasonGate ? L.preseasonGate() : null;
      if (pg) {
        set('#out-pregate', pg.band === 'top'
          ? t('El financiero estima ~{n} espectadores y {m} de taquilla.', { n: fmt(pg.lo), m: mMoney(pg.income) })
          : pg.band === 'mid'
            ? t('El financiero estima entre {a} y {b} espectadores.', { a: fmt(pg.lo), b: fmt(pg.hi) })
            : t('Sin un financiero al nivel, la asistencia de la presentación no se puede estimar.'));
      }
    }
    if (k === 'propx') {
      /* la presión simple ES la altura del bloque del plan activo — el
         mismo número que la línea arrastrable de la pizarra pro */
      const pro = (s.tactics || {}).pro;
      if (!pro || pro.v !== 1) return;
      const ps = pro.slots[clamp(Number(pro.activeSlot) || 0, 0, 2)];
      if (!ps) return;
      ps.pressureLineX = clamp(0.24 + (clamp(v, 0, 4) / 4) * 0.48, 0.24, 0.72);
      const PRESSN = ['Muy baja', 'Baja', 'Media ', 'Alta', 'Asfixiante'];
      set('#out-propx', t(PRESSN[clamp(v, 0, 4)]).trim());
    }
  }

  /* ---------------------------------------------------------------------
     ARRANQUE
  --------------------------------------------------------------------- */
  function init() {
    document.addEventListener('pointerdown', () => document.documentElement.classList.add('pointer-mode'), true);
    document.addEventListener('keydown', () => document.documentElement.classList.remove('pointer-mode'), true);
    /* Juego de escritorio, no web: el menú contextual del botón derecho no
       existe en la interfaz (los iframes llevan su propio bloqueo). */
    document.addEventListener('contextmenu', e => e.preventDefault());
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
      optionsTab(k) { open('opciones'); const el = $(`#modal-body [data-opc5="${k}"]`); if (el) el.scrollIntoView({ block: 'start' }); } });
    PCF.setup.mount({ t, esc, L, G, SET, Sound, transitionMs, renderAll, speak });
    if (PCF.saveui) PCF.saveui.mount({ t, esc, L, Sound });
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
      const mh = $('.menu__head-title'); if (mh) { mh.removeAttribute('data-i18n'); mh.textContent = `${D.leagueName} ${short}${D.promanager ? ' · Pro' : ''}`; }
      const mf = $('.modal__foot span'); if (mf) { mf.removeAttribute('data-i18n'); mf.textContent = `${L.team(U).name} · Temporada ${D.season}${L.team(U).stadium ? ' · ' + L.team(U).stadium : ''}`; }
    }
    if (PCF.world.consumeAutoEnter()) LA.hide(true);
    tip(loaded ? t('Partida cargada. ¡Bienvenido de nuevo, míster!') : defaultTip());

    document.addEventListener('click', e => {
      /* El popover del feed (F-03) se cierra al clicar fuera de él y de
         las tarjetas que lo abren — antes de cualquier acción delegada. */
      if (!e.target.closest('#feedpop') && !e.target.closest('[data-staff]')) closeFeedPop();
      const el = e.target.closest('[data-open],[data-action],[data-staff]');
      if (!el || el.disabled) return;
      if (el.dataset.staff) { Sound.click(); openFeedPop(el.dataset.staff, el); return; }
      if (el.dataset.open) {
        Sound.click();
        open(el.dataset.open, el.dataset.arg || null);
        return;
      }
      const fn = ACTIONS[el.dataset.action];
      if (fn) fn(el.dataset.arg, el);
    });

    /* la navegación desde la familia de alineación va por el hook directo
       window.PCFALI_NAVIGATE que instala mountAliPro — sin postMessage:
       ya no hay iframe. */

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
    /* PV-28 — el campo claro de la pretemporada enseña el nombre del
       escudo o la bandera bajo el cursor (el hueco amarillo del
       original). Cada render lo repone con el partido armado. */
    document.addEventListener('mouseover', e => {
      const el = e.target.closest && e.target.closest('[data-prv]');
      const f = document.querySelector('#scr-body [data-prvfield]');
      if (f && el) f.textContent = el.dataset.prv;
    });
    document.addEventListener('focusin', onPoint);

    /* Captura de la redefinición de teclas (F-39): en fase de captura,
       por delante del Escape global que cierra modales y pantallas.
       Solo vive mientras hay una acción armada en «Configuración del
       partido»: cualquier tecla queda asignada, Esc cancela y un
       conflicto se avisa sin pisar el enlace vigente. */
    document.addEventListener('keydown', e => {
      if (!mcfgArmed) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') { mcfgArmed = null; refresh(); return; }
      if (e.key === 'Control' || e.key === 'Shift' || e.key === 'Alt' || e.key === 'Meta') return;
      const r = L.matchCfgKey(mcfgArmed, e.code);
      if (r === 'ok') { mcfgWarn = null; Sound.click(); }
      else {
        mcfgWarn = typeof r === 'string' && r.startsWith('conflict:')
          ? { code: e.code, other: r.slice(9) } : { code: e.code, other: mcfgArmed };
        toast(t('«{k}» ya está asignada a {a}', { k: keyLabel(e.code), a: t(MCFG_ACT_LABEL[mcfgWarn.other] || mcfgWarn.other) }), false);
      }
      mcfgArmed = null;
      refresh();
    }, true);

    /* Zoom del visor del árbol con ctrl+rueda (F4.2): el gesto estándar
       de los visores de diagrama. Solo actúa sobre el viewport del
       árbol y va en modo no pasivo para impedir que la rueda con ctrl
       haga zoom de página o desplace el modal — sin ctrl la rueda es el
       scroll nativo del lienzo y no se toca. */
    document.addEventListener('wheel', e => {
      if (!e.ctrlKey) return;
      const vp = e.target && e.target.closest ? e.target.closest('.emptree__viewport') : null;
      if (!vp) return;
      e.preventDefault();
      empTreeZoomStep(e.deltaY < 0 ? 'in' : 'out');
    }, { passive: false });

    document.addEventListener('keydown', e => {
      const modalOpen = !$('#modal').hidden;
      /* El diálogo de confirmación del personal va por encima del modal:
         Esc cierra solo la pregunta, la ficha de debajo sigue abierta. */
      if (e.key === 'Escape' && feedPopRole) { e.preventDefault(); closeFeedPop(); return; }
      if (e.key === 'Escape' && document.querySelector('.appcf')) { e.preventDefault(); closeAppConfirm(); return; }
      if (e.key === 'Escape' && modalOpen) { e.preventDefault(); closeModal(); return; }
      /* Escape dentro de un host trasplantado (tacpro/alipro): el evento es
         composed y cruza el shadow, pero lo gestiona el propio shadow (sus
         modales y diálogos) — el padre no debe cerrar la pantalla por
         debajo. e.target llega retargeteado al host. */
      const escHost = e.target && e.target.closest ? e.target.closest('[data-tacpro],[data-alipro]') : null;
      if (e.key === 'Escape' && screenOpen() && !escHost) { e.preventDefault(); closeScreen(); return; }
      /* Navegación por teclado del tablist de la ficha de empleado (F4.1,
         patrón WAI-ARIA de activación automática): las flechas recorren
         las siete pestañas — desde F4.3 no hay deshabilitadas que saltar —,
         Home/End van a los extremos y la pestaña se activa al recibir el
         foco — no es improvisación añadida al modal, es el comportamiento
         que el rol tablist exige para ser accesible de verdad. */
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
        const tabEl = e.target && e.target.closest ? e.target.closest('.emp__tabs [role="tab"]') : null;
        if (tabEl) {
          e.preventDefault();
          const vivos = EMP_TABS.map(x => x[0]);
          let i = vivos.indexOf(empTab);
          if (e.key === 'Home') i = 0;
          else if (e.key === 'End') i = vivos.length - 1;
          else i = (i + (e.key === 'ArrowRight' ? 1 : -1) + vivos.length) % vivos.length;
          if (vivos[i] !== empTab) empTabGo(vivos[i], true);
          return;
        }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
