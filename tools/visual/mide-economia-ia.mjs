/* mide-economia-ia.mjs — INSTRUMENTO DE MEDICIÓN del diseño de economía
   viva de clubes IA (slice 11 de entre-temporadas). No es un smoke: es la
   sonda de calibración que mide lo que hay que decidir ANTES de cerrar el
   diseño, siguiendo la regla permanente de la línea (medición primero,
   diseño cerrado documentado, implementación solo si la evidencia lo
   sostiene).

   Cuatro bloques, todos en la ESCALA PLANA INTERNA del motor (la inflación
   de época es solo presentación vía moneyEraK — se imprime la conversión a
   M€ de la época para el contraste con las cifras históricas documentadas):

   A) La economía escalada por fuerza del juego aplicada a CADA club de la
      liga como si fuera el del usuario: caja inicial, presupuesto, TV,
      taquilla estimada (ticket por defecto 3500, demanda neutra 0.8 — sin
      appeal ni factor de posición, la referencia honesta) y masa salarial
      real de su plantilla (marketWage por jugador, la curva del motor).
      Quién queda en números rojos: ingresos de temporada (TV×38 +
      taquilla×19) contra nóminas de temporada (×38).
   B) El mercado interior medido en DINERO: composición año a año con la
      evolution.js viva (el mundo divergente real), precio de cada
      movimiento con la fórmula plana del catálogo (la misma que vería el
      usuario) y volumen por verano, por club comprador/vendedor y contra
      su presupuesto de fuerza — ¿puede un club pagar lo que el mercado le
      casaría?, ¿cuántos movimientos se financian con ventas?
   C) La presión: balance por club cruzado con fuerza y posición — el
      patrón «el descendido vende, el grande compra» que el diseño quiere
      explicar. Con la degradación de Segunda aplicada a los tres últimos
      (slice 7) para medir la presión del descenso.
   D) Contraste de magnitud con las cifras históricas documentadas en el
      proyecto (data.js moneyEraK: presupuesto real Madrid ~88M€ en 2000,
      Figo 60M€ en 2000, records ~200M€ en los 2020) — abstracción de
      magnitud, nunca clon.

   Uso: node tools/visual/mide-economia-ia.mjs [semilla] [veranos]
   Por defecto ESP-LL-2000-01 y 5 veranos de mercado interior. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;

const SEED_ID = process.argv[2] || 'ESP-LL-2000-01';
const VERANOS = Math.max(1, parseInt(process.argv[3] || '5', 10));
const seed = require('../../public/data/seasons/' + SEED_ID + '.json');
const world = require('../../public/data/world.json');
const YEAR0 = parseInt(SEED_ID.match(/(\d{4})-\d{2}/)[1], 10);

/* ---------- réplicas exactas de las fórmulas del motor (verificadas en
   los ficheros vivos a 2026-12-13) ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* packboot.js — hash del ruido del precio de catálogo */
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) & 0x7fffffff;
  return h;
}
/* league.js — curva salarial de mercado (el contrato individual) */
const wageAgeFactor = age => age == null ? 1 : age < 21 ? 0.75 : age < 24 ? 0.9 : age < 31 ? 1 : age < 33 ? 0.95 : 0.85;
function marketWage(med, age) {
  const w = 0.58 * Math.exp((clamp(med || 65, 40, 99) - 60) / 12) * wageAgeFactor(age);
  return Math.max(0.3, Math.round(w * 10) / 10);
}
/* packboot.js — fórmula plana del precio de catálogo (sin el descuento del
   director, que es del usuario, no del mercado) */
function catalogPrice(med, key) {
  const h = hashStr(String(key)) % 100;
  const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
  return Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
}
/* packboot.js — economía escalada por fuerza (división 1) */
const eco = s => ({
  startMoney: Math.round(400 + s * 16),
  startBudget: Math.round(200 + s * 8),
  tvIncome: Math.max(1, Math.round(8 + s * 0.2)),
  capacity: Math.round((15000 + s * 450) / 100) * 100,
});
/* league.js — taquilla a ticket 3500 (el precio de fábrica), demanda
   neutra 0.8 (sin appeal, mitad de tabla), factor copa fuera: solo liga */
function gatePerHomeMatch(cap, demand = 0.8, ticket = 3500) {
  const priceFactor = Math.pow(3500 / ticket, 0.75);
  const attendance = Math.round(Math.min(cap, cap * demand * priceFactor));
  return { attendance, income: attendance * ticket / 1e6 };
}
/* data.js — presentación de época: M€ mostrados por unidad interna */
const moneyEraK = y => 8 * Math.pow(1.045, y - 2000);
const toMeur = (internal, year) => internal * moneyEraK(year) / 166.386;

