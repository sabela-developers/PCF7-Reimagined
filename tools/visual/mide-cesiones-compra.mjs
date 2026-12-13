/* mide-cesiones-compra.mjs — INSTRUMENTO DE MEDICIÓN de la PIEZA ECONÓMICA
   DEL PRÉSTAMO (fees de cesión, opciones de compra, recompra — la pieza que
   los slices 16/17/20 dejaron fuera de v1). NO es un smoke ni toca el
   juego: es la sonda que alimenta el diseño cerrado, siguiendo el
   protocolo del tronco (medición con instrumento versionado → diseño
   cerrado documentado → implementación solo si la evidencia lo sostiene).

   Bloques en una sola corrida:
   · A — la evidencia real (lo imprime antes el extractor python
     mide-cesiones-compra-real.py sobre pcf7.db): censo honesto de la
     fuente para fees, conversión de cesiones a propiedad (el patrón
     Eto'o/Mallorca), cadenas al mismo club y su destino final, la
     recompra del grande y el volumen de textura en La Liga.
   · B — la economía del mecanismo en el mundo del juego: para CADA club
     de la liga como usuario hipotético en el arco de composición T0/T+1/
     T+3 de la semilla 2000/01, las ofertas de la bolsa viva (la
     gramática REAL de evolution.js, no copia) medidas económicamente:
     precio plano de mercado a media de hoy, precio con la curva joven
     por potencial, escala de presupuesto/caja del usuario y la
     fracción que comería una compra — ¿es decisión o trámite? ¿es
     imposible en Segunda? Perfil de perlas (pot − med) y la ganga del
     precio preacordado cuando el chico crece (+1/+2/+3 — lo que el
     entrenamiento y la curva hacen en un año).
   · C — la frecuencia del mecanismo con puertas hash candidatas
     (40/50/60/100% por identidad+año): cuántas ofertas con opción
     comparecerían por usuario y verano — la textura de decisión sin
     saturar.

   Uso: node tools/visual/mide-cesiones-compra.mjs  (requiere python en
   PATH — el pipeline ETL del proyecto es python, garantía de la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-compra-real.py)\n');
  execSync('python tools/visual/mide-cesiones-compra-real.py', { stdio: 'inherit' });
}

/* ---------- preparación node ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed00 = require('../../public/data/seasons/ESP-LL-2000-01.json');
const wr = require('../../public/data/world.json');
const lgEntry = wr.leagues.find(l => l.pack === 'ESP-LL-2000-01');

const medOf = p => Math.round((p.pcf || {}).media || 60);
const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
const keyOf = c => c.club_qid || c.club_wikipedia_title;

/* Réplica de medición de marketPriceFlat (packboot.js) — la gramática
   plana de precios de la casa. Los instrumentos del tronco replican la
   gramática pequeña para medir; la implementación reutiliza la viva. */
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
/* La curva joven de la cantera ajena (mercado inferior): 120 + (pot−60)·12
   + ruido hasta 50, suelo 180 — la referencia de lo que cuesta una perla
   no probada en la gramática viva. */
function youthPrice(pot, key) {
  const h = hashStr(String(key)) % 100;
  return Math.max(180, Math.round((120 + (pot - 60) * 12 + (h / 100) * 50) / 5) * 5);
}

/* Composición de n pasos sin usuario ni digests — curva pura, la misma
   aproximación estructural de los instrumentos del tronco. */
function compuesto(pack0, pasos, year0) {
  let world = JSON.parse(JSON.stringify(pack0));
  const ctx = { pool: EVP.namePoolOf(world), taken: new Set(), mineNames: new Set(), loans: new Map() };
  ctx.pool.realNames.forEach(n => ctx.taken.add(n));
  for (let k = 1; k <= pasos; k++) {
    const step = EVP.evolveStep(world, year0 + k, null, new Set(), ctx);
    world = step.pack;
  }
  return world;
}

const year0 = parseInt(lgEntry.season, 10) || 2000;
const mundos = [
  { tag: 'T0 (semilla)', world: JSON.parse(JSON.stringify(seed00)), year: year0 },
  { tag: 'T+1', world: compuesto(seed00, 1, year0), year: year0 + 1 },
  { tag: 'T+3', world: compuesto(seed00, 3, year0), year: year0 + 3 },
];

