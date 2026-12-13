/* mide-minutos-espejo.mjs — INSTRUMENTO DE MEDICIÓN del COSTE DE GRAMÁTICA
   de los MINUTOS HONESTOS en el índice ligero / espejo (tronco mundo-vivo,
   semilla primera del relevo del 2026-12-13 tarde: la señal de minutos
   real es la pieza que reabriría la candidata DESCARTADA de evolución por
   rendimiento visible — su veredicto en §6 dice «si algún día existe señal
   de minutos real en el índice ligero, esta medición es la referencia para
   reabrirla». Aquí se mide qué coste tendría hacerlos existir y qué
   compraría). NO es un smoke ni toca el juego: es la sonda que alimenta el
   veredicto documentado en §6, siguiendo el protocolo del tronco (medición
   con instrumento versionado → veredicto → implementación solo si la
   evidencia lo sostiene).

   Bloques en una sola corrida:
   · A — la evidencia real (lo imprime antes el extractor python
     mide-minutos-espejo-real.py sobre pcf7.db): la forma del reparto de
     minutos por rango en la demarcación, la dispersión dentro del rango,
     la pregunta asesina del cedido condicional al encaje, la causalidad
     de la profundidad y la cota de predictibilidad ex-ante.
   · B — el mundo del juego tal cual ES: inventario de los rosters ligeros
     (tamaños y profundidad por demarcación), verificación de la saturación
     del cedido aceptado (rango por MEDIA en el destino — la tautología de
     la aceptación), la varianza de profundidad entre destinos y la
     única dinámica honesta del mundo ligero: el desplazamiento invernal
     (un fichaje de enero en la misma demarcación con media mayor).
   · C — Monte Carlo de las gramáticas candidatas de alineación sobre la
     temporada entera con la gramática EXACTA del motor (lambdas, poisson,
     round-robin): G0 determinista (el espejo de hoy — la degeneración),
     G1 mejor-once con ruido de disponibilidad iid (barrido de calibración),
     G2 lotería ponderada por media (barrido). Para cada una: curva de
     partidos por rango de media contra las dianas de la era, anchura de
     uso de plantilla y dispersión del titular. Después LA MEDICIÓN
     ASESINA: los minutos del cedido visible aceptado bajo la gramática
     mejor calibrada y el ajuste de evolución que implicarían (la escalera
     de userAdjustments) contra la banda calibrada del hash loanfx.
   · D — el coste en cascada: atribución de goles condicionada al once
     (la única coherente si existen minutos — un jugador no puede marcar
     en un partido que no jugó) contra la lotería de plantilla entera de
     hoy, medida emparejada sobre las mismas temporadas simuladas: cuántos
     ajustes del digest cambian de banda, cómo se deforma la carrera
     Pichichi y qué recalibración arrastra. Más el inventario de coste:
     tiempo de cómputo por temporada y tamaño de persistencia.

   Uso: node tools/visual/mide-minutos-espejo.mjs  (requiere python en PATH
   para el bloque A — la familia de la casa; 'nodb' lo omite) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-minutos-espejo-real.py)\n');
  execSync('python tools/visual/mide-minutos-espejo-real.py', { stdio: 'inherit' });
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
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

console.log('\n' + '='.repeat(76));
console.log('BLOQUES B/C/D — el coste de los minutos en el mundo del juego');
console.log('(evolution.js viva, arcos de composición fieles al orquestador)');
console.log('='.repeat(76));

/* ==================================================================
   ARCO DE COMPOSICIÓN — idéntico al de la familia mide-cesiones:
   mundo recomputado desde la semilla en cada transición (aproximación
   documentada de los instrumentos del tronco), memoria comp incremental
   con rotación forzada por posicionDe.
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
      seed: 'ESP|1|' + String(year0 + t - 1) + '-mide-minutos',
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

function plantillaProxy(paso, userKey) {
  const clubsByKey = {};
  (paso.world.clubs || []).forEach(c => { clubsByKey[keyOf(c)] = c; });
  const c = clubsByKey[userKey];
  if (c && c.squad && c.squad.length) return c.squad;
  return paso.syn[userKey] || [];
}
function rosterLigero(paso, id) {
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
function clubsDelMundo(paso) {
  /* los clubes con plantilla compuesta en forma pack para winterPass */
  return (paso.world.clubs || []).filter(c => (c.squad || []).length);
}

