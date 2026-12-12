/* mide-cesiones.mjs — INSTRUMENTO DE MEDICIÓN de la deuda de cesiones del
   tronco mundo-vivo (deuda documentada del slice 10: «los ≤21 no se mueven
   en v1 — la vía real de esos movimientos es la cesión, que el juego no
   modela; vender a la perla de 19 años sin cesiones sería la mentira peor»;
   y vía de minutos para las perlas sin hueco del slice 12). NO es un smoke
   ni toca el juego: es la sonda que alimenta el diseño cerrado, siguiendo
   el protocolo del tronco (medición con instrumento versionado → diseño
   cerrado documentado → implementación solo si la evidencia lo sostiene).

   Tres bloques en una sola corrida:
   · A — la evidencia real de las cesiones (lo imprime antes que este
     bloque el extractor python mide-cesiones-real.py sobre pcf7.db, la
     base de datos de verdad: flag cesion de las fichas de Wikipedia).
   · B — la presión de estancamiento en el juego: con la escalera de
     minutos del slice 12 (share ≥ 0.55 → +1; 0.30-0.55 → 0; 0.10-0.30
     → −1; < 0.10 → −2; en CRECIMIENTO el total nunca baja de 0 — la
     perla no pierde media, pierde el crecimiento entero: estancamiento),
     ¿cuántos jugadores ≤23 de una plantilla típica no pueden llegar
     estructuralmente a los minutos que los desarrollan? Medida
     estructural honesta: rank por media dentro de su demarcación contra
     los slots del once (POR 1 / DEF 4 / MED 4 / DEL 2) y la profundidad
     de rotación (×1.5). No simula comportamiento del usuario — mide el
     techo estructural bajo rotación meritocrática: el jugador siempre
     PUEDE forzar minutos a mano, la medida es cuánto cuesta.
   · C — la desviación de textura del mundo compuesto sin cesiones:
     stock de jugadores ≤23 en los clubes fuertes del mundo divergente
     a T+5/T+10 contra los packs reales equivalentes. Sin cesiones los
     grandes acumulan en plantilla a los que la realidad cede.

   Uso: node tools/visual/mide-cesiones.mjs   (requiere python en PATH —
   el pipeline ETL del proyecto es python, garantía de la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-real.py)\n');
  execSync('python tools/visual/mide-cesiones-real.py', { stdio: 'inherit' });
}

/* ---------- preparación node ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const seed24 = require('../../public/data/seasons/ESP-LL-2024-25.json');

const medOf = p => Math.round((p.pcf || {}).media || 60);
const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
const SLOTS = { POR: 1, DEF: 4, MED: 4, DEL: 2 };   // once tipo 4-4-2
const ROT = 1.5;   // profundidad de rotación: titulares + la mitad viven con minutos

/* rank estructural por demarcación: devuelve la banda de minutos a la que
   puede aspirar el jugador bajo rotación meritocrática.
   titular: rank <= slots → share >= 0.55 alcanzable (+1)
   rotación: rank <= slots*1.5 → share 0.10-0.55 (0 o −1)
   vacío: más profundo → share < 0.10 (−2, estancamiento seguro) */
function bandaDe(p, grupo) {
  const orden = grupo.slice().sort((a, b) => medOf(b) - medOf(a));
  const rank = orden.indexOf(p) + 1;
  const slots = SLOTS[p.position] || 2;
  if (rank <= slots) return 'titular';
  if (rank <= Math.ceil(slots * ROT)) return 'rotación';
  return 'vacío';
}

console.log('\n' + '='.repeat(72));
console.log('BLOQUE B — la presión de estancamiento en el juego (estructural)');
console.log('='.repeat(72));

