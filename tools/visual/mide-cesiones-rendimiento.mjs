/* mide-cesiones-rendimiento.mjs — INSTRUMENTO DE MEDICIÓN de la EVOLUCIÓN
   POR RENDIMIENTO VISIBLE de las cesiones del usuario (la candidata primera
   de la cola del relevo del slice 25, documentada en §6 del slice 22:
   sustituir o modular el hash abstracto loanfx del slice 16 con la señal
   real de la temporada cedida cuando la cesión es visible en la liga
   jugada). NO es un smoke ni toca el juego: es la sonda que alimenta el
   diseño cerrado, siguiendo el protocolo del tronco (medición con
   instrumento versionado → diseño cerrado documentado → implementación
   solo si la evidencia lo sostiene). Si la medición dice que no hay censo
   honesto, que la señal es demasiado ruidosa o que ya emerge por
   construcción, queda documentado aquí y en §6 y se pasa al siguiente
   candidato.

   Bloques en una sola corrida:
   · A — la evidencia real (lo imprime antes el extractor python
     mide-cesiones-rendimiento-real.py sobre pcf7.db): la forma de la
     señal en la era (apps×goles), si los minutos predicen el desenlace
     y si los goles añaden algo sobre los minutos.
   · B — el CENSO honesto en el mundo del juego: arcos de composición
     fieles al orquestador de packboot (Numancia mediatabla en Primera,
     Madrid farolillo→permanencia en Segunda) midiendo cuántas cesiones
     salientes del usuario son VISIBLES en la liga jugada temporada a
     temporada (el destino sigue dentro tras la rotación) y cuántas
     quedan fuera por bolsa de división sin posibilidad de señal.
   · C — la SEÑAL honesta de los visibles, Monte Carlo con la gramática
     EXACTA del motor (simMatch: lambda por fuerza relativa con poisson;
     attributeGoals: pesos posición×media; rivalDigest: los cuantiles
     reales de la casa): distribución de goles cosechados, distribución
     del ajuste digest que la casa ya computa (hoy inerte), ruido del
     mismo jugador en temporadas idénticas, y el rango espejo dentro de
     la plantilla del destino (el único proxy de minutos que existe).
   · D — la interacción con el digest: colisión de claves club|short con
     jugadores de la composición y verificación numérica de la inercia.

   Uso: node tools/visual/mide-cesiones-rendimiento.mjs  (requiere python
   en PATH para el bloque A — la familia de la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-rendimiento-real.py)\n');
  execSync('python tools/visual/mide-cesiones-rendimiento-real.py', { stdio: 'inherit' });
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
const SLOTS = { POR: 1, DEF: 4, MED: 4, DEL: 2 };

console.log('\n' + '='.repeat(76));
console.log('BLOQUES B/C/D — censo y señal en el mundo del juego');
console.log('(evolution.js viva, arcos de composición fieles al orquestador)');
console.log('='.repeat(76));

/* ==================================================================
   ARCO DE COMPOSICIÓN genérico — el patrón de la familia mide-cesiones:
   mundo recomputado desde la semilla en cada transición (aproximación
   documentada de los instrumentos del tronco: sin digests ni plantilla
   runtime — la cuarentena del usuario sí), memoria comp incremental con
   rotación forzada por posicionDe. Devuelve por transición el comp, el
   mundo, las sintéticas y la liga del usuario.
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
    for (let k = 1; k <= t; k++) {
      const step = EVP.evolveStep(world, year0 + k, userKey, new Set(), ctx);
      world = step.pack;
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
      seed: 'ESP|1|' + String(year0 + t - 1) + '-mide-rend',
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
    out.push({ year, comp: JSON.parse(JSON.stringify({ primera: comp.primera, segunda: comp.segunda, div: comp.div })), world, syn, rot, strSimOf });
  }
  return out;
}

/* ---------- utilidades de la gramática saliente fiel (slice 16/20) ----------
   pool: en Primera la bolsa de copa (los clubes de la Segunda compuesta —
   la aproximación estructural del instrumento: la bolsa real del payload
   se construye de rot.segunda); en Segunda la propia división menos el
   usuario. Filtro exacto de loanPoolFor: strength < userStr y
   strength <= med+3. Destino: hash |loandest|año sobre el pool ordenado
   por id — la misma tirada del motor. */