console.log('='.repeat(72));
console.log('BLOQUE B/C — la economía de la opción de compra en el mundo del juego');
console.log('(semilla 2000/01, gramática loanMarket VIVA de evolution.js)');
console.log('='.repeat(72));

/* Las escalas económicas del arranque (economy de packboot):
   money 400+str·16 | budget (200+str·8)·(segunda ? 0.5 : 1) — la fuerza
   del descriptor compuesto del club. */
const money0 = str => Math.round(400 + str * 16);
const budget0 = (str, div) => Math.round((200 + str * 8) * (div === 2 ? 0.5 : 1));

const idsLiga = (lgEntry.teams || []).map(t => t.id);
const agreg = [];
for (const m of mundos) {
  const clubsReales = (m.world.clubs || []).filter(c => c.club_wikipedia_title);
  console.log(`\n--- ${m.tag} — año de semilla ${m.year} ---`);
  console.log('  usuario hipotético (str) | ofertas | med/pot/edad | precioPlano(%budget) | precioJoven | ¿decisión o trámite?');
  const filas = [];
  idsLiga.forEach(uid => {
    const usu = clubsReales.find(c => keyOf(c) === uid);
    if (!usu) return;
    const usuEntries = (usu.squad || []).map(p => ({ pos: p.position, med: medOf(p) }));
    const str = EVP.strengthOfSquad(usu.squad);
    const bolsa = EVP.loanMarket(clubsReales, uid, usuEntries, m.year, new Set());
    const money = money0(str);
    const budget = budget0(str, 1);
    const budget2 = budget0(str, 2);
    bolsa.forEach(o => {
      const key = o.qid || o.name;
      const pf = marketPriceFlat(o.med, key);
      const pj = youthPrice(o.pot, key);
      filas.push({
        year: m.year, user: usu.club_name || uid, str, med: o.med, pot: o.pot, age: o.age,
        pf, pj, money, budget, budget2,
        pctB: Math.round(1000 * pf / budget) / 10,
        pctB2: Math.round(1000 * pf / budget2) / 10,
        pctM: Math.round(1000 * pf / money) / 10,
        name: o.name, from: o.fromName,
      });
    });
  });
  agreg.push(...filas);
  /* distribución agregada del mundo */
  if (filas.length) {
    const meds = filas.map(f => f.med).sort((a, b) => a - b);
    const pots = filas.map(f => f.pot).sort((a, b) => a - b);
    const pfs = filas.map(f => f.pf).sort((a, b) => a - b);
    const mediana = a => a[Math.floor(a.length / 2)];
    console.log(`  ${filas.length} ofertas en ${idsLiga.length} usuarios hipotéticos — mediana med ${mediana(meds)}, pot ${mediana(pots)}, precio plano mediano ${mediana(pfs)}`);
    const perlas = filas.filter(f => f.pot - f.med >= 10);
    console.log(`  perlas (pot − med ≥ 10): ${perlas.length}/${filas.length} = ${Math.round(1000 * perlas.length / filas.length) / 10}%`);
    const muestra = filas.slice().sort((a, b) => (b.pot - b.med) - (a.pot - a.med)).slice(0, 6);
    console.log('  las de mayor techo sobre media (name med/pot/age, origen, precio plano, %budget usuario, precio joven):');
    muestra.forEach(f => console.log(`   · ${f.name} ${f.med}/${f.pot}/${f.age} desde ${f.from} — plano ${f.pf} (${f.pctB}% budget, ${f.pctB2}% en Segunda) | joven ${f.pj}`));
  }
}

