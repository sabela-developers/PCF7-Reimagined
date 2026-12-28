/* smoke-partido-interactivo.mjs — e2e de la CONFIGURACIÓN DEL PARTIDO
   (factory F-39, spec docs/factory/specs/partido-interactivo.md PI-1).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. API: S.mcfg {mode,speed,comments,keys} con los defectos de la spec
      (cursores + Z/X/C/Espacio/P), matchCfg/matchCfgSet/matchCfgKey
      (ok/conflict) /matchCfgKeysReset y MCFG_ACTIONS = las nueve.
   2. ACCESOS: desde Opciones (pestaña «Partido» → botón a la pantalla)
      y desde la previa del partido (botón «Configurar partido»,
      vuelta por screenReturn).
   3. UI: 4 tarjetas de modo (interactivo con chip «en camino»), seg de
      velocidad, switch de comentarios, diagrama de teclado con las 9
      teclas asignadas iluminadas y lista de acciones.
   4. REDEFINICIÓN: armar una acción muestra «Pulsa una tecla…», la
      tecla capturada queda asignada (e.code), el conflicto se avisa sin
      pisar el enlace, Esc cancela y Restaurar defectos repone la tabla.
   5. PERSISTENCIA: save + load conserva modo/velocidad/comentarios/teclas
      (está en el save, migración cero).
   6. PREVIA: el modo por defecto marca el botón primario btn--go; el
      interactivo sale bloqueado con chip (PI-2 no ha aterrizado) y con
      el anillo de defecto si lo eligió el míster.
   7. TECLA VIVA: la pausa redefinible funciona ya en el partido visual.

   Uso: node tools/visual/smoke-partido-interactivo.mjs [url] [seed] */

import { harness, bootPartida, sembrar } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. API y defectos ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, c = L.matchCfg();
  const before = { mode: c.mode, speed: c.speed, comments: c.comments, keys: { ...c.keys } };
  const conflict = L.matchCfgKey('shoot', c.keys.pass);
  const own = L.matchCfgKey('shoot', c.keys.shoot);
  const ok = L.matchCfgKey('shoot', 'KeyB');
  L.matchCfgKeysReset();
  return {
    fns: ['matchCfg', 'matchCfgSet', 'matchCfgKey', 'matchCfgKeysReset'].every(k => typeof L[k] === 'function'),
    acts: Array.isArray(L.MCFG_ACTIONS) ? L.MCFG_ACTIONS.slice() : [],
    defs: before,
    conflict, own, ok,
    keysAfter: { ...L.matchCfg().keys },
  };
});
check(api.fns, 'faltan exports de la configuración del partido');
check(api.acts.length === 9 && ['up', 'down', 'left', 'right', 'pass', 'shoot', 'sprint', 'change', 'pause']
  .every(a => api.acts.includes(a)), `MCFG_ACTIONS no son las nueve de la spec: ${api.acts}`);
check(api.defs.mode === 'cronica' && api.defs.speed === 1 && api.defs.comments === true,
  `los defectos de modo/velocidad/comentarios no son los esperados: ${JSON.stringify(api.defs)}`);
const DEF = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', pass: 'KeyZ', shoot: 'KeyX', sprint: 'KeyC', change: 'Space', pause: 'KeyP' };
check(Object.entries(DEF).every(([a, k]) => api.defs.keys[a] === k && api.keysAfter[a] === k),
  'la tabla por defecto no es cursores+Z/X/C/Espacio/P o el reset no la repuso');
check(api.conflict === 'conflict:pass', `el conflicto no se detectó: ${api.conflict}`);
check(api.own === 'ok', `reasignar a su propia tecla no debería chocar: ${api.own}`);
check(api.ok === 'ok', `la asignación sana no volvió ok: ${api.ok}`);
console.log('  api:', JSON.stringify({ acts: api.acts.length, conflict: api.conflict, own: api.own }));

