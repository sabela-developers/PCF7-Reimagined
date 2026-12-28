/* smoke-setup.mjs — e2e de la LIMPIEZA DEL SETUP (factory F-20): cada
   casilla no-live o se activa con su feature o se retira honestamente.

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. CATÁLOGO: todas las OPTIONS son live y ya no existen `reserves`
      (filial dormido por decisión) ni `stats` (estadísticas
      estructurales — las leen cesiones/premios/share, no hay OFF
      honesto).
   2. staffHired OFF: arranque con difficulty 7 (la escalera apaga
      «empleados contratados» y «renovación automática») → S.staff2
      vacío, noticia honesta y vacante real (nivel 0).
   3. aging OFF (set en vivo antes de la transición): la plantilla cruza
      el verano con edad y media CONGELADAS — evolvePlayer no toca a
      nadie (ni la conciliación del usuario, ni evolveStep, ni los
      sintéticos).
   4. autoContracts OFF: el jugador cuyo contractEnd llega al verano
      SALE LIBRE (cirugía honesta sobre el runtime) mientras el de
      contrato vivo permanece intacto — y la noticia lo cuenta.
   5. UI del setup: las casillas pintadas = OPTIONS, sin el sufijo «aún
      no tiene efecto» en ninguna descripción.
   6. i18n ×7 de la noticia de arranque sin cuerpo técnico.

   OJO: las opciones acopladas a la escalera solo sobreviven OFF si el
   nivel almacenado las produce (la normalización de setup.js las
   re-deriva en cada carga) — por eso el boot es a difficulty 7 y
   `aging` se apaga EN VIVO, justo antes de continueSeason.

   Uso: node tools/visual/smoke-setup.mjs [url] [seed] */

import { harness, bootPartida, sembrar, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '20', 10);
const TRANSITION_TIMEOUT = 90000;

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));
page.on('pageerror', (e) => console.log('  [pageerror]', e.stack || e.message));

/* Config de arranque: difficulty 7 → staffHired OFF, autoContracts OFF,
   autoLineup/autoFinance OFF, callUps OFF; aging y betweenSeasons ON. */
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(900);
await page.evaluate(() => { PCF.mgr.set('difficulty', 7); });

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE (difficulty 7) ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. Catálogo ---------- */
console.log('\n=== 1. CATÁLOGO ===');
const cat = await page.evaluate(() => ({
  allLive: PCF.mgr.OPTIONS.every(o => o.live === true),
  ids: PCF.mgr.OPTIONS.map(o => o.id),
  eurosLive: !!PCF.mgr.OPTIONS.find(o => o.id === 'euros' && o.live),
}));
console.log('  options:', JSON.stringify(cat));
check(cat.allLive, 'catálogo: todas las OPTIONS son live');
check(!cat.ids.includes('reserves'), 'catálogo: «Control del filial» retirada (filial dormido)');
check(!cat.ids.includes('stats'), 'catálogo: «Estadísticas jugadores» retirada (son estructurales)');
check(cat.eurosLive, 'catálogo: euros marcada live (ya se leía en el motor)');

/* ---------- 2. staffHired OFF → plantilla técnica vacía ---------- */
console.log('\n=== 2. staffHired OFF ===');
const staff = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const keys = Object.keys(s.staff2 || {});
  const news = (s.news || []).some(n => (n.key || '').includes('sin cuerpo técnico contratado'));
  const level = L.level ? L.level('secretario') : -1;
  return { keys: keys.length, news, level, hired: PCF.mgr.get('staffHired'), autoCtr: PCF.mgr.get('autoContracts') };
});
console.log('  staff:', JSON.stringify(staff));
check(staff.hired === false && staff.autoCtr === false, 'staffHired: la escalera apagó empleados y renovación auto');
check(staff.keys === 0, 'staffHired OFF: S.staff2 nace vacío');
check(staff.news, 'staffHired OFF: noticia honesta de arranque sin cuerpo técnico');
check(staff.level === 0, 'staffHired OFF: la vacante duele (nivel 0)');

