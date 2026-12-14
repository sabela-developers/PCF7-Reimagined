/* mide-cesiones-sinteticos.mjs — INSTRUMENTO DE MEDICIÓN de la SEMILLA 2 del
   relevo del tronco mundo-vivo: la TEXTURA DE LOS CLUBES SINTÉTICOS en el
   censo del loanPass (límite documentado del slice 22: los sintéticos de
   ascensos no existen en la composición y nunca reciben ni dan cesiones IA).
   NO es un smoke ni toca el juego: es la sonda que alimenta la decisión de
   §6, siguiendo el protocolo del tronco (medición con instrumento versionado
   → diseño cerrado o descarte medido — ambos resultados completos).

   La pregunta de apertura (lección registrada de la línea de minutos): no
   «¿cuánto cuesta?» sino «¿qué textura honesta falta y qué rompería
   incluirlos?». Las subpreguntas cerradas del relevo:
   · B1 — el censo: ¿qué fracción de la división jugada son sintéticos
     temporada a temporada en los arcos de la familia, y cómo se adelgaza
     la textura visible de cesiones IA conforme la rotación llena la liga
     de clubes sin composición? (medido antes en el slice 22: 13 de 15
     destinos válidos en Segunda eran sintéticos — aquí el censo completo).
   · B2 — el contrafactual: si la bolsa del loanPass incluyera a los
     sintéticos, ¿cuántas cesiones caerían en ellos, de qué perfil, cuántas
     darían ellos, y cuántas cesiones de clubes reales cambiarían de
     destino? Dos variantes acotadas: V1-memoria (solo plantillas ya
     memorizadas — lo máximo que la arquitectura actual podría ver) y
     V2-total (plantillas generadas para TODA la bolsa desde el arranque —
     lo que la pieza exigiría de verdad). Verificación del filtro de
     encaje: ¿puede operar mecánicamente (strength, med) sobre la plantilla
     sintética generada o exige gramática nueva?
   · B3 — lo que rompería: inventario verificado en el código (no medido):
     la derivabilidad de la composición, el orden de generación, la
     devolución, la gramática de evolución y la conversión IA-IA.
   Réplica exacta del loanPass validada contra los movimientos reales del
   arco (oráculo con dientes: la réplica V0 reproduce bit a bit las cesiones
   del verano sobre la foto exacta del estado pre-loanPass, capturada con
   el gancho ctx.loanFn de la propia evolution.js viva).

   Uso: node tools/visual/mide-cesiones-sinteticos.mjs  (requiere python en
   PATH para el bloque A — la familia de la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-sinteticos-real.py)\n');
  execSync('python tools/visual/mide-cesiones-sinteticos-real.py', { stdio: 'inherit' });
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
const idOf = p => p.qid || p.name;

/* ==================================================================
   RÉPLICA EXACTA del loanPass (public/js/evolution.js líneas 788-846)
   parametrizada por la bolsa de clubes — la variante V0 es bit a bit la
   del motor y se valida contra las cesiones reales del arco; V1/V2 solo
   cambian la bolsa, jamás la gramática. No muta plantillas: reproduce la
   contabilidad interna exacta (avg congelada al inicio, cnt/inn/out
   vivos), que es lo único que gobierna las decisiones.
   ================================================================== */
const FLOOR = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
const SLOTS_CES = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
const ROT_CES = 1.5;
function bandaCes(p, grupo) {
  const orden = grupo.slice().sort((a, b) => medOf(b) - medOf(a));
  const rank = orden.indexOf(p) + 1;
  const slots = SLOTS_CES[p.position] || 2;
  if (rank <= slots) return 'titular';
  if (rank <= Math.ceil(slots * ROT_CES)) return 'rotación';
  return 'vacío';
}
/* loanPassReplica(clubsConSquad, year, userClubKey, protIds) — clubsConSquad
   es la bolsa: objetos {club_qid, club_name, squad} en forma de pack (los
   sintéticos se fabrican con la misma forma exacta). Devuelve los
   movimientos en la forma del motor más el origen/destino discriminado. */
