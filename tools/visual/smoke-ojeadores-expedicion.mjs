/* smoke-ojeadores-expedicion.mjs — e2e de las EXPEDICIONES de ojeo por
   zona del mapa (factory F2-1b, spec docs/factory/specs/
   f2-ojeadores-incertidumbre.md regla 3).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. MODELO — respuestas honestas del encargo: 'sin-ojeador' sin el
      especialista que pide la zona (nacional o internacional), 'vacia'
      con un país sin candidatos, 'ya' al repetir zona y 'tope' con la
      mesa llena; el cupo escala con la organización del jefe
      (expeditionCap A/B) y expeditionNeed clasifica la zona.
   2. DURACIÓN — el jefe organizado y el especialista en su terreno
      acortan el viaje, con suelo honesto (expMin).
   3. ACELERACIÓN — la expedición viva multiplica (×expMul) el ritmo de
      investigación de toda la zona en scoutRate.
   4. SEMANAS REALES — expedición internacional completada jugando:
      desaparece de la mesa, llega al feed del viajero (sig exp:), sale
      en el diario, queda en expLog, los objetivos tienen informe
      completo (media/potencial/precio reales en S.reports) y los que
      estaban ocultos pasan a la agenda (expFound→visibleTransfers).
   5. ABORT — despedir al ojeador a mitad del viaje cancela la
      expedición con honestidad (expLog aborted + noticia).
   6. UI — Fichar→mapa: enviar la expedición al país elegido, columna
      con «Expedición en curso» + cuenta atrás, lista de viajes sin
      filtro y retirada real.
   7. FICHA — la mesa de negociación de un informado enseña
      .neg__report (media real + valor) y la fila luce el badge
      «informe de expedición».
   8. PERSISTENCIA byte-equal de expeditions/expFound/reports/expLog.
   9. i18n ×7 de las claves nuevas.

   Uso: node tools/visual/smoke-ojeadores-expedicion.mjs [url] [seed] */

import { harness, bootPartida, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Semana de liga real: el viaje corre en transferWeek, como la red. */
const LIGA_WEEK_SRC = `function ligaWeek(L, maxEv) {
  const r0 = (L.state.results || []).length;
  let n = 0;
  while (n < (maxEv || 15) && (L.state.results || []).length === r0) {
    if (!L.playNext()) break;
    n++;
  }
  return { ev: n, round: (L.state.results || []).length };
}`;

/* ---------- 1. MODELO: encargo y respuestas honestas ---------- */
console.log('\n=== 1. MODELO ===');
const modelo = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, s = L.state;
  const dom = String(D.country || '');
  const zonas = [...new Set((D.transfers || []).map(t => String(t.leagueCountry || D.country || '')))];
  const ext = zonas.find(z => z && z !== dom) || null;
  /* A) sin especialistas: ni dentro ni fuera sale nadie */
  const sinNac = L.expeditionStart(dom);
  const sinInt = ext ? L.expeditionStart(ext) : 'sin-zona';
  /* B) país sin jugadores en el mercado */
  const vacia = L.expeditionStart('XX');
  /* C) contratado el nacional: sale y el duplicado dice 'ya' */
  s.staff2.oj_nacional = STAFF.genEmployee('oj_nacional', 0.8);
  const ok = L.expeditionStart(dom);
  const ya = L.expeditionStart(dom);
  /* D) mesa llena → 'tope' */
  const cap = L.expeditionCap();
  s.expeditions = Array(cap).fill(0).map((_, i) => ({ zone: 'Z' + i }));
  const tope = L.expeditionStart(dom);
  s.expeditions = [];
  /* E) el cupo lo coordina el jefe de ojeadores */
  let jefe = s.staff2.ojeador, propio = false;
  if (!jefe) { jefe = s.staff2.ojeador = STAFF.genEmployee('ojeador', 0.1); propio = true; }
  const bak = { knowledge: jefe.knowledge.slice(), attrs: JSON.parse(JSON.stringify(jefe.attrs)) };
  jefe.knowledge = []; Object.values(jefe.attrs).forEach(a => { a.v = 0; });
  const capBase = L.expeditionCap();
  jefe.knowledge = [STAFFTREE.legacyMap['ojeador.coordinador']];
  Object.values(jefe.attrs).forEach(a => { a.v = 90; });
  const capTop = L.expeditionCap();
  jefe.knowledge = bak.knowledge; jefe.attrs = bak.attrs;
  if (propio) delete s.staff2.ojeador;
  delete s.staff2.oj_nacional;
  return {
    dom, ext, sinNac, sinInt, vacia,
    ok: ok && ok.ok === true ? { ok: true, dur: ok.dur, role: ok.role } : ok,
    ya, tope, cap, capTop,
    needDom: L.expeditionNeed(dom), needExt: ext ? L.expeditionNeed(ext) : null,
    capBase,
  };
});
console.log('  modelo:', JSON.stringify(modelo));
check(modelo.sinNac === 'sin-ojeador', `sin ojeador nacional la expedición doméstica no sale (${modelo.sinNac})`);
check(modelo.ext ? modelo.sinInt === 'sin-ojeador' : true,
  `sin ojeador internacional la expedición exterior no sale (${modelo.sinInt})`);