/* ---------- utilidades de la gramática saliente fiel (slice 16/20) ---------- */
function poolSaliente(p, userKey, div, comp, strSimOf, userStr) {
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
function candidatosDe(squad) {
  return (squad || []).filter(p => ageOf(p) <= 23)
    .map(p => {
      const orden = (squad || []).filter(x => x.position === p.position).sort((a, b) => medOf(b) - medOf(a));
      const rank = orden.findIndex(x => x === p) + 1;
      const slots = SLOTS[p.position] || 2;
      return { p, rank, enBanda: rank > slots };
    })
    .filter(x => x.enBanda)
    .slice(0, 2);
}

/* ---------- gramática EXACTA del motor para el Monte Carlo ---------- */
function poisson(lambda) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}
function simLigero(sh, sa) {
  const r = sh / sa;
  const lh = 1.3 * Math.pow(r, 3) * 1.1;
  const la = 1.2 * Math.pow(1 / r, 3) * 0.92;
  return { hg: poisson(clamp(lh, 0.15, 4)), ag: poisson(clamp(la, 0.15, 4)) };
}
const weightG = { POR: 0.05, DEF: 1, MED: 3, DEL: 6 };
function poolTickets(roster) {
  const pool = [];
  roster.forEach(p => {
    const w = Math.max(1, Math.round((weightG[p.pos] || 1) * (0.6 + p.med / 100) * 4));
    for (let i = 0; i < w; i++) pool.push(p.s);
  });
  return pool;
}

/* ==================================================================
   LOS ARCOS — Numancia mediatabla en Primera y Madrid farolillo→plata,
   como en toda la familia de instrumentos del tronco.
   ================================================================== */
const numaT = (lgEntry.teams || []).find(t => /Numancia/i.test(t.name || ''));
const USER1 = numaT ? numaT.id : 'Q474616';
const arcoP = arco(seed00, lgEntry, USER1, 5, (div, resto, userKey) => {
  const t = resto.slice();
  t.splice(Math.min(7, t.length), 0, userKey);
  return t;
});
const arcoS = arco(seed00, lgEntry, 'Q8682', 5, (div, resto, userKey, t) => {
  if (div === 1) return resto.concat([userKey]);
  const tt = resto.slice();
  tt.splice(Math.min(7, tt.length), 0, userKey);
  return tt;
});

/* ---------- cesiones visibles simuladas (el patrón del instrumento hermano) ---------- */
function casosVisibles(arcoRes, entry, userKey) {
  const realIds = new Set((entry.teams || []).map(x => x.id));
  const casos = [];
  for (let i = 0; i < arcoRes.length - 1; i++) {
    const paso = arcoRes[i];
    const pasoSig = arcoRes[i + 1];
    const divAcept = paso.comp.div;
    const squad = plantillaProxy(paso, userKey);
    const userStr = paso.strSimOf(userKey);
    const seasonYear = paso.year - 1;
    candidatosDe(squad).forEach(({ p }) => {
      const med = medOf(p);
      const pool = poolSaliente(p, userKey, divAcept, paso.comp, paso.strSimOf, userStr);
      const dst = destinoDe(p.qid || String(p.name || 'x'), pool, seasonYear);
      if (!dst) return;
      const ligaSig = pasoSig.comp.div === 1 ? pasoSig.comp.primera : pasoSig.comp.segunda;
      if (!ligaSig.includes(dst.id)) return;
      casos.push({
        nombre: p.name, pos: p.position, med, edad: ageOf(p),
        dst: dst.id, dstStr: dst.strength, dstReal: realIds.has(dst.id),
        paso, pasoSig, seasonYear,
      });
    });
  }
  return casos;
}
const visP = casosVisibles(arcoP, lgEntry, USER1);
const visS = casosVisibles(arcoS, lgEntry, 'Q8682');

/* ==================================================================
   BLOQUE B1 — inventario del mundo ligero y la saturación del encaje
   ================================================================== */
console.log('\n### BLOQUE B1 — el roster ligero tal cual ES y la saturación del encaje');

function statsRoster(r) {
  const porPos = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  (r || []).forEach(x => { porPos[x.pos] = (porPos[x.pos] || 0) + 1; });
  return { n: (r || []).length, porPos };
}
{
  /* inventario sobre la última transición del arco de Primera */
  const paso = arcoP[arcoP.length - 1];
  const liga = paso.comp.div === 1 ? paso.comp.primera : paso.comp.segunda;
  const tama = [], prof = { POR: [], DEF: [], MED: [], DEL: [] };
  liga.forEach(id => {
    const r = rosterLigero(paso, id);
    if (!r) return;
    const st = statsRoster(r);
    tama.push(st.n);
    Object.keys(prof).forEach(pos => prof[pos].push(st.porPos[pos] || 0));
  });
  const mm = a => a.length ? {
    min: Math.min(...a), max: Math.max(...a),
    med: a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)],
    media: a.reduce((x, y) => x + y, 0) / a.length,
  } : {};
  console.log('\n  roster ligero de la liga compuesta (' + liga.length + ' clubes, arco Primera T+5):');
  const st = mm(tama);
  console.log(`    tamaño: mediana ${st.med} | min ${st.min} | max ${st.max} | media ${st.media.toFixed(1)}`);
  Object.keys(prof).forEach(pos => {
    const s2 = mm(prof[pos]);
    console.log(`    ${pos}: mediana ${s2.med} | min ${s2.min} | max ${s2.max} | media ${s2.media.toFixed(1)} por club`);
  });
  console.log('    referencia era (A1): plantilla real ~25, jugadores 10+ apps por demarcación');
  console.log('    DEF 7 / MED 7 / DEL 4 — los slots 4-4-2 con rotación ×1.5 piden 6/6/3.');
}

