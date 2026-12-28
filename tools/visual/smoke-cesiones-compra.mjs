/* smoke-cesiones-compra.mjs — e2e del SLICE 21 de ENTRE-TEMPORADAS:
   la opción de compra en las cesiones HACIA el usuario (la pieza
   económica del préstamo que los slices 16/17/20 dejaron fuera de v1 —
   el mecanismo de las perlas: el Eto'o del Mallorca acabó en
   propiedad). Diseño medido y cerrado en docs/ENTRE-TEMPORADAS.md §6
   (bloque «Slice 21»). Verificación pre-registrada allí, punto a punto:

   1) el derive transporta optPrice exactamente en las entradas que
      pasan la puerta hash 50% recomputada independientemente en node y
      ninguna más — precio exacto marketPriceFlat(med, clave) congelado
   2) la oferta muestra la opción en la superficie de primera vuelta
   3) la materialización transporta loanOpt en la marca y el save/load
      es bit a bit
   4) la ventana comparece SOLO al cerrar la temporada — control
      negativo en primera vuelta — con el aviso en la pantalla de
      cierre
   5) ejercicio exacto: budget y money descontados al decimal como
      sign(), entrada de ledger, marca de cesión borrada, contractEnd
      exacto de la gramática contractual con la semilla del jugador,
      wage marketWage exacto, noticia factual — y el control negativo
      económico: con budget/money por debajo del precio no hay
      ejercicio (cirugía)
   6) control negativo de textura: el cedido sin opción no comparece
      en la ventana
   7) LA TRANSICIÓN: el comprado sigue en la plantilla del usuario en
      la temporada nueva, NO reaparece en el índice ligero del
      propietario ni en las noticias de vuelta, sin clave de identidad
      en el mdigest (ese canal es del que vuelve) — mientras el no
      ejercido vuelve exactamente como antes (en el mismo run: Gonzalo)
   8) save/load bit a bit en los tres momentos (ventana de primera
      vuelta, cesión en curso, post-ejercicio)
   9) i18n vivo en los 7 idiomas sin huérfanas

   Texturas naturales del Numancia en T0 (verificadas en node contra la
   gramática antes de escribir este harness): Iván Alonso (67/73, 21,
   del Alavés) lleva opción de 280 y acepta — el caso de ejercicio;
   Gonzalo de los Santos (68/72, 23, del Málaga) es cesión seca y
   acepta — el control negativo de textura y la regresión de la vuelta
   en el mismo run.

   OJO harness: el selector de temporada es un panel plegable
   ([data-ts="ypanel"]). Sale con código 1 si hay fallos. Uso:
     node tools/visual/smoke-cesiones-compra.mjs [url] */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);

/* ---------- oráculo en node con la evolution.js del juego ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const REP = EV.reputation;

const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const numSeed = seed.clubs.find(c => (c.club_name || '').includes('Numancia'));

/* marketPriceFlat es capa económica de packboot (no viaja en
   evolution.js): la oráculo copia la fórmula plana de época — 6 líneas
   puras — para recomputar el precio congelado independientemente. */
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

/* La bolsa esperada del Numancia en T0 con la gramática viva, más la
   puerta de la opción recomputada por identidad. */
function bolsaEsperada(clubSeed, year) {
  const usu = clubSeed.squad.map(p => ({ pos: p.position, med: Math.round((p.pcf || {}).media || 60) }));
  return EVP.loanMarket(seed.clubs.filter(c => c.club_wikipedia_title), keyOf(clubSeed), usu, year, []);
}
const esperada = bolsaEsperada(numSeed, 2000).map(o => {
  const optSeed = o.qid || String(o.name || '').toLowerCase();
  const gate = EV.hash(optSeed + '|copt|' + 2000) % 100;
  return {
    ...o,
    conOpcion: gate < 50,
    precioEsperado: gate < 50 ? marketPriceFlat(o.med, o.qid || o.name) : null,
  };
});
const strNum = EVP.strengthOfSquad(numSeed.squad.map(p => ({ pos: p.position, med: Math.round((p.pcf || {}).media || 60) })));
const voluntades = esperada.map(o => {
  const seedStr = (o.qid || String(o.name).toLowerCase()) + '|lin-dec|';
  const roll = REP.loanRoll(seedStr, 2000);
  const pct = REP.loanPct(strNum);
  return { qid: o.qid, name: o.name, roll, pct, acepta: roll < pct };
});

