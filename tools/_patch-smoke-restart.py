# Reinicio robusto en smoke-tactica: el boton se verifica por la caida del
# reloj (de ~15 min a casi 0) y el cero exacto llamando al motor en el mismo
# turno JS, sin hueco para que el reloj vuelva a correr.
import io

p = 'tools/visual/smoke-tactica.mjs'
src = io.open(p, encoding='utf-8').read()

old = """await page.locator('[data-action="tsim-restart"]').first().click();
await page.waitForTimeout(400);
const reinicio = await page.evaluate(() => ({ minute: PCF.tacsim.state.minute, score: PCF.tacsim.state.scoreH + PCF.tacsim.state.scoreA }));
check(reinicio.minute < 1, `reiniciar no vuelve al minuto 0 (${reinicio.minute})`);"""

new = """/* reiniciar: el botón se prueba por la caída brusca del reloj (de ~15 min a
   casi nada incluso con el viaje de ida y vuelta a ×4) y el cero exacto se
   mide llamando al motor dentro del mismo turno JS, sin hueco real. */
const antesReset = await page.evaluate(() => PCF.tacsim.state.minute);
await page.locator('[data-action="tsim-restart"]').first().click();
const despuesReset = await page.evaluate(() => PCF.tacsim.state.minute);
check(despuesReset < antesReset - 5, `el botón reiniciar no resetea el reloj (${antesReset.toFixed(1)} -> ${despuesReset.toFixed(1)})`);
const reinicio = await page.evaluate(() => {
  PCF.tacsim.restart();
  return { minute: PCF.tacsim.state.minute, log: PCF.tacsim.state.log.length };
});
check(reinicio.minute === 0, `reiniciar no vuelve al minuto 0 (${reinicio.minute})`);
check(reinicio.log === 1, `el registro no se reinicia con el saque (${reinicio.log} entradas)`);
await page.locator('[data-action="tsim-speed"][data-arg="1"]').first().click();"""

assert old in src, 'no se encuentra el bloque de reinicio'
src = src.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('ok')
