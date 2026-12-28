/* smoke-desk-feed.mjs — e2e del FEED DE AVISOS POR ROL (factory F-02,
   spec docs/factory/specs/paneles-desk.md).

   Verifica el modelo S.deskFeed y sus generadores end-to-end sobre el
   fixture canónico (Málaga CF, La Liga 2000/2001):

   1. API: estado S.deskFeed, exports feed/deskFeed/feedUnread/feedRead,
      cola por rol con {ev,key,params,urg,unread,act}.
   2. OFERTA: cada entrada de D.loanMarket genera aviso del director con
      acceso a Decisiones (si la bolsa llega vacía se reporta y se cubre
      con la vía quirúrgica de la API).
   3. VACANTE HONESTO: con el puesto borrado en staff2, feed() no genera
      — nadie informa de lo que nadie ve (restaurado después).
   4. LESIÓN: simulación sembrada hasta la primera baja — aviso del
      médico con el jugador exacto (params.p y act.arg) y acceso a
      lesionados; el alta médica genera su aviso de cierre.
   5. INVESTIGACIÓN: se arranca la investigación más barata/corta del
      staff y al completarse el aviso cae en la cola de SU rol con
      acceso a Empleados.
   6. UNREAD: feedUnread cuenta y feedRead limpia.
   7. PERSISTENCIA: grabarFixture → cargarFixture conserva las colas.

   Uso: node tools/visual/smoke-desk-feed.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';
import { rm } from 'node:fs/promises';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/desk-feed.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. API y estado ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  return {
    deskFeed: s.deskFeed && typeof s.deskFeed === 'object',
    feed: typeof L.feed === 'function',
    deskFeedFn: typeof L.deskFeed === 'function',
    feedUnread: typeof L.feedUnread === 'function',
    feedRead: typeof L.feedRead === 'function',
    staff2: Object.keys(s.staff2 || {}),
    loanMarket: (PCF.DATA.loanMarket || []).map(o => ({ id: o.id, name: o.name, from: o.fromName })),
    debutsMine: (PCF.DATA.offseason && PCF.DATA.offseason.debuts && PCF.DATA.offseason.debuts.mine || []).length,
  };
});
check(api.deskFeed, 'S.deskFeed no existe o no es objeto');
check(api.feed && api.deskFeedFn && api.feedUnread && api.feedRead, 'exports del feed incompletos (feed/deskFeed/feedUnread/feedRead)');
console.log('staff2:', api.staff2.join(', '));
console.log('loanMarket:', api.loanMarket.length ? api.loanMarket.map(o => `${o.name} (${o.from})`).join(' · ') : 'vacío');

/* ---------- 2. Ofertas de cesión → director ---------- */
const feedBoot = await page.evaluate(() => {
  const L = PCF.league;
  return {
    director: L.deskFeed('director').map(a => ({ key: a.key, urg: a.urg, open: a.act && a.act.open, arg: a.act && a.act.arg, unread: a.unread, p: a.params })),
    cantera: L.deskFeed('cantera').map(a => ({ key: a.key, open: a.act && a.act.open })),
  };
});
if (api.loanMarket.length) {
  const ofertas = feedBoot.director.filter(a => a.key === '{club} ofrece a {name} en cesión para esta temporada.');
  check(ofertas.length === api.loanMarket.length,
    `director: ${ofertas.length} avisos de cesión para ${api.loanMarket.length} ofertas`);
  check(ofertas.every(a => a.open === 'decisiones'), 'avisos de cesión sin acceso a Decisiones');
  check(ofertas.every(a => a.unread === true && a.urg === 'warn'), 'avisos de cesión sin unread/warn');
  const conNombre = ofertas.filter(a => a.p && a.p.club && a.p.name);
  check(conNombre.length === ofertas.length, 'avisos de cesión sin params club/name');
  console.log('  director @ boot:', feedBoot.director.length, 'avisos (', ofertas.length, 'ofertas de cesión)');
} else {
  console.log('  loanMarket vacío en este arranque — la vía de oferta queda cubierta por la API quirúrgica');
}
if (api.debutsMine) console.log('  cantera @ boot:', feedBoot.cantera.length, 'avisos (perlas del filial)');

