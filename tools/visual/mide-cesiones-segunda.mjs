/* mide-cesiones-segunda.mjs — INSTRUMENTO DE MEDICIÓN de las cesiones CON
   EL USUARIO EN SEGUNDA (la degradación compartida de las dos direcciones
   del préstamo que los slices 16 y 17 dejaron documentada como no-v1 — la
   realidad medida en el bloque A dice lo contrario: el cedido bajando un
   escalón es EL mecanismo del club de Segunda español). NO es un smoke ni
   toca el juego: es la sonda que alimenta el diseño cerrado, siguiendo el
   protocolo del tronco (medición con instrumento versionado → diseño
   cerrado documentado → implementación solo si la evidencia lo sostiene).

   Bloques en una sola corrida:
   · A — la evidencia real (lo imprime antes el extractor python
     mide-cesiones-segunda-real.py sobre pcf7.db): la bajada Primera→
     Segunda cuantificada (volumen, edad, minutos, casos de la era) y el
     flujo saliente real de los clubes fuera de Primera.
   · B — la BOLSA ENTRANTE con el usuario en Segunda: arco de composición
     fiel al orquestador de packboot (memoria comp incremental, mundo
     recomputado desde la semilla como hace evolvePack, Madrid farolillo
     forzado T0 y permanencia en Segunda) midiendo para CADA club de la
     Segunda compuesta como usuario hipotético: cuántos propietarios
     pasan el filtro de escalón (disponibilidad honesta: los reales de
     Primera SIEMPRE están compuestos en el pack), cuántas ofertas salen
     con la gramática vigente del slice 17 una vez abierto el censo, si
     el tope 2 satura y el perfil de los jugadores (¿el crack en desuso
     del grande? ¿la perla?). Control de no-regresión: la misma medida
     para el usuario en Primera tiene que reproducir el censo del
     instrumento del slice 17.
   · C — la vía SALIENTE con el usuario en Segunda: la bolsa de destinos
     honesta es la propia división (los más débiles que el usuario — el
     escalón abajo intra-división que la realidad minoritaria sí tiene;
     el grueso real va a categorías sin modelar, documentado en A).
     Medición: para cada usuario hipotético de la Segunda compuesta,
     cuántos destinos válidos hay (más débiles y con encaje para jugar)
     en función de su fuerza, y cuántos candidatos ≤23 en banda
     vacío/rotación generaría su plantilla — ¿sostiene ofertas honestas
     o es un grifo seco para el club débil?

   Uso: node tools/visual/mide-cesiones-segunda.mjs  (requiere python en
   PATH — el pipeline ETL del proyecto es python, garantía de la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-segunda-real.py)\n');
  execSync('python tools/visual/mide-cesiones-segunda-real.py', { stdio: 'inherit' });
}

/* ---------- preparación node ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed00 = require('../../public/data/seasons/ESP-LL-2000-01.json');
const seed24 = require('../../public/data/seasons/ESP-LL-2024-25.json');
const wr = require('../../public/data/world.json');
const lgEntry = wr.leagues.find(l => l.pack === 'ESP-LL-2000-01');

const USER = 'Q8682';   // Real Madrid — el farolillo forzado del arco de permanencia

const medOf = p => Math.round((p.pcf || {}).media || 60);
const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const avgSimple = squad => squad && squad.length ? squad.reduce((a, p) => a + medOf(p), 0) / squad.length : 60;

/* ==================================================================
   EL ARCO DE COMPOSICIÓN fiel al orquestador de packboot (sin plantilla
   runtime del usuario — la aproximación estructural documentada de los
   instrumentos del tronco: el usuario está en cuarentena en la
   composición y su plantilla proxy es la compuesta de su club):
   · el mundo real se recomputa desde la semilla en cada transición con
     los pasos que corresponden (evolveStep, cuarentena del usuario);
   · la memoria comp es incremental y rota con la tabla forzada:
     Madrid último de Primera en T0 (descenso) y mediatabla de Segunda
     en adelante (ni sube ni baja — la permanencia del harness);
   · las plantillas sintéticas se generan al entrar un club sin plantilla
     real en la liga del usuario y envejecen un paso por transición
     (evolveSynSquads), exactamente el patrón de packboot.
   ================================================================== */
