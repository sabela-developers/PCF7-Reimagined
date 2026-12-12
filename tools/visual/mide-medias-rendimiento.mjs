/* mide-medias-rendimiento.mjs — INSTRUMENTO DE MEDICIÓN del slice 12 de
   entre-temporadas (evolución de medias por rendimiento). No es un smoke:
   mide lo que hay que calibrar ANTES de escribir el diseño, siguiendo la
   regla permanente de la línea (medición primero, diseño cerrado
   documentado después, implementación solo si la evidencia la sostiene).

   Las cuatro preguntas del encargo, en tres bloques de medida más el
   inventario honesto de señales (documentado de league.js, sin medición
   numérica propia — se resume al final para el diseño):

   BLOQUE A — cuánto se mueven las medias por la curva real HOY:
   distribución de deltas por fase y tramo de edad en la semilla
   documentada (ESP-LL-2000-01), computada con la evolution.js viva en
   node. La pregunta de fondo: ¿cuántos jugadores tienen un año plano
   (delta 0) y cuánto del movimiento es pura curva sin textura?

   BLOQUE C — cuánto ruido hay entre el rendimiento simulado de una
   temporada y el delta de la curva. El rendimiento rival del motor es
   SOLO goles (inventario honesto): Monte Carlo de temporadas completas
   replicando el modelo exacto de league.js (lambdas por fuerza, poisson
   acotado, atribución ponderada posición×media). Se mide: correlación
   goles↔delta de la curva (la curva ignora el rendimiento por
   construcción — se cuantifica la contradicción), tasa de contradicción
   (declives con temporada top que pierden media; jóvenes sin señal que
   suben +3), el peligro rico-se-hace-más-rico (cuánto de los goles es
   solo la media ya conocida) y la ratio señal/ruido de los goles como
   instrumento (¿distingue una temporada de goles al crack del
   medio-pelo, o es una lotería?).

   BLOQUE D — la banda honesta REAL: deltas año a año de jugadores con
   medición DIRECTA sofifa en dos temporadas consecutivas (los packs de
   las cinco grandes ligas, 27 temporadas cada una). La dispersión del
   residual real contra lo que la curva del juego produce para el mismo
   jugador es la magnitud honesta que el rendimiento puede modular sin
   romper la banda de la curva. OJO: solo pares sofifa/sofifa — la curva
   extrapolada (sofifa_curva) mediría nuestra propia curva (circular).

   Uso: node tools/visual/mide-medias-rendimiento.mjs [N]
   (N = temporadas Monte Carlo del bloque C, 300 por defecto). */
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const world = require('../../public/data/world.json');
const YEAR0 = 2000;
const NMC = Math.max(50, Number(process.argv[2]) || 300);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const medOf = p => Math.round((p.pcf || {}).media || 60);
const idOf = p => p.qid || p.name;
const keyOf = c => c.club_qid || c.club_wikipedia_title;

/* utilidades de distribución */
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
const std = xs => { const m = mean(xs); return xs.length ? Math.sqrt(mean(xs.map(x => (x - m) * (x - m)))) : 0; };
const pct = (xs, q) => {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  const i = clamp((q / 100) * (s.length - 1), 0, s.length - 1);
  const lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};
const corr = (xs, ys) => {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  const mx = mean(xs.slice(0, n)), my = mean(ys.slice(0, n));
  let cov = 0, vx = 0, vy = 0;
  for (let i = 0; i < n; i++) { cov += (xs[i] - mx) * (ys[i] - my); vx += (xs[i] - mx) ** 2; vy += (ys[i] - my) ** 2; }
  return vx && vy ? cov / Math.sqrt(vx * vy) : 0;
};
const f2 = x => (Math.round(x * 100) / 100).toFixed(2);
const dist = xs => ({ n: xs.length, mean: f2(mean(xs)), std: f2(std(xs)), p10: f2(pct(xs, 10)), p25: f2(pct(xs, 25)), p50: f2(pct(xs, 50)), p75: f2(pct(xs, 75)), p90: f2(pct(xs, 90)), min: Math.min(...xs), max: Math.max(...xs) });

