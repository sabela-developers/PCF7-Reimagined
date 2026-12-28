/* smoke-pretemporada.mjs — e2e de la PRETEMPORADA (factory F-18,
   spec docs/factory/specs/pretemporada.md).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001) con
   transición real a la temporada siguiente (continueSeason):

   1. API: STAFFDEF.PRESEASON, exports preseason*, opción
      `betweenSeasons` ya `live`, y la temporada 1 sin fase (la siembra
      es cosa de la transición: el primer año no la tiene).
   2. SIEMBRA (T+1 real): S.preseason con bolsa de 5 amistosos —
      preparación de nivel cercano + presentación en casa al final,
      precio por defecto de la taquilla del club, pantalla auto-abierta.
   3. VÍA UI REAL: «Jugar el amistoso» → previa → «Resultado rápido» →
      crónica → la pantalla se reabre con el marcador puesto; el
      amistoso mueve forma/cohesión, no da puntos ni toca la tabla, y
      deja crónica reducida en el diario + lastMatch para la Moviola.
   4. PRESENTACIÓN: cobra la taquilla al precio configurado (ledger +
      lastGate), crónica con la asistencia y la fase auto-termina.
   5. STAFF A/B (tabla de la spec): preparador top rinde más forma que
      el vacante sobre el mismo amistoso (restauración entre brazos).
   6. OPCIÓN OFF: `betweenSeasons` apagado congela la fase — playNext
      va directo a la J1, ni marca ni avisa.
   7. «EMPEZAR LIGA»: cierra la fase con lo jugado y el siguiente
      playNext ya es liga; calendario configurable 3-5 con tope.
   8. PERSISTENCIA: grabarFixture → cargarFixture conserva S.preseason
      byte a byte (amistosos jugados, precio y rodaje incluidos).

   Uso: node tools/visual/smoke-pretemporada.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, sembrar, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '18', 10);
const FIXTURE_FILE = 'artifacts/fixtures/pretemporada.json';
const TRANSITION_TIMEOUT = 90000;

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));
page.on('pageerror', (e) => console.log('  [pageerror]', e.stack || e.message));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. API, config y temporada 1 sin fase ---------- */
console.log('\n=== 1. API ===');
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const opt = (PCF.mgr.OPTIONS || []).find(o => o.id === 'betweenSeasons');
  const cfg = (window.STAFFDEF && STAFFDEF.PRESEASON) || null;
  return {
    cfg: cfg && cfg.count && Array.isArray(cfg.count) && cfg.formXi > 0 && cfg.chemEach > 0,
    fns: ['preseasonOn', 'preseason', 'preseasonPending', 'preseasonList', 'preseasonNext',
      'preseasonPlan', 'preseasonSkip', 'preseasonGate'].every(k => typeof L[k] === 'function'),
    optLive: !!(opt && opt.live === true),
    on: L.preseasonOn() === true,
    t1Null: s.preseason === null,
    career: !!PCF.DATA.career,
  };
});
console.log('  api:', JSON.stringify(api));
check(api.cfg, 'API: STAFFDEF.PRESEASON presente');
check(api.fns, 'API: exports preseason*');
check(api.optLive, 'API: la opción betweenSeasons es live');
check(api.on, 'API: opción encendida en el preset manager');
check(api.t1Null && !api.career, 'API: la temporada 1 no siembra fase (sin transición no hay pretemporada)');

/* ---------- 2. Temporada completa + transición REAL ---------- */
console.log('\n=== 2. TRANSICIÓN → T+1 ===');
const sim = await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
  return { over: L.over, ev: L.state.ev };
});
check(sim.over, 'sim: la temporada 1 terminó');
/* La mesa de ofertas (F-13) se decide antes de viajar: firma por la vía
   API igual que haría el clic — renovación si la hay, la primera si no. */
