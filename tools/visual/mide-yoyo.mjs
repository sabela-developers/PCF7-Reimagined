/* mide-yoyo.mjs — INSTRUMENTO DE MEDICIÓN de la deuda de CALIDAD acotada
   del tronco mundo-vivo: el yo-yo estructural de la división no observada
   (documentada en el registro del smoke-permanencia-segunda y en §8 de
   docs/ENTRE-TEMPORADAS.md: con el usuario en Segunda, los descendidos de
   Primera son «los tres más débiles por fuerza estática de la semilla» y
   los ascendidos llegan siempre más débiles que cualquier establecido —
   los que suben vuelven a bajar siempre, ningún establecido desciende
   jamás y la élite queda congelada). NO es un smoke ni toca el juego: es
   la sonda que alimenta el diseño cerrado, siguiendo el protocolo del
   tronco (medición con instrumento versionado → diseño cerrado documentado
   → implementación solo si la evidencia lo sostiene).

   Bloques en una sola corrida:
   · A — la evidencia real de la rotación (lo imprime antes el extractor
     python mide-yoyo-real.py sobre pcf7.db, la base de datos de verdad:
     censo de pertenencia a Primera por temporada en ESP/ENG/ITA, 27
     temporadas). Las magnitudes de referencia del diseño.
   · B — el ruido honesto del motor: Monte Carlo del modelo de partido
     EXACTO de league.js para rivales (ratio al cubo, ventaja de campo,
     Poisson, ruido ±2 por equipo y partido) — la probabilidad de caer al
     fondo en función de la fuerza. Es la calibración de la honestidad:
     la división no observada no puede tener NI MÁS NI MENOS ruido del
     que la propia simulación jugada produce en la división observada.
   · C — brazo CONTROL (lo que hay hoy): arco de 15 temporadas con el
     usuario en Segunda, rotación por fuerza estática. Cuantificación del
     yo-yo: tenure al descenso, supervivencia del ascendido, retorno del
     descendido, élite congelada. Las mismas métricas que el bloque A
     para comparación directa.
   · D — brazo RUIDO (simulación abstracta de la división no observada
     con el propio modelo de partido del motor, determinista con semilla
     en el juego; Monte Carlo aquí): misma métrica. La fuerza que alimenta
     la simulación es la estática de semilla — aisla el efecto del ruido.
   · E — brazo RUIDO+EVOLUCIONADA: igual que D pero la fuerza es la de la
     plantilla VIVA compuesta (strengthOfSquad de la evolución real — la
     cadena de 15 pasos se mide una vez, determinista, y sus trayectorias
     alimentan el Monte Carlo). Mide lo que aporta el mundo vivo encima
     del ruido: mercado, envejecimiento y regeneración.
   · F — la pregunta que queda si D/E no acercan las magnitudes reales:
     ¿de dónde sale en la realidad la supervivencia del ascendido? El
     ascendido real SE REFUERZA en verano (la textura de la supervivencia
     62% a un año no sale de una plantilla de Segunda congelada). El
     bloque mide qué deriva de fuerza haría falta en el ascendido para
     reproducir la supervivencia real — sin decidir aún el mecanismo.

   Uso: node tools/visual/mide-yoyo.mjs   (requiere python en PATH —
   el pipeline ETL del proyecto es python, garantía de la casa) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-yoyo-real.py)\n');
  execSync('python tools/visual/mide-yoyo-real.py', { stdio: 'inherit' });
}

/* ---------- preparación node ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const wr = require('../../public/data/world.json');
const lgEntry = wr.leagues.find(l => l.pack === 'ESP-LL-2000-01');

const USER = 'Q8682';   // Real Madrid — el farolillo forzado del arco de permanencia

/* ======================================================================
   PRIMITIVAS — el modelo de partido exacto del motor para partidos sin
   el usuario (league.js simMatch): r = fuerza ratio con ruido ±2 por
   equipo, lambda ratio³ con ventaja de campo 1.1/0.92, Poisson acotado
   [0.15, 4]. La tabla se ordena como standings(): pts, gd, gf, alfabeto.
   ====================================================================== */
function poisson(lambda, rng) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rng(); } while (p > L);
  return k - 1;
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

/* un partido del motor: hg/ag con la gramática exacta de simMatch */
function simMatch(strH, strA, rng) {
  const sh = strH + (rng() * 4 - 2);
  const sa = strA + (rng() * 4 - 2);
  const r = sh / sa;
  const lh = clampN(1.3 * Math.pow(r, 3) * 1.1, 0.15, 4);
  const la = clampN(1.2 * Math.pow(1 / r, 3) * 0.92, 0.15, 4);
  return [poisson(lh, rng), poisson(la, rng)];
}

/* round-robin doble vuelta por el método del círculo — el orden exacto no
   importa estadísticamente, la estructura sí (cada pareja, casa y fuera). */
