/* mide-invierno.mjs — MEDICIÓN del mercado de invierno (brazo C del
   diseño cerrado en docs/ENTRE-TEMPORADAS.md §6). No es un smoke de UI:
   es el instrumento node de la pieza de composición.

   Verificación pre-registrada del diseño sobre La Liga 2000/01 → T+10:
   · volumen por ventana dentro de las bandas medidas por era
   · composición externa dominante en la era casa y cesiones alrededor de
     la mitad en agregado (las ventanas de 3 movimientos no tienen entero
     dentro de [35%,65%]; por eso la mezcla se mide agregada, no por año)
   · cesiones intra-liga 18-23 y escalón abajo estricto medido EN SITU
   · llegadas externas reales del digest internacional de la temporada,
     con qid/med/pos/edad coherentes, dedupe contra el mundo y monotonía
     (ningún externo entra dos veces aunque el cedido vuelva fuera)
   · colocación de composición: xtransfer/transfer mutan; xloan/loan no
     cambian la propiedad de verano
   · cuarentena del club del usuario, topes de ventana, determinismo bit
     a bit y control negativo sin digest
   · digest fusionado del movido intra-liga con cirugía controlada

   Uso: node tools/visual/mide-invierno.mjs */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;

const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const DUP_QID = 'Q10547163';
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const medOf = p => Math.round((p.pcf || {}).media || 60);
const avgSimple = c => c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
const seasonFile = y => 'public/data/intl/' + y + '-' + String((y + 1) % 100).padStart(2, '0') + '.json';
const intlByYear = {};
for (let y = 2000; y <= 2010; y++) {
  const f = seasonFile(y);
  if (existsSync(f)) intlByYear[y] = require('../../' + f);
}

const errors = [];
const fails = [];
const oks = [];
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };

function nuevaCtx() {
  const pool = EVP.namePoolOf(seed);
  return {
    pool,
    taken: new Set(pool.realNames),
    mineNames: new Set(runtimeProxy.map(p => String(p.name).toLowerCase())),
    loans: new Map(),
    winterSeen: new Set(),
    intlByYear,
  };
}
const mine = new Set(runtimeProxy.map(p => p.qid).filter(Boolean));

/* Composición continua paso a paso. Antes de cada paso se deriva la misma
   ventana sobre una copia para medir gap/colocación EN SITU y se verifica
   que evolveStep produce exactamente esos movimientos. */
function corridaContinua() {
  const ctx = nuevaCtx();
  let mundo = JSON.parse(JSON.stringify(seed));
  const porInvierno = [];
  for (let k = 1; k <= 10; k++) {
    const year = 2000 + k;
    const season = year - 1;
    const preClubs = JSON.parse(JSON.stringify(mundo.clubs));
    const preCtx = { ...ctx, competition: mundo.competition, country: mundo.country, bannedIds: mine };
    const preMoves = EVP.winterPass(preClubs, season, MAD_QID, preCtx);
    const mediasPre = {};
    mundo.clubs.forEach(c => { mediasPre[keyOf(c)] = avgSimple(c); });
    const step = EVP.evolveStep(mundo, year, MAD_QID, mine, ctx);
    mundo = step.pack;
    const moves = step.winterMoves || [];
    porInvierno.push({
      season,
      moves,
      preMoves,
      preClubs,
      bit: JSON.stringify(preMoves) === JSON.stringify(moves),
      gaps: moves.filter(m => m.type === 'loan').map(m => mediasPre[m.from] - mediasPre[m.to]),
    });
  }
  return { mundo, porInvierno, ctx };
}

console.log('== medición del mercado de invierno en node (La Liga 2000/01, 10 ventanas) ==');
const R = corridaContinua();
const rows = R.porInvierno;
const todas = rows.flatMap(r => r.moves);
const porTipo = t => todas.filter(m => m.type === t);
const esExterna = m => m.type === 'xtransfer' || m.type === 'xloan';

console.log('  volumen/mezcla por ventana:');
rows.forEach(r => {
  const tipos = r.moves.reduce((a, m) => { a[m.type] = (a[m.type] || 0) + 1; return a; }, {});
  console.log('    ' + r.season + ': ' + r.moves.length + ' movimientos ' + JSON.stringify(tipos));
});