console.log('\n  saturación del encaje — rango por MEDIA del cedido visible en la');
console.log('  demarcación del destino (la tautología ya medida del proxy, ahora');
console.log('  verificada a nivel de la variable que ordenaría cualquier gramática):');
const todosVis = visP.concat(visS);
let nRango1 = 0, nRango12 = 0, sumaRango = 0, nCasos = 0;
const profsDestino = [];
todosVis.forEach(caso => {
  const r = rosterLigero(caso.pasoSig, caso.dst);
  if (!r) return;
  const entrada = { s: EV.shortName(caso.nombre), pos: caso.pos, med: Math.max(40, Math.min(99, caso.med)) };
  const grupo = r.filter(x => x.pos === caso.pos).sort((a, b) => b.med - a.med);
  const rango = 1 + grupo.filter(x => x.med > entrada.med).length;
  const prof = grupo.length + 1;
  nCasos++;
  sumaRango += rango;
  if (rango === 1) nRango1++;
  if (rango <= 2) nRango12++;
  profsDestino.push(prof);
  caso._rangoMed = rango;
  caso._prof = prof;
});
if (nCasos) {
  console.log(`    ${nCasos} cesiones visibles en los arcos: rango medio ${(sumaRango / nCasos).toFixed(2)} | rango 1º ${nRango1}/${nCasos} | rango ≤2 ${nRango12}/${nCasos}`);
  const mm = a => ({ min: Math.min(...a), max: Math.max(...a), med: a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] });
  const s2 = mm(profsDestino);
  console.log(`    profundidad de la demarcación en el destino: mediana ${s2.med} | min ${s2.min} | max ${s2.max}`);
  console.log('    lectura: si todo es rango 1-2, la variable determinista que ordena los');
  console.log('    minutos está horneada en la aceptación — el cedido es titular del espejo');
  console.log('    por construcción antes de jugar un solo partido.');
}

/* ==================================================================
   BLOQUE B2 — la única dinámica honesta del mundo ligero: el desplazamiento
   invernal. ¿Llega al destino en enero alguien de la misma demarcación con
   media mayor? (los movimientos se prederivan en el arranque de la
   temporada — información OCULTA para el usuario pero horneada, única
   incertidumbre real del mundo ligero)
   ================================================================== */
console.log('\n### BLOQUE B2 — desplazamiento invernal del cedido visible');
{
  /* dos lecturas: (a) la tasa BASE de llegadas invernales intra-liga por
     club-ventana y por demarcación, medida sobre TODAS las transiciones
     de los dos arcos — el techo estructural del canal, independiente del
     caso concreto; (b) el desplazamiento exacto de los cedidos visibles
     de los arcos. Ambas conservadoras: el instrumento no alimenta el
     digest internacional, así que la ventana es intra-liga pura y las
     externas (que en producción son el grueso del volumen) NO llegan —
     la tasa real sería algo mayor, pero el destino de una cesión honesta
     es el club débil y las llegadas externas se sesgan al fuerte. */
  let clubVentanas = 0, conLlegada = 0, totalLlegadas = 0;
  const porPosGrupo = { POR: [0, 0], DEF: [0, 0], MED: [0, 0], DEL: [0, 0] };
  [arcoP, arcoS].forEach((arc, ai) => {
    const userKey = ai === 0 ? USER1 : 'Q8682';
    arc.forEach(paso => {
      const clubs = clubsDelMundo(paso);
      if (clubs.length < 2) return;
      const moves = EVP.winterPass(clubs, paso.year, userKey, { competition: 'ESP-LL', country: 'España' }) || [];
      const liga = paso.comp.div === 1 ? paso.comp.primera : paso.comp.segunda;
      const dentro = moves.filter(m => liga.includes(m.to));
      clubVentanas += liga.length;
      totalLlegadas += dentro.length;
      const porClub = {};
      dentro.forEach(m => {
        porClub[m.to] = (porClub[m.to] || 0) + 1;
        if (porPosGrupo[m.pos]) porPosGrupo[m.pos][0]++;
      });
      conLlegada += Object.keys(porClub).length;
      liga.forEach(id => {
        const r = rosterLigero(paso, id) || [];
        ['POR', 'DEF', 'MED', 'DEL'].forEach(pos => {
          if (r.some(x => x.pos === pos)) porPosGrupo[pos][1]++;
        });
      });
    });
  });
  console.log('\n  tasa base intra-liga sobre ' + clubVentanas + ' club-ventanas de los arcos:');
  console.log(`    llegadas intra-liga totales ${totalLlegadas} | clubes con alguna llegada ${conLlegada}/${clubVentanas} (${(100 * conLlegada / Math.max(1, clubVentanas)).toFixed(0)}%)`);
  console.log(`    llegadas por demarcación: DEF ${porPosGrupo.DEF[0]} | MED ${porPosGrupo.MED[0]} | DEL ${porPosGrupo.DEL[0]} | POR ${porPosGrupo.POR[0]} — frente a ${porPosGrupo.DEF[1]} club-demarcaciones expuestas`);
  const expuestas = Math.max(1, porPosGrupo.DEF[1] + porPosGrupo.MED[1] + porPosGrupo.DEL[1]);
  const llegadasCampo = porPosGrupo.DEF[0] + porPosGrupo.MED[0] + porPosGrupo.DEL[0];
  console.log(`    tasa por club-demarcación-ventana: ${(100 * llegadasCampo / expuestas).toFixed(1)}% — y encima el desplazamiento`);
  console.log('    exige que la llegada supere en media al cedido, que es rango-1 por la');
  console.log('    aceptación (hueco medido en B1): la tasa de desplazamiento real es una');
  console.log('    fracción pequeña de ese ya pequeño techo.');

  let conVentana = 0, desplazados = 0, llegadasMismaPos = 0;
  const detalles = [];
  todosVis.forEach(caso => {
    const paso = caso.pasoSig;
    const clubs = clubsDelMundo(paso);
    if (clubs.length < 2) return;
    const moves = EVP.winterPass(clubs, paso.year, USER1, { competition: 'ESP-LL', country: 'España' }) || [];
    conVentana++;
    const llegadas = moves.filter(m => m.to === caso.dst && m.pos === caso.pos);
    if (llegadas.length) llegadasMismaPos++;
    const fuerte = llegadas.filter(m => (m.med || 0) >= caso.med);
    if (fuerte.length) {
      desplazados++;
      detalles.push(`      ${String(caso.nombre).slice(0, 20)} ${caso.pos} med ${caso.med} → ${caso.dst}: llega ${fuerte.map(m => m.short + ' (' + m.med + ')').join(', ')}`);
    }
  });
  console.log(`\n  los casos concretos: ${todosVis.length} cesiones visibles, ventana computada en ${conVentana}:`);
  console.log(`    llegada invernal de la misma demarcación al destino: ${llegadasMismaPos} casos`);
  console.log(`    DESPLAZAMIENTO (llegada con med ≥ la del cedido): ${desplazados} casos (${(100 * desplazados / Math.max(1, conVentana)).toFixed(0)}%)`);
  detalles.slice(0, 6).forEach(d => console.log(d));
  console.log('    lectura: es la ÚNICA vía causal mid-season del mundo ligero — si su');
  console.log('    frecuencia es marginal, no sostiene una señal; y ni siquiera es ruido');
  console.log('    ontológico: los movimientos se prederivan en el arranque, son');
  console.log('    información horneada que el usuario no ve — textura, no incertidumbre.');
}

