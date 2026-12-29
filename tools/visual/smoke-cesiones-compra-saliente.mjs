/* smoke-cesiones-compra-saliente.mjs — e2e del SLICE 24 de ENTRE-TEMPORADAS:
   la opción de compra en las cesiones SALIENTES del usuario (la dirección
   del propietario — la pieza más invasiva documentada en §6 del slice 21:
   canal de dinero hacia el usuario a través de la transición más
   protección contra la herida pasiva). Diseño cerrado en
   docs/ENTRE-TEMPORADAS.md §6 tras la medición
   (tools/visual/mide-cesiones-compra-saliente.mjs + la sonda real).
   Verificación pre-registrada allí:

   A) VENTANA DE VERANO (navegador, cirugía de elegibilidad guiada por el
      oráculo de tiradas — el escaneo previo en node eligió el club):
      · la opción comparece exactamente en los candidatos que pasan la
        puerta hash |copts| recomputada independientemente y ninguno más
      · precio exacto marketPriceFlat(med viva, semilla) congelado
      · superficie: la cláusula visible ANTES de aceptar
      · la aceptación transporta loanOpt exacto en S.loanOut
      · save/load bit a bit en la ventana

   B) IDA (transición a la temporada de la cesión):
      · payload.userLoans hornea loanOpt; bloque Cedidos muestra la
        cláusula durante la cesión
      · save/load bit a bit durante la cesión

   C) VUELTA CON EJERCICIO (transición de regreso):
      · el ejercido NO está en la plantilla nueva ni en userLoans
      · la caja es exactamente career.money + precio; el presupuesto es
        exactamente startBudget + precio
      · línea de ledger factual con el importe exacto y noticia del
        diario con el precio; la línea se pinta con su signo en Caja
      · controles negativos bit a bit contra el oráculo de medias:
        copts+fx≠+1 vuelve (Sundgren natural), loanOpt+fx+1+optex-fail
        vuelve (sintético), sin loanOpt vuelve siempre (sintético —
        el mundo de antes del slice)
      · las marcas de cesión NO quedan en los retornados (sin metadatos
        transitorios: ni loanOpt ni loanTo en la plantilla)
      · save/load bit a bit post-ejercicio
      · i18n vivo de las cadenas nuevas en los 7 idiomas

   Sujetos elegidos por escaneo node previo sobre la semilla exacta
   (contractPackSeedOf: qid tal cual — todos los sujetos tienen qid):
   · Roberto Acuña (Q353234): copts 34 PASS · fx +1 · optex 11 PASS —
     EL EJERCICIO
   · Gary Sundgren (Q1336530): copts 45 PASS · fx −1 · optex 32 PASS —
     control «la cesión no cuajó»: vuelve aunque el destino querría
   · sintéticos para fx+1+optex-fail (vuelve: el destino no se mueve) y
     cesión seca fx+1 (vuelve: sin cláusula no hay compra — el mundo
     de antes del slice)

   OJO harness: la oráculo en node evalúa la misma evolution.js que sirve
   el juego; la gramática de precios se replica con código independiente
   (hashStr de *131 — la disciplina de los instrumentos del tronco). El
   selector de temporada es un panel plegable ([data-ts="ypanel"]).
   Sale con código 1 si hay fallos. Uso:
     node tools/visual/smoke-cesiones-compra-saliente.mjs [url] */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);

/* ---------- oráculo en node con la evolution.js del juego ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;

const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');

/* réplica independiente de la gramática plana de precios (hashStr *131) */
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) & 0x7fffffff;
  return h;
}
function marketPriceFlat(med, key) {
  const h = hashStr(String(key)) % 100;
  const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
  return Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
}

/* los sujetos — semillas exactas verificadas en el escaneo previo */
const ACU = { qid: 'Q353234', nombre: 'Roberto Acuña' };     // copts 34 · fx +1 · optex 11 — EJERCE
const SUN = { qid: 'Q1336530', nombre: 'Gary Sundgren' };    // copts 45 · fx −1 · optex 32 — vuelve (no cuajó)
const LOAN_YEAR = 2001;   // contractTargetYear() al cerrar 2000/01

