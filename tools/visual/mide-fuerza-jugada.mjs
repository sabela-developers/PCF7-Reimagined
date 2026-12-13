/* mide-fuerza-jugada.mjs — INSTRUMENTO DE MEDICIÓN de la deuda del tronco
   mundo-vivo «la fuerza de partido de la división JUGADA no evoluciona»
   (documentada como no-v1 en el diseño del slice 18, §6 y §8 de
   docs/ENTRE-TEMPORADAS.md): en league.js la fuerza de partido de los
   rivales es TEAM[id].strength + rand(-2,2), donde TEAM se construye en el
   arranque desde la fuerza estática del descriptor de semilla — y esa foto
   no cambia jamás aunque el mundo diverja. Un club que ficha cracks en el
   mercado interior y cuya plantilla viva sube de 60 a 70 sigue midiendo 60
   en los partidos que el usuario SÍ juega; un grande desplumado sigue
   midiendo 78. La división NO observada ya usa la fuerza viva desde el
   slice 18; la observada sigue congelada. NO es un smoke ni toca el juego:
   es la sonda que alimenta el diseño cerrado, siguiendo el protocolo del
   tronco (medición con instrumento versionado → diseño cerrado documentado
   → implementación solo si la evidencia lo sostiene).

   Bloques en una sola corrida:
   · A — la divergencia: cuánto difiere la fuerza viva de la estática en la
     cadena compuesta del mundo real (evolveStep con digests intl reales,
     mercado interior, cesiones y ventanas de invierno — la cadena fiel del
     juego) en los horizontes T+1/3/5/10. Distribución del delta por club,
     ejemplos con nombre, y el hueco instantáneo del club sintético
     ascendido (descriptor ~47 vs la plantilla generada que mide 52 — el
     suelo de strengthOfSquad).
   · B — el efecto en el balance de la liga jugada: Monte Carlo de la tabla
     de Primera (composición semilla, 20 clubes) con la gramática EXACTA
     del modelo de partido del motor — misma serie de semillas en los dos
     brazos, control estático contra vivo — en T+1, T+5 y T+10. El usuario
     es una lente de fuerza CONSTANTE en ambos brazos (su fuerza en partido
     ya es viva por userStrength() — es idéntica en los dos mundos y se
     cancela de la comparación). Métricas: desplazamiento de posición
     esperada, P(descenso) y P(campeón) por club y brazo, puntos esperados
     de la lente y su P(descenso) — «¿cambia quién baja? ¿cuánto?».
   · C — la ventana de invierno: cuánto se mueve la fuerza viva de un club
     en UNA ventana de enero real (winterPass con digest intl real sobre el
     mundo compuesto del arranque, medición por club antes/después). Es la
     medición de la textura intra-temporada: la fuerza congelada del
     arranque tampoco se entera de que vendiste a tu crack en enero.
   · D — robustez de era: la distribución de la divergencia a T+1/T+5 en
     las semillas 2010/11 y 2024/25 — ¿es estructural o de la era casa?

   Uso: node tools/visual/mide-fuerza-jugada.mjs */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/* ---------- preparación node ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;

const pc = (v, d = 1) => (100 * v).toFixed(d) + '%';
const f1 = v => (v >= 0 ? '+' : '') + v.toFixed(1);

/* Digests internacionales reales por año de inicio — el input exacto que
   packboot descarga en fetchIntlRange, aquí leído de disco (determinista,
   es dato congelado del pipeline offline). */
function cargaIntl(yearA, yearB) {
  const out = {};
  for (let y = yearA; y <= yearB; y++) {
    const key = y + '-' + String(y + 1).slice(-2);
    try {
      out[y] = JSON.parse(readFileSync('public/data/intl/' + key + '.json', 'utf8'));
    } catch (e) { /* año sin digest: degrada a intra-liga, como en el juego */ }
  }
  return out;
}