function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}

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

console.log('== smoke-cesiones-compra: La Liga 2000/01, CD Numancia ==');
console.log('  oráculo T0 Numancia:', esperada.map(o =>
  o.name + ' ' + o.med + '/' + o.pot + (o.conOpcion ? ' OPC ' + o.precioEsperado : ' seca')).join(' · ') || '(vacío)');
console.log('  voluntades T0 (pct ' + REP.loanPct(strNum) + '):',
  voluntades.map(v => v.name + ' ' + (v.acepta ? 'ACEPTA' : 'rechaza') + ' (roll ' + v.roll + ')').join(' · '));

/* la textura del harness existe por naturaleza, sin cirugía de bolsa */
const conOpcionNatural = esperada.find(o => o.conOpcion);
const secaNatural = esperada.find(o => !o.conOpcion);
check(esperada.length === 2, 'oráculo node: el Numancia recibe 2 ofertas en T0 (' + esperada.length + ')');
check(!!conOpcionNatural && !!secaNatural, 'oráculo node: la bolsa cubre las dos texturas sin cirugía (una con opción, una seca)');
check(conOpcionNatural && voluntades.find(v => v.qid === conOpcionNatural.qid).acepta,
  'oráculo node: el de la opción acepta naturalmente — el ejercicio es exigible end-to-end');
check(secaNatural && voluntades.find(v => v.qid === secaNatural.qid).acepta,
  'oráculo node: el seco acepta naturalmente — el control de textura entra en el run');
if (!conOpcionNatural || !secaNatural) finish('la textura natural no cubre el harness — revisar la puerta');
const IVAN = conOpcionNatural.qid, GONZALO = secaNatural.qid;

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
await page.locator('[data-ts="club:Q12158"]').first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

/* ================= A) DERIVE Y SUPERFICIE DE PRIMERA VUELTA ================= */
console.log('\n-- A) derive congelado y superficie de primera vuelta --');
const boot = await page.evaluate(() => ({
  booted: !!(PCF.packboot && PCF.packboot.booted()),
  season: PCF.DATA.season,
  team: PCF.DATA.userTeam,
  lm: (PCF.DATA.loanMarket || []).map(o => ({
    id: o.id, qid: o.qid, name: o.name, med: o.med, pos: o.pos, age: o.age,
    potential: o.potential, from: o.from, optPrice: typeof o.optPrice === 'number' ? o.optPrice : null,
  })),
  budget: PCF.league.state.budget,
  money: PCF.league.state.money,
}));
if (!boot.booted) finish('no arrancó la carrera de pack');
ok('arranque en liga real: ' + boot.season + ' · equipo ' + boot.team + ' · budget ' + boot.budget + ' · money ' + boot.money);

check(boot.lm.length === esperada.length, 'bolsa del payload: ' + boot.lm.length + ' ofertas (oráculo ' + esperada.length + ')');
const deriveExacto = esperada.every(e => {
  const b = boot.lm.find(x => x.qid === e.qid);
  if (!b) return false;
  if (e.conOpcion) return b.optPrice === e.precioEsperado;
  return b.optPrice === null;
});
check(deriveExacto, 'derive exacto: optPrice solo donde la puerta |copt| recomputada en node lo exige, al precio exacto marketPriceFlat congelado');
const ivanBoot = boot.lm.find(x => x.qid === IVAN);
ok('la opción del caso: ' + (ivanBoot && ivanBoot.name) + ' a ' + (ivanBoot && ivanBoot.optPrice) + ' (preacordado de época en el suelo 280 de la curva plana)');