/* fuerza del registro por qid de club (la que usa derive para el usuario) */
const reg = world.leagues.find(l => l.pack === SEED_ID);
const strengthOf = {};
(reg ? reg.teams : []).forEach(t => { strengthOf[t.id] = t.strength; });

const medOf = p => Math.round((p.pcf || {}).media || 60);
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const ROUNDS = seed.clubs.length ? (seed.clubs.length - 1) * 2 : 38;
const HOME = ROUNDS / 2;

console.log('=== mide-economia-ia — ' + SEED_ID + ' — escala plana interna (M convirtiendo a M€ ' + YEAR0 + ' con K=' + moneyEraK(YEAR0).toFixed(2) + ')');
console.log('jornadas de liga: ' + ROUNDS + ' (' + HOME + ' en casa)');

/* ============ BLOQUE A — la economía del juego aplicada a cada club ============ */
console.log('\n--- A) economía escalada por fuerza por club (arranque de la semilla) ---');
console.log('club | s | nPros | medAvg | nómina/jornada | nómina/temp | TV/temp | taq/partido | taq/temp | ingresos/temp | balance/temp | startMoney | startBudget | capFórmula vs real');
const rowsA = [];
seed.clubs.forEach(c => {
  const s = strengthOf[keyOf(c)] || 70;
  const e = eco(s);
  const pros = c.squad || [];
  const avg = pros.length ? pros.reduce((a, p) => a + medOf(p), 0) / pros.length : 60;
  const wageRound = pros.reduce((a2, p) => a2 + marketWage(medOf(p), p.age_in_season), 0);
  const wageSeason = wageRound * ROUNDS;
  const tvSeason = e.tvIncome * ROUNDS;
  const gate = gatePerHomeMatch(e.capacity);
  const gateSeason = gate.income * HOME;
  const income = tvSeason + gateSeason;
  const balance = income - wageSeason;
  rowsA.push({
    name: c.club_name, key: keyOf(c), s, n: pros.length, avg, wageRound, wageSeason,
    tvSeason, gatePerMatch: gate.income, gateSeason, income, balance,
    startMoney: e.startMoney, startBudget: e.startBudget, capF: e.capacity, capR: c.stadium_capacity || 0,
  });
});
rowsA.sort((a, b) => b.s - a.s);
rowsA.forEach(r => {
  console.log([
    r.name, r.s, r.n, r.avg.toFixed(1),
    r.wageRound.toFixed(1), Math.round(r.wageSeason), Math.round(r.tvSeason),
    Math.round(r.gatePerMatch), Math.round(r.gateSeason), Math.round(r.income),
    Math.round(r.balance), r.startMoney, r.startBudget,
    r.capF + '/' + (r.capR || '—'),
  ].join(' | '));
});
const reds = rowsA.filter(r => r.balance < 0);
console.log('en rojo (nóminas > ingresos): ' + reds.length + '/' + rowsA.length + ' — ' + reds.map(r => r.name + ' (' + Math.round(r.balance) + ')').join(', '));
console.log('balance medio/mediana: ' + Math.round(rowsA.reduce((a, r) => a + r.balance, 0) / rowsA.length) + ' / ' + Math.round(rowsA.map(r => r.balance).sort((a, b) => a - b)[Math.floor(rowsA.length / 2)]));

/* ============ BLOQUE C (adelantado, usa rowsA) — la presión cruzada ============ */
console.log('\n--- C) la presión: balance contra fuerza y contra el descenso ---');
console.log('(balance/temp ya impreso arriba; aquí la degradación de Segunda del slice 7 sobre los 3 más flojos)');
const worst = rowsA.slice(-3);
worst.forEach(r => {
  const tv2 = Math.max(1, Math.round((8 + r.s * 0.2) * 0.25)) * ROUNDS;
  const gate2 = gatePerHomeMatch(r.capF, 0.8 * 0.65);
  const income2 = tv2 + gate2.income * HOME;
  console.log(r.name + ' en Segunda: TV/temp ' + Math.round(tv2) + ' taq/temp ' + Math.round(gate2.income * HOME) + ' ingresos ' + Math.round(income2) + ' vs nómina ' + Math.round(r.wageSeason) + ' → balance ' + Math.round(income2 - r.wageSeason) + ' (en Primera: ' + Math.round(r.balance) + ')');
});
/* correlación fuerza↔balance */
const xs = rowsA.map(r => r.s), ys = rowsA.map(r => r.balance);
const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
const cov = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.length;
const vx = xs.reduce((a, x) => a + (x - mx) * (x - mx), 0) / xs.length;
const vy = ys.reduce((a, y) => a + (y - my) * (y - my), 0) / ys.length;
console.log('correlación fuerza↔balance: r=' + (cov / Math.sqrt(vx * vy)).toFixed(2) + ' (positivo = el grande ingresa más de lo que paga)');

