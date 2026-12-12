/* mide-medias-brazos.mjs — MEDICIÓN DE BRAZOS del slice 12 de entre-
   temporadas (evolución de medias por rendimiento). NO es un smoke ni
   toca el pipeline: prototipa la modulación candidata sobre la evolución
   VIVA en node, en bucle acoplado a T+10, siguiendo el protocolo del
   tronco (medición de brazos → parámetros cerrados → implementación).

   El bucle acoplado por réplica y brazo, exactamente la causalidad del
   juego real:
     1. se SIMULA la temporada con las plantillas vivas del mundo —
        réplica del modelo exacto de league.js para partidos sin usuario:
        strength estático del registro + U(-2,2), r = sh/sa,
        lh = 1.3·r³·1.1, la = 1.2·(1/r)³·0.92, goles ~ poisson(clamp(l,.15,4)),
        atribución ponderada pos×med con pool w = max(1, round(weight·(0.6+med/100)·4)),
        weight = {POR:.05, DEF:1, MED:3, DEL:6}; el Zamora lo acumula el
        portero de mayor media de cada club (pj++, gc+=goles recibidos).
     2. se deriva el DIGEST de la temporada: umbrales por cuantiles de la
        propia demarcación con mínimos absolutos (los candidatos a cerrar).
     3. se EVOLUCIONA el mundo con la evolution.js viva (evolveStep —
        mercado interior activo, determinista) y la modulación se aplica
        post-hoc sobre el paso: ajuste entero del digest sumado al delta
        de la curva con las reglas cerradas del diseño (cap total [−4,+5],
        techo pot duro, en CRECIMIENTO el total nunca baja de 0, en
        DECLIVE nunca sube de +1). post-hoc es exacto para las medias:
        el paso de curva se mide jugador a jugador y el ajuste se suma
        con las mismas caps que tendrá la implementación en medStep.
     4. repetir diez temporadas.

   MEDIDAS PAREADAS: la misma serie de semillas de temporada alimenta a
   todos los brazos (resultados de partidos idénticos entre brazos; solo
   cambia a quién se atribuyen los goles cuando las plantillas divergen)
   — las diferencias brazo−control son casi puramente la modulación, con
   varianza mínima. La evolución es determinista por hash y no consume
   el stream aleatorio.

   Simplificaciones documentadas del escenario limpio (ninguna afecta a
   la dinámica que se mide):
   · Liga cerrada de los 20 reales de la semilla — sin rotación de
     ascensos (depende de resultados del usuario) ni sintéticos de
     ascenso (fuera de la modulación por diseño). Los sintéticos de
     CANTERA regenerada sí están dentro: debutan y evolucionan por la
     maquinaria normal.
   · Sin usuario: los 20 clubes comercian todos (la cuarentena del club
     del usuario no cambia la dinámica de la modulación, solo la mezcla).
   · Duplicado preexistente de la semilla (Q10547163, Jonathan López en
     Numancia y Valencia — documentado en AGENTS.md) excluido del digest:
     mediría dos veces al mismo qid.
   · Los porteros NO se modulan en ningún brazo de esta medición: su
     única señal (gc/pj) es propiedad del equipo, no del portero — la
     sección 0 mide esa dependencia y documenta la decisión con datos.

   Brazos:
   · control — curva pura, exactamente el juego de hoy.
   · q5 — quintiles (p80/p20) por demarcación sobre la población entera
     de la liga, con mínimos absolutos; excelente +2 en el extremo p97.
   · d9 — deciles apretados (p90/p10), mismos mínimos; excelente +2 p98.

   Uso: node tools/visual/mide-medias-brazos.mjs [N]  (N réplicas, 24 por
   defecto; cada réplica son 10 temporadas simuladas + 10 pasos de
   evolución por brazo). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const world = require('../../public/data/world.json');
const YEAR0 = 2000;
const ANOS = 10;
const NREP = Math.max(4, Number(process.argv[2]) || 24);
const DUP_QID = 'Q10547163';   // duplicado preexistente de la semilla — excluido del digest

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const medOf = p => Math.round((p.pcf || {}).media || 60);
const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
const idOf = p => p.qid || p.name;
const keyOf = c => c.club_qid || c.club_wikipedia_title;

const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
const std = xs => { const m = mean(xs); return xs.length ? Math.sqrt(mean(xs.map(x => (x - m) * (x - m)))) : 0; };
const se = xs => std(xs) / Math.sqrt(Math.max(1, xs.length));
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
const pm = (m, s) => (m >= 0 ? '+' : '') + f2(m) + '±' + f2(s);

/* PRNG sembrado (mulberry32) — el control total del stream de la
   simulación es lo que hace pareadas las medidas entre brazos. */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function poissonRng(lambda, rng) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rng(); } while (p > L);
  return k - 1;
}

