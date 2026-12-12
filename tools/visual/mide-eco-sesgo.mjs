/* mide-eco-sesgo.mjs — INSTRUMENTO DE MEDICIÓN de los brazos del sesgo
   económico del mercado interior (slice 11 de entre-temporadas). No es un
   smoke: mide las variantes candidatas ANTES de escribir el diseño en
   evolution.js, siguiendo la regla permanente de la línea. Hermano de
   mide-traspasos-ia.mjs (slice 10) — misma gramática de brazos.

   La pregunta que responde: la medición base (mide-economia-ia.mjs) probó
   que la dirección del dinero NO tiene causalidad económica hoy
   (r fuerza↔neto ≈ 0 — los chicos compran tanto como los grandes) y que
   la economía escalada no produce presión orgánica (todos en superávit
   siempre). Los brazos prototipo sesgan el mercado con la escala del club
   (derivable de la propia plantilla — la fórmula de fuerza de export es
   exacta sobre la composición viva) y se mide:
   · volumen/verano (debe seguir en la banda real 30-76);
   · correlación fuerza↔neto acumulado (objetivo: claramente NEGATIVA —
     los grandes compradores netos, los chicos vendedores, lo histórico);
   · salud del mundo a T+10: cobertura posicional, tamaños, spread — el
     sesgo no puede degradar lo que el slice 10 dejó medido;
   · textura: bombazos y su destino (la estrella debe acabar arriba).

   Brazos:
   N  — control: el mercado exacto de evolution.js hoy.
   V  — inquietud modulada por la escala del club origen: el chico pone
        más en el mercado (escucha ofertas), el grande retiene.
   C  — casación ponderada: la elección entre los tres más necesitados se
        pondera por la escala del destino (ruleta determinista).
   CV — ambos.

   Uso: node tools/visual/mide-eco-sesgo.mjs [brazo]   (N por defecto;
   'todos' corre los cuatro en secuencia). */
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

const reg = world.leagues.find(l => l.pack === 'ESP-LL-2000-01');
const regS = {};
reg.teams.forEach(t => { regS[t.id] = t.strength; });

const medOf = p => Math.round((p.pcf || {}).media || 60);
const idOf = p => p.qid || p.name;
const keyOf = c => c.club_qid || c.club_wikipedia_title;
/* la fuerza de export replicada: media de los 14 mejores ×2 −84,
   acotada [52, 95] — exacta sobre el arranque (verificado contra el
   registro) y co-evolucionante con la composición divergente */
function strengthOfSquad(squad) {
  const meds = (squad || []).map(medOf).sort((a, b) => b - a);
  if (!meds.length) return 52;
  const top = meds.slice(0, 14);
  const avg = top.reduce((a, b) => a + b, 0) / top.length;
  return Math.max(52, Math.min(95, Math.round(2.0 * avg - 84.0)));
}

/* ---------- réplica exacta del mercado de serie + palancas de sesgo ----------
   Copia del transferMarket de evolution.js (parámetros cerrados del slice
   10) con dos palancas opcionales:
   · unrestFactor(s): multiplicador del umbral de inquietud según la fuerza
     del club origen (1 = sin sesgo — el control);
   · destWeight(s): peso de la ruleta de destino por fuerza del club
     comprador (null = elección uniforme — el control). */
