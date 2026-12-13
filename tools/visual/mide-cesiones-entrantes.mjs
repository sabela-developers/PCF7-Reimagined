/* mide-cesiones-entrantes.mjs — INSTRUMENTO DE MEDICIÓN de las cesiones
   HACIA el usuario (recibir cedidos — la pieza hermana del slice 16, la
   otra dirección del préstamo). NO es un smoke ni toca el juego: es la
   sonda que alimenta el diseño cerrado, siguiendo el protocolo del
   tronco (medición con instrumento versionado → diseño cerrado
   documentado → implementación solo si la evidencia lo sostiene).

   La pregunta de diseño central: cuando un club IA cede a una perla,
   ¿por qué no al club del usuario? El slice 13 dejó al usuario en
   cuarentena total del loanPass compuesto (su plantilla compuesta es
   irrelevante tras la conciliación y la IA no puede decidir por él) —
   la vía del usuario es su propio canal: ofertas entrantes que el
   usuario acepta o deja morir. Este instrumento mide los huecos de
   magnitud que la reconciliación deja:

   · ¿CUÁNTAS ofertas por verano salen con los filtros naturales? Para
     CADA club de la liga como usuario hipotético (el mapa completo de
     la feature en una corrida): candidatos 18-23 en banda vacío o
     rotación de clubes más fuertes que él, con encaje de nivel para
     JUGAR en su plantilla y hueco posicional. ¿La feature existe para
     el usuario mediano o solo para el débil? ¿El grande ve algo?
   · ¿De QUÉ NIVEL son los cedidos? Si salen medias 60 sin potencial
     la feature es ruido; si salen perlas 66-72 con pot 80+ es el
     Eto'o al Mallorca de la ficción.
   · ¿Hace falta puerta hash o los filtros ya estrangulan al volumen
     honesto (no todos los veranos llueven ofertas)?

   Brazos de filtro de escalón (el origen debe ser más fuerte que el
   usuario — el 93% real baja un escalón):
   · A: media simple de plantilla origen > media simple usuario + 1
     (la lectura exacta del loanPass del slice 13, espejo).
   · B: media simple origen > strengthOfSquad usuario + 1 (la lectura
     del slice 15/16 sobre el usuario).
   · C: sin filtro de escalón (control — cuánto trabajo hace el filtro).

   Uso: node tools/visual/mide-cesiones-entrantes.mjs */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed00 = require('../../public/data/seasons/ESP-LL-2000-01.json');
const seed24 = require('../../public/data/seasons/ESP-LL-2024-25.json');

const medOf = p => Math.round((p.pcf || {}).media || 60);
const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const avgSimple = c => c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };   // techo del mercado — la cesión admite +2

/* rank estructural por demarcación, la misma lectura del loanPass. */
function bandaDe(p, grupo) {
  const orden = grupo.slice().sort((a, b) => medOf(b) - medOf(a));
  const rank = orden.indexOf(p) + 1;
  const slots = { POR: 1, DEF: 4, MED: 4, DEL: 2 }[p.position] || 2;
  if (rank <= slots) return 'titular';
  if (rank <= Math.ceil(slots * 1.5)) return 'rotación';
  return 'vacío';
}

/* La bolsa de ofertas entrantes para un usuario hipotético X sobre un
   mundo dado: la gramática candidata completa, parametrizada por el
   brazo del filtro de escalón. Devuelve las ofertas que comparecerían
   (tras el corte a 2 por potencial) y el censo entero de candidatos
   válidos — el volumen de ruido potencial. */
