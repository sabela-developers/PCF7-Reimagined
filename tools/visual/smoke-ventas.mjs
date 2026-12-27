/* smoke-ventas.mjs — e2e de la VENTA DE JUGADORES (factory F-05,
   spec docs/factory/specs/mercado-ventas.md).

   Verifica el mercado saliente end-to-end sobre el fixture canónico
   (Málaga CF, La Liga 2000/2001):

   1. API: S.transfers {listed, offers}, exports transferList/Unlist/
      Listed/Suggest/Offers/Accept/Reject/WindowOpen/saleValueOf, cedido
      ajeno no vendible.
   2. MARCAR → OFERTA → VENDER: con pct=100 en STAFFDEF.SALES (cirugía de
      configuración, no de azar) el transferible recibe oferta en la
      primera jornada de liga; aceptar cobra el dinero, saca al jugador
      de plantilla/once/convocatoria, lo mete en el índice del
      comprador, marca la oferta 'sold' y deja noticia+ledger+feed del
      secretario.
   3. RECHAZO del usuario y CADUCIDAD de la oferta viva.
   4. NEGATIVA DEL JUGADOR: oferta inyectada a un club donde la
      gramática dice que no (signPct en espejo) → 'refused' con noticia.
   5. NO LISTADO: oferta encarecida (≥ valor·1.15) y enfado del
      cotilleado (moral −).
   6. VENTANA: transferWindowOpen() abierto en primera vuelta, cerrado
      al cruzar WINTER_ROUND+winterWeeks (cirugía de results).
   7. EMPLEADOS: el precio sugerido del secretario top es más certero
      que el de la vacante (±5% vs ±30% sobre el mismo ruido).
   8. UI: pestaña Salidas en Fichar con filas data-sale y acciones,
      chip Transferible en Plantilla, acción en la ficha.
   9. PERSISTENCIA: grabarFixture → cargarFixture conserva lista y
      ofertas.

   Uso: node tools/visual/smoke-ventas.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';
import { rm } from 'node:fs/promises';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/ventas.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Juega eventos hasta que pase la próxima jornada de liga (el tick de
   ventas corre en playLiga — las copas no cuentan). */
const LIGA_WEEK_SRC = `function ligaWeek(L, maxEv) {
  const r0 = (L.state.results || []).length;
  let n = 0;
  while (n < (maxEv || 15) && (L.state.results || []).length === r0) {
    if (!L.playNext()) break;
    n++;
  }
  return { ev: n, round: (L.state.results || []).length };
}`;