function roundRobin(ids) {
  const n = ids.length;
  const equipos = ids.slice();
  const rondas = [];
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (let r = 0; r < n - 1; r++) {
      const ronda = [];
      for (let i = 0; i < n / 2; i++) {
        const a = equipos[i], b = equipos[n - 1 - i];
        /* alternancia de casa en la primera vuelta por posición; la
           segunda vuelta es el espejo exacto */
        const localPrimera = (r % 2 === 0) ? (i % 2 === 0) : (i % 2 === 1);
        const par = localPrimera ? [a, b] : [b, a];
        ronda.push(vuelta === 0 ? par : [par[1], par[0]]);
      }
      rondas.push(ronda);
      equipos.splice(1, 0, equipos.pop());
    }
  }
  return rondas;
}

/* una temporada completa de la abstracción: entries [{id,str}] → ids
   ordenados por la tabla final (1º primero), gramática standings(). */
function simSeasonTable(entries, rng) {
  const pts = {}, gf = {}, gc = {}, nombre = {};
  entries.forEach(e => { pts[e.id] = 0; gf[e.id] = 0; gc[e.id] = 0; nombre[e.id] = e.id; });
  const rondas = roundRobin(entries.map(e => e.id));
  rondas.forEach(ronda => ronda.forEach(([h, a]) => {
    const [hg, ag] = simMatch(entries.find(e => e.id === h).str, entries.find(e => e.id === a).str, rng);
    gf[h] += hg; gc[h] += ag; gf[a] += ag; gc[a] += hg;
    if (hg > ag) pts[h] += 3; else if (hg < ag) pts[a] += 3; else { pts[h]++; pts[a]++; }
  }));
  return entries.map(e => e.id).sort((x, y) =>
    (pts[y] - pts[x]) || ((gf[y] - gc[y]) - (gf[x] - gc[x])) || (gf[y] - gf[x]) || String(x).localeCompare(String(y)));
}

/* ======================================================================
   MÉTRICAS — las mismas que la evidencia real del bloque A, computadas
   sobre la serie de pertenencias a Primera de una carrera simulada.
   membresia[t] = Set de ids en Primera en la temporada t (0..T).
   ====================================================================== */
function metricas(membresia, semilla) {
  const T = membresia.length;
  const tenures = [];
  const caidos = new Map();
  const descensos = [];
  for (let i = 0; i < T - 1; i++) {
    const bajan = [...membresia[i]].filter(id => !membresia[i + 1].has(id));
    bajan.forEach(club => {
      let ten = 1;
      for (let j = i - 1; j >= 0 && membresia[j].has(club); j--) ten++;
      tenures.push(ten);
      caidos.set(club, (caidos.get(club) || 0) + 1);
      descensos.push({ i, club, ten });
    });
  }
  const n = tenures.length || 1;
  /* supervivencia del ascendido a 1/2/3 temporadas */
  const sup = { 1: [], 2: [], 3: [] };
  for (let i = 1; i < T; i++) {
    const nuevos = [...membresia[i]].filter(id => !membresia[i - 1].has(id));
    nuevos.forEach(club => {
      for (const k of [1, 2, 3]) {
        if (i + k < T) sup[k].push(membresia[i + k].has(club) ? 1 : 0);
      }
    });
  }
  /* retorno del descendido (bounce-back: reaparece en ≤k años fuera) */
  const ret = { 1: [], 2: [], 3: [] };
  for (let i = 0; i < T - 1; i++) {
    const bajan = [...membresia[i]].filter(id => !membresia[i + 1].has(id));
    bajan.forEach(club => {
      for (const k of [1, 2, 3]) {
        if (i + 1 + k < T) {
          let vuelve = 0;
          for (let off = 0; off < k; off++) if (membresia[i + 2 + off].has(club)) vuelve = 1;
          ret[k].push(vuelve);
        }
      }
    });
  }
  const eternos = [...semilla].filter(c => !(caidos.get(c) > 0) && membresia.every(m => m.has(c)));
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  return {
    nDescensos: tenures.length,
    tenureMedia: avg(tenures),
    t1: tenures.filter(x => x === 1).length / n,
    t23: tenures.filter(x => x === 2 || x === 3).length / n,
    t4: tenures.filter(x => x >= 4).length / n,
    sup1: avg(sup[1]), sup2: avg(sup[2]), sup3: avg(sup[3]),
    ret1: avg(ret[1]), ret2: avg(ret[2]), ret3: avg(ret[3]),
    eternosFrac: eternos.length / Math.max(1, semilla.size),
    nEternos: eternos.length,
    yoyos: [...caidos.entries()].filter(([, v]) => v >= 2).length,
    caidos,
    descensos,
  };
}

/* agrega las métricas de N carreras Monte Carlo (medias de cada ratio) */
function agregaMetricas(lista) {
  const keys = ['tenureMedia', 't1', 't23', 't4', 'sup1', 'sup2', 'sup3', 'ret1', 'ret2', 'ret3', 'eternosFrac', 'yoyos', 'strMediaIni', 'strMediaFin'];
  const out = {};
  keys.forEach(k => { out[k] = lista.reduce((a, m) => a + m[k], 0) / lista.length; });
  out.nDescensos = Math.round(lista.reduce((a, m) => a + m.nDescensos, 0) / lista.length);
  return out;
}