console.log('=== MEDICIÓN SLICE 12 — EVOLUCIÓN DE MEDIAS POR RENDIMIENTO ===');
console.log('semilla documentada: ESP-LL-2000-01 | Monte Carlo bloque C: N=' + NMC);
console.log('');

/* ==================================================================
   BLOQUE A — la curva hoy: distribución de deltas en la semilla
   Un paso de evolveStep con el mercado apagado (gancho ctx.marketFn
   null — la medición aísla la curva de la redistribución, que no toca
   medias). Se mide el delta de cada jugador por fase y tramo de edad.
   ================================================================== */
console.log('--- BLOQUE A: la curva hoy (un paso anual sobre la semilla) ---');
{
  const paso = EVP.evolveStep(JSON.parse(JSON.stringify(seed)), YEAR0 + 1, 'Q8682', new Set(), { marketFn: null, winterFn: null });
  const antes = new Map();
  seed.clubs.forEach(c => (c.squad || []).forEach(p => antes.set(idOf(p), { med: medOf(p), age: p.age_in_season || 30, pos: p.position, pcf: p.pcf || {} })));
  const rows = [];
  paso.pack.clubs.forEach(c => (c.squad || []).forEach(p => {
    const a = antes.get(idOf(p));
    if (!a) return;   // debutante del paso: no tiene delta (nace con media de debutante)
    rows.push({
      id: idOf(p), name: p.name, pos: p.position,
      age: a.age, dm: medOf(p) - a.med,
      phase: (a.pcf.career_phase) || (a.age <= 23 ? 'CRECIMIENTO' : a.age <= 30 ? 'PRIME' : 'DECLIVE'),
    });
  }));
  const tramo = a => a <= 21 ? '≤21' : a <= 24 ? '22-24' : a <= 27 ? '25-27' : a <= 30 ? '28-30' : a <= 33 ? '31-33' : '34+';
  const porFase = {};
  rows.forEach(r => { (porFase[r.phase] = porFase[r.phase] || []).push(r.dm); });
  const porTramo = {};
  rows.forEach(r => { (porTramo[tramo(r.age)] = porTramo[tramo(r.age)] || []).push(r.dm); });
  console.log('jugadores con delta computable:', rows.length, '| retirados del paso:', paso.retired.length);
  console.log('por FASE — delta de media:');
  Object.keys(porFase).forEach(f => {
    const d = porFase[f];
    const plano = d.filter(x => x === 0).length;
    console.log('  ' + f.padEnd(12), JSON.stringify(dist(d)), '| plano(0):', Math.round(100 * plano / d.length) + '%');
  });
  console.log('por TRAMO de edad — delta de media:');
  Object.keys(porTramo).forEach(t => {
    const d = porTramo[t];
    const plano = d.filter(x => x === 0).length;
    console.log('  ' + t.padEnd(6), JSON.stringify(dist(d)), '| plano(0):', Math.round(100 * plano / d.length) + '%');
  });
  /* la textura que falta: dispersión intra-tramo de la curva. Si la curva
     da el mismo delta a casi todos los del tramo, el mundo envejece en
     bloque — el rendimiento es la textura ausente. */
  console.log('dispersión intra-tramo (std alta = la curva ya tiene textura propia; std ~0 = envejecimiento en bloque):');
  Object.keys(porTramo).forEach(t => {
    const d = porTramo[t];
    const vals = {};
    d.forEach(x => { vals[x] = (vals[x] || 0) + 1; });
    console.log('  ' + t.padEnd(6), 'std', f2(std(d)), '| histograma:', JSON.stringify(vals));
  });
  /* acumulado a 5 años de un creciente tipo: cuánto manda la curva en el
     horizonte de una carrera joven */
  const jovenes = rows.filter(r => r.age <= 21 && r.dm > 0);
  console.log('crecientes ≤21 que suben este año:', jovenes.length, '— delta medio', f2(mean(jovenes.map(r => r.dm))), '(a 5 años, ~+' + f2(mean(jovenes.map(r => r.dm)) * 5) + ' por pura curva, sin que nada de lo jugado intervenga)');

  /* guarda para el bloque C */
  globalThis.__rowsA = rows;
}