/* ---------- 1. API y estado ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  return {
    transfers: s.transfers && typeof s.transfers === 'object' && Array.isArray(s.transfers.offers),
    fns: ['transferList', 'transferUnlist', 'transferListed', 'transferSuggest', 'transferOffers',
      'transferAccept', 'transferReject', 'transferWindowOpen', 'saleValueOf']
      .every(k => typeof L[k] === 'function'),
    salesCfg: !!(window.STAFFDEF && STAFFDEF.SALES),
    winOpen: L.transferWindowOpen(),
    staff2: Object.keys(s.staff2 || {}),
  };
});
check(api.transfers, 'S.transfers no existe o malformed');
check(api.fns, 'exports de ventas incompletos');
check(api.salesCfg, 'STAFFDEF.SALES ausente');
check(api.winOpen === true, 'ventana cerrada al arranque (debería ser verano)');
console.log('staff2:', api.staff2.join(', '));

/* ---------- 2. Marcar → oferta → vender ---------- */
const venta = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const out = {};
  const candidato = s.squad.slice().sort((a, b) => b.med - a.med).find(p => !p.loanFrom && p.pos !== 'POR')
    || s.squad.find(p => !p.loanFrom);
  out.candidato = { id: candidato.id, name: candidato.name, pos: candidato.pos, med: candidato.med };
  /* cedido ajeno no vendible (prohibición de la spec) */
  const cedido = s.squad.find(p => p.loanFrom);
  out.cedidoBloqueado = cedido ? L.transferList(cedido.id) === false : 'sin cedidos';
  /* marcar con precio sugerido */
  out.sugerido = L.transferSuggest(candidato.id);
  out.listOk = L.transferList(candidato.id) === true;
  out.listed = L.transferListed().includes(String(candidato.id));
  out.listPrice = s.transfers.listed[candidato.id] && s.transfers.listed[candidato.id].price;
  out.valor = L.saleValueOf(candidato);
  /* cirugía de configuración: fuerza la probabilidad de la spec, no el
     azar — las reglas del mundo no se tocan, solo su reloj */
  const sales = STAFFDEF.SALES, bak = { pct: sales.pct, pctNoList: sales.pctNoList };
  sales.pct = 100; sales.pctNoList = 0;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    let n = 0;
    while (n < 8 && !(s.transfers.offers || []).some(o => o.status === 'open' && o.pid === candidato.id)) {
      ligaWeek(L, 15);
      n++;
    }
    out.jornadas = n;
    const oferta = (s.transfers.offers || []).find(o => o.status === 'open' && o.pid === candidato.id);
    out.oferta = oferta ? { id: oferta.id, clubId: oferta.clubId, clubName: oferta.clubName,
      amount: oferta.amount, value: oferta.value, week: oferta.week, expires: oferta.expires, listed: oferta.listed } : null;
    /* feed del secretario con acceso a Salidas */
    const aviso = L.deskFeed('secretario').find(a => a.act && a.act.open === 'salidas' && a.act.arg === (oferta && oferta.id));
    out.aviso = aviso ? { key: aviso.key, urg: aviso.urg } : null;
    if (oferta) {
      const money1 = s.money;
      const r = L.transferAccept(oferta.id);
      out.acceptResult = r;
      out.moneyDelta = s.money - money1;
      out.fueraSquad = !s.squad.some(p => p.id === candidato.id);
      out.fueraXi = !(s.xi || []).includes(candidato.id);
      out.fuera18 = !(s.squad18 || []).includes(candidato.id);
      out.fueraLista = !s.transfers.listed[candidato.id];
      out.status = oferta.status;
      out.enComprador = (PCF.DATA.leaguePlayers[oferta.clubId] || [])
        .some(x => x.s === (candidato.short || candidato.name) && x.pos === candidato.pos);
      out.noticia = (s.news || []).some(nv => String(nv.key).indexOf('es traspasado al') >= 0 && nv.params && nv.params.name === candidato.name);
      out.ledger = (s.ledger || []).some(l => String(l.key).indexOf('Traspaso de') === 0 && l.amount === oferta.amount);
      out.feedVenta = L.deskFeed('secretario').some(a => String(a.key).indexOf('es traspasado al') >= 0);
    }
  } finally { sales.pct = bak.pct; sales.pctNoList = bak.pctNoList; Math.random = real; }
  return out;
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  venta:', JSON.stringify(venta, null, 1));
check(venta.cedidoBloqueado !== false, 'un cedido ajeno pudo marcarse transferible');
check(venta.listOk && venta.listed, 'transferList no marcó al candidato');
check(typeof venta.sugerido === 'number' && venta.sugerido > 0, 'transferSuggest sin precio');
check(!!venta.oferta, `sin oferta por el transferible en ${venta.jornadas} jornadas`);
if (venta.oferta) {
  check(venta.oferta.listed === true, 'oferta sin marca listed');
  check(venta.oferta.amount >= venta.oferta.value * 0.6, `oferta anómala (${venta.oferta.amount} vs ${venta.oferta.value})`);
  check(venta.oferta.expires - venta.oferta.week >= 2 && venta.oferta.expires - venta.oferta.week <= 3,
    `caducidad fuera de 2-3 semanas (${venta.oferta.expires - venta.oferta.week})`);
  check(!!venta.aviso, 'sin aviso del secretario con acceso a Salidas');
  check(venta.acceptResult === true || venta.acceptResult === 'refused', `transferAccept devolvió ${venta.acceptResult}`);
  if (venta.acceptResult === true) {
    check(Math.abs(venta.moneyDelta - venta.oferta.amount) < 0.01, `caja: +${venta.moneyDelta} ≠ ${venta.oferta.amount}`);
    check(venta.fueraSquad && venta.fueraXi && venta.fuera18 && venta.fueraLista, 'el vendido quedó enganchado en squad/xi/convocatoria/lista');
    check(venta.status === 'sold', `oferta sin status sold (${venta.status})`);
    check(venta.enComprador, 'el vendido no entró en el índice del comprador');
    check(venta.noticia, 'sin noticia de traspaso en el diario');
    check(venta.ledger, 'sin asiento de traspaso en el ledger');
    check(venta.feedVenta, 'sin aviso de venta en el feed del secretario');
  }
}

