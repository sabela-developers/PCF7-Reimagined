/* smoke-reputacion.mjs — e2e del SLICE 15 de ENTRE-TEMPORADAS:
   los consumidores reales de la reputación derivada.
   · oráculo T0 en node contra el pack real: Deportivo 80.1 / Madrid 76.1 /
     Osasuna 57.0 (el ascendido sin pp degrada a reputación = plantilla);
   · transporte end-to-end: posPrev en el payload y rep bit-exacta en vivo;
   · control negativo sin career ni pp (rep = plantilla, degradación honesta)
     y entrada sin repOrigen (transacción pura de siempre);
   · repOrigen transportado en mercado doméstico, inferior e internacional;
   · gramática: crack cerrado al chico y abierto al proyecto coronado;
   · tirada determinista por identidad+temporada, reproducible, sin granja;
   · rechazo persistido la temporada sin re-intento (dinero intacto);
   · memoria viva: career inyectado mueve la reputación en los dos signos
     sin persistir nada nuevo — re-derivación pura;
   · renovación modulada en los dos signos, con flip conductual por semilla;
   · save/load re-deriva idéntico y signRefused cruza;
   · UI: mercado marca «no quiere venir» y pantalla de club con desglose;
   · i18n vivo en los 7 idiomas de todas las cadenas nuevas.
   OJO: las entradas sintéticas del mercado usan ids barridos contra la
   gramática — la vía de consumo es la real de sign(), como en
   smoke-renovaciones. */
import { chromium } from 'playwright-core';
import { readFileSync } from 'fs';
import { createRequire } from 'module';

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
let passes = 0;
const ok = m => { passes++; console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };
function finish(fatal) {
  if (fatal) fail(fatal);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', passes, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 8).forEach(e => console.log('  JS:', e));
  if (typeof browser !== 'undefined' && browser) browser.close().catch(() => {});
  process.exit(fails.length || errors.length ? 1 : 0);
}

/* =================== PARTE NODE: oráculo T0 contra el pack =================== */
console.log('== oráculo T0 desde el pack real (node) ==');
const g = globalThis;
g.window = g;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const REPn = g.PCF.evolution.reputation;
const EVPn = g.PCF.evolution.pack;
const pack = JSON.parse(readFileSync('public/data/seasons/ESP-LL-2000-01.json', 'utf8'));
const anchors = {};
for (const [qid, label, oracle] of [['Q8760', 'Deportivo', 80.1], ['Q8682', 'Real Madrid', 76.1], ['Q10286', 'Osasuna', 57.0]]) {
  const c = pack.clubs.find(x => x.club_qid === qid);
  const S = EVPn.strengthOfSquad(c.squad);
  const r = REPn.compute({ strength: S, career: null, pp: typeof c.pp === 'number' ? c.pp : null, div: 1 });
  anchors[qid] = { S, rep: r.rep, pp: c.pp };
  check(Math.abs(r.rep - oracle) <= 0.3,
    `oráculo T0 ${label}: rep0 ${r.rep.toFixed(2)} ≈ ${oracle} (pp ${c.pp === undefined ? '—' : c.pp}, S ${S})`);
}
check(anchors.Q10286.rep === anchors.Q10286.S,
  'control negativo de arranque: Osasuna ascendido sin pp degrada a reputación = plantilla exacta');

/* =================== PARTE NAVEGADOR =================== */
const browser = await chromium.launch({ channel: 'msedge', headless: true });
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

console.log('\n== arranque de carrera: La Liga 2000/01, Deportivo (campeón vigente) ==');
await page.goto(URL, { waitUntil: 'domcontentloaded' });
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
await page.locator('[data-ts="club:Q8760"]').first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