await openView('decisiones');
await page.waitForTimeout(500);
const domA = await page.evaluate(() => ({
  txt: document.body.innerHTML,
  botonesOpt: document.querySelectorAll('[data-action="loanopt-exercise"]').length,
}));
const nOpcionesEnBolsa = esperada.filter(e => e.conOpcion).length;
const nVisibles = (domA.txt.match(/opción de compra de/g) || []).length;
check(nVisibles === nOpcionesEnBolsa, 'superficie de primera vuelta: la opción comparece en la oferta exactamente en las entradas que la llevan (' + nVisibles + '/' + nOpcionesEnBolsa + ')');
check(domA.botonesOpt === 0, 'control negativo de ventana: ningún botón de ejercicio en primera vuelta — la opción se ejerce en verano');
const controlVentana = await page.evaluate(() => PCF.league.loanOptOffers().length);
check(controlVentana === 0, 'control negativo de gramática: loanOptOffers() vacío antes del cierre (' + controlVentana + ')');

/* ================= B) MATERIALIZACIÓN DE LOS DOS ================= */
console.log('\n-- B) materialización: la marca transporta loanOpt solo donde la oferta lo llevaba --');
for (const qid of [IVAN, GONZALO]) {
  const r = await page.evaluate(q => {
    const offer = PCF.league.loanInOffers().find(o => o.qid === q);
    return offer ? PCF.league.loanInAccept(offer.id) : 'sin oferta';
  }, qid);
  check(r === true, 'aceptación natural materializa (' + qid.slice(0, 8) + '…)');
}
const matB = await page.evaluate(({ ivan, gonzalo }) => {
  const L = PCF.league;
  const pi = L.state.squad.find(x => String(x.id).indexOf(ivan) >= 0);
  const pg = L.state.squad.find(x => String(x.id).indexOf(gonzalo) >= 0);
  return {
    ivan: pi ? { id: pi.id, loanOpt: typeof pi.loanOpt === 'number' ? pi.loanOpt : null, loanFrom: pi.loanFrom || null, contractEnd: typeof pi.contractEnd } : null,
    gonzalo: pg ? { id: pg.id, loanOpt: typeof pg.loanOpt === 'number' ? pg.loanOpt : null, loanFrom: pg.loanFrom || null } : null,
  };
}, { ivan: IVAN, gonzalo: GONZALO });
check(matB.ivan && matB.ivan.loanOpt === conOpcionNatural.precioEsperado,
  'la marca del de la opción transporta loanOpt congelado exacto (' + (matB.ivan && matB.ivan.loanOpt) + ' === ' + conOpcionNatural.precioEsperado + ')');
check(matB.ivan && !!matB.ivan.loanFrom && matB.ivan.contractEnd === 'undefined',
  'el de la opción sigue siendo cedido de pleno derecho: marca completa, sin contrato');
check(matB.gonzalo && matB.gonzalo.loanOpt === null && !!matB.gonzalo.loanFrom,
  'control de textura: el seco no transporta loanOpt — sin opción en la oferta no hay compra');

/* save/load punto fijo con las dos marcas en la plantilla */
const fp1 = await page.evaluate(() => {
  PCF.league.save();
  PCF.league.load();
  PCF.league.save();
  return PCF.league.state;
});
await page.evaluate(() => { PCF.league.load(); });
const fp2 = await page.evaluate(() => PCF.league.state);
check(canon(fp1) === canon(fp2), 'save/load punto fijo bit a bit con la ventana decidida (momento 1: primera vuelta)');
const marcaTrasLoad = await page.evaluate(q => {
  const p = PCF.league.state.squad.find(x => String(x.id).indexOf(q) >= 0);
  return p ? (typeof p.loanOpt === 'number' ? p.loanOpt : null) : 'desaparecido';
}, IVAN);
check(marcaTrasLoad === conOpcionNatural.precioEsperado, 'la marca loanOpt sobrevive al save/load bit a bit');

