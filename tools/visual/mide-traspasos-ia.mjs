/* mide-traspasos-ia.mjs — INSTRUMENTO DE MEDICIÓN del diseño de traspasos
   IA entre clubes (slice 10 de entre-temporadas). No es un smoke: es la
   sonda de calibración que mide el algoritmo candidato ANTES de escribirlo
   en evolution.js, siguiendo la regla permanente de la línea (medición
   primero, diseño cerrado documentado, implementación solo si la evidencia
   lo sostiene).

   Itera el mundo real de la semilla La Liga 2000/01 con la evolution.js
   viva (aging/retiradas/debuts/regeneración reales) e inyecta el paso de
   traspasos candidato al final de cada verano, midiendo por año:
   · volumen realizado de movimientos (objetivo: el ritmo real medido en
     los packs consecutivos — 30-76/verano en La Liga, 7-16% de la liga;
     la era 2000 es la baja) y de bombazos (med>=82: ~1,5/verano real);
   · salud del mundo: tamaños de plantilla (sin colapso), cobertura
     posicional mínima (POR sobre todo), media de la liga estable y
     concentración de talento (spread top3/bottom3) acotada a T+10.

   Uso: node tools/visual/mide-traspasos-ia.mjs [variante]
   Variantes: base (por defecto) — el candidato tal cual está parametrizado
   abajo. La cabecera de cada corrida imprime los parámetros. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');

/* ---------- algoritmo candidato (PROTOTIPO de medición — la versión que
   finalmente se implemente en evolution.js debe reproducir estos mismos
   parámetros una vez cerrado el diseño) ---------- */
const PARAMS = {
  protAge: 21,          // edad protegida: los <=21 no se mueven (sin cesiones en v1)
  pctStar: 5,           // % de inquietud del crack (med>=82)
  pctPro: 16,           // % de inquietud del resto
  capInOut: 3,          // máximo entradas/salidas por club y verano
  floor: { POR: 2, DEF: 4, MED: 4, DEL: 2 },  // el club no vende si queda bajo mínimo
  target: { POR: 3, DEF: 7, MED: 8, DEL: 4 }, // el destino solo compra si está bajo el objetivo
  bandaAbajo: 7,        // ajuste de nivel: med >= avgDestino - bandaAbajo
  bandaArriba: 5,       // ajuste de nivel: med <= avgDestino + bandaArriba
  minVenta: 14,         // el club no vende si su plantilla queda bajo este tamaño
};

const medOf = p => Math.round((p.pcf || {}).media || 60);
const idOf = p => p.qid || p.name;

/* transferPass prototipo: clubs = array vivo de clubes (forma de pack),
   year = año del verano, userKey = club en cuarentena (el del usuario),
   protQids = qids/nombres que debutaron este verano. Devuelve los movimientos. */
function transferPass(clubs, year, userKey, protQids, P) {
  const estado = new Map(); // key -> {c, avg, cnt, size, inn, out}
  const keyOf = c => c.club_qid || c.club_wikipedia_title;
  clubs.forEach(c => {
    const key = keyOf(c);
    const cnt = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    c.squad.forEach(p => { cnt[p.position] = (cnt[p.position] || 0) + 1; });
    const avg = c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
    estado.set(key, { c, avg, cnt, size: c.squad.length, inn: 0, out: 0 });
  });
  /* candidatos inquietos, en orden determinista */
  const cand = [];
  clubs.forEach(c => {
    const key = keyOf(c);
    if (key === userKey) return;
    c.squad.forEach(p => {
      if ((p.age_in_season || 30) <= P.protAge) return;
      if (protQids.has(idOf(p))) return;
      const med = medOf(p);
      const h = EV.hash(idOf(p) + '|trf|' + year) % 100;
      const thr = med >= 82 ? P.pctStar : P.pctPro;
      if (h < thr) cand.push({ p, from: key, med, ord: EV.hash(idOf(p) + '|tro|' + year) });
    });
  });
  cand.sort((a, b) => a.ord - b.ord);
  const moves = [];
  const idxClubs = clubs.filter(c => keyOf(c) !== userKey).map(c => keyOf(c));
  cand.forEach(cd => {
    const src = estado.get(cd.from);
    if (!src) return;
    if (src.out >= P.capInOut) return;
    if (src.size - 1 < P.minVenta) return;
    if ((src.cnt[cd.p.position] || 0) - 1 < (P.floor[cd.p.position] || 0)) return;
    /* destinos válidos: necesidad posicional y ajuste de nivel, ordenados
       deterministas por la semilla del jugador */
    const destinos = idxClubs
      .filter(k => k !== cd.from)
      .map(k => estado.get(k))
      .filter(d => d && d.inn < P.capInOut)
      .filter(d => (d.cnt[cd.p.position] || 0) < (P.target[cd.p.position] || 99))
      .filter(d => cd.med >= d.avg - P.bandaAbajo && cd.med <= d.avg + P.bandaArriba)
      .sort((a, b) => (EV.hash(idOf(cd.p) + '|trd|' + year + '|' + keyOf(a.c)) % 1000) - (EV.hash(idOf(cd.p) + '|trd|' + year + '|' + keyOf(b.c)) % 1000));
    if (!destinos.length) return;
    const dst = destinos[0];
    /* aplica el movimiento en vivo */
    src.c.squad = src.c.squad.filter(x => x !== cd.p);
    dst.c.squad.push(cd.p);
    src.out++; dst.inn++;
    src.size--; dst.size++;
    src.cnt[cd.p.position]--; dst.cnt[cd.p.position]++;
    moves.push({ name: cd.p.name, qid: cd.p.qid || null, med: cd.med, age: cd.p.age_in_season, pos: cd.p.position, from: cd.from, to: keyOf(dst.c) });
  });
  return moves;
}