function imprimeMetricas(titulo, m, real) {
  const pc = v => (100 * v).toFixed(1) + '%';
  console.log(titulo);
  console.log('  tenure al descenso: media ' + m.tenureMedia.toFixed(2) + ' · t1 ' + pc(m.t1) + ' · t2-3 ' + pc(m.t23) + ' · t4+ ' + pc(m.t4) + (real ? '   (real: 3.51 · 41.2% · 26.8% · 32.0%)' : ''));
  console.log('  supervivencia ascendido 1/2/3a: ' + pc(m.sup1) + '/' + pc(m.sup2) + '/' + pc(m.sup3) + (real ? '   (real: 61.8/57.7/51.2)' : ''));
  console.log('  retorno descendido 1/2/3a:      ' + pc(m.ret1) + '/' + pc(m.ret2) + '/' + pc(m.ret3) + (real ? '   (real: 28.8/42.3/51.7)' : ''));
  console.log('  élite sin un solo descenso: ' + pc(m.eternosFrac) + ' de la semilla   (real: 25.9%) · clubes con 2+ caídas por carrera: ' + m.yoyos.toFixed(1));
  if (typeof m.strMediaFin === 'number') console.log('  fuerza media de Primera: ' + m.strMediaIni.toFixed(1) + ' al abrir el arco -> ' + m.strMediaFin.toFixed(1) + ' al cerrarlo   (decaimiento de la abstracción: debe quedar plano)');
}

/* ======================================================================
   CONDUCTOR DEL ARCO — la carrera tipo con el usuario en Segunda.
   comp: { primera:[], segunda:[] } memoria de división (ids).
   strOf: id -> fuerza de la temporada (según el brazo).
   mode: 'estatico' (control) | 'sim' (ruido: simula la tabla no observada)
   Temporada 1: el usuario baja forzado de Primera (arco de permanencia —
   la tabla de SU división es honesta en las dos direcciones, simulada
   con el mismo ruido del motor). Temporadas 2+: el usuario queda clavado
   a mitad de tabla de Segunda (ni sube ni baja — el arco de medición es
   la permanencia) y la otra división se rota según el brazo.
   rng alimenta las tablas observadas; rngAbs la no observada en modo sim.
   ====================================================================== */
function conducirArco(compInicial, strOf, mode, rng, temporadas = 15, arco = 'permanencia') {
  const comp = { primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() };
  const membresia = [new Set(comp.primera)];
  const semilla = new Set(compInicial.primera);
  for (let temp = 1; temp <= temporadas; temp++) {
    /* la división del usuario se SIMULA con el ruido honesto del motor —
       la dirección que rota verdad jugada. El usuario queda clavado en
       mitad de tabla (fuera de la rotación: la medición es del resto). */
    const enPrimera = comp.primera.includes(USER);
    const divisionUser = enPrimera ? comp.primera : comp.segunda;
    const otraDivision = enPrimera ? comp.segunda : comp.primera;
    const sinUser = divisionUser.filter(id => id !== USER);
    const tablaSim = simSeasonTable(sinUser.map(id => ({ id, str: strOf(id, temp) })), rng);
    /* Arco de permanencia exacto: en la temporada 1 el usuario es el
       farolillo forzado de Primera (entra en el fondo de la tabla — la
       rotación honesta de la división jugada lo desciende, como en el
       harness de permanencia) y desde entonces queda clavado a mitad de
       tabla de Segunda: ni sube ni baja, la medición es del resto. */
    const posUser = (arco === 'permanencia' && temp === 1 && enPrimera) ? tablaSim.length : Math.floor((divisionUser.length - 3) / 2);
    tablaSim.splice(posUser, 0, USER);
    let down, up;
    if (enPrimera) {
      /* usuario en Primera: bajan los 3 últimos de la tabla JUGADA.
         La subida de Segunda depende del brazo: control = cabeza de cola
         (lo que hay hoy); sim = la tabla simulada de la no observada. */
      down = tablaSim.slice(-3);
      if (mode === 'sim') {
        const tablaSeg = simSeasonTable(comp.segunda.map(id => ({ id, str: strOf(id, temp) })), rng);
        up = tablaSeg.slice(0, 3);
      } else {
        up = comp.segunda.slice(0, 3);
      }
      comp.primera = comp.primera.filter(id => !down.includes(id)).concat(up);
      comp.segunda = comp.segunda.filter(id => !up.includes(id)).concat(down);
    } else {
      /* usuario en Segunda: suben los 3 primeros de la tabla JUGADA.
         La bajada de Primera: control = 3 más débiles por fuerza
         estática (lo que hay hoy); sim = tabla simulada de la no
         observada. */
      up = tablaSim.slice(0, 3);
      if (mode === 'sim') {
        const tablaPri = simSeasonTable(comp.primera.map(id => ({ id, str: strOf(id, temp) })), rng);
        down = tablaPri.slice(-3);
      } else {
        down = comp.primera.slice()
          .sort((a, b) => ((strOf(a, temp) || 50) - (strOf(b, temp) || 50)) || a.localeCompare(b))
          .slice(0, 3);
      }
      comp.primera = comp.primera.filter(id => !down.includes(id)).concat(up);
      comp.segunda = comp.segunda.filter(id => !up.includes(id)).concat(down);
    }
    membresia.push(new Set(comp.primera));
  }
  const m = metricas(membresia, semilla);
  /* decaimiento de la división: fuerza media de Primera al final del arco
     contra la inicial — la abstracción no puede erosionar la élite. */
  m.strMediaIni = compInicial.primera.reduce((a, id) => a + (strOf(id, 1) || 50), 0) / compInicial.primera.length;
  m.strMediaFin = comp.primera.reduce((a, id) => a + (strOf(id, temporadas) || 50), 0) / comp.primera.length;
  m.membresiaFin = new Set(comp.primera);
  return m;
}

