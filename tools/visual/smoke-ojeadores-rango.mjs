/* smoke-ojeadores-rango.mjs — e2e de la MEDIA COMO RANGO con
   investigación acumulada (factory F2-1a, spec
   docs/factory/specs/f2-ojeadores-incertidumbre.md reglas 1-2-4).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. MODELO — el mismo jugador en los tres estados: rango ancho sin red
      (staff2={}, ±8, «divisado», scoutRate 0, encargo «sin-red»), rango
      medio con ojeo corto (S.know parcial → «ojeado», horquilla menor)
      y exacto con el informe completo (S.know al umbral → «informe»,
      media real y potencial exacto por potReadEntry).
   2. CALIDAD — el ojeador top (nacional con su beat al 90) investiga
      más rápido que la red base sobre el mismo jugador (scoutRate A/B).
   3. ENCARGO UI — Fichar pinta «Media lo-hi», el botón Ojear encarga el
      informe (estado, etiqueta Ojeando, tarjeta n/m) y el segundo clic
      lo cancela; el cupo lleno responde «tope».
   4. SEMANAS REALES — playNext acumula puntos (knowWeek): el encargado
      cruza al informe completo, libera su hueco y deja el aviso en el
      feed del profesional.
   5. RIVAL (regla 4) — los clubes acumulan lectura pasiva y el bono al
      medirles en el campo (know['club:'+id]); la pantalla del rival
      muestra la horquilla «lo-hi».
   6. PERSISTENCIA byte-equal de know/scoutFocus.
   7. i18n ×7 de las claves nuevas.

   Uso: node tools/visual/smoke-ojeadores-rango.mjs [url] [seed] */

import { harness, bootPartida, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Juega eventos hasta que pase la próxima jornada de liga (el tick de
   investigación corre en transferWeek — las copas no cuentan). */
const LIGA_WEEK_SRC = `function ligaWeek(L, maxEv) {
  const r0 = (L.state.results || []).length;
  let n = 0;
  while (n < (maxEv || 15) && (L.state.results || []).length === r0) {
    if (!L.playNext()) break;
    n++;
  }
  return { ev: n, round: (L.state.results || []).length };
}`;

/* ---------- 1. MODELO: tres estados del mismo jugador ---------- */
console.log('\n=== 1. MODELO: desconocido→divisado→ojeado→informe ===');
const modelo = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, s = L.state;
  const vis = L.visibleTransfers();
  const tr = vis.find(t => t.potential != null) || vis[0];
  if (!tr) return { error: 'sin agenda' };
  const staff2 = s.staff2;
  /* A) vacante total: nadie trabaja — rango grueso que no afina solo */
  s.staff2 = {};
  s.know = {}; s.scoutFocus = [];
  const rVac = L.scoutRange(tr);
  const rateVac = L.scoutRate(tr, STAFF.fxOf(s.staff2));
  const focVac = L.scoutFocusToggle(tr.id);
  /* B) la red del club: la cobertura ya estrecha la horquilla inicial */
  s.staff2 = staff2;
  const rRed = L.scoutRange(tr);
  /* C) ojeo corto: un par de semanas de investigación bajan la anchura */
  s.know = {}; s.know[tr.id] = 2;
  const rMid = L.scoutRange(tr);
  /* D) informe completo: media real y potencial exacto */
  s.know[tr.id] = 99;
  const rFull = L.scoutRange(tr);
  const potFull = tr.potential != null ? L.potReadEntry(tr) : null;
  const focFull = L.scoutFocusToggle(tr.id);
  s.know = {}; s.scoutFocus = [];
  return {
    id: tr.id, name: tr.name, med: tr.med,
    vac: { w: rVac.w, lo: rVac.lo, hi: rVac.hi, stage: rVac.stage, exact: rVac.exact },
    rateVac, focVac,
    red: { w: rRed.w, lo: rRed.lo, hi: rRed.hi },
    mid: { w: rMid.w, lo: rMid.lo, hi: rMid.hi, stage: rMid.stage },
    full: { exact: rFull.exact, lo: rFull.lo, hi: rFull.hi, stage: rFull.stage, foc: focFull },
    potFull: potFull ? { pot: potFull.pot, exact: potFull.exact, real: tr.potential } : null,
  };
});
console.log('  modelo:', JSON.stringify(modelo));
check(!modelo.error, modelo.error || 'agenda presente');
check(modelo.vac.w === 8 && modelo.vac.stage === 'divisado' && !modelo.vac.exact,
  `vacante: rango grueso ±8 divisado (${JSON.stringify(modelo.vac)})`);