/* ---------- 3. Vacante honesto + API quirúrgica ---------- */
const quirurgia = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const out = {};
  // empleado presente → genera
  L.feed('medico', 'SONDA—nunca llega a producción', {}, 'warn', { open: 'lesionados', arg: 'x' });
  out.conEmpleado = L.deskFeed('medico').length;
  L.feedRead('medico');
  out.unreadTrasRead = L.feedUnread('medico');
  // vacante → no genera (nadie informa de lo que nadie ve)
  const emp = s.staff2 && s.staff2.medico;
  if (s.staff2) delete s.staff2.medico;
  L.feed('medico', 'SONDA2—nunca llega a producción', {}, 'warn', null);
  out.vacante = L.deskFeed('medico').length;
  if (s.staff2 && emp) s.staff2.medico = emp; // restaurar
  // sig: dedup por firma
  L.feed('preparador', 'SONDA3—firma', {}, 'info', null, 'sonda-sig');
  L.feed('preparador', 'SONDA3—firma', {}, 'info', null, 'sonda-sig');
  out.sigos = L.deskFeed('preparador').filter(a => a.sig === 'sonda-sig').length;
  // tope de cola
  for (let i = 0; i < 20; i++) L.feed('cantera', 'SONDA4—relleno', { n: i }, 'info', null);
  out.tope = L.deskFeed('cantera').length;
  return out;
});
check(quirurgia.conEmpleado >= 1, 'feed() no generó con el médico en plantilla');
check(quirurgia.unreadTrasRead === 0, 'feedRead no limpió los no leídos');
check(quirurgia.vacante === quirurgia.conEmpleado, `vacante generó avisos (${quirurgia.vacante} vs ${quirurgia.conEmpleado})`);
check(quirurgia.sigos === 1, `sig duplicado: ${quirurgia.sigos} entradas`);
check(quirurgia.tope <= 8, `la cola superó el tope (${quirurgia.tope})`);
// limpiar sondas para que no contaminen la persistencia
await page.evaluate(() => {
  const s = PCF.league.state;
  ['medico', 'preparador', 'cantera'].forEach(r => {
    if (s.deskFeed && s.deskFeed[r]) s.deskFeed[r] = s.deskFeed[r].filter(a => String(a.key).indexOf('SONDA') !== 0);
  });
});

/* ---------- 4. Lesión → médico · alta médica ---------- */
const lesion = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, real = Math.random;
  Math.random = mulberry32(seed);
  const fuera = [];
  let lesionado = null, evLesion = -1, eventos = 0;
  try {
    while (eventos < 20 && !lesionado) {
      if (!L.playNext()) break;
      eventos++;
      const inj = (L.state.squad || []).find(p => p.injured > 0);
      if (inj) { lesionado = { id: inj.id, name: inj.name, weeks: inj.injured }; evLesion = L.state.ev; }
    }
  } finally { Math.random = real; }
  const med = L.deskFeed('medico');
  return { lesionado, evLesion, eventos,
    medFeed: med.map(a => ({ key: a.key, p: a.params && a.params.p, n: a.params && a.params.n, urg: a.urg, open: a.act && a.act.open, arg: a.act && a.act.arg })),
    financiero: L.deskFeed('financiero').length,
    preparador: L.deskFeed('preparador').length,
    segundo: L.deskFeed('segundo').length };
}, [PRNG_SRC, SEED]);
console.log('  lesión:', JSON.stringify(lesion.lesionado), 'tras', lesion.eventos, 'eventos');
console.log('  medico feed:', JSON.stringify(lesion.medFeed));
check(!!lesion.lesionado, `ninguna lesión en ${lesion.eventos} eventos (seed ${SEED})`);
if (lesion.lesionado) {
  const av = lesion.medFeed.find(a => a.arg === lesion.lesionado.id && a.key.indexOf('lesionado') >= 0);
  check(!!av, `médico: sin aviso de la lesión de ${lesion.lesionado.name}`);
  if (av) {
    check(av.p === lesion.lesionado.name, `aviso de lesión con params.p "${av.p}" ≠ "${lesion.lesionado.name}"`);
    check(av.open === 'lesionados', `aviso de lesión sin acceso a lesionados (${av.open})`);
    check(['warn', 'urgent'].includes(av.urg), `urgencia inesperada: ${av.urg}`);
  }
}