/* ============ BLOQUE B — el mercado interior medido en dinero ============ */
console.log('\n--- B) el mercado interior en dinero (' + VERANOS + ' veranos de composición viva) ---');
const USER_KEY = keyOf(seed.clubs.find(c => (c.club_name || '').includes('Real Madrid')) || seed.clubs[0]);
const pool = EVP.namePoolOf(seed);
const taken = new Set(pool.realNames);
const ctx = { pool, taken, mineNames: new Set(), winterFn: null };  // medición del mercado de verano: invierno apagado
let worldNow = JSON.parse(JSON.stringify(seed));
const clubName = {};
seed.clubs.forEach(c => { clubName[keyOf(c)] = c.club_name; });

const aggNet = {};   // key -> neto acumulado (ventas - compras) en interno
const aggSpend = {}; // key -> gasto en compras
const aggEarn = {};  // key -> ingreso por ventas
for (let k = 1; k <= VERANOS; k++) {
  const year = YEAR0 + k;
  const st = EVP.evolveStep(worldNow, year, USER_KEY, new Set(), ctx);
  worldNow = st.pack;
  const moves = st.moves || [];
  let vol = 0, maxPrice = 0, topMove = null;
  const spend = {}, earn = {};
  const overBudget = [];
  moves.forEach(m => {
    const price = catalogPrice(m.med, m.qid || m.name);
    vol += price;
    spend[m.to] = (spend[m.to] || 0) + price;
    earn[m.from] = (earn[m.from] || 0) + price;
    aggSpend[m.to] = (aggSpend[m.to] || 0) + price;
    aggEarn[m.from] = (aggEarn[m.from] || 0) + price;
    aggNet[m.from] = (aggNet[m.from] || 0) + price;
    aggNet[m.to] = (aggNet[m.to] || 0) - price;
    if (price > maxPrice) { maxPrice = price; topMove = m; }
  });
  Object.keys(spend).forEach(dk => {
    const s = strengthOf[dk] || 70;
    const budget = eco(s).startBudget;
    if (spend[dk] > budget) overBudget.push((clubName[dk] || dk) + ' gasta ' + spend[dk] + ' > presupuesto ' + budget);
  });
  const net = {};
  Object.keys(spend).forEach(dk => { net[dk] = (net[dk] || 0) - spend[dk]; });
  Object.keys(earn).forEach(ok => { net[ok] = (net[ok] || 0) + earn[ok]; });
  const buyers = Object.entries(net).filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
  const sellers = Object.entries(net).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  console.log('verano ' + year + ': ' + moves.length + ' movimientos, volumen ' + vol + ' interno (~' + Math.round(toMeur(vol, year)) + ' M€ ' + year + '), precio medio ' + (moves.length ? Math.round(vol / moves.length) : 0) + ', techo ' + maxPrice + (topMove ? ' (' + topMove.name + ' med ' + topMove.med + ' ' + (clubName[topMove.from] || '') + '→' + (clubName[topMove.to] || '') + ')' : ''));
  console.log('  comprador neto top3: ' + buyers.slice(0, 3).map(([kk, v]) => (clubName[kk] || kk) + ' ' + v).join(' | '));
  console.log('  vendedor neto top3:  ' + sellers.slice(0, 3).map(([kk, v]) => (clubName[kk] || kk) + ' +' + v).join(' | '));
  console.log('  clubes que superan su startBudget de fuerza en UN verano: ' + (overBudget.length ? overBudget.join(' ; ') : 'ninguno'));
}
console.log('\nacumulado ' + VERANOS + ' veranos — neto por club (positivo = vendedor neto):');
Object.entries(aggNet).sort((a, b) => b[1] - a[1]).forEach(([kk, v]) => {
  const s = strengthOf[kk] || 70;
  console.log('  ' + (clubName[kk] || kk) + ' (s' + s + '): neto ' + (v >= 0 ? '+' : '') + v + ' — compras ' + (aggSpend[kk] || 0) + ', ventas ' + (aggEarn[kk] || 0));
});

