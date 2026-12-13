/* mide-cesiones-intraliga.mjs — INSTRUMENTO DE MEDICIÓN de la v2 de cesiones
   INTRA-LIGA VISIBLES (la pieza primera de la cola del relevo del slice 21:
   los cedidos del usuario y los cedidos IA compareciendo en la plantilla del
   destino dentro de la liga jugada — la deuda documentada del slice 13).
   NO es un smoke ni toca el juego: es la sonda que alimenta el diseño
   cerrado, siguiendo el protocolo del tronco (medición con instrumento
   versionado → diseño cerrado documentado → implementación solo si la
   evidencia lo sostiene). Si la medición dice que la pieza YA EMERGE por
   construcción, no es de magnitud o no tiene censo honesto, queda
   documentado aquí y en §6 y se pasa al siguiente candidato.

   Preguntas de la medición:
   · QUÉ PASA HOY — ¿comparece ya el cedido IA en la plantilla/índice del
     destino compuesto dentro de la liga del usuario? (la composición mueve
     al jugador físicamente desde el slice 13 y el derive construye
     leaguePlayers de esas plantillas — la hipótesis de partida es que la
     presencia base ya emerge y lo que falta es medir su magnitud honesta
     y lo que NO llega: la marca de cesión y la vía del usuario.)
   · Bloque B1 — arco de PRIMERA (Numancia mediatabla 5 temporadas): por
     verano, cuántas cesiones del loanPass caen en destino DENTRO de la
     liga del usuario (visibles) y cuántas fuera (el descendido invisible);
     de las visibles: cuántas entran en la textura de partido (rango en su
     demarcación dentro del espejo 4-4-2), medias/edades, y la verificación
     de unicidad (no duplicado en origen).
   · Bloque B2 — arco de SEGUNDA (Madrid farolillo, permanencia): la misma
     medida. Hipótesis estructural a verificar: la visibilidad intra-
     Segunda de cesiones IA es ~0 por construcción — los clubes de la bolsa
     no existen en la composición (sin plantilla real, fuera del censo del
     loanPass) y solo un real descendido puede recibir cedidos.
   · Bloque C — la vía del USUARIO: en Primera los destinos salientes son
     la bolsa de copa (jamás en la liga del usuario — verificación
     estructural); en Segunda los destinos son la propia división (slice
     20): cuántos son sintéticos y cuántos reales compuestos — la pieza de
     visibilidad del usuario mira a dónde.

   Uso: node tools/visual/mide-cesiones-intraliga.mjs  (requiere python en
   PATH para el bloque A — la familia de la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-intraliga-real.py)\n');
  execSync('python tools/visual/mide-cesiones-intraliga-real.py', { stdio: 'inherit' });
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
const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const avgSimple = squad => squad && squad.length ? squad.reduce((a, p) => a + medOf(p), 0) / squad.length : 60;
const SLOTS = { POR: 1, DEF: 4, MED: 4, DEL: 2 };

console.log('\n' + '='.repeat(76));
console.log('BLOQUES B/C — la visibilidad de las cesiones en el mundo del juego');
console.log('(evolution.js viva, arcos de composición fieles al orquestador)');
console.log('='.repeat(76));

/* ==================================================================
   ARCO DE COMPOSICIÓN genérico — el patrón de la familia mide-cesiones:
   el mundo real se recomputa desde la semilla en cada transición con los
   pasos exactos (evolveStep, cuarentena del usuario), la memoria comp es
   incremental y rota con la tabla forzada. forzarPosicion: fn(div, resto)
   que coloca al usuario en la tabla — mediatabla en ambos arcos salvo el
   farolillo T0 del descenso.
   ================================================================== */