/* La cadena fiel del mundo compuesto: n pasos de evolveStep con el
   contexto completo del juego (pool, unicidad, cesiones derivables,
   winterSeen derivable y los digests intl reales por año). Devuelve los
   mundos de cada arranque (índice = pasos dados) y las fuerzas vivas por
   club y paso. El usuario va en cuarentena de mercado como en el juego —
   su plantilla no alimenta la medición (es la lente constante). */
function cadenaMundo(seedPack, userKey, y0, pasos) {
  const mundo0 = JSON.parse(JSON.stringify(seedPack));
  const pool = EVP.namePoolOf(mundo0);
  const ctx = {
    pool, taken: new Set(pool.realNames),
    loans: new Map(), winterSeen: new Set(),
    intlByYear: cargaIntl(y0, y0 + pasos),
  };
  const mundos = [mundo0];
  const fuerzas = {};   // id -> { pasos -> fuerza }
  const anota = (id, k, str) => { (fuerzas[id] = fuerzas[id] || {})[k] = str; };
  const keyOf = c => c.club_qid || c.club_wikipedia_title;
  mundo0.clubs.forEach(c => anota(keyOf(c), 0, EVP.strengthOfSquad(c.squad)));
  let mundo = mundo0;
  for (let k = 1; k <= pasos; k++) {
    const step = EVP.evolveStep(mundo, y0 + k, userKey, new Set(), ctx);
    mundo = step.pack;
    mundos.push(mundo);
    mundo.clubs.forEach(c => anota(keyOf(c), k, EVP.strengthOfSquad(c.squad)));
  }
  return { mundos, fuerzas };
}

/* Cadena paralela de plantillas sintéticas de Segunda (memoria syn del
   juego): se generan al entrar en la liga y envejecen un paso por verano.
   Aquí se generan en T0 para medir el hueco instantáneo de la plantilla
   generada contra el descriptor que la parió. */
function cadenaSyn(seedPack, pasos) {
  const mundo0 = JSON.parse(JSON.stringify(seedPack));
  const pool = EVP.namePoolOf(mundo0);
  const taken = new Set(pool.realNames);
  const syn = {};
  (seedPack.segunda || []).forEach(s => {
    syn[s.id] = EVP.genSyntheticSquad(s.id, s.strength || 45, pool, taken);
  });
  const fuerzas = {};
  const anotaAll = k => Object.keys(syn).forEach(id => {
    (fuerzas[id] = fuerzas[id] || {})[k] = EVP.strengthOfSquad(syn[id]);
  });
  anotaAll(0);
  for (let k = 1; k <= pasos; k++) {
    EVP.evolveSynSquads(syn, pool, taken);
    anotaAll(k);
  }
  return fuerzas;
}

function distribucion(deltas) {
  const abs = deltas.map(Math.abs).sort((a, b) => a - b);
  const n = abs.length;
  if (!n) return null;
  const q = p => abs[Math.min(n - 1, Math.floor(p * n))];
  return {
    n,
    media: abs.reduce((a, b) => a + b, 0) / n,
    p50: q(0.5), p90: q(0.9), max: abs[n - 1],
    ge2: deltas.filter(d => Math.abs(d) >= 2).length,
    ge4: deltas.filter(d => Math.abs(d) >= 4).length,
    ge8: deltas.filter(d => Math.abs(d) >= 8).length,
  };
}
function imprimeDist(etiqueta, deltas) {
  const d = distribucion(deltas);
  if (!d) { console.log('  ' + etiqueta + ': sin datos'); return; }
  console.log('  ' + etiqueta + ': media|d| ' + d.media.toFixed(1)
    + ' · p50 ' + d.p50 + ' · p90 ' + d.p90 + ' · máx ' + d.max
    + ' · |d|>=2: ' + d.ge2 + '/' + d.n + ' · >=4: ' + d.ge4 + ' · >=8: ' + d.ge8);
}

/* Una temporada completa de la liga con la gramática EXACTA del modelo de
   partido del motor (la misma de simDivisionTable, verificada línea a
   línea contra league.js en el slice 18) exponiendo puntos: ruido ±2 por
   equipo y partido, ratio al cubo, ventaja de campo 1.1/0.92, Poisson
   acotado [0.15,4], tabla por pts/gd/gf/alfabeto. Devuelve la tabla
   ordenada y los puntos por id. */