function bloqueB(pack, etiqueta) {
  console.log(`\nB. ${etiqueta}: jugadores ≤23 profesionales por banda estructural de minutos`);
  const tot = { titular: 0, 'rotación': 0, 'vacío': 0 };
  const totPerla = { titular: 0, 'rotación': 0, 'vacío': 0 };
  let nJovenes = 0, nPerlas = 0;
  const porClub = [];
  pack.clubs.forEach(c => {
    const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
    c.squad.forEach(p => (grupos[p.position] || []).push(p));
    const jovenes = c.squad.filter(p => ageOf(p) <= 23);
    const cb = { titular: 0, 'rotación': 0, 'vacío': 0 };
    jovenes.forEach(p => {
      const b = bandaDe(p, grupos[p.position] || []);
      tot[b]++; cb[b]++;
      nJovenes++;
      if (potOf(p) - medOf(p) >= 5) { totPerla[b]++; nPerlas++; }
    });
    porClub.push({ nombre: c.club_name, jovenes: jovenes.length, bandas: cb });
  });
  const pctj = b => nJovenes ? (100 * tot[b] / nJovenes).toFixed(0) : '0';
  console.log(`    liga entera: ${nJovenes} jugadores ≤23 — titular posible ${tot.titular} (${pctj('titular')}%),` +
    ` rotación ${tot['rotación']} (${pctj('rotación')}%), vacío estructural ${tot['vacío']} (${pctj('vacío')}%)`);
  const pctp = b => nPerlas ? (100 * totPerla[b] / nPerlas).toFixed(0) : '0';
  console.log(`    PERLAS (pot−med ≥ 5, n=${nPerlas}): titular ${totPerla.titular} (${pctp('titular')}%),` +
    ` rotación ${totPerla['rotación']} (${pctp('rotación')}%), vacío ${totPerla['vacío']} (${pctp('vacío')}%)`);
  console.log(`    => las perlas en rotación/vacío pierden el escalón +1 de la escalera de minutos`);
  console.log(`       (y las de vacío acumulan −2 cada verano: estancamiento total frente a la curva —`);
  console.log(`       en 3 veranos de banquillo profundo una perla renuncia a ~+6/+9 de su curva FIFA)`);
  const madrid = porClub.find(x => (x.nombre || '').includes('Madrid'));
  if (madrid) console.log(`    caso club grande (${madrid.nombre}): ${madrid.jovenes} jugadores ≤23 — titular ${madrid.bandas.titular}, rotación ${madrid.bandas['rotación']}, vacío ${madrid.bandas['vacío']}`);
  const pequenos = porClub.filter(x => x.jovenes > 0).sort((a, b) => a.bandas['vacío'] - b.bandas['vacío']);
  const peq = pequenos[0];
  if (peq) console.log(`    caso club con menos vacío (${peq.nombre}): ${peq.jovenes} ≤23 — titular ${peq.bandas.titular}, rotación ${peq.bandas['rotación']}, vacío ${peq.bandas['vacío']}`);
  return { tot, totPerla, nJovenes, nPerlas };
}

bloqueB(seed, 'semilla La Liga 2000/01 (era 2000)');
bloqueB(seed24, 'semilla La Liga 2024/25 (era moderna)');

console.log('\n' + '='.repeat(72));
console.log('BLOQUE C — la desviación de textura del mundo compuesto sin cesiones');
console.log('='.repeat(72));

/* stock de ≤23 por club: cuántos jóvenes lleva cada club en plantilla y
   cuánto se concentra en los fuertes. Comparación del mundo compuesto por
   el juego (sin cesiones — el mercado protege a los ≤21 y los 22-23 solo
   se venden) contra los packs reales de la misma era. */
function stockJoven(pack, etiqueta) {
  const filas = pack.clubs.map(c => {
    const jovenes = c.squad.filter(p => ageOf(p) <= 23);
    const s = EVP.strengthOfSquad(c.squad);
    return { nombre: c.club_name, s, n: jovenes.length,
             perlas: jovenes.filter(p => potOf(p) - medOf(p) >= 5).length };
  });
  filas.sort((a, b) => b.s - a.s);
  const total = filas.reduce((a, f) => a + f.n, 0);
  const top5 = filas.slice(0, 5).reduce((a, f) => a + f.n, 0);
  const bot5 = filas.slice(-5).reduce((a, f) => a + f.n, 0);
  const perlasTop5 = filas.slice(0, 5).reduce((a, f) => a + f.perlas, 0);
  const perlasTot = filas.reduce((a, f) => a + f.perlas, 0);
  console.log(`    ${etiqueta}: ${total} jugadores ≤23 en la liga — top-5 fuerza llevan ${top5} (${(100 * top5 / total).toFixed(0)}%),` +
    ` bottom-5 ${bot5} (${(100 * bot5 / total).toFixed(0)}%) | perlas en top-5: ${perlasTop5}/${perlasTot} (${perlasTot ? (100 * perlasTop5 / perlasTot).toFixed(0) : 0}%)`);
  return { total, top5, bot5 };
}

console.log('\nC0. Referencia real (los packs medidos de la propia era):');
stockJoven(seed, 'real 2000/01');
try {
  const real05 = require('../../public/data/seasons/ESP-LL-2005-06.json');
  const real10 = require('../../public/data/seasons/ESP-LL-2010-11.json');
  stockJoven(real05, 'real 2005/06');
  stockJoven(real10, 'real 2010/11');
} catch (e) { console.log('    (packs reales de contraste no disponibles: ' + e.message + ')'); }

