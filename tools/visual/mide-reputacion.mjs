/* mide-reputacion.mjs — MEDICIÓN de la reputación derivada para el diseño
   de sus consumidores reales (deuda explícita de docs/ENTRE-TEMPORADAS.md:
   «estado sin consumidor es mentira en reposo»). NO es un smoke de UI ni
   toca el juego: es el instrumento node de la línea, hermano de
   mide-invierno/mide-tactica-real. Los fallos son solo por incoherencia
   interna (determinismo, rangos, signos rotos); la separación pequeña o
   grande entre arquetipos es el DATO buscado, nunca un fallo.

   Preguntas que responde la ejecución:
   1. ¿En qué escala vive la fuerza de plantilla del mundo compuesto
      (strengthOfSquad de los clubes IA, T+0..T+10)? — el rango de la
      comparación honesta.
   2. ¿Qué posición esperada da la fuerza según la evidencia real del
      arranque (pp del pack × strength del registro)?
   3. ¿Cuánto añade la memoria de resultados (career.history/palmares)
      sobre la plantilla pura — separación entre arquetipos de carrera
      reproducibles (campeón sostenido, grande irregular, yo-yo, menor
      sin títulos, proyecto ascendente) bajo fórmulas candidatas?
   4. ¿Qué reputación inicial T0 sale del arranque sin estado nuevo
      (strength + pos_prev real del pack)?
   5. Calibración de consumidores sobre el mercado real 2000/01: tasas
      de aceptación de fichaje por club usuario y modulación del rechazo
      de renovación — umbrales candidatos con números encima de la mesa.

   Uso: node tools/visual/mide-reputacion.mjs */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;

const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const world = require('../../public/data/world.json');
const lgEntry = world.leagues.find(l => l.name === 'La Liga' && l.season === '2000/2001');
const strengthRegistro = {};
(lgEntry.teams || []).forEach(t => { strengthRegistro[t.id] = t.strength; });

const MAD_QID = seed.clubs.find(c => (c.club_name || '').includes('Real Madrid')).club_qid;
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const medOf = p => Math.round((p.pcf || {}).media || 60);

const fails = [];
const ok = (m) => { console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };

/* ==================================================================
   PARTE 1 — ESCALA VIVA DE REFERENCIA: la distribución de
   strengthOfSquad en el mundo compuesto, T+0..T+10. El club del
   usuario (Madrid) queda en cuarentena: lo que se mide es el mundo IA.
   ================================================================== */
console.log('== 1. escala viva de strengthOfSquad en el mundo compuesto (La Liga 2000/01) ==');

function nuevaCtx() {
  const pool = EVP.namePoolOf(seed);
  return {
    pool,
    taken: new Set(pool.realNames),
    mineNames: new Set(),
    loans: new Map(),
    winterSeen: new Set(),
    intlByYear: loadIntlByYearRange(2000, 2010),
  };
}

function componeMundo(years) {
  const ctx = nuevaCtx();
  let mundo = JSON.parse(JSON.stringify(seed));
  const serie = [];
  serie.push({ year: 2000, clubs: mundo.clubs.map(c => ({ key: keyOf(c), name: c.club_name, s: EVP.strengthOfSquad(c.squad) })) });
  for (let k = 1; k <= years; k++) {
    const step = EVP.evolveStep(mundo, 2000 + k, MAD_QID, new Set(), ctx);
    mundo = step.pack;
    serie.push({ year: 2000 + k, clubs: mundo.clubs.map(c => ({ key: keyOf(c), name: c.club_name, s: EVP.strengthOfSquad(c.squad) })) });
  }
  return { mundo, serie };
}

const { serie } = componeMundo(10);
const pct = (arr, p) => {
  const a = arr.slice().sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(p * a.length))];
};
console.log('  año   n   min  p25  p50  p75  max  | 3 fuertes / 3 débiles');
serie.forEach(r => {
  const ss = r.clubs.map(c => c.s);
  const ord = r.clubs.slice().sort((a, b) => b.s - a.s);
  console.log('  ' + r.year + '  ' + String(ss.length).padStart(2) + '   '
    + String(Math.min(...ss)).padStart(2) + '   ' + String(pct(ss, 0.25)).padStart(2)
    + '   ' + String(pct(ss, 0.5)).padStart(2) + '   ' + String(pct(ss, 0.75)).padStart(2)
    + '   ' + String(Math.max(...ss)).padStart(2) + '  | '
    + ord.slice(0, 3).map(c => c.name.slice(0, 12) + ' ' + c.s).join(', ')
    + '  /  ' + ord.slice(-3).map(c => c.name.slice(0, 12) + ' ' + c.s).join(', '));
});
const sT0 = serie[0].clubs.map(c => c.s);
check(serie.every(r => r.clubs.every(c => c.s >= 52 && c.s <= 95)), 'rango [52,95] respetado por la cota de la fórmula en los 11 años compuestos');
check(Math.max(...sT0) - Math.min(...sT0) >= 20, 'la escala del arranque separa al grande del chico al menos 20 puntos (' + Math.min(...sT0) + '-' + Math.max(...sT0) + ')');