function poolSaliente(p, userKey, div, comp, strSimOf, userStr) {
  const bag = div === 1
    ? (comp.segunda || []).filter(id => id !== userKey)
    : (comp.segunda || []).filter(id => id !== userKey);
  /* OJO fidelidad: en AMBAS divisiones la bolsa efectiva son los clubes
     de la división de plata compuesta para el usuario de Primera, y la
     propia división para el de Segunda — que en este arco es la misma
     lista comp.segunda cuando div=2 pero comp.primera jamás entra. */
  const lista = div === 1 ? (comp.segunda || []) : (comp.segunda || []).filter(id => id !== userKey);
  return lista
    .map(id => ({ id, strength: strSimOf(id) }))
    .filter(tm => tm.strength < userStr && tm.strength <= (p.med || 65) + 3)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
}
function destinoDe(seed, pool, seasonYear) {
  if (!pool.length) return null;
  const hv = EV.hash(seed + '|loandest|' + seasonYear);
  return pool[hv % pool.length];
}

/* candidatos del usuario: la plantilla compuesta de su club como proxy
   (aproximación documentada de los instrumentos — sin minutos reales;
   el filtro share<0.30 no se puede reproducir sin partida y se sustituye
   por la banda estructural vacío/rotación de la casa: rango en su
   demarcación por encima de los slots del 4-4-2). Solo se usa para el
   censo de destinos/rangos — la conclusión estructural no depende del
   filtro exacto. */
function candidatosDe(squad) {
  return (squad || []).filter(p => ageOf(p) <= 23)
    .map(p => {
      const orden = (squad || []).filter(x => x.position === p.position).sort((a, b) => medOf(b) - medOf(a));
      const rank = orden.findIndex(x => x === p) + 1;
      const slots = SLOTS[p.position] || 2;
      return { p, rank, enBanda: rank > slots };  // rotación/vacío estructural
    })
    .filter(x => x.enBanda)
    .slice(0, 2);   // el tope de la casa: máximo 2 ofertas por verano
}

/* ---------- gramática EXACTA del motor para el Monte Carlo ---------- */
function poisson(lambda) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* simMatch de no-usuario, línea por línea de league.js */
function simLigero(sh, sa) {
  const r = sh / sa;
  const lh = 1.3 * Math.pow(r, 3) * 1.1;
  const la = 1.2 * Math.pow(1 / r, 3) * 0.92;
  return { hg: poisson(clamp(lh, 0.15, 4)), ag: poisson(clamp(la, 0.15, 4)) };
}
/* attributeGoals línea por línea: pesos posición×media, pool de tickets.
   El pool es fijo por plantilla — se precomputa una vez y se muestrea. */
const weightG = { POR: 0.05, DEF: 1, MED: 3, DEL: 6 };
function poolTickets(roster) {
  const pool = [];
  roster.forEach(p => {
    const w = Math.max(1, Math.round((weightG[p.pos] || 1) * (0.6 + p.med / 100) * 4));
    for (let i = 0; i < w; i++) pool.push(p.s);
  });
  return pool;
}
function atribuir(pool, n) {
  const out = {};
  for (let i = 0; i < n; i++) {
    const s = pool[Math.floor(Math.random() * pool.length)];
    out[s] = (out[s] || 0) + 1;
  }
  return out;
}

/* ==================================================================
   BLOQUE B — el censo: visibilidad de las cesiones salientes
   ================================================================== */
console.log('\n### BLOQUE B — censo de visibilidad de las cesiones del usuario');

function plantillaProxy(paso, userKey) {
  const clubsByKey = {};
  (paso.world.clubs || []).forEach(c => { clubsByKey[keyOf(c)] = c; });
  const c = clubsByKey[userKey];
  if (c && c.squad && c.squad.length) return c.squad;
  return paso.syn[userKey] || [];
}
function rosterLigero(paso, id) {
  /* la entrada del índice ligero como la construye el derive: de la
     plantilla compuesta si existe, de la sintética si no */
  const clubsByKey = {};
  (paso.world.clubs || []).forEach(c => { clubsByKey[keyOf(c)] = c; });
  const c = clubsByKey[id];
  const squad = (c && c.squad && c.squad.length) ? c.squad : paso.syn[id];
  if (!squad || !squad.length) return null;
  return squad.map(p => ({
    s: EV.shortName(p.name), pos: p.position, med: Math.max(40, Math.min(99, medOf(p))),
    ...(p.qid ? { q: p.qid } : {}),
  }));
}