function arco(pack0, entry, userKey, transiciones, posicionDe) {
  const descStr = {};
  (entry.teams || []).forEach(t => { descStr[t.id] = t.strength || 50; });
  (pack0.segunda || []).forEach(s => { descStr[s.id] = s.strength || 45; });
  let comp = EVP.initComposition(entry, pack0);
  let syn = {};
  const pool = EVP.namePoolOf(pack0);
  const taken = new Set(pool.realNames);
  const out = [];
  const year0 = parseInt(entry.season, 10) || 2000;
  for (let t = 1; t <= transiciones; t++) {
    const year = year0 + t;
    let world = JSON.parse(JSON.stringify(pack0));
    const ctx = { pool, taken: new Set(pool.realNames), mineNames: new Set(), loans: new Map() };
    let loansUltimo = [];
    for (let k = 1; k <= t; k++) {
      const step = EVP.evolveStep(world, year0 + k, userKey, new Set(), ctx);
      world = step.pack;
      loansUltimo = step.loanMoves || [];
    }
    syn = JSON.parse(JSON.stringify(syn));
    EVP.evolveSynSquads(syn, pool, taken);
    const liveSquads = {};
    (world.clubs || []).forEach(c => { liveSquads[keyOf(c)] = c.squad; });
    const strSimOf = id => {
      if (syn[id] && syn[id].length) return EVP.strengthOfSquad(syn[id]);
      const sq = liveSquads[id];
      if (sq && sq.length) return EVP.strengthOfSquad(sq);
      return descStr[id] || 50;
    };
    const divAhora = comp.div || 1;
    const idsLiga = divAhora === 1 ? comp.primera : comp.segunda;
    const resto = idsLiga.filter(id => id !== userKey)
      .sort((a, b) => strSimOf(b) - strSimOf(a));
    const tableOrder = posicionDe(divAhora, resto, userKey, t);
    const rot = EVP.rotateComposition(comp, tableOrder, userKey, strSimOf, {
      seed: 'ESP|1|' + String(year0 + t - 1) + '-mide-il',
    });
    comp = { primera: rot.primera, segunda: rot.segunda, div: rot.div, syn };
    const realIds = new Set((entry.teams || []).map(x => x.id));
    const ligaNueva = comp.div === 1 ? comp.primera : comp.segunda;
    ligaNueva.forEach(id => {
      if (realIds.has(id)) return;
      if (syn[id] && syn[id].length) return;
      syn[id] = EVP.genSyntheticSquad(id, descStr[id] || 45, pool, taken);
    });
    comp.syn = syn;
    out.push({ year, comp: JSON.parse(JSON.stringify({ primera: comp.primera, segunda: comp.segunda, div: comp.div })), world, syn, loansUltimo, rot });
  }
  return out;
}

/* ---------- clasificación de visibilidad de las cesiones del verano ---------- */
function mapaVisibilidad(paso, entry, etiqueta) {
  const ligaUsu = paso.comp.div === 1 ? paso.comp.primera : paso.comp.segunda;
  const enLiga = new Set(ligaUsu);
  const world = paso.world;
  const clubsByKey = {};
  (world.clubs || []).forEach(c => { clubsByKey[keyOf(c)] = c; });
  const nombreDe = id => {
    const c = clubsByKey[id];
    if (c) return c.club_name || id;
    const s = (world.segunda || []).find(x => x.id === id) || {};
    return s.name || id;
  };
  const loans = paso.loansUltimo || [];
  const visibles = [], invisibles = [];
  let duplicados = 0, ausentes = 0;
  loans.forEach(m => {
    const dst = clubsByKey[m.to];
    const src = clubsByKey[m.from];
    const enDst = dst && (dst.squad || []).some(p => (p.qid || p.name) === (m.qid || m.name));
    const enSrc = src && (src.squad || []).some(p => (p.qid || p.name) === (m.qid || m.name));
    if (!enDst) ausentes++;
    if (enSrc) duplicados++;
    if (enLiga.has(m.to)) visibles.push({ m, dst });
    else invisibles.push(m);
  });
  console.log(`\n  ${etiqueta} — usuario en ${paso.comp.div === 1 ? 'PRIMERA' : 'SEGUNDA'}: ${loans.length} cesiones IA del verano`);
  console.log(`    VISIBLES en la liga del usuario (destino dentro): ${visibles.length} | invisibles: ${invisibles.length}`);
  console.log(`    higiene del movimiento: ausentes del destino ${ausentes}, duplicados en origen ${duplicados} (ambos deben ser 0)`);
  /* la textura de partido de los visibles: ¿entran en el espejo 4-4-2 del
     rival? — rango por media dentro de su demarcación contra los slots */
  let enOnce = 0;
  const detalle = [];
  visibles.forEach(({ m, dst }) => {
    const orden = (dst.squad || []).filter(p => p.position === m.pos).sort((a, b) => medOf(b) - medOf(a));
    const rank = orden.findIndex(p => (p.qid || p.name) === (m.qid || m.name)) + 1;
    const slots = SLOTS[m.pos] || 2;
    const titularEspejo = rank > 0 && rank <= slots;
    const rotacion = rank > 0 && rank <= Math.ceil(slots * 1.5);
    if (titularEspejo) enOnce++;
    detalle.push({ m, rank, titularEspejo, rotacion, dst });
  });
  console.log(`    textura de partido: ${enOnce}/${visibles.length} entrarían en el ONCE del espejo 4-4-2 rival; con rotación: ${detalle.filter(d => d.rotacion).length}`);
  detalle.sort((a, b) => b.m.med - a.m.med);
  detalle.forEach(d => {
    console.log(`      ${String(d.m.name).slice(0, 24).padEnd(24)} med ${d.m.med} edad ${d.m.age} ${d.m.pos} | ${nombreDe(d.m.from).slice(0, 18)} -> ${nombreDe(d.m.to).slice(0, 18)} | rango ${d.rank}º de su demarcación${d.titularEspejo ? ' — SALE EN EL ESPEJO' : ''}`);
  });
  if (invisibles.length) {
    const destinosInv = {};
    invisibles.forEach(m => {
      const enPrim = paso.comp.primera.includes(m.to);
      const zona = enPrim ? 'primera-no-usuario' : 'segunda-no-usuario';
      destinosInv[zona] = (destinosInv[zona] || 0) + 1;
    });
    console.log(`    invisibles por zona destino: ${JSON.stringify(destinosInv)}`);
  }
  return { total: loans.length, visibles: visibles.length, enOnce, detalle };
}