/* verificación de la premisa del harness en node, antes de arrancar:
   las tres tiradas exactas de los sujetos reales */
{
  const acuCopts = EV.hash(ACU.qid + '|copts|' + LOAN_YEAR) % 100;
  const acuFx = EVP.userLoanAdj(ACU.qid, LOAN_YEAR);
  const acuOptex = EV.hash(ACU.qid + '|optex|' + LOAN_YEAR) % 100;
  const sunCopts = EV.hash(SUN.qid + '|copts|' + LOAN_YEAR) % 100;
  const sunFx = EVP.userLoanAdj(SUN.qid, LOAN_YEAR);
  const sunOptex = EV.hash(SUN.qid + '|optex|' + LOAN_YEAR) % 100;
  console.log('premisa node — Acuña: copts ' + acuCopts + ' · fx ' + acuFx + ' · optex ' + acuOptex +
    ' | Sundgren: copts ' + sunCopts + ' · fx ' + sunFx + ' · optex ' + sunOptex);
  if (!(acuCopts < 50 && acuFx === 1 && acuOptex < 40)) {
    console.log('FATAL: la premisa del ejercicio cambió — el escaneo hay que rehacerlo');
    process.exit(1);
  }
  if (!(sunCopts < 50 && sunFx !== 1 && sunOptex < 40)) {
    console.log('FATAL: la premisa del control Sundgren cambió — el escaneo hay que rehacerlo');
    process.exit(1);
  }
}

/* nombres sintéticos para los controles de la vuelta — elegidos por las
   tiradas exactas contra el año de la cesión; cada control con nombre
   propio (la colisión los haría indistinguibles en la conciliación) */
function buscaNombre(pred, usados) {
  for (let i = 0; i < 4000; i++) {
    const nm = 'Test Saliente' + i + ' Ficticio';
    if (usados && usados.has(nm)) continue;
    if (pred(EVP.userLoanAdj(nm, LOAN_YEAR), EV.hash(nm + '|optex|' + LOAN_YEAR) % 100)) return nm;
  }
  return null;
}
const synthGateFail = buscaNombre((fx, ox) => fx === 1 && ox >= 40);   // con loanOpt: vuelve — el destino no se mueve
const synthSeca = buscaNombre((fx) => fx === 1, new Set([synthGateFail]));  // sin loanOpt: vuelve — el mundo pre-slice
if (!synthGateFail || !synthSeca) {
  console.log('FATAL: no se encontraron nombres sintéticos para los controles');
  process.exit(1);
}
console.log('controles sintéticos: gate-fail «' + synthGateFail + '» (fx+1, optex ' + (EV.hash(synthGateFail + '|optex|' + LOAN_YEAR) % 100) + ') · seca «' + synthSeca + '»');

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
let passes = 0;
const ok = m => { passes++; console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };
let browser;
function finish(fatal) {
  if (fatal) fail(fatal);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', passes, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 8).forEach(e => console.log('  JS:', e));
  if (browser) browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}

console.log('== smoke-cesiones-compra-saliente: La Liga 2000/01, Real Zaragoza ==');
browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