function loanPassReplica(clubes, year, userClubKey, protIds) {
  const estado = new Map();
  clubes.forEach(c => {
    const cnt = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    (c.squad || []).forEach(p => { cnt[p.position] = (cnt[p.position] || 0) + 1; });
    const avg = c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
    estado.set(keyOf(c), { c, avg, cnt, inn: 0, out: 0 });
  });
  const cand = [];
  clubes.forEach(c => {
    const key = keyOf(c);
    if (key === userClubKey) return;
    const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
    (c.squad || []).forEach(p => (grupos[p.position] || []).push(p));
    (c.squad || []).forEach(p => {
      const edad = ageOf(p);
      if (edad < 18 || edad > 23) return;
      if (protIds && protIds.has(idOf(p))) return;
      if (bandaCes(p, grupos[p.position] || []) === 'titular') return;
      const h = EV.hash(idOf(p) + '|ces|' + year) % 100;
      if (h < 35) cand.push({ p, from: key, med: medOf(p), ord: EV.hash(idOf(p) + '|ceo|' + year) });
    });
  });
  cand.sort((a, b) => a.ord - b.ord);
  const moves = [];
  const keys = clubes.map(c => keyOf(c)).filter(k => k !== userClubKey);
  cand.forEach(cd => {
    const src = estado.get(cd.from);
    if (!src || src.out >= 2) return;
    if ((src.cnt[cd.p.position] || 0) - 1 < (FLOOR[cd.p.position] || 0)) return;
    const destinos = keys
      .filter(k => k !== cd.from)
      .map(k => estado.get(k))
      .filter(d => d && d.inn < 2)
      .filter(d => d.avg < src.avg - 1)
      .filter(d => (d.cnt[cd.p.position] || 0) < (TARGET[cd.p.position] || 99) + 2)
      .filter(d => cd.med >= d.avg - 3)
      .sort((a, b) => (EV.hash(idOf(cd.p) + '|ced|' + year + '|' + keyOf(a.c)) % 1000) - (EV.hash(idOf(cd.p) + '|ced|' + year + '|' + keyOf(b.c)) % 1000));
    if (!destinos.length) return;
    const dst = destinos[0];
    src.out++; dst.inn++;
    src.cnt[cd.p.position]--; dst.cnt[cd.p.position]++;
    moves.push({
      name: cd.p.name, qid: cd.p.qid || null, med: cd.med, age: ageOf(cd.p), pos: cd.p.position,
      from: cd.from, to: keyOf(dst.c),
      fromName: src.c.club_name || cd.from, toName: dst.c.club_name || keyOf(dst.c),
    });
  });
  return moves;
}

/* ==================================================================
   ARCO DE COMPOSICIÓN con CAPTURA del estado pre-loanPass — el gancho
   ctx.loanFn de la propia evolution.js: la función de captura fotografía
   clubes/protIds en el instante exacto en que el motor llamaría al
   loanPass y delega en el loanPass real. El mundo no se perturba ni un
   bit (la captura es copia profunda fuera del paso). Como la
   recomposición es determinista, la foto del verano Y es la misma en
   todas las recomposiciones que lo repiten — el archivo por año es
   exacto. Además el arco lleva la memoria sintética incremental fiel al
   orquestador (evolución post-recomposición, generación post-rotación)
   y la fotografía al CERRAR cada transición: la memoria visible para el
   loanPass del verano Y sería la del cierre de la transición Y-1.
   ================================================================== */