/* ==================================================================
   BLOQUE C — Monte Carlo de las gramáticas candidatas de alineación
   ================================================================== */
console.log('\n' + '='.repeat(76));
console.log('### BLOQUE C — las gramáticas candidatas contra las dianas de la era');
console.log('    Monte Carlo de la temporada entera, round-robin con la gramática');
console.log('    exacta de league.js. N=300 temporadas por configuración.');

/* resolución de once por gramática. roster: [{s,pos,med}]. Devuelve los
   que juegan (XI). El sistema es el 4-4-2 de la casa, slots 1-4-4-2. */
function onceG0(roster) {
  /* determinista: los mejores por media — el espejo de hoy */
  const xi = [];
  Object.keys(SLOTS).forEach(pos => {
    const grupo = roster.filter(p => p.pos === pos).sort((a, b) => b.med - a.med);
    for (let i = 0; i < SLOTS[pos] && i < grupo.length; i++) xi.push(grupo[i]);
  });
  return xi;
}
function onceG1(roster, u, rng) {
  /* mejor-once con disponibilidad iid: cada jugador está disponible con
     probabilidad (1-u) cada jornada (lesión/rotación/sanción agregadas) */
  const xi = [];
  Object.keys(SLOTS).forEach(pos => {
    const grupo = roster.filter(p => p.pos === pos).sort((a, b) => b.med - a.med);
    const disp = grupo.filter(() => rng() >= u);
    for (let i = 0; i < SLOTS[pos] && i < disp.length; i++) xi.push(disp[i]);
  });
  return xi;
}
function onceG2(roster, k, rng) {
  /* lotería ponderada por med^k dentro de la demarcación, sin reemplazo —
     rotación pura por calidad relativa */
  const xi = [];
  Object.keys(SLOTS).forEach(pos => {
    const grupo = roster.filter(p => p.pos === pos).slice();
    for (let sl = 0; sl < SLOTS[pos] && grupo.length; sl++) {
      const pesos = grupo.map(p => Math.pow(Math.max(1, p.med - 39), k));
      const tot = pesos.reduce((a, b) => a + b, 0);
      let x = rng() * tot, idx = 0;
      for (; idx < pesos.length - 1; idx++) { x -= pesos[idx]; if (x <= 0) break; }
      xi.push(grupo[idx]);
      grupo.splice(idx, 1);
    }
  });
  return xi;
}