/* ---------- 2. Acceso desde Opciones ---------- */
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'opciones';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(700);
check(await page.locator('.opt-tab[data-arg="partido"]').count() === 1, 'no hay pestaña «Partido» en Opciones');
await page.click('.opt-tab[data-arg="partido"]');
await page.waitForTimeout(400);
check(await page.locator('.opt-mcfg').count() === 1, 'la pestaña Partido no muestra el resumen de configuración');
await page.click('.opt-mcfg [data-open="partidocfg"]');
await page.waitForTimeout(800);
check(await page.locator('#screen:not([hidden]) .mcfg').count() === 1, 'la pantalla de configuración no se abrió desde Opciones');

/* ---------- 3. UI de la pantalla ---------- */
const ui = await page.evaluate(() => ({
  modos: document.querySelectorAll('.mcfg-mode').length,
  soon: !!document.querySelector('.mcfg-mode__soon'),
  onMode: document.querySelector('.mcfg-mode.is-on')?.dataset.arg || null,
  speeds: [...document.querySelectorAll('[data-action="mcfg-speed"]')].length,
  comments: !!document.querySelector('[data-action="mcfg-comments"]'),
  bound: document.querySelectorAll('.keycap.is-bound').length,
  acts: document.querySelectorAll('.mcfg-act').length,
  reset: !!document.querySelector('[data-action="mcfg-keys-reset"]'),
}));
check(ui.modos === 4, `no hay 4 tarjetas de modo (${ui.modos})`);
check(ui.soon, 'el modo interactivo no lleva el chip «en camino»');
check(ui.onMode === 'cronica', `el modo por defecto no arranca en crónica: ${ui.onMode}`);
check(ui.speeds === 3 && ui.comments, 'faltan el seg de velocidad o el switch de comentarios');
check(ui.bound === 9, `el diagrama no ilumina las 9 teclas asignadas (${ui.bound})`);
check(ui.acts === 9 && ui.reset, 'la lista de acciones o el botón de defectos no están');
console.log('  ui:', JSON.stringify(ui));

/* ---------- 4. Cambios de preferencia por la vía UI ---------- */
await page.click('.mcfg-mode[data-arg="viz"]');
await page.waitForTimeout(400);
await page.click('[data-action="mcfg-speed"][data-arg="4"]');
await page.waitForTimeout(300);
await page.click('[data-action="mcfg-comments"]');
await page.waitForTimeout(300);
const pref = await page.evaluate(() => { const c = PCF.league.matchCfg(); return { mode: c.mode, speed: c.speed, comments: c.comments }; });
check(pref.mode === 'viz' && pref.speed === 4 && pref.comments === false,
  `los clics no movieron la preferencia: ${JSON.stringify(pref)}`);

/* ---------- 5. Persistencia save/load ---------- */
const persist = await page.evaluate(() => {
  const L = PCF.league;
  L.save();
  const ok = L.load();
  const c = L.matchCfg();
  return { ok, mode: c.mode, speed: c.speed, comments: c.comments };
});
check(persist.ok === true, 'el save no cargó de vuelta');
check(persist.mode === 'viz' && persist.speed === 4 && persist.comments === false,
  `la configuración no sobrevivió al save/load: ${JSON.stringify(persist)}`);
console.log('  persist:', JSON.stringify(persist));

/* ---------- 6. Redefinición de teclas ---------- */
await page.click('.mcfg-act[data-arg="pass"]');
await page.waitForTimeout(300);
check(await page.locator('.mcfg-act.is-armed .mcfg-act__wait').count() === 1, 'armar la acción no muestra «Pulsa una tecla…»');
await page.keyboard.press('g');
await page.waitForTimeout(300);
const redef = await page.evaluate(() => PCF.league.matchCfg().keys.pass);
check(redef === 'KeyG', `la tecla capturada no quedó asignada: ${redef}`);
check(await page.locator('.keycap.is-bound').count() === 9, 'el diagrama no sigue iluminando las 9 teclas tras redefinir');

/* conflicto: asignar a «tiro» la tecla que ya es de «pase» */
await page.click('.mcfg-act[data-arg="shoot"]');
await page.waitForTimeout(300);
await page.keyboard.press('g');
await page.waitForTimeout(300);
const confl = await page.evaluate(() => ({
  shoot: PCF.league.matchCfg().keys.shoot,
  warn: !!document.querySelector('.mcfg__warn'),
}));
check(confl.warn, 'el conflicto no se avisó en la pantalla');
check(confl.shoot === 'KeyX', `el conflicto pisó el enlace vigente: ${confl.shoot}`);

