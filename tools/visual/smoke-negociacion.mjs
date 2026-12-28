/* smoke-negociacion.mjs — e2e del MODAL DE NEGOCIACIÓN DE FICHAJES
   (factory F-07+F-08+F-28, spec docs/factory/specs/negociacion.md).

   Verifica la negociación compartida end-to-end sobre el fixture
   canónico (Málaga CF, La Liga 2000/2001):

   1. API y estado: S.negotiations/duePayments/futureSellOn, exports
      negotiationOpen/Offer/Clause/Contract/Walk/Hint/For, buyClauseOf,
      saleHint (F-08).
   2. ACEPTADA EN ≤3 RONDAS CON DESCUENTO: oferta baja → contraoferta →
      puja a la nueva petición cierra por debajo de la apertura;
      tramo jugador con ficha ≥ referencia cierra el fichaje (jugador en
      plantilla con el sueldo y los años negociados, signed[]).
   3. RETIRADA DEL CPU POR SOBREPUJA: puja insultante → 'withdrawn' con
      veto de closedWeeks y noticia/feed.
   4. CLAUSULAZO: negotiationClause salta el tramo 1 entero (viaClause,
      agreed = buyClauseOf) y deja solo el contrato del jugador.
   5. CONTRATO RECHAZADO POR SALARIO BAJO: ficha < suelo del
      representante → 'refused'; sin director deportivo el jugador se
      enfada (signRefused) y con director no.
   6. % FUTURA VENTA: con director la variable entra en la oferta y
      abarata la demanda (askEff < ask); al firmar queda registrada en
      S.futureSellOn['f'+tid]. Sin director la variable se ignora.
   7. PLAZOS EN LEDGER: firma a 3 plazos → cuota inmediata +
      2 dues programados; el plazo golpea el ledger en su semana.
   8. NIVEL TOP vs BASE (secretario): la apertura con top descuenta
      ~8 puntos más que con bajo sobre el MISMO jugador y la misma
      serie de azar; +1 ronda y horquilla de lectura más estrecha;
      vacante = a ciegas (hint null).
   9. PENDING SIN DIRECTOR: la oferta queda enviada y el club responde
      en la siguiente jornada (negResolve en negotiationWeek).
   10. EXPIRACIÓN: la operación vence en expiresWeeks y deja veto.
   11. REVENTA (F-08, ciclo completo): fichaje negociado con 15% de
       futura venta → oferta entrante aceptada → el club origen cobra
       su parte (ledger negativo propio, caja = cifra − %, noticia,
       feed del financiero, entrada del log 'sellon') y la obligación
       desaparece; control de venta sin % cobrando la cifra entera;
       saleHint por banda (top estrecha, vacante a ciegas).
   12. UI: la fila del mercado dice Negociar y abre el modal con
       cabecera, tramo de club, historial y plazo; la puja por la vía
       UI produce contraoferta. La oferta de venta abre la otra orilla
       de la mesa (sale:): cabecera, panel del comprador, contra,
       acciones, plazo y conversación.
   13. AGENTE (F-28 §7-§9): agente determinista por id, comisión
       sembrada agreed·(feeLo+grip·rango) al entrar el tramo jugador,
       corte del director (mid → −20%), cobro en la firma con asiento
       propio en el ledger y log 'agent'/'agentfee'.
   14. AGENTE DURO + LLAMADA (F-28 §9/§10): grip ≥ agentHard encarece
       la referencia (ficha de mercado → contraoferta); la llamada en
       ventana revela una entrada oculta y garantiza el sí del jugador
       (salta la tirada de rechazo).
   15. RECOMPRA (F-28 §11-§14): la variable del tramo 1 abarata la
       demanda (puja al 96% que sin ella sería counter) y registra el
       derecho del vendedor (price = agreed·buyBackK, until = y0+2);
       el CPU lo ejecuta en ventana (pct=100 por cirugía — venta
       forzosa sin veto, ledger y noticia); la recompra a favor se
       pacta en la mesa vendedora y buyBackExercise devuelve al
       jugador con edad avanzada.
   16. PERSISTENCIA: grabarFixture → cargarFixture conserva
       negotiations/duePayments/futureSellOn/buyBack/agentCalls.

   Uso: node tools/visual/smoke-negociacion.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/negociacion.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Juega eventos hasta que pase la próxima jornada de liga (el tick de
   negociación corre en transferWeek dentro de playLiga). */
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
    negs: Array.isArray(s.negotiations),
    dues: Array.isArray(s.duePayments),
    sellOns: s.futureSellOn && typeof s.futureSellOn === 'object',
    fns: ['negotiationOpen', 'negotiationOffer', 'negotiationClause', 'negotiationContract',
      'negotiationWalk', 'negotiationHint', 'negotiationFor', 'negotiations', 'buyClauseOf',
      'saleHint']
      .every(k => typeof L[k] === 'function'),
    negCfg: !!(window.STAFFDEF && STAFFDEF.NEGOT),
    staff2: Object.keys(s.staff2 || {}),
    mercado: (PCF.DATA.transfers || []).length,
  };
});
check(api.negs && api.dues && api.sellOns, 'estado de negociación incompleto (negotiations/duePayments/futureSellOn)');
check(api.fns, 'exports de negociación incompletos');
check(api.negCfg, 'STAFFDEF.NEGOT ausente');
check(api.mercado > 0, 'mercado vacío');
console.log('staff2:', api.staff2.join(', '), '| entradas de mercado:', api.mercado);

/* Asegura director + secretario presentes (el fixture suele traerlos;
   la cirugía es de staff2 — los puestos existen en el pack). */
await page.evaluate(() => {
  const s = PCF.league.state;
  if (!s.staff2) s.staff2 = {};
  if (!s.staff2.director) s.staff2.director = { role: 'director', name: 'Prueba Director', level: 6, salary: 1 };
  if (!s.staff2.secretario) s.staff2.secretario = { role: 'secretario', name: 'Prueba Secretario', level: 6, salary: 1 };
  /* Caja de pruebas: las secciones firman varios jugadores seguidos —
     se infla el tesoro para que el alcance sea la mecánica y no el
     balance del Málaga (cirugía del escenario, como pct=100 de ventas). */
  s.budget = Math.max(s.budget, 4000);
  s.money = Math.max(s.money, 4000);
});

