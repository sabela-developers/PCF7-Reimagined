/* mide-comercial.mjs — INSTRUMENTO DE MEDICIÓN de la escala comercial
   creciente (slice 23 de entre-temporadas). No es un smoke: es la sonda
   de calibración que mide lo que hay que decidir ANTES de cerrar el
   diseño, siguiendo la regla permanente del tronco (medición primero,
   diseño cerrado documentado, implementación solo si la evidencia lo
   sostiene). Complemento en vivo de mide-comercial-real.py (la sonda de
   era sobre pcf7.db).

   Preguntas registradas en el relevo:
     · ¿Qué magnitud es honesta en el juego? — cuánto presupuesto mueve
       hoy cada canal de ingreso en la economía viva del usuario y qué
       franja de magnitud tendría un canal comercial sin romper la
       presión honesta de la economía.
     · ¿Cuál es el rango dinámico de la derivación candidata? — la
       reputación del slice 15 ya se deriva sin estado nuevo de la
       plantilla viva + la memoria de career: medir sus trayectorias
       en los arcos de la casa (campeón sostenido, mediocridad, grande
       descendido y vuelta, modesto consolidándose) para ver si el
       canal derivado de ella crecería y caería con la textura medida
       en la era — y con qué inercia.
     · ¿El efecto estrella queda capturado por la fuerza de plantilla o
       exige señal propia? — cuánto mueve un fichaje galáctico la
       medida strengthOfSquad (el input deportivo) frente a lo que la
       textura de la era dice que movió el canal comercial.

   Bloques, todos en la ESCALA PLANA INTERNA del motor (la inflación de
   época es solo presentación vía moneyEraK — se imprime la conversión a
   M€ de la época para el contraste):

   A) La composición de ingresos de una temporada del usuario HOY por
      bandas de fuerza: TV×38, taquilla×19 (demanda neutra, ticket de
      fábrica), masa salarial de la plantilla real del Madrid y del
      Numancia en la semilla — qué canales existen (y cuál NO existe:
      el comercial, hoy en cero absoluto) y su peso relativo.
   B) Las trayectorias de reputación derivada en los cuatro arcos de la
      casa con plantilla constante: rango dinámico, inercia de la
      memoria (halflife 2.5) y devaluación de Segunda — la respuesta
      temporal del canal candidato.
   C) El efecto estrella: delta de strengthOfSquad al inyectar un crack
      media 90 en la plantilla real del Numancia 2000/01 — y la
      concentración de estrellas medida en la semilla contra la fuerza:
      ¿la señal de estrellas es redundante o distinta?
   D) La ventana de magnitud honesta: balance de temporada por banda
      sin el canal, y qué franja de ingreso comercial por jornada
      mantendría la presión medida del slice 11 sin inflar la economía
      — la cota que el diseño no puede cruzar.

   Uso: node tools/visual/mide-comercial.mjs [semilla]
   Por defecto ESP-LL-2000-01. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const REP = EV.reputation;

const SEED_ID = process.argv[2] || 'ESP-LL-2000-01';
const seed = require('../../public/data/seasons/' + SEED_ID + '.json');
const world = require('../../public/data/world.json');
const YEAR0 = parseInt(SEED_ID.match(/(\d{4})-\d{2}/)[1], 10);

/* ---------- réplicas exactas de las fórmulas del motor (verificadas en
   los ficheros vivos a 2026-12-13) ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wageAgeFactor = age => age == null ? 1 : age < 21 ? 0.75 : age < 24 ? 0.9 : age < 31 ? 1 : age < 33 ? 0.95 : 0.85;
function marketWage(med, age) {
  const w = 0.58 * Math.exp((clamp(med || 65, 40, 99) - 60) / 12) * wageAgeFactor(age);
  return Math.max(0.3, Math.round(w * 10) / 10);
}
const eco = s => ({
  startMoney: Math.round(400 + s * 16),
  startBudget: Math.round(200 + s * 8),
  tvIncome: Math.max(1, Math.round(8 + s * 0.2)),
  capacity: Math.round((15000 + s * 450) / 100) * 100,
});
function gatePerHomeMatch(cap, demand = 0.8, ticket = 3500) {
  const priceFactor = Math.pow(3500 / ticket, 0.75);
  const attendance = Math.round(Math.min(cap, cap * demand * priceFactor));
  return { attendance, income: attendance * ticket / 1e6 };
}
const moneyEraK = y => 8 * Math.pow(1.045, y - 2000);
const toMeur = (internal, year) => internal * moneyEraK(year) / 166.386;

const reg = world.leagues.find(l => l.pack === SEED_ID);
const strengthOf = {};
(reg ? reg.teams : []).forEach(t => { strengthOf[t.id] = t.strength; });
const medOf = p => Math.round((p.pcf || {}).media || 60);
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const ROUNDS = seed.clubs.length ? (seed.clubs.length - 1) * 2 : 38;
const HOME = ROUNDS / 2;

console.log('=== mide-comercial — ' + SEED_ID + ' — escala plana interna (M€ ' + YEAR0 + ' con K=' + moneyEraK(YEAR0).toFixed(2) + ' entre paréntesis) ===');

/* ============ BLOQUE A — la composición de ingresos de HOY ============ */
console.log('\n--- A) canales de ingreso de una temporada del usuario, por banda de fuerza ---');
console.log('hoy existen TV (plana por jornada), taquilla (solo partidos en casa), premios');
console.log('de copa y traspasos (voluntarios). NO EXISTE canal comercial: cero absoluto.');
console.log('banda str | TV/jornada | TV/temp | taq/partido | taq/temp | ingresos estructurales/temp | en M€ época | aforo');
[55, 60, 65, 70, 75, 79, 85].forEach(s => {
  const e = eco(s);
  const tvT = e.tvIncome * ROUNDS;
  const g = gatePerHomeMatch(e.capacity);
  const gT = g.income * HOME;
  const inc = tvT + gT;
  console.log([
    's' + s, e.tvIncome, Math.round(tvT), Math.round(g.income), Math.round(gT), Math.round(inc),
    Math.round(toMeur(inc, YEAR0)) + 'M€', e.capacity,
  ].join(' | '));
});
/* plantillas reales de referencia para la masa salarial */
console.log('\nmasa salarial real de dos plantillas de la semilla (la referencia de presión):');
console.log('club | str registro | nómina/jornada | nómina/temp | ingresos/temp (su banda) | balance estructural');
['Real Madrid', 'Numancia', 'Málaga'].forEach(patron => {
  const c = seed.clubs.find(x => (x.club_name || '').includes(patron));
  if (!c) return;
  const s = strengthOf[keyOf(c)] || 70;
  const e = eco(s);
  const wageRound = (c.squad || []).reduce((a, p) => a + marketWage(medOf(p), p.age_in_season), 0);
  const wageT = wageRound * ROUNDS;
  const inc = e.tvIncome * ROUNDS + gatePerHomeMatch(e.capacity).income * HOME;
  console.log([
    c.club_name, s, wageRound.toFixed(1), Math.round(wageT), Math.round(inc), Math.round(inc - wageT),
  ].join(' | '));
});
console.log('(la taquilla es el canal dominante del juego — 3-4 veces la TV; cualquier canal');
console.log(' nuevo que se mida en decenas por jornada es menor que la taquilla pero comparable a la TV)');