check(modelo.vacia === 'vacia', `país sin candidatos responde 'vacia' (${modelo.vacia})`);
check(modelo.ok && modelo.ok.ok === true && modelo.ok.role === 'oj_nacional' && modelo.ok.dur >= 2,
  `con el nacional contratado la expedición sale (${JSON.stringify(modelo.ok)})`);
check(modelo.ya === 'ya', `zona ya expedida responde 'ya' (${modelo.ya})`);
check(modelo.tope === 'tope', `mesa llena responde 'tope' (${modelo.tope})`);
check(modelo.capTop > modelo.capBase, `el jefe organizado coordina más expediciones (${modelo.capBase} -> ${modelo.capTop})`);
check(modelo.needDom === 'nacional' && (!modelo.ext || modelo.needExt === 'internacional'),
  `competencia por zona: ${modelo.needDom}/${modelo.needExt}`);

/* ---------- 2. DURACIÓN: organización y especialista acortan ---------- */
console.log('\n=== 2. DURACIÓN ===');
const dur = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  let jefe = s.staff2.ojeador, propio = false;
  if (!jefe) { jefe = s.staff2.ojeador = STAFF.genEmployee('ojeador', 0.1); propio = true; }
  const bak = { knowledge: jefe.knowledge.slice(), attrs: JSON.parse(JSON.stringify(jefe.attrs)) };
  const zona = String(PCF.DATA.country || '');
  s.staff2.oj_nacional = STAFF.genEmployee('oj_nacional', 0.05);
  jefe.knowledge = []; Object.values(jefe.attrs).forEach(a => { a.v = 0; });
  const dBase = L.expeditionDur(zona);
  const nac = s.staff2.oj_nacional;
  nac.knowledge = [STAFFTREE.legacyMap['oj_nacional.primera']];
  Object.values(nac.attrs).forEach(a => { a.v = 90; });
  /* primero el especialista solo: su terreno acorta desde la base */
  const dEsp = L.expeditionDur(zona);
  jefe.knowledge = [STAFFTREE.legacyMap['ojeador.coordinador']]; Object.values(jefe.attrs).forEach(a => { a.v = 90; });
  const dTop = L.expeditionDur(zona);
  jefe.knowledge = bak.knowledge; jefe.attrs = bak.attrs;
  if (propio) delete s.staff2.ojeador;
  delete s.staff2.oj_nacional;
  return { dBase, dEsp, dTop, expMin: STAFFDEF.SCOUT.expMin };
});
console.log('  duración:', JSON.stringify(dur));
check(dur.dEsp < dur.dBase, `el especialista de la zona acorta el viaje (${dur.dBase} -> ${dur.dEsp} sem)`);
check(dur.dTop <= dur.dEsp, `la organización del jefe nunca alarga (${dur.dEsp} -> ${dur.dTop} sem)`);
check(dur.dTop >= dur.expMin, `suelo honesto de duración (${dur.dTop} >= ${dur.expMin})`);