/* ---------- 2. Aceptada en ≤3 rondas con descuento ---------- */
console.log('=== ACEPTACIÓN CON DESCUENTO ===');
const trato = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  /* Candidato: barato, del índice, con la puerta del jugador abierta
     (la gramática REP dice sí) y asequible para la caja. */
  const REP = PCF.evolution && PCF.evolution.reputation;
  const y0 = parseInt(D.season, 10) || 2000;
  const rep = REP ? L.reputationInfo().rep : 99;
  const candidatos = (D.transfers || []).filter(t => t.scout !== 'inferior')
    .filter(t => !(s.signed || []).includes(t.id))
    .filter(t => t.price * 1.4 <= s.budget && t.price * 1.4 <= s.money)
    /* vendedor no rico: el suelo subido recorta el margen de puja
       (la sobrepuja rica se cubre en la sección de retirada) */
    .filter(t => typeof t.repOrigen !== 'number' || t.repOrigen < 78)
    .filter(t => !REP || typeof t.repOrigen !== 'number' || REP.signRoll(t.id, y0) < REP.signPct(rep, t.repOrigen, t.med))
    .sort((a, b) => a.price - b.price);
  const t = candidatos[0];
  if (!t) return { fail: 'sin candidato negociable' };
  out.candidato = { id: t.id, name: t.name, club: t.club, price: t.price, med: t.med, rep: t.repOrigen };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const n = L.negotiationOpen(t.id);
    out.abierta = n && n.status === 'open' && n.phase === 'club';
    if (!out.abierta) return { ...out, abiertoRes: typeof n === 'object' ? n.status : n };
    out.ask0 = n.ask; out.floor0 = n.floor; out.maxRounds = n.maxRounds;
    /* r1: puja por debajo de la petición → contraoferta (la mesa cede
       un paso; el 90% queda siempre por encima de la línea insultante
       del suelo del vendedor no rico). r2: cubrir la nueva petición →
       acepta. */
    let r = L.negotiationOffer(n.id, Math.round(n.ask * 0.9), { terms: 1, sellOn: 0 });
    out.r1 = r; out.ask1 = n.ask; out.rounds1 = n.rounds;
    if (r === 'counter') {
      r = L.negotiationOffer(n.id, n.ask, { terms: 1, sellOn: 0 });
      out.r2 = r; out.rounds2 = n.rounds;
    }
    out.phase = n.phase; out.agreed = n.agreed;
    out.descuentoApertura = n.agreed > 0 && n.agreed < out.ask0;
    if (n.phase === 'player') {
      const ref = L.marketWage(t.med, t.age);
      out.ref = ref;
      const rc = L.negotiationContract(n.id, Math.round(ref * 1.3 * 10) / 10, 3);
      out.contrato = rc;
      out.status = n.status;
      out.signed = (s.signed || []).includes(t.id);
      const fich = s.squad.find(p => p.id === 'f' + t.id);
      out.fichaje = fich ? { wage: fich.wage, contractEnd: fich.contractEnd } : null;
      out.years = fich ? fich.contractEnd - y0 : null;
      out.ledger = (s.ledger || []).some(l => String(l.key).indexOf('Fichaje de') === 0 && l.params && l.params.name === t.name);
      out.noticia = (s.news || []).some(nv => String(nv.key).indexOf('ficha por el') >= 0 && nv.params && nv.params.name === t.name);
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED]);
console.log(JSON.stringify(trato, null, 1));
check(!trato.fail, trato.fail || 'negociación no abierta');
check(trato.abierta, `negotiationOpen no abrió (${trato.abiertoRes || 'cerrada'})`);
check(trato.r1 === 'counter' || trato.r1 === true, `primera puja → ${trato.r1}`);
check(trato.phase === 'player', `sin tramo jugador (phase=${trato.phase})`);
check((trato.rounds1 || 0) + (trato.rounds2 || 0) <= 3, `más de 3 rondas de club (${trato.rounds1}+${trato.rounds2})`);
check(trato.descuentoApertura, `sin descuento sobre la apertura (${trato.agreed} vs ${trato.ask0})`);
check(trato.contrato === true, `contrato no cerrado (${trato.contrato})`);
if (trato.contrato === true) {
  check(trato.signed, 'el fichaje no marcó signed[]');
  check(trato.fichaje && Math.abs(trato.fichaje.wage - Math.round(trato.ref * 1.3 * 10) / 10) < 0.01,
    `el fichaje no lleva el sueldo negociado (${trato.fichaje && trato.fichaje.wage} vs ${trato.ref})`);
  check(trato.years === 3, `los años negociados no cuadran (${trato.years})`);
  check(trato.ledger, 'sin asiento de fichaje en el ledger');
  check(trato.noticia, 'sin noticia de fichaje en el diario');
}

/* ---------- 3. Retirada del CPU por sobrepuja ---------- */
console.log('=== SOBREPUJA ===');
const sobre = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const t = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
    && !(L.negotiationFor(x.id) && L.negotiationFor(x.id).status === 'open')
    && x.price * 1.4 <= s.budget);
  if (!t) return { fail: 'sin segunda entrada' };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const n = L.negotiationOpen(t.id);
    const r = L.negotiationOffer(n.id, Math.round(n.ask * 0.3), { terms: 1, sellOn: 0 });
    const week = (s.results || []).length;
    return {
      tid: t.id, r, status: n.status,
      veto: n.closedUntil - week,
      log: n.log.map(e => e.k),
      feed: L.deskFeed('secretario').some(a => String(a.key).indexOf('se retira de la negociación') >= 0 && a.params && a.params.name === t.name),
    };
  } finally { Math.random = real; }
}, [PRNG_SRC, SEED + 11]);
console.log(JSON.stringify(sobre, null, 1));
check(!sobre.fail, sobre.fail || 'sin segunda entrada');
check(sobre.r === 'withdrawn' && sobre.status === 'withdrawn', `la sobrepuja no retiró al CPU (${sobre.r}/${sobre.status})`);
check(sobre.veto >= 4, `veto corto tras la retirada (${sobre.veto} semanas)`);
check(sobre.log && sobre.log.includes('withdrawn'), 'la retirada no quedó narrada en el log');
check(sobre.feed, 'sin aviso del secretario de la retirada');
/* El veto bloquea reabrir hasta dentro de closedWeeks */
const veto = await page.evaluate(tid => PCF.league.negotiationOpen(tid), sobre.tid);
check(veto === 'locked', `el veto no bloquea la reapertura (${veto})`);

/* ---------- 4. Clausulazo ---------- */
console.log('=== CLAUSULAZO ===');
const claus = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const t = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
    && !L.negotiationFor(x.id) && x.price * 1.8 <= s.budget && x.price * 1.8 <= s.money);
  if (!t) return { fail: 'sin entrada para cláusula' };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const clause = L.buyClauseOf(t);
    const n = L.negotiationOpen(t.id);
    const r = L.negotiationClause(n.id);
    return {
      tid: t.id, name: t.name, clause, r,
      viaClause: n.viaClause, phase: n.phase, agreed: n.agreed,
      igualPrecio: n.agreed === clause,
      saltaTramo: n.phase === 'player' && n.agreed > 0,
    };
  } finally { Math.random = real; }
}, [PRNG_SRC, SEED + 23]);
console.log(JSON.stringify(claus, null, 1));
check(!claus.fail, claus.fail || 'sin entrada para cláusula');
check(claus.clause > 0, 'buyClauseOf sin precio');
check(claus.r === true && claus.viaClause && claus.saltaTramo && claus.igualPrecio,
  `el clausulazo no saltó el tramo 1 (${JSON.stringify(claus)})`);

/* ---------- 5. Contrato rechazado por salario bajo + enfado ---------- */
console.log('=== CONTRATO RECHAZADO ===');
const bajo = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  /* Con director: la ruptura de contrato no enfada (él gestiona el
     fuego, tabla de la spec). */
  const t = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
    && !L.negotiationFor(x.id) && x.price * 1.8 <= s.budget && x.price * 1.8 <= s.money);
  if (!t) return { fail: 'sin entrada para contrato' };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const n = L.negotiationOpen(t.id);
    L.negotiationClause(n.id);
    const ref = L.marketWage(t.med, t.age);
    const r = L.negotiationContract(n.id, Math.round(ref * 0.5 * 10) / 10, 3);
    out.conDir = { r, status: n.status, enfado: (s.signRefused || []).includes(t.id) };
    /* Sin director el mismo fracaso quema el fichaje de la temporada. */
    const t2 = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
      && !L.negotiationFor(x.id) && x.price * 1.8 <= s.budget && x.price * 1.8 <= s.money);
    if (t2) {
      const dir = s.staff2.director;
      s.staff2.director = null;
      try {
        const n2 = L.negotiationOpen(t2.id);
        L.negotiationClause(n2.id);
        const r2 = L.negotiationContract(n2.id, Math.round(L.marketWage(t2.med, t2.age) * 0.5 * 10) / 10, 3);
        out.sinDir = { r: r2, status: n2.status, enfado: (s.signRefused || []).includes(t2.id), tid: t2.id };
      } finally { s.staff2.director = dir; }
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 31]);
console.log(JSON.stringify(bajo, null, 1));
check(!bajo.fail, bajo.fail || 'sin entrada para contrato');
check(bajo.conDir && bajo.conDir.r === 'refused', `salario bajo no rechazado con director (${bajo.conDir && bajo.conDir.r})`);
check(bajo.conDir && !bajo.conDir.enfado, 'con director la ruptura de contrato enfadó al jugador');
check(!bajo.sinDir || (bajo.sinDir.r === 'refused' && bajo.sinDir.enfado),
  'sin director la ruptura de contrato no enfadó al jugador');