/* ---- transporte end-to-end del arranque T0 ---- */
const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(),
  posPrev: PCF.DATA.posPrev,
  info: PCF.league.reputationInfo(),
  season: PCF.DATA.season,
}));
check(boot.booted && String(boot.booted.team || '') === 'Q8760', 'arranque Deportivo 2000/01 por el camino real');
check(boot.posPrev === 1, 'posPrev transportado al payload síncrono: el Deportivo arranca como campeón vigente (pp 1)');
check(boot.info && Math.abs(boot.info.rep - anchors.Q8760.rep) < 0.01,
  `reputación viva T0 bit-exacta con la oráculo node (${boot.info && boot.info.rep.toFixed(2)} == ${anchors.Q8760.rep.toFixed(2)})`);
check(boot.info && boot.info.memory === false && typeof boot.info.rhist === 'number',
  'arranque T0: sin memoria propia, la pp del pack actúa como única temporada de memoria real');

/* ---- control negativo de la gramática pura ---- */
const ctrl = await page.evaluate(() => {
  const REP = PCF.evolution.reputation;
  return {
    sinNada: REP.compute({ strength: 70, career: null, pp: null, div: 1 }),
    impl1: REP.impl(1, 1), impl20: REP.impl(20, 1), implSeg: REP.impl(1, 2),
  };
});
check(ctrl.sinNada.rep === 70 && ctrl.sinNada.rhist === null && ctrl.sinNada.memory === false,
  'control negativo sin career ni pp: reputación = plantilla a pelo (fábrica y legados degradan honesto)');
check(Math.abs(ctrl.impl1 - 82.1) < 0.15 && ctrl.impl1 - ctrl.implSeg === 13,
  'fuerza implícita de posiciones: campeón ~82.1 y devaluación de Segunda exacta en 13');

/* ---- repOrigen transportado en las tres especies del mercado ---- */
const transporte = await page.evaluate(() => {
  const D = PCF.DATA;
  const esDom = t => !t.leagueCountry || String(t.leagueCountry) === String(D.country);
  const domBase = (D.transfers || []).filter(t => !t.scout && esDom(t));
  const dom = domBase.filter(t => typeof t.repOrigen === 'number' && isFinite(t.repOrigen));
  const inf = (D.transfers || []).filter(t => t.scout === 'inferior');
  const intl = (D.transfers || []).filter(t => t.leagueCountry && String(t.leagueCountry) !== String(D.country));
  const madrid = (D.transfers || []).filter(t => /madrid/i.test(t.club || ''));
  const domScout = (D.transfers || []).filter(t => t.scout && t.scout !== 'inferior' && esDom(t));
  return {
    total: (D.transfers || []).length,
    dom: dom.length,
    domTotal: domBase.length,
    domScoutConRep: domScout.filter(t => typeof t.repOrigen === 'number').length,
    domScoutTotal: domScout.length,
    infConRep: inf.filter(t => typeof t.repOrigen === 'number').length,
    infTotal: inf.length,
    intlConRep: intl.filter(t => typeof t.repOrigen === 'number').length,
    intlTotal: intl.length,
    madridReps: [...new Set(madrid.map(t => t.repOrigen))],
    sinRep: (D.transfers || []).filter(t => typeof t.repOrigen !== 'number').length,
  };
});
check(transporte.dom === transporte.domTotal && transporte.dom >= 8,
  `el mercado doméstico transporta repOrigen en TODAS sus entradas (${transporte.dom}/${transporte.domTotal})`);
check(transporte.domScoutConRep === transporte.domScoutTotal,
  `las especies de ojeo (joven/raro/extra) también transportan la fuerza del club vendedor (${transporte.domScoutConRep}/${transporte.domScoutTotal})`);
check(transporte.madridReps.length === 1 && transporte.madridReps[0] === anchors.Q8682.S,
  `la fuerza del club vendedor es exactamente strengthOfSquad del pack vivo (Madrid: ${transporte.madridReps[0]} == ${anchors.Q8682.S})`);
check(transporte.infTotal === 0 || transporte.infConRep === transporte.infTotal,
  `las entradas de ojeo inferior llevan la misma regla (${transporte.infConRep}/${transporte.infTotal})`);
check(transporte.intlTotal > 0 && transporte.intlConRep === transporte.intlTotal,
  `las entradas internacionales traen la fuerza del digest regenerado (${transporte.intlConRep}/${transporte.intlTotal})`);