/* ==================================================================
   PARTE 2 — EVIDENCIA REAL DEL ARRANQUE: posición anterior real (pp)
   del pack × fuerza del registro. Regresión lineal pos = my − b·(s−mx)
   por mínimos cuadrados sobre los clubes con pp (los ascendidos no la
   tienen). La pendiente b convierte entre las dos escalas: una
   posición de liga vale 1/b puntos de fuerza. Su inversa da la FUERZA
   IMPLÍCITA de un resultado: qué fuerza tendría el equipo que rinde
   esa posición — la pieza central del modelo.
   ================================================================== */
console.log('');
console.log('== 2. evidencia real del arranque: posición anterior real (pp) × fuerza del registro ==');
const pares = [];
seed.clubs.forEach(c => {
  const qid = c.club_qid;
  const s = strengthRegistro[qid];
  if (typeof c.pp === 'number' && typeof s === 'number') pares.push({ name: c.club_name, s, pp: c.pp });
});
pares.sort((a, b) => a.pp - b.pp);
console.log('  pos real T-1 → fuerza: ' + pares.map(p => p.pp + 'º:' + p.s).join('  '));
const n = pares.length;
const mx = pares.reduce((a2, p) => a2 + p.s, 0) / n;
const my = pares.reduce((a2, p) => a2 + p.pp, 0) / n;
let sxy = 0, sxx = 0;
pares.forEach(p => { sxy += (p.s - mx) * (my - p.pp); sxx += (p.s - mx) * (p.s - mx); });
const b = sxy / sxx;
const posEsperada1 = S => my - b * (S - mx);
/* fuerza implícita de una posición en Primera: la inversa exacta de la
   regresión. pos 1 → la fuerza del que «rinde campeón». */
const fuerzaImplicita1 = pos => mx + (my - pos) / b;
console.log('  regresión: posMedia ' + my.toFixed(1) + ' en fuerzaMedia ' + mx.toFixed(1) + ', pendiente ' + b.toFixed(2) + ' posiciones/punto de fuerza');
console.log('  fuerza implícita en Primera: pos 1→' + fuerzaImplicita1(1).toFixed(1) + '  pos 4→' + fuerzaImplicita1(4).toFixed(1) + '  pos 9→' + fuerzaImplicita1(9).toFixed(1)
  + '  pos 12→' + fuerzaImplicita1(12).toFixed(1) + '  pos 17→' + fuerzaImplicita1(17).toFixed(1) + '  pos 20→' + fuerzaImplicita1(20).toFixed(1));
check(b > 0.3 && b < 2.5, 'pendiente fuerza→posición en banda plausible (' + b.toFixed(2) + ') — la fuerza sí manda en la posición real del arranque');

/* En Segunda el mérito se devalúa: quedar 1º de Segunda no rinde como un
   campeón de Primera — rinde como un equipo medio-bajo de la élite, que
   es exactamente lo que son los ascendidos reales cuando llegan (s52-57
   en la escala viva). Abstracción documentada: la fuerza implícita de la
   posición de Segunda es la de Primera menos DELTA2, calibrado con la
   diferencia de medias entre divisiones (los sintéticos de Segunda
   derivan en ~45-55 contra la media ~63 de esta Primera). */
const DELTA2 = 13;
const fuerzaImplicita = (pos, div) => fuerzaImplicita1(pos) - (div === 2 ? DELTA2 : 0);
console.log('  fuerza implícita en Segunda (DELTA2=' + DELTA2 + '): pos 1→' + fuerzaImplicita(1, 2).toFixed(1) + '  pos 3→' + fuerzaImplicita(3, 2).toFixed(1) + '  pos 10→' + fuerzaImplicita(10, 2).toFixed(1));