/* ============ BLOQUE E — deriva a horizonte largo y causalidad económica ============ */
console.log('\n--- E) deriva de la masa salarial y causalidad de la dirección del dinero ---');
/* correlación fuerza↔neto acumulado del mercado: ¿compran los grandes? */
{
  const pares = Object.entries(aggNet).map(([kk, v]) => [strengthOf[kk] || 70, v]);
  if (pares.length > 2) {
    const mx2 = pares.reduce((a, p) => a + p[0], 0) / pares.length;
    const my2 = pares.reduce((a, p) => a + p[1], 0) / pares.length;
    const cov2 = pares.reduce((a, p) => a + (p[0] - mx2) * (p[1] - my2), 0) / pares.length;
    const vx2 = pares.reduce((a, p) => a + (p[0] - mx2) ** 2, 0) / pares.length;
    const vy2 = pares.reduce((a, p) => a + (p[1] - my2) ** 2, 0) / pares.length;
    console.log('correlación fuerza↔neto de traspasos acumulado: r=' + (cov2 / Math.sqrt(vx2 * vy2)).toFixed(2) + ' (negativo = los GRANDES son compradores netos, lo histórico; positivo = al revés)');
  }
}
/* nóminas año a año en la composición viva, 10 veranos, y la ratio de
   presión nómina/ingresos por banda de fuerza — ¿el mundo genera presión
   económica orgánica con el tiempo o todos se enriquecen siempre? */
{
  let w2 = JSON.parse(JSON.stringify(seed));
  const pool2 = EVP.namePoolOf(seed);
  const ctx2 = { pool: pool2, taken: new Set(pool2.realNames), mineNames: new Set(), winterFn: null };
  console.log('año | nóminaLiga/temp | nómina grande (s>=75) | nómina chico (s<60) | ratio presión grande | ratio presión chico | precioMedioMovidos | precio/nóminaVendedor chico típica');
  for (let k = 1; k <= 10; k++) {
    const year = YEAR0 + k;
    const st = EVP.evolveStep(w2, year, USER_KEY, new Set(), ctx2);
    w2 = st.pack;
    let payTotal = 0, payBig = 0, paySmall = 0, nBig = 0, nSmall = 0, incBig = 0, incSmall = 0;
    w2.clubs.forEach(c => {
      const s = strengthOf[keyOf(c)] || 70;
      const e = eco(s);
      const pay = (c.squad || []).reduce((a, p) => a + marketWage(medOf(p), p.age_in_season), 0) * ROUNDS;
      const income = e.tvIncome * ROUNDS + gatePerHomeMatch(e.capacity).income * HOME;
      payTotal += pay;
      if (s >= 75) { payBig += pay; incBig += income; nBig++; }
      if (s < 60) { paySmall += pay; incSmall += income; nSmall++; }
    });
    const moves = st.moves || [];
    const prices = moves.map(m => catalogPrice(m.med, m.qid || m.name));
    const avgPrice = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    /* transformatividad: el precio medio de venta como fracción de la
       nómina anual del vendedor — para el chico, vender UN jugador
       corriente paga media plantilla; para el grande, calderilla */
    const payChicoPorClub = nSmall ? paySmall / nSmall : 1;
    console.log([
      year, Math.round(payTotal),
      nBig ? Math.round(payBig / nBig) : '-', nSmall ? Math.round(paySmall / nSmall) : '-',
      nBig ? (payBig / incBig).toFixed(2) : '-', nSmall ? (paySmall / incSmall).toFixed(2) : '-',
      Math.round(avgPrice), (avgPrice / payChicoPorClub).toFixed(2),
    ].join(' | '));
  }
}

/* ============ BLOQUE D — contraste de magnitud con lo histórico documentado ============ */
console.log('\n--- D) contraste con las cifras históricas documentadas (presentación de época) ---');
const sMad = strengthOf[USER_KEY] || 79;
const eMad = eco(sMad);
console.log('ancla data.js: presupuesto real Madrid 2000 ~88M€ — el juego muestra startMoney ' + eMad.startMoney + ' interno = ' + Math.round(toMeur(eMad.startMoney, YEAR0)) + ' M€ y startBudget ' + eMad.startBudget + ' = ' + Math.round(toMeur(eMad.startBudget, YEAR0)) + ' M€');
[70, 75, 78, 82, 85, 88, 90].forEach(med => {
  const p = catalogPrice(med, 'probe' + med);
  console.log('med ' + med + ' → precio plano ~' + p + ' interno = ~' + Math.round(toMeur(p, YEAR0)) + ' M€ ' + YEAR0 + ' (sin ruido hash exacto, referencia)');
});
console.log('ancla histórica: Figo 60M€ en 2000 — en interno de época serían ~' + Math.round(60 * 166.386 / moneyEraK(2000)) + ' internos; un med 88-90 de catálogo se mueve en la banda impresa arriba');