/* ---------- 3. Rechazo del usuario + caducidad ---------- */
const rechazo = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, T = s.transfers;
  const out = {};
  const sales = STAFFDEF.SALES, bak = { pct: sales.pct };
  sales.pct = 100;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const libres = s.squad.filter(p => !p.loanFrom && !T.listed[p.id]).slice(0, 3);
    libres.forEach(p => L.transferList(p.id));
    let n = 0;
    while (n < 8 && !T.offers.some(o => o.status === 'open')) { ligaWeek(L, 15); n++; }
    const oferta = T.offers.find(o => o.status === 'open');
    out.oferta2 = oferta ? oferta.id : null;
    if (oferta) {
      out.rejectOk = L.transferReject(oferta.id) === true;
      out.rechazada = oferta.status === 'rejected';
      out.noVende = !!s.squad.some(p => p.id === oferta.pid);
      /* caducidad: vencen solas pasado su plazo */
      oferta.status = 'open'; // la reabrimos para probar el vencimiento
      oferta.expires = (s.results || []).length + 1;
      ligaWeek(L, 15);
      out.caducada = oferta.status === 'expired';
      out.noVendeTrasCaducar = !!s.squad.some(p => p.id === oferta.pid);
    }
  } finally { sales.pct = bak.pct; Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 41, LIGA_WEEK_SRC]);
console.log('  rechazo/caducidad:', JSON.stringify(rechazo));
check(!!rechazo.oferta2, 'sin segunda oferta para el ciclo rechazo/caducidad');
if (rechazo.oferta2) {
  check(rechazo.rejectOk && rechazo.rechazada && rechazo.noVende, 'el rechazo no marcó la oferta ni conservó al jugador');
  check(rechazo.caducada && rechazo.noVendeTrasCaducar, 'la oferta no caducó sola al vencer');
}

/* ---------- 4. Negativa del jugador ---------- */
const negativa = await page.evaluate(() => {
  const L = PCF.league, s = L.state, T = s.transfers;
  const REP = PCF.evolution && PCF.evolution.reputation;
  const p = s.squad.find(x => !x.loanFrom);
  const repUsu = L.reputationInfo().rep, year = parseInt(PCF.DATA.season, 10) || 2000;
  /* buscar un comprador donde la gramática diga NO: destino muy inferior */
  let club = null;
  (PCF.DATA.teams || []).forEach(tm => {
    if (club || !tm || tm.id === L.U || typeof tm.strength !== 'number') return;
    const pct = REP.signPct(tm.strength, repUsu, p.med);
    const roll = REP.signRoll(p.id + '|sale|' + tm.id, year);
    if (roll >= pct) club = tm;
  });
  if (!club) return { motivo: 'ningún destino produce negativa con esta plantilla' };
  T.seq = (T.seq || 0) + 1;
  const o = { id: 'so-fake-' + T.seq, pid: p.id, name: p.name, short: p.short || p.name, pos: p.pos, med: p.med, age: p.age,
    clubId: club.id, clubName: club.name, clubStr: club.strength, amount: 999, value: 500, listed: false,
    week: (s.results || []).length, expires: (s.results || []).length + 5, status: 'open' };
  T.offers.push(o);
  const r = L.transferAccept(o.id);
  const news = (s.news || []).filter(n => String(n.key).indexOf('no quiere marcharse al') >= 0);
  return { club: club.name, str: club.strength, repUsu, r, status: o.status,
    enSquad: !!s.squad.some(x => x.id === p.id), news: news.length };
});
console.log('  negativa:', JSON.stringify(negativa));
if (negativa.motivo) console.log('  (omitida:', negativa.motivo + ')');
else {
  check(negativa.r === 'refused' && negativa.status === 'refused', `el jugador no dijo que no (${negativa.r}/${negativa.status})`);
  check(negativa.enSquad, 'el que dijo que no salió de la plantilla');
  check(negativa.news >= 1, 'la negativa del jugador no dejó noticia');
}