/* ==================================================================
   PARTE 3 — FÓRMULAS CANDIDATAS. Todo derivado, nada persistido nuevo.

   MODELO DE BLEND (candidatas F1/F2): la reputación mezcla lo que la
   plantilla dice con lo que los resultados recientes dicen, ambos en
   la MISMA escala de fuerza — comparable con cualquier club IA:
       rep(t) = (1−w)·S(t) + w·(R_hist(t) + bonusCopas(t))
   · S: strengthOfSquad de la plantilla viva.
   · R_hist: media ponderada temporal de la fuerza implícita de las
     posiciones jugadas (decay halflife H temporadas en F2; ventana
     fija 3 años [0.5,0.3,0.2] en F1).
   · bonusCopas: copa nacional +1.5, europea +3 en la temporada ganada,
     decae igual. La liga no bonifica: ser campeón ya es pos 1.

   MODELO DE EXCESO (candidata F3, la primera aproximación — medida
   aquí como CONTRASTE): rep = S + k·exceso/β con exceso = posición
   esperada por la fuerza menos posición real. HALLAZGO previo de esta
   misma medición: el exceso penaliza el techo — un club con s84 no
   puede superar la posición 1, así que su exceso máximo es cero y la
   memoria solo puede BAJARLE. La candidata blend no tiene esa
   asimetría: quedar 1º siempre aporta fuerza implícita alta.

   F0 control: rep = S — sin memoria.
   ================================================================== */
function sImplDe(h) { return fuerzaImplicita(h.pos, h.div); }
function rHistCorta(hist, t) {
  const pesos = [0.5, 0.3, 0.2];
  let acc = 0, wsum = 0;
  for (let i = 0; i < 3; i++) {
    const h = hist[t - 1 - i];
    if (!h) break;
    acc += pesos[i] * sImplDe(h);
    wsum += pesos[i];
  }
  return wsum ? acc / wsum : null;
}
function rHistLarga(hist, t, halflife) {
  const lambda = Math.LN2 / halflife;
  let acc = 0, wsum = 0;
  for (let i = t - 1; i >= 0; i--) {
    const w = Math.exp(-lambda * (t - 1 - i));
    acc += w * sImplDe(hist[i]);
    wsum += w;
  }
  return wsum ? acc / wsum : null;
}
function bonusCopas(hist, t, palmares, halflife) {
  const lambda = Math.LN2 / halflife;
  let acc = 0, wsum = 0;
  for (let i = t - 1; i >= 0; i--) {
    const w = Math.exp(-lambda * (t - 1 - i));
    const season = hist[i].season;
    const copas = (palmares || []).filter(p => p.season === season && p.comp !== 'liga' && p.comp !== 'liga2');
    let bb = 0;
    copas.forEach(p => { bb += (p.comp === 'ucl' || p.comp === 'uefa') ? 3 : 1.5; });
    acc += w * bb;
    wsum += w;
  }
  return wsum ? acc / wsum : 0;
}
/* Variante con bonus por TODOS los títulos (candidata final): la liga
   ganada pesa más que la posición ordinal que la describe — el campeón
   real supera en reputación a la suma de sus fichas, y la fuerza
   implícita de pos 1 (techo ~82) no puede expresarlo sola. Pesos por
   título en la temporada ganada, mismo decay: liga +2, copa nacional
   +1.5, europea +3, liga2 +1. */
function bonusTitulos(hist, t, palmares, halflife) {
  const lambda = Math.LN2 / halflife;
  let acc = 0, wsum = 0;
  for (let i = t - 1; i >= 0; i--) {
    const w = Math.exp(-lambda * (t - 1 - i));
    const season = hist[i].season;
    const tt = (palmares || []).filter(p => p.season === season);
    let bb = 0;
    tt.forEach(p => {
      if (p.comp === 'ucl' || p.comp === 'uefa') bb += 3;
      else if (p.comp === 'liga') bb += 2;
      else if (p.comp === 'liga2') bb += 1;
      else bb += 1.5;
    });
    acc += w * bb;
    wsum += w;
  }
  return wsum ? acc / wsum : 0;
}
function repF2t(hist, t, w, palmares) {
  const R = rHistLarga(hist, t, HALFLIFE);
  if (R == null) return hist[t - 1].S;
  return (1 - w) * hist[t - 1].S + w * (R + bonusTitulos(hist, t, palmares, HALFLIFE));
}