/* ---------- 3. ACELERACIÓN: la zona viva investiga al ×expMul ---------- */
console.log('\n=== 3. ACELERACIÓN ===');
const acc = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.staff2.oj_nacional = STAFF.genEmployee('oj_nacional', 0.7);
  const zona = String(PCF.DATA.country || '');
  const tr = L.visibleTransfers().find(t => String(t.leagueCountry || PCF.DATA.country || '') === zona);
  const antes = L.scoutRate(tr, STAFF.fxOf(s.staff2));
  const st = L.expeditionStart(zona);
  const durante = L.scoutRate(tr, STAFF.fxOf(s.staff2));
  L.expeditionCancel(zona);
  delete s.staff2.oj_nacional;
  return { antes, durante, mul: antes > 0 ? durante / antes : 0, expMul: STAFFDEF.SCOUT.expMul, ok: st && st.ok === true };
});
console.log('  aceleración:', JSON.stringify(acc));
check(acc.ok, 'expedición doméstica lanzada para la medida');
check(acc.antes > 0 && Math.abs(acc.mul - acc.expMul) < 0.01,
  `la zona expedida investiga al ×${acc.expMul} (${acc.antes.toFixed(2)} -> ${acc.durante.toFixed(2)})`);

/* ---------- 4. SEMANAS REALES: el informe llega al terminar ---------- */
console.log('\n=== 4. SEMANAS REALES (internacional) ===');
const semanas = await page.evaluate(([src, prng, seed]) => {
  eval(src); eval(prng);
  const L = PCF.league, D = PCF.DATA, s = L.state;
  const dom = String(D.country || '');
  /* el internacional SIN especialidades: la bolsa extranjera queda
     oculta entera y la expedición tiene que descubrirla de verdad */
  const emp = STAFF.genEmployee('oj_internacional', 0.8);
  emp.knowledge = [];
  s.staff2.oj_internacional = emp;
  const candsOf = z => (D.transfers || []).filter(t => String(t.leagueCountry || D.country || '') === z);
  const zonas = [...new Set((D.transfers || []).map(t => String(t.leagueCountry || '')))].filter(z => z && z !== dom);
  const zona = zonas.find(z => candsOf(z).length >= 2) || zonas[0];
  if (!zona) return { error: 'pack sin bolsa internacional' };
  const ocultosAntes = candsOf(zona).filter(t => !L.visibleTransfers().some(v => v.id === t.id)).map(t => t.id);
  const r = L.expeditionStart(zona);
  const real = Math.random;
  Math.random = mulberry32(seed);
  let jornadas = 0;
  try {
    let guard = 10;
    while (guard-- > 0 && L.expeditionFor(zona)) { ligaWeek(L, 15); jornadas++; }
  } finally { Math.random = real; }
  const reps = candsOf(zona).filter(t => L.reportOf(t.id));
  const visIds = new Set(L.visibleTransfers().map(t => t.id));
  const revelados = reps.filter(t => ocultosAntes.includes(t.id) && visIds.has(t.id));
  const feeds = [];
  Object.keys(s.deskFeed || {}).forEach(rol => (s.deskFeed[rol] || []).forEach(a => feeds.push({ rol, key: a.key, sig: a.sig })));
  const aviso = feeds.find(a => a.sig === 'exp:' + zona);
  const noticia = (s.news || []).find(n => n.key === 'La expedición de ojeo regresa de {zone} con {n} informes: {names}.');
  const log = (s.expLog || []).find(g => g.zone === zona && !g.aborted);
  const rep0 = reps[0] ? L.reportOf(reps[0].id) : null;
  return {
    zona, salida: r && r.ok === true ? 'ok' : r, dur: r && r.dur, jornadas,
    terminada: !L.expeditionFor(zona), nReps: reps.length,
    ocultosAntes: ocultosAntes.length, revelados: revelados.length,
    todosExactos: reps.every(t => L.scoutRange(t).exact),
    aviso: !!aviso, rolAviso: aviso && aviso.rol, noticia: !!noticia, log: !!log,
    rep0: rep0 ? { id: reps[0].id, med: rep0.med, real: reps[0].med, pot: rep0.pot, price: rep0.price, zone: rep0.zone, kind: rep0.kind } : null,
  };
}, [LIGA_WEEK_SRC, PRNG_SRC, SEED]);
console.log('  semanas:', JSON.stringify(semanas));
check(!semanas.error, semanas.error || 'bolsa internacional presente');
check(semanas.salida === 'ok', `la expedición internacional sale (${semanas.salida})`);
check(semanas.terminada && semanas.jornadas <= (semanas.dur || 99),
  `el viaje concluye en su cuenta atrás (${semanas.jornadas} jornadas, dur ${semanas.dur})`);