/* ==================================================================
   ESCENARIO FIJO — fuerzas del registro (estáticas en el juego real a
   lo largo de la carrera: packboot deriva teams con rt.strength del
   registro en cada arranque, verificado en la lectura del slice) y
   calendario round-robin idéntico al del motor.
   ================================================================== */
const reg = world.leagues.find(l => l.pack === 'ESP-LL-2000-01');
const FUERZA = {};
reg.teams.forEach(t => { FUERZA[t.id] = t.strength; });
const IDS = seed.clubs.map(c => keyOf(c));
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
const SCHED = buildSchedule(IDS);

/* Simula UNA temporada sobre las plantillas vivas del mundo. Devuelve
   goles por id de jugador y el acumulado Zamora por portero titular
   (el de mayor media de cada club, exactamente keeperOf del motor). */
function simTemporada(mundo, rng) {
  const equipos = {};
  mundo.clubs.forEach(c => {
    const key = keyOf(c);
    const roster = (c.squad || []).map(p => ({
      id: idOf(p), pos: p.position, med: medOf(p),
      w: Math.max(1, Math.round(({ POR: 0.05, DEF: 1, MED: 3, DEL: 6 }[p.position] || 1) * (0.6 + medOf(p) / 100) * 4)),
    }));
    const pool = [];
    roster.forEach(p => { for (let i = 0; i < p.w; i++) pool.push(p.id); });
    let keeper = null;
    roster.forEach(p => { if (p.pos === 'POR' && (!keeper || p.med > keeper.med)) keeper = p; });
    equipos[key] = { strength: FUERZA[key] || 60, pool, keeper: keeper ? keeper.id : null };
  });
  const rand = (a, b) => a + rng() * (b - a);
  const goles = {};    // id jugador -> goles en la temporada
  const zam = {};      // clubKey -> {id, pj, gc}
  SCHED.forEach(round => round.forEach(m => {
    const H = equipos[m.h], A = equipos[m.a];
    const sh = H.strength + rand(-2, 2), sa = A.strength + rand(-2, 2);
    const r = sh / sa;
    const lh = clamp(1.3 * Math.pow(r, 3) * 1.1, 0.15, 4);
    const la = clamp(1.2 * Math.pow(1 / r, 3) * 0.92, 0.15, 4);
    const hg = poissonRng(lh, rng), ag = poissonRng(la, rng);
    const attrib = (team, n) => {
      for (let i = 0; i < n; i++) {
        const id = team.pool[Math.floor(rng() * team.pool.length)];
        goles[id] = (goles[id] || 0) + 1;
      }
    };
    attrib(H, hg); attrib(A, ag);
    if (H.keeper) { const z = zam[m.h] || (zam[m.h] = { id: H.keeper, pj: 0, gc: 0 }); z.pj++; z.gc += ag; }
    if (A.keeper) { const z = zam[m.a] || (zam[m.a] = { id: A.keeper, pj: 0, gc: 0 }); z.pj++; z.gc += hg; }
  }));
  return { goles, zam };
}

/* ==================================================================
   PARÁMETROS CANDIDATOS — los brazos. Estructura:
   · qHi/qLo: cuantiles (%) de la distribución de goles de la demarcación
     en la propia temporada simulada (población: TODOS los jugadores de
     campo de la liga, ceros incluidos — el cero del delantero es señal).
   · minHi/minEx: mínimos absolutos de goles para destacado/excelente —
     la guarda de honestidad (un defensa con 5 es temporada top; un
     delantero con 5 no).
   · qEx: cuantil del extremo para el +2.
   · pobres: demarcaciones con ajuste negativo por sequía de goles (un
     defensa sin goles NO es señal — es lo normal).
   · Suelo rival −1: la señal de goles es demasiado ruidosa para decretar
     desastre individual −2 — el quinto bajo de la demarcación ya es el
     veredicto duro que la abstracción permite; el −2 queda reservado a
     la señal rica del usuario (minutos+prensa+goles, implementación).
   ================================================================== */