/* Alta médica: seguir hasta que el lesionado se recupere */
if (lesion.lesionado) {
  const alta = await page.evaluate(([src, seed]) => {
    eval(src);
    const L = PCF.league, real = Math.random;
    Math.random = mulberry32(seed);
    let eventos = 0;
    try {
      while (eventos < 15) {
        const inj = (L.state.squad || []).find(p => p.injured > 0);
        if (!inj) break;
        if (!L.playNext()) break;
        eventos++;
      }
    } finally { Math.random = real; }
    return { eventos,
      altas: L.deskFeed('medico').filter(a => a.key.indexOf('alta médica') >= 0)
        .map(a => ({ p: a.params.p, open: a.act && a.act.open, arg: a.act && a.act.arg })) };
  }, [PRNG_SRC, SEED + 31]);
  console.log('  altas:', JSON.stringify(alta.altas), 'tras', alta.eventos, 'eventos');
  const av = alta.altas.find(a => a.arg === lesion.lesionado.id);
  check(!!av, `médico: sin aviso de alta de ${lesion.lesionado.name}`);
}

/* ---------- 5. Investigación completada → su rol ---------- */
const inv = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, T = window.STAFFTREE;
  const out = { candidato: null, motivo: null };
  if (!T || !s.staff2) { out.motivo = 'sin STAFFTREE/staff2'; return out; }
  let mejor = null;
  Object.keys(s.staff2).forEach(role => {
    Object.keys(T.nodes).forEach(node => {
      if (L.canStartResearch(role, node)) return;
      const q = STAFF.researchQuote(s.staff2[role], node, L.econCoef());
      if (q && (!mejor || q.weeks < mejor.weeks)) mejor = { role, node, weeks: q.weeks, cost: q.weekly };
    });
  });
  if (!mejor) { out.motivo = 'sin nodo investigable'; return out; }
  out.candidato = mejor;
  out.started = L.startResearch(mejor.role, mejor.node) === true;
  if (!out.started) return out;
  const real = Math.random;
  Math.random = mulberry32(seed);
  let eventos = 0;
  try {
    while (eventos < mejor.weeks + 6 && s.staff2[mejor.role] && s.staff2[mejor.role].research) {
      if (!L.playNext()) break;
      eventos++;
    }
  } finally { Math.random = real; }
  out.eventos = eventos;
  out.researchViva = !!(s.staff2[mejor.role] && s.staff2[mejor.role].research);
  out.feed = L.deskFeed(mejor.role).map(a => ({ key: a.key, name: a.params && a.params.name, node: a.params && a.params.node, open: a.act && a.act.open, arg: a.act && a.act.arg }));
  return out;
}, [PRNG_SRC, SEED + 57]);
if (inv.candidato) {
  check(inv.started !== false, `startResearch(${inv.candidato.role}, ${inv.candidato.node}) devolvió false`);
  console.log('  investigación:', JSON.stringify(inv.candidato), '→ feed:', JSON.stringify(inv.feed));
  check(!inv.researchViva, `la investigación no terminó tras ${inv.eventos} eventos`);
  const av = (inv.feed || []).find(a => a.key.indexOf('completado la investigación') >= 0);
  check(!!av, `${inv.candidato.role}: sin aviso de investigación completada`);
  if (av) {
    check(av.open === 'empleados' && av.arg === inv.candidato.role, `acceso de investigación inesperado (${av.open}/${av.arg})`);
  }
} else {
  console.log('  investigación: no investigable —', inv.motivo);
  check(false, 'no se pudo iniciar ninguna investigación (' + inv.motivo + ')');
}
if (lesion.financiero) console.log('  financiero:', lesion.financiero, 'avisos (semana negativa/caja baja)');
if (lesion.preparador) console.log('  preparador:', lesion.preparador, 'avisos');
if (lesion.segundo) console.log('  segundo:', lesion.segundo, 'avisos');

/* ---------- 5c. CALIDAD DEL EMPLEADO (F-04) ----------
   Cirugía top vs base como los smokes de staff: bandas de feedLevel,
   priorización del urgente (el top no lo entierra), antelación del alta
   médica (aviso previo solo con médico top), anticipación de la caja
   justa (solo financiero top) y precisión del parte bajo mínimos
   (exacta / horquilla / genérica). */