function bolsaPara(clubs, userKey, brazo, year) {
  const usu = clubs.find(c => keyOf(c) === userKey);
  if (!usu) return null;
  const usuAvg = avgSimple(usu);
  const usuStr = EVP.strengthOfSquad(usu.squad);
  const cntUsu = {};
  (usu.squad || []).forEach(p => { cntUsu[p.position] = (cntUsu[p.position] || 0) + 1; });
  const y = year || 2001;
  let candidatos = [];
  clubs.forEach(c => {
    const key = keyOf(c);
    if (key === userKey) return;
    const orgAvg = avgSimple(c);
    /* filtro de escalón según el brazo */
    if ((brazo === 'A' || brazo === 'D' || brazo === 'E' || brazo === 'E2' || brazo === 'F') && !(orgAvg > usuAvg + 1)) return;
    if (brazo === 'B' && !(orgAvg > usuStr + 1)) return;
    /* brazo E: puerta de club oferente — el reparto del mercado de cesiones
       entre destinos abstraído: este verano este club no te ofrece a nadie. */
    if ((brazo === 'E' || brazo === 'E2') && (EV.hash(key + '|cesclub|' + y) % 100) >= (brazo === 'E2' ? 40 : 25)) return;
    const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
    (c.squad || []).forEach(p => (grupos[p.position] || []).push(p));
    (c.squad || []).forEach(p => {
      const edad = ageOf(p);
      if (edad < 18 || edad > 23) return;
      const banda = bandaDe(p, grupos[p.position] || []);
      if (banda === 'titular') return;
      const med = medOf(p);
      /* encaje de nivel para JUGAR en el usuario (espejo del slice 13) */
      if (med < usuAvg - 3) return;
      /* hueco posicional en el usuario: conteo < TARGET+2 */
      if ((cntUsu[p.position] || 0) >= (TARGET[p.position] || 99) + 2) return;
      /* brazo F: la condición real de la cesión — el chico tiene que JUGAR:
         su media le coloca en titular/rotación de la demarcación del usuario. */
      if (brazo === 'F') {
        const grupoUsu = (usu.squad || []).filter(x => x.position === p.position);
        if (bandaDe({ ...p, pcf: { media: med } }, grupoUsu) === 'vacío') return;
      }
      /* brazo D: puerta hash 35% por identidad+año (la disciplina del
         loanPass del mundo) y selección por hash entre los válidos en vez
         del corte por potencial — la variedad sin azar de la casa. */
      const id = p.qid || p.name;
      if ((brazo === 'D' || brazo === 'E' || brazo === 'E2' || brazo === 'F') && (EV.hash(id + '|cesof|' + y) % 100) >= ((brazo === 'D' || brazo === 'F') ? 35 : 100)) return;
      candidatos.push({
        name: p.name, med, pot: potOf(p), age: edad, pos: p.position, banda,
        from: c.club_name || key, fromAvg: Math.round(orgAvg * 10) / 10,
        ord: EV.hash(id + '|ceso|' + y),
      });
    });
  });
  if (brazo === 'D' || brazo === 'E' || brazo === 'E2' || brazo === 'F') {
    candidatos.sort((a, b) => a.ord - b.ord);
    if (brazo === 'E' || brazo === 'E2') {
      const vistos = new Set();
      candidatos = candidatos.filter(x => !vistos.has(x.from) && vistos.add(x.from));
    }
  }
  else candidatos.sort((a, b) => (b.pot - a.pot) || (b.med - a.med));
  return { ofertas: candidatos.slice(0, 2), censo: candidatos, usuAvg: Math.round(usuAvg * 10) / 10, usuStr };
}

/* Composición de n pasos sin usuario ni digests — curva pura, la misma
   aproximación estructural del instrumento del slice 13. El mundo sin
   usuario es suficiente para medir magnitudes de la bolsa. */
function compuesto(pack0, pasos, year0) {
  let world = JSON.parse(JSON.stringify(pack0));
  const ctx = { pool: EVP.namePoolOf ? EVP.namePoolOf(world) : null, taken: new Set(), mineNames: new Set() };
  if (ctx.pool) EVP.namePoolOf(world).realNames.forEach(n => ctx.taken.add(n));
  ctx.loans = new Map();
  for (let k = 1; k <= pasos; k++) {
    const step = EVP.evolveStep(world, year0 + k, null, new Set(), ctx);
    world = step.pack;
  }
  return world;
}