/* ---------- 6. % futura venta registrado ---------- */
console.log('=== FUTURA VENTA ===');
const sellon = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  const REP = PCF.evolution && PCF.evolution.reputation;
  const y0 = parseInt(D.season, 10) || 2000;
  const rep = REP ? L.reputationInfo().rep : 99;
  const t = (D.transfers || []).filter(x => x.scout !== 'inferior')
    .filter(x => !(s.signed || []).includes(x.id))
    .filter(x => !L.negotiationFor(x.id))
    .filter(x => x.price * 1.5 <= s.budget && x.price * 1.5 <= s.money)
    .filter(x => !REP || typeof x.repOrigen !== 'number' || REP.signRoll(x.id, y0) < REP.signPct(rep, x.repOrigen, x.med))
    .sort((a, b) => a.price - b.price)[0];
  if (!t) return { fail: 'sin entrada para sell-on' };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const n = L.negotiationOpen(t.id);
    /* Con director: el 15% de reventa entra en la mesa y abarata la
       demanda efectiva (askEff < ask) — cubrir la petición BRUTA con
       sellOn alto debe cerrar; además queda sellOn grabado. */
    const r = L.negotiationOffer(n.id, n.ask, { terms: 1, sellOn: 15 });
    out.r = r; out.sellOn = n.sellOn; out.phase = n.phase; out.agreed = n.agreed;
    if (n.phase === 'player') {
      const rc = L.negotiationContract(n.id, Math.round(L.marketWage(t.med, t.age) * 1.3 * 10) / 10, 2);
      out.contrato = rc;
      const so = (s.futureSellOn || {})['f' + t.id];
      out.registrado = so ? { pct: so.pct, to: so.to } : null;
      out.club = t.club;
    }
    /* Sin director: la misma variable se ignora. */
    const t2 = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
      && !L.negotiationFor(x.id) && x.price * 1.4 <= s.budget && x.price * 1.4 <= s.money);
    if (t2) {
      const dir = s.staff2.director;
      s.staff2.director = null;
      try {
        const n2 = L.negotiationOpen(t2.id);
        const r2 = L.negotiationOffer(n2.id, Math.round(n2.ask * 0.9), { terms: 1, sellOn: 15 });
        out.sinDir = { r: r2, sellOn: n2.sellOn, pending: !!n2.pending };
      } finally { s.staff2.director = dir; }
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 47]);
console.log(JSON.stringify(sellon, null, 1));
check(!sellon.fail, sellon.fail || 'sin entrada para sell-on');
check(sellon.sellOn === 15, `el % futura venta no entró en la oferta (${sellon.sellOn})`);
check(sellon.phase === 'player', `sell-on no aceptado (phase=${sellon.phase})`);
check(sellon.contrato === true, `contrato del sell-on no cerrado (${sellon.contrato})`);
check(sellon.registrado && sellon.registrado.pct === 15 && sellon.registrado.to === sellon.club,
  `S.futureSellOn sin el 15% hacia ${sellon.club}`);
check(sellon.sinDir && sellon.sinDir.sellOn === 0, 'sin director el % futura venta entró en la mesa');
check(sellon.sinDir && sellon.sinDir.r === 'waiting' && sellon.sinDir.pending,
  `sin director la oferta no quedó pendiente (${sellon.sinDir && sellon.sinDir.r})`);

/* ---------- 7. Plazos en ledger ---------- */
console.log('=== PLAZOS ===');
const plazos = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  const REP = PCF.evolution && PCF.evolution.reputation;
  const y0 = parseInt(D.season, 10) || 2000;
  const rep = REP ? L.reputationInfo().rep : 99;
  const t = (D.transfers || []).filter(x => x.scout !== 'inferior')
    .filter(x => !(s.signed || []).includes(x.id))
    .filter(x => !L.negotiationFor(x.id))
    /* el total con interés de 3 plazos debe cubrirlo la caja y la
       primera cuota la liquidez */
    .filter(x => x.price * 1.7 <= s.budget && x.price * 0.7 <= s.money)
    .filter(x => !REP || typeof x.repOrigen !== 'number' || REP.signRoll(x.id, y0) < REP.signPct(rep, x.repOrigen, x.med))
    .sort((a, b) => a.price - b.price)[0];
  if (!t) return { fail: 'sin entrada para plazos' };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const week0 = (s.results || []).length;
    const n = L.negotiationOpen(t.id);
    const r = L.negotiationOffer(n.id, n.ask, { terms: 3, sellOn: 0 });
    out.r = r;
    if (n.phase === 'player') {
      const money0 = s.money;
      const rc = L.negotiationContract(n.id, Math.round(L.marketWage(t.med, t.age) * 1.3 * 10) / 10, 2);
      out.contrato = rc;
      const dues = (s.duePayments || []).filter(d => d.params && d.params.name === t.name);
      out.dues = dues.map(d => ({ week: d.week, amount: d.amount, i: d.params.i }));
      out.weeksOk = dues.length === 2 && dues.every(d => d.week > week0);
      /* el ledger guarda la clave-plantilla + params (i/n interpolados
         en params, no en el texto) */
      const cuota1 = (s.ledger || []).find(l => String(l.key).indexOf('plazo') >= 0
        && l.params && l.params.i === 1 && l.params.name === t.name);
      out.cuota1 = cuota1 ? cuota1.amount : null;
      out.moneyDelta = Math.round((money0 - s.money) * 10) / 10;
      /* Forzar el vencimiento del primer plazo pendiente: golpea el
         ledger en SU semana (cirugía de la fecha, no de la regla). */
      if (dues[0]) {
        dues[0].week = (s.results || []).length + 1;
        ligaWeek(L, 15);
        out.plazoCobrado = (s.ledger || []).some(l => String(l.key).indexOf('Plazo') === 0
          && l.params && l.params.i === 2 && l.params.name === t.name);
        out.restantes = (s.duePayments || []).filter(d => d.params && d.params.name === t.name).length;
      }
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 59, LIGA_WEEK_SRC]);
console.log(JSON.stringify(plazos, null, 1));
check(!plazos.fail, plazos.fail || 'sin entrada para plazos');
check(plazos.contrato === true, `firma a plazos no cerrada (${plazos.contrato})`);
check(plazos.weeksOk && plazos.dues.length === 2, `plazos no programados (${JSON.stringify(plazos.dues)})`);
check(plazos.cuota1 != null && plazos.cuota1 < 0, 'sin cuota inmediata en el ledger');
check(plazos.plazoCobrado === true, 'el plazo pendiente no golpeó el ledger en su semana');
check(plazos.restantes === 1, `quedan ${plazos.restantes} plazos tras cobrar el primero`);

/* ---------- 8. Nivel top vs base (secretario) ---------- */
console.log('=== NIVEL ===');
const nivel = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const t = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
    && !L.negotiationFor(x.id) && x.price * 1.4 <= s.budget);
  if (!t) return { fail: 'sin entrada para el A/B' };
  const real = Math.random;
  const sec = s.staff2.secretario;
  const abrir = level => {
    const bak = sec && sec.level;
    if (level === null) delete s.staff2.secretario;
    else s.staff2.secretario = { ...(sec || { role: 'secretario', name: 'Prueba', salary: 1 }), level };
    s.negotiations = (s.negotiations || []).filter(x => x.tid !== t.id);
    Math.random = mulberry32(seed);
    const n = L.negotiationOpen(t.id);
    Math.random = real;
    const hint = L.negotiationHint(n);
    const r = { ask: n.ask, maxRounds: n.maxRounds, hint };
    if (level === null) delete s.staff2.secretario; else s.staff2.secretario = { ...s.staff2.secretario, level: bak };
    return r;
  };
  const bajo = abrir(3), top = abrir(10), vac = abrir(null);
  s.staff2.secretario = sec;
  return { tid: t.id, price: t.price, bajo, top, vac,
    roundsCfg: (window.STAFFDEF && STAFFDEF.NEGOT && STAFFDEF.NEGOT.rounds) || 3 };
}, [PRNG_SRC, SEED + 71]);
console.log(JSON.stringify(nivel, null, 1));
check(!nivel.fail, nivel.fail || 'sin entrada para el A/B');
if (!nivel.fail) {
  check(nivel.top.ask < nivel.bajo.ask * 0.95,
    `sin descuento de apertura top vs base (${nivel.top.ask} vs ${nivel.bajo.ask})`);
  check(nivel.top.maxRounds === nivel.roundsCfg + 1, `sin ronda extra en nivel top (${nivel.top.maxRounds})`);
  check(nivel.bajo.maxRounds === nivel.roundsCfg, `rondas base ≠ config (${nivel.bajo.maxRounds})`);
  check(nivel.top.hint && nivel.bajo.hint, 'sin lectura de techo con secretario');
  check(nivel.vac.hint === null, 'sin secretario debería negociarse a ciegas (hint≠null)');
  if (nivel.top.hint && nivel.bajo.hint) {
    check(nivel.top.hint.hi - nivel.top.hint.lo < nivel.bajo.hint.hi - nivel.bajo.hint.lo,
      `la horquilla top no es más estrecha (${JSON.stringify(nivel.top.hint)} vs ${JSON.stringify(nivel.bajo.hint)})`);
  }
}