/* ---- gramática de fichajes: cerrado al chico, abierto al coronado ---- */
const grama = await page.evaluate(() => {
  const REP = PCF.evolution.reputation;
  return {
    chico: REP.signPct(57, 79, 88),
    coronado: REP.signPct(84, 79, 88),
    paritario: REP.signPct(79, 79, 75),
    nivel: REP.signPct(79, 79, 88),
    rollA: REP.signRoll('xx-test-1', 2000),
    rollA2: REP.signRoll('xx-test-1', 2000),
    rollB: REP.signRoll('xx-test-1', 2001),
  };
});
check(grama.chico <= 5, `crack del grande cerrado al chico: pct ${grama.chico} ≤ 5 (3% irreducible, nunca prohibición)`);
check(grama.coronado >= 60, `crack del grande abierto al proyecto coronado: pct ${grama.coronado} ≥ 60`);
check(grama.nivel > grama.paritario, 'el término de nivel premia al crack inquieto sobre el jugador corriente');
check(grama.rollA === grama.rollA2, 'tirada determinista por identidad+temporada: reproducible bit a bit');

/* ---- consumidor real: entradas sintéticas barridas contra la gramática ---- */
const casos = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, REP = PCF.evolution.reputation;
  const rep = L.reputationInfo().rep;
  const seasonYear = parseInt(D.season, 10) || 2000;
  /* repOrigen 75 / med 80 → pct = 50 + 4·(rep−75) + 2·5 — zona media donde
     existen ids de los dos signos para cualquier rep razonable. */
  const repOrigen = 75, med = 80;
  const pct = REP.signPct(rep, repOrigen, med);
  const scan = want => {
    for (let i = 0; i < 400; i++) {
      const id = 'xx-sign-test-' + i;
      const refuses = REP.signRoll(id, seasonYear) >= pct;
      if (refuses === want) return { id, roll: REP.signRoll(id, seasonYear) };
    }
    return null;
  };
  const acc = scan(false), rej = scan(true);
  if (!acc || !rej) return { broken: 'sin ids de los dos signos' };
  const mk = (id) => ({
    id, name: 'Prueba Voluntad ' + id.slice(-3), short: 'Voluntad', pos: 'MED',
    med, age: 26, nat: 'ESP', club: 'Club Origen Sintético', price: 5,
    repOrigen, leagueCountry: D.country,
  });
  D.transfers.push(mk(acc.id), mk(rej.id));
  /* entrada inferior sintética con tirada de rechazo: misma regla que las grandes */
  const infScan = (() => {
    for (let i = 400; i < 800; i++) {
      const id = 'xx-sign-inf-' + i;
      if (REP.signRoll(id, seasonYear) >= pct) return id;
    }
    return null;
  })();
  if (infScan) {
    D.transfers.push({
      id: infScan, name: 'Juvenil Voluntad', short: 'J. Voluntad', pos: 'DEL',
      med: 62, age: 17, nat: 'ESP', club: 'Cantera Origen', price: 1,
      repOrigen, scout: 'inferior', youthId: 'y-xx-sign-inf', potential: 80,
      leagueCountry: D.country,
    });
  }
  /* entrada legada SIN repOrigen: la transacción pura de siempre, sin voluntad */
  D.transfers.push({
    id: 'xx-sign-legacy', name: 'Legado Sin Dato', short: 'Legado', pos: 'DEF',
    med: 99, age: 25, nat: 'ESP', club: 'Fábrica', price: 1, leagueCountry: D.country,
  });
  L.state.budget += 5000;
  L.state.money += 5000;
  return { pct, rep, accId: acc.id, rejId: rej.id, accRoll: acc.roll, rejRoll: rej.roll, infId: infScan, seasonYear };
});
if (casos.broken) finish('barrido de ids roto: ' + casos.broken);
ok(`casos barridos: acepta «${casos.accId}» (tirada ${casos.accRoll} < ${casos.pct}), rechaza «${casos.rejId}» (tirada ${casos.rejRoll} ≥ ${casos.pct})`);