async function closeLayers() {
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(120);
    const cs = page.locator('[data-action="close-screen"]:visible');
    if (await cs.count()) await cs.first().click().catch(() => {});
    await page.waitForTimeout(120);
  }
}
async function openView(name, waitSel) {
  await closeLayers();
  await page.locator('[data-open="' + name + '"]:visible').first().click();
  if (waitSel) await page.waitForSelector(waitSel, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
}

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /zaragoza/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

const boot = await page.evaluate(() => ({
  booted: !!(PCF.packboot && PCF.packboot.booted()),
  season: PCF.DATA.season,
  squad: PCF.league.state.squad.length,
  mpf: typeof PCF.packboot.marketPriceFlat === 'function',
}));
if (!boot.booted) finish('no arrancó la carrera de pack');
ok('arranque en liga real: ' + boot.season + ' · plantilla ' + boot.squad);
check(boot.mpf, 'packboot expone marketPriceFlat — la gramática de precio no se duplica');

/* ---------- simular la temporada completa ---------- */
const played = await page.evaluate(() => {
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
  return { over: L.over, ev: L.state.ev, jornadas: L.state.results.length };
});
if (!played.over) finish('la temporada no llegó a su fin');
ok('temporada simulada: ' + played.ev + ' eventos, ' + played.jornadas + ' jornadas');

/* ---------- localizar los sujetos en la plantilla viva ---------- */
const sujetos = await page.evaluate(({ qA, qS }) => {
  const L = PCF.league;
  const porQid = q => L.state.squad.find(p => new RegExp(q).test(String(p.id)));
  const a = porQid(qA), j = porQid(qS);
  return {
    acu: a ? { id: a.id, name: a.name, med: a.med, age: a.age } : null,
    jam: j ? { id: j.id, name: j.name, med: j.med, age: j.age } : null,
  };
}, { qA: ACU.qid, qS: SUN.qid });
if (!sujetos.acu || !sujetos.jam) finish('los sujetos del escaneo no están en la plantilla del Zaragoza');
ok('sujetos localizados: «' + sujetos.acu.name + '» (med ' + sujetos.acu.med + ') y «' + sujetos.jam.name + '» (med ' + sujetos.jam.med + ')');

/* ---------- cirugía de elegibilidad (la del harness hermano): los dos
   sujetos cedibles; el resto de jóvenes fuera por share alto; controles
   de último año y mucho uso ---------- */
await page.evaluate(({ aId, jId }) => {
  const L = PCF.league;
  const S = L.state;
  const target = L.contractTargetYear();
  S.squad.forEach(p => {
    if (!S.stats) S.stats = {};
    if (!S.stats[p.id]) S.stats[p.id] = { pj: 0, g: 0 };
    if (p.id === aId || p.id === jId) {
      S.stats[p.id].pj = 0;
      p.contractEnd = target + 3;
      if (p.age == null || p.age > 23) p.age = 21;   // cirugía de elegibilidad
      return;
    }
    if (p.age == null || p.age > 23) return;
    S.stats[p.id].pj = 30;
  });
}, { aId: sujetos.acu.id, jId: sujetos.jam.id });
ok('cirugía de elegibilidad aplicada: los dos sujetos cedibles, el resto fuera');

/* ---------- A1: ofertas exactas contra la recomputación independiente,
   con la puerta |copts| y el precio congelado ---------- */
const ventana = await page.evaluate(() => {
  const L = PCF.league;
  return {
    offers: L.loanOffers().map(o => ({
      id: o.id, name: o.name, med: o.med, age: o.age, optPrice: o.optPrice || 0,
      destId: o.destId, destStr: o.destStr, accepted: o.accepted, refused: o.refused,
    })),
    squad: L.state.squad.map(p => ({ id: p.id, med: p.med })),
    target: L.contractTargetYear(),
  };
});
const reconputa = ventana.offers.map(o => {
  const sq = ventana.squad.find(x => x.id === o.id) || {};
  const ss = String(o.id || '');
  const mq = /-[py]\d+$/.test(ss) ? null : /Q\d+/.exec(ss);
  const seedStr = (mq && mq[0]) || null;
  return { id: o.id, seedStr, medViva: sq.med, gate: seedStr ? EV.hash(seedStr + '|copts|' + ventana.target) % 100 : 999 };
});
check(ventana.offers.length === 2, 'exactamente las 2 ofertas de los sujetos: ' + ventana.offers.map(o => o.name).join(' · '));
/* la puerta exacta: optPrice comparece si y solo si hash < 50 */
let puertaExacta = true, precioExacto = true;
const detallePuerta = [];
reconputa.forEach(r => {
  const of = ventana.offers.find(x => x.id === r.id);
  if (!r.seedStr) return;
  const deberia = r.gate < 50;
  const tiene = of.optPrice > 0;
  if (deberia !== tiene) { puertaExacta = false; detallePuerta.push(of.name + ':gate ' + r.gate + ' vs optPrice ' + of.optPrice); }
  if (tiene) {
    const esperado = marketPriceFlat(r.medViva, r.seedStr);
    if (of.optPrice !== esperado) { precioExacto = false; detallePuerta.push(of.name + ':precio ' + of.optPrice + '≠' + esperado); }
    if (of.med !== r.medViva) { precioExacto = false; detallePuerta.push(of.name + ':med oferta ' + of.med + '≠viva ' + r.medViva); }
  }
});
check(puertaExacta, 'la opción comparece exactamente en los candidatos que pasan la puerta |copts| y ninguno más' + (detallePuerta.length ? ' — ' + detallePuerta.join(' · ') : ''));
check(precioExacto, 'el precio congelado es exactamente marketPriceFlat(med viva, semilla) recomputado en node' + (detallePuerta.length ? ' — ' + detallePuerta.join(' · ') : ''));
const ofAcu = ventana.offers.find(o => o.id === sujetos.acu.id);
const ofJam = ventana.offers.find(o => o.id === sujetos.jam.id);
check(ofAcu && ofAcu.optPrice > 0, 'Acuña lleva opción en la oferta: ' + (ofAcu && ofAcu.optPrice));
check(ofJam && ofJam.optPrice > 0, 'Sundgren lleva opción en la oferta: ' + (ofJam && ofJam.optPrice));

/* ---------- A2: la cláusula visible ANTES de aceptar ---------- */
await openView('decisiones');
await page.waitForTimeout(400);
const uiOpt = await page.evaluate(() => {
  const txt = document.body.textContent || '';
  return {
    clausula: /opción de compra de/.test(txt),
    seccion: txt.includes('Cesiones de verano'),
  };
});
check(uiOpt.seccion, 'la vista de directiva muestra la sección «Cesiones de verano»');
check(uiOpt.clausula, 'la cláusula «opción de compra de {n}» comparece en la superficie ANTES de aceptar — la protección es la decisión informada');

/* ---------- A3: aceptación — la marca loanOpt viaja en S.loanOut ---------- */
await page.locator(`[data-action="loan-toggle"][data-arg="${sujetos.acu.id}"]`).first().click();
await page.waitForTimeout(500);
await page.locator(`[data-action="loan-toggle"][data-arg="${sujetos.jam.id}"]`).first().click();
await page.waitForTimeout(500);
const trasAceptar = await page.evaluate(() => ({
  loanOut: JSON.parse(JSON.stringify(PCF.league.state.loanOut || [])),
  target: PCF.league.contractTargetYear(),
}));
check(trasAceptar.loanOut.length === 2, 'las dos cesiones aceptadas persisten en S.loanOut: ' + trasAceptar.loanOut.length);
const loAcu = trasAceptar.loanOut.find(x => x.name === sujetos.acu.name || /Acuña/.test(x.name));
const loJam = trasAceptar.loanOut.find(x => x.name === sujetos.jam.name || /Sundgren/.test(x.name));
check(loAcu && loAcu.loanOpt === ofAcu.optPrice, 'la marca loanOpt de Acuña es exactamente el precio de la oferta: ' + (loAcu && loAcu.loanOpt) + ' vs ' + ofAcu.optPrice);
check(loJam && loJam.loanOpt === ofJam.optPrice, 'la marca loanOpt de Sundgren es exactamente el precio de la oferta: ' + (loJam && loJam.loanOpt) + ' vs ' + ofJam.optPrice);
check(loAcu && loAcu.year === trasAceptar.target, 'el año de la cesión viaja correcto: ' + (loAcu && loAcu.year));

/* ---------- A4: save/load bit a bit en la ventana ---------- */
const slVentana = await page.evaluate(() => {
  const before = JSON.stringify(PCF.league.state.loanOut);
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const after = JSON.stringify(PCF.league.state.loanOut);
  return { saved, loaded, before, after };
});
check(slVentana.saved && slVentana.loaded && slVentana.before === slVentana.after,
  'save/load bit a bit en la ventana: las marcas loanOpt cruzan exactas');

/* ---------- B: IDA — transición a la temporada de la cesión ---------- */
console.log('== B: la ida — la opción horneada en payload.userLoans ==');
await openView('partido');
await page.waitForTimeout(700);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(6000);

const postIda = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    season: PCF.DATA.season,
    plantilla: PCF.league.state.squad.length,
    userLoans: payload && Array.isArray(payload.userLoans) ? payload.userLoans.map(x => ({
      id: x.id, name: x.name, med: x.med, age: x.age, loanOpt: x.loanOpt || 0, loanToName: x.loanToName, loanYear: x.loanYear,
    })) : [],
  };
});
if (!postIda) finish('la T+1 no arrancó tras la transición');
if (postIda.season === '2001/2002') ok('la temporada de la cesión es 2001/2002'); else fail('season incorrecta: ' + postIda.season);
check(postIda.userLoans.length === 2, 'los dos cedidos viajan en payload.userLoans: ' + postIda.userLoans.length);
const ulAcu = postIda.userLoans.find(x => /Acuña/.test(x.name || ''));
const ulJam = postIda.userLoans.find(x => /Sundgren/.test(x.name || ''));
check(ulAcu && ulAcu.loanOpt === ofAcu.optPrice, 'la opción de Acuña horneada en el payload exacta: ' + (ulAcu && ulAcu.loanOpt));
check(ulJam && ulJam.loanOpt === ofJam.optPrice, 'la opción de Sundgren horneada en el payload exacta: ' + (ulJam && ulJam.loanOpt));