console.log('=== CALIDAD ===');
const calidad = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, real = Math.random;
  Math.random = mulberry32(seed);
  const out = { feedLevel: typeof L.feedLevel };
  const prep = s.staff2 && s.staff2.preparador;
  const med = s.staff2 && s.staff2.medico;
  const fin = s.staff2 && s.staff2.financiero;
  out.roles = { prep: !!prep, med: !!med, fin: !!fin };
  const juegaLiga = () => { let n = 0; while (n++ < 10) { if (!L.playNext()) return false; if (s.lastMatch && s.lastMatch.comp === 'liga') return true; } return false; };
  /* La cirugía de nivel fija attrs+univ y no solo .level: el trainWeek
     semanal recalcula levelOf() y pisaría el injerto. Con los valores
     redondos la recomputación cae en la banda pedida (95→10, 60→6, 20→2). */
  const fijaNivel = (emp, lvl) => {
    const v = lvl === 10 ? 95 : lvl === 2 ? 20 : 60;
    Object.values(emp.attrs || {}).forEach(a => { a.v = v; a.pot = Math.max(a.pot, v); });
    if (emp.univ) { emp.univ.experiencia = v; emp.univ.profesionalidad = v; }
    emp.level = lvl;
  };
  const clona = emp => JSON.parse(JSON.stringify({ attrs: emp.attrs, univ: emp.univ, level: emp.level }));
  const restaura = (emp, c) => { emp.attrs = c.attrs; emp.univ = c.univ; emp.level = c.level; };
  try {
    /* bandas por cirugía de nivel (escala 1-10, umbrales STAFFDEF.FEED) */
    if (prep) {
      const copia = clona(prep);
      fijaNivel(prep, 10); out.bTop = L.feedLevel('preparador');
      fijaNivel(prep, 6); out.bMid = L.feedLevel('preparador');
      fijaNivel(prep, 2); out.bLow = L.feedLevel('preparador');
      restaura(prep, copia);
    }
    delete s.staff2.preparador;
    out.bVac = L.feedLevel('preparador');
    if (prep) s.staff2.preparador = prep;

    /* priorización: el urgente del profesional top no se entierra */
    if (prep) {
      const copia = clona(prep);
      const sondas = () => L.deskFeed('preparador').filter(a => String(a.key).indexOf('SONDA-PRIO') === 0).map(a => a.key);
      const limpia = () => { s.deskFeed.preparador = L.deskFeed('preparador').filter(a => String(a.key).indexOf('SONDA-PRIO') !== 0); };
      fijaNivel(prep, 10);
      L.feed('preparador', 'SONDA-PRIO urgente', {}, 'urgent', null);
      L.feed('preparador', 'SONDA-PRIO normal', {}, 'info', null);
      out.prioTop = sondas()[0];
      limpia();
      fijaNivel(prep, 2);
      L.feed('preparador', 'SONDA-PRIO urgente', {}, 'urgent', null);
      L.feed('preparador', 'SONDA-PRIO normal', {}, 'info', null);
      out.prioLow = sondas()[0];
      limpia();
      restaura(prep, copia);
    }

    /* antelación médica: con la baja en 1 semana restante, el médico top
       ve el alta venir; el base solo la conoce cuando llega */
    const medCopia = med ? clona(med) : null;
    const pruebaAlta = (pid, lvl) => {
      const p = s.squad.find(x => x.id === pid);
      if (!p || !med) return null;
      if (s.deskFeed.medico) s.deskFeed.medico = s.deskFeed.medico.filter(a => !(a.act && a.act.arg === p.id && String(a.key).indexOf('alta puede llegar') >= 0));
      fijaNivel(med, lvl);
      let vio = false, n = 0;
      while (n < 14 && !vio) {
        if (!p.injured) { p.injured = 3; p.injury = { type: 'sobrecarga', total: 3 }; }
        if (!L.playNext()) break;
        n++;
        if (p.injured === 1) vio = true;
      }
      const av = L.deskFeed('medico').find(a => a.act && a.act.arg === p.id && String(a.key).indexOf('alta puede llegar') >= 0);
      return { name: p.name, vio, n, aviso: av ? av.key : null };
    };
    out.altaTop = pruebaAlta(s.squad[s.squad.length - 1].id, 10);
    out.altaLow = pruebaAlta(s.squad[s.squad.length - 2].id, 2);
    if (med) restaura(med, medCopia);

    /* financiero: caja de apertura 400 — la anticipación es solo del
       top; la precisión del aviso bajo mínimos varía por banda */
    if (fin) {
      const money0 = s.money, copia = clona(fin);
      const limpiaFin = () => { s.deskFeed.financiero = []; };
      const keyFin = frag => L.deskFeed('financiero').map(a => a.key).find(k => k.indexOf(frag) >= 0) || null;
      fijaNivel(fin, 10); limpiaFin(); s.money = 400; juegaLiga();
      out.justaTop = keyFin('caja va justa');
      fijaNivel(fin, 2); limpiaFin(); s.money = 400; juegaLiga();
      out.justaLow = keyFin('caja va justa');
      const bajoMin = lvl => { fijaNivel(fin, lvl); limpiaFin(); s.money = -5000; juegaLiga(); return keyFin('bajo mínimos'); };
      out.bajoTop = bajoMin(10);
      out.bajoMid = bajoMin(6);
      out.bajoLow = bajoMin(2);
      s.money = money0; restaura(fin, copia);
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 211]);
console.log('  calidad:', JSON.stringify(calidad));
check(calidad.feedLevel === 'function', 'feedLevel no exportado');
check(calidad.roles.prep && calidad.roles.med && calidad.roles.fin, 'la cirugía necesita preparador/médico/financiero en staff2');
check(calidad.bTop === 'top' && calidad.bMid === 'mid' && calidad.bLow === 'low' && calidad.bVac === 'vac',
  `bandas de feedLevel incorrectas: ${calidad.bTop}/${calidad.bMid}/${calidad.bLow}/${calidad.bVac}`);