const firmas = await page.evaluate((casos) => {
  const L = PCF.league, S = L.state;
  const squad0 = S.squad.length;
  const rAcc = L.sign(casos.accId);
  const squad1 = S.squad.length;
  const money1 = S.money, budget1 = S.budget;
  const rRej = L.sign(casos.rejId);
  const money2 = S.money, budget2 = S.budget;
  const refusedPersisted = S.signRefused.includes(casos.rejId);
  const rRej2 = L.sign(casos.rejId);
  const money3 = S.money, budget3 = S.budget;
  const rInf = casos.infId ? L.sign(casos.infId) : 'sin-id';
  const rLegacy = L.sign('xx-sign-legacy');
  const squadEnd = S.squad.length;
  return {
    rAcc, squad1, squad0, money1, budget1,
    rRej, money2, budget2, refusedPersisted, rRej2, money3, budget3,
    rInf, infPersisted: casos.infId ? S.signRefused.includes(casos.infId) : null,
    rLegacy, squadEnd,
    accPresent: !!L.player('f' + casos.accId),
    rejPresent: !!L.player('f' + casos.rejId),
    legacyPresent: !!L.player('fxx-sign-legacy'),
    news: S.news.map(n => n.key).join('\n'),
  };
}, casos);
check(firmas.rAcc === true && firmas.accPresent && firmas.squad1 === firmas.squad0 + 1,
  'fichaje aceptado por la vía real: entra en la plantilla viva');
check(firmas.rRej === 'refused' && firmas.refusedPersisted && !firmas.rejPresent,
  'fichaje rechazado: la respuesta del jugador se impone al dinero y queda persistida');
check(Math.abs(firmas.money2 - firmas.money1) < 0.001 && Math.abs(firmas.budget2 - firmas.budget1) < 0.001,
  'el rechazo no cobra nada: dinero y presupuesto intactos tras la negativa');
check(Math.abs(firmas.money3 - firmas.money2) < 0.001 && Math.abs(firmas.budget3 - firmas.budget2) < 0.001,
  'el re-intento cortocircuitado tampoco cobra ni re-tira: contabilidad congelada');
check(firmas.rRej2 === 'refused' && firmas.squadEnd - firmas.squad1 <= 1,
  'sin granja de re-intentos: la segunda llamada se cortocircuita sin re-tirada');
check(firmas.news.includes('{name} no quiere fichar por el {u}: prefiere seguir en el {club}.'),
  'noticia factual del rechazo en el diario');
check(casos.infId ? (firmas.rInf === 'refused' && firmas.infPersisted) : true,
  'el ojeo inferior usa la misma regla de voluntad: el juvenil también dice que no');
check(firmas.rLegacy === true && firmas.legacyPresent,
  'degradación honesta: la entrada sin repOrigen (med 99 inclausulable) firma como la transacción pura de siempre');
const moneyRejExact = await page.evaluate((casos) => {
  const L = PCF.league, S = L.state;
  /* presupuesto/caja tras la tanda: solo los dos fichajes aceptados movieron dinero */
  const firmados = S.signed.length;
  return { firmados, refusedCount: S.signRefused.length };
}, casos);
check(moneyRejExact.firmados === 2 && moneyRejExact.refusedCount >= (casos.infId ? 2 : 1),
  `contabilidad de la tanda: 2 fichajes firmados y ${moneyRejExact.refusedCount} negativas persistidas`);