/* bloque Cedidos en Plantilla con la cláusula */
await openView('plantilla', '.tbl');
await page.waitForTimeout(400);
const cedidosUi = await page.evaluate(() => {
  const txt = document.body.textContent || '';
  return {
    bloque: txt.includes('Cedidos'),
    clausula: /el destino tiene opción de compra de/.test(txt),
    vuelve: /vuelve al final de la temporada/.test(txt),
  };
});
check(cedidosUi.bloque, 'el bloque «Cedidos» comparece en Plantilla durante la cesión');
check(cedidosUi.clausula, 'la cláusula visible durante la cesión: «el destino tiene opción de compra de {n}»');
check(cedidosUi.vuelve, 'la lectura honesta conserva «vuelve al final de la temporada» — la vuelta es la norma, la opción la excepción');

/* save/load bit a bit durante la cesión */
const slCesion = await page.evaluate(() => {
  const before = localStorage.getItem('pcf7-boot');
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  return { saved, loaded, mismo: before === localStorage.getItem('pcf7-boot') };
});
check(slCesion.saved && slCesion.loaded && slCesion.mismo, 'save/load bit a bit durante la cesión: payload intacto');

/* ---------- C: VUELTA CON EJERCICIO ---------- */
console.log('== C: la vuelta — ejercicio exacto y controles negativos ==');
const played2 = await page.evaluate(() => {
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
  return { over: L.over };
});
if (!played2.over) finish('la temporada de la cesión no llegó a su fin');
ok('temporada de la cesión simulada');