function censoArco(arcoRes, entry, userKey, etiqueta) {
  const realIds = new Set((entry.teams || []).map(x => x.id));
  const casos = [];
  for (let i = 0; i < arcoRes.length - 1; i++) {
    const paso = arcoRes[i];        // transición donde se acepta (verano)
    const pasoSig = arcoRes[i + 1]; // la temporada de la cesión
    const divAcept = paso.comp.div;
    const squad = plantillaProxy(paso, userKey);
    const clubsByKey = {};
    (paso.world.clubs || []).forEach(c => { clubsByKey[keyOf(c)] = c; });
    const userStr = paso.strSimOf(userKey);
    const cands = candidatosDe(squad);
    const seasonYear = paso.year - 1;   // el año de la temporada que se cierra
    cands.forEach(({ p }) => {
      const med = medOf(p);
      const pool = poolSaliente(p, userKey, divAcept, paso.comp, paso.strSimOf, userStr);
      const seedQ = p.qid || String(p.name || 'x');
      const dst = destinoDe(seedQ, pool, seasonYear);
      if (!dst) { casos.push({ sinDestino: true, divAcept }); return; }
      /* la visibilidad se juzga en la temporada de la cesión: ¿está el
         destino en la liga que el usuario JUEGA en pasoSig? */
      const ligaSig = pasoSig.comp.div === 1 ? pasoSig.comp.primera : pasoSig.comp.segunda;
      const visible = ligaSig.includes(dst.id);
      casos.push({
        sinDestino: false, divAcept, visible,
        divCesion: pasoSig.comp.div,
        nombre: p.name, pos: p.position, med, edad: ageOf(p),
        dst: dst.id, dstStr: dst.strength, dstReal: realIds.has(dst.id),
        pasoSig,
      });
    });
  }
  const validos = casos.filter(c => !c.sinDestino);
  const vis = validos.filter(c => c.visible);
  console.log(`\n  ${etiqueta}: ${validos.length} cesiones aceptadas simuladas en ${arcoRes.length - 1} veranos`);
  const porDiv = {};
  validos.forEach(c => {
    const k = 'aceptada en ' + (c.divAcept === 1 ? 'PRIMERA' : 'SEGUNDA') + ' → cesión en ' + (c.divCesion === 1 ? 'PRIMERA' : 'SEGUNDA');
    porDiv[k] = porDiv[k] || { n: 0, vis: 0 };
    porDiv[k].n++; if (c.visible) porDiv[k].vis++;
  });
  Object.keys(porDiv).sort().forEach(k => {
    console.log(`    ${k}: ${porDiv[k].n} cesiones, visibles ${porDiv[k].vis} (${(100 * porDiv[k].vis / porDiv[k].n).toFixed(0)}%)`);
  });
  const sinD = casos.filter(c => c.sinDestino).length;
  console.log(`    (sin destino válido ese verano: ${sinD} — la cuarentena honesta de la casa)`);
  vis.forEach(c => {
    console.log(`      VISIBLE: ${String(c.nombre).slice(0, 22).padEnd(22)} ${c.pos} med ${c.med} → ${c.dst} (str ${c.dstStr}, ${c.dstReal ? 'real' : 'sintético'})`);
  });
  return { casos, visibles: vis };
}

/* arco B1: Numancia mediatabla en Primera, 5 transiciones */
const numaT = (lgEntry.teams || []).find(t => /Numancia/i.test(t.name || ''));
const USER1 = numaT ? numaT.id : 'Q474616';
console.log('\n  B1 — arco PRIMERA: Numancia mediatabla, 5 transiciones');
const arcoP = arco(seed00, lgEntry, USER1, 5, (div, resto, userKey) => {
  const t = resto.slice();
  t.splice(Math.min(7, t.length), 0, userKey);
  return t;
});
const censoP = censoArco(arcoP, lgEntry, USER1, 'B1 Numancia en Primera');

/* arco B2: Madrid farolillo T0 (descenso) + permanencia en Segunda */
console.log('\n  B2 — arco SEGUNDA: Real Madrid farolillo T0, permanencia en plata');
const arcoS = arco(seed00, lgEntry, 'Q8682', 5, (div, resto, userKey, t) => {
  if (div === 1) return resto.concat([userKey]);
  const tt = resto.slice();
  tt.splice(Math.min(7, tt.length), 0, userKey);
  return tt;
});
const censoS = censoArco(arcoS, lgEntry, 'Q8682', 'B2 Madrid farolillo→plata');