/* ---------- carga de fuerzas ---------- */
const descStr = {};
(lgEntry.teams || []).forEach(t => { descStr[t.id] = t.strength; });
(seed.segunda || []).forEach(s => { descStr[s.id] = s.strength; });
const compInicial = {
  primera: (lgEntry.teams || []).map(t => t.id),
  segunda: (seed.segunda || [])
    .map((s, i) => ({ id: s.id, strength: s.strength || 45, i }))
    .sort((a, b) => (b.strength - a.strength) || (a.i - b.i))
    .map(s => s.id),
};

console.log();
console.log('='.repeat(74));
console.log('BLOQUE B — el ruido honesto del motor (Monte Carlo del modelo exacto)');
console.log('='.repeat(74));
/* probabilidad de caer al fondo (últimos 3 de 20) según la fuerza propia
   en una división tipo Primera 2000/01. La curva de calibración: dice qué
   rotación puede producir el ruido del motor por sí solo. */
{
  const base = compInicial.primera.map(id => ({ id, str: descStr[id] }));
  const NMC = 3000;
  const caidasPorStr = new Map();
  const posPorStr = new Map();
  for (let it = 0; it < NMC; it++) {
    const tabla = simSeasonTable(base, Math.random);
    tabla.forEach((id, pos) => {
      const str = descStr[id];
      if (!caidasPorStr.has(str)) { caidasPorStr.set(str, { n: 0, c: 0 }); posPorStr.set(str, { n: 0, s: 0 }); }
      const e = caidasPorStr.get(str); e.n++; if (pos >= tabla.length - 3) e.c++;
      const p = posPorStr.get(str); p.n++; p.s += pos + 1;
    });
  }
  console.log('P(caer al fondo | fuerza) en la división observada, fuerzas presentes en la semilla:');
  [...caidasPorStr.keys()].sort((a, b) => b - a).forEach(str => {
    const e = caidasPorStr.get(str), p = posPorStr.get(str);
    console.log('  fuerza ' + str + ': P(fondo) ' + (100 * e.c / e.n).toFixed(1) + '% · posición media ' + (p.s / p.n).toFixed(1));
  });
  /* el ascendido tipo: fuerzas de Segunda en la división de los grandes */
  console.log('P(caer al fondo | fuerza de ascendido) injertado en la élite:');
  [54, 51, 47, 44, 42].forEach(strAsc => {
    const injerta = base.slice(0, 17).concat([1, 2, 3].map(k => ({ id: 'asc' + k, str: strAsc })));
    let caidas = 0, total = 0;
    const NMC2 = 2000;
    for (let it = 0; it < NMC2; it++) {
      const tabla = simSeasonTable(injerta, Math.random);
      const fondo = tabla.slice(-3);
      fondo.forEach(id => { total++; if (id.startsWith('asc')) caidas++; });
    }
    console.log('  ascendido de fuerza ' + strAsc + ': ocupa el fondo el ' + (100 * caidas / total).toFixed(1) + '% de las plazas de descenso (3 plazas × ' + NMC2 + ' temporadas)');
  });
}

console.log();
console.log('='.repeat(74));
console.log('BLOQUE C — brazo CONTROL: la rotación de hoy (fuerza estática, sin ruido en la no observada)');
console.log('='.repeat(74));
const NARC = 120;
{
  const corridas = [];
  for (let arc = 0; arc < NARC; arc++) {
    const comp = { primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() };
    corridas.push(conducirArco(comp, id => descStr[id] || 50, 'estatico', Math.random));
  }
  imprimeMetricas('15 temporadas × ' + NARC + ' carreras, usuario clavado en mitad de tabla:', agregaMetricas(corridas), true);
  /* la textura del yo-yo: qué clubes caen una y otra vez en una carrera tipo */
  const una = conducirArco({ primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() }, id => descStr[id] || 50, 'estatico', Math.random);
  const nombres = {};
  (lgEntry.teams || []).forEach(t => { nombres[t.id] = t.name; });
  (seed.segunda || []).forEach(s => { nombres[s.id] = s.name; });
  const vaiven = [...una.caidos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([id, v]) => (nombres[id] || id) + ' ×' + v).join(', ');
  console.log('  textura de una carrera: los que más caen — ' + vaiven);
}

console.log();
console.log('='.repeat(74));
console.log('BLOQUE D — brazo RUIDO: la no observada se simula con el modelo del motor (fuerza estática)');
console.log('='.repeat(74));
{
  const corridas = [];
  for (let arc = 0; arc < NARC; arc++) {
    const comp = { primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() };
    corridas.push(conducirArco(comp, id => descStr[id] || 50, 'sim', Math.random));
  }
  imprimeMetricas('15 temporadas × ' + NARC + ' carreras, misma semilla de arco:', agregaMetricas(corridas), true);
}