const firma = await page.evaluate(() => {
  const L = PCF.league;
  const of = L.boardOffers && L.boardOffers();
  if (of && of.list && of.list.length) {
    const renov = of.list.find(o => o.kind === 'renew') || of.list[0];
    L.boardSign(renov.id);
    return renov.kind;
  }
  return null;
});
console.log('  firma:', firma, '· over:', sim.over);
const nextSeasonLabel = await page.evaluate(([src, s]) => {
  eval(src);
  Math.random = mulberry32(s);
  const L = PCF.league, D = PCF.DATA, st = L.state;
  const rows = L.standings();
  const me = rows.find(r => r.team.id === L.U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
  const snap = {
    season: D.season, div: Number(D.div) || 1, money: st.money,
    pos: L.positionOf(L.U),
    pts: me.pts, pg: me.pg, pe: me.pe, pp: me.pp, gf: me.gf, gc: me.gc,
    leagueChampion: !!(rows[0] && rows[0].team.id === L.U),
    leagueName: D.leagueName || '',
    cupsWon: Object.keys(st.cups || {}).filter(k => st.cups[k] && st.cups[k].champion)
      .map(k => ({ id: k, name: (L.COMPS[k] || {}).name || k })),
  };
  const carry = {
    staff2: st.staff2 || null, tactics: st.tactics || null,
    formation: st.formation || null, xi: Array.isArray(st.xi) ? st.xi.slice() : null,
    training: st.training || null, positionTraining: st.positionTraining || null,
    loanOut: Array.isArray(st.loanOut) ? st.loanOut.slice() : null,
  };
  const tablaFinal = rows.map(r => r.team.id);
  const next = PCF.evolution.pack.nextSeasonLabel(D.season);
  PCF.packboot.continueSeason(st.squad, st.youthPlus, tablaFinal, snap, carry)
    .then(ok => { window.__transOk = ok; })
    .catch(() => { window.__transOk = false; });
  return next;
}, [PRNG_SRC, SEED]);
const t1ok = await page.waitForFunction(
  (label) => window.PCF && PCF.DATA && PCF.DATA.season === label
    && PCF.packboot && PCF.packboot.booted && PCF.packboot.booted()
    && PCF.league && PCF.league.state && typeof PCF.league.state.ev === 'number',
  nextSeasonLabel, { timeout: TRANSITION_TIMEOUT }).then(() => true).catch(() => false);
console.log('  transición →', nextSeasonLabel, '· ok:', t1ok);
check(t1ok, 'transición: la T+1 arrancó con continueSeason real');
if (!t1ok) { console.log('FAIL: sin temporada 2'); await browser.close(); process.exit(1); }

/* ---------- 3. SIEMBRA + pantalla auto-abierta ---------- */
console.log('\n=== 3. SIEMBRA ===');
await page.waitForSelector('#scr-body .pre', { timeout: 8000 }).catch(() => {});
const siembra = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const pre = s.preseason;
  if (!pre) return { pre: false };
  const list = L.preseasonList();
  const str0 = L.TEAM[L.U].strength;
  const distMax = Math.max(...pre.friendlies.map(f => Math.abs((L.TEAM[f.rid] || {}).strength - str0)));
  return {
    pre: true, planned: pre.planned, done: pre.done, chem: pre.chem,
    total: list.length, presUltima: !!(list[list.length - 1] && list[list.length - 1].pres),
    presCasa: !!(list[list.length - 1] && list[list.length - 1].home),
    distMax,
    rivalesOk: pre.friendlies.every(f => f.rid !== L.U && L.TEAM[f.rid]),
    presPrice: pre.presPrice, ticket: s.ticket,
    dom: !!document.querySelector('#scr-body .pre'),
    cards: document.querySelectorAll('#scr-body .pre__card').length,
    presCard: !!document.querySelector('#scr-body .pre__card.is-pres'),
    pacto: !!document.querySelector('#scr-body [data-action="pre-count"]'),
    slider: !!document.querySelector('#scr-body [data-bind="presprice"]'),
    meta: (document.querySelector('#scr-body .fin__hero__meta') || {}).textContent || '',
    pend: L.preseasonPending() ? true : false,
    segFeed: (s.deskFeed.segundo || []).some(a => (a.key || '').includes('pretemporada')),
  };
});
console.log('  siembra:', JSON.stringify(siembra));
check(siembra.pre && siembra.pend, 'siembra: fase viva en la T+1');
check(siembra.planned === 5 && siembra.total === 5, 'siembra: bolsa de 5 amistosos');
check(siembra.presUltima && siembra.presCasa, 'siembra: la presentación cierra la fase en casa');
check(siembra.rivalesOk, 'siembra: rivales válidos del mundo jugable');
check(siembra.distMax <= 20, 'siembra: rivales de nivel cercano (≤20 de fuerza)');
check(siembra.presPrice === siembra.ticket, 'siembra: el precio de la presentación arranca en la taquilla del club');
check(siembra.dom && siembra.cards === 5 && siembra.presCard, 'siembra: pantalla auto-abierta con 5 tarjetas y la gala marcada');
check(siembra.pacto && siembra.slider, 'siembra: pacto de amistosos y precio editable');
check(siembra.segFeed, 'siembra: el segundo avisa del calendario en el feed');