const HALFLIFE = 2.5;
function repF0(hist, t) { return hist[t - 1].S; }
function repF1(hist, t, w, palmares) {
  const R = rHistCorta(hist, t);
  if (R == null) return hist[t - 1].S;
  return (1 - w) * hist[t - 1].S + w * (R + bonusCopas(hist, t, palmares, HALFLIFE));
}
function repF2(hist, t, w, palmares) {
  const R = rHistLarga(hist, t, HALFLIFE);
  if (R == null) return hist[t - 1].S;
  return (1 - w) * hist[t - 1].S + w * (R + bonusCopas(hist, t, palmares, HALFLIFE));
}
/* F3 — la candidata de exceso, medida como contraste condenado */
function repF3(hist, t, k) {
  const lambda = Math.LN2 / HALFLIFE;
  let acc = 0, wsum = 0;
  for (let i = t - 1; i >= 0; i--) {
    const w = Math.exp(-lambda * (t - 1 - i));
    const h = hist[i];
    const esperada = Math.max(1, Math.min(20, posEsperada1(h.S + (h.div === 2 ? DELTA2 : 0))));
    acc += w * ((esperada - h.pos) * (h.div === 2 ? 0.6 : 1));
    wsum += w;
  }
  const exc = wsum ? acc / wsum : 0;
  return hist[t - 1].S + k * exc / b;
}

/* ==================================================================
   Arquetipos de carrera reproducibles. hist = secuencia por temporada
   { season, div, pos, S } con S la fuerza de plantilla de ESE año —
   trayectorias plausibles contrastadas con la escala viva de la parte
   1 (el campeón sostenido vive en 78-85, el menor en 56-62).
   ================================================================== */
const L = y => y + '/' + ((y + 1) % 100);
function mkHist(posSeq, divSeq, sSeq, startYear) {
  return posSeq.map((pos, i) => ({ season: L(startYear + i), div: divSeq[i], pos, S: sSeq[i], pts: 0 }));
}
const T8 = 8;
const arquetipos = {
  campeon: {
    label: 'campeón sostenido',
    hist: mkHist([1, 2, 1, 1, 2, 1, 1, 2], Array(T8).fill(1), [79, 80, 80, 81, 82, 82, 83, 84], 2000),
    palmares: [
      { season: L(2000), comp: 'liga' }, { season: L(2002), comp: 'liga' }, { season: L(2003), comp: 'liga' },
      { season: L(2005), comp: 'liga' }, { season: L(2006), comp: 'liga' },
      { season: L(2001), comp: 'copa' }, { season: L(2004), comp: 'ucl' },
    ],
  },
  irregular: {
    label: 'grande irregular',
    hist: mkHist([3, 7, 2, 8, 4, 9, 1, 5], Array(T8).fill(1), [77, 77, 78, 78, 79, 79, 80, 80], 2000),
    palmares: [{ season: L(2006), comp: 'liga' }],
  },
  yoyo: {
    label: 'yo-yo ascenso/descenso',
    hist: mkHist([18, 2, 17, 1, 15, 19, 3, 1], [1, 2, 1, 2, 1, 1, 2, 2], [62, 62, 61, 60, 61, 60, 59, 60], 2000),
    palmares: [{ season: L(2003), comp: 'liga2' }, { season: L(2007), comp: 'liga2' }],
  },
  menor: {
    label: 'menor sin títulos',
    hist: mkHist([13, 11, 14, 12, 15, 10, 13, 12], Array(T8).fill(1), [58, 58, 59, 59, 60, 60, 61, 61], 2000),
    palmares: [],
  },
  proyecto: {
    label: 'proyecto ascendente (el jugador que construye)',
    hist: mkHist([14, 10, 7, 5, 4, 3, 2, 1], Array(T8).fill(1), [60, 62, 64, 67, 69, 71, 74, 77], 2000),
    palmares: [{ season: L(2007), comp: 'liga' }, { season: L(2005), comp: 'copa' }],
  },
};

console.log('');
console.log('== 3. reputación derivada por arquetipo y fórmula (t = tras 8 temporadas) ==');
console.log('  arquetipo                          S(T8)   F0     F1(w.3)  F1(w.5)  F2(w.3)  F2(w.5)  F3(exceso)');
const tablaFin = {};
Object.keys(arquetipos).forEach(key => {
  const a = arquetipos[key];
  const t = a.hist.length;
  const S = a.hist[t - 1].S;
  const fila = {
    S,
    F0: repF0(a.hist, t),
    F1_3: repF1(a.hist, t, 0.3, a.palmares), F1_5: repF1(a.hist, t, 0.5, a.palmares),
    F2_3: repF2(a.hist, t, 0.3, a.palmares), F2_5: repF2(a.hist, t, 0.5, a.palmares),
    F3: repF3(a.hist, t, 0.5),
  };
  tablaFin[key] = fila;
  console.log('  ' + a.label.padEnd(34) + String(S).padStart(3) + '   ' + fila.F0.toFixed(1).padStart(5)
    + '   ' + fila.F1_3.toFixed(1).padStart(6) + '   ' + fila.F1_5.toFixed(1).padStart(6)
    + '   ' + fila.F2_3.toFixed(1).padStart(6) + '   ' + fila.F2_5.toFixed(1).padStart(6)
    + '   ' + fila.F3.toFixed(1).padStart(6));
});

