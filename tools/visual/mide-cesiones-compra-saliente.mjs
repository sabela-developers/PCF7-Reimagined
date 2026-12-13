/* mide-cesiones-compra-saliente.mjs — INSTRUMENTO DE MEDICIÓN de la OPCIÓN
   DE COMPRA EN LAS CESIONES SALIENTES del usuario (primera pieza de la cola
   del relevo tras el slice 23 — la dirección del propietario que el slice
   21 documentó como «la pieza más invasiva»: canal de dinero hacia el
   usuario a través de la transición más protección contra la herida
   pasiva). NO es un smoke ni toca el juego: es la sonda que alimenta el
   diseño cerrado, siguiendo el protocolo del tronco.

   Bloques en una sola corrida:
   · A — la evidencia real desde el lado del propietario (lo imprime antes
     el extractor python mide-cesiones-compra-saliente-real.py sobre
     pcf7.db): conversión joven por dirección, frecuencia por verano, la
     herida del vendedor y el volumen de textura.
   · B — el censo de la población cedible en el juego y la escala
     económica del canal: para cada club de la semilla 2000/01 como
     usuario hipotético, los ≤23 en banda estructural rotación/vacío (la
     aproximación honesta del share < 0.30 de la ventana — el instrumento
     no simula comportamiento, mide el techo estructural como la familia
     mide-cesiones del slice 13) con su precio preacordado congelado de
     la gramática plana — distribución, suelo, y comparación contra los
     canales vivos de la economía medida en el slice 23 (presupuesto,
     caja, TV, comercial): ¿es el ejercicio un canal de magnitud o calderilla?
   · C — las reglas de ejercicio candidatas: sobre la población cedible
     con destinos reales de la bolsa de plata del pack (la gramática
     EXACTA del slice 16 replicada: filtro strength < userStr y ≤ med+3,
     destino por hash |loandest|), la frecuencia de ejercicio por cesión
     y por verano-usuario de cada regla candidata (loanfx +1 con puerta,
     gap de media sobre destino, combinadas), la textura del que ejerce
     (¿los que crecieron?) y la herida económica (valor a la vuelta
     menos precio congelado — cuánto pierde el usuario si la perla
     explota con la opción puesta).
   · D — el caso del usuario en Segunda (la arcada Atlético del slice
     20): bolsa intra-división, misma medición.

   Uso: node tools/visual/mide-cesiones-compra-saliente.mjs  (requiere
   python en PATH — el pipeline ETL del proyecto es python, garantía de
   la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-compra-saliente-real.py)\n');
  execSync('python tools/visual/mide-cesiones-compra-saliente-real.py', { stdio: 'inherit' });
}

/* ---------- preparación node ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed00 = require('../../public/data/seasons/ESP-LL-2000-01.json');

const medOf = p => Math.round((p.pcf || {}).media || 60);
const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
const SLOTS = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
const ROT = 1.5;

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) & 0x7fffffff;
  return h;
}
/* Réplica de medición de marketPriceFlat (packboot.js) — la gramática
   plana de precios de la casa, la misma que tasó la dirección entrante. */
function marketPriceFlat(med, key) {
  const h = hashStr(String(key)) % 100;
  const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
  return Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
}
/* Réplica EXACTA de la gramática del ejercicio de identidad de la casa:
   la semilla es el qid pelado o el nombre crudo en minúsculas. */
const seedOf = p => p.qid || String(p.name || '').toLowerCase();

/* Banda estructural de minutos (mide-cesiones.mjs, slice 13): la
   aproximación honesta al share < 0.30 de la ventana sin simular la
   temporada — rotación y vacío son la población cedible estructural. */
function bandaDe(p, grupo) {
  const orden = grupo.slice().sort((a, b) => medOf(b) - medOf(a));
  const rank = orden.indexOf(p) + 1;
  const slots = SLOTS[p.position] || 2;
  if (rank <= slots) return 'titular';
  if (rank <= Math.ceil(slots * ROT)) return 'rotación';
  return 'vacío';
}