check(rows.every(r => r.bit), 'integración en evolveStep bit a bit: la ventana previa medida en situ y winterMoves del paso son idénticas en las 10 ventanas');
const banda = y => y <= 2004 ? [3, 8] : y <= 2014 ? [8, 16] : [12, 24];
const fueraBanda = rows.filter(r => {
  const [lo, hi] = banda(r.season);
  return r.moves.length < lo || r.moves.length > hi;
});
check(fueraBanda.length === 0, 'volumen dentro de la banda de su era en las 10 ventanas (' + rows.map(r => r.moves.length).join(',') + ')');

const eraCasa = rows.filter(r => r.season <= 2004).flatMap(r => r.moves);
const extCasa = eraCasa.filter(esExterna).length;
const shareCasa = eraCasa.length ? 100 * extCasa / eraCasa.length : 0;
check(shareCasa >= 60 && shareCasa <= 75, 'externas dominantes en la era casa: ' + extCasa + '/' + eraCasa.length + ' = ' + shareCasa.toFixed(1) + '% (banda medida 60-75%)');
const shareLoans = todas.length ? 100 * todas.filter(m => m.loan).length / todas.length : 0;
check(shareLoans >= 35 && shareLoans <= 65, 'cesiones alrededor de la mitad en agregado T+10: ' + todas.filter(m => m.loan).length + '/' + todas.length + ' = ' + shareLoans.toFixed(1) + '%');

const intraLoans = todas.filter(m => m.type === 'loan');
const gaps = rows.flatMap(r => r.gaps);
check(intraLoans.length > 0 && gaps.length === intraLoans.length && gaps.every(g => g > 0), 'cesiones intra-liga con escalón abajo estricto: ' + gaps.filter(g => g > 0).length + '/' + gaps.length + ' con gap > 0');
check(intraLoans.every(m => m.age >= 18 && m.age <= 23), 'cesiones intra-liga solo 18-23 (rango visto ' + Math.min(...intraLoans.map(m => m.age)) + '-' + Math.max(...intraLoans.map(m => m.age)) + ')');

const externas = todas.filter(esExterna);
const malDigest = [];
let repetidos = 0;
const vistosExt = new Set();
externas.forEach(m => {
  const dig = intlByYear[m.wid ? Number(String(m.wid).slice(1, 5)) : NaN] || null;
  const real = dig && (dig.players || []).find(x => x.q === m.qid);
  if (!real || real.n !== m.name || Math.round(real.med) !== m.med || real.pos !== m.pos || real.age !== m.age) malDigest.push(m.qid + ':' + m.name);
  if (vistosExt.has(m.qid)) repetidos++;
  vistosExt.add(m.qid);
});
check(malDigest.length === 0, 'llegadas externas coherentes con el digest real de su temporada (qid/nombre/media/posición/edad) — ' + externas.length + ' llegadas, ' + malDigest.length + ' incoherentes');
check(repetidos === 0, 'monotonía de entrada: ningún externo entra dos veces en 10 ventanas, ni siquiera tras volver de una cesión (' + vistosExt.size + ' únicos)');
check(externas.every(m => m.qid && !(seed.clubs || []).some(c => (c.squad || []).some(p => p.qid === m.qid))), 'dedupe obligatorio contra el mundo semilla: ninguna llegada externa existía ya en La Liga 2000/01');
check(todas.every(m => m.from !== MAD_QID && m.to !== MAD_QID), 'cuarentena total del club del usuario: ni origen ni destino en ' + todas.length + ' movimientos');

/* Topes de ventana: dos salientes y dos entrantes por club como máximo. */
let topesMal = 0;
rows.forEach(r => {
  const sal = {}, ent = {};
  r.moves.forEach(m => {
    if (m.from && (m.type === 'transfer' || m.type === 'loan')) sal[m.from] = (sal[m.from] || 0) + 1;
    ent[m.to] = (ent[m.to] || 0) + 1;
  });
  Object.values(sal).concat(Object.values(ent)).forEach(n => { if (n > 2) topesMal++; });
});
check(topesMal === 0, 'topes de 2 salientes y 2 entrantes por club y ventana respetados en las 10 ventanas');