/* Sobre los negativos — el hallazgo de la primera pasada (documentado en
   el veredicto): el quintil bajo de goles está POBLADO de suplentes sin
   minutos (la atribución reparte entre toda la plantilla y los de baja
   media apenas huelen el balón), no de titulares que rinden mal. Castigar
   en bloque el quintil bajo era doble castigo al pobre (pobre-más-pobre:
   −30% de los MED castigados por temporada, depresión diferencial de la
   demarcación) y además inhonesto en la ficción: no jugar no es una mala
   temporada — es no-temporada, la misma regla de honestidad del usuario.
   La guarda de expectativa (variantes q5x/d9x): la sequía solo es señal
   cuando había EXPECTATIVA de goles — el jugador con media igual o
   superior a la mediana de su demarcación en la liga viva (autoadaptativa)
   es un titular de la ficción por su peso en el pool; que él se quede
   seco sí es la mala temporada observable. El suplente de baja media sin
   goles queda como lo que es: sin señal, sin ajuste. */
const BRAZOS = {
  control: null,
  q5: {
    qHi: 80, qLo: 20, qEx: 97,
    minHi: { DEF: 3, MED: 4, DEL: 7 },
    minEx: { DEF: 5, MED: 7, DEL: 11 },
    pobres: { MED: true, DEL: true },
    expectativa: false,
  },
  q5x: {
    qHi: 80, qLo: 20, qEx: 97,
    minHi: { DEF: 3, MED: 4, DEL: 7 },
    minEx: { DEF: 5, MED: 7, DEL: 11 },
    pobres: { MED: true, DEL: true },
    expectativa: true,
  },
  d9x: {
    qHi: 90, qLo: 10, qEx: 98,
    minHi: { DEF: 3, MED: 4, DEL: 7 },
    minEx: { DEF: 5, MED: 7, DEL: 11 },
    pobres: { MED: true, DEL: true },
    expectativa: true,
  },
};

/* Deriva el digest de una temporada simulada: id jugador → ajuste entero.
   Los cuantiles se computan sobre la población de la demarcación de la
   liga viva (autoadaptativos a la escala de goles del mundo — diseño). */
function digestRival(mundo, sim, par) {
  const porPos = { DEF: [], MED: [], DEL: [] };
  const medPos = { DEF: [], MED: [], DEL: [] };
  const gDe = {};
  mundo.clubs.forEach(c => (c.squad || []).forEach(p => {
    if (p.position === 'POR') return;
    const id = idOf(p);
    const g = sim.goles[id] || 0;
    gDe[id] = g;
    if (porPos[p.position]) {
      porPos[p.position].push(g);
      medPos[p.position].push(medOf(p));
    }
  }));
  const umb = {};
  ['DEF', 'MED', 'DEL'].forEach(pos => {
    umb[pos] = {
      hi: pct(porPos[pos], par.qHi),
      lo: pct(porPos[pos], par.qLo),
      ex: pct(porPos[pos], par.qEx),
      medMediana: pct(medPos[pos], 50),
    };
  });
  const digest = new Map();
  mundo.clubs.forEach(c => (c.squad || []).forEach(p => {
    if (p.position === 'POR') return;
    const id = idOf(p);
    if (id === DUP_QID) return;
    const g = gDe[id] || 0;
    const u = umb[p.position];
    let adj = 0;
    if (g >= Math.max(u.ex, par.minEx[p.position])) adj = 2;
    else if (g >= Math.max(u.hi, par.minHi[p.position])) adj = 1;
    else if (par.pobres[p.position] && g <= u.lo) {
      /* guarda de expectativa: la sequía solo es señal en el titular de
         la ficción (media en la mitad alta de su demarcación) — el
         suplente de baja media sin goles es no-temporada, no fracaso */
      if (!par.expectativa || medOf(p) >= u.medMediana) adj = -1;
    }
    if (adj) digest.set(id, adj);
  }));
  return { digest, umb, gDe };
}