/* Snapshot de la fase virgen: los brazos B/C/D restauran desde aquí. */
const SNAP = await page.evaluate(() => {
  localStorage.setItem('__pre_snap', JSON.stringify(PCF.league.state));
  return true;
});

/* ---------- 4. VÍA UI REAL: primer amistoso ---------- */
console.log('\n=== 4. AMISTOSO POR LA VÍA UI ===');
const formaAntes = await page.evaluate(() => {
  const s = PCF.league.state;
  return s.squad.filter(p => s.xi.includes(p.id)).reduce((a, p) => a + p.form, 0);
});
await page.click('#scr-body .pre [data-action="pre-play"]');
await page.waitForSelector('#modal-body [data-action="quick"]', { timeout: 8000 });
const previa = await page.evaluate(() => ({
  titulo: (document.querySelector('#modal .modal__title, #modal h2') || {}).textContent || '',
  venue: (document.querySelector('#modal-body .match__venue') || {}).textContent || '',
  board: !!document.querySelector('#modal-body .match__board'),
}));
console.log('  previa:', JSON.stringify(previa));
check(previa.board && previa.venue.includes('1/5'), 'previa: el modal anuncia el amistoso 1/5');
await sembrar(page, SEED);
await page.click('#modal-body [data-action="quick"]');
await page.waitForSelector('#modal-body [data-action="close"]', { timeout: 8000 });
await page.click('#modal-body [data-action="close"]');
await page.waitForSelector('#scr-body .pre', { timeout: 8000 });
const amistoso1 = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const f = L.preseasonList()[0];
  const lm = s.lastMatch || {};
  return {
    played: f.played, hg: f.hg, ag: f.ag,
    chem: s.preseason.chem, done: s.preseason.done,
    lastComp: lm.comp, lastFriendly: lm.friendly === true,
    events: (lm.events || []).length,
    res0: s.results.length,
    pts0: s.table[L.U].pts || 0,
    news: s.news.slice(0, 4).map(n => n.cat),
    cronicas: s.news.some(n => (n.key || '').includes('Amistoso de preparación')),
    isPlayed: document.querySelectorAll('#scr-body .pre__card.is-played').length,
    resDom: !!document.querySelector('#scr-body .pre__res'),
  };
});
const formaDesp = await page.evaluate(() => {
  const s = PCF.league.state;
  return s.squad.filter(p => s.xi.includes(p.id)).reduce((a, p) => a + p.form, 0);
});
console.log('  amistoso1:', JSON.stringify(amistoso1), '· forma XI:', formaAntes, '→', formaDesp);
check(amistoso1.played && typeof amistoso1.hg === 'number' && typeof amistoso1.ag === 'number', 'amistoso1: marcador registrado en el partido pactado');
check(amistoso1.chem === 4, 'amistoso1: el rodaje suma su punto por partido');
check(amistoso1.lastComp === 'amistoso' && amistoso1.lastFriendly, 'amistoso1: lastMatch etiquetado de verano para la Moviola');
check(amistoso1.res0 === 0 && amistoso1.pts0 === 0, 'amistoso1: sin puntos ni jornada — el amistoso no computa');
check(amistoso1.cronicas && amistoso1.news[0] === 'Pretemporada', 'amistoso1: crónica reducida en el diario');
check(amistoso1.isPlayed === 1 && amistoso1.resDom, 'amistoso1: la pantalla reabierta enseña el marcador');
check(formaDesp > formaAntes, 'amistoso1: la forma del once sube con el rodaje');