/* Gramática EXACTA de la bolsa de destinos del slice 16 replicada (la
   ventana es pequeña y pura — la disciplina de los instrumentos del
   tronco): la bolsa de plata para el usuario de Primera, más débil que
   el usuario y con encaje para jugar (strength ≤ med+3). */
function poolPrimera(segunda, userStr, med) {
  return (segunda || [])
    .filter(tm => tm && typeof tm.strength === 'number' && tm.strength < userStr && tm.strength <= med + 3)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
}
function poolSegunda(teams, userStr, med, selfId) {
  return (teams || [])
    .filter(tm => tm && tm.id !== selfId && typeof tm.strength === 'number' && tm.strength < userStr && tm.strength <= med + 3)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
}
function destFor(seedPl, pool, seasonYear) {
  if (!pool.length) return null;
  const hv = EV.hash(seedPl + '|loandest|' + seasonYear);
  return pool[hv % pool.length];
}
/* Réplica exacta de userLoanAdj (evolution.js): +1/0/−1 con 0.30/0.50/0.20. */
function loanfx(seedPl, loanYear) {
  const roll = EV.hash(seedPl + '|loanfx|' + loanYear) % 100;
  return roll < 30 ? 1 : roll < 80 ? 0 : -1;
}

console.log('\n' + '='.repeat(72));
console.log('BLOQUE B — el censo cedible y la escala económica del canal');
console.log('(semilla 2000/01, los 20 clubes como usuarios hipotéticos de Primera)');
console.log('='.repeat(72));

const year0 = 2000;
const money0 = str => Math.round(400 + str * 16);
const budget0 = (str, div) => Math.round((200 + str * 8) * (div === 2 ? 0.5 : 1));
const tvRound = (str, div) => Math.max(1, Math.round((8 + str * 0.2) * (div === 2 ? 0.25 : 1)));
/* la derivación comercial del slice 23 en su punto típico medido:
   5-15 por jornada según reputación — el canal joven de la economía. */
const comercialTemporada = (rep, n85, n88) => Math.max(1, Math.round((rep - 50) * 0.30 + n85 * 0.8 + n88 * 0.8)) * 38;

const poblacion = [];
seed00.clubs.forEach(c => {
  const str = EVP.strengthOfSquad(c.squad);
  const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
  c.squad.forEach(p => (grupos[p.position] || []).push(p));
  c.squad.forEach(p => {
    const ed = ageOf(p);
    if (ed > 23) return;
    const b = bandaDe(p, grupos[p.position] || []);
    if (b === 'titular') return;
    const med = medOf(p), pot = potOf(p);
    const key = seedOf({ qid: p.qid, name: p.name });
    const pool = poolPrimera(seed00.segunda, str, med);
    if (!pool.length) return;
    poblacion.push({
      club: c.club_name, userStr: str, name: p.name, qid: p.qid || null,
      pos: p.position, med, pot, age: ed, banda: b,
      precio: marketPriceFlat(med, key), key,
      poolSize: pool.length,
      money: money0(str), budget: budget0(str, 1), budget2: budget0(str, 2),
    });
  });
});

