# Actualiza la seccion de simulacion de smoke-tactica.mjs al simulador 2D vivo.
import io

p = 'tools/visual/smoke-tactica.mjs'
src = io.open(p, encoding='utf-8').read()

old = """/* --- Simulación de jugada: animación montada con las fases --- */
await page.locator('[data-action="adv-tab"][data-arg="simulation"]').first().click();
await page.waitForTimeout(700);
const sim = await page.evaluate(() => ({
  animated: document.querySelectorAll('.adv-slot--sim').length,
  keyframes: document.querySelector('.adv__pitch style')?.textContent.includes('@keyframes') || false,
}));
console.log('=== SIMULACIÓN DE JUGADA ===');
console.log(JSON.stringify(sim, null, 1));
check(sim.animated >= 9, `jugadores animados ${sim.animated} < 9`);
check(sim.keyframes, 'no se generaron keyframes de la jugada');
await page.screenshot({ path: `${outDir}/tactica-simulacion.png` });
"""

new = """/* --- Simulación de jugada: simulador 2D en tiempo real contra el próximo rival --- */
await page.locator('[data-action="adv-tab"][data-arg="simulation"]').first().click();
await page.waitForTimeout(1200);
const simBoot = await page.evaluate(() => {
  const st = PCF.tacsim && PCF.tacsim.state;
  const fx = PCF.league.fixtureAt(PCF.league.state.ev);
  const esperado = fx ? (fx.h === PCF.league.U ? fx.a : fx.h) : null;
  return {
    canvas: document.querySelectorAll('[data-tsim-canvas]').length,
    minute0: st ? st.minute : -1,
    users: st ? st.users.filter(Boolean).length : 0,
    opps: st ? st.opps.length : 0,
    oppName: st ? st.sig.split('|')[2] : null,
    esperado,
    log: st ? st.log.length : 0,
    badge: document.querySelector('[data-tsim-badge]')?.textContent || '',
  };
});
console.log('=== SIMULACIÓN 2D: ARRANQUE ===');
console.log(JSON.stringify(simBoot, null, 1));
check(simBoot.canvas === 1, 'no se montó el canvas del simulador 2d');
check(simBoot.users === 11, `chapas del usuario ${simBoot.users} != 11`);
check(simBoot.opps === 11, `chapas del rival ${simBoot.opps} != 11`);
check(simBoot.oppName === simBoot.esperado, `el rival de la simulación (${simBoot.oppName}) no es el próximo del calendario (${simBoot.esperado})`);
check(simBoot.log >= 1, 'el registro no arranca con el saque inicial');
check(simBoot.badge.length > 0, 'la insignia de posesión no se pinta');

/* viva: el minuto avanza y las chapas se mueven */
const muestra1 = await page.evaluate(() => ({
  minute: PCF.tacsim.state.minute,
  pos: PCF.tacsim.state.users.filter(Boolean).slice(0, 4).map(u => [u.x.toFixed(2), u.y.toFixed(2)].join(',')),
}));
await page.waitForTimeout(2400);
const muestra2 = await page.evaluate(() => ({
  minute: PCF.tacsim.state.minute,
  pos: PCF.tacsim.state.users.filter(Boolean).slice(0, 4).map(u => [u.x.toFixed(2), u.y.toFixed(2)].join(',')),
  clock: document.querySelector('[data-tsim-clock]')?.textContent || '',
  possession: PCF.tacsim.state.possTicksH + PCF.tacsim.state.possTicksA,
}));
console.log('=== SIMULACIÓN 2D: EN VIVO ===');
console.log(JSON.stringify({ muestra1, muestra2 }, null, 1));
check(muestra2.minute > muestra1.minute, 'el reloj de la simulación no avanza');
check(muestra2.pos.some((p, i) => p !== muestra1.pos[i]), 'las chapas no se mueven');
check(/^[0-9]{2}'$/.test(muestra2.clock), `el reloj del marcador no pinta minutos (${muestra2.clock})`);
check(muestra2.possession > 100, 'la posesión no se acumula');

/* controles: pausa congela, reanudar sigue, ×4 acelera, reiniciar resetea */
await page.locator('[data-action="tsim-play"]').first().click();
await page.waitForTimeout(300);
const pausa1 = await page.evaluate(() => PCF.tacsim.state.minute);
await page.waitForTimeout(1100);
const pausa2 = await page.evaluate(() => ({
  minute: PCF.tacsim.state.minute,
  label: document.querySelector('[data-tsim-play]')?.textContent.trim() || '',
}));
check(pausa2.minute === pausa1, 'la pausa no congela el reloj');
check(/reanudar/i.test(pausa2.label), `el botón no ofrece reanudar (${pausa2.label})`);
await page.locator('[data-action="tsim-speed"][data-arg="4"]').first().click();
await page.waitForTimeout(300);
const rapida1 = await page.evaluate(() => PCF.tacsim.state.minute);
await page.waitForTimeout(1400);
const rapida2 = await page.evaluate(() => PCF.tacsim.state.minute);
console.log('=== CONTROLES ===');
console.log(JSON.stringify({ pausa1, pausa2, rapida1, rapida2 }, null, 1));
check(rapida2 - rapida1 > 1.2, `la velocidad ×4 no acelera (Δ${(rapida2 - rapida1).toFixed(2)} min)`);
await page.locator('[data-action="tsim-restart"]').first().click();
await page.waitForTimeout(400);
const reinicio = await page.evaluate(() => ({ minute: PCF.tacsim.state.minute, score: PCF.tacsim.state.scoreH + PCF.tacsim.state.scoreA }));
check(reinicio.minute < 1, `reiniciar no vuelve al minuto 0 (${reinicio.minute})`);
await page.screenshot({ path: `${outDir}/tactica-simulacion.png` });

/* el dibujo se ejecuta de verdad: con una flecha de ataque larga en el slot 7
   (trazada en esta misma sesión) la chapa se aleja de su posición base cuando
   ataca — se mide la desviación máxima observada en una ventana de juego. */
const fidelidad = await page.evaluate(async () => {
  const st = PCF.tacsim.state;
  const run = (PCF.league.state.tactics.advanced.runs.attack || {})['7'];
  const base = st.users[7] ? { x: st.users[7].baseX, y: st.users[7].baseY } : null;
  if (!run || !base) return { run, base, maxDev: 0 };
  let maxDev = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < 4200) {
    await new Promise(r => setTimeout(r, 120));
    const u = st.users[7];
    maxDev = Math.max(maxDev, Math.hypot(u.x - base.x, u.y - base.y));
  }
  return { run, base, maxDev };
});
console.log('=== FIDELIDAD DEL DIBUJO ===');
console.log(JSON.stringify(fidelidad, null, 1));
check(fidelidad.run && fidelidad.maxDev > 3, `la chapa con desmarque no ejecuta la flecha en la simulación (desviación ${fidelidad.maxDev && fidelidad.maxDev.toFixed ? fidelidad.maxDev.toFixed(1) : fidelidad.maxDev})`);
"""
assert old in src, 'seccion de simulacion no encontrada'
src = src.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('ok smoke-tactica')