/* Réplica exacta de evolveParams (evolution.js) para el EXTRA de la
   modulación — el paso de curva ya aplicó la suya dentro de evolveStep;
   aquí solo acompaña el incremento post-hoc con la misma ley física. */
function evolveParamsRep(params, dm) {
  if (!params || !dm) return params || null;
  const out = { ...params };
  const phys = ['VE', 'RE', 'AG'];
  Object.keys(out).forEach(k => {
    const isPhys = phys.includes(k);
    const mag = dm > 0
      ? Math.ceil(dm * (isPhys ? 0.7 : 0.9))
      : Math.floor(dm * (isPhys ? 1.3 : 0.8));
    if (mag) out[k] = clamp((out[k] || 50) + mag, 20, 99);
  });
  return out;
}

/* UNA réplica del bucle acoplado para UN brazo. Devuelve la trayectoria
   anual de métricas. semillaRep fija el stream de temporadas — idéntico
   entre brazos para la medida pareada. */
function correBrazo(nombreBrazo, semillaRep) {
  const par = BRAZOS[nombreBrazo];
  let mundo = JSON.parse(JSON.stringify(seed));
  /* contexto de la regeneración de cantera exactamente como evolvePack:
     pool de la semilla y unicidad compartida persistente entre pasos */
  const pool = EVP.namePoolOf(mundo);
  const taken = new Set(pool.realNames);
  const ctx = { pool, taken, mineNames: new Set(), winterFn: null };  // instrumento del brazo original: invierno apagado para no confundir la medida
  const mine = new Set();

  const tray = [];
  for (let t = 0; t < ANOS; t++) {
    /* 1. la temporada se juega con las plantillas vivas */
    const rng = mulberry32(semillaRep * 7919 + t * 131 + 17);
    const sim = simTemporada(mundo, rng);

    /* 2. digest de la temporada (solo brazos modulados) */
    const dg = par ? digestRival(mundo, sim, par) : { digest: new Map(), umb: null, gDe: sim.goles };

    /* 3. snapshot pre-paso para medir el delta de la curva jugador a
       jugador — la fase que gobierna medStep es la almacenada antes del
       paso (evolvePlayer la reevalúa después, como en el juego real) */
    const antes = new Map();
    mundo.clubs.forEach(c => (c.squad || []).forEach(p => {
      const id = idOf(p);
      if (id === DUP_QID) return;
      antes.set(id, {
        med: medOf(p), pot: potOf(p), pos: p.position, age: p.age_in_season || 30,
        phase: (p.pcf || {}).career_phase || ((p.age_in_season || 30) <= 23 ? 'CRECIMIENTO' : (p.age_in_season || 30) <= 30 ? 'PRIME' : 'DECLIVE'),
      });
    }));

    /* 4. el paso anual con la evolution.js viva — mercado interior
       activo (sin clave marketFn corre el de serie, determinista) */
    const paso = EVP.evolveStep(mundo, YEAR0 + 1 + t, null, mine, ctx);

    /* 5. modulación post-hoc — exacta en medias contra las reglas del
       diseño cerrado: ajuste entero sumado al delta de la curva, cap
       total anual [−4,+5], techo pot duro, el joven nunca pierde (suelo
       0 en CRECIMIENTO), el veterano nunca crece más de +1 (DECLIVE). */
    const contAdj = { p2: 0, p1: 0, m1: 0, n0: 0, porPos: { DEF: { p: 0, n: 0, z: 0 }, MED: { p: 0, n: 0, z: 0 }, DEL: { p: 0, n: 0, z: 0 }, POR: { p: 0, n: 0, z: 0 } } };
    const deltasPrime = [], deltasCrec = [], deltasDecl = [];
    const ajusteVsMed = { DEL: { med: [], adj: [] }, MED: { med: [], adj: [] } };
    paso.pack.clubs.forEach(c => (c.squad || []).forEach(p => {
      const id = idOf(p);
      if (id === DUP_QID) return;
      const prev = antes.get(id);
      if (!prev) return;   // debutante del paso: no jugó la temporada
      const medCurva = medOf(p);
      const deltaCurva = medCurva - prev.med;
      const adj = dg.digest.get(id) || 0;
      let total = clamp(deltaCurva + adj, -4, 5);
      if (prev.phase === 'CRECIMIENTO') total = Math.max(total, 0);
      if (prev.phase === 'DECLIVE') total = Math.min(total, 1);
      let target = prev.med + total;
      if (total > 0) target = Math.min(target, prev.pot);
      target = clamp(target, 40, 99);
      const extra = target - medCurva;
      if (extra) {
        p.pcf.media = target;
        p.pcf.params = evolveParamsRep(p.pcf.params, extra);
      }
      const deltaTotal = target - prev.med;
      if (prev.phase === 'PRIME') deltasPrime.push(deltaTotal);
      else if (prev.phase === 'CRECIMIENTO') deltasCrec.push(deltaTotal);
      else deltasDecl.push(deltaTotal);
      if (par && prev.pos !== 'POR') {
        const cc = contAdj.porPos[prev.pos];
        if (adj > 0) { contAdj[adj === 2 ? 'p2' : 'p1']++; cc.p++; }
        else if (adj < 0) { contAdj.m1++; cc.n++; }
        else { contAdj.n0++; cc.z++; }
        if (prev.pos === 'DEL' || prev.pos === 'MED') {
          ajusteVsMed[prev.pos].med.push(prev.med);
          ajusteVsMed[prev.pos].adj.push(adj);
        }
      }
    }));
    mundo = paso.pack;

    /* 6. métricas de salud del mundo tras el paso */
    const meds = [], porPosMed = { POR: [], DEF: [], MED: [], DEL: [] };
    const medClub = [], minSize = [99], malPor = [0];
    mundo.clubs.forEach(c => {
      const ms = (c.squad || []).map(p => medOf(p));
      meds.push(...ms);
      if (ms.length < minSize[0]) minSize[0] = ms.length;
      const pors = (c.squad || []).filter(p => p.position === 'POR').length;
      if (pors < 2) malPor[0]++;
      if (ms.length) medClub.push(mean(ms));
      (c.squad || []).forEach(p => { if (porPosMed[p.position]) porPosMed[p.position].push(medOf(p)); });
    });
    /* concentración de talento: share de jugadores med≥80 en los cuatro
       clubes de mayor fuerza estática del registro */
    const top4 = IDS.slice().sort((a, b) => (FUERZA[b] || 0) - (FUERZA[a] || 0)).slice(0, 4);
    let cracks = 0, cracksTop = 0;
    mundo.clubs.forEach(c => {
      const esTop = top4.includes(keyOf(c));
      (c.squad || []).forEach(p => {
        if (medOf(p) >= 80) { cracks++; if (esTop) cracksTop++; }
      });
    });
    /* correlación med↔goles de la temporada jugada dentro de demarcación
       — el bucle rico-más-rico visible: si la modulación lo amplifica,
       crece respecto al control año a año */
    const corrPos = {};
    ['DEL', 'MED'].forEach(pos => {
      const mm = [], gg = [];
      antes.forEach((v, id) => {
        if (v.pos !== pos) return;
        mm.push(v.med);
        gg.push(sim.goles[id] || 0);
      });
      corrPos[pos] = corr(mm, gg);
    });
    tray.push({
      t,
      mediaLiga: mean(meds),
      medPos: Object.fromEntries(Object.keys(porPosMed).map(k => [k, mean(porPosMed[k])])),
      stdPrime: std(deltasPrime), stdCrec: std(deltasCrec), stdDecl: std(deltasDecl),
      nPrime: deltasPrime.length,
      minSize: minSize[0], malPor: malPor[0],
      shareCracksTop: cracks ? cracksTop / cracks : 0,
      stdMedClub: std(medClub),
      corrMedGoles: corrPos,
      contAdj,
      corrAdjMed: {
        DEL: corr(ajusteVsMed.DEL.med, ajusteVsMed.DEL.adj),
        MED: corr(ajusteVsMed.MED.med, ajusteVsMed.MED.adj),
      },
      umb: dg.umb,
    });
  }
  return tray;
}

