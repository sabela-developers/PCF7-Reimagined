/* smoke-finanzas.mjs — e2e de la BANCA DEL CLUB (factory F-09,
   spec docs/factory/specs/finanzas.md).

   Verifica créditos e inversiones end-to-end sobre el fixture canónico
   (Málaga CF, La Liga 2000/2001):

   1. API: S.finance {loans, inv, red}, exports finance/loanTerms/
      loanTake/loanPayoff/loanAmortize/invTerms/invMake/invCancel,
      STAFFDEF.FIN y los consumidores de stafftree (credito_mejor →
      loanTerms, inversiones_rentables → invTerms; los FX huérfanos del
      financiero por fin con consumidor → nodos compat de sus especies).
   2. CRÉDITO: tramos por reputación, firmar entra el principal a caja,
      cuota semanal en el ledger cada jornada y desaparición al pagar la
      última (con aviso del financiero).
   3. TOPE Y AMORTIZACIÓN: máximo de créditos vivos, amortizar cobra
      capital pendiente + penalización y libera el hueco.
   4. INVERSIÓN: una por horizonte, el dinero sale de caja, el vencimiento
      devuelve capital + rendimiento en su semana y el rescate anticipado
      devuelve el capital sin rendimiento.
   5. VACANTE: sin director financiero no hay inversión (invTerms vacío)
      ni previsión (cashForecast null).
   6. EFECTO DEL EMPLEADO (cirugía de conocimientos): credito_mejor
      rebaja el interés, inversiones_rentables sube el rendimiento y
      prevision estrecha la horquilla de la banda (±30%→±8%).
   7. NÚMEROS ROJOS: la caja en negativo acumula semanas seguidas y la
      racha se rompe al volver a positivo.
   8. PERSISTENCIA: grabarFixture → cargarFixture conserva la banca.
   9. UI: bloque en Caja, modal de tramos, inversión por la vía real y
      confirmaciones .appcf de amortizar/rescatar.

   Uso: node tools/visual/smoke-finanzas.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';
import { rm } from 'node:fs/promises';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/finanzas.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Juega eventos hasta que pase la próxima jornada de liga (el tick de
   la banca corre en playLiga — las copas no cuentan). */
const LIGA_WEEK_SRC = `function ligaWeek(L, maxEv) {
  const r0 = (L.state.results || []).length;
  let n = 0;
  while (n < (maxEv || 15) && (L.state.results || []).length === r0) {
    if (!L.playNext()) break;
    n++;
  }
  return { ev: n, round: (L.state.results || []).length };
}`;