function fuerzaEstaticaDe(pack0) {
  const m = {};
  (pack0.segunda || []).forEach(s => { m[s.id] = s.strength || 45; });
  return m;
}

function arcoSegunda(pack0, entry, userKey, transiciones) {
  /* devuelve por transición: { year, comp, world, syn, div } con el mundo
     recomputado desde la semilla en los pasos exactos — la disponibilidad
     honesta de cada verano. */
  const estatica = fuerzaEstaticaDe(pack0);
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
    /* el mundo recomputado desde la semilla en t pasos — idéntico a
       evolvePack sin usuario ni digests (la aproximación de los
       instrumentos del tronco, suficiente para magnitudes de bolsa) */
    let world = JSON.parse(JSON.stringify(pack0));
    const ctx = { pool, taken: new Set(pool.realNames), mineNames: new Set(), loans: new Map() };
    let loansUltimo = [];
    for (let k = 1; k <= t; k++) {
      const step = EVP.evolveStep(world, year0 + k, userKey, new Set(), ctx);
      world = step.pack;
      loansUltimo = step.loanMoves || [];
    }
    /* las sintéticas envejecen un paso ANTES de la rotación (slice 18) */
    syn = JSON.parse(JSON.stringify(syn));
    EVP.evolveSynSquads(syn, pool, taken);
    /* la fuerza viva para la rotación, misma disponibilidad que packboot */
    const liveSquads = {};
    (world.clubs || []).forEach(c => { liveSquads[keyOf(c)] = c.squad; });
    const strSimOf = id => {
      if (syn[id] && syn[id].length) return EVP.strengthOfSquad(syn[id]);
      const sq = liveSquads[id];
      if (sq && sq.length) return EVP.strengthOfSquad(sq);
      return descStr[id] || 50;
    };
    /* la tabla forzada del arco: el usuario farolillo en T0 (Primera) y
       mediatabla en Segunda después — el resto por fuerza viva, el orden
       exacto no importa para la medición (la rotación simulada gobierna
       la otra división desde el slice 18) */
    const divAhora = comp.div || 1;
    const idsLiga = divAhora === 1 ? comp.primera : comp.segunda;
    const resto = idsLiga.filter(id => id !== userKey)
      .sort((a, b) => strSimOf(b) - strSimOf(a));
    let tableOrder;
    if (divAhora === 1) tableOrder = resto.concat([userKey]);           // farolillo: desciende
    else {
      /* mediatabla de Segunda: posición 8 de 16 — ni sube ni baja */
      tableOrder = resto.slice();
      tableOrder.splice(Math.min(7, tableOrder.length), 0, userKey);
    }
    const rot = EVP.rotateComposition(comp, tableOrder, userKey, strSimOf, {
      seed: 'ESP|1|' + String(year0 + t - 1) + '-mide',
    });
    comp = { primera: rot.primera, segunda: rot.segunda, div: rot.div, syn };
    /* los clubes sin plantilla real que entran en la liga del usuario
       generan la suya — la disponibilidad honesta de las sintéticas */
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

/* ==================================================================
   BLOQUE B — la bolsa ENTRANTE: la gramática vigente del slice 17
   (EVP.loanMarket es exactamente la del juego) aplicada a cada club de
   la Segunda compuesta como usuario hipotético. La única variante de
   diseño medida es el CENSO: la gramática vigente ya censa todos los
   clubes reales del pack — las dos divisiones conviven en la
   composición— así que medirla tal cual sobre el mundo del arco ES la
   medición del candidato: si las magnitudes son honestas, la pieza es
   abrir la guarda `!segundaEco` y nada más.
   ================================================================== */
function mapaBolsa(world, comp, syn, entry, year, etiqueta, excluidos) {
  const realIds = new Set((entry.teams || []).map(x => x.id));
  const ligaUsu = comp.div === 1 ? comp.primera : comp.segunda;
  /* las plantillas de la liga del usuario: reales del pack o sintéticas
     de la memoria — la disponibilidad exacta del juego */
  const squadDe = id => {
    const c = (world.clubs || []).find(x => keyOf(x) === id);
    if (c && c.squad && c.squad.length) return c.squad;
    if (syn[id] && syn[id].length) return syn[id];
    return null;
  };
  const nombreDe = id => {
    const c = (world.clubs || []).find(x => keyOf(x) === id);
    if (c) return c.club_name || id;
    const s = (entry.teams || []).find(t => t.id === id) || ((world.segunda || []).find(s => s.id === id) || {});
    return s.name || id;
  };
  console.log(`\n  ${etiqueta} — división del usuario: ${comp.div === 1 ? 'Primera' : 'SEGUNDA'} (${ligaUsu.length} clubes)`);
  console.log('  club hipotético (avg/str) | propietarios escalón | candidatos | ofertas (med/pot/edad ←origen)');
  const resumen = { cero: 0, uno: 0, dos: 0, ofertasTot: [], saturan: 0, conPropietarios: [] };
  ligaUsu.forEach(id => {
    const squad = squadDe(id);
    if (!squad) { console.log(`  ${String(nombreDe(id)).slice(0, 22).padEnd(22)}: SIN PLANTILLA (metadata sin pasar por la liga)`); return; }
    const usuEntries = squad.map(p => ({ pos: p.position, med: medOf(p) }));
    const usuAvg = avgSimple(squad);
    const usuStr = EVP.strengthOfSquad(squad);
    /* censo: los clubes reales del pack, la gramática exacta del juego —
       contamos cuántos pasan el escalón ANTES del resto de filtros */
    const clubesReales = (world.clubs || []).filter(c => c.club_wikipedia_title);
    const nEscalon = clubesReales.filter(c => keyOf(c) !== id && avgSimple(c.squad) > usuAvg + 1).length;
    const bolsa = EVP.loanMarket(clubesReales, id, usuEntries, year, excluidos || new Set());
    /* el censo entero sin la puerta ni el tope: volumen de ruido
       potencial — se reimplementa la gramática con la puerta al 100%
       para medir la presión estructural detrás del corte */
    resumen.conPropietarios.push(nEscalon);
    const n = bolsa.length;
    if (n === 0) resumen.cero++; else if (n === 1) resumen.uno++; else resumen.dos++;
    if (n >= 2) resumen.saturan++;
    bolsa.forEach(o => resumen.ofertasTot.push(o));
    const detalle = bolsa.map(o => `${o.med}/${o.pot}/${o.age} ←${(o.fromName || '').slice(0, 16)}`).join(' · ') || '—';
    const tag = realIds.has(id) ? '' : ' [syn]';
    console.log(`  ${String(nombreDe(id)).slice(0, 20).padEnd(20)}${tag} (${usuAvg.toFixed(1)}/${usuStr}) | ${nEscalon} clubes escalón arriba | ofertas ${n} | ${detalle}`);
  });
  const medN = arr => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
  console.log(`  RESUMEN: clubes con 0/1/2 ofertas: ${resumen.cero}/${resumen.uno}/${resumen.dos} — saturación del tope: ${resumen.saturan}/${ligaUsu.length}`);
  console.log(`  propietarios escalón arriba por club: media ${medN(resumen.conPropietarios).toFixed(1)} (mín ${Math.min(...resumen.conPropietarios)}, máx ${Math.max(...resumen.conPropietarios)})`);
  if (resumen.ofertasTot.length) {
    const t = resumen.ofertasTot;
    const perlas = t.filter(o => o.pot - o.med >= 5).length;
    console.log(`  nivel agregado (${t.length} ofertas del mapa): med ${medN(t.map(o => o.med)).toFixed(1)} | pot ${medN(t.map(o => o.pot)).toFixed(1)} | edad ${medN(t.map(o => o.age)).toFixed(1)} | perlas (pot−med≥5): ${perlas} (${Math.round(100 * perlas / t.length)}%)`);
  }
  return resumen;
}

/* ==================================================================
   BLOQUE C — la vía SALIENTE: destinos dentro de la propia división
   (los estrictamente más débiles con encaje para jugar — la lectura
   espejo exacta del slice 16 sobre la bolsa correcta) y candidatos de
   la plantilla. La gramática vigente: repDest < userStr y repDest ≤
   med+3; candidatos ≤23 en banda vacío/rotación (proxy del share <
   0.30: la banda estructural es lo que el share confirma en campo). */
function mapaSaliente(world, comp, syn, entry, year, etiqueta) {
  const ligaUsu = comp.div === 1 ? comp.primera : comp.segunda;
  const squadDe = id => {
    const c = (world.clubs || []).find(x => keyOf(x) === id);
    if (c && c.squad && c.squad.length) return c.squad;
    if (syn[id] && syn[id].length) return syn[id];
    return null;
  };
  const nombreDe = id => {
    const c = (world.clubs || []).find(x => keyOf(x) === id);
    if (c) return c.club_name || id;
    const s = (world.segunda || []).find(s => s.id === id) || {};
    return s.name || id;
  };
  const strDe = {};
  ligaUsu.forEach(id => {
    const sq = squadDe(id);
    strDe[id] = sq && sq.length ? EVP.strengthOfSquad(sq) : null;
  });
  console.log(`\n  ${etiqueta} — la bolsa de destinos es la PROPIA división (los más débiles)`);
  console.log('  club hipotético (str) | destinos más débiles | válidos para med 58/62/66 | candidatos ≤23 vacío/rotación');
  const dists = [];
  ligaUsu.forEach(id => {
    const squad = squadDe(id);
    if (!squad) return;
    const usuStr = strDe[id];
    const rivales = ligaUsu.filter(x => x !== id && strDe[x] != null);
    const masDebiles = rivales.filter(x => strDe[x] < usuStr);
    const fit = m => masDebiles.filter(x => strDe[x] <= m + 3).length;
    /* candidatos estructurales: ≤23 en vacío o rotación de su demarcación */
    const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
    squad.forEach(p => (grupos[p.position] || []).push(p));
    let nCand = 0;
    const medsCand = [];
    squad.forEach(p => {
      const edad = ageOf(p);
      if (edad > 23) return;
      const orden = (grupos[p.position] || []).slice().sort((a, b) => medOf(b) - medOf(a));
      const rank = orden.indexOf(p) + 1;
      const slots = { POR: 1, DEF: 4, MED: 4, DEL: 2 }[p.position] || 2;
      if (rank <= slots) return;   // titular: juega, no se ofrece
      nCand++;
      medsCand.push(medOf(p));
    });
    const medTipica = medsCand.length ? medsCand.sort((a, b) => a - b)[Math.floor(medsCand.length / 2)] : 0;
    dists.push({ id, usuStr, nDest: masDebiles.length, nCand, medTipica });
    console.log(`  ${String(nombreDe(id)).slice(0, 22).padEnd(22)} (${usuStr}) | ${masDebiles.length} clubes más débiles | fit med58: ${fit(58)} med62: ${fit(62)} med66: ${fit(66)} | candidatos ${nCand} (med típica ${medTipica})`);
  });
  if (dists.length) {
    const conDestino = dists.filter(d => d.nDest >= 2).length;
    const conCand = dists.filter(d => d.nCand >= 1).length;
    console.log(`  RESUMEN: clubes con ≥2 destinos más débiles: ${conDestino}/${dists.length} | con candidatos estructurales: ${conCand}/${dists.length}`);
    const fuerte = dists.slice().sort((a, b) => b.usuStr - a.usuStr)[0];
    const debil = dists.slice().sort((a, b) => a.usuStr - b.usuStr)[0];
    console.log(`  extremos: el más fuerte (${nombreDe(fuerte.id)}, str ${fuerte.usuStr}) tiene ${fuerte.nDest} destinos; el más débil (${nombreDe(debil.id)}, str ${debil.usuStr}) tiene ${debil.nDest}`);
  }
}

console.log('='.repeat(76));
console.log('MEDICIÓN — cesiones CON EL USUARIO EN SEGUNDA (las dos direcciones)');
console.log('='.repeat(76));

/* ---------- el arco: Madrid farolillo T0, permanencia en Segunda ---------- */
console.log('\n### Arco de composición: Real Madrid farolillo forzado T0 → Segunda,');
console.log('    permanencia mediatabla T+1..T+3 (sin ascenso ni descenso)');
const arco = arcoSegunda(seed00, lgEntry, USER, 3);

arco.forEach((paso, i) => {
  console.log(`\n${'='.repeat(76)}`);
  console.log(`## T+${i + 1} (temporada ${paso.year}/${paso.year + 1}) — el usuario juega ${paso.comp.div === 1 ? 'PRIMERA' : 'SEGUNDA'}`);
  if (paso.comp.div !== 2) { console.log('  (transición de descenso — la medición interesa en las temporadas de Segunda)'); }
  /* excluidos: los cedidos que el loanPass compuesto movió este verano —
     la guarda exacta del derive real */
  const excl = new Set((paso.loansUltimo || []).map(m => m.qid || m.name).filter(Boolean));
  console.log(`\n  — BOLSA ENTRANTE (gramática vigente slice 17 sobre el mundo del arco; excluidos loanPass: ${excl.size})`);
  mapaBolsa(paso.world, paso.comp, paso.syn, lgEntry, paso.year, `T+${i + 1}`, excl);
  console.log(`\n  — VÍA SALIENTE (destinos de la propia división)`);
  mapaSaliente(paso.world, paso.comp, paso.syn, lgEntry, paso.year, `T+${i + 1}`);
});

/* ---------- control de no-regresión: el censo del slice 17 en Primera
   no cambia — la misma medida con el usuario en la élite (T0 semilla) ---------- */
console.log(`\n${'='.repeat(76)}`);
console.log('## CONTROL — el usuario en PRIMERA (T0 semilla 2000/01): la bolsa entrante');
console.log('   tiene que reproducir el censo del instrumento del slice 17 — la');
console.log('   apertura del censo no toca nada cuando el usuario está arriba');
const worldT0 = JSON.parse(JSON.stringify(seed00));
const compT0 = { primera: (lgEntry.teams || []).map(t => t.id), segunda: (seed00.segunda || []).map(s => s.id), div: 1 };
mapaBolsa(worldT0, compT0, {}, lgEntry, 2000, 'T0 Primera', new Set());

/* ---------- control de era moderna: la misma medición en 2024/25 ----------
   la textura de la cesión masiva es moderna — si la bolsa de Segunda se
   seca o se desborda en la era moderna, el diseño tiene que saberlo */
console.log(`\n${'='.repeat(76)}`);
console.log('## CONTROL DE ERA — semilla 2024/25: el mismo arco de descenso y permanencia');
const lg24 = wr.leagues.find(l => l.pack === 'ESP-LL-2024-25');
const USER24 = 'Q8682';
if (lg24 && (lg24.teams || []).some(t => t.id === USER24)) {
  const arco24 = arcoSegunda(seed24, lg24, USER24, 2);
  arco24.forEach((paso, i) => {
    console.log(`\n  ## T+${i + 1} era moderna (${paso.year}) — división ${paso.comp.div}`);
    const excl = new Set((paso.loansUltimo || []).map(m => m.qid || m.name).filter(Boolean));
    mapaBolsa(paso.world, paso.comp, paso.syn, lg24, paso.year, `moderna T+${i + 1}`, excl);
    mapaSaliente(paso.world, paso.comp, paso.syn, lg24, paso.year, `moderna T+${i + 1}`);
  });
} else {
  console.log('  (Madrid no está en la semilla 2024/25 — control de era omitido)');
}

console.log('\nFIN MEDICIÓN — las magnitudes alimentan el diseño cerrado en §6 de');
console.log('docs/ENTRE-TEMPORADAS.md ANTES de tocar motor.');