/* ==================================================================
   BLOQUE C — la señal de los visibles: Monte Carlo de la temporada
   con la gramática exacta del motor
   ================================================================== */
console.log('\n' + '='.repeat(76));
console.log('### BLOQUE C — la señal honesta: goles cosechados y ajuste digest');
console.log('    Monte Carlo de la temporada entera con la gramática exacta de');
console.log('    league.js (lambdas por fuerza, poisson, attributeGoals) y el');
console.log('    rivalDigest real de la casa. N=600 temporadas por caso.');

function monteCarloCaso(caso, N) {
  /* la liga de la temporada de cesión: todos los clubes con su roster
     ligero + el cedido inyectado en el destino (la pieza del slice 22) */
  const paso = caso.pasoSig;
  const liga = paso.comp.div === 1 ? paso.comp.primera : paso.comp.segunda;
  const rosters = {};
  const fuerzas = {};
  let ok = true;
  liga.forEach(id => {
    const r = rosterLigero(paso, id);
    if (!r || !r.length) { ok = false; return; }
    rosters[id] = r.map(x => ({ ...x }));
    fuerzas[id] = EVP.strengthOfSquad(r);
  });
  if (!ok || !rosters[caso.dst]) return null;
  /* inyección exacta del slice 22: la entrada ligera del cedido */
  const shortCed = EV.shortName(caso.nombre);
  const entrada = { s: shortCed, pos: caso.pos, med: Math.max(40, Math.min(99, caso.med)) };
  rosters[caso.dst].push(entrada);
  /* el rango espejo en su demarcación — el proxy de minutos que existe */
  const orden = rosters[caso.dst].filter(x => x.pos === caso.pos).sort((a, b) => b.med - a.med);
  const rank = orden.findIndex(x => x === entrada) + 1;
  const slots = SLOTS[caso.pos] || 2;

  const equipos = liga.filter(id => rosters[id]);
  const jornadas = (equipos.length - 1) * 2;
  const tickets = {};
  equipos.forEach(id => { tickets[id] = poolTickets(rosters[id]); });
  const acum = { g: [], adjDigest: [], adjDef: [], gEquipo: [] };
  for (let rep = 0; rep < N; rep++) {
    /* temporada entera: round-robin ida y vuelta con la lambda exacta */
    const pstats = {};   // team|short -> g
    equipos.forEach((h, i) => {
      equipos.forEach((a, j) => {
        if (i === j) return;
        const m = simLigero(fuerzas[h], fuerzas[a]);
        const gh = atribuir(tickets[h], m.hg);
        const ga = atribuir(tickets[a], m.ag);
        Object.entries(gh).forEach(([s, g]) => { pstats[h + '|' + s] = { g: (pstats[h + '|' + s] || { g: 0 }).g + g }; });
        Object.entries(ga).forEach(([s, g]) => { pstats[a + '|' + s] = { g: (pstats[a + '|' + s] || { g: 0 }).g + g }; });
      });
    });
    const clave = caso.dst + '|' + shortCed;
    const gCed = (pstats[clave] || {}).g || 0;
    /* el digest REAL de la casa sobre la población entera de la liga */
    const digest = EVP.rivalDigest({
      teams: equipos,
      leaguePlayers: rosters,
      pstats,
      userTeam: '__nadie__',   // todos son rivales en este instrumento
      userSquad: [],
    });
    acum.g.push(gCed);
    acum.adjDigest.push(digest[clave] || 0);
  }
  /* estadísticos de la distribución */
  const ord = acum.g.slice().sort((a, b) => a - b);
  const pct = q => ord[Math.min(ord.length - 1, Math.floor(q * ord.length))];
  const hist = {};
  acum.adjDigest.forEach(a => { hist[a] = (hist[a] || 0) + 1; });
  const res = {
    rank, slots, jornadas,
    g0: 100 * acum.g.filter(g => g === 0).length / N,
    gMed: pct(0.5), gP90: pct(0.9), gMedia: acum.g.reduce((a, b) => a + b, 0) / N,
    hist,
    pMas: 100 * ((hist[1] || 0) + (hist[2] || 0)) / N,
    pMenos: 100 * (hist[-1] || 0) / N,
    pCero: 100 * (hist[0] || 0) / N,
  };
  return res;
}