/* cirugía de los controles sintéticos en el payload — misma vía que el
   harness hermano: retornantes inyectados ejercitando el camino exacto;
   sus nombres se eligieron por las tiradas reales del año de la cesión */
const precioSynth = 300;
await page.evaluate(({ nGate, nSeca, loanYear, precio }) => {
  const raw = localStorage.getItem('pcf7-boot');
  const payload = JSON.parse(raw || 'null');
  if (!payload) return;
  const target = parseInt(PCF.DATA.season, 10) + 1;
  const extras = [
    { id: 'TESTSGATE', num: 61, name: nGate, short: nGate.split(' ')[0], raw: nGate,
      pos: 'MED', med: 64, age: 20, nat: 'España',
      contractEnd: target + 2, wage: 1000,
      loanTo: 'TEST', loanToName: 'Club de Pruebas', loanToStr: 48, loanYear,
      loanOpt: precio },
    { id: 'TESTSECA', num: 62, name: nSeca, short: nSeca.split(' ')[0], raw: nSeca,
      pos: 'MED', med: 64, age: 20, nat: 'España',
      contractEnd: target + 2, wage: 1000,
      loanTo: 'TEST', loanToName: 'Club de Pruebas', loanToStr: 48, loanYear },
  ];
  payload.userLoans = (payload.userLoans || []).concat(extras);
  localStorage.setItem('pcf7-boot', JSON.stringify(payload));
}, { nGate: synthGateFail, nSeca: synthSeca, loanYear: LOAN_YEAR, precio: precioSynth });
ok('controles sintéticos inyectados: uno con loanOpt y puerta fallida, uno sin cláusula');

/* estado pre-transición para la oráculo de los retornantes */
const preVuelta = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return (payload.userLoans || []).map(x => ({
    id: x.id, num: x.num, name: x.name, raw: x.raw, pos: x.pos, med: x.med, age: x.age,
    nat: x.nat, params: x.params || null, potential: x.potential || null,
    contractEnd: x.contractEnd, wage: x.wage, loanToName: x.loanToName, loanYear: x.loanYear,
    loanOpt: x.loanOpt || 0,
  }));
});

/* la oráculo de retorno del harness hermano: toPackShape replicado en lo
   que importa + evolvePlayer con el ajuste loanfx — solo para los que
   DEBEN volver (todos menos Acuña) */