/* ---------- 1. API, configuración y consumidores ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state, T = window.STAFFTREE;
  const fid = T && T.legacyMap ? T.legacyMap['financiero.financiacion'] : null;
  const iid = T && T.legacyMap ? T.legacyMap['financiero.inversiones'] : null;
  return {
    finance: s.finance && Array.isArray(s.finance.loans) && Array.isArray(s.finance.inv) && typeof s.finance.red === 'number',
    fns: ['finance', 'loanTerms', 'loanTake', 'loanPayoff', 'loanAmortize', 'invTerms', 'invMake', 'invCancel', 'cashForecast']
      .every(k => typeof L[k] === 'function'),
    finCfg: !!(window.STAFFDEF && STAFFDEF.FIN),
    consumerCredito: T && T.CONSUMER_OF_FX && T.CONSUMER_OF_FX.credito_mejor,
    consumerInversion: T && T.CONSUMER_OF_FX && T.CONSUMER_OF_FX.inversiones_rentables,
    consumerPrevision: T && T.CONSUMER_OF_FX && T.CONSUMER_OF_FX.prevision,
    nodoFinanciacion: fid ? { id: fid, fx: (T.nodes[fid].effects[0] || {}).key } : null,
    nodoInversiones: iid ? { id: iid, fx: (T.nodes[iid].effects[0] || {}).key } : null,
    nodoPlanificador: (T && T.legacyMap && T.legacyMap['financiero.planificador'])
      ? { id: T.legacyMap['financiero.planificador'], fx: (T.nodes[T.legacyMap['financiero.planificador']].effects[0] || {}).key } : null,
    forecast: (() => { const cf = L.cashForecast(); return cf ? { band: cf.band, margin: cf.margin, rows: cf.rows.length } : null; })(),
    rep: L.reputationInfo().rep,
    money: s.money,
    hayFinanciero: !!(s.staff2 && s.staff2.financiero),
    specFinanciero: s.staff2 && s.staff2.financiero ? s.staff2.financiero.spec : null,
  };
});
console.log('  api:', JSON.stringify(api));
check(api.finance === true, 'S.finance no existe o malformed');
check(api.fns, 'exports de la banca incompletos');
check(api.finCfg, 'STAFFDEF.FIN ausente');
check(api.consumerCredito === 'loanTerms', `credito_mejor sin consumidor loanTerms (${api.consumerCredito})`);
check(api.consumerInversion === 'invTerms', `inversiones_rentables sin consumidor invTerms (${api.consumerInversion})`);
check(api.consumerPrevision === 'cashForecast', `prevision sin consumidor cashForecast (${api.consumerPrevision})`);
check(api.nodoFinanciacion && api.nodoFinanciacion.fx === 'credito_mejor', 'la especie financiacion no generó su nodo compat');
check(api.nodoInversiones && api.nodoInversiones.fx === 'inversiones_rentables', 'la especie inversiones no generó su nodo compat');
check(api.nodoPlanificador && api.nodoPlanificador.fx === 'prevision', 'la especie planificador no generó su nodo compat');
check(api.forecast && api.forecast.rows === 3 && api.forecast.band > 0,
  `cashForecast malformed (${JSON.stringify(api.forecast)})`);

/* ---------- 2. Crédito: tramos, firma y cuotas ---------- */
console.log('=== CRÉDITO ===');
const credito = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, F = s.finance;
  const out = { rep: L.reputationInfo().rep };
  const trs = L.loanTerms();
  out.tramos = trs.map(tr => ({ amount: tr.amount, open: tr.open, rate: tr.rate, weekly: tr.weekly, total: tr.total }));
  const abierto = trs.find(tr => tr.open);
  const cerrado = trs.find(tr => !tr.open);
  out.tramoCerrado = cerrado ? { amount: cerrado.amount, needRep: cerrado.needRep, rechazado: L.loanTake(cerrado.amount) === false } : 'todos abiertos';
  if (!abierto) return { ...out, motivo: 'ningún tramo abierto con esta reputación' };
  /* firmar: el principal entra a caja y la ficha bancaria nace */
  const m0 = s.money;
  out.firmado = L.loanTake(abierto.amount) === true;
  out.delta = Math.round((s.money - m0) * 10) / 10;
  const ln = F.loans[0];
  out.ficha = ln ? { principal: ln.principal, weekly: ln.weekly, left: ln.left, rate: ln.rate } : null;
  /* cuotas: cada jornada de liga cobra una en el ledger y resta left */
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const cuotas = () => (s.ledger || []).filter(l => String(l.key).indexOf('Cuota del crédito') === 0).length;
    const antes = cuotas();
    out.cuotasPorJornada = [];
    for (let i = 0; i < 3; i++) {
      const m1 = s.money;
      ligaWeek(L, 15);
      out.cuotasPorJornada.push({ nuevas: cuotas() - antes - i, left: ln.left });
    }
    /* la última cuota cancela el crédito y deja el aviso del financiero */
    ln.left = 1;
    ligaWeek(L, 15);
    out.cerrado = F.loans.length === 0;
    out.feedCancelado = L.deskFeed('financiero').some(a => String(a.key).indexOf('Crédito cancelado') === 0);
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  credito:', JSON.stringify(credito, null, 1));
check(credito.tramos && credito.tramos.length >= 2, 'sin tramos de crédito');
if (credito.motivo) console.log('  (omitido:', credito.motivo + ')');
else {
  check(credito.tramoCerrado === 'todos abiertos' || credito.tramoCerrado.rechazado === true,
    'el banco firmó un tramo cerrado por reputación');
  check(credito.firmado, 'loanTake no firmó el tramo abierto');
  check(Math.abs(credito.delta - credito.ficha.principal) < 0.01, `el crédito no entró entero a caja (+${credito.delta} ≠ ${credito.ficha.principal})`);
  check(credito.ficha && credito.ficha.weekly > 0 && credito.ficha.left >= 1, 'la ficha del crédito nació malformed');
  const cuotas = credito.cuotasPorJornada || [];
  check(cuotas.length === 3 && cuotas.every((c, i) => c.nuevas === 1 && c.left === credito.ficha.left - i - 1),
    `las cuotas no corrieron una por jornada (${JSON.stringify(cuotas)})`);
  check(credito.cerrado === true, 'el crédito no se cerró con la última cuota');
  check(credito.feedCancelado === true, 'el financiero no avisó de la cancelación del crédito');
}