/* ==================================================================
   SECCIÓN 0 — la escala de goles por demarcación en una temporada tipo
   de la semilla (documenta los mínimos absolutos candidatos) y el sesgo
   de la señal de porteros contra la fuerza del club (documenta la
   exclusión de los porteros de la modulación rival).
   ================================================================== */
console.log('=== MEDICIÓN DE BRAZOS — SLICE 12 · EVOLUCIÓN DE MEDIAS POR RENDIMIENTO ===');
console.log('réplicas por brazo:', NREP, '| años por réplica:', ANOS, '| medidas pareadas por semilla de temporada');
console.log('');
console.log('--- SECCIÓN 0: escala de goles y señal de porteros en la temporada semilla ---');
{
  const porPosG = { DEF: [], MED: [], DEL: [] };
  const ratios = [], fuerzasK = [];
  const N0 = 60;
  for (let s = 0; s < N0; s++) {
    const sim = simTemporada(JSON.parse(JSON.stringify(seed)), mulberry32(9000 + s));
    seed.clubs.forEach(c => (c.squad || []).forEach(p => {
      if (porPosG[p.position]) porPosG[p.position].push(sim.goles[idOf(p)] || 0);
    }));
    Object.keys(sim.zam).forEach(k => {
      const z = sim.zam[k];
      ratios.push(z.gc / Math.max(1, z.pj));
      fuerzasK.push(FUERZA[k] || 60);
    });
  }
  console.log('distribución de goles por demarcación en la semilla (N=' + N0 + ' temporadas — cada jugador aporta su media):');
  ['DEF', 'MED', 'DEL'].forEach(pos => {
    const xs = porPosG[pos];
    console.log('  ' + pos.padEnd(4), 'p20=' + f2(pct(xs, 20)), 'p50=' + f2(pct(xs, 50)), 'p80=' + f2(pct(xs, 80)), 'p90=' + f2(pct(xs, 90)), 'p97=' + f2(pct(xs, 97)), 'p98=' + f2(pct(xs, 98)), 'max=' + f2(Math.max(...xs)), '| media', f2(mean(xs)));
  });
  console.log('señal de porteros: corr(ratio gc/pj, fuerza estática del club) =', f2(corr(ratios, fuerzasK)),
    '— cuánto de la señal es el EQUIPO y no el portero (negativa fuerte = sesgo puro: a los grandes les caen menos)');
  const mR = mean(ratios);
  console.log('  ratio medio de la liga:', f2(mR), '| bandas candidatas: destacado ≤', f2(mR * 0.8), '| castigado ≥', f2(mR * 1.2));
  const grandes = ratios.filter((_, i) => fuerzasK[i] >= 78), chicos = ratios.filter((_, i) => fuerzasK[i] <= 68);
  console.log('  ratio medio en clubes grandes (s≥78):', f2(mean(grandes)), '| en chicos (s≤68):', f2(mean(chicos)), '— la separación es del equipo, no del portero');
}
console.log('');