function mideMundo(clubs, etiqueta, year) {
  console.log(`\n${etiqueta}`);
  console.log('  club (avg/str) | A | B | C | D | E — puerta-club+hash | nivel de las ofertas E');
  const resumen = { A: [0, 0, 0], B: [0, 0, 0], C: [0, 0, 0], D: [0, 0, 0], E: [0, 0, 0], E2: [0, 0, 0], F: [0, 0, 0] };   // conteo de clubes con 0 / 1 / 2+ ofertas
  clubs.forEach(usu => {
    const key = keyOf(usu);
    const nombre = (usu.club_name || key).slice(0, 22).padEnd(22);
    const lineas = {};
    let detalle = '';
    for (const brazo of ['A', 'B', 'C', 'D', 'E', 'E2', 'F']) {
      const r = bolsaPara(clubs, key, brazo, year);
      if (!r) return;
      const n = r.ofertas.length;
      lineas[brazo] = { n, censo: r.censo.length, usuAvg: r.usuAvg, usuStr: r.usuStr };
      resumen[brazo][Math.min(2, n)]++;
      if (brazo === 'F') {
        detalle = r.ofertas.map(o => `${o.med}/${o.pot}/${o.age}/${o.banda[0]} ←${o.from}`).join(' · ') || '—';
      }
    }
    console.log(`  ${nombre} (${lineas.A.usuAvg}/${lineas.A.usuStr}) | A ${lineas.A.n}(${lineas.A.censo}) | B ${lineas.B.n}(${lineas.B.censo}) | C ${lineas.C.n}(${lineas.C.censo}) | D ${lineas.D.n}(${lineas.D.censo}) | E ${lineas.E.n}(${lineas.E.censo}) | E2 ${lineas.E2.n}(${lineas.E2.censo}) | F ${lineas.F.n}(${lineas.F.censo}) | ${detalle}`);
  });
  console.log(`  RESUMEN — clubes con 0 / 1 / 2+ ofertas:  A: ${resumen.A.join(' / ')}   B: ${resumen.B.join(' / ')}   C: ${resumen.C.join(' / ')}   D: ${resumen.D.join(' / ')}   E: ${resumen.E.join(' / ')}   E2: ${resumen.E2.join(' / ')}   F: ${resumen.F.join(' / ')}`);
  /* nivel agregado de las ofertas del brazo A en toda la liga */
  const todas = [];
  clubs.forEach(usu => {
    const r = bolsaPara(clubs, keyOf(usu), 'F', year);
    if (r) todas.push(...r.ofertas);
  });
  if (todas.length) {
    const avg = f => Math.round(todas.reduce((a, o) => a + f(o), 0) / todas.length * 10) / 10;
    const perlas = todas.filter(o => o.pot - o.med >= 5).length;
    console.log(`  Nivel agregado brazo F (${todas.length} ofertas en el mapa): med ${avg(o => o.med)} | pot ${avg(o => o.pot)} | edad ${avg(o => o.age)} | perlas (pot−med ≥ 5): ${perlas} (${Math.round(perlas / todas.length * 100)}%)`);
  }
}

console.log('='.repeat(76));
console.log('MEDICIÓN — cesiones HACIA el usuario: la bolsa de ofertas entrantes');
console.log('(para cada club de la liga como usuario hipotético, gramática candidata)');
console.log('='.repeat(76));

console.log('\n### Semilla 2000/01 — arranque de carrera (T0, el mundo tal cual nace)');
mideMundo(JSON.parse(JSON.stringify(seed00.clubs)), 'T0 semilla 2000/01', 2000);

console.log('\n### Semilla 2000/01 compuesta 1 paso (T+1 — el arranque de la segunda temporada, donde viviría la bolsa)');
mideMundo(compuesto(seed00, 1, 2000).clubs, 'T+1 compuesta desde 2000/01', 2001);

console.log('\n### Semilla 2000/01 compuesta 3 pasos (T+3 — la feature en un mundo ya divergente)');
mideMundo(compuesto(seed00, 3, 2000).clubs, 'T+3 compuesta desde 2000/01', 2003);

console.log('\n### Control de era moderna — semilla 2024/25 en T0 y T+1');
mideMundo(JSON.parse(JSON.stringify(seed24.clubs)), 'T0 semilla 2024/25', 2024);
mideMundo(compuesto(seed24, 1, 2024).clubs, 'T+1 compuesta desde 2024/25', 2025);