/* ---- memoria viva: el career mueve la reputación en los dos signos ---- */
const memoria = await page.evaluate(() => {
  const L = PCF.league, S = L.state, REP = PCF.evolution.reputation;
  const t0 = L.reputationInfo();
  const mkHist = (positions, comps) => ({
    seasons: positions.length,
    history: positions.map((pos, i) => ({
      season: (1997 + i) + '/' + (1998 + i), div: 1, league: 'La Liga',
      pos, pts: 70, pg: 20, pe: 10, pp: 8, gf: 60, gc: 40,
    })),
    palmares: (comps || []).map((comp, i) => ({ season: (1997 + i) + '/' + (1998 + i), comp, name: 'Liga' })),
    money: 1000,
  });
  const careerCampeon = mkHist([1, 1, 2], ['liga', 'liga', null].filter(Boolean));
  const careerFracaso = mkHist([15, 16, 14], []);
  S.career = careerCampeon;
  const campeon = L.reputationInfo();
  S.career = careerFracaso;
  const fracaso = L.reputationInfo();
  /* la referencia exacta: mismo cálculo por la gramática pura */
  const refCampeon = REP.compute({ strength: PCF.evolution.pack.strengthOfSquad(S.squad), career: careerCampeon, pp: 1, div: 1 });
  const crackPctCampeon = REP.signPct(campeon.rep, 79, 88);
  const crackPctFracaso = REP.signPct(fracaso.rep, 79, 88);
  S.career = null;
  const restaurado = L.reputationInfo();
  return { t0: t0.rep, campeon, fracaso, refCampeon, crackPctCampeon, crackPctFracaso, restaurado: restaurado.rep };
});
check(memoria.campeon.memory === true && memoria.campeon.rep > memoria.t0,
  `memoria viva: el proyecto coronado supera el arranque T0 (${memoria.campeon.rep.toFixed(1)} > ${memoria.t0.toFixed(1)})`);
check(memoria.fracaso.rep < memoria.t0,
  `memoria viva en el otro signo: el fracaso sostenido hunde la reputación (${memoria.fracaso.rep.toFixed(1)} < ${memoria.t0.toFixed(1)})`);
check(Math.abs(memoria.campeon.rep - memoria.refCampeon.rep) < 0.001,
  'la derivación runtime es exactamente la gramática pura: nada se persiste, todo se re-deriva');
check(memoria.crackPctCampeon - memoria.crackPctFracaso >= 40,
  `la construcción abre el mercado de cracks: pct ${memoria.crackPctFracaso} (fracaso) → ${memoria.crackPctCampeon} (coronado)`);
check(Math.abs(memoria.restaurado - memoria.t0) < 0.001,
  'sin career la reputación vuelve a ser la del arranque T0 — cero estado oculto');

/* ---- renovación modulada por reputación en los dos signos ---- */
const renov = await page.evaluate(() => {
  const L = PCF.league, S = L.state, REP = PCF.evolution.reputation, CTR = PCF.evolution.contracts;
  const rep = L.reputationInfo().rep;
  const fCrackPequeno = REP.renewalFactor(88, 60);
  const fCrackMedio = REP.renewalFactor(88, rep);
  const fCorriente = REP.renewalFactor(Math.max(60, Math.round(rep - 20)), rep);
  /* flip conductual: una semilla que acepta sin factor pero rechaza con el
     factor del crack en club pequeño — barrida honesta contra la gramática */
  const year = 2001, age = 27;
  let flip = null;
  for (let i = 0; i < 900; i++) {
    const seed = 'xx-flip-' + i;
    const sinFactor = CTR.rejectsRenewal(seed, year, age, 1);
    const conFactor = CTR.rejectsRenewal(seed, year, age, 2);
    if (!sinFactor && conFactor) { flip = { seed, roll: PCF.evolution.hash(seed + '|rnw-dec|' + year) % 100, base: CTR.refusalPct(age) }; break; }
  }
  /* integración runtime: jugador sintético en último año, factor en la vista */
  const med = 88;
  S.squad.push({
    id: 'xx-rnw-rep', num: 91, name: 'Crack Reputado', short: 'Crack', raw: 'Crack Reputado',
    pos: 'DEL', med, age: 26, nat: 'ESP', moral: 90, form: 95, injured: 0,
    potential: med, wage: 2, contractEnd: L.contractTargetYear(),
  });
  const info = L.renewalInfo('xx-rnw-rep');
  const factorEsperado = REP.renewalFactor(med, L.reputationInfo().rep);
  return {
    rep, fCrackPequeno, fCrackMedio, fCorriente, flip,
    infoFactor: info && info.factor, factorEsperado,
    renewable: info && info.renewable,
  };
});
check(renov.fCrackPequeno === 2 && renov.fCrackMedio > 1,
  `el crack en club pequeño se quiere ir: factor techo ×2 en rep 60, elevado en el club vivo (${renov.fCrackMedio.toFixed(2)} > 1)`);