console.log('');
console.log('== 3b. trayectoria año a año bajo F2 w=0.5 (la candidata rica) ==');
Object.keys(arquetipos).forEach(key => {
  const a = arquetipos[key];
  const seq = [];
  for (let t = 1; t <= a.hist.length; t++) seq.push(repF2(a.hist, t, 0.5, a.palmares).toFixed(1));
  console.log('  ' + a.label.padEnd(34) + seq.join(' → '));
});

console.log('');
console.log('== 3c. la condena medida del modelo de exceso (F3): el techo ==');
{
  const f3c = tablaFin.campeon.F3, f3m = tablaFin.menor.F3;
  console.log('  campeón sostenido bajo F3: ' + f3c.toFixed(1) + ' con plantilla ' + tablaFin.campeon.S
    + ' → la memoria le ' + (f3c < tablaFin.campeon.S ? 'BAJA' : 'sube') + ' ' + Math.abs(f3c - tablaFin.campeon.S).toFixed(1)
    + ' puntos siendo campeón año tras año — la asimetría del techo: no puede superar la posición 1');
  console.log('  contraste blend F2(w.5): campeón ' + tablaFin.campeon.F2_5.toFixed(1) + ' — quedar 1º aporta fuerza implícita ' + fuerzaImplicita1(1).toFixed(1) + ', no exceso cero');
}

/* ---- separación y contrastes clave ---- */
console.log('');
console.log('== 4. casos de contraste ==');

/* K1 — misma plantilla, distinta trayectoria: la prueba de que la memoria
   añade señal. s=68 plano en ambos, historia de mérito vs de fracaso. */
const k1a = mkHist([4, 3, 4, 2, 3, 3, 2, 3], Array(T8).fill(1), Array(T8).fill(68), 2000);
const k1b = mkHist([15, 16, 14, 17, 15, 16, 14, 15], Array(T8).fill(1), Array(T8).fill(68), 2000);
const k1aR = repF2(k1a, T8, 0.5, []);
const k1bR = repF2(k1b, T8, 0.5, []);
console.log('  K1 misma plantilla s68 — trayectoria de mérito ' + k1aR.toFixed(1) + ' vs de fracaso ' + k1bR.toFixed(1)
  + ' → separación ' + (k1aR - k1bR).toFixed(1) + ' puntos (F0 control: 0.0 en ambos a 68.0)');
check(k1aR > k1bR, 'K1 signo correcto: el mérito sostenido supera al fracaso con la misma plantilla');

/* K2 — el proyecto ascendente coronado vs el grande irregular */
const pry = tablaFin.proyecto.F2_5, irr = tablaFin.irregular.F2_5;
console.log('  K2 proyecto ascendente ' + pry.toFixed(1) + ' vs grande irregular ' + irr.toFixed(1) + ' (diferencia ' + (pry - irr).toFixed(1) + ')');

/* K3 — convergencia: fracción del peso total de la memoria larga
   acumulado tras t temporadas con halflife 2.5 (fracción = 1−e^(−λt)). */
{
  const lambda = Math.LN2 / HALFLIFE;
  const fraccion = t => 1 - Math.exp(-lambda * t);
  const t90 = Math.ceil(Math.log(10) / lambda);
  const t50 = Math.ceil(Math.log(2) / lambda);
  console.log('  K3 convergencia de la memoria larga (halflife ' + HALFLIFE + '): 50% del peso en ' + t50 + ' temporadas, 90% en ' + t90
    + ' — la temporada pasada pesa ' + (fraccion(1) * 100).toFixed(0) + '%, las últimas 3 el ' + (fraccion(3) * 100).toFixed(0) + '%');
  check(t50 >= 2 && t90 <= 12, 'K3 la memoria no es ni instantánea ni geológica (50% en ' + t50 + ', 90% en ' + t90 + ')');
}