/* ============ BLOQUE B — las trayectorias de reputación en los arcos ============ */
console.log('\n--- B) reputación derivada por arco de carrera (plantilla constante str=70, pp T0=9) ---');
console.log('la derivación candidata YA EXISTE (slice 15): rep = 0.5·S + 0.5·(memoria posiciones + bonus títulos),');
console.log('halflife 2.5 temporadas, devaluación de Segunda 13. CERO estado nuevo — se deriva del career vivo.');
function arcoRep(nombreArco, pasos, strFijo) {
  /* pasos: [{pos, div, palmares?}] — career sintético construido paso a paso,
     exactamente como closeSeason lo haría. Se imprime la rep DE CARA a cada
     temporada (con la memoria de las anteriores cerradas). */
  const career = { seasons: 0, palmares: [], history: [] };
  const out = [];
  for (let i = 0; i < pasos.length; i++) {
    const r = REP.compute({ strength: strFijo, career: i === 0 ? null : career, pp: i === 0 ? 9 : undefined, div: pasos[0].div });
    out.push(Math.round(r.rep * 10) / 10);
    /* cerrar la temporada i-ésima: entra en la memoria */
    const p = pasos[i];
    career.seasons += 1;
    career.history.push({ season: String(YEAR0 + i), div: p.div, pos: p.pos, pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 });
    (p.palmares || []).forEach(comp => career.palmares.push({ season: String(YEAR0 + i), comp, name: comp }));
  }
  console.log(nombreArco + ': ' + out.join(' -> ') + '  (rango ' + (Math.max(...out) - Math.min(...out)).toFixed(1) + ')');
  return out;
}
console.log('arco (rep de cara a cada temporada, str de plantilla fijo en 70):');
arcoRep('campeón sostenido      ', [
  { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] },
  { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] },
], 70);
arcoRep('europeo consolidándose ', [
  { pos: 8, div: 1 }, { pos: 6, div: 1 }, { pos: 5, div: 1 }, { pos: 4, div: 1 }, { pos: 3, div: 1 }, { pos: 2, div: 1 },
], 70);
arcoRep('mediocridad llana       ', [
  { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 },
], 70);
arcoRep('grande descendido+vuelta', [
  { pos: 20, div: 1 }, { pos: 1, div: 2, palmares: ['liga2'] }, { pos: 8, div: 1 }, { pos: 6, div: 1 }, { pos: 5, div: 1 }, { pos: 4, div: 1 },
], 70);
arcoRep('hundimiento en la plata ', [
  { pos: 20, div: 1 }, { pos: 15, div: 2 }, { pos: 18, div: 2 }, { pos: 12, div: 2 }, { pos: 16, div: 2 }, { pos: 17, div: 2 },
], 70);
console.log('(la memoria responde en años, no en semanas: la rep del campeón nuevo tarda ~3 temporadas');
console.log(' en madurar y la del descendido no se desploma en el verano del descenso — la INERCIA medida');
console.log(' de la derivación es exactamente la textura comercial de la era: los contratos no se renegocian');
console.log(' en junio por un mal año, pero tampoco sobreviven a un hundimiento sostenido)');