console.log();
console.log('='.repeat(74));
console.log('BLOQUE E — brazo RUIDO+EVOLUCIONADA: la fuerza es la de la plantilla VIVA compuesta');
console.log('='.repeat(74));
/* La cadena de evolución es determinista e independiente de la división
   (el mercado opera sobre los clubes del pack con independencia de dónde
   militan — verificado en el código), así que las trayectorias de fuerza
   se miden UNA vez en node sobre la evolution.js viva y alimentan el
   Monte Carlo por identidad+año. Aproximaciones documentadas (ninguna
   invalida las magnitudes):
   · las plantillas sintéticas se generan todas en la temporada 2 (la
     primera con el usuario en Segunda — en el juego se generan al entrar
     en la liga del usuario, que en este arco es exactamente eso; la
     generación no lleva año en su hash, solo varía el paso de
     envejecimiento de arranque, efecto menor).
   · curva pura sin digest de rendimiento — el usuario abstracto de la
     medición no produce señal (va clavado en mitad de tabla).
   · el club del usuario participa en la cuarentena de la casa
     (userClubKey) — el Madrid de la medición no compra ni vende, como
     en el juego. */
{
  const MAD = USER;
  const nombreDe = {};
  (lgEntry.teams || []).forEach(t => { nombreDe[t.id] = t.name; });
  (seed.segunda || []).forEach(s => { nombreDe[s.id] = s.name; });

  /* cadena real: 15 pasos de evolveStep sobre la semilla */
  const mundo0 = JSON.parse(JSON.stringify(seed));
  const pool = EVP.namePoolOf(mundo0);
  const ctx = { pool, taken: new Set(pool.realNames), loans: new Map(), winterSeen: new Set() };
  const trayectoria = {};   // id -> { year -> fuerza }
  const anota = (id, year, str) => { (trayectoria[id] = trayectoria[id] || {})[year] = str; };
  /* año 1: la semilla misma */
  mundo0.clubs.forEach(c => anota(c.club_qid || c.club_wikipedia_title, 1, EVP.strengthOfSquad(c.squad)));
  /* sintéticas de Segunda generadas en la temporada 2 — arrancan con la
     generación y evolucionan un paso por año desde entonces */
  const syn = {};
  const takenSyn = new Set(pool.realNames);
  (seed.segunda || []).forEach(s => {
    syn[s.id] = EVP.genSyntheticSquad(s.id, s.strength || 45, EVP.namePoolOf(mundo0), takenSyn);
    anota(s.id, 1, EVP.strengthOfSquad(syn[s.id]));
    anota(s.id, 2, EVP.strengthOfSquad(syn[s.id]));
  });
  let mundo = mundo0;
  for (let k = 1; k <= 15; k++) {
    const year = 2000 + k;
    const step = EVP.evolveStep(mundo, year, MAD, new Set(), ctx);
    mundo = step.pack;
    mundo.clubs.forEach(c => anota(c.club_qid || c.club_wikipedia_title, k + 1, EVP.strengthOfSquad(c.squad)));
    EVP.evolveSynSquads(syn, pool, takenSyn);
    Object.keys(syn).forEach(id => anota(id, k + 2, EVP.strengthOfSquad(syn[id])));
  }
  /* la foto de las trayectorias: ¿se mueve algo en 15 años? */
  console.log('trayectorias de fuerza viva (strengthOfSquad), años 1/4/8/12/16:');
  Object.keys(trayectoria).filter(id => compInicial.primera.includes(id)).sort((a, b) => (trayectoria[b][1] || 0) - (trayectoria[a][1] || 0)).slice(0, 4).forEach(id => {
    const t = trayectoria[id];
    console.log('  ' + (nombreDe[id] || id) + ': ' + [1, 4, 8, 12, 16].map(y => t[y] != null ? t[y] : '·').join('/'));
  });
  Object.keys(trayectoria).filter(id => compInicial.primera.includes(id) && (trayectoria[id][1] || 0) <= 58).forEach(id => {
    const t = trayectoria[id];
    console.log('  ' + (nombreDe[id] || id) + ' (débil de semilla): ' + [1, 4, 8, 12, 16].map(y => t[y] != null ? t[y] : '·').join('/'));
  });
  ['Q10329', 'Q216661', 'Q853043'].forEach(id => {
    const t = trayectoria[id] || {};
    console.log('  ' + (nombreDe[id] || id) + ' (sintética de Segunda): ' + [1, 4, 8, 12, 16].map(y => t[y] != null ? t[y] : '·').join('/'));
  });
  /* distribución agregada: ¿cuántos clubes de Primera quedan en el suelo 52? */
  const suelo1 = compInicial.primera.filter(id => (trayectoria[id] || {})[1] <= 52).length;
  const suelo16 = compInicial.primera.filter(id => (trayectoria[id] || {})[16] <= 52).length;
  console.log('clubes de la semilla Primera en el suelo de fuerza (<=52): año 1 = ' + suelo1 + ' · año 16 = ' + suelo16);

  /* conductor con la fuerza evolucionada: strOf consulta la trayectoria;
     los años fuera de rango usan el más cercano medido */
  const strEvo = (id, temp) => {
    const t = trayectoria[id];
    if (!t) return descStr[id] || 50;
    const y = Math.max(1, Math.min(16, temp));
    return t[y] != null ? t[y] : (t[1] != null ? t[1] : descStr[id] || 50);
  };
  const corridas = [];
  for (let arc = 0; arc < NARC; arc++) {
    const comp = { primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() };
    corridas.push(conducirArco(comp, strEvo, 'sim', Math.random));
  }
  imprimeMetricas('15 temporadas × ' + NARC + ' carreras, fuerza VIVA + ruido:', agregaMetricas(corridas), true);

  /* control hermano sin ruido: la fuerza evolucionada SOLA (la rotación
     sigue siendo «los tres más débiles» pero sobre fuerza viva) — el
     brazo B puro del registro, para aislar qué aporta cada pieza */
  const corridasB = [];
  for (let arc = 0; arc < NARC; arc++) {
    const comp = { primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() };
    corridasB.push(conducirArco(comp, strEvo, 'estatico', Math.random));
  }
  imprimeMetricas('15 temporadas × ' + NARC + ' carreras, fuerza VIVA sin ruido (brazo B puro):', agregaMetricas(corridasB), true);

  console.log();
  console.log('='.repeat(74));
  console.log('BLOQUE F — la deriva de refuerzo que la supervivencia real exige');
  console.log('='.repeat(74));
  /* El ascendido real se refuerza en verano: la supervivencia del 62% al
     primer año no sale de una plantilla de Segunda congelada con el ruido
     del motor (bloque B: 94-100% de fondo a fuerza 42-51). El bloque no
     decide el mecanismo — mide la MAGNITUD de la deriva necesaria: un
     incremento +X de la fuerza del club adquirido al militar en Primera
     y conservado al bajar (el que bajó reforzado es el favorito de
     Segunda — la textura del bounce-back). Se barre X sobre la
     trayectoria viva y se leen las métricas contra la referencia real. */
  [0, 2, 4, 6, 8].forEach(X => {
    const corridasF = [];
    for (let arc = 0; arc < NARC; arc++) {
      const comp = { primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() };
      corridasF.push(conducirArcoBoost(comp, strEvo, X));
    }
    const ag = agregaMetricas(corridasF);
    console.log('refuerzo +' + X + ' en Primera: sup1 ' + (100 * ag.sup1).toFixed(1) + '% · tenure media ' + ag.tenureMedia.toFixed(2) + ' · t1 ' + (100 * ag.t1).toFixed(1) + '% · t4+ ' + (100 * ag.t4).toFixed(1) + '% · ret1 ' + (100 * ag.ret1).toFixed(1) + '% · eternos ' + (100 * ag.eternosFrac).toFixed(1) + '% · fuerza media ' + ag.strMediaIni.toFixed(1) + '->' + ag.strMediaFin.toFixed(1) + '   (real: sup1 61.8 · tenure 3.51 · t1 41.2 · t4+ 32.0 · ret1 28.8 · eternos 25.9)');
  });
}