/* K4 — arranque T0 sin historia: rep inicial = blend de S con la fuerza
   implícita de la pos_prev real del pack cuando existe — una sola
   temporada de memoria real, gratis, sin estado nuevo. Los ascendidos
   no tienen pp: su memoria de arranque es su propia plantilla (la
   honestidad del recién llegado: no ha hecho nada en la élite). */
console.log('  K4 reputación inicial T0 desde el pack real, w=0.5 (sin estado nuevo):');
const rep0 = (s, pp, div) => {
  if (typeof pp !== 'number') return { rep: s, impl: null };
  const impl = fuerzaImplicita(pp, div || 1);
  return { rep: 0.5 * s + 0.5 * impl, impl };
};
const muestraK4 = ['Real Madrid CF', 'Deportivo de La Coruña', 'FC Barcelona', 'Valencia CF', 'Málaga CF', 'CD Numancia', 'Real Oviedo', 'CA Osasuna'];
muestraK4.forEach(nom => {
  const c = seed.clubs.find(x => x.club_name === nom);
  if (!c) return;
  const s = strengthRegistro[c.club_qid];
  const r = rep0(s, c.pp);
  console.log('    ' + (c.club_name || '').padEnd(26) + 's' + s + '  pp ' + (typeof c.pp === 'number' ? String(c.pp).padStart(2) : '— ascenso') + '  → rep0 ' + r.rep.toFixed(1));
});

/* ==================================================================
   PARTE 4b — la candidata con bonus por todos los títulos: ¿devuelve
   al campeón sostenido por encima de su plantilla sin romper la
   jerarquía? Comparación directa contra la blend sin bonus de liga.
   ================================================================== */
console.log('');
console.log('== 4b. efecto del bonus por títulos (liga +2 / copa +1.5 / europea +3 / liga2 +1) bajo w=0.5 ==');
console.log('  arquetipo                          blend sin liga   con bonus títulos   delta');
const tablaT = {};
Object.keys(arquetipos).forEach(key => {
  const a = arquetipos[key];
  const t = a.hist.length;
  const sin = repF2(a.hist, t, 0.5, a.palmares);
  const con = repF2t(a.hist, t, 0.5, a.palmares);
  tablaT[key] = { sin, con };
  console.log('  ' + a.label.padEnd(34) + sin.toFixed(1).padStart(8) + '   ' + con.toFixed(1).padStart(10) + '   ' + (con - sin >= 0 ? '+' : '') + (con - sin).toFixed(1));
});
check(tablaT.campeon.con > tablaT.campeon.sin, 'el bonus de títulos premia al campeón sostenido (5 ligas + copa + ucl en 8 años)');
console.log('  contraste de jerarquía final con bonus: campeón ' + tablaT.campeon.con.toFixed(1) + '  proyecto ' + tablaT.proyecto.con.toFixed(1)
  + '  irregular ' + tablaT.irregular.con.toFixed(1) + '  yo-yo ' + tablaT.yoyo.con.toFixed(1) + '  menor ' + tablaT.menor.con.toFixed(1));
/* K1 con la candidata final */
{
  const k1aT = repF2t(k1a, T8, 0.5, []);
  const k1bT = repF2t(k1b, T8, 0.5, []);
  console.log('  K1 con la candidata final: mérito ' + k1aT.toFixed(1) + ' vs fracaso ' + k1bT.toFixed(1) + ' → separación ' + (k1aT - k1bT).toFixed(1) + ' puntos');
}
/* trayectoria del proyecto con la candidata final: la curva que el
   jugador sentiría construyendo */
{
  const a = arquetipos.proyecto;
  const seq = [];
  for (let t = 1; t <= a.hist.length; t++) seq.push(repF2t(a.hist, t, 0.5, a.palmares).toFixed(1));
  console.log('  trayectoria del proyecto ascendente con bonus: ' + seq.join(' → '));
}

/* ==================================================================
   PARTE 5 — calibración de consumidores sobre el mercado real.
   ================================================================== */
console.log('');
console.log('== 5. consumidor de fichajes: mercado base real 2000/01 × club usuario ==');

function mercadoBase(userQid) {
  const market = [];
  seed.clubs.forEach(c => {
    if (c.club_qid === userQid) return;
    (c.squad || []).forEach(p => market.push({ p, club: c }));
  });
  market.sort((x, y) => medOf(y.p) - medOf(x.p));
  const seenPos = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  const out = [];
  for (const m of market) {
    if (out.length >= 12) break;
    const med = medOf(m.p);
    if (med < 68) continue;
    if (seenPos[m.p.position] >= (m.p.position === 'POR' ? 2 : 4)) continue;
    seenPos[m.p.position]++;
    out.push({ name: m.p.name, med, age: m.p.age_in_season, pos: m.p.position, club: m.club.club_name, sOrigen: EVP.strengthOfSquad(m.club.squad) });
  }
  return out;
}