function arco(pack0, entry, userKey, transiciones, posicionDe, etiqueta) {
  const descStr = {};
  (entry.teams || []).forEach(t => { descStr[t.id] = t.strength || 50; });
  (pack0.segunda || []).forEach(s => { descStr[s.id] = s.strength || 45; });
  let comp = EVP.initComposition(entry, pack0);
  let syn = {};
  const pool = EVP.namePoolOf(pack0);
  const taken = new Set(pool.realNames);
  const year0 = parseInt(entry.season, 10) || 2000;
  const snaps = {};        // year -> {clubs, protIds} foto exacta pre-loanPass
  const synMem = {};       // year cierre -> foto profunda de la memoria sintética
  const pasos = [];
  /* memoria V2-total: TODA la bolsa con plantilla desde el arranque — lo
     que la pieza exigiría de verdad. Fábrica y envejecimiento en paralelo
     con la misma disciplina, sobre pool/taken PROPIOS para no contaminar
     la unicidad del arco real (medición aislada: nombres distintos, la
     gramática de decisiones es idéntica — no depende de los nombres). */
  const poolV2 = EVP.namePoolOf(pack0);
  const takenV2 = new Set(poolV2.realNames);
  let synV2 = {};
  (pack0.segunda || []).forEach(s => {
    synV2[s.id] = EVP.genSyntheticSquad(s.id, s.strength || 45, poolV2, takenV2);
  });
  const synV2mem = { [year0]: JSON.parse(JSON.stringify(synV2)) };   // estado de arranque: existe desde el verano inicial
  for (let t = 1; t <= transiciones; t++) {
    const year = year0 + t;
    let world = JSON.parse(JSON.stringify(pack0));
    const captura = (clubes, yr, uKey, protIds) => {
      if (!snaps[yr]) snaps[yr] = { clubs: JSON.parse(JSON.stringify(clubes)), protIds: new Set([...(protIds || [])]) };
      return EVP.loanPass(clubes, yr, uKey, protIds);
    };
    const ctx = { pool, taken: new Set(pool.realNames), mineNames: new Set(), loans: new Map(), loanFn: captura };
    let loansUltimo = [];
    for (let k = 1; k <= t; k++) {
      const step = EVP.evolveStep(world, year0 + k, userKey, new Set(), ctx);
      world = step.pack;
      loansUltimo = step.loanMoves || [];
    }
    syn = JSON.parse(JSON.stringify(syn));
    EVP.evolveSynSquads(syn, pool, taken);
    EVP.evolveSynSquads(synV2, poolV2, takenV2);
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
      seed: 'ESP|1|' + String(year0 + t - 1) + '-mide-syn',
    });
    comp = { primera: rot.primera, segunda: rot.segunda, div: rot.div, syn };
    const realIds = new Set((entry.teams || []).map(x => x.id));
    const ligaNueva = comp.div === 1 ? comp.primera : comp.segunda;
    const generadosEsteVerano = [];
    ligaNueva.forEach(id => {
      if (realIds.has(id)) return;
      if (syn[id] && syn[id].length) return;
      syn[id] = EVP.genSyntheticSquad(id, descStr[id] || 45, pool, taken);
      generadosEsteVerano.push(id);
    });
    comp.syn = syn;
    synMem[year] = { memoria: JSON.parse(JSON.stringify(syn)), generados: generadosEsteVerano.slice() };
    synV2mem[year] = JSON.parse(JSON.stringify(synV2));
    pasos.push({
      year, div: comp.div,
      primera: comp.primera.slice(), segunda: comp.segunda.slice(),
      synKeys: Object.keys(syn).slice(), generadosEsteVerano,
      loansUltimo, realIds,
    });
  }
  return { pasos, snaps, synMem, synV2mem };
}

console.log('\n' + '='.repeat(76));
console.log('BLOQUES B/C — los sintéticos en el censo del loanPass');
console.log('(evolution.js viva, arcos de composición fieles al orquestador)');
console.log('='.repeat(76));

/* ==================================================================
   BLOQUE B1 — el censo: fracción sintética de la división jugada y
   adelgazamiento de la textura visible, temporada a temporada.
   ================================================================== */
function censoArco(res, entry, userKey, etiqueta) {
  const realIds = new Set((entry.teams || []).map(x => x.id));
  console.log(`\n### B1 — censo de la división jugada, ${etiqueta}:`);
  res.pasos.forEach((p, i) => {
    const liga = p.div === 1 ? p.primera : p.segunda;
    const reales = liga.filter(id => realIds.has(id));
    const sins = liga.filter(id => !realIds.has(id));
    const loans = p.loansUltimo || [];
    const enLiga = new Set(liga);
    const visibles = loans.filter(m => enLiga.has(m.to)).length;
    const tocando = loans.filter(m => enLiga.has(m.to) || enLiga.has(m.from)).length;
    console.log(`  T+${i + 1} (${p.year}) usuario en ${p.div === 1 ? 'PRIMERA' : 'SEGUNDA'}:`
      + ` división ${reales.length} reales + ${sins.length} sintéticos de ${liga.length}`
      + ` | cesiones IA del verano: ${loans.length}, visibles en la división ${visibles}, tocándola en origen o destino ${tocando}`);
  });
}