/* variante del conductor con refuerzo +X de la fuerza, adquirido al
   militar en Primera y conservado permanentemente (el descendido
   reforzado vuelve fuerte — la textura real del bounce-back). Ambas
   divisiones se simulan con el ruido del motor en esta variante: es el
   brazo completo ruido+evolucionada+refuerzo. */
function conducirArcoBoost(compInicial, strBase, boost, temporadas = 15) {
  const boostMap = {};   // id -> refuerzo adquirido (permanente)
  const strOf = (id, temp) => (strBase(id, temp || 1) || 50) + (boostMap[id] || 0);
  const comp = { primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() };
  const membresia = [new Set(comp.primera)];
  const semilla = new Set(compInicial.primera);
  for (let temp = 1; temp <= temporadas; temp++) {
    /* el refuerzo se adquiere al militar en Primera esta temporada */
    comp.primera.forEach(id => { if (id !== USER) boostMap[id] = Math.max(boostMap[id] || 0, boost); });
    const enPrimera = comp.primera.includes(USER);
    const divisionUser = enPrimera ? comp.primera : comp.segunda;
    const sinUser = divisionUser.filter(id => id !== USER);
    const tablaSim = simSeasonTable(sinUser.map(id => ({ id, str: strOf(id, temp) })), Math.random);
    const posUser = (temp === 1 && enPrimera) ? tablaSim.length : Math.floor((divisionUser.length - 3) / 2);
    tablaSim.splice(posUser, 0, USER);
    let down, up;
    if (enPrimera) {
      down = tablaSim.slice(-3);
      const tablaSeg = simSeasonTable(comp.segunda.map(id => ({ id, str: strOf(id, temp) })), Math.random);
      up = tablaSeg.slice(0, 3);
      comp.primera = comp.primera.filter(id => !down.includes(id)).concat(up);
      comp.segunda = comp.segunda.filter(id => !up.includes(id)).concat(down);
    } else {
      up = tablaSim.slice(0, 3);
      const tablaPri = simSeasonTable(comp.primera.map(id => ({ id, str: strOf(id, temp) })), Math.random);
      down = tablaPri.slice(-3);
      comp.primera = comp.primera.filter(id => !down.includes(id)).concat(up);
      comp.segunda = comp.segunda.filter(id => !up.includes(id)).concat(down);
    }
    membresia.push(new Set(comp.primera));
  }
  const m = metricas(membresia, semilla);
  m.strMediaIni = compInicial.primera.reduce((a, id) => a + strBase(id, 1), 0) / compInicial.primera.length;
  m.strMediaFin = comp.primera.reduce((a, id) => a + strOf(id, temporadas), 0) / comp.primera.length;
  return m;
}