/* ---------- 9-10. Pending sin director + expiración ---------- */
console.log('=== PENDING + EXPIRACIÓN ===');
const pend = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  const t = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
    && !L.negotiationFor(x.id) && x.price * 1.4 <= s.budget);
  if (!t) return { fail: 'sin entrada para pending' };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const dir = s.staff2.director;
    s.staff2.director = null;
    const n = L.negotiationOpen(t.id);
    const r = L.negotiationOffer(n.id, n.ask, { terms: 1, sellOn: 0 });
    out.r = r; out.pending = !!n.pending;
    /* La respuesta llega en la siguiente jornada de liga. */
    ligaWeek(L, 15);
    out.respuesta = { status: n.status, phase: n.phase, pending: !!n.pending,
      log: n.log.map(e => e.k) };
    s.staff2.director = dir;
    /* Expiración: acelera el reloj — la operación vence y deja veto. */
    const t2 = (D.transfers || []).find(x => !(s.signed || []).includes(x.id)
      && !L.negotiationFor(x.id) && x.price * 1.4 <= s.budget);
    if (t2) {
      const n2 = L.negotiationOpen(t2.id);
      n2.expires = (s.results || []).length + 1;
      ligaWeek(L, 15);
      const week = (s.results || []).length;
      out.exp = { status: n2.status, veto: n2.closedUntil - week, log: n2.log.map(e => e.k) };
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 83, LIGA_WEEK_SRC]);
console.log(JSON.stringify(pend, null, 1));
check(!pend.fail, pend.fail || 'sin entrada para pending');
check(pend.r === 'waiting' && pend.pending, `sin director la oferta no quedó pendiente (${pend.r})`);
check(pend.respuesta && !pend.respuesta.pending && pend.respuesta.log.some(k => ['accept', 'counter', 'withdrawn', 'broken'].includes(k)),
  `la respuesta pendiente no llegó en la jornada (${JSON.stringify(pend.respuesta)})`);
check(pend.exp && pend.exp.status === 'expired' && pend.exp.veto >= 4,
  `la operación no expiró con veto (${JSON.stringify(pend.exp)})`);
check(pend.exp && pend.exp.log.includes('expired'), 'la expiración no quedó narrada en el log');

/* ---------- 11. Reventa: % futura venta cobrado al revender (F-08) ----------
   El ciclo completo del pacto: se ficha con 15% de reventa por la mesa
   negociadora y al venderlo el club origen cobra su parte — asiento
   propio en el ledger, caja = cifra − %, noticia, feed del financiero,
   entrada 'sellon' en el log de la oferta y la obligación consumida.
   Control: la venta de un jugador sin % cobra la cifra entera. */
console.log('=== REVENTA ===');
const reventa = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  const REP = PCF.evolution && PCF.evolution.reputation;
  const y0 = parseInt(D.season, 10) || 2000;
  const rep = REP ? L.reputationInfo().rep : 99;
  const t = (D.transfers || []).filter(x => x.scout !== 'inferior')
    .filter(x => !(s.signed || []).includes(x.id))
    .filter(x => !L.negotiationFor(x.id))
    .filter(x => x.price * 1.5 <= s.budget && x.price * 1.5 <= s.money)
    .filter(x => !REP || typeof x.repOrigen !== 'number' || REP.signRoll(x.id, y0) < REP.signPct(rep, x.repOrigen, x.med))
    .sort((a, b) => a.price - b.price)[0];
  if (!t) return { fail: 'sin entrada para reventa' };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const n = L.negotiationOpen(t.id);
    L.negotiationOffer(n.id, n.ask, { terms: 1, sellOn: 15 });
    out.contrato = L.negotiationContract(n.id, Math.round(L.marketWage(t.med, t.age) * 1.3 * 10) / 10, 2);
    const pid = 'f' + t.id;
    const fich = s.squad.find(p => p.id === pid);
    out.registro = (s.futureSellOn || {})[pid];
    if (!fich) return { ...out, fail: 'el fichaje negociado no entró en plantilla' };
    /* Oferta entrante fabricada sobre el recién fichado (clubStr null →
       el jugador siempre dice sí; el tramo jugador está probado en las
       secciones de venta). La oferta lleva su log narrado (F-08). */
    const club = (D.teams || []).find(tm => tm && tm.id !== L.U);
    const T = s.transfers; T.seq = (T.seq || 0) + 1;
    const valor = L.saleValueOf(fich);
    const o = { id: 'rv-' + T.seq, pid, name: fich.name, short: fich.short || fich.name,
      pos: fich.pos, med: fich.med, age: fich.age, clubId: club.id, clubName: club.name,
      clubStr: null, amount: Math.round(valor * 1.1 / 5) * 5, value: valor, listed: true,
      week: (s.results || []).length, expires: (s.results || []).length + 5, status: 'open',
      log: [] };
    T.offers.push(o);
    const m0 = s.money;
    out.aceptada = L.transferAccept(o.id);
    out.status = o.status;
    out.cifra = o.amount;
    out.pago = Math.round(o.amount * 15 / 100 * 10) / 10;
    out.delta = Math.round((s.money - m0) * 10) / 10;
    out.ledgerVenta = (s.ledger || []).some(l => String(l.key).indexOf('Traspaso de') === 0
      && Math.abs(l.amount - o.amount) < 0.01);
    out.ledgerReventa = (s.ledger || []).some(l => String(l.key).indexOf('Reventa de') === 0
      && l.params && l.params.origen === t.club && l.params.p === 15
      && Math.abs(l.amount + out.pago) < 0.01);
    out.noticia = (s.news || []).some(nv => String(nv.key).indexOf('reventa pactado') >= 0
      && nv.params && nv.params.name === fich.name);
    out.feedFin = L.deskFeed('financiero').some(a => String(a.key).indexOf('reventa pactado') >= 0);
    out.borrada = !(s.futureSellOn || {})[pid];
    out.logSellon = (o.log || []).map(e => e.k);
    /* control: venta sin % registrado cobra la cifra entera */
    const p2 = s.squad.find(x => !x.loanFrom && !(s.futureSellOn || {})[x.id]);
    if (p2) {
      T.seq = (T.seq || 0) + 1;
      const v2 = L.saleValueOf(p2);
      const o2 = { id: 'rv-' + T.seq, pid: p2.id, name: p2.name, short: p2.short || p2.name,
        pos: p2.pos, med: p2.med, age: p2.age, clubId: club.id, clubName: club.name,
        clubStr: null, amount: Math.round(v2 * 1.05 / 5) * 5, value: v2, listed: true,
        week: (s.results || []).length, expires: (s.results || []).length + 5, status: 'open', log: [] };
      T.offers.push(o2);
      const m1 = s.money;
      L.transferAccept(o2.id);
      out.control = { delta: Math.round((s.money - m1) * 10) / 10, esperado: o2.amount,
        reventaExtra: (s.ledger || []).some(l => String(l.key).indexOf('Reventa de') === 0
          && l.params && l.params.name === p2.name) };
    }
    /* saleHint por banda del secretario (lectura del techo del
       comprador): el top estrecha la horquilla, la vacante no lee. */
    const p3 = s.squad.find(x => !x.loanFrom);
    if (p3) {
      const o3 = { status: 'open', value: L.saleValueOf(p3), cap: 1.2 };
      const sec = s.staff2.secretario;
      const con = lvl => {
        s.staff2.secretario = lvl === null ? undefined
          : { ...(sec || { role: 'secretario', name: 'X', salary: 1 }), level: lvl };
        return L.saleHint(o3);
      };
      out.hint = { top: con(10), low: con(3), vac: con(null) };
      s.staff2.secretario = sec;
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 97]);
console.log(JSON.stringify(reventa, null, 1));
check(!reventa.fail, reventa.fail || 'sin entrada para reventa');
check(reventa.contrato === true, `el fichaje del ciclo no cerró (${reventa.contrato})`);
check(reventa.registro && reventa.registro.pct === 15, 'sin registro del 15% antes de vender');
check(reventa.aceptada === true && reventa.status === 'sold', `la reventa no cerró (${reventa.aceptada}/${reventa.status})`);
check(reventa.ledgerVenta, 'sin asiento del traspaso de reventa');
check(reventa.ledgerReventa, `sin asiento del 15% para el club origen (${JSON.stringify(reventa)})`);
check(Math.abs(reventa.delta - (reventa.cifra - reventa.pago)) < 0.01,
  `la caja no quedó en cifra − % (${reventa.delta} vs ${reventa.cifra - reventa.pago})`);