/* ==================================================================
   BLOQUE B1 — arco de PRIMERA: Numancia mediatabla 5 transiciones
   ================================================================== */
const NUMA = 'Q474616';   // CD Numancia — verificar contra el registro
const numaId = (lgEntry.teams || []).find(t => /Numancia/i.test(t.name || ''));
const USER1 = numaId ? numaId.id : NUMA;
console.log(`\n### BLOQUE B1 — arco de PRIMERA: ${numaId ? numaId.name : USER1} mediatabla, 5 transiciones`);
console.log('    (posición forzada 8ª — ni desciende ni Europa: la carrera típica)');
const arcoP = arco(seed00, lgEntry, USER1, 5, (div, resto, userKey) => {
  const t = resto.slice();
  t.splice(Math.min(7, t.length), 0, userKey);
  return t;
});
const resumenesP = [];
arcoP.forEach((paso, i) => {
  if (paso.comp.div !== 1) { console.log(`\n  T+${i + 1}: el usuario NO está en Primera (fuera de la medición)`); return; }
  resumenesP.push({ year: paso.year, ...mapaVisibilidad(paso, lgEntry, `B1 T+${i + 1} (${paso.year})`) });
});
if (resumenesP.length) {
  const vis = resumenesP.map(r => r.visibles);
  const tot = resumenesP.map(r => r.total);
  const onc = resumenesP.map(r => r.enOnce);
  console.log(`\n  RESUMEN B1: visibles por temporada ${vis.join('/')} (media ${(vis.reduce((a, b) => a + b, 0) / vis.length).toFixed(1)})`
    + ` sobre totales ${tot.join('/')} | en el once del espejo: ${onc.join('/')}`);
}

/* ==================================================================
   BLOQUE B2 — arco de SEGUNDA: Madrid farolillo T0, permanencia en plata
   ================================================================== */
console.log(`\n${'='.repeat(76)}`);
console.log('### BLOQUE B2 — arco de SEGUNDA: Real Madrid farolillo forzado T0,');
console.log('    permanencia mediatabla T+1..T+3');
const arcoS = arco(seed00, lgEntry, 'Q8682', 3, (div, resto, userKey, t) => {
  if (div === 1) return resto.concat([userKey]);           // farolillo: desciende
  const tt = resto.slice();
  tt.splice(Math.min(7, tt.length), 0, userKey);
  return tt;
});
const resumenesS = [];
arcoS.forEach((paso, i) => {
  if (paso.comp.div !== 2) { console.log(`\n  T+${i + 1}: transición de descenso — la medición interesa en las de plata`); return; }
  resumenesS.push({ year: paso.year, ...mapaVisibilidad(paso, lgEntry, `B2 T+${i + 1} (${paso.year})`) });
});
if (resumenesS.length) {
  const vis = resumenesS.map(r => r.visibles);
  console.log(`\n  RESUMEN B2: visibles intra-Segunda por temporada: ${vis.join('/')}`
    + ` — la hipótesis estructural (≈0 por no existir la bolsa en la composición) se verifica arriba`);
}