console.log();
console.log('='.repeat(74));
console.log('BLOQUE G — robustez de era: el yo-yo y el brazo E en 2010/11 y 2024/25');
console.log('='.repeat(74));
/* La deuda es estructural (el mecanismo no depende de la época) pero la
   magnitud sí podría variar con la distribución de fuerzas de cada era.
   Se repite la medición de control y brazo E con las semillas reales de
   las otras dos eras con pack, mismas métricas, mismo arco. */
function medirEra(packFile, nArc = 100) {
  const seedE = require('../../public/data/seasons/' + packFile + '.json');
  const lgE = wr.leagues.find(l => l.pack === packFile);
  if (!lgE) { console.log('  ' + packFile + ': sin entrada en el registro — omitido'); return; }
  const descE = {};
  (lgE.teams || []).forEach(t => { descE[t.id] = t.strength; });
  (seedE.segunda || []).forEach(s => { descE[s.id] = s.strength; });
  const compE = {
    primera: (lgE.teams || []).map(t => t.id),
    segunda: (seedE.segunda || [])
      .map((s, i) => ({ id: s.id, strength: s.strength || 45, i }))
      .sort((a, b) => (b.strength - a.strength) || (a.i - b.i))
      .map(s => s.id),
  };
  /* cadena evolucionada de la era (determinista — una sola vez) */
  const mundo0 = JSON.parse(JSON.stringify(seedE));
  const poolE = EVP.namePoolOf(mundo0);
  const ctxE = { pool: poolE, taken: new Set(poolE.realNames), loans: new Map(), winterSeen: new Set() };
  const tray = {};
  const anota = (id, year, str) => { (tray[id] = tray[id] || {})[year] = str; };
  mundo0.clubs.forEach(c => anota(c.club_qid || c.club_wikipedia_title, 1, EVP.strengthOfSquad(c.squad)));
  const synE = {};
  const takenE = new Set(poolE.realNames);
  const y0 = parseInt(packFile.slice(6, 10), 10) || 2000;
  (seedE.segunda || []).forEach(s => {
    synE[s.id] = EVP.genSyntheticSquad(s.id, s.strength || 45, EVP.namePoolOf(mundo0), takenE);
    anota(s.id, 1, EVP.strengthOfSquad(synE[s.id]));
    anota(s.id, 2, EVP.strengthOfSquad(synE[s.id]));
  });
  let mundoE = mundo0;
  for (let k = 1; k <= 15; k++) {
    const step = EVP.evolveStep(mundoE, y0 + k, USER, new Set(), ctxE);
    mundoE = step.pack;
    mundoE.clubs.forEach(c => anota(c.club_qid || c.club_wikipedia_title, k + 1, EVP.strengthOfSquad(c.squad)));
    EVP.evolveSynSquads(synE, poolE, takenE);
    Object.keys(synE).forEach(id => anota(id, k + 2, EVP.strengthOfSquad(synE[id])));
  }
  const strEvoE = (id, temp) => {
    const t = tray[id];
    if (!t) return descE[id] || 50;
    const y = Math.max(1, Math.min(16, temp));
    return t[y] != null ? t[y] : (t[1] != null ? t[1] : descE[id] || 50);
  };
  const corridasC = [], corridasE = [];
  for (let arc = 0; arc < nArc; arc++) {
    corridasC.push(conducirArco({ primera: compE.primera.slice(), segunda: compE.segunda.slice() }, id => descE[id] || 50, 'estatico', Math.random));
    corridasE.push(conducirArco({ primera: compE.primera.slice(), segunda: compE.segunda.slice() }, strEvoE, 'sim', Math.random));
  }
  const pc = v => (100 * v).toFixed(1) + '%';
  const c = agregaMetricas(corridasC), e = agregaMetricas(corridasE);
  console.log(packFile + ':');
  console.log('  control:  tenure ' + c.tenureMedia.toFixed(2) + ' · t1 ' + pc(c.t1) + ' · t4+ ' + pc(c.t4) + ' · sup1 ' + pc(c.sup1) + ' · ret1 ' + pc(c.ret1) + ' · eternos ' + pc(c.eternosFrac));
  console.log('  brazo E:  tenure ' + e.tenureMedia.toFixed(2) + ' · t1 ' + pc(e.t1) + ' · t4+ ' + pc(e.t4) + ' · sup1 ' + pc(e.sup1) + ' · ret1 ' + pc(e.ret1) + ' · eternos ' + pc(e.eternosFrac) + ' · decaimiento ' + e.strMediaIni.toFixed(1) + '->' + e.strMediaFin.toFixed(1));
  console.log('  (real:    tenure 3.51 · t1 41.2% · t4+ 32.0% · sup1 61.8% · ret1 28.8% · eternos 25.9%)');
}
medirEra('ESP-LL-2010-11');
medirEra('ESP-LL-2024-25');