check(calidad.prioTop === 'SONDA-PRIO urgente', `top: el aviso normal enterró el urgente (${calidad.prioTop})`);
check(calidad.prioLow === 'SONDA-PRIO normal', `base: el urgente no quedó enterrado por el último aviso (${calidad.prioLow})`);
if (calidad.altaTop) {
  check(calidad.altaTop.vio, `médico top: ${calidad.altaTop.name} no cruzó injured=1 en ${calidad.altaTop.n} eventos`);
  check(!!calidad.altaTop.aviso, `médico top: sin aviso anticipado del alta de ${calidad.altaTop.name}`);
  check(!calidad.altaTop.aviso || calidad.altaTop.aviso.indexOf('alta puede llegar') >= 0, 'aviso de alta anticipada con clave inesperada');
} else check(false, 'sin médico para la cirugía de antelación');
if (calidad.altaLow) {
  check(!calidad.altaLow.aviso, `médico base generó anticipación del alta de ${calidad.altaLow.name}`);
}
check(calidad.justaTop === 'La caja va justa: quedan {n} millones — conviene vigilar los gastos de las próximas semanas.',
  `financiero top no anticipó la caja justa (${calidad.justaTop})`);
check(calidad.justaLow === null, `financiero base anticipó la caja justa (${calidad.justaLow})`);
check(calidad.bajoTop === 'Atención: la caja está bajo mínimos — quedan {n} millones para afrontar los gastos.',
  `bajo mínimos top sin cifra exacta (${calidad.bajoTop})`);
check(calidad.bajoMid === 'Atención: la caja está bajo mínimos — quedan entre {a} y {b} millones para afrontar los gastos.',
  `bajo mínimos medio sin horquilla (${calidad.bajoMid})`);
check(calidad.bajoLow === 'Atención: la caja está bajo mínimos y los gastos no esperan.',
  `bajo mínimos bajo no fue genérico (${calidad.bajoLow})`);

/* ---------- 5b. UI DE PANELES (F-03) ----------
   Franja de aviso en la tarjeta, popover con la cola, marcar leídos al
   abrir, acceso directo al ítem exacto y vacante honesto. La simulación
   headless no repinta el strip: abrir+cerrar Empleados fuerza renderAll
   con el feed ya poblado. */
console.log('=== UI PANELES ===');
/* el botón Volver del marco no existe en todas las pantallas (empleados
   lo oculta): si está visible se usa, si no va por Escape */
const cerrarScr = async () => {
  const back = page.locator('.scr__foot .scr__back:visible');
  if (await back.count()) await back.first().click();
  else await page.keyboard.press('Escape');
  await page.waitForSelector('#screen', { state: 'hidden', timeout: 10000 });
};
await page.click('[data-open="empleados"]');
await page.waitForSelector('#screen:not([hidden])', { timeout: 10000 });
await cerrarScr();