/* ---------- 3. Tope de vivos + amortización anticipada ---------- */
const tope = await page.evaluate(() => {
  const L = PCF.league, s = L.state, F = s.finance, cfg = STAFFDEF.FIN;
  const out = {};
  const trs = L.loanTerms().filter(tr => tr.open);
  out.vivosMax = cfg.loanMax;
  /* llenar el cupo: tramos distintos o el mismo repetido — el tope lo
     gobierna loanMax, no el tramo */
  while (F.loans.length < (cfg.loanMax || 2) && trs.length) {
    if (!L.loanTake(trs[F.loans.length % trs.length].amount)) break;
  }
  out.vivos = F.loans.length;
  out.extraRechazado = trs.length ? L.loanTake(trs[0].amount) === false : 'sin tramos';
  /* amortizar el primero: capital pendiente + penalización exactos */
  const ln = F.loans[0];
  if (ln) {
    const p = L.loanPayoff(ln.id);
    const m0 = s.money;
    out.payoff = p;
    out.amortizado = L.loanAmortize(ln.id) === true;
    out.delta = Math.round((s.money - m0) * 10) / 10;
    out.esperado = Math.round(-(p.capital + p.penalty) * 10) / 10;
    out.fuera = !F.loans.some(x => x.id === ln.id);
    out.asiento = (s.ledger || []).some(l => String(l.key).indexOf('Amortización anticipada del crédito') === 0);
    out.huecoLibre = trs.length ? L.loanTake(trs[0].amount) === true : 'sin tramos';
    /* amortizar un crédito que ya no existe devuelve false */
    out.zombie = L.loanAmortize(ln.id) === false;
  }
  return out;
});
console.log('  tope/amortización:', JSON.stringify(tope));
check(tope.vivos === tope.vivosMax, `el cupo de créditos no se llenó (${tope.vivos}/${tope.vivosMax})`);
check(tope.extraRechazado === true, 'se firmó un crédito por encima del tope de vivos');
if (tope.payoff) {
  check(tope.payoff.penalty > 0, 'la amortización anticipada no cobra penalización');
  check(tope.amortizado === true && tope.fuera === true, 'loanAmortize no canceló el crédito');
  check(Math.abs(tope.delta - tope.esperado) < 0.01, `la amortización cobró ${tope.delta} y no ${tope.esperado}`);
  check(tope.asiento === true, 'sin asiento de amortización en el ledger');
  check(tope.huecoLibre === true, 'el hueco amortizado no liberó el cupo de créditos');
  check(tope.zombie === true, 'amortizar un crédito inexistente no devolvió false');
}

/* ---------- 4. Inversión: plazo, vencimiento y rescate ---------- */
console.log('=== INVERSIÓN ===');
const inversion = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, F = s.finance;
  const out = { planes: L.invTerms() };
  if (!out.planes.length) return { ...out, motivo: 'sin plazos de inversión' };
  const p = out.planes[0];
  /* el dinero sale de caja al contratar; una inversión por horizonte */
  const m0 = s.money;
  out.abierta = L.invMake(5, p.weeks) === true;
  out.delta = Math.round((s.money - m0) * 10) / 10;
  out.dup = L.invMake(5, p.weeks) === false;
  const iv = F.inv[0];
  out.ficha = iv ? { amount: iv.amount, weeks: iv.weeks, y: iv.y, ends: iv.ends } : null;
  /* sin caja no se abre */
  const guard = s.money; s.money = 0.5;
  out.sinCaja = L.invMake(5, out.planes[1] ? out.planes[1].weeks : p.weeks) === false;
  s.money = guard;
  /* rescate anticipado: vuelve el capital, sin rendimiento */
  const m1 = s.money;
  out.rescatada = L.invCancel(iv.id) === true;
  out.deltaRescate = Math.round((s.money - m1) * 10) / 10;
  out.yCero = Math.abs(out.deltaRescate - iv.amount) < 0.01;
  /* vencimiento: devuelve capital + rendimiento en su semana */
  out.abierta2 = L.invMake(6, p.weeks) === true;
  const iv2 = F.inv[F.inv.length - 1];
  iv2.ends = (s.results || []).length; // cirugía de la fecha: vence ya
  const esperado = Math.round(iv2.amount * (1 + iv2.y) * 10) / 10;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try { ligaWeek(L, 15); } finally { Math.random = real; }
  out.vencida = !F.inv.some(x => x.id === iv2.id);
  out.asientoVenc = (s.ledger || []).find(l => String(l.key).indexOf('Vencimiento de la inversión') === 0);
  out.esperado = esperado;
  out.feedVenc = L.deskFeed('financiero').some(a => String(a.key).indexOf('venció') >= 0);
  return out;
}, [PRNG_SRC, SEED + 17, LIGA_WEEK_SRC]);
console.log('  inversion:', JSON.stringify(inversion, null, 1));
if (inversion.motivo) console.log('  (omitida:', inversion.motivo + ')');
else {
  check(inversion.abierta === true, 'invMake no abrió la inversión');
  check(Math.abs(inversion.delta + inversion.ficha.amount) < 0.01, `la inversión no salió entera de caja (${inversion.delta})`);
  check(inversion.dup === true, 'se abrió una segunda inversión en el mismo horizonte');
  check(inversion.sinCaja === true, 'se abrió inversión sin caja');
  check(inversion.rescatada === true && inversion.yCero === true,
    `el rescate devolvió ${inversion.deltaRescate} (debía ser el capital ${inversion.ficha.amount} sin rendimiento)`);
  check(inversion.vencida === true, 'la inversión no venció en su semana');
  check(inversion.asientoVenc && Math.abs(inversion.asientoVenc.amount - inversion.esperado) < 0.01,
    `el vencimiento devolvió ${inversion.asientoVenc && inversion.asientoVenc.amount} y no ${inversion.esperado}`);
  check(inversion.feedVenc === true, 'el financiero no avisó del vencimiento');
}