/* ---------- 5. No listado: encarecida + enfado ---------- */
/* A/B determinista sobre la MISMA jornada: la moral también se mueve por
   el resultado del partido y eso enmascara el enfado — se juega la
   semana con anger=0, se rebobina por la vía real del save/load y se
   rejuega con la misma semilla y el anger de la spec. La diferencia de
   moral entre pasadas es exactamente el enfado del cotilleado. */
const cotilleo = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league;
  const T = () => L.state.transfers;
  /* Primer jugador libre en ORDEN DE PLANTILLA sin oferta previa: el
     forEach del motor itera la plantilla en orden y la cola abierta se
     llena de los primeros — el primero elegible gana el hueco seguro. */
  const p = L.state.squad.find(x => !x.loanFrom && !T().listed[x.id] && !T().offers.some(o => o.pid === x.id));
  if (!p) return { motivo: 'sin candidato sin ofertas previas' };
  const sales = STAFFDEF.SALES;
  const bak = { pct: sales.pct, pctNoList: sales.pctNoList, minMed: sales.minMedNoList, anger: sales.anger, angerTop: sales.angerTop };
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const snapshot = JSON.stringify(L.state);
  const dirTop = L.feedLevel('director') === 'top';
  const esperado = dirTop ? sales.angerTop : sales.anger;
  sales.pct = 0; sales.pctNoList = 100; sales.minMedNoList = 0;
  const real = Math.random;
  const juega = () => {
    Math.random = mulberry32(seed);
    try {
      let n = 0;
      while (n < 8 && !T().offers.some(o => o.status === 'open' && o.pid === p.id)) { ligaWeek(L, 15); n++; }
      return n;
    } finally { Math.random = real; }
  };
  /* Pasada A: el mundo sin enfado */
  sales.anger = 0; sales.angerTop = 0;
  const nA = juega();
  const ofA = T().offers.filter(x => x.pid === p.id).pop();
  const moralA = L.state.squad.find(x => x.id === p.id).moral;
  /* rebobina la partida por la vía real y rejuega con el enfado */
  try { localStorage.removeItem('pcf7-current'); } catch (e) {}
  localStorage.setItem(key, snapshot);
  const okLoad = L.load();
  sales.anger = bak.anger; sales.angerTop = bak.angerTop;
  const nB = juega();
  const ofB = T().offers.filter(x => x.pid === p.id).pop();
  const moralB = L.state.squad.find(x => x.id === p.id).moral;
  sales.pct = bak.pct; sales.pctNoList = bak.pctNoList; sales.minMedNoList = bak.minMed;
  return { name: p.name, nA, nB, okLoad, esperado,
    moralA, moralB, diff: moralA - moralB,
    oferta: ofB ? { amount: ofB.amount, value: ofB.value, listed: ofB.listed, status: ofB.status } : null,
    ofertaA: ofA ? { amount: ofA.amount, listed: ofA.listed } : null };
}, [PRNG_SRC, SEED + 83, LIGA_WEEK_SRC]);
console.log('  cotilleo:', JSON.stringify(cotilleo));
if (cotilleo.motivo) console.log('  (omitido:', cotilleo.motivo + ')');
else {
  check(cotilleo.okLoad === true, 'el rebobino save/load devolvió false');
  check(cotilleo.nB === cotilleo.nA, `las pasadas divergieron (${cotilleo.nA} vs ${cotilleo.nB} jornadas)`);
  check(!!cotilleo.oferta, 'sin oferta por el no listado en la pasada B');
  if (cotilleo.oferta && cotilleo.ofertaA) {
    check(cotilleo.ofertaA.amount === cotilleo.oferta.amount,
      `ofertas divergentes entre pasadas (${cotilleo.ofertaA.amount} vs ${cotilleo.oferta.amount})`);
    check(cotilleo.oferta.listed === false, 'oferta de no listado marcada como listed');
    check(cotilleo.oferta.amount >= cotilleo.oferta.value * 1.14,
      `oferta por no listado sin sobreprecio (${cotilleo.oferta.amount} vs ${cotilleo.oferta.value})`);
    check(Math.abs(cotilleo.diff - cotilleo.esperado) < 0.01,
      `el enfado del cotilleado fue ${cotilleo.diff} y no ${cotilleo.esperado} (${cotilleo.moralA} → ${cotilleo.moralB})`);
  }
}