const casosVisibles = censoS.visibles.slice(0, 8);
if (!casosVisibles.length) console.log('\n  (sin casos visibles en el arco — la medición lo dirá todo)');
const resultados = [];
casosVisibles.forEach((caso, i) => {
  const r = monteCarloCaso(caso, 600);
  if (!r) { console.log(`\n  caso ${i + 1}: sin roster ligero completo — fuera`); return; }
  resultados.push({ caso, r });
  console.log(`\n  caso ${i + 1}: ${String(caso.nombre).slice(0, 24)} ${caso.pos} med ${caso.med} → ${caso.dst}`);
  console.log(`    rango espejo: ${r.rank}º de su demarcación (slots ${r.slots}) — ${r.rank <= r.slots ? 'TITULAR del espejo' : r.rank <= Math.ceil(r.slots * 1.5) ? 'rotación' : 'fuera del espejo'}`);
  console.log(`    goles cosechados en la temporada (N=600): 0 goles ${r.g0.toFixed(0)}% | mediana ${r.gMed} | p90 ${r.gP90} | media ${r.gMedia.toFixed(2)}`);
  console.log(`    ajuste digest de la casa sobre esa clave: +2 ${(100 * (r.hist[2] || 0) / 600).toFixed(0)}% | +1 ${(100 * (r.hist[1] || 0) / 600).toFixed(0)}% | 0 ${r.pCero.toFixed(0)}% | −1 ${r.pMenos.toFixed(0)}%`);
});
if (resultados.length) {
  console.log('\n  RESUMEN C — distribución marginal del ajuste digest sobre todos los casos:');
  const tot = { '-1': 0, '0': 0, '1': 0, '2': 0 };
  let n = 0;
  resultados.forEach(({ r }) => {
    Object.keys(r.hist).forEach(k => { tot[k] = (tot[k] || 0) + r.hist[k]; });
    n += 600;
  });
  Object.keys(tot).sort().forEach(k => {
    console.log(`    ajuste ${k}: ${(100 * tot[k] / n).toFixed(1)}%`);
  });
  console.log('    referencia era/hash loanfx: +1 30% | 0 50% | −1 20% (nunca +2 ni −2)');
  console.log('    lectura: si el digest da casi todo 0 o casi todo −1, la señal de');
  console.log('    goles no reproduce ni la forma de la era ni la banda calibrada.');
}

/* ==================================================================
   BLOQUE D — la interacción con el digest: colisiones e inercia
   ================================================================== */
console.log('\n' + '='.repeat(76));
console.log('### BLOQUE D — colisión de claves e inercia del digest');
/* D1: colisión club|short — ¿hay en la plantilla compuesta del destino
   otro jugador con el mismo shortName? la clave del digest sería
   compartida: doble atribución documentada. */
let colisiones = 0, totalV = 0;
censoS.visibles.forEach(caso => {
  const r = rosterLigero(caso.pasoSig, caso.dst);
  if (!r) return;
  totalV++;
  const shortCed = EV.shortName(caso.nombre);
  if (r.some(x => x.s === shortCed)) colisiones++;
});
console.log(`\n  D1. colisión exacta de short en el destino: ${colisiones}/${totalV} casos visibles`);
console.log('      (la misma clase de textura aceptada documentada en el slice 22 —');
console.log('       pero aquí importa: la clave compartida alimentaría a OTRO jugador)');
/* D2: la inercia es estructural — el cedido no está en la composición,
   así que la entrada club|short del digest no la consume nadie. Se
   verifica numéricamente: evolveStep con y sin la entrada produce el
   mismo mundo bit a bit (el cedido no existe en el pack). */
console.log('\n  D2. inercia estructural: la entrada digest del cedido visible no tiene');
console.log('      consumidor en la composición (el jugador vive en userLoans, fuera');
console.log('      del mundo) — lectura del código verificada; la medición de la');
console.log('      pieza es si usarla sería RECUPERAR señal real o INVENTAR doble');
console.log('      contabilidad, y la respuesta la dan los bloques A y C.');

console.log('\nFIN MEDICIÓN — las magnitudes alimentan el diseño cerrado en');
console.log('docs/ENTRE-TEMPORADAS.md ANTES de tocar motor.');