check(modelo.vac.lo <= modelo.med && modelo.vac.hi >= modelo.med,
  `el rango siempre contiene la media real (${modelo.vac.lo}≤${modelo.med}≤${modelo.vac.hi})`);
check(modelo.rateVac === 0 && modelo.focVac === 'sin-red',
  `vacante: sin red no se investiga ni se encarga (${modelo.rateVac}/${modelo.focVac})`);
check(modelo.red.w < 8, `con red la horquilla inicial ya es menor que 8 (${modelo.red.w})`);
check(modelo.mid.w < modelo.red.w && modelo.mid.stage === 'ojeado',
  `ojeo corto: etapa ojeado con horquilla menor (${modelo.red.w} -> ${modelo.mid.w})`);
check(modelo.mid.lo <= modelo.med && modelo.mid.hi >= modelo.med,
  'el rango medio también contiene la verdad');
check(modelo.full.exact && modelo.full.lo === modelo.med && modelo.full.hi === modelo.med
  && modelo.full.stage === 'informe' && modelo.full.foc === 'informe',
  `informe completo: media real exacta (${modelo.full.lo}=${modelo.med})`);
if (modelo.potFull) {
  check(modelo.potFull.exact && modelo.potFull.pot === modelo.potFull.real,
    `informe completo: potencial exacto (${modelo.potFull.pot}=${modelo.potFull.real})`);
}

/* ---------- 2. CALIDAD: el top investiga más rápido ---------- */
console.log('\n=== 2. CALIDAD DEL OJEADOR ===');
const calidad = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const tr = L.visibleTransfers()[0];
  /* el jefe de ojeadores analista (medias_precisas) cierra la horquilla
     de todo el mercado: su calidad fija la velocidad de investigación */
  const emp = s.staff2.ojeador;
  if (!tr || !emp) return { error: 'sin agenda o sin jefe de ojeadores' };
  const bak = { knowledge: emp.knowledge, attrs: JSON.parse(JSON.stringify(emp.attrs)) };
  const fx = () => STAFF.fxOf(s.staff2);
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.knowledge = [STAFFTREE.legacyMap['ojeador.analista']];
  emp.attrs.evaluacion.v = 10;   /* red base */
  const rBase = L.scoutRate(tr, fx());
  emp.attrs.evaluacion.v = 90;   /* top */
  const rTop = L.scoutRate(tr, fx());
  const wBase = L.scoutSpread(tr);
  emp.knowledge = bak.knowledge; emp.attrs = bak.attrs;
  return { name: tr.name, rBase, rTop, wBase };
});
console.log('  calidad:', JSON.stringify(calidad));
check(!calidad.error, calidad.error || 'A/B medible');
check(calidad.rTop > calidad.rBase && calidad.rBase > 0,
  `ojeador top afina más rápido que base (${calidad.rBase.toFixed(2)} -> ${calidad.rTop.toFixed(2)} pts/sem)`);

/* ---------- 3. ENCARGO por la vía UI ---------- */
console.log('\n=== 3. ENCARGO UI ===');
await page.locator('[data-open="fichar"]').first().click();
await page.waitForSelector('#modal-body .list .item[data-tr]', { timeout: 8000 });
const uiIni = await page.evaluate(() => {
  const L = PCF.league;
  const medias = [...document.querySelectorAll('#modal-body .item__media')].map(e => e.textContent.trim());
  return {
    rangos: medias.filter(x => /\d+-\d+/.test(x)).length,
    nMedias: medias.length,
    botones: document.querySelectorAll('#modal-body [data-action="tr-scout"]').length,
    tarjeta: (() => {
      const c = [...document.querySelectorAll('#modal-body .card')].find(x => x.textContent.includes('Informes'));
      return c ? c.textContent.trim() : '';
    })(),
    cap: L.scoutFocusCap(),
    tid: (document.querySelector('#modal-body [data-action="tr-scout"]') || {}).dataset?.arg || null,
  };
});
console.log('  uiIni:', JSON.stringify(uiIni));
check(uiIni.rangos === uiIni.nMedias && uiIni.nMedias > 0,
  `UI: todas las medias sin contrastar salen como rango (${uiIni.rangos}/${uiIni.nMedias})`);