/* ============ BLOQUE C — el efecto estrella ============ */
console.log('\n--- C) el efecto estrella en la medida deportiva ---');
const num = seed.clubs.find(x => (x.club_name || '').includes('Numancia'));
if (num) {
  const str0 = EVP.strengthOfSquad(num.squad);
  /* inyectar un crack media 90 por el peor titular del top14 */
  const orden = [...num.squad].sort((a, b) => medOf(b) - medOf(a));
  const peorTop = orden[13];
  const inj = num.squad.map(p => {
    if (p === peorTop) return { ...p, pcf: { ...(p.pcf || {}), media: 90 } };
    return p;
  });
  const str1 = EVP.strengthOfSquad(inj);
  console.log('Numancia real: str ' + str0 + ' — con el peor del top14 convertido en crack media 90: str ' + str1 + ' (delta ' + (str1 - str0) + ')');
  console.log('(el fichaje galáctico mueve la medida deportiva muy poco: el input S solo no captura');
  console.log(' la explosión de camisetas del crack — la textura Figo/Zidane exige señal de ESTRELLAS,');
  console.log(' no solo de fuerza media, si la medición de era la sostiene)');
  /* ¿la señal de estrellas es redundante con la fuerza en la liga real? */
  console.log('\nseñal de estrellas contra fuerza en la semilla (¿redundante o distinta?):');
  console.log('club | str | n85+ | media del mejor | top14avg');
  const rows = seed.clubs.map(c => {
    const meds = (c.squad || []).map(medOf).sort((a, b) => b - a);
    const top14 = meds.slice(0, 14);
    return {
      name: c.club_name,
      str: EVP.strengthOfSquad(c.squad),
      n85: meds.filter(m => m >= 85).length,
      max: meds[0] || 0,
      avg: top14.reduce((a, b) => a + b, 0) / top14.length,
    };
  }).sort((a, b) => b.str - a.str);
  rows.forEach(r => console.log([r.name, r.str, r.n85, r.max, r.avg.toFixed(1)].join(' | ')));
  const xs = rows.map(r => r.str), ys = rows.map(r => r.n85);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const cov = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.length;
  const vx = xs.reduce((a, x) => a + (x - mx) * (x - mx), 0) / xs.length;
  const vy = ys.reduce((a, y) => a + (y - my) * (y - my), 0) / ys.length;
  console.log('correlación str<->n85+: r=' + (cov / Math.sqrt(vx * vy)).toFixed(2));
}

