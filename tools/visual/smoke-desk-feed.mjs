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