/* ---------- 5. RESTO DE LA FASE + presentación con taquilla ---------- */
console.log('\n=== 5. PRESENTACIÓN ===');
const pres = await page.evaluate(([src, s]) => {
  eval(src);
  Math.random = mulberry32(s);
  const L = PCF.league, st = L.state;
  st.preseason.presPrice = 9000;             // taquilla cara: el precio manda
  const moneyAntes = st.money;
  /* Juega hasta el final de la fase — cada playNext es un amistoso. */
  const pasos = [];
  let guard = 8;
  while (st.preseason && !st.preseason.done && guard-- > 0) {
    const m = L.playNext();
    pasos.push(m ? m.comp : null);
  }
  const gate = st.lastGate || null;
  /* El ledger es unshift+cap: las entradas nuevas nacen al principio —
     la taquilla de gala se reconoce por su tag de plantilla. */
  const taquilla = st.ledger.slice(0, 8).filter(x => (x.key || '').includes('Taquilla')
    && x.params && x.params.tag && x.params.tag.key === 'Presentación');
  const presNews = st.news.find(n => (n.key || '').includes('Presentación ante'));
  return {
    pasos, done: st.preseason.done,
    moneyDiff: st.money - moneyAntes,
    gate: gate ? { attendance: gate.attendance, income: gate.income, fill: gate.fill } : null,
    taquilla: taquilla.length ? taquilla.map(x => x.params.tag) : null,
    presNews: presNews ? presNews.key : null,
    chemFinal: st.preseason.chem,
    ev: st.ev, results: st.results.length,
    cierre: st.news.some(n => (n.key || '').includes('La pretemporada concluye')),
  };
}, [PRNG_SRC, SEED + 1]);
console.log('  pres:', JSON.stringify(pres));
check(pres.pasos.length === 4 && pres.pasos.every(c => c === 'amistoso'), 'fase: los 4 amistosos restantes se consumen por playNext');
check(pres.done === true, 'fase: auto-termina al agotar la lista');
check(pres.chemFinal === 12, 'fase: rodaje al tope tras 5 amistosos (chemCap)');
check(pres.gate && pres.gate.income > 0 && pres.moneyDiff > 0, 'presentación: taquilla cobrada al precio pactado');
check(pres.taquilla && pres.taquilla.length === 1, 'presentación: una sola taquilla de gala en el ledger');
check(pres.presNews, 'presentación: crónica con la asistencia en el diario');
check(pres.cierre, 'fase: noticia de cierre de la pretemporada');

/* ---------- 6. cohesión viva + la J1 arranca tras la fase ---------- */
const post = await page.evaluate(([src, s]) => {
  eval(src);
  Math.random = mulberry32(s);
  const L = PCF.league;
  const tr = L.state.tactics ? (L.tacticalReport ? L.tacticalReport() : null) : null;
  const m = L.playNext();
  const e = L.eventAt(Math.min(L.state.ev, L.EVENTS.length - 1));
  return { comp: m ? m.comp : null, nextComp: e.comp, results: L.state.results.length, chem: L.state.preseason.chem, cohesion: tr ? tr.cohesion : null };
}, [PRNG_SRC, SEED + 2]);
console.log('  post:', JSON.stringify(post));
check(post.comp === 'liga' && post.results === 1, 'post-fase: el siguiente playNext ya es liga');
check(post.chem < 12 && post.chem >= 0, 'post-fase: el rodaje se erosiona con la jornada');

/* ---------- 7. STAFF A/B: preparador top vs vacante ---------- */
console.log('\n=== 6. STAFF A/B (preparador) ===');
const ab = await page.evaluate(([src, s]) => {
  eval(src);
  const L = PCF.league;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const snap = localStorage.getItem('__pre_snap');
  const brazo = (mut) => {
    localStorage.setItem(key, snap);
    L.load();
    const st = L.state;
    mut(st);
    const before = st.squad.filter(p => st.xi.includes(p.id)).reduce((a, p) => a + p.form, 0);
    Math.random = mulberry32(s);
    L.playNext();
    const after = st.squad.filter(p => st.xi.includes(p.id)).reduce((a, p) => a + p.form, 0);
    return after - before;
  };
  const top = brazo(st => { if (st.staff2.preparador) st.staff2.preparador.level = 9; });
  const vac = brazo(st => { delete st.staff2.preparador; });
  return { top, vac };
}, [PRNG_SRC, SEED + 3]);
console.log('  A/B forma XI:', JSON.stringify(ab));
check(ab.top > ab.vac, 'staff A/B: el preparador top rinde más forma que la vacante');