/* ================= C) TEMPORADA VIVA ================= */
console.log('\n-- C) temporada viva: la ventana de ejercicio dormida --');
const mitad = await page.evaluate(() => {
  const L = PCF.league;
  const target = L.WINTER_ROUND;
  let guard = 60;
  while ((L.state.results || []).length < target && !L.over && guard-- > 0) L.playNext();
  return { jornadas: L.state.results.length, opt: L.loanOptOffers().length, botonesOpt: document.querySelectorAll('[data-action="loanopt-exercise"]').length };
});
check(mitad.jornadas >= 19, 'primera vuelta cruzada (jornada ' + mitad.jornadas + ')');
check(mitad.opt === 0, 'la ventana de ejercicio sigue dormida a mitad de temporada (' + mitad.opt + ')');

const fp3 = await page.evaluate(() => { PCF.league.save(); return PCF.league.state; });
await page.evaluate(() => { PCF.league.load(); });
const fp4 = await page.evaluate(() => PCF.league.state);
check(canon(fp3) === canon(fp4), 'save/load bit a bit (contenido) a mitad de temporada con las cesiones en curso (momento 2)');

/* ================= D) CIERRE: LA VENTANA Y EL EJERCICIO EXACTO ================= */
console.log('\n-- D) cierre de temporada: la ventana, los controles y el ejercicio exacto --');
const cierre = await page.evaluate(() => {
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
  return { over: L.over, jornadas: L.state.results.length };
});
if (!cierre.over) finish('la temporada no llegó a su fin');
ok('temporada cerrada (' + cierre.jornadas + ' jornadas)');

const ventana = await page.evaluate(({ ivan, gonzalo }) => {
  const offs = PCF.league.loanOptOffers();
  return {
    n: offs.length,
    ids: offs.map(o => o.id),
    ivanDentro: offs.some(o => String(o.id).indexOf(ivan) >= 0),
    gonzaloDentro: offs.some(o => String(o.id).indexOf(gonzalo) >= 0),
    afford: offs.map(o => o.afford),
    budget: PCF.league.state.budget,
    money: PCF.league.state.money,
  };
}, { ivan: IVAN, gonzalo: GONZALO });
check(ventana.n === 1 && ventana.ivanDentro, 'la ventana comparece al cerrar con exactamente el cedido con opción (' + ventana.n + ')');
check(!ventana.gonzaloDentro, 'control negativo de textura: el cedido seco NO comparece en la ventana');

/* el aviso del cierre en la pantalla de fin de temporada */
await openView('partido');
await page.waitForTimeout(900);
const aviso = await page.evaluate(() => document.body.innerHTML.indexOf('tienen opción de compra ejercitable') >= 0);
check(aviso, 'aviso del cierre: las opciones sin decidir comparecen en la pantalla de fin de temporada');

/* superficie de la ventana en decisiones: ficha, precio y botón */
await openView('decisiones');
await page.waitForTimeout(500);
const domD = await page.evaluate(() => ({
  marco: document.body.innerHTML.indexOf('Opciones de compra de los cedidos') >= 0,
  botones: document.querySelectorAll('[data-action="loanopt-exercise"]:not([disabled])').length,
  botonesTotal: document.querySelectorAll('[data-action="loanopt-exercise"]').length,
}));
check(domD.marco, 'marco «Opciones de compra de los cedidos» visible en Decisiones al cierre');
check(domD.botonesTotal === 1, 'un botón de ejercicio por cedido con opción (' + domD.botonesTotal + ')');
ok('escasez natural: budget ' + ventana.budget + ' · money ' + ventana.money + ' · precio ' + conOpcionNatural.precioEsperado + ' · afford ' + ventana.afford.join(','));