function transferPassEco(clubs, year, userClubKey, protIds, unrestFactor, destWeight) {
  const FLOOR = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
  const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
  const estado = new Map();
  clubs.forEach(c => {
    const key = keyOf(c);
    const cnt = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    (c.squad || []).forEach(p => { cnt[p.position] = (cnt[p.position] || 0) + 1; });
    const avg = c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
    estado.set(key, { c, avg, cnt, size: (c.squad || []).length, inn: 0, out: 0, s: strengthOfSquad(c.squad) });
  });
  const cand = [];
  clubs.forEach(c => {
    const key = keyOf(c);
    if (key === userClubKey) return;
    const st = estado.get(key);
    (c.squad || []).forEach(p => {
      if ((p.age_in_season || 30) <= 21) return;
      if (protIds && protIds.has(idOf(p))) return;
      const med = medOf(p);
      const f = unrestFactor ? unrestFactor(st.s) : 1;
      const h = EV.hash(idOf(p) + '|trf|' + year) % 100;
      if (h < (med >= 82 ? 5 : 16) * f) cand.push({ p, from: key, med, ord: EV.hash(idOf(p) + '|tro|' + year) });
    });
  });
  cand.sort((a, b) => a.ord - b.ord);
  const moves = [];
  const idxClubs = clubs.filter(c => keyOf(c) !== userClubKey).map(c => keyOf(c));
  cand.forEach(cd => {
    const src = estado.get(cd.from);
    if (!src) return;
    if (src.out >= 3) return;
    if (src.size - 1 < 14) return;
    if ((src.cnt[cd.p.position] || 0) - 1 < (FLOOR[cd.p.position] || 0)) return;
    const esEstrella = cd.med >= 82;
    const encaja = d => {
      if (d.inn >= 3) return false;
      if ((d.cnt[cd.p.position] || 0) >= (TARGET[cd.p.position] || 99) + 2) return false;
      if (esEstrella) return d.avg > src.avg;
      if (!(cd.med >= d.avg - 6 && cd.med <= d.avg + 8)) return false;
      if (cd.med > src.avg + 2) return d.avg >= src.avg - 1;
      return true;
    };
    const destinos = idxClubs
      .filter(k => k !== cd.from)
      .map(k => estado.get(k))
      .filter(d => d && encaja(d))
      .sort((a, b) => ((a.cnt[cd.p.position] || 0) - (b.cnt[cd.p.position] || 0))
        || ((EV.hash(idOf(cd.p) + '|trd|' + year + '|' + keyOf(a.c)) % 1000) - (EV.hash(idOf(cd.p) + '|trd|' + year + '|' + keyOf(b.c)) % 1000)));
    if (!destinos.length) return;
    const tres = destinos.slice(0, 3);
    let dst;
    if (!destWeight) {
      dst = tres[EV.hash(idOf(cd.p) + '|trp|' + year) % tres.length];
    } else {
      /* ruleta determinista ponderada por la escala del destino — la misma
         semilla de siempre recorre los pesos: reproducible bit a bit */
      const pesos = tres.map(d => Math.max(0.01, destWeight(d.s)));
      const suma = pesos.reduce((a, b) => a + b, 0);
      let r = (EV.hash(idOf(cd.p) + '|trp|' + year) % 1000) / 1000 * suma;
      dst = tres[tres.length - 1];
      for (let i = 0; i < tres.length; i++) {
        if (r < pesos[i]) { dst = tres[i]; break; }
        r -= pesos[i];
      }
    }
    src.c.squad = src.c.squad.filter(x => x !== cd.p);
    const usados = new Set(dst.c.squad.map(x => x.shirt).filter(n => typeof n === 'number'));
    if (usados.has(cd.p.shirt)) {
      let libre = 1;
      while (usados.has(libre)) libre++;
      cd.p = { ...cd.p, shirt: libre };
    }
    dst.c.squad.push(cd.p);
    src.out++; dst.inn++;
    src.size--; dst.size++;
    src.cnt[cd.p.position]--; dst.cnt[cd.p.position]++;
    /* la fuerza del destino se recalcula en vivo: comprar al crack te hace
       más grande — la ruleta lo siente en el mismo verano */
    dst.s = strengthOfSquad(dst.c.squad);
    src.s = strengthOfSquad(src.c.squad);
    moves.push({
      name: cd.p.name, qid: cd.p.qid || null, med: cd.med, age: cd.p.age_in_season, pos: cd.p.position,
      from: cd.from, to: keyOf(dst.c),
    });
  });
  return moves;
}

/* ---------- brazos ---------- */
/* inquietud: de ×1.6 en el colista (s52) a ×0.55 en el grande (s80) —
   el chico escucha ofertas, el grande retiene. Lineal, acotada. */
const fV = s => Math.max(0.5, Math.min(1.7, 1.6 - (s - 52) * (1.05 / 28)));
/* casación: peso lineal por fuerza sobre 45 — s52→7, s68→23, s79→34:
   el grande gana la ruleta ~5 veces más que el colista, no siempre */
const fC = s => Math.max(1, s - 45);
const BRAZOS = {
  N: ['control (mercado de serie)', null, null],
  V: ['inquietud por escala del origen', fV, null],
  C: ['casación ponderada por escala del destino', null, fC],
  CV: ['inquietud + casación', fV, fC],
};