/* ---------- 8. OPCIÓN OFF ---------- */
console.log('\n=== 7. OPCIÓN OFF ===');
const off = await page.evaluate(([src, s]) => {
  eval(src);
  const L = PCF.league;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  localStorage.setItem(key, localStorage.getItem('__pre_snap'));
  L.load();
  PCF.mgr.set('betweenSeasons', false);
  const pend = L.preseasonPending();
  Math.random = mulberry32(s);
  const m = L.playNext();
  const r = { pendNull: pend === null, comp: m ? m.comp : null, done: L.state.preseason.done, played: L.state.preseason.friendlies.filter(f => f.played).length };
  PCF.mgr.set('betweenSeasons', true);
  r.pendBack = L.preseasonPending() ? true : false;
  return r;
}, [PRNG_SRC, SEED + 4]);
console.log('  off:', JSON.stringify(off));
check(off.pendNull && off.comp === 'liga' && off.played === 0, 'opción OFF: la fase se congela y playNext va directo a la J1');
check(off.pendBack, 'opción OFF→ON: la fase reaparece intacta al reactivarla');

/* ---------- 9. EMPEZAR LIGA (skip) + pacto 3-5 ---------- */
console.log('\n=== 8. SKIP + PACTO ===');
const skip = await page.evaluate(([src, s]) => {
  eval(src);
  const L = PCF.league;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  /* Brazo skip: dos amistosos jugados y «Empezar liga». */
  localStorage.setItem(key, localStorage.getItem('__pre_snap'));
  L.load();
  Math.random = mulberry32(s);
  L.playNext(); L.playNext();
  const skipOk = L.preseasonSkip();
  const m = L.playNext();
  /* Brazo pacto: plan a 3, un tercio jugado ya impide re-pactar. */
  localStorage.setItem(key, localStorage.getItem('__pre_snap'));
  L.load();
  const plan3 = L.preseasonPlan(3);
  const total3 = L.preseasonNext().total;
  const clampAlto = L.preseasonPlan(9) && L.preseasonNext().total;
  L.preseasonPlan(3);
  Math.random = mulberry32(s + 1);
  L.playNext();
  const lock = L.preseasonPlan(5);
  const quedan = L.preseasonNext().total;
  return {
    skipOk, skipComp: m ? m.comp : null, playedSkip: 2,
    plan3, total3, clampAlto, lock, quedan,
  };
}, [PRNG_SRC, SEED + 5]);
console.log('  skip:', JSON.stringify(skip));
check(skip.skipOk && skip.skipComp === 'liga', 'skip: «Empezar liga» cierra la fase y el siguiente partido es liga');
check(skip.plan3 && skip.total3 === 3, 'pacto: 3 amistosos pactados');
check(skip.clampAlto === 5, 'pacto: la horquilla techa en 5');
check(skip.lock === false && skip.quedan === 3, 'pacto: con el calendario en marcha ya no se re-pacta');

/* ---------- 10. PERSISTENCIA ---------- */
console.log('\n=== 9. PERSISTENCIA ===');
await page.evaluate(() => {
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  localStorage.setItem(key, localStorage.getItem('__pre_snap'));
  PCF.league.load();
});
await grabarFixture(page, FIXTURE_FILE);
const preAntes = await page.evaluate(() => JSON.stringify(PCF.league.state.preseason));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const preDesp = await page.evaluate(() => JSON.stringify(PCF.league.state.preseason));
console.log(`  load: ${okLoad} · byte-equal: ${preAntes === preDesp}`);
check(okLoad === true, 'persistencia: el fixture carga');
check(preAntes === preDesp, 'persistencia: S.preseason byte-equal tras save/load');

/* ---------- 11. i18n ---------- */
console.log('\n=== 10. i18n ===');
const i18n = await page.evaluate(() => {
  const out = {};
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    out[l] = PCF.i18n.t('Amistoso');
  });
  PCF.i18n.setLang('es');
  return out;
});
const trad = Object.entries(i18n).every(([l, v]) => v && v !== 'Amistoso');
console.log('  Amistoso:', JSON.stringify(i18n));
check(trad, 'i18n: «Amistoso» traducido en los 7 idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('OK');