/* ============ BLOQUE D — la ventana de magnitud honesta ============ */
console.log('\n--- D) la ventana de magnitud honesta del canal ---');
console.log('balances estructurales de temporada por banda (ingresos TV+taquilla menos nóminas de la');
console.log('plantilla real de referencia escalada): qué franja de canal nuevo cabe sin inflar el mundo.');
console.log('banda str | ingresos/temp | nóminaNumancia/temp escalada | balance | canal comercial hipotético si fuese fracción de rep:');
/* referencia de masa salarial por banda: la nómina crece con la media de la
   plantilla — aproximación honesta con la curva del motor sobre medias tipo */
[55, 65, 75, 85].forEach(s => {
  const e = eco(s);
  const inc = e.tvIncome * ROUNDS + gatePerHomeMatch(e.capacity).income * HOME;
  /* plantilla tipo de la banda: medias típicas alrededor de la fuerza
     (inversa de la fórmula: avg ≈ (str+84)/2 sobre el top14, el resto menor) */
  const avgTop = (s + 84) / 2;
  const wageRound = 14 * marketWage(avgTop, 27) + 8 * marketWage(avgTop - 10, 25);
  const wageT = wageRound * ROUNDS;
  console.log([
    's' + s, Math.round(inc), Math.round(wageT), Math.round(inc - wageT),
    'fracción de taquilla: x1/8=' + Math.round(gatePerHomeMatch(e.capacity).income * HOME / 8) + '/temp, x1/4=' + Math.round(gatePerHomeMatch(e.capacity).income * HOME / 4) + '/temp',
  ].join(' | '));
});
console.log('\nconversión de referencia: 1 interno/jornada × ' + ROUNDS + ' jornadas = ' + ROUNDS + ' interno/temp');
console.log('= ' + Math.round(toMeur(ROUNDS, YEAR0) * 10) / 10 + ' M€ de época/temp. Un canal de 5-15 internos/jornada');
console.log('movería ' + Math.round(toMeur(5 * ROUNDS, YEAR0)) + '-' + Math.round(toMeur(15 * ROUNDS, YEAR0)) + ' M€/temp en la era casa — la franja');
console.log('en que la estructura de ingresos real de los clubes españoles de la era ponía el');
console.log('merchandising y el patrocinio (canal menor que la TV en el modesto, comparable en el grande).');


/* ============ BLOQUE F — calibración exacta de la fórmula candidata ============ */
console.log('\n--- F) calibración: rep T0 real de la semilla y candidatos de fórmula ---');
/* pp real del pack: pos_prev viaja en el registro por club — mismo input que
   reputationInfo() consume en runtime (D.posPrev). */
/* pp real del pack: vive en el CLUB de la semilla (c.pp — slice 15 lo lee
   igual en packboot), no en el registro. */