function oracleRetorno(rp) {
  const s = String(rp.id || '');
  const mq = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
  const qid = mq ? mq[0] : null;
  const orig = qid ? (() => {
    for (const c of seed.clubs) {
      const hit = (c.squad || []).find(p => p.qid === qid);
      if (hit) return hit;
    }
    return null;
  })() : null;
  const seedHash = qid || String(rp.raw || rp.name || 'x');
  const adjReal = EVP.userLoanAdj(seedHash, rp.loanYear);
  const med = Math.max(40, Math.min(99, Math.round(rp.med || 65)));
  const pot = rp.potential
    ? Math.round(rp.potential)
    : orig && orig.pcf && orig.pcf.potencial_max
      ? Math.round(orig.pcf.potencial_max)
      : Math.max(med, med + ((rp.age || 30) <= 21 ? 4 : 0));
  const age = rp.age || 20;
  /* la fase ES la del original cuando existe (toPackShape exacto): un
     veterano con la edad operada en la cirugía de elegibilidad sigue
     evolucionando con su curva de veterano — la edad del runtime solo
     manda cuando el jugador no tiene origen en el pack (sintéticos) */
  const phase = orig && orig.pcf && orig.pcf.career_phase
    ? orig.pcf.career_phase
    : (age <= 23 ? 'CRECIMIENTO' : age <= 30 ? 'PRIME' : 'DECLIVE');
  const shaped = {
    name: rp.raw || rp.name,
    qid: qid || null,
    shirt: rp.num,
    position: rp.pos,
    nationality: rp.nat || null,
    birth_date: orig ? orig.birth_date : null,
    age_in_season: age,
    pcf: {
      media: med,
      potencial_max: Math.max(pot, med),
      career_phase: phase,
      params: rp.params || (orig && orig.pcf ? orig.pcf.params : null) || null,
    },
  };
  const out = EV.evolvePlayer(shaped, rp.pos, adjReal);
  return { adj: adjReal, med: out ? Math.round(out.pcf.media) : null, age: out ? out.age_in_season : null, qid, seedHash };
}

/* premisa del ejercicio en los datos vivos: Acuña con las tres tiradas,
   Jamelli fx≠+1, synthGate fx+1+optex-fail, synthSeca sin cláusula */
const premisa = preVuelta.map(rp => {
  const orc = oracleRetorno(rp);
  return { name: rp.name, loanOpt: rp.loanOpt, adj: orc.adj, seed: orc.seedHash,
    optex: EV.hash(orc.seedHash + '|optex|' + rp.loanYear) % 100 };
});
const preAcu = premisa.find(x => /Acuña/.test(x.name));
const preJam = premisa.find(x => /Sundgren/.test(x.name));
const preGate = premisa.find(x => x.name === synthGateFail);
const preSeca = premisa.find(x => x.name === synthSeca);
check(preAcu && preAcu.loanOpt > 0 && preAcu.adj === 1 && preAcu.optex < 40,
  'premisa del ejercicio en los datos vivos: Acuña loanOpt ' + (preAcu && preAcu.loanOpt) + ' · fx +1 · optex ' + (preAcu && preAcu.optex));
check(preJam && preJam.loanOpt > 0 && preJam.adj !== 1,
  'premisa del control «no cuajó»: Sundgren loanOpt ' + (preJam && preJam.loanOpt) + ' · fx ' + (preJam && preJam.adj) + ' (≠+1) — vuelve aunque el destino querría');
check(preGate && preGate.loanOpt === precioSynth && preGate.adj === 1 && preGate.optex >= 40,
  'premisa del control «puerta fallida»: fx +1 pero optex ' + (preGate && preGate.optex) + ' — vuelve porque el destino no se mueve');
check(preSeca && preSeca.loanOpt === 0 && preSeca.adj === 1,
  'premisa del control «cesión seca»: sin cláusula aunque cuajó — el mundo de antes del slice');

/* la transición de vuelta */
await openView('partido');
await page.waitForTimeout(700);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(6000);

