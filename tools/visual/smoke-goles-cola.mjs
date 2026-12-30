/* smoke-goles-cola.mjs — contrato estadístico del afinado de la cola
   de goles (factory F-53, respuesta 14: afilar el motor, no el detector).

   Juega las mismas cinco temporadas sembradas de mide-goleadas y exige
   la banda acordada: media de goles dentro del fútbol normal, margen ≥5
   hacia el 2-4% real, sin márgenes de 8+ en la muestra y sin errores JS.

   Uso: node tools/visual/smoke-goles-cola.mjs [url] [seedsCsv] */
import { harness, bootPartida, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const seeds = (process.argv[3] || '2,3,4,5,6').split(',').map(x => parseInt(x, 10)).filter(Number.isFinite);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const total = { partidos: 0, goles: 0, blow5: 0, blow10: 0, maxMg: 0, hist: Array(11).fill(0) };
console.log('=== COLA DE GOLES — 5 TEMPORADAS SEMBRADAS ===');
for (const seed of seeds) {
  const boot = await bootPartida(page, { url, sink: { errors } });
  check(!!boot.booted, `seed ${seed}: no arrancó el pack`);
  if (!boot.booted) continue;
  const rep = await page.evaluate(([src, s]) => {
    eval(src);
    const L = PCF.league, real = Math.random;
    Math.random = mulberry32(s);
    let n = 0;
    try { while (n < 500) { if (!L.playNext()) break; n++; } }
    finally { Math.random = real; }
    const out = { partidos: 0, goles: 0, blow5: 0, blow10: 0, maxMg: 0, hist: Array(11).fill(0) };
    (L.state.results || []).forEach(j => j.forEach(m => {
      out.partidos++; out.goles += m.hg + m.ag;
      const mg = Math.abs(m.hg - m.ag);
      if (mg > out.maxMg) out.maxMg = mg;
      if (mg >= 5) out.blow5++;
      if (mg >= 10) out.blow10++;
      out.hist[Math.min(10, mg)]++;
    }));
    return out;
  }, [PRNG_SRC, seed]);
  total.partidos += rep.partidos; total.goles += rep.goles;
  total.blow5 += rep.blow5; total.blow10 += rep.blow10;
  total.maxMg = Math.max(total.maxMg, rep.maxMg);
  rep.hist.forEach((n, i) => { total.hist[i] += n; });
  console.log(`  seed ${seed}: ${rep.partidos} partidos · ${(rep.goles / rep.partidos).toFixed(2)} g/p · máx ${rep.maxMg} · ≥5 ${rep.blow5}`);
}

const mean = total.goles / Math.max(1, total.partidos);
const pct5 = total.blow5 / Math.max(1, total.partidos) * 100;
const pct10 = total.blow10 / Math.max(1, total.partidos) * 100;
console.log(`  TOTAL: ${total.partidos} partidos · ${mean.toFixed(3)} g/p · ≥5 ${total.blow5} (${pct5.toFixed(2)}%) · máx ${total.maxMg}`);
console.log(`  histograma 0..9,10+: ${total.hist.join('/')}`);

check(total.partidos >= seeds.length * 300, `muestra corta: ${total.partidos} partidos`);
check(mean >= 2.4 && mean <= 3.2, `media de goles fuera del fútbol normal: ${mean.toFixed(3)}`);
check(pct5 >= 1.5 && pct5 <= 4.2, `tasa de márgenes ≥5 fuera de la banda objetivo: ${pct5.toFixed(2)}%`);
check(total.maxMg <= 7, `margen extremo persistente: máximo ${total.maxMg}`);
check(total.blow10 === 0, `siguen existiendo márgenes ≥10: ${total.blow10} (${pct10.toFixed(2)}%)`);

console.log('\n=== RESUMEN ===');
console.log(`fallos de aserción: ${fails.length}`);
fails.forEach(f => console.log('  - ' + f));
console.log(`errores JS de consola/pageerror: ${errors.length}`);
errors.slice(0, 10).forEach(e => console.log('  - ' + e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