const ui0 = await page.evaluate(() => ({
  dirFeed: !!document.querySelector('[data-staff="director"] .staff-card__feed'),
  dirN: (document.querySelector('[data-staff="director"] .staff-card__feedn') || {}).textContent || null,
  dirUrgente: document.querySelector('[data-staff="director"]') ? document.querySelector('[data-staff="director"]').className : '',
  medFeed: !!document.querySelector('[data-staff="medico"] .staff-card__feed'),
  medTip: (document.querySelector('[data-staff="medico"] .staff-card__feed') || {}).dataset?.tip || '',
  medSinFrase: !document.querySelector('[data-staff="medico"] .staff-card__feedtxt'),
  dirCola: PCF.league.deskFeed('director').length,
  medCola: PCF.league.deskFeed('medico').length,
  dirUnread: PCF.league.feedUnread('director'),
}));
console.log('  franjas:', JSON.stringify(ui0));
check(ui0.dirCola === 0 || ui0.dirFeed, 'director: cola con avisos pero sin franja');
check(ui0.dirCola <= 1 || ui0.dirN === `+${ui0.dirCola - 1}`, `director: badge +N inesperado (${ui0.dirN})`);
check(ui0.medCola === 0 || ui0.medFeed, 'médico: cola con avisos pero sin franja');
/* F-33: la tarjeta ya no lleva la frase del aviso — icono 3D + badge,
   el texto vive en el tooltip de la píldora y en el popover. */
check(ui0.medSinFrase, 'médico: la frase del aviso reapareció en la tarjeta');
check(ui0.medCola === 0 || ui0.medTip.length > 0, 'médico: la píldora de aviso no lleva el texto en el tooltip');

/* popover del director: abre, lista la cola y marca leídos */
if (ui0.dirCola) {
  await page.click('[data-staff="director"]');
  await page.waitForSelector('#feedpop:not([hidden])', { timeout: 5000 });
  const popDir = await page.evaluate(() => ({
    rows: document.querySelectorAll('#feedpop .feedpop__row[data-feedi]').length,
    who: (document.querySelector('#feedpop .feedpop__who') || {}).textContent || '',
    unread: PCF.league.feedUnread('director'),
    dot: !!document.querySelector('[data-staff="director"] .staff-card__alert'),
    cola: PCF.league.deskFeed('director').length,
  }));
  console.log('  popover director:', JSON.stringify(popDir));
  check(popDir.rows === Math.min(8, popDir.cola), `popover director: ${popDir.rows} filas para ${popDir.cola} avisos`);
  check(popDir.unread === 0, 'abrir el panel no marcó leídos (director)');
  check(!popDir.dot, 'el punto de no leído sigue en la tarjeta del director');
  /* acceso directo: primera oferta de cesión → Decisiones con la oferta
     exacta. OJO ciclo de vida: las ofertas de cesión se retiran al llegar
     el mercado de invierno (loanInOffers devuelve [] pasada la jornada
     mitad) — el aviso queda como registro histórico en la cola y el
     destino honesto pasa a ser la sección, sin fila que destacar. Si la
     oferta sigue viva, el aterrizaje en su fila es contractual. */
  const ofIdx = await page.evaluate(() => PCF.league.deskFeed('director').findIndex(a => a.act && a.act.open === 'decisiones' && a.act.arg));
  check(ofIdx >= 0, 'sin fila con acceso a Decisiones en el popover del director');
  if (ofIdx >= 0) {
    const offerId = await page.evaluate(i => PCF.league.deskFeed('director')[i].act.arg, ofIdx);
    const viva = await page.evaluate(id => (PCF.league.loanInOffers() || []).some(o => o.id === id), offerId);
    await page.click(`#feedpop [data-feedi="${ofIdx}"]`);
    /* decisiones es pantalla desde F-27a (SCREEN_VIEWS), no modal */
    await page.waitForSelector('#screen:not([hidden])', { timeout: 8000 });
    const dec = await page.evaluate(id => ({
      title: (document.querySelector('#scr-title') || {}).textContent || '',
      offer: !!document.querySelector(`#scr-body [data-offer="${id}"]`),
      hl: !!document.querySelector(`#scr-body [data-offer="${id}"].feed-hl`),
      popClosed: !!document.querySelector('#feedpop[hidden]'),
    }), offerId);
    console.log('  acceso oferta →', JSON.stringify(dec), viva ? '(viva)' : '(retirada al mercado de invierno)');
    if (viva) {
      check(dec.offer, 'el acceso de la oferta viva no aterrizó en su fila de Decisiones');
      check(dec.hl, 'la oferta viva no quedó destacada (feed-hl)');
    } else {
      check(dec.title.indexOf('Decisiones') >= 0, 'el acceso de la oferta retirada no abrió Decisiones');
    }
    check(dec.popClosed, 'el popover quedó abierto tras ejecutar el acceso');
    await cerrarScr();
  }
}