console.log('');

/* ==================================================================
   BLOQUE C — ruido entre rendimiento simulado y delta de la curva
   Réplica exacta del modelo de league.js para partidos sin usuario:
   strength = TEAM.strength + U(-2,2) por partido; r = sh/sa;
   lh = 1.3·r³·1.1, la = 1.2·(1/r)³·0.92; goles ~ poisson(clamp(l,.15,4));
   atribución ponderada pos×med: w = max(1, round(weight[pos]·(0.6+med/100)·4))
   con weight = {POR:.05, DEF:1, MED:3, DEL:6}.
   Monte Carlo de N temporadas completas de 20 clubes (38 jornadas).
   ================================================================== */
console.log('--- BLOQUE C: rendimiento simulado vs curva (Monte Carlo N=' + NMC + ') ---');
{
  /* fuerzas del registro para los 20 clubes de la semilla */
  const reg = world.leagues.find(l => l.pack === 'ESP-LL-2000-01');
  const fuerza = {};
  reg.teams.forEach(t => { fuerza[t.id] = t.strength; });

  /* plantillas ligeras como las del índice del juego */
  const equipos = seed.clubs.map(c => ({
    key: keyOf(c),
    strength: fuerza[keyOf(c)] || 60,
    roster: (c.squad || []).map(p => ({
      id: idOf(p), pos: p.position, med: medOf(p),
      w: Math.max(1, Math.round(({ POR: 0.05, DEF: 1, MED: 3, DEL: 6 }[p.position] || 1) * (0.6 + medOf(p) / 100) * 4)),
    })),
  }));
  const ids = equipos.map(e => e.key);
  /* calendario round-robin idéntico al del motor */
  function buildSchedule(ids) {
    const n = ids.length;
    let arr = ids.slice();
    const first = [];
    for (let r = 0; r < n - 1; r++) {
      const round = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        const aHome = i === 0 ? r % 2 === 0 : (r + i) % 2 === 0;
        round.push(aHome ? { h: a, a: b } : { h: b, a: a });
      }
      first.push(round);
      arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
    }
    return first.concat(first.map(rd => rd.map(m => ({ h: m.a, a: m.h }))));
  }
  const sched = buildSchedule(ids);
  const rand = (a, b) => a + Math.random() * (b - a);
  function poisson(lambda) {
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k++; p *= Math.random(); } while (p > L);
    return k - 1;
  }
  const byKey = {};
  equipos.forEach(e => {
    /* el pool de atribución es fijo en la medición (la plantilla no cambia
       dentro ni entre las temporadas gemelas del Monte Carlo) — se
       precomputa una vez: exactamente el mismo sorteo que el motor */
    const pool = [];
    e.roster.forEach(p => { for (let i = 0; i < p.w; i++) pool.push(p.id); });
    e.pool = pool;
    byKey[e.key] = e;
  });
  /* goles acumulados por jugador en cada temporada simulada */
  const golesPorId = {};   // id -> array de goles por temporada
  const expPorId = {};     // id -> peso relativo dentro de su club (propensión real)
  equipos.forEach(e => {
    const wtot = e.roster.reduce((a, p) => a + p.w, 0);
    e.roster.forEach(p => {
      golesPorId[p.id] = [];
      expPorId[p.id] = { pos: p.pos, med: p.med, wshare: p.w / wtot, club: e.key };
    });
  });
  const t0 = Date.now();
  for (let s = 0; s < NMC; s++) {
    const season = {};
    sched.forEach(round => round.forEach(m => {
      const H = byKey[m.h], A = byKey[m.a];
      const sh = H.strength + rand(-2, 2), sa = A.strength + rand(-2, 2);
      const r = sh / sa;
      const lh = clamp(1.3 * Math.pow(r, 3) * 1.1, 0.15, 4);
      const la = clamp(1.2 * Math.pow(1 / r, 3) * 0.92, 0.15, 4);
      const hg = poisson(lh), ag = poisson(la);
      const attrib = (team, n) => {
        for (let i = 0; i < n; i++) {
          const id = team.pool[Math.floor(Math.random() * team.pool.length)];
          season[id] = (season[id] || 0) + 1;
        }
      };
      attrib(H, hg); attrib(A, ag);
    }));
    Object.keys(golesPorId).forEach(id => golesPorId[id].push(season[id] || 0));
  }
  console.log('simuladas', NMC, 'temporadas en', ((Date.now() - t0) / 1000).toFixed(1) + 's');

  /* 1. la señal/ruido de los goles como instrumento: correlación entre la
     propensión real (peso del jugador en su club) y los goles medios — si
     es baja, los goles son una lotería y no pueden modular nada. */
  const rows = globalThis.__rowsA;
  const deltaPorId = {};
  rows.forEach(r => { deltaPorId[r.id] = r; });
  const todos = Object.keys(golesPorId).filter(id => expPorId[id] && expPorId[id].pos !== 'POR');
  const gMedia = todos.map(id => mean(golesPorId[id]));
  const wsh = todos.map(id => expPorId[id].wshare);
  const meds = todos.map(id => expPorId[id].med);
  console.log('señal/ruido de los goles (jugadores de campo, n=' + todos.length + '):');
  console.log('  corr(propensión real, goles medios) =', f2(corr(wsh, gMedia)), '— cuánto de la señal sobrevive a la lotería de una temporada');
  console.log('  corr(media FIFA, goles medios)      =', f2(corr(meds, gMedia)), '— cuánto de los goles es solo la media ya conocida (peligro rico-más-rico)');
  const deltas = todos.map(id => (deltaPorId[id] || {}).dm || 0);
  console.log('  corr(goles medios, delta de la curva) =', f2(corr(gMedia, deltas)), '— la curva ignora el rendimiento por construcción: cuantificado');

  /* 2. dispersión por jugador tipo: cuánto varían los goles de un mismo
     jugador entre temporadas gemelas — la volatilidad pura del sorteo */
  const delCerca = todos.filter(id => expPorId[id].pos === 'DEL' && expPorId[id].med >= 74 && expPorId[id].med <= 78);
  if (delCerca.length) {
    const uno = delCerca[0];
    console.log('  volatilidad de un delantero medio (med ' + expPorId[uno].med + ', ' + uno + '): goles/temporada p10=' + f2(pct(golesPorId[uno], 10)), 'p50=' + f2(pct(golesPorId[uno], 50)), 'p90=' + f2(pct(golesPorId[uno], 90)), '— banda propia del azar, sin que cambie nada');
  }

  /* 3. contradicciones curva↔rendimiento (la medida del sinsentido actual):
     — declives con temporada TOP que pierden media igualmente;
     — jóvenes sin señal (0-1 goles) que suben +2/+3 igualmente.
     "Top" se define dentro de la posición: quintil superior de goles
     medios entre los de su demarcación. */
  const porPos = { DEF: [], MED: [], DEL: [] };
  todos.forEach(id => porPos[expPorId[id].pos] && porPos[expPorId[id].pos].push({ id, g: mean(golesPorId[id]) }));
  const umbralTop = {}, umbralLow = {};
  Object.keys(porPos).forEach(pos => {
    const gs = porPos[pos].map(x => x.g);
    umbralTop[pos] = pct(gs, 80);
    umbralLow[pos] = pct(gs, 20);
  });
  let declTop = 0, declTot = 0, jovLow = 0, jovTot = 0;
  todos.forEach(id => {
    const r = deltaPorId[id];
    if (!r) return;
    const g = mean(golesPorId[id]);
    const pos = expPorId[id].pos;
    if (r.dm < 0) {
      declTot++;
      if (g >= umbralTop[pos]) declTop++;
    }
    if (r.dm >= 2 && r.age <= 23) {
      jovTot++;
      if (g <= umbralLow[pos]) jovLow++;
    }
  });
  console.log('contradicciones (la curva contra el rendimiento, hoy inevitables):');
  console.log('  jugadores en DECLIVE:', declTot, '| de ellos con temporada top (quintil alto de goles en su demarcación):', declTop, '(' + Math.round(100 * declTop / Math.max(1, declTot)) + '%) — pierden media con una temporada excelente');
  console.log('  crecientes ≤23 que suben +2 o más:', jovTot, '| de ellos sin señal (quintil bajo):', jovLow, '(' + Math.round(100 * jovLow / Math.max(1, jovTot)) + '%) — suben sin haber hecho nada');

  /* 4. el espejo de la medición: cuántos goles hace un delantero top en
     una temporada — la escala visible para el jugador (qué es "temporadón"
     en el mundo del juego) */
  const delTodos = todos.filter(id => expPorId[id].pos === 'DEL');
  const gdel = delTodos.map(id => mean(golesPorId[id])).sort((a, b) => b - a);
  console.log('escala de goles de delanteros en una temporada (media Monte Carlo): max=' + f2(gdel[0]), 'p90=' + f2(pct(gdel, 90)), 'p50=' + f2(pct(gdel, 50)), '| el Pichichi del juego vive en esta escala');
}