/* ==================================================================
   BLOQUE B2 — el contrafactual: la bolsa del loanPass ensanchada.
   Validación primero: la réplica V0 sobre la foto exacta reproduce bit a
   bit las cesiones reales del verano (oráculo con dientes del instrumento).
   ================================================================== */
function fabricaBolsa(clubesReales, synMemoria) {
  /* la bolsa ensanchada: los clubes reales compuestos tal cual llegaron en
     la foto, más un club de forma pack por cada plantilla sintética
     memorizada — exactamente la forma que packboot inyecta para el derive. */
  const bolsa = clubesReales.map(c => JSON.parse(JSON.stringify(c)));
  Object.keys(synMemoria || {}).forEach(id => {
    if (!synMemoria[id] || !synMemoria[id].length) return;
    bolsa.push({
      club_qid: id, club_name: id + ' (syn)', club_wikipedia_title: '',
      squad: JSON.parse(JSON.stringify(synMemoria[id])), youth: [],
    });
  });
  return bolsa;
}

function contrafactual(res, entry, userKey, etiqueta) {
  const realIds = new Set((entry.teams || []).map(x => x.id));
  console.log(`\n### B2 — contrafactual de bolsa ensanchada, ${etiqueta}:`);
  let valOk = 0, valTotal = 0;
  const agg = { v0: 0, v1syn: 0, v1tot: 0, v1synVis: 0, reshuffle: 0, given: 0, nuevos: 0, perdidos: 0,
                v2tot: 0, v2syn: 0, v2synVis: 0, v2given: 0, v2primeras: 0 };
  res.pasos.forEach((p, i) => {
    const snap = res.snaps[p.year];
    if (!snap) { console.log(`  T+${i + 1}: sin foto del verano — fuera`); return; }
    const ligaUsu = new Set(p.div === 1 ? p.primera : p.segunda);
    /* --- validación V0: réplica exacta sobre la foto --- */
    const v0 = loanPassReplica(snap.clubs, p.year, userKey, snap.protIds);
    const realesKey = (p.loansUltimo || []).map(m => `${m.name}|${m.from}|${m.to}`);
    const replicaKey = v0.map(m => `${m.name}|${m.from}|${m.to}`);
    const iguales = JSON.stringify(realesKey) === JSON.stringify(replicaKey);
    valTotal++;
    if (iguales) valOk++;
    /* --- V1 memoria: bolsa + plantillas memorizadas al cierre del verano ANTERIOR --- */
    const memPrev = res.synMem[p.year - 1] ? res.synMem[p.year - 1].memoria : {};
    const bolsaV1 = fabricaBolsa(snap.clubs, memPrev);
    const v1 = loanPassReplica(bolsaV1, p.year, userKey, snap.protIds);
    const synKeys = new Set(Object.keys(memPrev));
    const aSyn = v1.filter(m => synKeys.has(m.to));
    const aSynVis = aSyn.filter(m => ligaUsu.has(m.to));
    const deSyn = v1.filter(m => synKeys.has(m.from));
    /* reshuffling: cesiones del V0 cuyo destino cambia en V1 */
    const v1porNombre = {};
    v1.forEach(m => { v1porNombre[m.name + '|' + m.from] = m; });
    let cambiados = 0, perdidos = 0;
    v0.forEach(m => {
      const nuevo = v1porNombre[m.name + '|' + m.from];
      if (!nuevo) perdidos++;
      else if (nuevo.to !== m.to) cambiados++;
    });
    const nuevos = v1.filter(m => !v0.some(x => x.name === m.name && x.from === m.from)).length;
    /* --- V2 total: TODA la bolsa con plantilla desde el arranque — única
       variante capaz de dar textura en el primer verano del club en la
       liga (el verano exacto en que la era mide el grueso de la cesión
       del ascendido). La memoria V2 evoluciona en paralelo al arco. --- */
    const memV2prev = res.synV2mem[p.year - 1] || {};
    const bolsaV2 = fabricaBolsa(snap.clubs, memV2prev);
    const v2 = loanPassReplica(bolsaV2, p.year, userKey, snap.protIds);
    const synV2Keys = new Set(Object.keys(memV2prev));
    const aSyn2 = v2.filter(m => synV2Keys.has(m.to));
    const aSyn2Vis = aSyn2.filter(m => ligaUsu.has(m.to));
    const deSyn2 = v2.filter(m => synV2Keys.has(m.from));
    /* primer verano del club en la liga del usuario: destinos sintéticos
       que acaban de entrar en la división jugada ESTE verano — la textura
       del recién ascendido real del bloque A, imposible en V1 por orden */
    const nuevosEnLiga = new Set(p.generadosEsteVerano || []);
    const aPrimeras = aSyn2.filter(m => nuevosEnLiga.has(m.to));
    agg.v0 += v0.length; agg.v1tot += v1.length; agg.v1syn += aSyn.length; agg.v1synVis += aSynVis.length;
    agg.reshuffle += cambiados; agg.given += deSyn.length;
    agg.nuevos += nuevos; agg.perdidos += perdidos;
    agg.v2tot += v2.length; agg.v2syn += aSyn2.length; agg.v2synVis += aSyn2Vis.length;
    agg.v2given += deSyn2.length; agg.v2primeras += aPrimeras.length;
    const perfilEdad = aSyn.length ? (aSyn.reduce((a, m) => a + m.age, 0) / aSyn.length).toFixed(1) : '-';
    const perfilMed = aSyn.length ? (aSyn.reduce((a, m) => a + m.med, 0) / aSyn.length).toFixed(1) : '-';
    /* discriminación de honestidad de la textura visible: el cedido REAL
       (con qid — el Barkero/Iniesta de la era) contra el inventado
       moviéndose entre sintéticos (ruido de la fábrica, no textura de la
       era). Las cesiones entre sintéticos de jugadores inventados las
       produce la bolsa ensanchada pero no compran nada de la textura
       medida en el bloque A. */
    const visReales1 = aSynVis.filter(m => m.qid).length;
    const visReales2 = aSyn2Vis.filter(m => m.qid).length;
    agg.v1synVisReal = (agg.v1synVisReal || 0) + visReales1;
    agg.v2synVisReal = (agg.v2synVisReal || 0) + visReales2;
    console.log(`  T+${i + 1} (${p.year}): V0 ${v0.length} cesiones (réplica ${iguales ? 'BIT A BIT ✓' : '✗ DISCREPA — instrumento inválido'})`
      + `\n    V1-memoria: ${v1.length} total, ${aSyn.length} a sintéticos (${aSynVis.length} VISIBLES en la división del usuario, ${visReales1} REALES con qid),`
      + ` ${deSyn.length} dadas por sintéticos | reasignación: ${cambiados} cambian destino, ${perdidos} pierden, ${nuevos} nuevas`
      + ` | perfil a syn: edad media ${perfilEdad}, med media ${perfilMed}`
      + `\n    V2-total:   ${v2.length} total, ${aSyn2.length} a sintéticos (${aSyn2Vis.length} visibles, ${visReales2} reales, ${aPrimeras.length} en su primer verano en la liga),`
      + ` ${deSyn2.length} dadas por sintéticos`);
    aSynVis.slice(0, 5).forEach(m => {
      console.log(`      visible: ${String(m.name).slice(0, 24).padEnd(24)} med ${m.med} edad ${m.age} ${m.pos} | ${m.fromName.slice(0, 18)} -> ${m.toName.slice(0, 18)}`);
    });
  });
  console.log(`  RESUMEN ${etiqueta}: validación V0 bit a bit ${valOk}/${valTotal} veranos`
    + `\n    V1-memoria: ${agg.v1tot} cesiones totales (V0: ${agg.v0}), ${agg.v1syn} a sintéticos de las cuales ${agg.v1synVis} VISIBLES en la división jugada`
    + ` (${agg.v1synVisReal} REALES con qid — el resto inventados de la fábrica),`
    + ` ${agg.given} dadas por sintéticos, ${agg.reshuffle} reasignadas, ${agg.perdidos} perdidas, ${agg.nuevos} nuevas`
    + `\n    V2-total:   ${agg.v2tot} cesiones totales, ${agg.v2syn} a sintéticos de las cuales ${agg.v2synVis} visibles (${agg.v2synVisReal} reales),`
    + ` ${agg.v2primeras} en el primer verano del club en la liga (la textura del ascendido real), ${agg.v2given} dadas por sintéticos`);
  return agg;
}