/* ---------- 6. Ventana cerrada ---------- */
const ventana = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const WR = L.WINTER_ROUND, semanas = (window.STAFFDEF && STAFFDEF.SALES.winterWeeks) || 3;
  const bak = s.results;
  const pad = n => { s.results = new Array(n).fill(null); };
  const out = { WR, semanas, abiertaVerano: L.transferWindowOpen() };
  pad(WR); out.abiertaInvierno = L.transferWindowOpen();
  pad(WR + semanas - 1); out.ultimaInvierno = L.transferWindowOpen();
  pad(WR + semanas); out.cerrada = L.transferWindowOpen();
  s.results = bak;
  out.restaurada = L.transferWindowOpen();
  return out;
});
console.log('  ventana:', JSON.stringify(ventana));
check(ventana.abiertaVerano === true, 'verano cerrado en primera vuelta');
check(ventana.abiertaInvierno === true && ventana.ultimaInvierno === true, 'el mercado de invierno no abrió tras WINTER_ROUND');
check(ventana.cerrada === false, 'el mercado no se cerró tras la ventana de invierno');
check(ventana.restaurada === true, 'la cirugía de results no se restauró');

/* ---------- 7. Empleados: precisión del precio sugerido ---------- */
const precision = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const p = s.squad.find(x => !x.loanFrom);
  const valor = L.saleValueOf(p);
  const medir = () => Math.abs(L.transferSuggest(p.id) - valor);
  const emp = s.staff2 && s.staff2.secretario;
  const out = { valor };
  const fijaNivel = (e, lvl) => {
    const v = lvl === 10 ? 95 : lvl === 2 ? 20 : 60;
    Object.values(e.attrs || {}).forEach(a => { a.v = v; a.pot = Math.max(a.pot, v); });
    if (e.univ) { e.univ.experiencia = v; e.univ.profesionalidad = v; }
    e.level = lvl;
  };
  if (emp) {
    const copia = JSON.parse(JSON.stringify({ attrs: emp.attrs, univ: emp.univ, level: emp.level }));
    fijaNivel(emp, 10); out.dTop = medir();
    fijaNivel(emp, 2); out.dLow = medir();
    emp.attrs = copia.attrs; emp.univ = copia.univ; emp.level = copia.level;
  }
  const guard = s.staff2.secretario;
  delete s.staff2.secretario;
  out.dVac = medir();
  if (guard) s.staff2.secretario = guard;
  return out;
});
console.log('  precisión:', JSON.stringify(precision));
/* |sugerido − valor| ≤ valor·err + 2.5 (redondeo a múltiplos de 5) */
check(typeof precision.dTop === 'number' && precision.dTop <= precision.valor * 0.05 + 2.5, `top: error ${precision.dTop} > ±5% de ${precision.valor}`);
check(typeof precision.dLow === 'number' && precision.dLow <= precision.valor * 0.20 + 2.5, `bajo: error ${precision.dLow} > ±20%`);
check(typeof precision.dVac === 'number' && precision.dVac <= precision.valor * 0.30 + 2.5, `vacante: error ${precision.dVac} > ±30%`);
check(precision.dTop <= precision.dVac, 'la lectura top no es al menos tan certera como la de vacante');