console.log();
console.log('='.repeat(74));
console.log('BLOQUE H — la otra configuración: usuario ESTABLE en Primera (la rotación de Segunda)');
console.log('='.repeat(74));
/* El mecanismo es simétrico: con el usuario en Primera la no observada
   es Segunda y lo que se juzga es quién SUBE (hoy: cabeza de cola FIFO —
   el recién descendido no puede volver en años, artefacto espejo del
   yo-yo). Mismo arco con el usuario clavado en mitad de tabla de Primera
   las 15 temporadas, control contra brazo E en la era casa. Las métricas
   leen la rotación de Primera igual — el retorno del descendido es aquí
   la textura clave (real: 28.8/42.3/51.7). */
{
  const nombreDe = {};
  (lgEntry.teams || []).forEach(t => { nombreDe[t.id] = t.name; });
  (seed.segunda || []).forEach(s => { nombreDe[s.id] = s.name; });
  /* trayectorias vivas de la era casa (la misma cadena del bloque E —
     se recomputa aquí por aislamiento de bloques, coste menor) */
  const mundo0 = JSON.parse(JSON.stringify(seed));
  const poolH = EVP.namePoolOf(mundo0);
  const ctxH = { pool: poolH, taken: new Set(poolH.realNames), loans: new Map(), winterSeen: new Set() };
  const trayH = {};
  const anotaH = (id, year, str) => { (trayH[id] = trayH[id] || {})[year] = str; };
  mundo0.clubs.forEach(c => anotaH(c.club_qid || c.club_wikipedia_title, 1, EVP.strengthOfSquad(c.squad)));
  const synH = {};
  const takenH = new Set(poolH.realNames);
  (seed.segunda || []).forEach(s => {
    synH[s.id] = EVP.genSyntheticSquad(s.id, s.strength || 45, EVP.namePoolOf(mundo0), takenH);
    anotaH(s.id, 1, EVP.strengthOfSquad(synH[s.id]));
  });
  let mundoH = mundo0;
  for (let k = 1; k <= 15; k++) {
    const step = EVP.evolveStep(mundoH, 2000 + k, USER, new Set(), ctxH);
    mundoH = step.pack;
    mundoH.clubs.forEach(c => anotaH(c.club_qid || c.club_wikipedia_title, k + 1, EVP.strengthOfSquad(c.squad)));
    EVP.evolveSynSquads(synH, poolH, takenH);
    Object.keys(synH).forEach(id => anotaH(id, k + 1, EVP.strengthOfSquad(synH[id])));
  }
  /* disponibilidad honesta con el usuario ESTABLE en Primera: los clubes
     de Segunda jamás entran en la liga del usuario — no tienen plantilla
     en el mundo (ni real ni sintética memorizada) y la simulación cae al
     descriptor estático. Los que bajan de Primera sí la tienen (su
     plantilla real evolucionada — el favorito que vuelve, la textura del
     bounce-back). Es exactamente lo que la implementación podría consultar. */
  const realesH = new Set(mundo0.clubs.map(c => c.club_qid || c.club_wikipedia_title));
  const strEvoH = (id, temp) => {
    if (!realesH.has(id)) return descStr[id] || 50;
    const t = trayH[id];
    if (!t) return descStr[id] || 50;
    const y = Math.max(1, Math.min(16, temp));
    return t[y] != null ? t[y] : (t[1] != null ? t[1] : descStr[id] || 50);
  };
  const corridasC = [], corridasE = [];
  for (let arc = 0; arc < NARC; arc++) {
    corridasC.push(conducirArco({ primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() }, id => descStr[id] || 50, 'estatico', Math.random, 15, 'estable'));
    corridasE.push(conducirArco({ primera: compInicial.primera.slice(), segunda: compInicial.segunda.slice() }, strEvoH, 'sim', Math.random, 15, 'estable'));
  }
  const pc = v => (100 * v).toFixed(1) + '%';
  const c = agregaMetricas(corridasC), e = agregaMetricas(corridasE);
  console.log('control (cabeza de cola FIFO):  tenure ' + c.tenureMedia.toFixed(2) + ' · t1 ' + pc(c.t1) + ' · t4+ ' + pc(c.t4) + ' · sup1 ' + pc(c.sup1) + ' · ret1/2/3 ' + pc(c.ret1) + '/' + pc(c.ret2) + '/' + pc(c.ret3) + ' · eternos ' + pc(c.eternosFrac));
  console.log('brazo E (simulación viva):      tenure ' + e.tenureMedia.toFixed(2) + ' · t1 ' + pc(e.t1) + ' · t4+ ' + pc(e.t4) + ' · sup1 ' + pc(e.sup1) + ' · ret1/2/3 ' + pc(e.ret1) + '/' + pc(e.ret2) + '/' + pc(e.ret3) + ' · eternos ' + pc(e.eternosFrac));
  console.log('(real:                          tenure 3.51 · t1 41.2% · t4+ 32.0% · sup1 61.8% · ret1/2/3 28.8/42.3/51.7 · eternos 25.9%)');
}