/* simulación de una temporada completa con minutos. Devuelve:
   apps {club|short -> pj}, goles {club|short -> g}, pstats-shaped */
function simTemporadaMinutos(equipos, rosters, fuerzas, onceFn, rng) {
  const apps = {}, goles = {};
  const tickets = {};
  equipos.forEach(id => { tickets[id] = poolTickets(rosters[id]); });
  const nota = (club, p, campo) => {
    const k = club + '|' + p.s;
    if (campo === 'pj') apps[k] = (apps[k] || 0) + 1;
    else goles[k] = (goles[k] || 0) + 1;
  };
  equipos.forEach((h, i) => {
    equipos.forEach((a, j) => {
      if (i === j) return;
      const m = simLigero(fuerzas[h], fuerzas[a]);
      const xiH = onceFn(rosters[h], rng);
      const xiA = onceFn(rosters[a], rng);
      xiH.forEach(p => nota(h, p, 'pj'));
      xiA.forEach(p => nota(a, p, 'pj'));
      /* los goles siguen la lotería de plantilla entera de la casa en este
         bloque (el condicionado al once es la medición del bloque D) */
      for (let g = 0; g < m.hg; g++) {
        const pool = tickets[h];
        const s = pool[Math.floor(rng() * pool.length)];
        goles[h + '|' + s] = (goles[h + '|' + s] || 0) + 1;
      }
      for (let g = 0; g < m.ag; g++) {
        const pool = tickets[a];
        const s = pool[Math.floor(rng() * pool.length)];
        goles[a + '|' + s] = (goles[a + '|' + s] || 0) + 1;
      }
    });
  });
  return { apps, goles };
}

/* la liga de medición: la temporada T+3 del arco de Primera (composición
   asentada, 20 clubes ligeros) */
const pasoC = arcoP[2];
const ligaC = (pasoC.comp.div === 1 ? pasoC.comp.primera : pasoC.comp.segunda).slice();
const rostersC = {}, fuerzasC = {};
ligaC.forEach(id => {
  const r = rosterLigero(pasoC, id) || [];
  rostersC[id] = r;
  fuerzasC[id] = EVP.strengthOfSquad(r);
});
const equiposC = ligaC.filter(id => (rostersC[id] || []).length >= 11);
console.log(`\n  liga de medición: ${equiposC.length} clubes ligeros, temporada T+3 del arco Primera`);