function simSeason(ids, strOf, seedStr) {
  const rng = EVP.rngStream(seedStr);
  const orden = ids.slice().sort();
  const pts = {}, gf = {}, gc = {};
  orden.forEach(id => { pts[id] = 0; gf[id] = 0; gc[id] = 0; });
  const equipos = orden.slice();
  const poisson = lambda => {
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k++; p *= rng(); } while (p > L);
    return k - 1;
  };
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (let r = 0; r < equipos.length - 1; r++) {
      for (let i = 0; i < equipos.length / 2; i++) {
        const a = equipos[i], b = equipos[equipos.length - 1 - i];
        const localPrimera = (r % 2 === 0) ? (i % 2 === 0) : (i % 2 === 1);
        const par = localPrimera ? [a, b] : [b, a];
        const h = vuelta === 0 ? par[0] : par[1];
        const aw = vuelta === 0 ? par[1] : par[0];
        const sh = (strOf(h) || 50) + (rng() * 4 - 2);
        const sa = (strOf(aw) || 50) + (rng() * 4 - 2);
        const rr = sh / sa;
        const lh = Math.max(0.15, Math.min(4, 1.3 * Math.pow(rr, 3) * 1.1));
        const la = Math.max(0.15, Math.min(4, 1.2 * Math.pow(1 / rr, 3) * 0.92));
        const hg = poisson(lh), ag = poisson(la);
        gf[h] += hg; gc[h] += ag; gf[aw] += ag; gc[aw] += hg;
        if (hg > ag) pts[h] += 3; else if (hg < ag) pts[aw] += 3; else { pts[h]++; pts[aw]++; }
      }
      equipos.splice(1, 0, equipos.pop());
    }
  }
  const tabla = orden.slice().sort((x, y) =>
    (pts[y] - pts[x]) || ((gf[y] - gc[y]) - (gf[x] - gc[x])) || (gf[y] - gf[x]) || String(x).localeCompare(String(y)));
  return { tabla, pts };
}

/* Monte Carlo de la tabla jugada, brazos control/vivo con la misma serie
   de semillas. Métricas por club: posición y puntos esperados en cada
   brazo, P(descenso) y P(campeón) en cada brazo; globales: desplazamiento
   medio de posición, acuerdo de campeón y de bolsa de descenso. */
function mcTabla(ids, strControl, strViva, nrep, lenteId) {
  const ac = {};
  ids.forEach(id => {
    ac[id] = { posC: 0, posV: 0, ptsC: 0, ptsV: 0, downC: 0, downV: 0, champC: 0, champV: 0 };
  });
  let campeonDistinto = 0, bolsaDistinta = 0;
  for (let rep = 0; rep < nrep; rep++) {
    const semilla = 'mc|' + rep;
    const rC = simSeason(ids, strControl, semilla);
    const rV = simSeason(ids, strViva, semilla);
    const downC = rC.tabla.slice(-3), downV = rV.tabla.slice(-3);
    ids.forEach(id => {
      const st = ac[id];
      const ixC = rC.tabla.indexOf(id), ixV = rV.tabla.indexOf(id);
      st.posC += ixC + 1; st.posV += ixV + 1;
      st.ptsC += rC.pts[id]; st.ptsV += rV.pts[id];
      if (downC.includes(id)) st.downC++;
      if (downV.includes(id)) st.downV++;
      if (rC.tabla[0] === id) st.champC++;
      if (rV.tabla[0] === id) st.champV++;
    });
    if (rC.tabla[0] !== rV.tabla[0]) campeonDistinto++;
    if (downC.slice().sort().join('|') !== downV.slice().sort().join('|')) bolsaDistinta++;
  }
  ids.forEach(id => {
    const st = ac[id];
    Object.keys(st).forEach(k => { st[k] /= nrep; });
  });
  return { porClub: ac, campeonDistinto: campeonDistinto / nrep, bolsaDistinta: bolsaDistinta / nrep };
}