/* ---------- simulación del mundo a N años ---------- */
const YEAR0 = 2000;
const N = 10;
const USER_KEY = (seed.clubs.find(c => (c.club_name || '').includes('Real Madrid')) || {}).club_qid;

/* replicar la iteración de la composición: evolveStep + traspasos al final
   de cada verano. La regeneración de cantera necesita ctx — se construye
   igual que en evolvePack. */
const pool = EVP.namePoolOf(seed);
const taken = new Set(pool.realNames);
const ctx = { pool, taken, mineNames: new Set(), winterFn: null };  // instrumento del brazo original: invierno apagado para no confundir la medida

let world = JSON.parse(JSON.stringify(seed));
const clubName = {};
seed.clubs.forEach(c => { clubName[c.club_qid] = c.club_name; });

console.log('parámetros:', JSON.stringify(PARAMS));
console.log('año, movimientos, bombazos(82+), medMediaMovidos, minSize, maxSize, meanSize, minPOR, mediaLiga, top3avg, bot3avg');
for (let k = 1; k <= N; k++) {
  const year = YEAR0 + k;
  const step = EVP.evolveStep ? null : null;
  /* evolveStep no está exportado suelto en todos los builds; usar el paso
     interno a través de evolvePack es inviable aquí — así que este
     instrumento asume que evolution.js exporta evolveStep (lo hace como
     parte del objeto pack desde el slice 3). */
  const st = globalThis.PCF.evolution.pack.evolveStep(world, year, USER_KEY, new Set(), ctx);
  world = st.pack;
  /* protegidos: los debutantes de este verano */
  const prot = new Set(st.debuts.map(d => d.qid || d.name));
  const realClubs = world.clubs.map(c => c);
  const moves = transferPass(realClubs, year, USER_KEY, prot, PARAMS);
  /* métricas del año */
  const sizes = realClubs.map(c => c.squad.length);
  const pors = realClubs.map(c => c.squad.filter(p => p.position === 'POR').length);
  const allMed = realClubs.flatMap(c => c.squad.map(medOf));
  const mediaLiga = allMed.reduce((a, b) => a + b, 0) / allMed.length;
  const avgs = realClubs.map(c => c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 0).sort((a, b) => b - a);
  const top3 = avgs.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
  const bot3 = avgs.slice(-3).reduce((a, b) => a + b, 0) / 3;
  const stars = moves.filter(m => m.med >= 82).length;
  const medMov = moves.length ? (moves.reduce((a, m) => a + m.med, 0) / moves.length).toFixed(1) : '-';
  console.log([year, moves.length, stars, medMov, Math.min(...sizes), Math.max(...sizes), (sizes.reduce((a, b) => a + b, 0) / sizes.length).toFixed(1), Math.min(...pors), mediaLiga.toFixed(1), top3.toFixed(1), bot3.toFixed(1)].join(', '));
  if (k === 1) {
    console.log('  muestra verano 1:', moves.slice(0, 10).map(m => m.name + ' ' + m.med + ' ' + (clubName[m.from] || m.from) + '->' + (clubName[m.to] || m.to)).join(' | '));
  }
}