/* ==================================================================
   EL BUCLE — N réplicas por brazo, pareadas por semilla de temporada.
   ================================================================== */
console.log('--- BUCLE ACOPLADO T+' + ANOS + ' — brazos: ' + Object.keys(BRAZOS).join(' / ') + ' ---');
const t0 = Date.now();
const nombres = Object.keys(BRAZOS);
const res = {};   // brazo -> réplicas -> trayectoria
nombres.forEach(b => { res[b] = []; });
for (let r = 0; r < NREP; r++) {
  nombres.forEach(b => {
    res[b].push(correBrazo(b, 1000 + r));
  });
  if ((r + 1) % 6 === 0) console.log('  …réplicas ' + (r + 1) + '/' + NREP + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + 's)');
}
console.log('completado en', ((Date.now() - t0) / 1000).toFixed(1) + 's');
console.log('');

/* agregación: para cada año y métrica, media entre réplicas; la
   DIFERENZA PAREADA brazo−control por réplica es la medida decisiva. */
function aggMetrica(fn) {
  const out = {};
  nombres.forEach(b => {
    out[b] = [];
    for (let t = 0; t < ANOS; t++) {
      const xs = res[b].map(rep => fn(rep[t]));
      out[b].push({ mean: mean(xs), se: se(xs) });
    }
  });
  return out;
}
function aggPareada(fn) {
  /* diff brazo−control por réplica y año — misma semilla de temporada */
  const out = {};
  nombres.filter(b => b !== 'control').forEach(b => {
    out[b] = [];
    for (let t = 0; t < ANOS; t++) {
      const xs = res[b].map((rep, i) => fn(res[b][i][t]) - fn(res.control[i][t]));
      out[b].push({ mean: mean(xs), se: se(xs) });
    }
  });
  return out;
}