check(semanas.nReps >= 2, `el informe trae jugadores (${semanas.nReps})`);
check(semanas.todosExactos, 'los objetivos del informe quedan con media real (informe completo)');
check(semanas.ocultosAntes > 0 ? semanas.revelados > 0 : true,
  `la expedición revela lo oculto (${semanas.revelados}/${semanas.ocultosAntes} ocultos entraron a la agenda)`);
check(semanas.aviso && semanas.rolAviso === 'oj_internacional',
  `el informe llega al feed del viajero (${semanas.rolAviso})`);
check(semanas.noticia, 'el regreso sale en el diario');
check(semanas.log, 'el viaje queda en el historial (expLog)');
check(semanas.rep0 && semanas.rep0.med === semanas.rep0.real && semanas.rep0.kind === 'exp'
  && semanas.rep0.zone === semanas.zona && semanas.rep0.price > 0,
  `el informe queda en la ficha con la verdad (${JSON.stringify(semanas.rep0)})`);

/* ---------- 5. ABORT: despedir al viajero cancela el viaje ---------- */
console.log('\n=== 5. ABORT (vacante honesta) ===');
const abort = await page.evaluate(([src]) => {
  eval(src);
  const L = PCF.league, s = L.state;
  s.staff2.oj_nacional = STAFF.genEmployee('oj_nacional', 0.7);
  const zona = String(PCF.DATA.country || '');
  const r = L.expeditionStart(zona);
  delete s.staff2.oj_nacional;   /* despedido a mitad del viaje */
  ligaWeek(L, 15);
  const viva = L.expeditionFor(zona);
  const log = (s.expLog || []).find(g => g.zone === zona);
  const noticia = (s.news || []).find(n => n.key === 'La expedición de ojeo a {zone} queda en nada: el ojeador abandonó el club.');
  return { ok: r && r.ok === true, muerta: !viva, aborted: !!(log && log.aborted), noticia: !!noticia };
}, [LIGA_WEEK_SRC]);
console.log('  abort:', JSON.stringify(abort));
check(abort.ok, 'expedición doméstica lanzada para el aborto');
check(abort.muerta && abort.aborted, 'el viaje muere con el ojeador despedido (log aborted)');
check(abort.noticia, 'la vuelta con las manos vacías sale en el diario');

/* ---------- 6. UI: enviar, cuenta atrás y retirar ---------- */
console.log('\n=== 6. UI ===');
await page.evaluate(() => {
  const s = PCF.league.state;
  if (!s.staff2.oj_nacional) s.staff2.oj_nacional = STAFF.genEmployee('oj_nacional', 0.7);
});
await page.locator('[data-open="fichar"]').first().click();
await page.waitForSelector('#modal-body .fmap', { timeout: 8000 });
await page.locator('#modal-body [data-action="fichar-map-toggle"]').click();
await page.waitForSelector('#modal-body .fmap__panel .wm__svg', { timeout: 8000 });
const domCode = await page.evaluate(() => String(PCF.DATA.country || ''));
/* dispatchEvent: el país puede dibujarse en varios paths y el primero es
   una isla diminuta que el propio SVG tapa; el pick va por data-c. */
await page.locator(`#modal-body .fmap path.wm-c[data-c="${domCode}"]`).first().dispatchEvent('click');
await page.waitForSelector('#modal-body [data-action="fichar-exp"]', { timeout: 8000 });
const side0 = await page.evaluate(() => document.querySelector('#modal-body .fmap__side').textContent);
check(/Enviar expedición/.test(side0), `UI: el país elegido ofrece «Enviar expedición»`);
await page.locator('#modal-body [data-action="fichar-exp"]').first().click();
await page.waitForTimeout(500);
const uiExp = await page.evaluate(() => {
  const L = PCF.league;
  const zona = String(PCF.DATA.country || '');
  const ex = L.expeditionFor(zona);
  const side = document.querySelector('#modal-body .fmap__side').textContent;
  return {
    viva: !!ex, left: ex ? ex.dur - ex.weeks : -1,
    enCurso: /Expedición en curso/.test(side),
    cuenta: /quedan \d+ semanas/.test(side),
    retirar: document.querySelectorAll('#modal-body [data-action="fichar-exp-stop"]').length,
  };
});
console.log('  uiExp:', JSON.stringify(uiExp));
check(uiExp.viva && uiExp.enCurso && uiExp.cuenta && uiExp.retirar > 0,
  `UI: expedición viva con cuenta atrás y retirada (${JSON.stringify(uiExp)})`);