function correBrazo(brazo) {
  const [label, fU, fD] = BRAZOS[brazo];
  console.log('\n===== brazo ' + brazo + ' — ' + label + ' =====');
  const USER_KEY = (seed.clubs.find(c => (c.club_name || '').includes('Real Madrid')) || {}).club_qid;
  const clubName = {};
  seed.clubs.forEach(c => { clubName[keyOf(c)] = c.club_name; });

  let w = JSON.parse(JSON.stringify(seed));
  const pool = EVP.namePoolOf(seed);
  const taken = new Set(pool.realNames);
  const ctx = { pool, taken, mineNames: new Set(), marketFn: null, winterFn: null };
  const N = Math.max(1, parseInt(process.argv[3] || '10', 10));
  const aggNet = {};
  const aggVol = [];
  const bombazosArriba = [0, 0]; // [total, a club más fuerte que el origen]
  console.log('año, movs, bombazos82+, precioMedioInterno, minSize, minPOR, minDEF, minMED, minDEL, mediaLiga, top3avg, bot3avg');
  for (let k = 1; k <= N; k++) {
    const year = YEAR0 + k;
    const st = EVP.evolveStep(w, year, USER_KEY, new Set(), ctx);
    w = st.pack;
    const prot = new Set(st.debuts.map(d => d.qid || d.name));
    const moves = transferPassEco(w.clubs, year, USER_KEY, prot, fU, fD);
    /* métricas de salud y economía */
    const sizes = w.clubs.map(c => c.squad.length);
    const cntPos = { POR: 99, DEF: 99, MED: 99, DEL: 99 };
    w.clubs.forEach(c => {
      const cnt = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
      c.squad.forEach(p => { cnt[p.position] = (cnt[p.position] || 0) + 1; });
      Object.keys(cntPos).forEach(pos => { cntPos[pos] = Math.min(cntPos[pos], cnt[pos]); });
    });
    const allMed = w.clubs.flatMap(c => c.squad.map(medOf));
    const mediaLiga = allMed.reduce((a, b) => a + b, 0) / allMed.length;
    const avgs = w.clubs.map(c => c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 0).sort((a, b) => b - a);
    const top3 = avgs.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
    const bot3 = avgs.slice(-3).reduce((a, b) => a + b, 0) / 3;
    /* dinero: precio de catálogo y neto por club con la fuerza del REGISTRO
       (la verdad externa — la derivada se usa dentro del mercado) */
    const spend = {}, earn = {};
    let vol = 0;
    moves.forEach(m => {
      const h = (() => { let x = 0; const s2 = String(m.qid || m.name); for (let i = 0; i < s2.length; i++) x = (x * 131 + s2.charCodeAt(i)) & 0x7fffffff; return x; })() % 100;
      const base = (m.med - 60) * 40 - 380 + (m.med >= 90 ? (m.med - 89) * 60 : 0);
      const price = Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
      vol += price;
      spend[m.to] = (spend[m.to] || 0) + price;
      earn[m.from] = (earn[m.from] || 0) + price;
      aggNet[m.from] = (aggNet[m.from] || 0) + price;
      aggNet[m.to] = (aggNet[m.to] || 0) - price;
      if (m.med >= 82) {
        bombazosArriba[0]++;
        if ((regS[m.to] || 0) > (regS[m.from] || 0)) bombazosArriba[1]++;
      }
    });
    aggVol.push({ year, n: moves.length, vol });
    const stars = moves.filter(m => m.med >= 82).length;
    const avgPrice = moves.length ? Math.round(vol / moves.length) : 0;
    console.log([year, moves.length, stars, avgPrice, Math.min(...sizes), cntPos.POR, cntPos.DEF, cntPos.MED, cntPos.DEL, mediaLiga.toFixed(1), top3.toFixed(1), bot3.toFixed(1)].join(', '));
  }
  /* dirección acumulada: correlación fuerza registro ↔ neto */
  const pares = Object.entries(aggNet).map(([kk, v]) => [regS[kk] || 70, v]);
  const mx = pares.reduce((a, p) => a + p[0], 0) / pares.length;
  const my = pares.reduce((a, p) => a + p[1], 0) / pares.length;
  const cov = pares.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pares.length;
  const vx = pares.reduce((a, p) => a + (p[0] - mx) ** 2, 0) / pares.length;
  const vy = pares.reduce((a, p) => a + (p[1] - my) ** 2, 0) / pares.length;
  const r = cov / Math.sqrt(vx * vy);
  const volMedio = aggVol.reduce((a, x) => a + x.n, 0) / aggVol.length;
  console.log('resumen ' + brazo + ': volumen medio ' + volMedio.toFixed(1) + '/verano — r fuerza↔neto = ' + r.toFixed(2) + ' (negativo = grandes compradores) — bombazos que SUBEN ' + bombazosArriba[1] + '/' + bombazosArriba[0]);
  console.log('  netos (por fuerza): ' + pares.sort((a, b) => b[0] - a[0]).map(p => (clubName[Object.keys(aggNet).find(k2 => regS[k2] === p[0] && aggNet[k2] === p[1])] || '?') + ' s' + p[0] + ' ' + (p[1] >= 0 ? '+' : '') + p[1]).join(' | '));
}

const arg = (process.argv[2] || 'N').toUpperCase();
if (arg === 'TODOS') {
  Object.keys(BRAZOS).forEach(correBrazo);
} else {
  correBrazo(arg);
}