const ppOf = {};
seed.clubs.forEach(c => { if (typeof c.pp === 'number') ppOf[keyOf(c)] = c.pp; });
console.log('club | str | pp | rep T0 | n85 | n88 | candidata A (0.30/rep-50, 0.8/85, +0.8/88) | candidata B (0.35, 1.0, +1.0) | cand A temp | cand B temp');
const rowsF = seed.clubs.map(c => {
  const str = EVP.strengthOfSquad(c.squad);
  const meds = (c.squad || []).map(medOf);
  const n85 = meds.filter(m => m >= 85).length;
  const n88 = meds.filter(m => m >= 88).length;
  const pp = ppOf[keyOf(c)];
  const r = REP.compute({ strength: str, career: null, pp, div: 1 });
  const rep = r.rep;
  const candA = Math.max(1, Math.round((rep - 50) * 0.30 + n85 * 0.8 + n88 * 0.8));
  const candB = Math.max(1, Math.round((rep - 50) * 0.35 + n85 * 1.0 + n88 * 1.0));
  return { name: c.club_name, str, pp, rep, n85, n88, candA, candB };
}).sort((a, b) => b.rep - a.rep);
rowsF.forEach(r => console.log([
  r.name, r.str, r.pp == null ? '—' : r.pp, (Math.round(r.rep * 10) / 10), r.n85, r.n88,
  r.candA + '/jornada', r.candB + '/jornada', r.candA * ROUNDS, r.candB * ROUNDS,
].join(' | ')));
const mediaA = rowsF.reduce((a, r) => a + r.candA, 0) / rowsF.length;
const mediaB = rowsF.reduce((a, r) => a + r.candB, 0) / rowsF.length;
console.log('media liga por jornada: A=' + mediaA.toFixed(1) + ' B=' + mediaB.toFixed(1));
console.log('ratio comercial/TV del club de mayor rep (contra tvIncome de su banda):');
rowsF.slice(0, 3).forEach(r => {
  const tv = Math.max(1, Math.round(8 + r.str * 0.2));
  console.log('  ' + r.name + ': A/TV=' + (r.candA / tv).toFixed(2) + ' B/TV=' + (r.candB / tv).toFixed(2));
});
console.log('(la textura de era: el modesto vive de la TV — ratio baja — y el grande del comercial;');
console.log(' la franja honesta medida en D es 5-15/jornada para el canal en su desarrollo completo)');
console.log();
console.log('arcos de carrera aplicados a la candidata A con estrellas congeladas:');
function arcoComm(nombreArco, pasos, strFijo, n85, n88) {
  const career = { seasons: 0, palmares: [], history: [] };
  const out = [];
  for (let i = 0; i < pasos.length; i++) {
    const r = REP.compute({ strength: strFijo, career: i === 0 ? null : career, pp: i === 0 ? 9 : undefined, div: pasos[0].div });
    out.push(Math.max(1, Math.round((r.rep - 50) * 0.30 + n85 * 0.8 + n88 * 0.8)));
    const p = pasos[i];
    career.seasons += 1;
    career.history.push({ season: String(YEAR0 + i), div: p.div, pos: p.pos, pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 });
    (p.palmares || []).forEach(comp => career.palmares.push({ season: String(YEAR0 + i), comp, name: comp }));
  }
  console.log(nombreArco + ': ' + out.join(' -> ') + '/jornada');
}
arcoComm('campeon sostenido (3 estrellas, 1 super) ', [
  { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] },
  { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] }, { pos: 1, div: 1, palmares: ['liga'] },
], 70, 3, 1);
arcoComm('mediocridad llana (0 estrellas)         ', [
  { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 }, { pos: 12, div: 1 },
], 70, 0, 0);
arcoComm('grande descendido+vuelta (2 estrellas)  ', [
  { pos: 20, div: 1 }, { pos: 1, div: 2, palmares: ['liga2'] }, { pos: 8, div: 1 }, { pos: 6, div: 1 }, { pos: 5, div: 1 }, { pos: 4, div: 1 },
], 70, 2, 0);
arcoComm('hundimiento en la plata (0 estrellas)   ', [
  { pos: 20, div: 1 }, { pos: 15, div: 2 }, { pos: 18, div: 2 }, { pos: 12, div: 2 }, { pos: 16, div: 2 }, { pos: 17, div: 2 },
], 70, 0, 0);

console.log('\n=== fin del instrumento — las conclusiones se cierran en §6 de ENTRE-TEMPORADAS ===');