/* popover del médico + acceso a la clínica con el jugador exacto.
   OJO: el aviso de lesión sobrevive al alta en la cola — la prueba del
   destino exacto necesita una lesión VIVA (jugador aún en la enfermería),
   así que se simula hasta la primera baja con aviso en cola. */
const lesionViva = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, real = Math.random;
  Math.random = mulberry32(seed);
  let ev = 0;
  try {
    while (ev < 25) {
      const vivos = (L.state.squad || []).filter(p => p.injured > 0);
      const par = vivos.map(p => ({
        id: p.id, name: p.name,
        idx: L.deskFeed('medico').findIndex(a => a.act && a.act.open === 'lesionados' && a.act.arg === p.id && String(a.key).indexOf('lesionado') >= 0),
      })).find(x => x.idx >= 0);
      if (par) return par;
      if (!L.playNext()) break;
      ev++;
    }
  } finally { Math.random = real; }
  return null;
}, [PRNG_SRC, SEED + 101]);
console.log('  lesión viva:', JSON.stringify(lesionViva));
if (ui0.medCola) {
  await page.click('[data-staff="medico"]');
  await page.waitForSelector('#feedpop:not([hidden])', { timeout: 5000 });
  const popMed = await page.evaluate(() => ({
    rows: document.querySelectorAll('#feedpop .feedpop__row[data-feedi]').length,
    unread: PCF.league.feedUnread('medico'),
    cola: PCF.league.deskFeed('medico').length,
  }));
  console.log('  popover médico:', JSON.stringify(popMed));
  check(popMed.rows === Math.min(8, popMed.cola), `popover médico: ${popMed.rows} filas para ${popMed.cola} avisos`);
  check(popMed.unread === 0, 'abrir el panel no marcó leídos (médico)');
  check(!!lesionViva, 'ninguna lesión viva con aviso en cola tras 25 eventos');
  if (lesionViva) {
    const txt = await page.evaluate(i => (document.querySelector(`#feedpop [data-feedi="${i}"]`) || {}).textContent || '', lesionViva.idx);
    check(txt.indexOf(lesionViva.name) >= 0, `la fila no nombra al lesionado («${txt.slice(0, 70)}»)`);
    await page.click(`#feedpop [data-feedi="${lesionViva.idx}"]`);
    await page.waitForSelector('#screen:not([hidden])', { timeout: 8000 });
    /* la clínica vive en el shadow de alipro: la tarjeta del jugador
       debe existir y llevar el destello de aterrizaje feed-hl */
    const clinica = await page.waitForFunction(name => {
      const host = document.querySelector('#scr-body [data-alipro]');
      const doc = host && host.contentDocument;
      if (!doc) return null;
      const card = [...doc.querySelectorAll('.inj-card')].find(c => c.textContent.includes(name));
      return card && card.classList.contains('feed-hl') ? { pid: card.dataset.pid } : null;
    }, lesionViva.name, { timeout: 8000 }).then(h => h.jsonValue()).catch(() => null);
    const existe = await page.evaluate(name => {
      const host = document.querySelector('#scr-body [data-alipro]');
      const doc = host && host.contentDocument;
      return !!(doc && [...doc.querySelectorAll('.inj-card')].some(c => c.textContent.includes(name)));
    }, lesionViva.name);
    console.log('  clínica:', JSON.stringify(clinica), 'existe:', existe);
    check(existe, `la clínica no muestra la ficha de ${lesionViva.name}`);
    check(!!clinica, 'la ficha del lesionado no quedó destacada (feed-hl)');
    await cerrarScr();
  } else {
    await page.keyboard.press('Escape');
  }
}

/* vacante honesto: sin puesto no hay franja nueva y el panel dice
   «Función sin cubrir» con acceso a Contratar (F-04), nunca datos
   fingidos; los avisos conservados del titular anterior siguen en cola */