console.log('\nC1. El mundo compuesto por el juego SIN cesiones (evolución viva, mercado activo):');
const pool = EVP.namePoolOf(seed);
const ctx = { pool, taken: new Set(pool.realNames), mineNames: new Set(), winterFn: null };  // medición del slice de verano: invierno apagado para no confundirla
let mundo = JSON.parse(JSON.stringify(seed));
console.log('\nC2. Oferta estructural de candidatos a cesión en el mundo compuesto');
console.log('    (≤23 en banda vacío — rank por demarcación más allá de la rotación:');
console.log('     es el caldo honesto de las cesiones IA, lo que decidiría la puerta de volumen):');
for (let k = 1; k <= 10; k++) {
  const st = EVP.evolveStep(mundo, 2000 + k, null, new Set(), ctx);
  mundo = st.pack;
  if (k === 5 || k === 10) stockJoven(mundo, `compuesto T+${k} (temporada ${2000 + k}/${2001 + k})`);
  if (k <= 5) {
    /* conteo de candidatos: ≤23 profesionales en banda vacío de su club */
    let nVac = 0, nRot = 0, clubsCon = 0;
    mundo.clubs.forEach(c => {
      const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
      c.squad.forEach(p => (grupos[p.position] || []).push(p));
      let clubTiene = 0;
      c.squad.filter(p => ageOf(p) <= 23).forEach(p => {
        const b = bandaDe(p, grupos[p.position] || []);
        if (b === 'vacío') { nVac++; clubTiene++; }
        else if (b === 'rotación') nRot++;
      });
      if (clubTiene) clubsCon++;
    });
    console.log(`    T+${k}: candidatos en vacío ${nVac} (en ${clubsCon} clubes) | en rotación ${nRot}` +
      ` — con puerta 50% y tope 2/club el volumen emergente sería ~${Math.min(Math.round(nVac * 0.5), clubsCon * 2)}/verano`);
  }
}
console.log('    lectura: si el compuesto concentra en top-5 más jóvenes que la realidad,');
console.log('    el hueco es exactamente lo que las cesiones ventilan — textura medida, no opinada.');
console.log('    Y la referencia real intra-liga del bloque A (28% de ~34 cesiones jóvenes/verano');
console.log('    en la era 2005-2014 ≈ 9-10/verano solo intra-La-Liga) es la banda de volumen');
console.log('    que la puerta de candidatos debe reproducir — ni vaciar el banquillo ni ruido.');
console.log('\n' + '='.repeat(72));
console.log('BLOQUE D — medición de brazos del prototipo de cesiones IA (patrón slice 10)');
console.log('='.repeat(72));
console.log('    prototipo en el bucle de composición: devoluciones al abrir el verano,');
console.log('    evolveStep vivo (mercado incluido), cesiones nuevas como último acto.');
console.log('    candidatos: ≤23 en banda vacío de su demarcación; destino: más débil');
console.log('    (avg < srcAvg − 1), necesidad posicional del mercado, nivel titular');
console.log('    en destino (med ≥ dstAvg − 2); topes 2 in/2 out, suelos posicionales');
console.log('    del mercado. La puerta (hash %) es el único dial — brazos 25/35/50.\n');

function loanPass(clubs, year, P) {
  const keyOf = c => c.club_qid || c.club_wikipedia_title;
  const estado = new Map();
  clubs.forEach(c => {
    const cnt = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    c.squad.forEach(p => { cnt[p.position] = (cnt[p.position] || 0) + 1; });
    const avg = c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
    estado.set(keyOf(c), { c, avg, cnt, size: c.squad.length, inn: 0, out: 0 });
  });
  const FLOOR = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
  const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
  const cand = [];
  clubs.forEach(c => {
    const key = keyOf(c);
    const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
    c.squad.forEach(p => (grupos[p.position] || []).push(p));
    c.squad.forEach(p => {
      const edad = ageOf(p);
      if (edad < 18 || edad > 23) return;
      const b = bandaDe(p, grupos[p.position] || []);
      if (b === 'titular') return;                       // el que juega no se cede
      if (b === 'rotación' && !P.conRotacion) return;    // brazo base: solo el vacío
      const h = EV.hash((p.qid || p.name) + '|ces|' + year) % 100;
      if (h < P.gate) cand.push({ p, from: key, med: medOf(p), ord: EV.hash((p.qid || p.name) + '|ceo|' + year) });
    });
  });
  cand.sort((a, b) => a.ord - b.ord);
  const moves = [];
  const keys = clubs.map(c => keyOf(c));
  cand.forEach(cd => {
    const src = estado.get(cd.from);
    if (!src || src.out >= 2) return;
    if ((src.cnt[cd.p.position] || 0) - 1 < (FLOOR[cd.p.position] || 0)) return;
    const margen = P.margenNivel == null ? 2 : P.margenNivel;
    const techoPos = (TARGET[cd.p.position] || 99) + (P.techoExtra || 0);
    const destinos = keys
      .filter(k => k !== cd.from)
      .map(k => estado.get(k))
      .filter(d => d && d.inn < 2)
      .filter(d => d.avg < src.avg - 1)                       // escalón abajo (93% real)
      .filter(d => (d.cnt[cd.p.position] || 0) < techoPos)
      .filter(d => cd.med >= d.avg - margen)                  // llega para jugar
      .sort((a, b) => (EV.hash((cd.p.qid || cd.p.name) + '|ced|' + year + '|' + keyOf(a.c)) % 1000) - (EV.hash((cd.p.qid || cd.p.name) + '|ced|' + year + '|' + keyOf(b.c)) % 1000));
    if (!destinos.length) return;
    const dst = destinos[0];
    src.c.squad = src.c.squad.filter(x => x !== cd.p);
    dst.c.squad.push(cd.p);
    src.out++; dst.inn++;
    src.cnt[cd.p.position]--; dst.cnt[cd.p.position]++;
    moves.push({ p: cd.p, med: cd.med, age: ageOf(cd.p), from: cd.from, to: keyOf(dst.c), gap: src.avg - dst.avg });
  });
  return moves;
}