/* control negativo económico por cirugía: budget por debajo del precio */
const eco0 = await page.evaluate(() => ({ budget: PCF.league.state.budget, money: PCF.league.state.money }));
const negEcoRes = await page.evaluate(({ ivan, precio }) => {
  const L = PCF.league;
  const budget0 = L.state.budget;
  L.state.budget = precio - 1;
  const pid = 'ln-' + ivan;
  const r = L.loanOptExercise(pid);
  const afford = L.loanOptOffers().map(o => o.afford);
  L.state.budget = budget0;
  return { r, afford, budget0 };
}, { ivan: IVAN, precio: conOpcionNatural.precioEsperado });
check(negEcoRes.r === false, 'control negativo económico: con budget por debajo del precio el ejercicio devuelve false (cirugía)');
check(negEcoRes.afford.every(a => a === false), 'la escasez queda precalculada en afford=false con budget insuficiente');

/* el botón deshabilitado con la escasez, espejo del mercado */
await page.evaluate(({ precio }) => {
  PCF.league.state.budget = precio - 1;
}, { precio: conOpcionNatural.precioEsperado });
await openView('decisiones');
await page.waitForTimeout(400);
const domEscasez = await page.evaluate(() => ({
  habilitados: document.querySelectorAll('[data-action="loanopt-exercise"]:not([disabled])').length,
  total: document.querySelectorAll('[data-action="loanopt-exercise"]').length,
}));
check(domEscasez.total === 1 && domEscasez.habilitados === 0, 'el botón comparece deshabilitado con la escasez visible (espejo del mercado)');
await page.evaluate(b0 => { PCF.league.state.budget = b0; }, negEcoRes.budget0);

/* la economía mínima exigible: si la tesorería del Numancia no llega al
   suelo 280 tras una temporada entera (club chico, textura honesta de la
   economía viva), el harness lo documenta y cubre la caja con cirugía —
   la escasez ya quedó verificada arriba como control negativo. */
const ecoFix = await page.evaluate(({ precio }) => {
  const L = PCF.league;
  const out = { money0: L.state.money, cirugia: false };
  if (L.state.money < precio) { L.state.money = precio + 100; out.cirugia = true; }
  return out;
}, { precio: conOpcionNatural.precioEsperado });
if (ecoFix.cirugia) ok('tesorería insuficiente tras la temporada (' + ecoFix.money0 + ' < ' + conOpcionNatural.precioEsperado + ') — caja cubierta con cirugía documentada para el ejercicio positivo');
else ok('tesorería honesta suficiente (' + ecoFix.money0 + ' ≥ ' + conOpcionNatural.precioEsperado + ') — ejercicio sin cirugía económica');

/* el ejercicio exacto, por la vía real del clic en la superficie */
/* la recomputación exacta lee el jugador VIVO al momento del ejercicio
   (med/age/pot pueden moverse por el entrenamiento en la temporada — la
   gramática contractual y la salarial leen al jugador de hoy, igual que
   loanOptExercise) */
const esperaEjercicio = await page.evaluate(({ ivan }) => {
  const pid = 'ln-' + ivan;
  const p = PCF.league.state.squad.find(x => x.id === pid);
  const med = p.med, age = p.age, pot = p.potential || p.med;
  return {
    budget: PCF.league.state.budget,
    money: PCF.league.state.money,
    wage: PCF.league.marketWage(med, age),
    years: PCF.evolution.contracts.yearsFor(med, age, pot, pid),
    y0: parseInt(PCF.DATA.season, 10) || 2000,
    pid,
  };
}, { ivan: IVAN });
await openView('decisiones');
await page.waitForTimeout(400);
const btnOpt = page.locator('[data-action="loanopt-exercise"]:not([disabled]):visible').first();
if (!(await btnOpt.count())) finish('el botón de ejercicio no comparece habilitado en la superficie');
await btnOpt.click();
await page.waitForTimeout(700);