console.log(`\nB.1 — población cedible estructural: ${poblacion.length} jugadores ≤23 en rotación/vacío con destino honesto`);
if (poblacion.length) {
  const q = (a, x) => a[Math.min(a.length - 1, Math.floor(x * a.length))];
  const meds = poblacion.map(f => f.med).sort((a, b) => a - b);
  const pots = poblacion.map(f => f.pot).sort((a, b) => a - b);
  const eds = poblacion.map(f => f.age).sort((a, b) => a - b);
  const pfs = poblacion.map(f => f.precio).sort((a, b) => a - b);
  console.log(`  med: mediana ${q(meds, .5)} | p10 ${q(meds, .1)} | p90 ${q(meds, .9)}   pot: mediana ${q(pots, .5)} | p90 ${q(pots, .9)}   edad: mediana ${q(eds, .5)}`);
  console.log(`  precio preacordado congelado (marketPriceFlat a media de hoy): p10 ${q(pfs, .1)} | mediana ${q(pfs, .5)} | p75 ${q(pfs, .75)} | p90 ${q(pfs, .9)}`);
  console.log(`  en el suelo 280 de la gramática: ${poblacion.filter(f => f.precio === 280).length}/${poblacion.length} = ${Math.round(1000 * poblacion.filter(f => f.precio === 280).length / poblacion.length) / 10}%`);
  const perlas = poblacion.filter(f => f.pot - f.med >= 10);
  console.log(`  perlas (pot − med ≥ 10): ${perlas.length}/${poblacion.length} = ${Math.round(1000 * perlas.length / poblacion.length) / 10}% — la población de la herida`);
  console.log('  muestra de las de mayor techo (club — nombre med/pot/edad, banda, precio congelado):');
  poblacion.slice().sort((a, b) => (b.pot - b.med) - (a.pot - a.med)).slice(0, 8)
    .forEach(f => console.log(`   · ${f.club} — ${f.name} ${f.med}/${f.pot}/${f.age} [${f.banda}] precio ${f.precio}`));
}

console.log('\nB.2 — la escala del canal contra la economía viva (unidades internas)');
if (poblacion.length) {
  const q = (a, x) => a[Math.min(a.length - 1, Math.floor(x * a.length))];
  /* arquetipos: el grande (str alto) y el modesto (str bajo) de la semilla */
  const strs = [...new Set(poblacion.map(f => f.userStr))].sort((a, b) => a - b);
  const strBajo = strs[0], strAlto = strs[strs.length - 1];
  [strBajo, strAlto].forEach(str => {
    const tv = tvRound(str, 1) * 38;
    const tvS = tvRound(str, 2) * 38;
    const com = comercialTemporada(65, 1, 0);   // reputación media de casa, una estrella
    console.log(`  usuario str ${str}: budget ${budget0(str, 1)} (Segunda ${budget0(str, 2)}) | money ${money0(str)} | TV/temporada ~${tv} (plata ~${tvS}) | comercial/temporada rep65 ~${com}`);
  });
  const pfs = poblacion.map(f => f.precio).sort((a, b) => a - b);
  const mediana = q(pfs, .5);
  const pctB = poblacion.map(f => Math.round(1000 * f.precio / f.budget) / 10).sort((a, b) => a - b);
  console.log(`  UN ejercicio al precio mediano ${mediana} equivale a: mediana ${q(pctB, .5)}% del presupuesto de fichajes del propietario (p90 ${q(pctB, .9)}%)`);
  const grande = budget0(strAlto, 1);
  console.log(`  lectura: un ejercicio inyecta ~${mediana} en la economía del usuario — contra el presupuesto del grande ${grande} es ${Math.round(1000 * mediana / grande) / 10}%,`);
  console.log(`  contra la TV de una temporada entera del modesto (~${tvRound(strBajo, 1) * 38}) es ${Math.round(100 * mediana / (tvRound(strBajo, 1) * 38)) / 100}×`);
  console.log('  => ¿canal de magnitud o calderilla? — lo decide esta tabla y QS2:');
  console.log('     si el ejercicio es raro (QS2) el canal es el premio del verano');
  console.log('     excepcional; si fuera anual sería una exacción invisible.');
}

console.log('\n' + '='.repeat(72));
console.log('BLOQUE C — reglas de ejercicio candidatas: frecuencia y textura');
console.log('='.repeat(72));

/* Simulación honesta por jugador cedible: destino real de la bolsa por la
   gramática exacta, loanfx real por hash, y el crecimiento de la curva
   aproximado +1 por temporada a esas edades (la conciliación añade la
   escalera; el instrumento mide la SENSIBILIDAD de las reglas, no la
   trayectoria exacta — documentado). */