/* Regla candidata de aceptación: pct = clamp(50 + m·(repUsu − repOrigen) + nivel, 3, 97)
   donde nivel es la inquietud del que se siente grande para su club:
   +2·(med − repOrigen) cuando med > repOrigen. Exploramos m ∈ {3, 4, 6}. */
function pctAcepta(repUsu, repOrigen, med, m) {
  const nivel = med > repOrigen ? 2 * (med - repOrigen) : 0;
  return Math.max(3, Math.min(97, 50 + m * (repUsu - repOrigen) + nivel));
}
const clubesUsu = ['Real Madrid CF', 'Málaga CF', 'CD Numancia'].map(nom => {
  const c = seed.clubs.find(x => x.club_name === nom);
  const s = strengthRegistro[c.club_qid];
  return { nom, qid: c.club_qid, repF0: s, repF2: rep0(s, c.pp).rep };
});
console.log('  reputación T0 del usuario — Madrid: F0 ' + clubesUsu[0].repF0.toFixed(1) + ' / blend ' + clubesUsu[0].repF2.toFixed(1)
  + ' — Málaga: F0 ' + clubesUsu[1].repF0.toFixed(1) + ' / blend ' + clubesUsu[1].repF2.toFixed(1)
  + ' — Numancia: F0 ' + clubesUsu[2].repF0.toFixed(1) + ' / blend ' + clubesUsu[2].repF2.toFixed(1));

clubesUsu.forEach(u => {
  const mb = mercadoBase(u.qid);
  console.log('  mercado siendo ' + u.nom + ' (rep blend ' + u.repF2.toFixed(1) + '): aceptación por pendiente m');
  console.log('    jugador              med  origen               sOri   dif     m=3    m=4    m=6');
  const medias = { 3: [], 4: [], 6: [] };
  mb.forEach(e => {
    const dif = u.repF2 - e.sOrigen;
    const p3 = pctAcepta(u.repF2, e.sOrigen, e.med, 3);
    const p4 = pctAcepta(u.repF2, e.sOrigen, e.med, 4);
    const p6 = pctAcepta(u.repF2, e.sOrigen, e.med, 6);
    medias[3].push(p3); medias[4].push(p4); medias[6].push(p6);
    console.log('    ' + e.name.slice(0, 20).padEnd(20) + '  ' + e.med + '  ' + (e.club || '').slice(0, 18).padEnd(18) + ' ' + String(e.sOrigen).padStart(2)
      + '   ' + (dif >= 0 ? '+' : '') + dif.toFixed(1).padStart(5) + '  ' + p3.toFixed(0).padStart(4) + '%  ' + p4.toFixed(0).padStart(4) + '%  ' + p6.toFixed(0).padStart(4) + '%');
  });
  const avg = arr => (arr.reduce((x, y) => x + y, 0) / arr.length).toFixed(0);
  console.log('    → aceptación media del mercado: m=3 ' + avg(medias[3]) + '%  m=4 ' + avg(medias[4]) + '%  m=6 ' + avg(medias[6]) + '%');
});

/* K5b — el efecto completo de la memoria en el consumidor: el Málaga del
   arranque (rep T0 60.8) vs el mismo club tras 8 años de proyecto
   ascendente coronado. Misma liga, mismo mercado de cracks: lo que la
   construcción compra en voluntad de fichaje. */
console.log('');
console.log('== 5b. el proyecto coronado compra voluntad: Málaga T0 vs Málaga tras 8 años construyendo ==');
{
  const a = arquetipos.proyecto;
  const repProyecto = repF2t(a.hist, a.hist.length, 0.5, a.palmares);
  const malaga = clubesUsu[1];
  const mb = mercadoBase(malaga.qid);
  console.log('  rep T0 ' + malaga.repF2.toFixed(1) + ' → rep tras el proyecto ' + repProyecto.toFixed(1) + ' (plantilla final del arquetipo ' + a.hist[a.hist.length - 1].S + ')');
  console.log('    jugador              med  origen               aceptación T0 (m=4)   aceptación proyecto (m=4)');
  mb.slice(0, 8).forEach(e => {
    const p0 = pctAcepta(malaga.repF2, e.sOrigen, e.med, 4);
    const pP = pctAcepta(repProyecto, e.sOrigen, e.med, 4);
    console.log('    ' + e.name.slice(0, 20).padEnd(20) + '  ' + e.med + '  ' + (e.club || '').slice(0, 18).padEnd(18) + '   ' + p0.toFixed(0).padStart(4) + '%                 ' + pP.toFixed(0).padStart(4) + '%');
  });
  const media0 = mb.reduce((x, e) => x + pctAcepta(malaga.repF2, e.sOrigen, e.med, 4), 0) / mb.length;
  const mediaP = mb.reduce((x, e) => x + pctAcepta(repProyecto, e.sOrigen, e.med, 4), 0) / mb.length;
  console.log('    → aceptación media del mercado top-12: T0 ' + media0.toFixed(0) + '% → proyecto ' + mediaP.toFixed(0) + '%');
  check(mediaP > media0, 'el proyecto construido abre el mercado respecto al arranque (' + media0.toFixed(0) + '% → ' + mediaP.toFixed(0) + '%)');
}