/* Esc cancela la captura sin tocar nada */
await page.click('.mcfg-act[data-arg="sprint"]');
await page.waitForTimeout(300);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
const esc = await page.evaluate(() => ({
  sprint: PCF.league.matchCfg().keys.sprint,
  armed: document.querySelectorAll('.mcfg-act.is-armed').length,
  screen: !document.querySelector('#screen').hidden,
}));
check(esc.sprint === 'KeyC' && esc.armed === 0, `Esc no canceló limpio: ${JSON.stringify(esc)}`);
check(esc.screen === true, 'Esc cerró la pantalla en vez de cancelar la captura');

/* Restaurar defectos */
await page.click('[data-action="mcfg-keys-reset"]');
await page.waitForTimeout(300);
const resetKeys = await page.evaluate(() => PCF.league.matchCfg().keys);
check(resetKeys.pass === 'KeyZ' && resetKeys.shoot === 'KeyX' && resetKeys.pause === 'KeyP',
  'Restaurar defectos no repuso la tabla');
console.log('  teclas: redefinida KeyG, conflicto avisado, Esc cancela, defectos repuestos');

/* ---------- 7. Acceso desde la previa + primario por defecto ---------- */
await page.click('[data-action="close-screen"]');
await page.waitForTimeout(600);
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'partido';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(700);
const previa = await page.evaluate(() => ({
  cfg: !!document.querySelector('#match-actions [data-open="partidocfg"]'),
  lock: !!document.querySelector('#match-actions .btn--lock[disabled]'),
  go: document.querySelector('#match-actions .btn--go')?.dataset.action || null,
}));
check(previa.cfg, 'la previa no tiene el botón «Configurar partido»');
check(previa.lock, 'la previa no muestra el modo interactivo bloqueado');
check(previa.go === 'viz', `el modo por defecto no marca el primario: ${previa.go}`);

/* el interactivo por defecto lleva el anillo de defecto bloqueado */
await page.evaluate(() => PCF.league.matchCfgSet({ mode: 'interactive' }));
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'partido';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(400);
check(await page.locator('#match-actions .btn--lock.is-def').count() === 1,
  'el interactivo elegido no lleva el anillo de defecto en la previa');
await page.evaluate(() => PCF.league.matchCfgSet({ mode: 'viz' }));

/* previa → configuración → volver devuelve al modal del partido */
await page.click('#match-actions [data-open="partidocfg"]');
await page.waitForTimeout(700);
check(await page.locator('#screen:not([hidden]) .mcfg').count() === 1, 'la previa no abrió la configuración');
await page.click('[data-action="close-screen"]');
await page.waitForTimeout(700);
check(await page.locator('#modal:not([hidden]) .match__actions [data-action="viz"]').count() === 1,
  'al volver no reapareció la previa del partido');

/* ---------- 8. La tecla de pausa ya manda en el partido visual ---------- */
await sembrar(page, SEED);
await page.click('#match-actions [data-action="viz"]');
await page.waitForTimeout(1600);
check(await page.locator('.mviz').count() === 1, 'el partido visual no montó el visor');
await page.keyboard.press('p');
await page.waitForTimeout(400);
const paused1 = await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().paused);
check(paused1 === true, 'la tecla de pausa no pausó el partido visual');
await page.keyboard.press('p');
await page.waitForTimeout(400);
const paused2 = await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().paused);
check(paused2 === false, 'la tecla de pausa no reanudó el partido visual');
console.log('  viz: pausa por tecla P alterna pausado', paused1, '→', paused2);
/* cerrar el modal fuerza el pitido final (liveCommit) — estado sano */
await page.keyboard.press('Escape');
await page.waitForTimeout(800);
check(await page.evaluate(() => !PCF.league.liveMatch()), 'el partido abierto no cerró al salir de la previa');

console.log('\n=== RESUMEN ===');
console.log('errores consola:', errors.length);
if (errors.length) errors.slice(0, 8).forEach(e => console.log('  -', e));
console.log('fails:', fails.length);
if (fails.length) fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