check(reventa.noticia, 'la mordida de reventa no dejó noticia');
check(reventa.feedFin, 'la mordida de reventa no avisó al financiero');
check(reventa.borrada, 'la obligación de reventa no se consumió al cobrar');
check((reventa.logSellon || []).includes('sellon') && (reventa.logSellon || []).includes('sold'),
  `el log de la oferta no narró la venta y la reventa (${JSON.stringify(reventa.logSellon)})`);
if (reventa.control) {
  check(Math.abs(reventa.control.delta - reventa.control.esperado) < 0.01,
    `la venta sin % no cobró la cifra entera (${reventa.control.delta} vs ${reventa.control.esperado})`);
  check(!reventa.control.reventaExtra, 'la venta sin % generó asiento de reventa');
}
if (reventa.hint) {
  check(reventa.hint.top && reventa.hint.low, 'saleHint sin lectura con secretario');
  check(reventa.hint.vac === null, 'saleHint leyó el techo sin secretario (debería ser a ciegas)');
  if (reventa.hint.top && reventa.hint.low) {
    check(reventa.hint.top.hi - reventa.hint.top.lo < reventa.hint.low.hi - reventa.hint.low.lo,
      `la horquilla top del comprador no es más estrecha (${JSON.stringify(reventa.hint)})`);
  }
}
/* ---------- 12. UI ---------- */
console.log('=== UI ===');
await page.click('[data-open="fichar"]');
await page.waitForTimeout(600);
const uiRow = await page.evaluate(() => {
  const L = PCF.league;
  const btns = [...document.querySelectorAll('#scr-body [data-open="negociar"]:not([disabled])')];
  /* una fila sin negociación abierta: el modal debe pintar el tramo 1 */
  const fresca = btns.find(b => {
    const n = L.negotiationFor(b.dataset.arg);
    return !n || (n.status !== 'open');
  });
  return { negBtns: btns.length, labels: btns.slice(0, 5).map(b => b.textContent.trim()),
    tid: fresca ? fresca.dataset.arg : null };
});
console.log('  filas:', JSON.stringify(uiRow));
check(uiRow.negBtns >= 1, 'sin botón Negociar en las filas del mercado');
check(!!uiRow.tid, 'ninguna fila fresca para negociar');
const btnNeg = uiRow.tid ? page.locator(`#scr-body [data-open="negociar"][data-arg="${uiRow.tid}"]`) : page.locator('#scr-body [data-open="negociar"]:not([disabled])').first();
if (uiRow.tid) {
  await btnNeg.click();
  await page.waitForTimeout(600);
  const uiNeg = await page.evaluate(() => ({
    head: document.querySelectorAll('#modal-body .neg__head').length,
    pane: document.querySelectorAll('#modal-body .neg__pane').length,
    deadline: document.querySelectorAll('#modal-body .neg__deadline').length,
    bidIn: document.querySelectorAll('#modal-body input[data-negbid]').length,
    bidBtn: document.querySelectorAll('#modal-body [data-action="neg-bid"]').length,
    clauseBtn: document.querySelectorAll('#modal-body [data-action="neg-clause"]').length,
    walkBtn: document.querySelectorAll('#modal-body [data-action="neg-walk"]').length,
    log: document.querySelectorAll('#modal-body .neg__log-list li').length,
  }));
  console.log('  modal:', JSON.stringify(uiNeg));
  check(uiNeg.head === 1 && uiNeg.pane >= 1, 'el modal no pintó cabecera ni tramo de club');
  check(uiNeg.deadline === 1, 'sin plazo restante en el modal');
  check(uiNeg.bidIn === 1 && uiNeg.bidBtn === 1 && uiNeg.walkBtn === 1, 'faltan controles de puja');
  check(uiNeg.log >= 1, 'sin historial de rondas en el modal');
  /* Puja por la vía UI: la cifra prellenada (~92% de la petición)
     produce respuesta del club (contraoferta o aceptación directa) —
     la mesa se mueve y el log crece. */
  if (uiNeg.bidBtn === 1) {
    await page.click('#modal-body [data-action="neg-bid"]');
    await page.waitForTimeout(500);
    const trasPuja = await page.evaluate(tid => {
      const s = PCF.league.state;
      const n = PCF.league.negotiationFor(tid) || (s.negotiations || []).filter(x => x.status === 'open').pop();
      return { status: n ? n.status : null, phase: n ? n.phase : null,
        rounds: n ? n.rounds : -1, log: n ? n.log.map(e => e.k) : [],
        logUI: document.querySelectorAll('#modal-body .neg__log-list li').length };
    }, uiRow.tid);
    console.log('  tras puja:', JSON.stringify(trasPuja));
    check(trasPuja.log.includes('bid') && trasPuja.log.some(k => ['counter', 'accept'].includes(k)),
      `la puja por UI no obtuvo respuesta del club (${JSON.stringify(trasPuja)})`);
    check(trasPuja.logUI >= 3, 'el historial del modal no creció tras la puja');
  }
}

/* La otra orilla de la mesa (F-08): una oferta entrante se negocia en
   el mismo modal — botón Negociar en la fila de Salidas, panel del
   comprador con la cifra viva y la lectura del secretario, contra en la
   unidad visible, acciones, plazo y la conversación narrada. El jugador
   lleva un % de reventa inyectado para que el aviso honesto pinte. */