console.log('\nC.1 — el reparto del loanfx y el gap contra el destino en la población:');
const sim = poblacion.map(f => {
  const loanYear = year0 + 1;
  const dest = destFor(f.key + '|x', poolPrimera(seed00.segunda, f.userStr, f.med), year0);
  /* ojo: la semilla del destino en la gramática viva es loanSeedOf(p) —
     contractPackSeedOf — sin acceso directo en el instrumento; la
     distribución del hash es uniforme por construcción, así que medir
     con la clave de identidad de la casa es estructuralmente exacto
     para frecuencias (documentado, no es la tirada bit a bit). */
  const fx = loanfx(f.key, loanYear);
  return { ...f, dest, fx, medAfter: f.med + 1 + fx };   // curva +1 típica ≤23 + ajuste de cesión
});
const fxDist = [1, 0, -1].map(v => sim.filter(s => s.fx === v).length);
console.log(`  loanfx +1/0/−1 en la población: ${fxDist.join('/')} de ${sim.length} (esperado 30/50/20)`);
const conDest = sim.filter(s => s.dest);
console.log(`  con destino honesto: ${conDest.length}/${sim.length}`);
if (conDest.length) {
  const gaps = conDest.map(s => s.medAfter - s.dest.strength).sort((a, b) => a - b);
  const q = (a, x) => a[Math.min(a.length - 1, Math.floor(x * a.length))];
  console.log(`  gap (media a la vuelta − fuerza del destino): p10 ${q(gaps, .1)} | mediana ${q(gaps, .5)} | p90 ${q(gaps, .9)}`);
}

console.log('\nC.2 — las reglas candidatas y su frecuencia (sobre las cesiones con destino):');
const reglas = {
  'R1 loanfx+1 (sin puerta)': s => s.fx === 1,
  'R1b loanfx+1 & puerta40': s => s.fx === 1 && EV.hash(s.key + '|optex|' + (year0 + 1)) % 100 < 40,
  'R2 gap ≥ +2': s => s.dest && (s.medAfter - s.dest.strength) >= 2,
  'R2b gap ≥ +5': s => s.dest && (s.medAfter - s.dest.strength) >= 5,
  'R3 (loanfx+1 | gap≥+2) & puerta50': s => s.dest && (s.fx === 1 || (s.medAfter - s.dest.strength) >= 2) && EV.hash(s.key + '|optex|' + (year0 + 1)) % 100 < 50,
  'R4 (loanfx+1 & gap≥+2) & puerta50': s => s.dest && s.fx === 1 && (s.medAfter - s.dest.strength) >= 2 && EV.hash(s.key + '|optex|' + (year0 + 1)) % 100 < 50,
  'R5 puerta sola 12%': s => EV.hash(s.key + '|optex|' + (year0 + 1)) % 100 < 12,
};
const nBase = conDest.length;
Object.entries(reglas).forEach(([nom, fn]) => {
  const hits = sim.filter(fn);
  const pct = Math.round(1000 * hits.length / Math.max(1, nBase)) / 10;
  /* distribución por usuario-verano con el tope de 2 cesiones: las
     cesiones aceptadas por verano son como mucho 2, así que los
     ejercicios por verano se acotan solos — la textura 0/1/2. */
  const fxHits = hits.filter(h => h.fx === 1).length;
  const medias = hits.map(h => h.medAfter).sort((a, b) => a - b);
  const pots = hits.map(h => h.pot).sort((a, b) => a - b);
  const q = (a, x) => a.length ? a[Math.min(a.length - 1, Math.floor(x * a.length))] : 0;
  console.log(`  ${nom}: ${hits.length}/${nBase} = ${pct}% — de ellos loanfx+1: ${fxHits} | mediana medAfter ${q(medias, .5)} | pot ${q(pots, .5)}`);
});