/* ===================================================================== */
console.log('='.repeat(76));
console.log('MIDE-FUERZA-JUGADA — la fuerza de partido de la división JUGADA');
console.log('='.repeat(76));
console.log();

const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const wr = require('../../public/data/world.json');
const lgEntry = wr.leagues.find(l => l.pack === 'ESP-LL-2000-01');
const USER = 'Q8682';   // Real Madrid — cuarentena de mercado, como en el juego
const Y0 = 2000;
const PASOS = 10;
const NREP = 1500;

const nombreDe = {};
(lgEntry.teams || []).forEach(t => { nombreDe[t.id] = t.name; });
(seed.segunda || []).forEach(s => { nombreDe[s.id] = s.name; });
const descStr = {};
(lgEntry.teams || []).forEach(t => { descStr[t.id] = t.strength; });
(seed.segunda || []).forEach(s => { descStr[s.id] = s.strength; });

console.log('componiendo la cadena fiel del mundo (' + PASOS + ' pasos, digests intl reales)…');
const t0 = Date.now();
const cadena = cadenaMundo(seed, USER, Y0, PASOS);
const synFuerzas = cadenaSyn(seed, PASOS);
console.log('  (' + ((Date.now() - t0) / 1000).toFixed(1) + 's)');
console.log();

/* =====================================================================
   BLOQUE A — la divergencia: fuerza viva vs estática de semilla
   ===================================================================== */
console.log('='.repeat(76));
console.log('BLOQUE A — divergencia de la fuerza viva contra la foto de semilla');
console.log('='.repeat(76));
console.log('(rivales reales de la Primera semilla; el ruido de partido del motor');
console.log(' es ±2 por equipo — la escala de referencia de la honestidad)');
const idsPrimera = (lgEntry.teams || []).map(t => t.id);
/* control T0: exactitud de la medida viva en el arranque (slice 11) */
const deltas0 = idsPrimera.filter(id => id !== USER)
  .map(id => (cadena.fuerzas[id] || {})[0] - descStr[id]);
console.log('  control T0 (debe ser exacto): ' + (deltas0.every(d => d === 0) ? 'exacto en los 19' : 'OJO NO EXACTO: ' + JSON.stringify(deltas0)));
[1, 3, 5, 10].forEach(k => {
  const deltas = idsPrimera.filter(id => id !== USER)
    .map(id => ((cadena.fuerzas[id] || {})[k] != null ? cadena.fuerzas[id][k] : descStr[id]) - descStr[id]);
  imprimeDist('T+' + k + ' (arranque de la ' + (Y0 + k) + '/' + (Y0 + k + 1) + ')', deltas);
});
console.log();
console.log('  ejemplos con nombre (estática -> viva en T+1/3/5/10 con delta):');
const ejemplos = idsPrimera.filter(id => id !== USER)
  .slice()
  .sort((a, b) => Math.abs(((cadena.fuerzas[b] || {})[10] || 0) - descStr[b]) - Math.abs(((cadena.fuerzas[a] || {})[10] || 0) - descStr[a]))
  .slice(0, 6);
ejemplos.forEach(id => {
  const f = cadena.fuerzas[id] || {};
  console.log('  ' + (nombreDe[id] || id) + ': ' + descStr[id] + ' -> '
    + [1, 3, 5, 10].map(k => (f[k] != null ? f[k] : '·') + '(' + f1(((f[k] != null ? f[k] : descStr[id]) - descStr[id])) + ')').join(' / '));
});
{
  const f = cadena.fuerzas[USER] || {};
  console.log('  (referencia usuario-cuarentena ' + (nombreDe[USER] || USER) + ': ' + descStr[USER] + ' -> '
    + [1, 3, 5, 10].map(k => (f[k] != null ? f[k] : '·')).join(' / ') + ' — sin mercado, solo curva)');
}
console.log();
console.log('  el hueco INSTANTÁNEO del ascendido sintético (descriptor de semilla');
console.log('  vs la plantilla generada que de verdad salta al campo — suelo 52):');
(seed.segunda || []).slice(0, 8).forEach(s => {
  const f = synFuerzas[s.id] || {};
  console.log('  ' + (nombreDe[s.id] || s.id) + ': descriptor ' + descStr[s.id]
    + ' vs generada ' + f[0] + ' (hueco ' + f1((f[0] || 0) - descStr[s.id]) + ')'
    + ' · envejecida a T+5: ' + (f[5] != null ? f[5] : '·'));
});
console.log();