console.log('');

/* ==================================================================
   BLOQUE D — la banda honesta REAL: deltas año a año sofifa/sofifa
   Pares de temporadas consecutivas de las cinco grandes ligas. Solo
   jugadores con attributes_source 'sofifa' (medición directa) en AMBAS
   — la curva extrapolada mediría nuestro propio modelo (circular).
   ================================================================== */
console.log('--- BLOQUE D: deltas reales año a año en los packs (sofifa directo en T y T+1) ---');
{
  const dir = 'public/data/seasons';
  const files = readdirSync(dir).filter(f => /^(ESP-LL|ENG-PL|ITA-SA|DEU-BL|FRA-L1)-\d{4}-\d{2}\.json$/.test(f));
  /* agrupar por liga y ordenar por año de inicio */
  const porLiga = {};
  files.forEach(f => {
    const m = /^([A-Z]+-[A-Z]+)-(\d{4})-(\d{2})\.json$/.exec(f);
    if (!m) return;
    (porLiga[m[1]] = porLiga[m[1]] || []).push({ f, y0: Number(m[2]) });
  });
  Object.values(porLiga).forEach(arr => arr.sort((a, b) => a.y0 - b.y0));
  const packs = {};
  const load = f => packs[f] || (packs[f] = JSON.parse(readFileSync(dir + '/' + f, 'utf8')));
  const indexOf = pack => {
    const idx = {};
    pack.clubs.forEach(c => (c.squad || []).forEach(p => {
      if (p.qid) idx[p.qid] = p;
    }));
    return idx;
  };
  const tramo = a => a <= 21 ? '≤21' : a <= 24 ? '22-24' : a <= 27 ? '25-27' : a <= 30 ? '28-30' : a <= 33 ? '31-33' : '34+';
  const reales = [];   // {qid, pos, age, mediaT, delta, y0, liga}
  let paresTotales = 0, paresDirectos = 0;
  const coberturaPorPar = [];
  Object.keys(porLiga).forEach(liga => {
    const arr = porLiga[liga];
    for (let i = 0; i + 1 < arr.length; i++) {
      if (arr[i + 1].y0 !== arr[i].y0 + 1) continue;   // solo consecutivas exactas
      const A = indexOf(load(arr[i].f)), B = indexOf(load(arr[i + 1].f));
      let tot = 0, dir = 0;
      Object.keys(A).forEach(q => {
        const a = A[q], b = B[q];
        if (!b) return;
        const srcA = (a.pcf || {}).attributes_source, srcB = (b.pcf || {}).attributes_source;
        const mA = (a.pcf || {}).media, mB = (b.pcf || {}).media;
        if (mA == null || mB == null) return;
        tot++;
        if (srcA === 'sofifa' && srcB === 'sofifa') {
          dir++;
          reales.push({
            qid: q, pos: a.position, age: a.age_in_season != null ? a.age_in_season : 30,
            mediaT: mA, potT: (a.pcf || {}).potencial_max, phaseT: (a.pcf || {}).career_phase,
            delta: mB - mA, y0: arr[i].y0, liga,
          });
        }
      });
      paresTotales += tot; paresDirectos += dir;
      if (tot) coberturaPorPar.push(liga + ' ' + arr[i].y0 + '→' + arr[i + 1].y0 + ': ' + dir + '/' + tot);
    }
  });
  console.log('pares jugador-temporada consecutivos totales:', paresTotales, '| con medición directa en ambos:', paresDirectos, '(' + Math.round(100 * paresDirectos / Math.max(1, paresTotales)) + '%)');
  console.log('cobertura por par de temporadas (muestra):', coberturaPorPar.slice(0, 3).join(' | '), '…');

  /* la distribución del delta REAL por tramo de edad */
  const porTramo = {};
  reales.forEach(r => { (porTramo[tramo(r.age)] = porTramo[tramo(r.age)] || []).push(r); });
  console.log('delta REAL año a año por tramo de edad:');
  const orden = ['≤21', '22-24', '25-27', '28-30', '31-33', '34+'];
  orden.forEach(t => {
    const xs = (porTramo[t] || []).map(r => r.delta);
    if (xs.length) console.log('  ' + t.padEnd(6), JSON.stringify(dist(xs)));
  });

  /* el residual contra la curva del juego: qué habría producido medStep
     para el mismo jugador en T y cuánto se desvió la realidad. La
     dispersión del residual es la banda honesta del ajuste por
     rendimiento. OJO: en el juego medStep gobierna la career_phase
     ALMACENADA en el pack (la reevaluación por edad se aplica después
     del paso), así que la réplica usa la misma fuente. */
  const residuos = [], residuosC = [], residuosP = [], residuosD = [];
  reales.forEach(r => {
    const age1 = r.age + 1;   // la edad con la que evolvePlayer evalúa el paso
    /* exactamente lo que el juego haría: medStep usa la career_phase
       ALMACENADA en el pack cuando existe (la reevaluación por edad se
       aplica DESPUÉS del paso en evolvePlayer) — con repliegue a la
       derivada por edad si falta */
    const phase = r.phaseT || (r.age <= 23 ? 'CRECIMIENTO' : r.age <= 30 ? 'PRIME' : 'DECLIVE');
    const dmCurve = EV.medStep({ media: r.mediaT, potencial_max: r.potT != null ? r.potT : r.mediaT, career_phase: phase }, age1, r.pos, r.qid);
    const res = r.delta - dmCurve;
    residuos.push(res);
    if (phase === 'CRECIMIENTO') residuosC.push(res);
    else if (phase === 'PRIME') residuosP.push(res);
    else residuosD.push(res);
  });
  console.log('residual real−curva (lo que la realidad hace y la curva no captura):');
  console.log('  global      ', JSON.stringify(dist(residuos)));
  console.log('  CRECIMIENTO ', JSON.stringify(dist(residuosC)));
  console.log('  PRIME       ', JSON.stringify(dist(residuosP)));
  console.log('  DECLIVE     ', JSON.stringify(dist(residuosD)));

  /* cuánto del residual es ruido de redondeo: las medias son enteras, así
     que ±1 puede ser solo precisión. La banda accionable es lo que queda
     fuera de ±1. */
  const fuera1 = residuos.filter(x => Math.abs(x) >= 2).length;
  const fuera2 = residuos.filter(x => Math.abs(x) >= 3).length;
  console.log('  residuos |x|≥2:', Math.round(100 * fuera1 / residuos.length) + '%', '| residuos |x|≥3:', Math.round(100 * fuera2 / residuos.length) + '%', '— la magnitud visible de verdad');

  /* casos extremos documentados: los brotes y las caídas reales — la
     textura que el jugador de PCF reconoce (el crack que explota, el
     veterano que se hunde antes de tiempo) */
  const brotes = reales.filter(r => r.delta >= 4 && r.age <= 24).sort((a, b) => b.delta - a.delta).slice(0, 5);
  const caidas = reales.filter(r => r.delta <= -3).sort((a, b) => a.delta - b.delta).slice(0, 5);
  const nombres = q => {
    for (const f of Object.keys(packs)) {
      const idx = indexOf(packs[f]);
      if (idx[q]) return idx[q].name;
    }
    return q;
  };
  console.log('brotes reales documentados (delta ≥ +4, ≤24 años):', brotes.map(r => nombres(r.qid) + ' ' + r.mediaT + '→' + (r.mediaT + r.delta) + ' (' + r.liga + ' ' + r.y0 + ', ' + r.age + 'a)').join(' | ') || 'ninguno en la muestra');
  console.log('caídas reales documentadas (delta ≤ −3):', caidas.map(r => nombres(r.qid) + ' ' + r.mediaT + '→' + (r.mediaT + r.delta) + ' (' + r.liga + ' ' + r.y0 + ', ' + r.age + 'a)').join(' | ') || 'ninguna en la muestra');
}