/* rng con semilla para reproducibilidad del instrumento (mulberry32) */
function rngSeed(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function evaluarGramatica(nombre, onceFn, N) {
  const J = (equiposC.length - 1) * 2;
  /* acumuladores por jugador: identidad club|short -> {pos, med, rangoMed} */
  const ficha = {};
  equiposC.forEach(id => {
    rostersC[id].forEach(p => {
      const grupo = rostersC[id].filter(x => x.pos === p.pos).sort((a, b) => b.med - a.med);
      ficha[id + '|' + p.s] = { pos: p.pos, med: p.med, rangoMed: grupo.findIndex(x => x === p) + 1, club: id, s: p.s };
    });
  });
  const appsAcum = {};   // clave -> [pj por temporada]
  const t0 = Date.now();
  for (let rep = 0; rep < N; rep++) {
    const rng = rngSeed(1234 + rep * 77);
    const r = simTemporadaMinutos(equiposC, rostersC, fuerzasC, onceFn, rng);
    Object.keys(ficha).forEach(k => {
      (appsAcum[k] = appsAcum[k] || []).push(r.apps[k] || 0);
    });
  }
  const ms = (Date.now() - t0) / N;
  /* curva por rango de media en la demarcación */
  console.log(`\n  ${nombre} — ${(ms).toFixed(1)} ms/temporada (${equiposC.length} clubes):`);
  console.log('    curva de partidos por RANGO DE MEDIA (mediana sobre ' + N + ' temps; era ex-post entre paréntesis):');
  const eraRef = {
    POR: [29, 8, 3], DEF: [31, 28, 25.5, 23, 20, 17], MED: [33.3, 30.7, 28.1, 25.5, 23, 20], DEL: [33, 29, 23.4, 16, 10, 5],
  };
  ['DEF', 'MED', 'DEL', 'POR'].forEach(pos => {
    const slotsP = SLOTS[pos];
    for (let r = 1; r <= Math.min(6, slotsP + 2); r++) {
      const vals = [];
      Object.keys(appsAcum).forEach(k => {
        const f = ficha[k];
        if (f.pos === pos && f.rangoMed === r) vals.push({ pj: appsAcum[k], f });
      });
      if (!vals.length) continue;
      /* mediana de las medianas por jugador */
      const medsJug = vals.map(v => v.pj.slice().sort((a, b) => a - b)[Math.floor(v.pj.length / 2)]);
      medsJug.sort((a, b) => a - b);
      const med = medsJug[Math.floor(medsJug.length / 2)];
      const p10 = medsJug[Math.floor(medsJug.length * 0.1)];
      const p90 = medsJug[Math.floor(medsJug.length * 0.9)];
      const era = (eraRef[pos] || [])[r - 1];
      console.log(`      ${pos} rango-med ${r}º: mediana ${med} | p10 ${p10} | p90 ${p90}${era != null ? '  (era ' + era + ')' : ''}`);
    }
  });
  /* anchura de uso: jugadores con 1+ y 10+ por club por temporada */
  let uso1 = 0, uso10 = 0, nClubTemp = 0;
  const appsPorClubTemp = {};
  for (let rep = 0; rep < Math.min(N, 60); rep++) {
    const rng = rngSeed(1234 + rep * 77);
    const r = simTemporadaMinutos(equiposC, rostersC, fuerzasC, onceFn, rng);
    equiposC.forEach(id => {
      const ks = Object.keys(r.apps).filter(k => k.startsWith(id + '|'));
      const con1 = ks.filter(k => r.apps[k] >= 1).length;
      const con10 = ks.filter(k => r.apps[k] >= 10).length;
      uso1 += con1; uso10 += con10; nClubTemp++;
    });
  }
  console.log(`    uso de plantilla por club-temporada: ${(uso1 / nClubTemp).toFixed(1)} con 1+ (era ~22) | ${(uso10 / nClubTemp).toFixed(1)} con 10+`);
  return { appsAcum, ficha, ms };
}

/* G0 — el control degenerado */
console.log('\n  --- G0: el espejo determinista de hoy (control de degeneración) ---');
const g0 = evaluarGramatica('G0 determinista', (roster) => onceG0(roster), 60);

/* G1 — barrido del ruido de disponibilidad */
console.log('\n  --- G1: mejor-once + disponibilidad iid (barrido de u) ---');
const g1s = {};
[0.05, 0.10, 0.15, 0.20].forEach(u => {
  g1s[u] = evaluarGramatica('G1 u=' + u, (roster, rng) => onceG1(roster, u, rng), 200);
});

/* G2 — barrido de la lotería ponderada */
console.log('\n  --- G2: lotería ponderada por media (barrido de k) ---');
const g2s = {};
[2, 4, 8].forEach(k => {
  g2s[k] = evaluarGramatica('G2 k=' + k, (roster, rng) => onceG2(roster, k, rng), 200);
});

/* ==================================================================
   C-ASESINA — los minutos del cedido visible bajo la gramática mejor
   calibrada y el ajuste que implicarían contra la banda del hash
   ================================================================== */
console.log('\n' + '='.repeat(76));
console.log('### C-ASESINA — los minutos del cedido visible: ¿qué señal compraría?');

/* la gramática de referencia: G1 con u calibrada al techo del titular de
   la era (rango-1 mediano ~33/38 = disponibilidad 0.87 → u≈0.13; el
   barrido lo acota). Se evalúan las dos vecinas para robustez. */
function minutosCedido(caso, onceFn, semilla, N) {
  const paso = caso.pasoSig;
  const liga = paso.comp.div === 1 ? paso.comp.primera : paso.comp.segunda;
  const rosters = {}, fuerzas = {};
  let ok = true;
  liga.forEach(id => {
    const r = rosterLigero(paso, id);
    if (!r || r.length < 11) { ok = false; return; }
    rosters[id] = r.map(x => ({ ...x }));
    fuerzas[id] = EVP.strengthOfSquad(r);
  });
  if (!ok || !rosters[caso.dst]) return null;
  const entrada = { s: EV.shortName(caso.nombre), pos: caso.pos, med: Math.max(40, Math.min(99, caso.med)) };
  rosters[caso.dst].push(entrada);
  const equipos = liga.filter(id => rosters[id]);
  const J = (equipos.length - 1) * 2;
  const clave = caso.dst + '|' + entrada.s;
  const pjs = [];
  for (let rep = 0; rep < N; rep++) {
    const rng = rngSeed(semilla + rep * 131);
    const r = simTemporadaMinutos(equipos, rosters, fuerzas, onceFn, rng);
    pjs.push(r.apps[clave] || 0);
  }
  pjs.sort((a, b) => a - b);
  const med = pjs[Math.floor(pjs.length / 2)];
  const share = pjs.map(x => x / J);
  /* la escalera EXACTA de userAdjustments para jóvenes:
     share ≥0.55 → +1 | 0.30-0.55 → 0 | 0.10-0.30 → −1 | <0.10 → −2 */
  const esc = { '+1': 0, '0': 0, '-1': 0, '-2': 0 };
  share.forEach(sh => {
    if (sh >= 0.55) esc['+1']++;
    else if (sh >= 0.30) esc['0']++;
    else if (sh >= 0.10) esc['-1']++;
    else esc['-2']++;
  });
  return {
    J, med, p10: pjs[Math.floor(pjs.length * 0.1)], p90: pjs[Math.floor(pjs.length * 0.9)],
    min: pjs[0], max: pjs[pjs.length - 1], esc, N,
    rangoMed: caso._rangoMed, prof: caso._prof,
  };
}

const casosMedibles = todosVis.filter(c => c._rangoMed != null).slice(0, 6);
if (!casosMedibles.length) console.log('  (sin casos visibles — la medición lo dirá todo)');
const escTotal = { '+1': 0, '0': 0, '-1': 0, '-2': 0 };
let nTotal = 0;
casosMedibles.forEach((caso, i) => {
  const r = minutosCedido(caso, (roster, r2) => onceG1(roster, 0.13, r2), 555, 400);
  if (!r) return;
  console.log(`\n  caso ${i + 1}: ${String(caso.nombre).slice(0, 24)} ${caso.pos} med ${caso.med} → ${caso.dst} (rango-med ${r.rangoMed}º, prof ${r.prof})`);
  console.log(`    minutos G1 u=0.13 (N=400, ${r.J} jornadas): mediana ${r.med} | p10 ${r.p10} | p90 ${r.p90} | min ${r.min} | max ${r.max}`);
  console.log(`    ajuste que implicaría la escalera de minutos: +1 ${(100 * r.esc['+1'] / r.N).toFixed(0)}% | 0 ${(100 * r.esc['0'] / r.N).toFixed(0)}% | −1 ${(100 * r.esc['-1'] / r.N).toFixed(0)}% | −2 ${(100 * r.esc['-2'] / r.N).toFixed(0)}%`);
  /* robustez con la gramática que SÍ reproduce la forma de la era: la
     lotería ponderada G2 — el hueco de media del rango-1 aceptado es
     grande por construcción, así que la predicción honesta es que sale
     AÚN más apretado; se mide, no se presume */
  [4, 8].forEach(k => {
    const r2 = minutosCedido(caso, (roster, r3) => onceG2(roster, k, r3), 777 + k, 400);
    if (!r2) return;
    console.log(`    robustez G2 k=${k}: mediana ${r2.med} | p10 ${r2.p10} | p90 ${r2.p90} | ajuste +1 ${(100 * r2.esc['+1'] / r2.N).toFixed(0)}% | 0 ${(100 * r2.esc['0'] / r2.N).toFixed(0)}% | −1 ${(100 * r2.esc['-1'] / r2.N).toFixed(0)}%`);
  });
  Object.keys(escTotal).forEach(k => { escTotal[k] += r.esc[k]; });
  nTotal += r.N;
});
if (nTotal) {
  console.log('\n  RESUMEN C-ASESINA — la distribución marginal que comprarían los minutos');
  console.log('  del espejo contra la banda calibrada del hash loanfx:');
  console.log(`    minutos espejo: +1 ${(100 * escTotal['+1'] / nTotal).toFixed(1)}% | 0 ${(100 * escTotal['0'] / nTotal).toFixed(1)}% | −1 ${(100 * escTotal['-1'] / nTotal).toFixed(1)}% | −2 ${(100 * escTotal['-2'] / nTotal).toFixed(1)}%`);
  console.log('    hash loanfx:    +1 30.0% | 0 50.0% | −1 20.0% | −2 nunca  (la banda de la era)');
  console.log('    referencia era CONDICIONAL al encaje (rango 1-2 ex-post): mediana 28-33,');
  console.log('    0% bajo 10 partidos — el espejo reproduciría ESA estrechez, no la marginal');
  console.log('    real (mediana 19, 26% bajo 10) porque la aceptación hornea el encaje.');
  console.log('    lectura: si +1 se acerca al 100%, los minutos comprarían una señal PEOR');
  console.log('    que el hash — constante, sin la dispersión honesta de la realidad.');
}

/* C-contrafactual — qué aceptación necesitaría la marginal real */
console.log('\n  C-contrafactual — la mezcla de rangos ex-post de la era (A2):');
console.log('    rango 1º 14% | 2º 12% | 3º 13% | 4º 12% | 5º 10% | 6º+ 38%');
console.log('    para que los minutos del espejo reprodujeran la marginal real, la');
console.log('    aceptación tendría que mandar al ~48% de los cedidos a destinos donde');
console.log('    son rango 5º+ POR MEDIA — es decir, a no jugar. Ningún club cede a');
console.log('    su perla para que no juegue y ningún destino la acepta para eso: la');
console.log('    incertidumbre de encaje de la realidad NO es reproducible en un mundo');
console.log('    donde la media es verdad fija y visible para los dos clubes.');

/* ==================================================================
   BLOQUE D — el coste en cascada de la coherencia goles-minutos
   ================================================================== */
console.log('\n' + '='.repeat(76));
console.log('### BLOQUE D — la cascada: goles condicionados al once vs lotería de hoy');
{
  /* temporada simulada UNA vez con minutos; los goles se atribuyen por las
     dos vías en paralelo sobre los MISMOS partidos (medición emparejada):
     (a) lotería de plantilla entera — la gramática viva de hoy;
     (b) lotería restringida al once que jugó el partido — la única
         coherente con minutos visibles. Después el digest real de la casa
         sobre cada una: cuántos ajustes cambian de banda. */
  const N = 200;
  let cambios = 0, totalEntradas = 0;
  const histA = {}, histB = {};
  let sumaTopA = 0, sumaTopB = 0, sumaG0A = 0, sumaG0B = 0, nJug = 0;
  const t0 = Date.now();
  for (let rep = 0; rep < N; rep++) {
    const rng = rngSeed(9100 + rep * 31);
    /* simulación emparejada: mismos resultados, las dos atribuciones */
    const golesA = {}, golesB = {};
    const tickets = {};
    equiposC.forEach(id => { tickets[id] = poolTickets(rostersC[id]); });
    equiposC.forEach((h, i) => {
      equiposC.forEach((a, j) => {
        if (i === j) return;
        const m = simLigero(fuerzasC[h], fuerzasC[a]);
        const xiH = onceG1(rostersC[h], 0.13, rng).map(p => p.s);
        const xiA = onceG1(rostersC[a], 0.13, rng).map(p => p.s);
        const atribuye = (club, n, xi) => {
          for (let g = 0; g < n; g++) {
            const pool = tickets[club];
            const s = pool[Math.floor(rng() * pool.length)];
            golesA[club + '|' + s] = (golesA[club + '|' + s] || 0) + 1;
            if (xi.length) {
              /* dentro del once, mismo peso posición×media restringido */
              const sub = rostersC[club].filter(p => xi.includes(p.s));
              const poolX = poolTickets(sub.length ? sub : rostersC[club]);
              const sx = poolX[Math.floor(rng() * poolX.length)];
              golesB[club + '|' + sx] = (golesB[club + '|' + sx] || 0) + 1;
            }
          }
        };
        atribuye(h, m.hg, xiH);
        atribuye(a, m.ag, xiA);
      });
    });
    /* digest real de la casa sobre cada atribución */
    const pstatsA = {}, pstatsB = {};
    Object.entries(golesA).forEach(([k, g]) => { pstatsA[k] = { g }; });
    Object.entries(golesB).forEach(([k, g]) => { pstatsB[k] = { g }; });
    const lp = {};
    equiposC.forEach(id => { lp[id] = rostersC[id]; });
    const dA = EVP.rivalDigest({ teams: equiposC, leaguePlayers: lp, pstats: pstatsA, userTeam: '__nadie__', userSquad: [] });
    const dB = EVP.rivalDigest({ teams: equiposC, leaguePlayers: lp, pstats: pstatsB, userTeam: '__nadie__', userSquad: [] });
    const claves = new Set(Object.keys(dA).concat(Object.keys(dB)));
    claves.forEach(k => {
      totalEntradas++;
      const a = dA[k] || 0, b = dB[k] || 0;
      histA[a] = (histA[a] || 0) + 1;
      histB[b] = (histB[b] || 0) + 1;
      if (a !== b) cambios++;
    });
    /* deformación de la carrera Pichichi */
    const valsA = Object.values(golesA).sort((x, y) => y - x);
    const valsB = Object.values(golesB).sort((x, y) => y - x);
    sumaTopA += valsA[0] || 0; sumaTopB += valsB[0] || 0;
    /* jugadores distintos con gol */
    sumaG0A += Object.keys(golesA).length;
    sumaG0B += Object.keys(golesB).length;
    nJug++;
  }
  const ms = (Date.now() - t0) / N;
  console.log(`\n  medición emparejada N=${N} temporadas (${ms.toFixed(1)} ms/temp con once+doble atribución):`);
  console.log(`    ajustes digest que CAMBIAN de banda al condicionar los goles al once:`);
  console.log(`    ${cambios}/${totalEntradas} entradas (${(100 * cambios / Math.max(1, totalEntradas)).toFixed(1)}%)`);
  const ph = h => ['-1', '0', '1', '2'].map(k => `${k}: ${(100 * (h[k] || 0) / Math.max(1, totalEntradas)).toFixed(1)}%`).join(' | ');
  console.log(`    marginal digest hoy (lotería plantilla):   ${ph(histA)}`);
  console.log(`    marginal digest condicionada (once):      ${ph(histB)}`);
  console.log(`    Pichichi — goles del máximo goleador: hoy ${(sumaTopA / nJug).toFixed(1)} | once ${(sumaTopB / nJug).toFixed(1)}`);
  console.log(`    goleadores distintos por temporada: hoy ${(sumaG0A / nJug).toFixed(0)} | once ${(sumaG0B / nJug).toFixed(0)}`);
  console.log('    lectura de coste: el digest es autoadaptativo por cuantiles — parte del');
  console.log('    corrimiento se absorbe solo — pero los mínimos absolutos muerden distinto');
  console.log('    y cada entrada que cambia de banda es recalibración + oráculos de la');
  console.log('    batería a rehacer. El coste de persistencia es menor: pj cabe en las');
  console.log('    entradas de pstats sin forma nueva (~400 claves club|short por temporada).');
}

console.log('\nFIN MEDICIÓN — las magnitudes alimentan el veredicto en');
console.log('docs/ENTRE-TEMPORADAS.md ANTES de proponer nada.');