console.log('--- INFLACIÓN DE LA MEDIA DE LA LIGA (techo de diseño: |±1| contra control a T+' + ANOS + ') ---');
{
  const ag = aggMetrica(x => x.mediaLiga);
  const dif = aggPareada(x => x.mediaLiga);
  console.log('media de la liga por año (media entre réplicas):');
  console.log('  año        ' + nombres.map(b => b.padStart(9)).join(''));
  for (let t = 0; t < ANOS; t++) {
    console.log('  T+' + String(t + 1).padEnd(9) + nombres.map(b => f2(ag[b][t].mean).padStart(9)).join(''));
  }
  console.log('diferencia pareada brazo−control (la que decide):');
  Object.keys(dif).forEach(b => {
    console.log('  ' + b + ': T+' + ANOS + ' ' + pm(dif[b][ANOS - 1].mean, dif[b][ANOS - 1].se) + ' | trayectoria ' + dif[b].map((d, i) => 'T+' + (i + 1) + ' ' + (d.mean >= 0 ? '+' : '') + f2(d.mean)).join(' '));
  });
}
console.log('');

console.log('--- DISPERSIÓN RESULTANTE EN PRIME (objetivo de diseño: std ~1.5-2.5 — hoy ~0.4, la realidad 2.4) ---');
{
  const ag = aggMetrica(x => x.stdPrime);
  console.log('std del delta anual de jugadores en PRIME por año:');
  console.log('  año        ' + nombres.map(b => b.padStart(9)).join(''));
  for (let t = 0; t < ANOS; t++) {
    console.log('  T+' + String(t + 1).padEnd(9) + nombres.map(b => f2(ag[b][t].mean).padStart(9)).join(''));
  }
  const agC = aggMetrica(x => x.stdCrec), agD = aggMetrica(x => x.stdDecl);
  console.log('std deltas CRECIMIENTO / DECLIVE en T+' + ANOS + ': ' + nombres.map(b => b + ' ' + f2(agC[b][ANOS - 1].mean) + '/' + f2(agD[b][ANOS - 1].mean)).join(' | '));
}
console.log('');

console.log('--- BUCLE RICO-MÁS-RICO (corr med↔goles dentro de demarcación — no puede crecer respecto al control) ---');
{
  const ag = aggMetrica(x => x.corrMedGoles.DEL);
  const dif = aggPareada(x => x.corrMedGoles.DEL);
  console.log('corr(med, goles) DEL por año:');
  console.log('  año        ' + nombres.map(b => b.padStart(9)).join(''));
  for (let t = 0; t < ANOS; t++) {
    console.log('  T+' + String(t + 1).padEnd(9) + nombres.map(b => f2(ag[b][t].mean).padStart(9)).join(''));
  }
  Object.keys(dif).forEach(b => {
    console.log('  diff pareada ' + b + ': T+' + ANOS + ' ' + pm(dif[b][ANOS - 1].mean, dif[b][ANOS - 1].se));
  });
  const agAdj = aggMetrica(x => x.corrAdjMed.DEL);
  nombres.filter(b => b !== 'control').forEach(b => {
    console.log('  corr(med, ajuste recibido) DEL en ' + b + ' — ¿los ricos cobran más ajustes positivos? T+' + ANOS + ': ' + f2(agAdj[b][ANOS - 1].mean) + ' (positiva fuerte = el bucle alimentado)');
  });
}
console.log('');