/* ---------- 5. Vacante: sin financiero no hay inversión ---------- */
const vacante = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const guard = s.staff2 && s.staff2.financiero;
  const out = { planesCon: L.invTerms().length, cfCon: !!L.cashForecast() };
  delete s.staff2.financiero;
  out.planesSin = L.invTerms().length;
  out.invBloqueada = L.invMake(5, 10) === false;
  /* el crédito sigue abierto pero al interés máximo (sin fx) */
  out.tramosSin = L.loanTerms()[0] ? L.loanTerms()[0].rate : null;
  /* y la banda se queda «sin previsión» — cashForecast devuelve null */
  out.cfSin = L.cashForecast();
  if (guard) s.staff2.financiero = guard;
  out.restaurado = L.invTerms().length === out.planesCon && !!L.cashForecast();
  return out;
});
console.log('  vacante:', JSON.stringify(vacante));
check(vacante.planesCon >= 1, 'con financiero no hay plazos de inversión');
check(vacante.planesSin === 0 && vacante.invBloqueada === true, 'la vacante no cerró la inversión');
check(vacante.cfCon === true && vacante.cfSin === null, 'la vacante no apagó la previsión (cashForecast)');
check(vacante.restaurado === true, 'la cirugía de vacante no se restauró');

/* ---------- 6. Efecto del empleado (cirugía de conocimientos) ---------- */
const efecto = await page.evaluate(() => {
  const L = PCF.league, s = L.state, T = window.STAFFTREE;
  const emp = s.staff2 && s.staff2.financiero;
  if (!emp) return { motivo: 'sin financiero en el fixture' };
  const nodoC = T.legacyMap['financiero.financiacion'];
  const nodoI = T.legacyMap['financiero.inversiones'];
  const nodoP = T.legacyMap['financiero.planificador'];
  const bak = JSON.parse(JSON.stringify({ knowledge: emp.knowledge, attrs: emp.attrs }));
  const out = { nodoC, nodoI, nodoP };
  const fija = (knowledge, attr, v) => {
    emp.knowledge = knowledge;
    if (emp.attrs[attr]) { emp.attrs[attr].v = v; emp.attrs[attr].pot = Math.max(emp.attrs[attr].pot, v); }
  };
  /* base: sin conocimientos → interés de catálogo y rendimiento base */
  fija([], 'financiacion', 50);
  out.rateBase = L.loanTerms()[0].rate;
  out.yBase = L.invTerms()[0].yield;
  out.bandBase = L.cashForecast().band;
  out.marginBase = L.cashForecast().margin;
  /* con el nodo de financiación y característica alta → interés menor;
     con el de inversiones → rendimiento mayor; con el de planificación →
     horquilla estrecha (±30% → ±8% en el techo) y antelación de rojos */
  fija([nodoC], 'financiacion', 90);
  out.rateMejor = L.loanTerms()[0].rate;
  out.tramoMejor = L.loanTerms()[0].weekly;
  fija([nodoI], 'inversiones', 90);
  out.yMejor = L.invTerms()[0].yield;
  fija([nodoP], 'planificacion', 95);
  out.bandMejor = L.cashForecast().band;
  out.marginMejor = L.cashForecast().margin;
  emp.knowledge = bak.knowledge; emp.attrs = bak.attrs;
  return out;
});
console.log('  efecto:', JSON.stringify(efecto));
if (efecto.motivo) console.log('  (omitido:', efecto.motivo + ')');
else {
  check(typeof efecto.rateMejor === 'number' && efecto.rateMejor < efecto.rateBase,
    `credito_mejor no rebajó el interés (${efecto.rateBase} → ${efecto.rateMejor})`);
  check(efecto.rateBase - efecto.rateMejor <= 3.01,
    `el descuento del interés superó los 3 ptos de la spec (${efecto.rateBase - efecto.rateMejor})`);
  check(typeof efecto.yMejor === 'number' && efecto.yMejor > efecto.yBase,
    `inversiones_rentables no subió el rendimiento (${efecto.yBase} → ${efecto.yMejor})`);
  check(efecto.yMejor - efecto.yBase <= 0.021,
    `el bonus de rendimiento superó los 2 ptos de la spec (+${efecto.yMejor - efecto.yBase})`);
  check(typeof efecto.bandMejor === 'number' && efecto.bandMejor < efecto.bandBase,
    `prevision no estrechó la horquilla (±${efecto.bandBase}% → ±${efecto.bandMejor}%)`);
  check(efecto.bandMejor >= 7.9 && efecto.bandBase <= 30.01,
    `la horquilla salió de la banda de la spec (base ${efecto.bandBase}%, top ${efecto.bandMejor}%)`);
  check(efecto.marginMejor > efecto.marginBase,
    `la antelación de rojos no creció con la planificación (${efecto.marginBase} → ${efecto.marginMejor})`);
}