/* ==================================================================
   ejecución de los dos arcos de la familia
   ================================================================== */
const numaId = (lgEntry.teams || []).find(t => /Numancia/i.test(t.name || ''));
const USER1 = numaId ? numaId.id : 'Q474616';
console.log(`\n${'='.repeat(76)}`);
console.log(`ARCO DE PRIMERA: ${numaId ? numaId.name : USER1} mediatabla, 5 transiciones`);
const resP = arco(seed00, lgEntry, USER1, 5, (div, resto, userKey) => {
  const t = resto.slice();
  t.splice(Math.min(7, t.length), 0, userKey);
  return t;
});
censoArco(resP, lgEntry, USER1, 'arco de Primera');
contrafactual(resP, lgEntry, USER1, 'Primera');

console.log(`\n${'='.repeat(76)}`);
console.log('ARCO DE SEGUNDA: Real Madrid farolillo T0, permanencia mediatabla en plata');
const resS = arco(seed00, lgEntry, 'Q8682', 3, (div, resto, userKey, t) => {
  if (div === 1) return resto.concat([userKey]);
  const tt = resto.slice();
  tt.splice(Math.min(7, tt.length), 0, userKey);
  return tt;
});
censoArco(resS, lgEntry, 'Q8682', 'arco de Segunda');
contrafactual(resS, lgEntry, 'Q8682', 'Segunda');