/* ---------- 8. Persistencia ---------- */
await grabarFixture(page, FIXTURE_FILE);
const persist = await page.evaluate(() => JSON.stringify({
  listed: PCF.league.state.transfers.listed,
  offers: PCF.league.state.transfers.offers,
  squadN: PCF.league.state.squad.length,
}));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const persist2 = await page.evaluate(() => JSON.stringify({
  listed: PCF.league.state.transfers.listed,
  offers: PCF.league.state.transfers.offers,
  squadN: PCF.league.state.squad.length,
}));
check(okLoad === true, 'cargarFixture devolvió false');
check(persist === persist2, 'transfers no sobrevivió al save/load');
console.log('  persistencia byte-equal:', persist === persist2);
await rm(FIXTURE_FILE, { force: true });

/* ---------- 9. UI ---------- */
console.log('=== UI ===');
await page.click('[data-open="fichar"]');
await page.waitForTimeout(600);
const tabSalidas = page.locator('.opt-tab[data-arg="salidas"]');
check(await tabSalidas.count() === 1, 'sin pestaña Salidas en Fichar');
if (await tabSalidas.count()) {
  await tabSalidas.click();
  await page.waitForTimeout(500);
}
const uiSal = await page.evaluate(() => ({
  tabOn: !!document.querySelector('.opt-tab[data-arg="salidas"].is-on'),
  cards: document.querySelectorAll('#modal-body .card').length,
  saleRows: document.querySelectorAll('#modal-body [data-sale]').length,
  listedRows: document.querySelectorAll('#modal-body [data-action="transfer-unlist"]').length,
}));
console.log('  salidas UI:', JSON.stringify(uiSal));
check(uiSal.tabOn, 'la pestaña Salidas no quedó activa');
check(uiSal.saleRows >= 1, 'sin filas data-sale en Salidas');
check(uiSal.cards >= 3, 'sin tarjetas de resumen en Salidas');
check(uiSal.listedRows >= 1, 'la lista de transferibles no muestra filas accionables');

/* Plantilla: chip Transferible */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.click('[data-open="plantilla"]');
await page.waitForTimeout(600);
const chip = await page.evaluate(() => document.querySelectorAll('#modal-body .tag--sale').length);
check(chip >= 1, 'sin chip Transferible en Plantilla');

/* Ficha: acción de marcar/quitar transferible */
await page.locator('#modal-body tr.is-click[data-action="open-ficha"]').first().click();
await page.waitForTimeout(500);
const fichaUi = await page.evaluate(() => ({
  poner: document.querySelectorAll('#modal-body [data-action="transfer-list"]').length,
  quitar: document.querySelectorAll('#modal-body [data-action="transfer-unlist"]').length,
}));
console.log('  ficha UI:', JSON.stringify(fichaUi));
check(fichaUi.poner + fichaUi.quitar >= 1, 'la ficha no ofrece marcar/quitar transferible');
await page.keyboard.press('Escape');

console.log('=== RESULTADO ===');
console.log('errores JS:', errors.length, '| fallos:', fails.length);
errors.slice(0, 10).forEach(e => console.log('  ERR:', e));
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