/* sin filtro: la lista de viajes vivos en la columna */
await page.locator('#modal-body [data-action="fichar-map-clear"]').click();
await page.waitForTimeout(400);
const uiLista = await page.evaluate(() => document.querySelector('#modal-body .fmap__side').textContent);
check(/Expediciones/.test(uiLista) && /semanas/.test(uiLista),
  `UI: sin filtro la columna lista el viaje vivo`);
/* retirar desde la lista */
await page.locator('#modal-body [data-action="fichar-exp-stop"]').first().click();
await page.waitForTimeout(400);
const uiRetirada = await page.evaluate(() => !PCF.league.expeditionFor(String(PCF.DATA.country || '')));
check(uiRetirada, 'UI: retirar cancela el viaje de verdad');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

/* ---------- 7. FICHA: el informe queda a la vista ---------- */
console.log('\n=== 7. FICHA DEL INFORME ===');
const repId = await page.evaluate(() => {
  const s = PCF.league.state;
  const ids = Object.keys(s.reports || {});
  const tr = ids.map(id => (PCF.DATA.transfers || []).find(t => t.id === id))
    .filter(Boolean).find(t => s.reports[t.id].kind === 'exp');
  if (!tr) return null;
  /* presupuesto honesto para que el botón Negociar esté vivo */
  if (PCF.league.transferPrice(tr) > s.budget) s.budget = PCF.league.transferPrice(tr) + 100;
  return tr.id;
});
check(!!repId, 'hay un informe de expedición para enseñar en la ficha');
await page.locator('[data-open="fichar"]').first().click();
await page.waitForSelector('#modal-body .list .item[data-tr]', { timeout: 8000 });
const fichaUi = await page.evaluate((rid) => {
  const fila = document.querySelector(`#modal-body .item[data-tr="${rid}"]`);
  return {
    badge: fila ? fila.querySelector('.item__scouttag') && fila.querySelector('.item__scouttag').textContent.trim() : null,
    media: fila ? (fila.querySelector('.item__media') || {}).textContent.trim() : null,
  };
}, repId);
console.log('  fichaUi:', JSON.stringify(fichaUi));
check(fichaUi.badge === 'informe de expedición', `badge del informado: «${fichaUi.badge}»`);
check(fichaUi.media && /^Media \d+$/.test(fichaUi.media), `media real en la fila («${fichaUi.media}»)`);
await page.locator(`#modal-body .item[data-tr="${repId}"] [data-open="negociar"]`).first().click();
await page.waitForSelector('#modal-body .neg__head', { timeout: 8000 });
const negRep = await page.evaluate(() => {
  const el = document.querySelector('#modal-body .neg__report');
  return el ? el.textContent.trim() : null;
});
console.log('  negRep:', negRep);
check(negRep && /Informe de ojeadores/.test(negRep) && /Media \d+/.test(negRep) && /valor/.test(negRep),
  `la mesa enseña el informe guardado («${negRep}»)`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

/* ---------- 8. PERSISTENCIA byte-equal ---------- */
console.log('\n=== 8. PERSISTENCIA ===');
const persist = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const antes = JSON.stringify({ expeditions: s.expeditions, expFound: s.expFound, reports: s.reports, expLog: s.expLog, expSeq: s.expSeq });
  localStorage.setItem(key, JSON.stringify(s));
  const ok = L.load();
  const st = L.state;
  const despues = JSON.stringify({ expeditions: st.expeditions, expFound: st.expFound, reports: st.reports, expLog: st.expLog, expSeq: st.expSeq });
  return { ok, igual: antes === despues };
});
console.log('  persist:', JSON.stringify(persist));
check(persist.ok === true && persist.igual, 'expeditions/reports/expFound/expLog sobreviven al save/load byte-equal');

/* ---------- 9. i18n ---------- */
console.log('\n=== 9. i18n ===');
const i18n = await page.evaluate(() => {
  const claves = ['Expediciones', 'Enviar expedición', 'Expedición en curso', 'quedan {n} semanas',
    'Retirar', 'sin informe', 'informe de expedición', 'Informe de ojeadores',
    'Esa expedición necesita el ojeador internacional: el puesto está vacante.',
    'La expedición de ojeo regresa de {zone} con {n} informes: {names}.'];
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