/* ==================================================================
   BLOQUE B2b — el filtro de encaje sobre la plantilla sintética:
   verificación mecánica directa (la pregunta cerrada del relevo: ¿puede
   operar strength/med sobre la plantilla generada o exige gramática
   nueva?). Muestra real del arco: medias, bandas y candidatos propios de
   una plantilla sintética memorizada.
   ================================================================== */
console.log(`\n${'='.repeat(76)}`);
console.log('### B2b — operatividad mecánica del filtro sobre la plantilla sintética');
const synMuestra = (() => {
  const años = Object.keys(resS.synMem).sort();
  for (const y of años) {
    const mem = resS.synMem[y].memoria;
    const keys = Object.keys(mem).filter(k => mem[k] && mem[k].length);
    if (keys.length) return { key: keys[0], squad: mem[keys[0]], year: y };
  }
  return null;
})();
if (synMuestra) {
  const sq = synMuestra.squad;
  const avg = sq.reduce((a, p) => a + medOf(p), 0) / sq.length;
  const bandas = { titular: 0, rotación: 0, vacío: 0 };
  let candJovenes = 0;
  ['POR', 'DEF', 'MED', 'DEL'].forEach(pos => {
    const grupo = sq.filter(p => p.position === pos);
    grupo.forEach(p => {
      const b = bandaCes(p, grupo);
      bandas[b]++;
      const edad = ageOf(p);
      if (edad >= 18 && edad <= 23 && b !== 'titular') candJovenes++;
    });
  });
  console.log(`  muestra ${synMuestra.key} (memoria del arco de Segunda): ${sq.length} jugadores,`
    + ` media simple ${avg.toFixed(1)} — el filtro avg/med opera SIN gramática nueva`);
  console.log(`  bandas del censo: ${JSON.stringify(bandas)} | candidatos propios 18-23 no titulares: ${candJovenes}`);
  console.log(`  OJO estructural: la media simple del sintético (${avg.toFixed(1)}) lo deja por debajo de`);
  console.log(`  casi toda la composición real — es destino natural del escalón abajo, exactamente`);
  console.log(`  como el recién ascendido real del bloque A. La dirección contraria (dar) apenas`);
  console.log(`  puede morder: casi ningún club es más débil que el sintético.`);
} else {
  console.log('  (sin memoria sintética en el arco de Segunda — revisar el arco)');
}