await page.evaluate(() => {
  const L = PCF.league, s = L.state, T = s.transfers;
  const p = s.squad.find(x => !x.loanFrom && !T.offers.some(o => o.status === 'open' && o.pid === x.id));
  const club = (PCF.DATA.teams || []).find(tm => tm && tm.id !== L.U);
  const valor = L.saleValueOf(p);
  T.seq = (T.seq || 0) + 1;
  const o = { id: 'ui-sale-' + T.seq, pid: p.id, name: p.name, short: p.short || p.name,
    pos: p.pos, med: p.med, age: p.age, clubId: club.id, clubName: club.name,
    clubStr: null, amount: Math.round(valor * 0.9 / 5) * 5, value: valor, listed: true,
    acc: 1.0, cap: 1.2,
    week: (s.results || []).length, expires: (s.results || []).length + 5, status: 'open',
    log: [{ k: 'offer', params: { club: club.name, name: p.name, n: 999 } }] };
  T.offers.push(o);
  (s.futureSellOn || (s.futureSellOn = {}))[p.id] = { pct: 10, to: 'Club Origen de Prueba' };
});
/* volver al mercado (F-27b): cerrar la mesa devuelve a la pantalla
   Fichar que quedó viva debajo — no hace falta reabrirla */
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await page.click('.opt-tab[data-arg="salidas"]');
await page.waitForTimeout(500);
const btnVenta = page.locator('#scr-body [data-open="negociar"][data-arg^="sale:ui-sale-"]');
check(await btnVenta.count() === 1, 'sin botón Negociar en la fila de la oferta inyectada');
if (await btnVenta.count()) {
  const oid = await btnVenta.getAttribute('data-arg');
  await btnVenta.click();
  await page.waitForTimeout(600);
  const uiVenta = await page.evaluate(() => ({
    head: document.querySelectorAll('#modal-body .neg__head').length,
    pane: document.querySelectorAll('#modal-body .neg__pane').length,
    deadline: document.querySelectorAll('#modal-body .neg__deadline').length,
    counterIn: document.querySelectorAll('#modal-body input[data-counter]').length,
    counterBtn: document.querySelectorAll('#modal-body [data-action="sale-counter"]').length,
    acceptBtn: document.querySelectorAll('#modal-body [data-action="sale-accept"]').length,
    rejectBtn: document.querySelectorAll('#modal-body [data-action="sale-reject"]').length,
    avisoSellOn: [...document.querySelectorAll('#modal-body .note')].some(x => /reventa|pacto/.test(x.textContent)),
    logUI: document.querySelectorAll('#modal-body .neg__log-list li').length,
  }));
  console.log('  modal venta:', JSON.stringify(uiVenta));
  check(uiVenta.head === 1 && uiVenta.pane >= 1, 'el modal vendedor no pintó cabecera ni panel');
  check(uiVenta.deadline === 1, 'sin plazo en el modal vendedor');
  check(uiVenta.counterIn === 1 && uiVenta.counterBtn === 1 && uiVenta.acceptBtn === 1 && uiVenta.rejectBtn === 1,
    'faltan controles en la mesa vendedora');
  check(uiVenta.avisoSellOn, 'sin aviso del % de reventa pendiente en la mesa vendedora');
  check(uiVenta.logUI >= 1, 'sin conversación narrada en la mesa vendedora');
  /* Venta por la mesa: el botón Vender del modal ejecuta la oferta y
     repinta el estado final con la conversación cerrada. */
  await page.click('#modal-body [data-action="sale-accept"]');
  await page.waitForTimeout(500);
  const trasVenta = await page.evaluate(a => {
    const o = PCF.league.state.transfers.offers.find(x => 'sale:' + x.id === a);
    return o ? { status: o.status, log: (o.log || []).map(e => e.k), uiNote: document.querySelectorAll('#modal-body .neg__pane .note').length } : null;
  }, oid);
  console.log('  tras vender:', JSON.stringify(trasVenta));
  check(trasVenta && trasVenta.status === 'sold', `la venta por la mesa no cerró (${trasVenta && trasVenta.status})`);
  check(trasVenta && trasVenta.log.includes('sold') && trasVenta.log.includes('sellon'),
    'la venta por la mesa no narró sold ni el cobro del % (sellon)');
  check(trasVenta && trasVenta.uiNote >= 1, 'el modal no repintó el estado final');
}
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

/* ---------- 13. F-28: agente (perfil, comisión, corte del director) ---------- */
console.log('=== AGENTE (F-28) ===');
const agente = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  const REP = PCF.evolution && PCF.evolution.reputation;
  const y0 = parseInt(D.season, 10) || 2000;
  const rep = REP ? L.reputationInfo().rep : 99;
  const cfg = STAFFDEF.NEGOT;
  out.cfg = { feeLo: cfg.agentFeeLo, feeHi: cfg.agentFeeHi, hard: cfg.agentHard, cut: cfg.agentCut };
  /* caja de pruebas renovada: las secciones previas ya ficharon varios
     — el alcance es la mecánica del agente, no el balance acumulado. */
  s.budget = Math.max(s.budget, 4000); s.money = Math.max(s.money, 4000);
  /* la banda real del director vivo (la simulación intermedia pudo
     mover el staff): la misma lectura de feedLevel — con él la
     comisión sale recortada por agentCut, sin él entera. Si la vacante
     ocurrió de verdad se repone clonando la ficha completa del
     secretario (attrs/univ/age intactos para trainWeek). */
  if (s.staff2 && !s.staff2.director && s.staff2.secretario) {
    s.staff2.director = Object.assign(JSON.parse(JSON.stringify(s.staff2.secretario)), { role: 'director' });
  }
  const empDir = s.staff2 && s.staff2.director;
  const bandaDir = !empDir ? 'vac'
    : empDir.level >= ((STAFFDEF.FEED || {}).top || 8) ? 'top'
    : empDir.level <= ((STAFFDEF.FEED || {}).low || 4) ? 'low' : 'mid';
  out.director = empDir ? { name: empDir.name, level: empDir.level, banda: bandaDir } : null;
  const apto = x => x.scout !== 'inferior'
    && !(s.signed || []).includes(x.id)
    && !L.negotiationFor(x.id)
    && x.price * 1.7 <= s.budget && x.price * 1.7 <= s.money;
  const diceSi = x => !REP || typeof x.repOrigen !== 'number' || REP.signRoll(x.id, y0) < REP.signPct(rep, x.repOrigen, x.med);
  let t = (D.transfers || []).filter(apto).filter(diceSi).sort((a, b) => a.price - b.price)[0];
  /* sin candidato que diga sí: la llamada del agente (F-28 §10) lo
     garantiza — es vía legítima de la misma feature */
  if (!t) { t = (D.transfers || []).filter(apto).sort((a, b) => a.price - b.price)[0];
    if (t) (s.agentCalls || (s.agentCalls = {}))[t.id] = (s.results || []).length; }
  if (!t) return { fail: 'sin candidato para el agente' };
  out.candidato = { id: t.id, name: t.name, price: t.price };
  const a = L.agentOf(t.id), a2 = L.agentOf(t.id);
  out.agente = a;
  out.determinista = a.name === a2.name && a.grip === a2.grip
    && typeof a.grip === 'number' && a.grip >= 0 && a.grip <= 1;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const n = L.negotiationOpen(t.id);
    out.agenteNeg = !!(n.agent && n.agent.name === a.name && n.agent.grip === a.grip);
    out.feeAntes = n.agentFee;
    const r = L.negotiationOffer(n.id, n.ask, { terms: 1, sellOn: 0 });
    out.respuesta = r; out.phase = n.phase; out.agreed = n.agreed;
    out.fee = n.agentFee;
    out.feeEsperada = Math.round(n.agreed * (cfg.agentFeeLo + n.agent.grip * (cfg.agentFeeHi - cfg.agentFeeLo)) * 10) / 10;
    out.feeEff = L.agentFeeEff(n);
    out.feeEffEsp = Math.round(n.agentFee * (1 - (cfg.agentCut[bandaDir] || 0)) * 10) / 10;
    if (n.phase === 'player') {
      const ref = L.marketWage(t.med, t.age);
      const money0 = s.money;
      const rc = L.negotiationContract(n.id, Math.round(ref * 1.6 * 10) / 10, 3);
      out.contrato = rc;
      out.logs = n.log.map(e => e.k);
      out.feeCobrada = (s.ledger || []).some(l => l.key === 'Comisión del agente de {name}'
        && l.params && l.params.name === t.name && Math.abs(l.amount + out.feeEff) < 0.05);
      out.moneyDelta = Math.round((money0 - s.money) * 10) / 10;
      out.espDelta = Math.round((n.agreed + out.feeEff) * 10) / 10;
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 101]);
console.log(JSON.stringify(agente, null, 1));
check(!agente.fail, agente.fail || 'sin candidato para el agente');
check(agente.determinista, `el agente no es determinista (${JSON.stringify(agente.agente)})`);
check(agente.agenteNeg === true, 'el agente no se sembró en la negociación');
check(agente.feeAntes === null, `la comisión se sembró antes del tramo jugador (${agente.feeAntes})`);
check(agente.respuesta === true && agente.phase === 'player', `la mesa no entró al tramo jugador (${agente.respuesta})`);
check(agente.fee === agente.feeEsperada && agente.fee > 0,
  `la comisión no cuadra con agreed·(feeLo+grip·rango) (${agente.fee} vs ${agente.feeEsperada})`);
check(agente.feeEff === agente.feeEffEsp
  && (agente.director ? agente.feeEff < agente.fee : agente.feeEff === agente.fee),
  `el corte del director no cuadra (${agente.feeEff} vs ${agente.feeEffEsp}, banda ${agente.director ? agente.director.banda : 'vacante'})`);
check((agente.logs || []).includes('agent') && (agente.logs || []).includes('agentfee'),
  `el log no narró al agente (${JSON.stringify(agente.logs)})`);