const BRAZOS = [
  { tag: 'base p50 (vacío, margen 2)', P: { gate: 50 } },
  { tag: 'A: +rotación p35', P: { gate: 35, conRotacion: true } },
  { tag: 'B: A + techo posicional +2', P: { gate: 35, conRotacion: true, techoExtra: 2 } },
  { tag: 'C: B + margen nivel 3', P: { gate: 35, conRotacion: true, techoExtra: 2, margenNivel: 3 } },
  { tag: 'D: C con puerta 25', P: { gate: 25, conRotacion: true, techoExtra: 2, margenNivel: 3 } },
];
for (const brazo of BRAZOS) {
  let mundoD = JSON.parse(JSON.stringify(seed));
  const ctxD = { pool, taken: new Set(pool.realNames), mineNames: new Set(), winterFn: null };
  const cedidos = new Map();   // id -> {p, owner, yearOut} — el registro de la composición
  let totalMoves = 0, totalDown = 0, edades = [], meds = [], maxInYear = 0, titularDst = 0;
  const vols = [];
  for (let k = 1; k <= 10; k++) {
    const year = 2000 + k;
    /* 1. devoluciones al abrir el verano (la cesión dura UNA temporada) */
    mundoD.clubs.forEach(c => {
      const key = c.club_qid || c.club_wikipedia_title;
      c.squad = c.squad.filter(p => {
        const id = p.qid || p.name;
        if (cedidos.has(id) && cedidos.get(id).owner !== key) {
          const owner = mundoD.clubs.find(x => (x.club_qid || x.club_wikipedia_title) === cedidos.get(id).owner);
          if (owner) owner.squad.push(p);
          cedidos.delete(id);
          return false;
        }
        return true;
      });
    });
    /* 2. paso vivo: envejecer/retiradas/debuts/mercado */
    const st = EVP.evolveStep(mundoD, year, null, new Set(), ctxD);
    mundoD = st.pack;
    /* 3. cesiones nuevas como último acto del verano */
    const moves = loanPass(mundoD.clubs, year, brazo.P);
    moves.forEach(m => {
      cedidos.set(m.p.qid || m.p.name, { p: m.p, owner: m.from });
      totalMoves++;
      if (m.gap > 0) totalDown++;
      edades.push(m.age); meds.push(m.med);
      /* ¿llega para jugar? rank en la demarcación del destino contra los slots */
      const dc = mundoD.clubs.find(x => (x.club_qid || x.club_wikipedia_title) === m.to);
      const grupo = dc.squad.filter(p => p.position === m.p.position).sort((a, b) => medOf(b) - medOf(a));
      if (grupo.indexOf(m.p) + 1 <= Math.ceil((SLOTS[m.p.position] || 2) * 1.5)) titularDst++;
    });
    vols.push(moves.length);
    if (moves.length > maxInYear) maxInYear = moves.length;
  }
  const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-';
  console.log(`    ${brazo.tag}: volumen ${avg(vols)}/verano (año1 ${vols[0]}, año5 ${vols[4]}, año10 ${vols[9]}, máx ${maxInYear})` +
    ` | abajo ${totalMoves ? (100 * totalDown / totalMoves).toFixed(0) : 0}%` +
    ` | edad ${avg(edades)} | med ${avg(meds)} | juegan en destino ${totalMoves ? (100 * titularDst / totalMoves).toFixed(0) : 0}%`);
}
console.log('    evidencia intra-liga: 9-15/verano, 93% abajo, edad ~21-22, y el cedido juega (mediana 13 partidos — share rotación/titular)');
console.log('\nFIN DEL INSTRUMENTO (bloques A arriba, B y C completos)');
