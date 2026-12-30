/* mide-goleadas.mjs — medición Monte Carlo de la distribución de
   marcadores del simulador de liga (factory F-53).

   Juega temporadas completas del fixture canónico con semillas
   independientes y agrega la distribución de márgenes. No es un detector:
   no pasa/falla por umbrales, deja la evidencia numérica para comparar
   antes/después de un afinado del motor.

   Uso: node tools/visual/mide-goleadas.mjs [url] [seedsCsv] [etiqueta]
     url       por defecto http://127.0.0.1:5194/
     seedsCsv  por defecto 2,3,4,5,6
     etiqueta  texto libre para identificar la corrida

   Salida: por semilla y TOTAL — partidos, goles/partido, margen máximo,
   partidos con margen >=5 y su tasa, partidos con margen >=10 y el
   histograma de márgenes 0..9,10+. */
import { harness, bootPartida, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const seeds = (process.argv[3] || '2,3,4,5,6').split(',').map(x => parseInt(x, 10)).filter(Number.isFinite);
const label = process.argv[4] || 'medicina';

const { browser, page, errors } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const total = { seeds: 0, partidos: 0, goles: 0, blow5: 0, blow10: 0, maxMg: 0, hist: Array(11).fill(0), rows: [] };
for (const seed of seeds) {
  const boot = await bootPartida(page, { url, sink: { errors } });
  if (!boot.booted) { console.log(`FAIL boot seed ${seed}`); break; }
  const rep = await page.evaluate(([src, s]) => {
    eval(src);
    const L = PCF.league, real = Math.random;
    Math.random = mulberry32(s);
    let n = 0;
    try { while (n < 500) { if (!L.playNext()) break; n++; } }
    finally { Math.random = real; }
    const out = { partidos: 0, goles: 0, blow5: 0, blow10: 0, maxMg: 0, hist: Array(11).fill(0), eventos: n, over: L.over, fired: !!(L.state.board && L.state.board.fired) };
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
  total.seeds++;
  total.partidos += rep.partidos; total.goles += rep.goles;
  total.blow5 += rep.blow5; total.blow10 += rep.blow10;
  if (rep.maxMg > total.maxMg) total.maxMg = rep.maxMg;
  rep.hist.forEach((n, i) => { total.hist[i] += n; });
  total.rows.push({ seed, ...rep });
  console.log(`seed ${seed}: ${rep.partidos} partidos · ${(rep.goles / rep.partidos).toFixed(2)} g/p · máx ${rep.maxMg} · ≥5 ${rep.blow5} (${(rep.blow5 / rep.partidos * 100).toFixed(2)}%) · ≥10 ${rep.blow10}${rep.fired ? ' · cese legal' : ''}`);
}
const pct = (n, d) => d ? +(n / d * 100).toFixed(2) : 0;
const summary = {
  label,
  seeds: total.seeds,
  partidos: total.partidos,
  goles: total.goles,
  mediaGoles: total.partidos ? +(total.goles / total.partidos).toFixed(3) : 0,
  margenMax: total.maxMg,
  margen5: { n: total.blow5, pct: pct(total.blow5, total.partidos) },
  margen10: { n: total.blow10, pct: pct(total.blow10, total.partidos) },
  histograma: Object.fromEntries(total.hist.map((n, i) => [i === 10 ? '10+' : String(i), n])),
  erroresJS: errors.length,
};
console.log('RESUMEN ' + JSON.stringify(summary));
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
process.exit(errors.length ? 1 : 0);