/* ---------- 3. Cirugía + transición con aging OFF ---------- */
console.log('\n=== 3. TRANSICIÓN (aging OFF, autoContracts OFF) ===');
const antes = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const targetYear = (parseInt(D.season, 10) || 2000) + 1;
  /* Cirugía honesta: un expirado (contractEnd = targetYear) y un
     protegido (contractEnd = targetYear+2) con identidad anotada. */
  const exp = s.squad.find(p => !p.loanFrom && (!p.contractEnd || p.contractEnd > targetYear)) || s.squad[0];
  const keep = s.squad.find(p => p.id !== exp.id && !p.loanFrom) || s.squad[1];
  exp.contractEnd = targetYear;
  keep.contractEnd = targetYear + 2;
  const snap = {};
  s.squad.forEach(p => { snap[p.name] = { med: p.med, age: p.age }; });
  /* aging OFF en vivo — la opción se lee en continueSeason. */
  PCF.mgr.set('aging', false);
  return { targetYear, expId: exp.id, expName: exp.name, keepId: keep.id, keepName: keep.name, snap, aging: PCF.mgr.get('aging') };
});
console.log('  targetYear:', antes.targetYear, '· exp:', antes.expName, '· keep:', antes.keepName, '· aging:', antes.aging);
check(antes.aging === false, 'transición: aging apagado en vivo');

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
console.log('  firma:', firma);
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

/* ---------- 4. Veredictos de la T+1 ---------- */
console.log('\n=== 4. VEREDICTOS T+1 ===');
const t1 = await page.evaluate(([expName, keepName, targetYear, snapSrc]) => {
  const snap = JSON.parse(snapSrc);
  const L = PCF.league, s = L.state;
  const expOut = !s.squad.some(p => p.name === expName);
  const keepIn = s.squad.find(p => p.name === keepName) || null;
  const congelados = [];
  s.squad.forEach(p => {
    const a = snap[p.name];
    if (a && p.name !== expName && (p.med !== a.med || p.age !== a.age)) {
      congelados.push({ id: p.id, antes: a, ahora: { med: p.med, age: p.age } });
    }
  });
  return {
    staffVacío: Object.keys(s.staff2 || {}).length === 0,
    expOut, keepIn: !!keepIn,
    keepEnd: keepIn ? keepIn.contractEnd : null,
    congelados,
    salidaLibre: (s.news || []).some(n => (n.key || '').includes('se marcha libre')),
  };
}, [antes.expName, antes.keepName, antes.targetYear, JSON.stringify(antes.snap)]);
console.log('  T+1:', JSON.stringify(t1).slice(0, 400));
check(t1.staffVacío, 'T+1: el staff sigue vacío tras el verano (carry staff2={})');
check(t1.expOut, 'autoContracts OFF: el contrato expirado se marchó libre');
check(t1.salidaLibre, 'autoContracts OFF: la noticia «se marcha libre» lo cuenta');
check(t1.keepIn && t1.keepEnd === antes.targetYear + 2, 'autoContracts OFF: el contrato vivo permanece intacto');
check(t1.congelados.length === 0, 'aging OFF: ni edad ni media cambiaron en la plantilla');

/* ---------- 5. UI del setup ---------- */
console.log('\n=== 5. UI SETUP ===');
const ui = await page.evaluate(() => {
  PCF.setup.show();
  const checks = [...document.querySelectorAll('#setup .ps-check input[data-pset]')];
  const ids = checks.map(c => c.dataset.pset);
  const descs = [...document.querySelectorAll('#setup .ps-check')].map(l => l.dataset.pdesc || '');
  PCF.setup.hide();
  return {
    n: checks.length, ids,
    modelN: PCF.mgr.OPTIONS.length,
    sinAviso: descs.every(d => !d.includes('aún no tiene efecto')),
  };
});
console.log('  ui:', JSON.stringify(ui));
check(ui.n === ui.modelN && ui.n === 11, 'setup UI: 11 casillas pintadas = catálogo');
check(ui.sinAviso, 'setup UI: ninguna descripción lleva el aviso de «aún no tiene efecto»');

/* ---------- 6. i18n ---------- */
console.log('\n=== 6. i18n ===');
const i18n = await page.evaluate(() => {
  const out = {};
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    out[l] = PCF.i18n.t('El club arranca sin cuerpo técnico contratado: las vacantes se cubren desde Empleados.');
  });
  PCF.i18n.setLang('es');
  return out;
});
const trad = Object.entries(i18n).every(([l, v]) => v && !v.startsWith('El club arranca'));
console.log('  noticia:', JSON.stringify(i18n));
check(trad, 'i18n: noticia de arranque sin cuerpo técnico en los 7 idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('OK');