console.log('--- CONCENTRACIÓN DE TALENTO Y SALUD DEL MUNDO ---');
{
  const agS = aggMetrica(x => x.shareCracksTop);
  const agC = aggMetrica(x => x.stdMedClub);
  const difS = aggPareada(x => x.shareCracksTop);
  console.log('share de cracks med≥80 en los 4 clubes más fuertes (T+' + ANOS + '): ' + nombres.map(b => b + ' ' + f2(agS[b][ANOS - 1].mean)).join(' | '));
  Object.keys(difS).forEach(b => {
    console.log('  diff pareada share ' + b + ' a T+' + ANOS + ': ' + pm(difS[b][ANOS - 1].mean, difS[b][ANOS - 1].se) + ' (positiva = más concentración que el control)');
  });
  console.log('dispersión de medias ENTRE clubes (std de la media de plantilla — el colapso estructural medido de la línea): ' + nombres.map(b => b + ' ' + f2(agC[b][ANOS - 1].mean)).join(' | '));
  const agMin = aggMetrica(x => x.minSize), agPor = aggMetrica(x => x.malPor);
  console.log('salud posicional T+' + ANOS + ': minSize de plantilla ' + nombres.map(b => b + ' ' + f2(agMin[b][ANOS - 1].mean)).join(' | ') + ' | clubes con <2 porteros ' + nombres.map(b => b + ' ' + f2(agPor[b][ANOS - 1].mean)).join(' | '));
}
console.log('');

console.log('--- INFLACIÓN DIFERENCIAL POR POSICIÓN (los goles son la señal — ¿se separan los delanteros?) ---');
{
  ['DEL', 'MED', 'DEF', 'POR'].forEach(pos => {
    const dif = aggPareada(x => x.medPos[pos]);
    const ag = aggMetrica(x => x.medPos[pos]);
    console.log('  ' + pos + ': media T+' + ANOS + ' control ' + f2(ag.control[ANOS - 1].mean) + ' | diffs pareadas ' + Object.keys(dif).map(b => b + ' ' + pm(dif[b][ANOS - 1].mean, dif[b][ANOS - 1].se)).join(' | '));
  });
}
console.log('');

console.log('--- TEXTURA DE LA MODULACIÓN (cuántos ajustes se reparten — el grueso debe ser 0: la curva sola) ---');
nombres.filter(b => b !== 'control').forEach(b => {
  /* agregado de todas las réplicas y años — la tasa estable de la casa */
  let p2 = 0, p1 = 0, m1 = 0, n0 = 0;
  const posAgg = { DEF: { p: 0, n: 0, z: 0 }, MED: { p: 0, n: 0, z: 0 }, DEL: { p: 0, n: 0, z: 0 } };
  res[b].forEach(rep => rep.forEach(an => {
    p2 += an.contAdj.p2; p1 += an.contAdj.p1; m1 += an.contAdj.m1; n0 += an.contAdj.n0;
    ['DEF', 'MED', 'DEL'].forEach(pos => {
      posAgg[pos].p += an.contAdj.porPos[pos].p;
      posAgg[pos].n += an.contAdj.porPos[pos].n;
      posAgg[pos].z += an.contAdj.porPos[pos].z;
    });
  }));
  const tot = p2 + p1 + m1 + n0;
  console.log('  ' + b + ': +2 ' + f2(100 * p2 / tot) + '% | +1 ' + f2(100 * p1 / tot) + '% | 0 ' + f2(100 * n0 / tot) + '% | −1 ' + f2(100 * m1 / tot) + '% (de los jugador-temporada con paso)');
  ['DEF', 'MED', 'DEL'].forEach(pos => {
    const a = posAgg[pos], tt = a.p + a.n + a.z;
    console.log('    ' + pos + ': positivos ' + f2(100 * a.p / tt) + '% | negativos ' + f2(100 * a.n / tt) + '% | sin ajuste ' + f2(100 * a.z / tt) + '%');
  });
  /* umbrales medios reales resultantes — la escala autoadaptativa */
  const umbT = res[b][0][0].umb;
  if (umbT) console.log('    umbrales año 1 réplica 1 — ' + ['DEF', 'MED', 'DEL'].map(pos => pos + ' lo=' + f2(umbT[pos].lo) + ' hi=' + f2(umbT[pos].hi) + ' ex=' + f2(umbT[pos].ex)).join(' | '));
});
console.log('');
console.log('=== FIN DE LA MEDICIÓN — el veredicto cierra los parámetros en docs/ENTRE-TEMPORADAS.md slice 12 ===');