const postEj = await page.evaluate(({ ivan, gonzalo, pid }) => {
  const L = PCF.league;
  const p = L.state.squad.find(x => x.id === pid);
  const pg = L.state.squad.find(x => String(x.id).indexOf(gonzalo) >= 0);
  return {
    existe: !!p,
    loanFrom: p ? typeof p.loanFrom : 'sin jugador',
    loanOpt: p ? typeof p.loanOpt : 'sin jugador',
    contractEnd: p ? p.contractEnd : null,
    wage: p ? p.wage : null,
    budget: L.state.budget,
    money: L.state.money,
    ledgerOk: L.state.ledger.some(l => l.key === 'Fichaje en propiedad de {name}'),
    ledgerAmount: (L.state.ledger.find(l => l.key === 'Fichaje en propiedad de {name}') || {}).amount,
    noticia: L.state.news.some(n => n.key.indexOf('se queda en propiedad') >= 0),
    ventanaN: L.loanOptOffers().length,
    reejercicio: L.loanOptExercise(pid),
    gonzaloMarca: pg ? { loanFrom: typeof pg.loanFrom, loanOpt: typeof pg.loanOpt } : null,
    signed: Array.isArray(L.state.signed) ? L.state.signed.some(s => String(s).indexOf(ivan) >= 0) : false,
  };
}, { ivan: IVAN, gonzalo: GONZALO, pid: esperaEjercicio.pid });
check(postEj.existe, 'el jugador sigue en la plantilla tras el ejercicio');
check(postEj.budget === esperaEjercicio.budget - conOpcionNatural.precioEsperado,
  'budget descontado al decimal exacto como sign() (' + esperaEjercicio.budget + ' → ' + postEj.budget + ')');
check(postEj.money === esperaEjercicio.money - conOpcionNatural.precioEsperado,
  'money descontado al decimal exacto por la vía del ledger (' + esperaEjercicio.money + ' → ' + postEj.money + ')');
check(postEj.ledgerOk && postEj.ledgerAmount === -conOpcionNatural.precioEsperado,
  'entrada de ledger factual con el importe exacto en negativo (' + postEj.ledgerAmount + ')');
check(postEj.loanFrom === 'undefined' && postEj.loanOpt === 'undefined',
  'la marca de cesión borrada en caliente: loanFrom/loanOpt fuera — es un jugador más');
check(postEj.contractEnd === esperaEjercicio.y0 + esperaEjercicio.years,
  'contractEnd exacto de la gramática contractual con la semilla del jugador (' + postEj.contractEnd + ' === ' + (esperaEjercicio.y0 + esperaEjercicio.years) + ')');
check(postEj.wage === esperaEjercicio.wage, 'wage marketWage exacto del momento (' + postEj.wage + ' === ' + esperaEjercicio.wage + ')');
check(postEj.noticia, 'noticia factual del ejercicio en el diario');
check(postEj.ventanaN === 0, 'la ventana queda vacía tras el ejercicio — sin opciones pendientes');
check(postEj.reejercicio === false, 'sin doble ejercicio: la segunda llamada devuelve false (ya no hay marca)');
check(!postEj.signed, 'no entra en S.signed: lleva toda la temporada en el vestuario, no es fichaje nuevo del mercado');
check(postEj.gonzaloMarca && postEj.gonzaloMarca.loanFrom === 'string',
  'el seco conserva su marca intacta: el ejercicio del compañero no le toca');

/* save/load post-ejercicio */
const fp5 = await page.evaluate(() => { PCF.league.save(); PCF.league.load(); PCF.league.save(); return PCF.league.state; });
await page.evaluate(() => { PCF.league.load(); });
const fp6 = await page.evaluate(() => PCF.league.state);
check(canon(fp5) === canon(fp6), 'save/load punto fijo bit a bit post-ejercicio (momento 3)');