/* ---------- 7. Números rojos ---------- */
const rojos = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, F = s.finance;
  const out = {};
  const guard = s.money;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    s.money = -9999; // cirugía: ni la tele ni la taquilla lo rescatan
    ligaWeek(L, 15); out.red1 = F.red;
    ligaWeek(L, 15); out.red2 = F.red;
    out.feedRojos = L.deskFeed('financiero').some(a => String(a.key).indexOf('números rojos') >= 0);
    s.money = 9000;
    ligaWeek(L, 15); out.reset = F.red;
  } finally { s.money = Math.max(s.money, 500); Math.random = real; }
  out.guard = guard;
  return out;
}, [PRNG_SRC, SEED + 29, LIGA_WEEK_SRC]);
console.log('  rojos:', JSON.stringify(rojos));
check(rojos.red1 === 1 && rojos.red2 === 2, `los rojos no cuentan semanas seguidas (${rojos.red1}/${rojos.red2})`);
check(rojos.feedRojos === true, 'el financiero no avisó de los números rojos');
check(rojos.reset === 0, 'la racha de rojos no se rompió al volver a positivo');

/* ---------- 8. Persistencia ---------- */
await grabarFixture(page, FIXTURE_FILE);
const persist = await page.evaluate(() => JSON.stringify(PCF.league.state.finance));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const persist2 = await page.evaluate(() => JSON.stringify(PCF.league.state.finance));
check(okLoad === true, 'cargarFixture devolvió false');
check(persist === persist2, 'finance no sobrevivió al save/load');
console.log('  persistencia byte-equal:', persist === persist2);
await rm(FIXTURE_FILE, { force: true });

/* ---------- 9. UI ---------- */
console.log('=== UI ===');
await page.evaluate(() => { const s = PCF.league.state; s.finance.loans = []; s.finance.inv = []; s.finance.red = 0; });
await page.click('[data-open="caja"]');
await page.waitForTimeout(600);
const uiCaja = await page.evaluate(() => ({
  bloque: [...document.querySelectorAll('#modal-body .field__label')].some(x => /Créditos e inversiones/.test(x.textContent)),
  prev: [...document.querySelectorAll('#modal-body .field__label')].some(x => /Previsión de caja/.test(x.textContent)),
  prevRows: (() => { const f = [...document.querySelectorAll('#modal-body .field')].find(x => /Previsión de caja/.test(x.textContent)); return f ? f.querySelectorAll('tbody tr').length : 0; })(),
  pedir: document.querySelectorAll('#modal-body [data-open="credito"]').length,
  inputInv: document.querySelectorAll('#modal-body input[data-invamount]').length,
  plazosInv: document.querySelectorAll('#modal-body [data-action="inv-make"]').length,
}));
console.log('  caja:', JSON.stringify(uiCaja));
check(uiCaja.bloque, 'sin bloque «Créditos e inversiones» en Caja');
check(uiCaja.prev && uiCaja.prevRows === 3, `sin banda «Previsión de caja» con sus 3 horizontes (${uiCaja.prevRows} filas)`);
check(uiCaja.pedir === 1, 'sin botón Pedir crédito');
check(uiCaja.inputInv === 1 && uiCaja.plazosInv >= 2, 'sin formulario de inversión (input + horizontes)');