check(renov.fCorriente < 1, `el corriente en club grande se quiere quedar (factor ${renov.fCorriente.toFixed(2)} < 1)`);
check(!!renov.flip, renov.flip
  ? `flip conductual por semilla: «${renov.flip.seed}» acepta sin factor y rechaza con ×2 (tirada ${renov.flip.roll}, base ${renov.flip.base}%)`
  : 'existe semilla de flip conductual entre factor 1 y factor 2');
check(renov.renewable && Math.abs(renov.infoFactor - renov.factorEsperado) < 0.001,
  `renewalInfo integra el factor de la reputación viva (${renov.infoFactor} == ${renov.factorEsperado.toFixed(3)})`);
const retrocompat = await page.evaluate(() => {
  const CTR = PCF.evolution.contracts;
  /* sin el cuarto argumento la gramática del slice 14 queda bit a bit intacta */
  let iguales = 0;
  for (let i = 0; i < 200; i++) {
    const seed = 'retro-' + i;
    if (CTR.rejectsRenewal(seed, 2001, 27) === CTR.rejectsRenewal(seed, 2001, 27, 1)) iguales++;
  }
  return iguales;
});
check(retrocompat === 200, 'retrocompatibilidad: rejectsRenewal sin factor reproduce el slice 14 bit a bit (200/200)');

/* ---- save/load: re-derivación idéntica y persistencia del rechazo ---- */
const saveload = await page.evaluate(() => {
  const pick = () => ({
    info: PCF.league.reputationInfo(),
    refused: [...(PCF.league.state.signRefused || [])],
    posPrev: PCF.DATA.posPrev,
  });
  const before = pick();
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const after = pick();
  return { saved, loaded, before, after };
});
check(saveload.saved && saveload.loaded, 'save/load real ejecutado con la voluntad en curso');
check(JSON.stringify(saveload.before.info) === JSON.stringify(saveload.after.info),
  'save/load re-deriva la reputación idéntica: nunca fue estado persistido');
check(JSON.stringify(saveload.before.refused) === JSON.stringify(saveload.after.refused) && saveload.after.refused.length >= 1,
  'las negativas de la temporada cruzan el save/load — la respuesta del jugador no se re-tira');

/* ---- UI: mercado con negativa visible y pantalla de club ---- */
await closeLayers();
await page.locator('[data-open="fichar"]:visible').first().click();
await page.waitForTimeout(700);
const uiMercado = await page.evaluate((casos) => {
  const html = document.body.innerHTML;
  const items = [...document.querySelectorAll('.item')];
  const itemRej = items.find(it => it.getAttribute('data-tr') === casos.rejId);
  return {
    hayNrqv: html.includes('no quiere venir'),
    itemRej: itemRej ? itemRej.textContent.replace(/\s+/g, ' ') : null,
    botonOff: itemRej ? !!itemRej.querySelector('button[disabled]') : null,
  };
}, casos);
check(uiMercado.itemRej && uiMercado.itemRej.includes('no quiere venir'),
  'el mercado marca la negativa en la entrada rechazada el resto de la temporada');
check(uiMercado.botonOff === true, 'el botón de la entrada rechazada queda deshabilitado — no hay re-intento infinito');

await closeLayers();
/* la pantalla Club no tiene fila propia en el desk (se llega desde el
   «Ver el palmarés» del cierre de temporada): botón sintético, mismo
   patrón que smoke-historia — el data-open es delegado al documento */