console.log('');

/* ==================================================================
   INVENTARIO HONESTO de señales de rendimiento en el juego (league.js,
   verificado en código — sin medida numérica propia)
   ================================================================== */
console.log('--- INVENTARIO de señales de rendimiento (verificado en league.js) ---');
console.log(`
  PLANTILLA DEL USUARIO (Liga y copas):
  · S.stats[id]: pj, mj (minutos — titulares 90, expulsados menos; los
    suplentes no entran: no hay sustituciones en partido, solo rotación
    del once entre jornadas), g, tiros, pases, entradas, paradas, ta, exp.
  · S.ratings[id]: nota de prensa por partido (entero 1-10) agregada en
    {n, sum, last[5], best, worst} — media de la temporada computable
    (sum/n). La nota nace del perfil de rendimiento del partido (5.7 +
    núcleo de atributos + resultado + goles×1.25 + …) más ruido humano
    ±0.9 — es la lectura pública del rendimiento, no el rendimiento puro.
  · S.matchStats[evento]: el detalle por partido persiste en el save.
  RIALES (solo Liga):
  · S.pstats['equipo|corto']: goles — la ÚNICA señal individual. Sin qid
    (clave por nombre corto displayName'd), sin minutos, sin notas.
    Atribución sorteada pos×med: ruido por construcción.
  · S.kstats['equipo|corto']: porteros pj/gc — ratio Zamora computable.
  · Las copas no alimentan nada rival: se simulan solo alrededor del
    usuario.
  QUÉ SOBREVIVE AL VERANO: NADA. S se reconstruye en el arranque nuevo;
  continueSeason no recibe hoy ningún dato de rendimiento. La única vía
  de rendimiento que ya alimenta algo: el entrenamiento semanal mueve
  params y ocasionalmente med del usuario EN temporada, y esa media base
  viaja en rp.med a la conciliación (toPackShape) — pero eso es trabajo
  dirigido por el míster, no rendimiento en partido.`);