/* ================= E) LA TRANSICIÓN: ABSORCIÓN VS VUELTA ================= */
console.log('\n-- E) la transición: el comprado se queda, el seco vuelve --');
await openView('partido');
await page.waitForTimeout(900);
const btnNext = page.locator('[data-action="next-season"]:visible').first();
if (!(await btnNext.count())) finish('no comparece el botón de pasar de temporada en el cierre');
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
  btnNext.click(),
]).catch(() => {});
await page.waitForTimeout(9000);

/* OJO índice ligero: leaguePlayers incluye la plantilla del PROPIO
   usuario bajo su tid (los jugadores del usuario compiten en el
   Pichichi/Zamora de la casa — verificado por sonda: Q12158 comparece
   con Hurtado/Nagore/Kome en el arranque). La discriminación honesta es
   por tid: el comprado debe estar SOLO bajo el club del usuario y en
   NINGÚN club IA; el que vuelve debe estar en el mundo IA, nunca en el
   usuario. Y la presencia del devuelto en el índice es condicional a
   que su propietario siga en la élite compuesta: si el Málaga descendió
   en la temporada simulada, Gonzalo juega en la Segunda no observada —
   fuera del índice por construcción, no por fallo. */
const vuelta = await page.evaluate(({ ivan, gonzalo, malagaKey }) => {
  const D = PCF.DATA, L = PCF.league;
  const userTid = D.userTeam;
  const pIvan = L.state.squad.find(x => String(x.id).indexOf(ivan) >= 0);
  const pGon = L.state.squad.find(x => String(x.id).indexOf(gonzalo) >= 0);
  let bootPayload = null;
  try { bootPayload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null'); } catch (e) {}
  const md = bootPayload && bootPayload.mdigest ? bootPayload.mdigest : {};
  let claveIvan = null;
  Object.keys(md).forEach(y => {
    if (md[y] && typeof md[y]['qid|' + ivan] === 'number') claveIvan = { year: y, adj: md[y]['qid|' + ivan] };
  });
  const buscarEnLiga = (q, excluirTid) => {
    let hit = null;
    Object.keys(D.leaguePlayers || {}).forEach(tid => {
      if (excluirTid && tid === excluirTid) return;
      const h = (D.leaguePlayers[tid] || []).find(x => x.q === q);
      if (h) hit = { tid, med: h.med };
    });
    return hit;
  };
  return {
    season: D.season,
    userTid,
    ivanEnPlantilla: !!pIvan,
    ivanContractEnd: pIvan ? pIvan.contractEnd : null,
    ivanEnUser: !!(D.leaguePlayers[userTid] || []).find(x => x.q === ivan),
    ivanEnRival: buscarEnLiga(ivan, userTid),
    gonzaloEnPlantilla: !!pGon,
    gonzaloEnLiga: buscarEnLiga(gonzalo, userTid),
    malagaPresente: Object.keys(D.leaguePlayers || {}).includes(malagaKey),
    claveIvan,
    noticiasVuelta: (L.state.news || [])
      .filter(n => n.key.indexOf('vuelve al') >= 0)
      .map(n => String((n.params && n.params.name) || '')),
  };
}, { ivan: IVAN, gonzalo: GONZALO, malagaKey: 'Q8857' });
console.log('  tras la transición: temporada ' + vuelta.season +
  ' · comprado en plantilla ' + vuelta.ivanEnPlantilla +
  ' · seco en liga ' + JSON.stringify(vuelta.gonzaloEnLiga) +
  ' · Málaga en la élite ' + vuelta.malagaPresente);
check(vuelta.season !== boot.season, 'la transición se completó (temporada ' + vuelta.season + ')');
check(vuelta.ivanEnPlantilla, 'el comprado sigue en la plantilla del usuario en la temporada nueva — la absorción del mercado interior');
check(typeof vuelta.ivanContractEnd === 'number', 'su contrato sobrevive al verano (' + vuelta.ivanContractEnd + ')');
check(vuelta.ivanEnUser, 'el comprado comparece en el índice ligero bajo el club del USUARIO — es jugador del Numancia hasta para el Pichichi');
check(!vuelta.ivanEnRival, 'el comprado NO reaparece en ningún club IA de la liga compuesta — el propietario lo pierde como en cualquier venta al usuario');
check(!vuelta.claveIvan, 'sin clave qid| del comprado en el mdigest — ese canal es del que VUELVE, sin doble conteo');
check(!vuelta.gonzaloEnPlantilla, 'el seco ya no está en la plantilla — volvió al mundo exactamente como antes');
if (vuelta.malagaPresente) {
  check(!!vuelta.gonzaloEnLiga, 'el seco reaparece en la liga compuesta con el Málaga en la élite (índice ligero, regresión de la vuelta en el mismo run — ' + (vuelta.gonzaloEnLiga && vuelta.gonzaloEnLiga.tid) + ')');
} else {
  ok('el Málaga descendió en la composición simulada — el seco juega en la Segunda no observada, fuera del índice por construcción (no por fallo)');
  check(!vuelta.gonzaloEnLiga, 'coherencia: sin el Málaga en la élite el seco no comparece en el índice de Primera');
}
/* la atribución es por params.name: la key de la noticia es la plantilla
   y el nombre viaja en los parámetros */
const noticiaGonzalo = vuelta.noticiasVuelta.some(nm => nm.indexOf('Gonzalo') >= 0);
check(noticiaGonzalo, 'noticia de vuelta del seco al propietario en el diario del arranque (el retorno existe aunque el destino sea la Segunda no observada) — vueltas: ' + (vuelta.noticiasVuelta.join(' · ') || 'ninguna'));
const vueltaIvanNews = vuelta.noticiasVuelta.some(nm => nm.indexOf('Iván') >= 0);
check(!vueltaIvanNews, 'sin noticia de vuelta del comprado — no vuelve a ningún sitio, ya era del club');

/* save/load tras la transición */
const fp7 = await page.evaluate(() => { PCF.league.save(); PCF.league.load(); PCF.league.save(); return PCF.league.state; });
await page.evaluate(() => { PCF.league.load(); });
const fp8 = await page.evaluate(() => PCF.league.state);
check(canon(fp7) === canon(fp8), 'save/load punto fijo bit a bit tras la transición con el comprado en plantilla');

/* ================= F) I18N ================= */
console.log('\n-- F) i18n vivo --');
const i18n = await page.evaluate(() => {
  const cadenas = [
    'opción de compra de {n}',
    'Fichar en propiedad',
    'Opciones de compra de los cedidos',
    'cedido desde el {club} — vuelve en verano si no se ejerce la opción',
    '{n} cedidos tienen opción de compra ejercitable este verano: si no decides, vuelven a su club al pasar de temporada.',
    'Fichado en propiedad: se queda en el club.',
    '{name} se queda en propiedad: el club ejerce la opción de compra y lo ficha por {n} millones.',
    'Fichaje en propiedad de {name}',
  ];
  const langs = ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'];
  const out = {};
  langs.forEach(lg => {
    PCF.i18n.setLang(lg);
    out[lg] = cadenas.map(c => {
      const tr = PCF.i18n.t(c, { n: 2, u: 'X', name: 'Y', club: 'Z' });
      return tr === c ? 'SIN TRADUCIR' : 'ok';
    });
  });
  PCF.i18n.setLang('es');
  return out;
});
Object.keys(i18n).forEach(lg => {
  const pendientes = i18n[lg].filter(x => x === 'SIN TRADUCIR').length;
  check(pendientes === 0, 'i18n ' + lg + ': las 8 cadenas del slice traducidas (' + (8 - pendientes) + '/8)');
});

finish();