const postVuelta = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    season: PCF.DATA.season,
    money: L.state.money,
    budget: L.state.budget,
    startBudget: PCF.DATA.startBudget,
    careerMoney: payload && payload.career && typeof payload.career.money === 'number' ? payload.career.money : null,
    squad: L.state.squad.map(p => ({
      id: p.id, name: p.name, raw: p.raw, age: p.age, med: p.med, pos: p.pos, num: p.num,
      loanOpt: p.loanOpt || 0, loanTo: p.loanTo || null,
    })),
    userLoans: payload && Array.isArray(payload.userLoans) ? payload.userLoans.length : -1,
    loanSales: payload && payload.offseason ? payload.offseason.loanSales || [] : [],
    ledger: (L.state.ledger || []).slice(0, 12).map(e => ({ key: e.key, params: e.params, amount: e.amount })),
    news: (L.state.news || []).slice(0, 40).map(n => ({ key: n.key, params: n.params })),
  };
});
if (!postVuelta) finish('la T+2 no arrancó');
if (postVuelta.season === '2002/2003') ok('la temporada de vuelta es 2002/2003'); else fail('season de vuelta incorrecta: ' + postVuelta.season);

/* C1 — el ejercicio: Acuña NO está en ninguna parte del mundo del usuario */
const acuEnSquad = postVuelta.squad.find(p => new RegExp(ACU.qid).test(p.id) || /Acuña/.test(p.name || ''));
check(!acuEnSquad, 'el ejercido NO está en la plantilla de la temporada nueva — se quedó en el destino');
check(postVuelta.userLoans <= 0, 'userLoans vacío tras la vuelta: ni ejercido ni retornantes quedan fuera — valor: ' + postVuelta.userLoans);
check(Array.isArray(postVuelta.loanSales) && postVuelta.loanSales.length === 1,
  'offseason.loanSales transporta exactamente una venta: ' + JSON.stringify(postVuelta.loanSales));
const venta = (postVuelta.loanSales || [])[0] || {};
check(venta.price === ofAcu.optPrice, 'el precio de la venta es exactamente el preacordado congelado: ' + venta.price + ' vs ' + ofAcu.optPrice);
check(typeof venta.toName === 'string' && venta.toName.length > 1, 'la venta lleva el club destino factual: «' + venta.toName + '»');

/* C2 — el canal de dinero exacto: espejo simétrico de sign() */
check(postVuelta.careerMoney != null && postVuelta.money === postVuelta.careerMoney + ofAcu.optPrice,
  'la caja es exactamente la arrastrada + precio: ' + postVuelta.careerMoney + ' + ' + ofAcu.optPrice + ' = ' + postVuelta.money);
check(postVuelta.budget === postVuelta.startBudget + ofAcu.optPrice,
  'el presupuesto de fichajes es exactamente el de partida + precio: ' + postVuelta.startBudget + ' + ' + ofAcu.optPrice + ' = ' + postVuelta.budget);
const lineaVenta = postVuelta.ledger.find(e => /Traspaso de \{name\} tras ejercerse/.test(e.key) || /Traspaso de .*tras ejercerse/.test(e.key));
check(lineaVenta && lineaVenta.amount === ofAcu.optPrice,
  'la línea de ledger factual comparece con el importe exacto: ' + (lineaVenta && lineaVenta.amount));
const newsVenta = postVuelta.news.find(n => /se queda en propiedad en el \{club\}: ejercen/.test(n.key));
check(newsVenta && newsVenta.params && newsVenta.params.n > 0,
  'la noticia factual del diario lleva el precio en presentación de época: ' + (newsVenta && newsVenta.params && newsVenta.params.n) + ' millones');

/* C3 — los controles negativos vuelven EXACTOS contra la oráculo */
const deben = [
  { rp: preVuelta.find(x => /Sundgren/.test(x.name || '')), tag: 'Sundgren (no cuajó)' },
  { rp: preVuelta.find(x => x.name === synthGateFail), tag: 'sintético puerta fallida' },
  { rp: preVuelta.find(x => x.name === synthSeca), tag: 'sintético cesión seca' },
];
let exactos = 0;
const desv = [];
deben.forEach(({ rp, tag }) => {
  if (!rp) { desv.push(tag + ':no-en-prevuelta'); return; }
  const orc = oracleRetorno(rp);
  const hit = postVuelta.squad.find(p => orc.qid
    ? (new RegExp(orc.qid).test(p.id) || p.id === orc.qid)
    : String(p.raw || p.name || '').toLowerCase() === String(rp.raw || rp.name).toLowerCase());
  if (!hit) { desv.push(tag + ':no-volvió'); return; }
  if (hit.age === orc.age && hit.med === orc.med) exactos++;
  else desv.push(tag + ':med ' + hit.med + '≠' + orc.med + '/age ' + hit.age + '≠' + orc.age);
});
check(exactos === 3,
  'los tres controles negativos vuelven EXACTOS contra la oráculo loanfx — el default pasivo intacto: ' + exactos + '/3' +
  (desv.length ? ' — desviados: ' + desv.join(' · ') : ''));