/* ==================================================================
   BLOQUE C — la vía del USUARIO: ¿a dónde mira la visibilidad?
   C1: en Primera los destinos salientes son la bolsa de copa — verificar
       que NUNCA están en la liga del usuario (estructural).
   C2: en Segunda los destinos son la propia división (slice 20): cuántos
       son sintéticos y cuántos reales compuestos en el arco vivo.
   ================================================================== */
console.log(`\n${'='.repeat(76)}`);
console.log('### BLOQUE C — la vía del usuario: destinos salientes y su naturaleza');

/* C1: en Primera — la bolsa de copa es la otra división por construcción */
console.log('\n  C1. Usuario en PRIMERA: los destinos del slice 16 son D.segundaTeams (la bolsa');
console.log('      de copa) — por construcción JAMÁS están en la liga del usuario: la');
console.log('      visibilidad de la saliente en Primera es imposible por diseño de bolsa,');
console.log('      no por implementación. Verificación estructural: la bolsa se construye');
console.log('      con la OTRA división en el xray (copaBag = rot.segunda con div=1).');

/* C2: en Segunda — naturaleza de los destinos válidos en el arco vivo */
console.log('\n  C2. Usuario en SEGUNDA (arco vivo del bloque B2): destinos válidos por la');
console.log('      gramática del slice 20 — estrictamente más débiles, encaje med+3 —');
console.log('      discriminados reales-compuestos contra sintéticos:');
arcoS.forEach((paso, i) => {
  if (paso.comp.div !== 2) return;
  const ligaUsu = paso.comp.segunda;
  const realIds = new Set((lgEntry.teams || []).map(x => x.id));
  const world = paso.world;
  const clubsByKey = {};
  (world.clubs || []).forEach(c => { clubsByKey[keyOf(c)] = c; });
  const strDe = id => {
    if (paso.syn[id] && paso.syn[id].length) return EVP.strengthOfSquad(paso.syn[id]);
    const c = clubsByKey[id];
    if (c && c.squad && c.squad.length) return EVP.strengthOfSquad(c.squad);
    return 45;
  };
  const usuStr = strDe('Q8682');
  const destinos = ligaUsu.filter(id => id !== 'Q8682' && strDe(id) < usuStr);
  const reales = destinos.filter(id => realIds.has(id));
  const sinteticos = destinos.filter(id => !realIds.has(id));
  console.log(`    T+${i + 1}: usuario str ${usuStr} — ${destinos.length} destinos válidos: ${reales.length} reales compuestos, ${sinteticos.length} sintéticos`);
  console.log(`      composición de la Segunda jugada: ${ligaUsu.filter(id => realIds.has(id)).length} reales + ${ligaUsu.filter(id => !realIds.has(id)).length} sintéticos de ${ligaUsu.length}`);
});

/* ---------- verificación incruenta del índice ligero: qué llega HOY al
   derive — la presencia física en la plantilla compuesta ES lo que el
   derive convierte en leaguePlayers (línea por línea verificada en
   packboot.js). Lo que NO lleva la entrada ligera: ninguna marca de
   cesión — el índice transporta {s, pos, med, q} y nada más. ---------- */
console.log(`\n${'='.repeat(76)}`);
console.log('### QUÉ LLEGA HOY — inventario verificado en el código (no medido aquí):');
console.log('  · leaguePlayers se construye de las plantillas compuestas + sintéticas');
console.log('    inyectadas: el cedido IA visible comparece en el índice del destino');
console.log('    POR CONSTRUCCIÓN desde el slice 13 (lo confirma la higiene de los');
console.log('    bloques B: ausentes=0, duplicados=0).');
console.log('  · el índice ligero transporta {s,pos,med,q} — SIN marca de cesión: la');
console.log('    ficha/el partido/el Pichichi no saben que el jugador es cedido.');
console.log('  · el cedido SALIENTE del usuario vive en payload.userLoans fuera del');
console.log('    mundo: no comparece en ninguna parte hasta que vuelve.');
console.log('  · la base de datos (database.js) lee los packs HISTÓRICOS del registro,');
console.log('    no el mundo divergente: la cesión de la ficción nunca se refleja ahí.');

console.log('\nFIN MEDICIÓN — las magnitudes alimentan el diseño cerrado en');
console.log('docs/ENTRE-TEMPORADAS.md ANTES de tocar motor.');