console.log('\nC.3 — la herida económica: valor a la vuelta menos precio congelado');
console.log('  (lo que el usuario pierde si la perla explota con la opción puesta —');
console.log('   la medida que decide si la protección del diseño es necesaria):');
if (sim.length) {
  const q = (a, x) => a.length ? a[Math.min(a.length - 1, Math.floor(x * a.length))] : 0;
  const gaps = sim.map(s => {
    const valorVuelta = marketPriceFlat(s.medAfter, s.key);
    return { ...s, valorVuelta, herida: valorVuelta - s.precio };
  }).sort((a, b) => b.herida - a.herida);
  const heridas = gaps.map(g => g.herida).sort((a, b) => a - b);
  console.log(`  herida (valorVuelta − precioCongelado): mediana ${q(heridas, .5)} | p75 ${q(heridas, .75)} | p90 ${q(heridas, .9)} | máx ${heridas[heridas.length - 1]}`);
  console.log('  las 5 heridas mayores (club — nombre med→medAfter/pot, precio congelado vs valor a la vuelta):');
  gaps.slice(0, 5).forEach(g => console.log(`   · ${g.club} — ${g.name} ${g.med}→${g.medAfter}/${g.pot}: congelado ${g.precio} vs valor ${g.valorVuelta} (herida ${g.herida})`));
  const perlasHeridas = gaps.filter(g => g.pot - g.med >= 10);
  if (perlasHeridas.length) {
    console.log(`  en perlas (pot−med≥10, n=${perlasHeridas.length}): herida mediana ${q(perlasHeridas.map(x => x.herida).sort((a, b) => a - b), .5)}`);
  }
}

console.log('\n' + '='.repeat(72));
console.log('BLOQUE D — el usuario en Segunda (la arcada del slice 20)');
console.log('='.repeat(72));
/* Los destinos intra-división: la bolsa son los clubes de la propia liga
   del usuario menos él. En la semilla 2000/01 no hay composición de
   Segunda real dentro del pack (la bolsa de plata es abstracta), así que
   la medición usa los propios clubes de la semilla como bolsa estructural
   — la fuerza es lo único que importa en la gramática y la distribución
   de fuerzas de la élite acota el caso peor (documentado). */
{
  const grandes = seed00.clubs
    .map(c => ({ c, str: EVP.strengthOfSquad(c.squad) }))
    .sort((a, b) => b.str - a.str)
    .slice(0, 4);
  console.log('  los 4 más fuertes como grandes descendidos hipotéticos — población cedible intra-división:');
  const teamsComoBolsa = seed00.clubs.map((c, i) => ({
    id: c.club_qid || ('c' + i), name: c.club_name,
    strength: EVP.strengthOfSquad(c.squad),
  }));
  grandes.forEach(({ c, str }) => {
    const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
    c.squad.forEach(p => (grupos[p.position] || []).push(p));
    let n = 0, conPool = 0;
    c.squad.forEach(p => {
      if (ageOf(p) > 23) return;
      const b = bandaDe(p, grupos[p.position] || []);
      if (b === 'titular') return;
      n++;
      const pool = poolSegunda(teamsComoBolsa, str, medOf(p), c.club_qid);
      if (pool.length) conPool++;
    });
    console.log(`   · ${c.club_name} (str ${str}): ${n} jóvenes en rotación/vacío, ${conPool} con destino intra-división honesto`);
  });
  console.log('  lectura: si el grande descendido apenas tiene destinos más débiles');
  console.log('  dentro de su división, el ejercicio en plata es textura menor —');
  console.log('  la pieza vive en el flujo de Primera y se documenta la degradación.');
}

console.log('\nFIN BLOQUES B/C/D — lectura de diseño:');
console.log('  · B.1/B.2 deciden la magnitud honesta del canal: cuánto dinero entra');
console.log('    por un ejercicio contra los canales vivos medidos en el slice 23.');
console.log('  · C.2 decide la regla de ejercicio: la que reproduzca la frecuencia de');
console.log('    la era (QS1/QS4) con la textura correcta (ejercen los que cuajaron).');
console.log('  · C.3 decide la protección: si la herida es grande, el precio no puede');
console.log('    ser solo la media de hoy congelada — o la decisión del usuario al');
console.log('    aceptar es la única defensa honesta y hay que hacerla visible.');
console.log('  · D decide el alcance en Segunda: pieza completa o degradación documentada.');