check(agente.contrato === true, `el fichaje con comisión no cerró (${agente.contrato})`);
check(agente.feeCobrada === true, 'sin asiento de comisión en el ledger');
check(Math.abs(agente.moneyDelta - agente.espDelta) < 0.5,
  `la caja no pagó precio+comisión (${agente.moneyDelta} vs ${agente.espDelta})`);

/* ---------- 14. F-28: agente duro + llamada del agente ---------- */
console.log('=== AGENTE DURO + LLAMADA ===');
const duro = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = { window: L.transferWindowOpen() };
  const cfg = STAFFDEF.NEGOT;
  const REP = PCF.evolution && PCF.evolution.reputation;
  const y0 = parseInt(D.season, 10) || 2000;
  const rep = REP ? L.reputationInfo().rep : 99;
  /* la respuesta en el acto exige director en la mesa: si la carrera
     dejó la vacante se repone clonando la ficha del secretario
     (misma cirugía de la sección del agente). */
  if (s.staff2 && !s.staff2.director && s.staff2.secretario) {
    s.staff2.director = Object.assign(JSON.parse(JSON.stringify(s.staff2.secretario)), { role: 'director' });
  }
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    /* agente duro: grip ≥ agentHard y ≤ 0.98 para que la ficha de
       mercado caiga en contraoferta y no por debajo del suelo. La
       prueba del encarecimiento es la contraoferta en sí — no hace
       falta que el jugador diga sí ni cerrar la firma. */
    const td = (D.transfers || []).find(x => x.scout !== 'inferior'
      && !(s.signed || []).includes(x.id) && !L.negotiationFor(x.id)
      && x.price * 1.7 <= s.budget && x.price * 1.7 <= s.money
      && L.agentOf(x.id).grip >= cfg.agentHard && L.agentOf(x.id).grip <= 0.98);
    if (td) {
      const nd = L.negotiationOpen(td.id);
      L.negotiationOffer(nd.id, nd.ask, { terms: 1, sellOn: 0 });
      const mw = L.marketWage(td.med, td.age);
      const rd = L.negotiationContract(nd.id, mw, 3);
      out.duro = { id: td.id, name: td.name, grip: L.agentOf(td.id).grip, mw, r: rd, wageAsk: nd.wageAsk };
      out.duro.firma = L.negotiationContract(nd.id, Math.round(mw * 1.3 * 10) / 10, 3);
    }
    /* la llamada: pct al 100 por cirugía del % — la próxima jornada un
       agente revela una entrada que la red no había rastreado */
    const antes = Object.keys(s.agentCalls || {}).length;
    const pct0 = cfg.agentCallPct;
    cfg.agentCallPct = 100;
    ligaWeek(L, 15);
    cfg.agentCallPct = pct0;
    out.llamadas = Object.keys(s.agentCalls || {}).length - antes;
    const tid = Object.keys(s.agentCalls || {})[0];
    if (tid) out.revelada = (L.visibleTransfers() || []).some(x => x.id === tid);
    /* el sí garantizado: una entrada cuya gramática diría NO firma
       igual — la llamada del agente salta la tirada de rechazo */
    const tNo = REP && (D.transfers || []).find(x => x.scout !== 'inferior'
      && !(s.signed || []).includes(x.id) && !L.negotiationFor(x.id)
      && x.price * 1.7 <= s.budget && x.price * 1.7 <= s.money
      && typeof x.repOrigen === 'number'
      && REP.signRoll(x.id, y0) >= REP.signPct(rep, x.repOrigen, x.med));
    if (tNo) {
      (s.agentCalls || (s.agentCalls = {}))[tNo.id] = (s.results || []).length;
      const nNo = L.negotiationOpen(tNo.id);
      L.negotiationOffer(nNo.id, nNo.ask, { terms: 1, sellOn: 0 });
      const mw = L.marketWage(tNo.med, tNo.age);
      const rc = L.negotiationContract(nNo.id, Math.round(mw * 1.6 * 10) / 10, 3);
      out.noQueSi = { id: tNo.id, name: tNo.name, r: rc,
        signed: (s.signed || []).includes(tNo.id),
        diceNoSinLlamada: REP.signRoll(tNo.id, y0) >= REP.signPct(rep, tNo.repOrigen, tNo.med) };
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 103, LIGA_WEEK_SRC]);
console.log(JSON.stringify(duro, null, 1));
check(duro.window === true, 'ventana cerrada: el escenario no puede probar llamada ni recompra');
check(!!duro.duro, 'sin agente duro en el mercado para verificar el encarecimiento');
check(!duro.duro || (duro.duro.r === 'counter' && duro.duro.wageAsk > duro.duro.mw),
  `el agente duro no encareció la referencia (${JSON.stringify(duro.duro || null)})`);
check(!duro.duro || duro.duro.firma === true || duro.duro.firma === 'refused',
  `respuesta inesperada del duro cubriendo su referencia (${duro.duro && duro.duro.firma})`);
check(duro.llamadas >= 1, `la llamada del agente no reveló ninguna entrada (${duro.llamadas})`);
check(duro.revelada !== false, 'la entrada ofrecida por el agente no aparece en la agenda');
check(!duro.noQueSi || (duro.noQueSi.diceNoSinLlamada && (duro.noQueSi.r === true || duro.noQueSi.signed)),
  `la llamada no garantizó el sí del jugador (${JSON.stringify(duro.noQueSi || null)})`);

/* ---------- 15a. F-28: recompra del vendedor + ejecución CPU ---------- */
console.log('=== RECOMPRA DEL VENDEDOR ===');
const recompra = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = { window: L.transferWindowOpen() };
  const REP = PCF.evolution && PCF.evolution.reputation;
  const y0 = parseInt(D.season, 10) || 2000;
  const rep = REP ? L.reputationInfo().rep : 99;
  const cfg = STAFFDEF.NEGOT;
  s.budget = Math.max(s.budget, 4000); s.money = Math.max(s.money, 4000);
  /* la variable recompra y la respuesta en el acto exigen director en
     la mesa: si la carrera dejó la vacante se repone clonando la
     ficha del secretario. */
  if (s.staff2 && !s.staff2.director && s.staff2.secretario) {
    s.staff2.director = Object.assign(JSON.parse(JSON.stringify(s.staff2.secretario)), { role: 'director' });
  }
  const apto = x => x.scout !== 'inferior'
    && !(s.signed || []).includes(x.id)
    && !L.negotiationFor(x.id)
    && x.price * 1.8 <= s.budget && x.price * 1.8 <= s.money;
  const diceSi = x => !REP || typeof x.repOrigen !== 'number' || REP.signRoll(x.id, y0) < REP.signPct(rep, x.repOrigen, x.med);
  let t = (D.transfers || []).filter(apto).filter(diceSi).sort((a, b) => a.price - b.price)[0];
  if (!t) { t = (D.transfers || []).filter(apto).sort((a, b) => a.price - b.price)[0];
    if (t) (s.agentCalls || (s.agentCalls = {}))[t.id] = (s.results || []).length; }
  if (!t) return { fail: 'sin candidato para la recompra' };
  out.candidato = { id: t.id, name: t.name, price: t.price };
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const n = L.negotiationOpen(t.id);
    /* la puja al 96% de la petición cierra gracias al alivio de la
       recompra (≥5%); sin la variable quedaría por debajo de askEff */
    const bid = Math.ceil(n.ask * 0.96);
    const r = L.negotiationOffer(n.id, bid, { terms: 1, sellOn: 0, buyBack: true });
    out.bid = bid; out.ask = n.ask; out.r = r; out.buyBackFlag = n.buyBack;
    out.phase = n.phase; out.agreed = n.agreed;
    if (n.phase === 'player') {
      const ref = L.marketWage(t.med, t.age);
      const rc = L.negotiationContract(n.id, Math.round(ref * 1.6 * 10) / 10, 3);
      out.contrato = rc;
      const bb = (s.buyBack || {})['f' + t.id];
      out.derecho = bb ? { ours: bb.ours, club: bb.club, price: bb.price, until: bb.until } : null;
      out.precioEsp = Math.max(5, Math.round(n.agreed * cfg.buyBackK / 5) * 5);
      out.hastaEsp = y0 + cfg.buyBackYears;
      out.logs = n.log.map(e => e.k);
      /* el CPU la ejecuta en ventana (cirugía del % semanal, no de la
         regla): la próxima jornada el vendedor se lo lleva por la vía
         del clausulazo dirigido — sin veto del jugador */
      const fich0 = s.squad.some(p => p.id === 'f' + t.id);
      const pct0 = cfg.buyBackCpuPct;
      cfg.buyBackCpuPct = 100;
      ligaWeek(L, 15);
      cfg.buyBackCpuPct = pct0;
      out.cpu = {
        estaba: fich0,
        salio: !s.squad.some(p => p.id === 'f' + t.id),
        derechoCerrado: !(s.buyBack || {})['f' + t.id],
        ledger: (s.ledger || []).some(l => l.key === 'Recompra de {name} por el {club}'
          && l.params && l.params.name === t.name && l.amount > 0),
        news: (s.news || []).some(nv => nv.key === 'El {club} ejecuta la cláusula de recompra de {name} por {n} millones: la operación no admitía veto.'
          && nv.params && nv.params.name === t.name)
      };
    }
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 107, LIGA_WEEK_SRC]);
console.log(JSON.stringify(recompra, null, 1));
check(!recompra.fail, recompra.fail || 'sin candidato para la recompra');
check(recompra.r === true && recompra.buyBackFlag === true,
  `la puja con recompra no cerró (${recompra.r}, bid ${recompra.bid} vs ask ${recompra.ask})`);