check(uiIni.botones > 0, 'UI: botones Ojear en las filas');
check(/\d+\/\d+/.test(uiIni.tarjeta), `UI: tarjeta de informes «${uiIni.tarjeta}»`);
check(uiIni.tid, 'UI: hay un objetivo pulsable');
await page.locator(`#modal-body [data-action="tr-scout"][data-arg="${uiIni.tid}"]`).first().click();
await page.waitForTimeout(500);
const uiFoco = await page.evaluate((tid) => {
  const s = PCF.league.state;
  const btn = document.querySelector(`#modal-body [data-action="tr-scout"][data-arg="${tid}"]`);
  return {
    foc: (s.scoutFocus || []).indexOf(tid) >= 0,
    txt: btn ? btn.textContent.trim() : '',
    n: (s.scoutFocus || []).length,
  };
}, uiIni.tid);
console.log('  uiFoco:', JSON.stringify(uiFoco));
check(uiFoco.foc && uiFoco.txt === 'Ojeando', `UI: encargado y etiquetado «Ojeando» (${uiFoco.txt})`);
/* segundo clic cancela el encargo */
await page.locator(`#modal-body [data-action="tr-scout"][data-arg="${uiIni.tid}"]`).first().click();
await page.waitForTimeout(400);
const uiDrop = await page.evaluate((tid) => (PCF.league.state.scoutFocus || []).indexOf(tid) < 0, uiIni.tid);
check(uiDrop, 'UI: el segundo clic cancela el seguimiento');
/* cupo lleno → respuesta honesta 'tope' */
const tope = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const otro = L.visibleTransfers().find(t => t.id !== 'x1' && t.id !== 'x2');
  s.scoutFocus = Array(L.scoutFocusCap()).fill(0).map((_, i) => 'x' + i);
  const r = L.scoutFocusToggle(otro.id);
  s.scoutFocus = [];
  return r;
});
check(tope === 'tope', `cupo lleno responde «tope» (${tope})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

/* ---------- 4. SEMANAS REALES: la investigación acumula ---------- */
console.log('\n=== 4. SEMANAS REALES ===');
const semanas = await page.evaluate(([src, prng, seed]) => {
  eval(src); eval(prng);
  const L = PCF.league, s = L.state;
  const vis = L.visibleTransfers();
  const fx = STAFF.fxOf(s.staff2);
  /* la entrada que más rápido se investiga: encargo sobre ella para la
     llegada al informe en pocas jornadas */
  const tr = vis.slice().sort((a, b) => L.scoutRate(b, fx) - L.scoutRate(a, fx))[0];
  if (!tr) return { error: 'sin agenda' };
  const encargado = L.scoutFocusToggle(tr.id);
  const rate = L.scoutRate(tr, fx);
  const w0 = L.scoutSpread(tr);
  const real = Math.random;
  Math.random = mulberry32(seed);
  const rondas = [];
  try {
    for (let i = 0; i < 8; i++) {
      const w = ligaWeek(L, 15);
      if (!w.ev) break;
      const r = L.scoutRange(tr);
      rondas.push({ j: w.round, know: Math.round((s.know[tr.id] || 0) * 100) / 100, stage: r.stage, w: r.w, exact: r.exact });
      if (r.exact) break;
    }
  } finally { Math.random = real; }
  /* el aviso del informe completo lo firma el profesional que cubre */
  const feeds = [];
  Object.keys(s.deskFeed || {}).forEach(rol => {
    (s.deskFeed[rol] || []).forEach(a => feeds.push({ rol, key: a.key, sig: a.sig }));
  });
  const aviso = feeds.find(a => a.sig === 'inf:' + tr.id);
  return {
    name: tr.name, id: tr.id, encargado, rate: Math.round(rate * 100) / 100, w0,
    rondas, aviso: !!aviso, rolAviso: aviso && aviso.rol,
    liberado: (s.scoutFocus || []).indexOf(tr.id) < 0,
  };
}, [LIGA_WEEK_SRC, PRNG_SRC, SEED]);
console.log('  semanas:', JSON.stringify(semanas));
check(!semanas.error, semanas.error || 'semana real');
check(semanas.encargado === true, `encargo aceptado (${semanas.encargado})`);
check(semanas.rondas.length > 0 && semanas.rondas[0].know > 0,
  `la red investiga semana a semana (${semanas.rondas[0] && semanas.rondas[0].know} pts tras J${semanas.rondas[0] && semanas.rondas[0].j})`);
const ult = semanas.rondas[semanas.rondas.length - 1];
check(ult && ult.exact && ult.stage === 'informe',
  `el informe se completa jugando (${semanas.rondas.length} jornadas, última anchura ${ult && ult.w})`);
check(semanas.liberado, 'el encargo se libera al completarse el informe');
check(semanas.aviso, `el informe completo llega al feed (${semanas.rolAviso || 'sin rol'})`);
const cadena = semanas.rondas.map(r => r.w).join('→');
check(semanas.rondas.every((r, i) => i === 0 || r.w <= semanas.rondas[i - 1].w),
  `la anchura decrece monótona (${cadena})`);

/* ---------- 5. RIVAL: la niebla también cubre a los equipos ---------- */
console.log('\n=== 5. RIVAL ===');
const rival = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* el último rival medido en el campo tiene el bono de afterMatch */
  const lm = s.lastMatch;
  const rid = lm ? (lm.h === L.U ? lm.a : lm.h) : null;
  const rs = rid ? L.rivalScout(L.team(rid)) : null;
  return {
    rid, know: rid ? Math.round((s.know['club:' + rid] || 0) * 100) / 100 : 0,
    rs: rs ? { est: rs.est, exact: rs.exact, lo: rs.lo, hi: rs.hi, real: L.team(rid).strength } : null,
    bono: STAFFDEF.SCOUT.rivalMatch,
  };
});
console.log('  rival:', JSON.stringify(rival));
check(rival.rs && rival.know >= rival.bono,
  `el rival medido acumula lectura (${rival.know} pts, bono ≥ ${rival.bono})`);
check(rival.rs && (rival.rs.exact
  ? rival.rs.est === rival.rs.real
  : rival.rs.lo <= rival.rs.real && rival.rs.hi >= rival.rs.real),
`la lectura del rival contiene su fuerza real (${JSON.stringify(rival.rs)})`);
await page.evaluate(() => { PCF.league.state.know = {}; });
await page.locator('[data-open="rival"]:visible').first().click();
await page.waitForSelector('#modal-body .rival__est', { timeout: 8000 });
const domRival = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const j = L.fixtureAt(s.view) ? s.view : s.ev;
  const fx = L.fixtureAt(j);
  const r = L.team(fx.h === L.U ? fx.a : fx.h);
  const rs = L.rivalScout(r);
  return { txt: (document.querySelector('.rival__est') || {}).textContent || '',
    esperado: rs.exact ? String(rs.est) : `${rs.lo}-${rs.hi}` };
});
console.log('  domRival:', JSON.stringify(domRival));
check(domRival.txt === domRival.esperado,
  `pantalla rival coherente: «${domRival.txt}» (esperado «${domRival.esperado}»)`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

/* ---------- 6. PERSISTENCIA byte-equal ---------- */
console.log('\n=== 6. PERSISTENCIA ===');
const persist = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const antes = JSON.stringify({ know: s.know, scoutFocus: s.scoutFocus });
  localStorage.setItem(key, JSON.stringify(s));
  const ok = L.load();
  const despues = JSON.stringify({ know: L.state.know, scoutFocus: L.state.scoutFocus });
  return { ok, igual: antes === despues };
});
console.log('  persist:', JSON.stringify(persist));
check(persist.ok === true && persist.igual, 'know/scoutFocus sobreviven al save/load byte-equal');

/* ---------- 7. i18n ---------- */
console.log('\n=== 7. i18n ===');
const i18n = await page.evaluate(() => {
  const claves = ['Ojear', 'Ojeando', 'Encargar informe de ojeadores', 'Informes de ojeadores',
    'informe completo', 'No hay red de ojeadores que llegue a ese mercado.'];
  const out = {};
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    claves.forEach(k => { (out[l] = out[l] || {})[k] = PCF.i18n.t(k); });
  });
  PCF.i18n.setLang('es');
  return out;
});
const sinTrad = [];
Object.entries(i18n).forEach(([lang, m]) => {
  Object.entries(m).forEach(([k, v]) => { if (!v || v === k) sinTrad.push(`${lang}:${k}`); });
});
check(sinTrad.length === 0, `i18n: claves sin traducir: ${sinTrad.join(', ')}`);
console.log('  i18n OK:', Object.keys(i18n).length, 'idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('OK');