/* modal de tramos: abrir y firmar uno por la vía real */
await page.click('#modal-body [data-open="credito"]');
await page.waitForTimeout(500);
const uiCredito = await page.evaluate(() => ({
  tramos: document.querySelectorAll('#modal-body [data-action="loan-take"]').length,
  firmables: document.querySelectorAll('#modal-body [data-action="loan-take"]:not([disabled])').length,
  cerrados: document.querySelectorAll('#modal-body [data-action="loan-take"][disabled]').length,
}));
console.log('  modal crédito:', JSON.stringify(uiCredito));
check(uiCredito.tramos >= 2, 'el modal no lista los tramos');
check(uiCredito.firmables >= 1, 'ningún tramo firmable en el modal');
if (uiCredito.firmables) {
  await page.click('#modal-body [data-action="loan-take"]:not([disabled])');
  await page.waitForTimeout(500);
  const firmado = await page.evaluate(() => PCF.league.state.finance.loans.length);
  check(firmado === 1, `el crédito no se firmó por la vía UI (${firmado} vivos)`);
}
/* de vuelta a Caja: la fila del crédito vivo con su botón Amortizar —
   primero hay que cerrar el modal de tramos (la cabecera queda bajo el
   overlay, como en smoke-ventas) */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.click('[data-open="caja"]');
await page.waitForTimeout(500);
const uiVivo = await page.evaluate(() => ({
  amortizar: document.querySelectorAll('#modal-body [data-action="loan-amortize"]').length,
  items: document.querySelectorAll('#modal-body .item').length,
}));
check(uiVivo.amortizar === 1, 'el crédito vivo no pintó su botón Amortizar en Caja');
/* inversión por la vía real: cantidad visible + horizonte */
const inpSel = '#modal-body input[data-invamount]';
if (await page.locator(inpSel).count()) {
  await page.fill(inpSel, '50');
  await page.click('#modal-body [data-action="inv-make"]');
  await page.waitForTimeout(500);
  const invUi = await page.evaluate(() => PCF.league.state.finance.inv.length);
  check(invUi === 1, `la inversión no se contrató por la vía UI (${invUi})`);
}
/* amortizar con confirmación .appcf */
if (uiVivo.amortizar) {
  await page.click('#modal-body [data-action="loan-amortize"]');
  await page.waitForTimeout(400);
  const cf = await page.locator('.appcf [data-appcf="yes"]').count();
  check(cf === 1, 'amortizar no preguntó por el modal de confirmación');
  if (cf) {
    await page.click('.appcf [data-appcf="yes"]');
    await page.waitForTimeout(400);
    const libre = await page.evaluate(() => PCF.league.state.finance.loans.length);
    check(libre === 0, `la amortización por UI no canceló el crédito (${libre} vivos)`);
  }
}
/* rescatar con confirmación .appcf */
const resc = await page.locator('#modal-body [data-action="inv-cancel"]').count();
check(resc === 1, 'la inversión viva no pintó su botón Rescatar en Caja');
if (resc) {
  await page.click('#modal-body [data-action="inv-cancel"]');
  await page.waitForTimeout(400);
  const cf2 = await page.locator('.appcf [data-appcf="yes"]').count();
  check(cf2 === 1, 'rescatar no preguntó por el modal de confirmación');
  if (cf2) {
    await page.click('.appcf [data-appcf="yes"]');
    await page.waitForTimeout(400);
    const libre2 = await page.evaluate(() => PCF.league.state.finance.inv.length);
    check(libre2 === 0, `el rescate por UI no cerró la inversión (${libre2})`);
  }
}
await page.keyboard.press('Escape');

console.log('=== RESULTADO ===');
console.log('errores JS:', errors.length, '| fallos:', fails.length);
errors.slice(0, 10).forEach(e => console.log('  ERR:', e));
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