check(recompra.contrato === true, `el fichaje con recompra no cerró (${recompra.contrato})`);
check(recompra.derecho && recompra.derecho.ours === false && recompra.derecho.price === recompra.precioEsp
  && recompra.derecho.until === recompra.hastaEsp,
  `el derecho del vendedor no cuadra (${JSON.stringify(recompra.derecho)} vs ${recompra.precioEsp}/${recompra.hastaEsp})`);
check((recompra.logs || []).includes('buyback'), 'el log no narró la recompra del vendedor');
check(recompra.cpu && recompra.cpu.estaba && recompra.cpu.salio && recompra.cpu.derechoCerrado,
  `el CPU no ejecutó la recompra en ventana (${JSON.stringify(recompra.cpu || null)})`);
check(recompra.cpu && recompra.cpu.ledger && recompra.cpu.news, 'la recompra del CPU no dejó ledger ni noticia');

/* ---------- 15b. F-28: recompra a favor + ejercicio ---------- */
console.log('=== RECOMPRA A FAVOR ===');
const aFavor = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  const cfg = STAFFDEF.NEGOT;
  const y0 = parseInt(D.season, 10) || 2000;
  /* caja de pruebas: ejecutar la recompra exige precio pactado en
     presupuesto y liquidez — cirugía del escenario, no de la regla */
  s.budget = Math.max(s.budget, 4000); s.money = Math.max(s.money, 4000);
  /* el vendido más valioso sin oferta abierta: la recompra debe ser
     asequible pero el jugador tiene que valer la pena */
  const p = s.squad.filter(x => !x.loanFrom
    && !(s.transfers.offers || []).some(o => o.status === 'open' && o.pid === x.id)
    && !(s.buyBack || {})[x.id])
    .sort((a, b) => (b.med || 0) - (a.med || 0))[0];
  if (!p) return { fail: 'sin jugador para la recompra a favor' };
  const club = (D.teams || []).find(tm => tm && tm.id !== L.U);
  const valor = L.saleValueOf(p);
  s.transfers.seq = (s.transfers.seq || 0) + 1;
  const o = { id: 'bb-sale-' + s.transfers.seq, pid: p.id, name: p.name, short: p.short || p.name,
    pos: p.pos, med: p.med, age: p.age, clubId: club.id, clubName: club.name, clubStr: null,
    amount: Math.round(valor * 1.1 / 5) * 5, value: valor, listed: false,
    week: (s.results || []).length, expires: (s.results || []).length + 4, status: 'open', log: [] };
  s.transfers.offers.push(o);
  const ra = L.transferAccept(o.id, { buyBack: true });
  out.venta = ra;
  out.salio = !s.squad.some(x => x.id === p.id);
  const bb = (s.buyBack || {})[p.id];
  out.derecho = bb ? { ours: bb.ours, club: bb.club, price: bb.price, until: bb.until,
    snapMed: bb.snap ? bb.snap.med : null, snapAge: bb.snap ? bb.snap.age : null } : null;
  out.precioEsp = Math.max(5, Math.round(o.amount * cfg.buyBackSaleK / 5) * 5);
  out.lista = (L.buyBackList() || []).find(b => b.pid === p.id);
  /* ejercer: vuelve con la edad avanzada y la media del índice vivo */
  const squad0 = s.squad.length;
  const money0 = s.money;
  const re = L.buyBackExercise(p.id);
  out.ejercicio = re;
  const back = s.squad.find(x => x.id === p.id);
  out.vuelta = back ? { med: back.med, age: back.age, wage: back.wage } : null;
  out.squadDelta = s.squad.length - squad0;
  out.moneyDelta = Math.round((money0 - s.money) * 10) / 10;
  out.derechoCerrado = !(s.buyBack || {})[p.id];
  out.ledger = (s.ledger || []).some(l => l.key === 'Recompra de {name} al {club}' && l.params && l.params.name === p.name && l.amount < 0);
  return out;
}, [PRNG_SRC, SEED + 109]);
console.log(JSON.stringify(aFavor, null, 1));
check(aFavor.venta === true && aFavor.salio, `la venta con recompra a favor no cerró (${aFavor.venta})`);
check(aFavor.derecho && aFavor.derecho.ours === true && aFavor.derecho.price === aFavor.precioEsp,
  `el derecho a favor no cuadra (${JSON.stringify(aFavor.derecho)} vs ${aFavor.precioEsp})`);
check(aFavor.lista && aFavor.lista.ours && aFavor.lista.can === true,
  `buyBackList no da la recompra ejecutable (${JSON.stringify(aFavor.lista)})`);
check(aFavor.ejercicio === true && aFavor.vuelta && aFavor.squadDelta === 1,
  `la recompra no devolvió al jugador (${aFavor.ejercicio})`);
check(aFavor.derechoCerrado === true && aFavor.ledger === true,
  'el ejercicio no cerró el derecho ni dejó su asiento');

/* ---------- 16. Persistencia ---------- */
console.log('=== PERSISTENCIA ===');
const preSave = await page.evaluate(() => ({
  negs: PCF.league.state.negotiations.length,
  dues: PCF.league.state.duePayments.length,
  sellOns: Object.keys(PCF.league.state.futureSellOn || {}).length,
  buyBacks: Object.keys(PCF.league.state.buyBack || {}).length,
  agentCalls: Object.keys(PCF.league.state.agentCalls || {}).length,
  signed: PCF.league.state.signed.length,
}));
await grabarFixture(page, FIXTURE_FILE);
const recargado = await cargarFixture(page, FIXTURE_FILE);
const postLoad = await page.evaluate(() => ({
  negs: PCF.league.state.negotiations.length,
  dues: PCF.league.state.duePayments.length,
  sellOns: Object.keys(PCF.league.state.futureSellOn || {}).length,
  buyBacks: Object.keys(PCF.league.state.buyBack || {}).length,
  agentCalls: Object.keys(PCF.league.state.agentCalls || {}).length,
  signed: PCF.league.state.signed.length,
}));
console.log(JSON.stringify({ preSave, postLoad, recargado }));
check(recargado === true, 'load() rechazó el fixture de negociación');
check(postLoad.negs === preSave.negs && postLoad.dues === preSave.dues
  && postLoad.sellOns === preSave.sellOns && postLoad.signed === preSave.signed
  && postLoad.buyBacks === preSave.buyBacks && postLoad.agentCalls === preSave.agentCalls,
  `el save/load no conservó la negociación (${JSON.stringify({ preSave, postLoad })})`);

console.log('=== RESULTADO ===');
console.log('errores JS:', errors.length, '| fallos:', fails.length);
errors.slice(0, 10).forEach(e => console.log('  ERR:', e));
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length ? 1 : 0);
