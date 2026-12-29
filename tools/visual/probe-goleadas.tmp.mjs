/* probe-goleadas — auditoría sesión 81: ¿el margen ≥10 es cola honesta
   o deriva sistémica? Simula la temporada del fixture con N semillas y
   lista TODOS los partidos con margen ≥8: marcador, equipos y su rango
   en la tabla final (posición del goleador y del goleado). */
import { harness, bootPartida, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const seeds = (process.argv[3] || '2,3').split(',').map(Number);

const { browser, page, errors } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

for (const seed of seeds) {
  const boot = await bootPartida(page, { url, sink: { errors } });
  if (!boot.booted) { console.log('FAIL boot'); break; }
  const rep = await page.evaluate(([src, s]) => {
    eval(src);
    const L = PCF.league, real = Math.random;
    Math.random = mulberry32(s);
    let n = 0;
    try { while (n < 500) { if (!L.playNext()) break; n++; } }
    finally { Math.random = real; }
    const st = L.standings();
    const rank = {};
    st.forEach((r, i) => { rank[r.team.id] = { pos: i + 1, name: r.team.name, pts: r.pts }; });
    const big = [];
    let partidos = 0, blow5 = 0, goles = 0, maxMg = 0;
    (L.state.results || []).forEach((j, ji) => j.forEach(m => {
      partidos++; goles += m.hg + m.ag;
      const mg = Math.abs(m.hg - m.ag);
      if (mg > maxMg) maxMg = mg;
      if (mg >= 5) blow5++;
      if (mg >= 8) {
        const h = rank[m.h] || { pos: '?', name: m.h }, a = rank[m.a] || { pos: '?', name: m.a };
        big.push(`J${ji + 1} ${h.name}(${h.pos}º) ${m.hg}-${m.ag} ${a.name}(${a.pos}º)`);
      }
    }));
    return { seed: s, partidos, goles, media: Math.round(goles / partidos * 100) / 100, maxMg, blow5, big, fired: !!(L.state.board && L.state.board.fired) };
  }, [PRNG_SRC, seed]);
  console.log(`=== seed ${rep.seed}: ${rep.partidos} partidos, ${rep.media} g/p, máx margen ${rep.maxMg}, ≥5: ${rep.blow5} (${Math.round(rep.blow5 / rep.partidos * 100)}%)${rep.fired ? ' [cese]' : ''} ===`);
  rep.big.forEach(l => console.log('  ' + l));
}
console.log('ERRORES JS:', errors.length);
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