await page.evaluate(() => {
  const b = document.createElement('button');
  b.setAttribute('data-open', 'club');
  document.body.appendChild(b);
  b.click();
  b.remove();
});
await page.waitForTimeout(700);
const uiClub = await page.evaluate(() => {
  const m = document.querySelector('#screen');
  const txt = m ? m.textContent.replace(/\s+/g, ' ') : '';
  const cards = m ? [...m.querySelectorAll('.card__k')].map(x => x.textContent.trim()) : [];
  return { visible: !!(m && !m.hidden), txt, cards };
});
check(uiClub.visible && uiClub.cards.includes('Prestigio deportivo') && uiClub.cards.includes('Plantilla actual') && uiClub.cards.includes('Memoria y títulos'),
  'pantalla de club: prestigio con desglose plantilla/memoria/títulos');
check(uiClub.txt.includes('Primera temporada al mando'),
  'la lectura T0 explica honestamente que la memoria arranca de la temporada pasada real');
check(uiClub.txt.includes('Aún no hay historial escrito'),
  'sin career todavía no hay historial que mostrar — la pantalla no inventa pasado');
const repShown = await page.evaluate(() => {
  const m = document.querySelector('#screen');
  const v = m ? [...m.querySelectorAll('.card')].find(c => (c.querySelector('.card__k') || {}).textContent === 'Prestigio deportivo') : null;
  return {
    shown: v ? (v.querySelector('.card__v') || {}).textContent : null,
    live: PCF.league.reputationInfo().rep,
  };
});
check(!!repShown.shown && Math.abs(parseFloat(String(repShown.shown).replace(',', '.')) - repShown.live) < 0.15,
  `el número visible es la reputación viva del momento (${repShown.shown} ≈ ${repShown.live.toFixed(1)} — subió con los fichajes: la plantilla manda)`);

/* ---- i18n vivo de todas las cadenas nuevas ---- */
await closeLayers();
const i18nAudit = await page.evaluate(() => {
  const keys = [
    '{name} no quiere fichar por el {u}: prefiere seguir en el {club}.',
    'no quiere venir', 'No quiere venir', 'Prestigio deportivo',
    'lo que el club es a ojos de los futbolistas', 'Plantilla actual',
    'la mitad del prestigio', 'Memoria y títulos', 'la otra mitad: resultados recientes',
    'El prestigio pesa tanto lo que la plantilla dice como lo que la memoria certifica: los cracks quieren venir a los clubes grandes y se quedan en los proyectos que ganan. Construir compra voluntad.',
    'Primera temporada al mando: la memoria arranca de lo que el club hizo de verdad el año pasado.',
    'Recién llegado sin historial que certificar: el prestigio es solo lo que la plantilla dice.',
    'Aún no hay historial escrito: la primera temporada se está escribiendo.',
    'Prestigio deportivo del club: plantilla, memoria de resultados y palmarés',
  ];
  const I = PCF.i18n;
  const langs = I.LANGS.map(l => l.code).filter(c => c !== 'es');
  const bad = [];
  const samples = {};
  langs.forEach(lang => {
    I.setLang(lang);
    keys.forEach(k => {
      const out = I.t(k, { name: 'X', u: 'Y', club: 'Z' });
      if (!out || out === k) bad.push(lang + ':' + k.slice(0, 40));
    });
    samples[lang] = I.t('Prestigio deportivo');
  });
  const missing = [...I.missing].filter(x => keys.includes(x));
  I.setLang('es');
  return { bad, missing, samples, nLangs: langs.length };
});
check(i18nAudit.nLangs === 7, 'el juego vive en 8 idiomas — 7 además del español');
check(i18nAudit.bad.length === 0 && i18nAudit.missing.length === 0,
  'i18n vivo: las 14 cadenas nuevas resuelven en los 7 idiomas sin fallback');
ok('muestras i18n «Prestigio deportivo»: ' + Object.entries(i18nAudit.samples).map(([k, v]) => k + '=' + v).join(' · '));

await page.screenshot({ path: 'artifacts/visual/reputacion-club.png', fullPage: false });
finish();