/* K6 — renovación: modulación del refusalPct del slice 14 por el proyecto.
   Base vigente: solo edad (6%, +12 veterano 33+, +6 de 30-32, −3 joven).
   Candidato: factor = clamp(1 + (med − rep)/25, 0.5, 2) — el crack en club
   pequeño se quiere ir, el corriente en club grande se quiere quedar. */
console.log('');
console.log('== 6. consumidor de renovaciones: modulación candidata del rechazo (slice 14) ==');
function refusalBase(age) {
  let pctb = 6;
  if (age >= 33) pctb += 12;
  else if (age >= 30) pctb += 6;
  if (age <= 24) pctb -= 3;
  return Math.max(2, Math.min(30, pctb));
}
const factorRen = (med, rep) => Math.max(0.5, Math.min(2, 1 + (med - rep) / 25));
const casos = [
  { nom: 'crack 26 años med 88 en club rep 60', med: 88, age: 26, rep: 60 },
  { nom: 'crack 26 años med 88 en club rep 82', med: 88, age: 26, rep: 82 },
  { nom: 'corriente 27 años med 74 en club rep 82', med: 74, age: 27, rep: 82 },
  { nom: 'corriente 27 años med 74 en club rep 58', med: 74, age: 27, rep: 58 },
  { nom: 'veterano 33 años med 80 en club rep 60', med: 80, age: 33, rep: 60 },
  { nom: 'veterano 33 años med 80 en club rep 85', med: 80, age: 33, rep: 85 },
  { nom: 'joven 22 años med 79 en club rep 62', med: 79, age: 22, rep: 62 },
];
console.log('    caso                                             base%   factor   final%');
casos.forEach(c => {
  const basePct = refusalBase(c.age);
  const f = factorRen(c.med, c.rep);
  console.log('    ' + c.nom.padEnd(48) + String(basePct).padStart(4) + '   ×' + f.toFixed(2) + '   ' + Math.min(60, Math.round(basePct * f)).toFixed(0).padStart(4) + '%');
});

/* ---- coherencia interna del instrumento ---- */
console.log('');
console.log('== 7. coherencia interna ==');
{
  const r1 = repF2(arquetipos.campeon.hist, T8, 0.5, arquetipos.campeon.palmares);
  const r2 = repF2(arquetipos.campeon.hist, T8, 0.5, arquetipos.campeon.palmares);
  check(r1 === r2, 'determinismo bit a bit: la fórmula es pura de la memoria (' + r1.toFixed(2) + ')');
}
check(Math.abs(tablaFin.campeon.F0 - tablaFin.campeon.S) < 1e-9, 'F0 es el control exacto: rep = S sin memoria');
check(tablaFin.campeon.F2_5 > tablaFin.menor.F2_5, 'el campeón sostenido supera al menor sin títulos bajo blend');
check(tablaFin.proyecto.F2_5 > tablaFin.menor.F2_5, 'el proyecto ascendente supera al menor sin títulos bajo blend');
{
  console.log('  lectura del dato — lo que la memoria añade sobre la plantilla (F2 w.5 − F0): '
    + Object.keys(arquetipos).map(k => arquetipos[k].label.split(' ')[0] + ' ' + (tablaFin[k].F2_5 - tablaFin[k].F0).toFixed(1)).join('  '));
}

console.log('');
if (fails.length) {
  console.log('FALLOS DE COHERENCIA: ' + fails.length);
  fails.forEach(f => console.log('  - ' + f));
  process.exit(1);
} else {
  console.log('INSTRUMENTO COHERENTE — los números de arriba son la evidencia del diseño.');
}