const vacRole = await page.evaluate(() => {
  const L = PCF.league;
  const libre = PCF.DATA.staff.map(e => e.id).find(r => L.deskFeed(r).length === 0);
  return libre || 'ojeador';
});
await page.evaluate(role => { const s = PCF.league.state; window._vacEmp = s.staff2[role]; delete s.staff2[role]; }, vacRole);
await page.click('[data-open="empleados"]');
await page.waitForSelector('#screen:not([hidden])', { timeout: 10000 });
await cerrarScr();
const vac = await page.evaluate(role => ({
  cls: (document.querySelector(`[data-staff="${role}"]`) || {}).className || '',
  franja: !!document.querySelector(`[data-staff="${role}"] .staff-card__feed`),
  cola: PCF.league.deskFeed(role).length,
}), vacRole);
console.log(`  vacante (${vacRole}):`, JSON.stringify(vac));
check(vac.cls.indexOf('is-vacant') >= 0, `la tarjeta de ${vacRole} no quedó vacante`);
check(vac.cola > 0 || !vac.franja, 'el puesto vacante muestra franja de avisos sin cola');
await page.click(`[data-staff="${vacRole}"]`);
await page.waitForSelector('#feedpop:not([hidden])', { timeout: 5000 });
const vacPop = await page.evaluate(() => ({
  hire: (document.querySelector('#feedpop [data-feedhire]') || {}).textContent || '',
  rows: document.querySelectorAll('#feedpop .feedpop__row[data-feedi]').length,
  who: (document.querySelector('#feedpop .feedpop__who') || {}).textContent || '',
}));
console.log('  popover vacante:', JSON.stringify(vacPop));
check(vacPop.hire.indexOf('Función sin cubrir') >= 0, 'el panel vacante no dice «Función sin cubrir»');
check(vacPop.hire.indexOf('Contratar') >= 0, 'el panel vacante no ofrece el acceso a Contratar');
check(vacPop.rows === Math.min(8, vac.cola), `popover vacante: ${vacPop.rows} filas para ${vac.cola} avisos conservados`);
check(vacPop.who.indexOf('Vacante') >= 0, 'la cabecera del panel vacante no dice Vacante');
/* el acceso de Contratar abre la bolsa del puesto */
await page.click('#feedpop [data-feedhire]');
await page.waitForSelector('#modal:not([hidden])', { timeout: 8000 });
const bolsa = await page.evaluate(() => ({
  title: (document.querySelector('#modal-title') || {}).textContent || '',
  cands: document.querySelectorAll('#modal-body .empcand, #modal-body .empcmp, #modal-body .empg-hire').length,
}));
console.log('  bolsa del vacante:', JSON.stringify(bolsa));
check(bolsa.cands > 0, '«Contratar» del vacante no abrió la bolsa del puesto');
await page.click('#modal-close');
await page.waitForSelector('#modal', { state: 'hidden', timeout: 8000 });
/* el pie sigue llevando a la ficha del puesto */
await page.click(`[data-staff="${vacRole}"]`);
await page.waitForSelector('#feedpop:not([hidden])', { timeout: 5000 });
await page.click('#feedpop [data-feedficha]');
await page.waitForSelector('#modal:not([hidden])', { timeout: 8000 });
await page.click('#modal-close');
await page.waitForSelector('#modal', { state: 'hidden', timeout: 8000 });
await page.evaluate(role => { const s = PCF.league.state; if (window._vacEmp) { s.staff2[role] = window._vacEmp; delete window._vacEmp; } }, vacRole);
/* re-render con el puesto restaurado para dejar el desk coherente */
await page.click('[data-open="empleados"]');
await page.waitForSelector('#screen:not([hidden])', { timeout: 10000 });
await cerrarScr();

/* ---------- 6. Persistencia ---------- */
await grabarFixture(page, FIXTURE_FILE);
const persistencia = await page.evaluate(() => {
  const antes = JSON.stringify(PCF.league.state.deskFeed);
  return { antes: antes.length, muestra: antes.slice(0, 120) };
});
const cargado = await cargarFixture(page, FIXTURE_FILE);
const persist2 = await page.evaluate(() => ({
  medico: PCF.league.deskFeed('medico').length,
  director: PCF.league.deskFeed('director').length,
  raw: JSON.stringify(PCF.league.state.deskFeed).length,
}));
console.log(`  persistencia: save ${persistencia.antes}B → load ${persist2.raw}B (medico ${persist2.medico}, director ${persist2.director})`);
check(cargado === true, 'el fixture no fue adoptado por load()');
check(persist2.medico >= 1, 'deskFeed.medico vacío tras cargar el save');
check(persist2.raw === persistencia.antes, `deskFeed diverge tras save/load (${persistencia.antes}B vs ${persist2.raw}B)`);
await rm(FIXTURE_FILE, { force: true }).catch(() => {});

/* ---------- informe ---------- */
console.log('=== RESULTADOS ===');
console.log(`checks fallidos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
console.log(`errores JS: ${errors.length}`);
errors.slice(0, 10).forEach(e => console.log('  ERR:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