/* ==================================================================
   BLOQUE B3 — lo que rompería incluirlos: inventario verificado en el
   código (no medido — la verificación es de arquitectura, con líneas).
   ================================================================== */
console.log(`\n${'='.repeat(76)}`);
console.log('### B3 — lo que rompería incluirlos (verificado en el código, no medido):');
console.log('  1. DERIVABILIDAD — la invariante del tronco. El registro de cesiones');
console.log('     es derivable: se recompone bit a bit desde la semilla en cada');
console.log('     transición (evolvePack, evolution.js ~1764-1770: «arranca vacío en');
console.log('     cada composición y se rellena solo, idéntico, paso a paso»). Las');
console.log('     plantillas sintéticas son MEMORIA INCREMENTAL persistida en el');
console.log('     payload (packboot.js ~1389: envejecen UN paso por transición, no');
console.log('     se recomponen) porque su existencia depende de la rotación, que');
console.log('     depende de los resultados del usuario — irreproducible por');
console.log('     construcción. Cualquier cesión que toque un sintético contamina');
console.log('     el paso determinista con estado no derivable: o se persiste el');
console.log('     registro de esas cesiones (primera grieta de la invariante) o el');
console.log('     mundo recomputado diverge del jugado (roto el save/load bit a bit).');
console.log('  2. ORDEN DE GENERACIÓN — la plantilla sintética del recién ascendido');
console.log('     se genera DESPUÉS del loanPass de su primer verano (packboot.js');
console.log('     ~1425-1429: tras evolvePack y tras la rotación, que a su vez usa');
console.log('     la fuerza de las plantillas ya evolucionadas). En la primera');
console.log('     temporada del club no hay plantilla durante el verano de cesiones:');
console.log('     mover la generación antes es cirugía del pipeline entero.');
console.log('  3. DEVOLUCIÓN — la vuelta del cedido escanea solo los clubes de la');
console.log('     composición (evolveStep ~1513-1534: porKey sobre pack.clubs). El');
console.log('     cedido en un sintético sería invisible para la devolución: se');
console.log('     pierde del mundo o hay que acoplar evolveStep a la memoria del');
console.log('     payload — el paso puro dejaría de ser puro del mundo real.');
console.log('  4. GRAMÁTICA DE EVOLUCIÓN PARTIDA — el real cedido al sintético');
console.log('     envejecería con evolveSynSquads (sin digest de rendimiento, sin');
console.log('     mercado de invierno, sin cantera — la gramática pobre de los');
console.log('     inventados) perdiendo la modulación de su temporada cedida, justo');
console.log('     lo contrario de la línea de coherencia del tronco; y el sintético');
console.log('     cedido a un real probaría la gramática rica un año para volver a');
console.log('     la pobre — doble estándar visible dentro de la misma carrera.');
console.log('  5. CONVERSIÓN IA-IA (slice 25) — la puerta del 12% convertiría');
console.log('     reales en propiedad del sintético: el jugador real saldría de la');
console.log('     composición eterna para siempre (el canon de jugadores reales se');
console.log('     vacía por una vía invisible) o habría que exceptuar la conversión');
console.log('     — otra inconsistencia dentro de la misma gramática.');
console.log('  6. ASIMETRÍA NUEVA — hoy los sintéticos no están en el loanPass NI');
console.log('     en el transferMarket IA-IA (la misma cuarentena abstracta: no');
console.log('     existen en la composición). Incluirlos solo en cesiones crea la');
console.log('     pregunta imposible: ¿por qué el grande cede al ascendido pero');
console.log('     jamás le vende? La pieza honesta sería el mercado entero, no el');
console.log('     loanPass — multiplicando todas las roturas de arriba.');

console.log('\nFIN MEDICIÓN — las magnitudes alimentan la decisión documentada en');
console.log('docs/ENTRE-TEMPORADAS.md §6 (diseño cerrado o descarte medido).');