/* =====================================================================
   BLOQUE B — el efecto en el balance de la liga jugada (Monte Carlo)
   ===================================================================== */
console.log('='.repeat(76));
console.log('BLOQUE B — Monte Carlo de la tabla jugada (' + NREP + ' reps por brazo)');
console.log('='.repeat(76));
/* lente: el club más mediano de la semilla por fuerza — la experiencia
   del usuario de media tabla cuyo mundo diverge mientras él se mantiene. */
const lenteId = idsPrimera.filter(id => id !== USER)
  .sort((a, b) => descStr[a] - descStr[b])[Math.floor((idsPrimera.length - 1) / 2)];
console.log('Composición semilla de Primera. Lente-usuario de fuerza CONSTANTE en');
console.log('ambos brazos: ' + (nombreDe[lenteId] || lenteId) + ' (estática ' + descStr[lenteId] + ') —');
console.log('su fuerza en partido ya es viva por userStrength(), idéntica en los');
console.log('dos mundos, así que se cancela de la comparación.');
console.log();

[1, 5, 10].forEach(k => {
  const strControl = id => descStr[id] || 50;
  const strViva = id => {
    if (id === lenteId) return descStr[id] || 50;
    const f = (cadena.fuerzas[id] || {})[k];
    return f != null ? f : (descStr[id] || 50);
  };
  const r = mcTabla(idsPrimera, strControl, strViva, NREP, lenteId);
  const shifts = idsPrimera.map(id => Math.abs(r.porClub[id].posV - r.porClub[id].posC));
  const mediaShift = shifts.reduce((a, b) => a + b, 0) / shifts.length;
  const maxShift = Math.max.apply(null, shifts);
  console.log('T+' + k + ' (arranque de la ' + (Y0 + k) + '/' + (Y0 + k + 1) + '):');
  console.log('  desplazamiento medio de posición esperada ' + mediaShift.toFixed(2)
    + ' (máx ' + maxShift.toFixed(2) + ') · campeón distinto en ' + pc(r.campeonDistinto)
    + ' de las reps · bolsa de descenso distinta en ' + pc(r.bolsaDistinta));
  const ordenShift = idsPrimera.filter(id => id !== lenteId).slice().sort((a, b) =>
    Math.abs(r.porClub[b].posV - r.porClub[b].posC) - Math.abs(r.porClub[a].posV - r.porClub[a].posC)).slice(0, 3);
  ordenShift.forEach(id => {
    const st = r.porClub[id];
    console.log('  ' + (nombreDe[id] || id) + ' (fuerza ' + strControl(id) + '->' + strViva(id) + '): pos '
      + st.posC.toFixed(1) + '->' + st.posV.toFixed(1)
      + ' · P(desc) ' + pc(st.downC) + '->' + pc(st.downV)
      + ' · P(campeón) ' + pc(st.champC) + '->' + pc(st.champV));
  });
  const lente = r.porClub[lenteId];
  console.log('  LENTE ' + (nombreDe[lenteId] || lenteId) + ': puntos esperados ' + lente.ptsC.toFixed(1)
    + ' -> ' + lente.ptsV.toFixed(1) + ' · pos ' + lente.posC.toFixed(1) + ' -> ' + lente.posV.toFixed(1)
    + ' · P(descenso) ' + pc(lente.downC) + ' -> ' + pc(lente.downV));
  console.log();
});

/* =====================================================================
   BLOQUE C — la ventana de invierno: textura intra-temporada
   ===================================================================== */