/* C4 — sin metadatos transitorios en los retornados */
const conMarcas = postVuelta.squad.filter(p => p.loanOpt || p.loanTo);
check(conMarcas.length === 0, 'ningún retornado arrastra marcas de cesión (loanOpt/loanTo borradas en la re-inyección): ' + conMarcas.length);

/* noticias de vuelta de los retornados con su textura */
const newsRet = postVuelta.news.filter(n => /vuelve de su cesión/.test(n.key));
check(newsRet.length >= 3, 'las noticias de vuelta de los tres retornados comparecen en el diario: ' + newsRet.length);
check(!postVuelta.news.some(n => /Acuña/.test((n.params && n.params.name) || '') && /vuelve de su cesión/.test(n.key)),
  'el ejercido NO tiene noticia de vuelta — la suya es la de la venta');

/* C5 — la superficie de Caja pinta la línea con su signo (PV-13:
   el detalle vive en la solapa INGRESOS) */
await openView('caja');
await page.locator('#scr-body [data-action="caja-view"][data-arg="ing"]').click().catch(() => {});
await page.waitForTimeout(500);
const cajaUi = await page.evaluate(() => {
  const txt = document.body.textContent || '';
  const html = document.body.innerHTML || '';
  return {
    linea: /Traspaso de/.test(txt) && /opción de compra/.test(txt),
    signoPositivo: /Traspaso de [^+]*opción de compra\+/.test(txt) || /num pos/.test(html),
  };
});
check(cajaUi.linea, 'la vista de Caja pinta la línea «Traspaso de … tras ejercerse la opción de compra» — el canal es visible');
check(cajaUi.signoPositivo, 'la línea se pinta con su signo positivo — el dinero entra, no sale');

/* C6 — save/load bit a bit post-ejercicio */
const slVuelta = await page.evaluate(() => {
  const before = JSON.stringify({
    squad: PCF.league.state.squad.map(p => [p.id, p.med, p.age]),
    money: PCF.league.state.money, budget: PCF.league.state.budget,
    ledger: PCF.league.state.ledger.length,
  });
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const after = JSON.stringify({
    squad: PCF.league.state.squad.map(p => [p.id, p.med, p.age]),
    money: PCF.league.state.money, budget: PCF.league.state.budget,
    ledger: PCF.league.state.ledger.length,
  });
  return { saved, loaded, before, after };
});
check(slVuelta.saved && slVuelta.loaded && slVuelta.before === slVuelta.after,
  'save/load bit a bit post-ejercicio: plantilla, caja, presupuesto y ledger cruzan exactos');

/* ---------- i18n vivo en los 7 idiomas ---------- */
const i18nAudit = await page.evaluate(() => {
  const keys = [
    'Traspaso de {name} tras ejercerse la opción de compra',
    '{name} se queda en propiedad en el {club}: ejercen la opción de compra y el club ingresa {n} millones.',
    'Cedido en el {club} — vuelve al final de la temporada; el destino tiene opción de compra de {n}',
    'opción de compra de {n}',
  ];
  const I = PCF.i18n;
  const langs = I.LANGS.map(l => l.code).filter(c => c !== 'es');
  const bad = [];
  langs.forEach(lang => {
    I.setLang(lang);
    keys.forEach(k => {
      const out = I.t(k, { name: 'X', club: 'Y', n: 2 });
      if (!out || out === k) bad.push(lang + ':' + k.slice(0, 40));
    });
  });
  const missing = [...I.missing].filter(x => keys.includes(x));
  I.setLang('es');
  return { bad, missing, total: keys.length };
});
check(i18nAudit.bad.length === 0 && i18nAudit.missing.length === 0,
  'i18n vivo: las ' + i18nAudit.total + ' cadenas de la pieza resuelven en los 7 idiomas sin fallback' +
  (i18nAudit.bad.length ? ' — malas: ' + i18nAudit.bad.slice(0, 3).join(' | ') : ''));

await page.screenshot({ path: 'artifacts/visual/cesiones-compra-saliente.png', fullPage: false }).catch(() => {});
finish();