/* ---------- agregado económico intertemporal ---------- */
console.log('\n=== agregado T0/T+1/T+3 — la escala del mecanismo ===');
if (agreg.length) {
  const pfs = agreg.map(f => f.pf).sort((a, b) => a - b);
  const q = (a, x) => a[Math.min(a.length - 1, Math.floor(x * a.length))];
  console.log(`  precio plano de las ofertas: p10 ${q(pfs, .1)} | p25 ${q(pfs, .25)} | mediana ${q(pfs, .5)} | p75 ${q(pfs, .75)} | p90 ${q(pfs, .9)}`);
  console.log(`  ofertas en el suelo 280 de la gramática: ${agreg.filter(f => f.pf === 280).length}/${agreg.length} = ${Math.round(1000 * agreg.filter(f => f.pf === 280).length / agreg.length) / 10}%`);
  const pctBs = agreg.map(f => f.pctB).sort((a, b) => a - b);
  const pctB2s = agreg.map(f => f.pctB2).sort((a, b) => a - b);
  console.log(`  precio como % del presupuesto de fichajes (Primera): mediana ${q(pctBs, .5)}% | p90 ${q(pctBs, .9)}%`);
  console.log(`  precio como % del presupuesto en Segunda (×0.5): mediana ${q(pctB2s, .5)}% | p90 ${q(pctB2s, .9)}%`);
  const imposible2 = agreg.filter(f => f.pf > f.budget2).length;
  console.log(`  ofertas con precio plano POR ENCIMA de todo el presupuesto de Segunda: ${imposible2}/${agreg.length} = ${Math.round(1000 * imposible2 / agreg.length) / 10}%`);
  /* la ganga del precio preacordado: lo que costaría el mismo jugador
     desarrollado +1/+2/+3 de media (un año de entrenamiento y curva —
     la escalera del slice 12 horneada) contra el precio congelado. */
  console.log('  la ganga del preacordado — precio plano a la media de hoy vs crecido (mediana del censo):');
  [0, 1, 2, 3].forEach(d => {
    const arr = agreg.map(f => marketPriceFlat(f.med + d, f.name)).sort((a, b) => a - b);
    console.log(`   +${d}: mediana ${q(arr, .5)} | p75 ${q(arr, .75)}`);
  });
  /* potencial: ¿las ofertas son perlas o relleno? */
  const delta = agreg.map(f => f.pot - f.med).sort((a, b) => a - b);
  console.log(`  techo sobre media (pot − med): mediana ${q(delta, .5)} | p75 ${q(delta, .75)} | p90 ${q(delta, .9)}`);
  const pjRatio = agreg.map(f => f.pj / Math.max(1, f.pf)).sort((a, b) => a - b);
  console.log(`  ratio precioJoven/precioPlano: mediana ${Math.round(q(pjRatio, .5) * 100) / 100} — cuánto pagaría la curva de potencial sobre la de media`);
}

/* ---------- BLOQUE C: la frecuencia con puertas hash candidatas ---------- */
console.log('\n=== BLOQUE C — puerta hash de la opción: frecuencia de la textura ===');
console.log('  (cuántas ofertas llevarían opción por usuario y verano según la puerta —');
console.log('   semilla propia |copt| por identidad+año, la disciplina de la casa)');
for (const puerta of [40, 50, 60, 100]) {
  const cuenta = {};
  agreg.forEach(f => {
    const h = EV.hash((f.name || '') + '|copt|' + f.year) % 100;
    if (h < puerta) {
      const k = f.user + '|' + f.year;
      cuenta[k] = (cuenta[k] || 0) + 1;
    }
  });
  const vals = Object.values(cuenta);
  const total = vals.reduce((a, x) => a + x, 0);
  console.log(`  puerta ${puerta}%: ${total} ofertas con opción en ${agreg.length} ofertas medidas (${Math.round(1000 * total / Math.max(1, agreg.length)) / 10}%) — distribución por usuario-verano 0/1/2: ${[0, 1, 2].map(n => vals.filter(v => v === n).length).join('/')}`);
}

console.log('\nFIN BLOQUES B/C — lectura de diseño:');
console.log('  · Si el precio plano cae en el suelo 280 para la mayoría de ofertas,');
console.log('    el suelo de la gramática decide la textura y hay que documentarlo:');
console.log('    la opción preacordada de la era era modesta PORQUE el chico no estaba');
console.log('    probado — la curva de media es la realista, no la de potencial.');
console.log('  · La fracción de presupuesto dice si ejercer es decisión o trámite,');
console.log('    y la columna de Segunda si el Eto\'o del Mallorca es posible en plata.');
console.log('  · La puerta de Bloque C se elige para que la textura comparezca sin');
console.log('    saturar: ni todas las ofertas ni ninguna.');