/* Colocación de composición en la copia en situ: permanente sí, cesión no. */
let malColocacion = 0;
let dorsalesMal = 0;
rows.forEach(r => {
  const clubes = {};
  r.preClubs.forEach(c => { clubes[keyOf(c)] = c; });
  r.preMoves.forEach(m => {
    const dst = clubes[m.to];
    const src = m.from ? clubes[m.from] : null;
    const enDst = dst && (dst.squad || []).some(p => (p.qid || p.name) === (m.qid || m.name));
    const enSrc = src && (src.squad || []).some(p => (p.qid || p.name) === (m.qid || m.name));
    if ((m.type === 'xtransfer' || m.type === 'transfer') && !enDst) malColocacion++;
    if (m.type === 'transfer' && enSrc) malColocacion++;
    if ((m.type === 'xloan' || m.type === 'loan') && enDst) malColocacion++;
    if (m.type === 'loan' && !enSrc) malColocacion++;
    if ((m.type === 'xtransfer' || m.type === 'transfer') && enDst) {
      const p = dst.squad.find(x => (x.qid || x.name) === (m.qid || m.name));
      const rep = dst.squad.filter(x => x.shirt === p.shirt).length;
      if (!p.shirt || rep !== 1) dorsalesMal++;
    }
  });
});
check(malColocacion === 0, 'colocación de composición: xtransfer/transfer mutan; xloan/loan no cambian la propiedad de verano (' + malColocacion + ' errores)');
check(dorsalesMal === 0, 'dorsal honesto de las entradas permanentes: sin hueco 0 ni duplicado dentro del destino (' + dorsalesMal + ' errores)');

/* Unicidad del mundo compuesto T+10, con el duplicado preexistente excluido. */
const ids = {};
let repsMundo = 0;
R.mundo.clubs.forEach(c => (c.squad || []).forEach(p => {
  const id = p.qid || p.name;
  if (id === DUP_QID) return;
  if (ids[id]) repsMundo++; else ids[id] = 1;
}));
check(repsMundo === 0, 'unicidad intacta en el mundo compuesto T+10 (' + repsMundo + ' repetidos, excluido el duplicado preexistente de la semilla)');

const R2 = corridaContinua();
const firma = r => JSON.stringify({
  inviernos: r.porInvierno.map(v => v.moves.map(m => [m.type, m.qid || m.name, m.from, m.to])),
  mundo: r.mundo.clubs.map(c => (c.squad || []).map(p => (p.qid || p.name) + ':' + medOf(p)).join(',')),
});
check(firma(R) === firma(R2), 'determinismo bit a bit en node: dos composiciones de 10 pasos reproducen ventanas y mundo');

/* Dedupe del usuario: un ancla internacional vetada por bannedIds (la vía
   de los fichajes del usuario) no puede entrar por la ventana aunque el
   azar determinista la tuviera elegida. */
const baseW0 = EVP.winterPass(JSON.parse(JSON.stringify(seed.clubs)), 2000, MAD_QID, {
  intl: intlByYear[2000], competition: seed.competition, country: seed.country,
});
const extW0 = baseW0.find(esExterna);
const banW0 = EVP.winterPass(JSON.parse(JSON.stringify(seed.clubs)), 2000, MAD_QID, {
  intl: intlByYear[2000], competition: seed.competition, country: seed.country,
  bannedIds: new Set([extW0 && extW0.qid].filter(Boolean)),
});
check(!!extW0 && !banW0.some(m => m.qid === extW0.qid), 'bannedIds del usuario vetan la entrada externa elegida (' + (extW0 && extW0.name) + ')');

/* Escalado de era pre-registrado en semillas reales posteriores: la misma
   ventana sobre el arranque 2010/11 debe caer en [8,16] y sobre 2024/25
   en [12,24], con externas reales y cuarentena intactas. */
const sufEra = y => String((y + 1) % 100).padStart(2, '0');
[[2010, [8, 16]], [2024, [12, 24]]].forEach(([yy, [lo, hi]]) => {
  const suf = sufEra(yy);
  const pk = require('../../public/data/seasons/ESP-LL-' + yy + '-' + suf + '.json');
  const intlY = require('../../public/data/intl/' + yy + '-' + suf + '.json');
  const madY = pk.clubs.find(c => (c.club_name || '').includes('Real Madrid'));
  const mv = EVP.winterPass(JSON.parse(JSON.stringify(pk.clubs)), yy, madY.club_qid, {
    intl: intlY, competition: pk.competition, country: pk.country,
  });
  const extY = mv.filter(esExterna);
  const malY = extY.filter(m => {
    const real = (intlY.players || []).find(x => x.q === m.qid);
    return !real || real.n !== m.name || Math.round(real.med) !== m.med || real.pos !== m.pos || real.age !== m.age;
  });
  check(mv.length >= lo && mv.length <= hi, 'escalado de era ' + yy + '/' + suf + ': volumen dentro de [' + lo + ',' + hi + '] (' + mv.length + ' movimientos)');
  check(extY.length > 0 && malY.length === 0 && mv.every(m => m.from !== madY.club_qid && m.to !== madY.club_qid),
    'escalado de era ' + yy + '/' + suf + ': externas reales del digest y cuarentena intactas (' + extY.length + ' externas, ' + malY.length + ' incoherentes)');
});