console.log('='.repeat(76));
console.log('BLOQUE C — cuánto mueve UNA ventana de invierno la fuerza viva');
console.log('='.repeat(76));
console.log('winterPass real (digest intl de la temporada) sobre el mundo del');
console.log('arranque, fuerza por club antes/después. Determinista, una ventana.');
console.log();
[0, 5].forEach(k => {
  const mundoArranque = cadena.mundos[k];
  const yearVentana = Y0 + k;
  /* la misma forma exacta que derive(): clubes con wikipedia_title,
     copias superficiales — la ventana nunca muta el input del juego */
  const realClubs = (mundoArranque.clubs || [])
    .filter(c => c.club_wikipedia_title)
    .map(c => ({ ...c, squad: (c.squad || []).slice(), youth: (c.youth || []).slice() }));
  const intlDigest = cargaIntl(yearVentana, yearVentana)[yearVentana] || null;
  const antes = {};
  realClubs.forEach(c => { antes[c.club_qid || c.club_wikipedia_title] = EVP.strengthOfSquad(c.squad); });
  const moves = EVP.winterPass(realClubs, yearVentana, USER, {
    intl: intlDigest,
    competition: mundoArranque.competition,
    country: mundoArranque.country,
    bannedIds: new Set(),
    winterSeen: new Set(),
  }) || [];
  const deltas = [];
  const porClub = {};
  realClubs.forEach(c => {
    const key = c.club_qid || c.club_wikipedia_title;
    const despues = EVP.strengthOfSquad(c.squad);
    const d = despues - antes[key];
    porClub[key] = d;
    if (idsPrimera.includes(key)) deltas.push(d);
  });
  console.log('T+' + k + ' (ventana de enero de la ' + yearVentana + '/' + (yearVentana + 1) + '): '
    + moves.length + ' movimientos en la liga');
  imprimeDist('deltas de fuerza por la ventana (clubes de Primera)', deltas);
  const movidos = Object.keys(porClub)
    .filter(key => idsPrimera.includes(key) && porClub[key] !== 0)
    .sort((a, b) => Math.abs(porClub[b]) - Math.abs(porClub[a])).slice(0, 4);
  movidos.forEach(key => {
    console.log('    ' + (nombreDe[key] || key) + ': ' + antes[key] + ' -> ' + (antes[key] + porClub[key]) + ' (' + f1(porClub[key]) + ')');
  });
  console.log();
});

/* =====================================================================
   BLOQUE D — robustez de era: la divergencia en otras semillas
   ===================================================================== */
console.log('='.repeat(76));
console.log('BLOQUE D — robustez de era: divergencia a T+1/T+5 en 2010/11 y 2024/25');
console.log('='.repeat(76));
function medirEra(packFile) {
  const seedE = require('../../public/data/seasons/' + packFile + '.json');
  const lgE = wr.leagues.find(l => l.pack === packFile);
  if (!lgE) { console.log('  ' + packFile + ': sin entrada en el registro — omitido'); return; }
  const descE = {};
  (lgE.teams || []).forEach(t => { descE[t.id] = t.strength; });
  const idsE = (lgE.teams || []).map(t => t.id);
  const y0E = parseInt(packFile.slice(6, 10), 10) || 2010;
  const cadE = cadenaMundo(seedE, idsE[0], y0E, 5);
  const d0 = idsE.slice(1).map(id => (cadE.fuerzas[id] || {})[0] - descE[id]);
  console.log('  control T0 ' + packFile + ': ' + (d0.every(d => d === 0) ? 'exacto en todos' : 'OJO NO EXACTO: ' + JSON.stringify(d0)));
  [1, 5].forEach(k => {
    const deltas = idsE.slice(1)   // el primero va de cuarentena-usuario
      .map(id => ((cadE.fuerzas[id] || {})[k] != null ? cadE.fuerzas[id][k] : descE[id]) - descE[id]);
    imprimeDist(packFile + ' T+' + k, deltas);
  });
}
medirEra('ESP-LL-2010-11');
medirEra('ESP-LL-2024-25');
console.log();
console.log('FIN DE LA MEDICIÓN — interpretación y decisión en docs/ENTRE-TEMPORADAS.md');