/* Control negativo: sin digest internacional, la ventana 2000 degrada a
   intra-liga sin inventar externos. */
const sinDigestMoves = EVP.winterPass(JSON.parse(JSON.stringify(seed.clubs)), 2000, MAD_QID, {
  competition: seed.competition,
  country: seed.country,
});
check(sinDigestMoves.length >= 3 && sinDigestMoves.length <= 8 && sinDigestMoves.every(m => !esExterna(m)), 'control negativo sin digest: solo intra-liga/cesiones, volumen honesto ' + sinDigestMoves.length + ' y cero externas inventadas');

/* Cirugía del digest fusionado. Se toma el primer movido intra-liga con
   identidad estable; se le abre hueco de potencial en la semilla clonada
   (la media no cambia, así que la ventana es idéntica) y se le da +1 en
   cada club. La fusión debe ser exactamente el envejecimiento con +2.
   Control de compensación: +1/-1 reproduce el ajuste 0. */
const primerIntra = EVP.winterPass(JSON.parse(JSON.stringify(seed.clubs)), 2000, MAD_QID, {
  intl: intlByYear[2000], competition: seed.competition, country: seed.country,
}).find(m => m.type === 'transfer' || m.type === 'loan');
check(!!primerIntra, 'la primera ventana tiene movimiento intra-liga para la cirugía del digest fusionado');
if (primerIntra) {
  const id = primerIntra.qid || primerIntra.name;
  const seedCir = JSON.parse(JSON.stringify(seed));
  let original = null;
  seedCir.clubs.forEach(c => (c.squad || []).forEach(p => {
    if ((p.qid || p.name) === id) {
      p.pcf = { ...(p.pcf || {}), potencial_max: Math.max((p.pcf || {}).potencial_max || 0, medOf(p) + 5) };
      original = p;
    }
  }));
  const ctxCir = nuevaCtx();
  const short = EV.shortName(primerIntra.name);
  ctxCir.digests = { 2001: {} };
  ctxCir.digests[2001][primerIntra.from + '|' + short] = 1;
  ctxCir.digests[2001][primerIntra.to + '|' + short] = 1;
  const paso = EVP.evolveStep(JSON.parse(JSON.stringify(seedCir)), 2001, MAD_QID, mine, ctxCir);
  let post = null;
  paso.pack.clubs.forEach(c => (c.squad || []).forEach(p => { if ((p.qid || p.name) === id) post = p; }));
  const esperado = EV.evolvePlayer(original, original.position, 2);
  check(!!post && !!esperado && post.pcf.media === esperado.pcf.media && post.pcf.potencial_max === esperado.pcf.potencial_max,
    'digest fusionado exacto: +1 en origen y +1 en destino envejecen como +2 único (' + primerIntra.name + ', media ' + (post && post.pcf.media) + ' vs esperada ' + (esperado && esperado.pcf.media) + ')');

  const ctxComp = nuevaCtx();
  ctxComp.digests = { 2001: {} };
  ctxComp.digests[2001][primerIntra.from + '|' + short] = 1;
  ctxComp.digests[2001][primerIntra.to + '|' + short] = -1;
  const pasoComp = EVP.evolveStep(JSON.parse(JSON.stringify(seedCir)), 2001, MAD_QID, mine, ctxComp);
  let postComp = null;
  pasoComp.pack.clubs.forEach(c => (c.squad || []).forEach(p => { if ((p.qid || p.name) === id) postComp = p; }));
  const esperado0 = EV.evolvePlayer(original, original.position, 0);
  check(!!postComp && !!esperado0 && postComp.pcf.media === esperado0.pcf.media,
    'compensación del digest partido: +1 en origen y −1 en destino suman 0, sin ruido de curva extra (' + primerIntra.name + ')');
}

console.log('\nRESUMEN: ' + oks.length + ' PASS, ' + fails.length + ' FAIL');
if (errors.length) console.log('errores de ejecución:', errors);
if (fails.length) { console.log('fallos:'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
console.log('MIDE-INVIERNO: OK');
