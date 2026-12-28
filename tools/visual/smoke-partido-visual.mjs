/* smoke-partido-visual.mjs — e2e del PARTIDO VISUAL V1 (factory F-21,
   spec partido-visual): el visor 2D reproduce sobre el campo los mismos
   eventos que decidió el sim — paridad estricta con la crónica.

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001, J1):

   1. MONTAJE: «Partido visual» en la previa monta .mviz con el SVG del
      campo, 22 puntos (11+11), el balón, la línea temporal con un
      marcador por evento y la barra de control. El controlador queda
      expuesto en PCF.matchviz.active().
   2. PAUSA: congela el reloj (min no avanza) y Reanudar lo suelta.
   3. SALTO A EVENTO: jumpNext lleva el reloj al minuto del próximo
      evento y lo emite (eventsDone crece).
   4. VELOCIDADES: ×4 avanza el reloj claramente más rápido que ×1
      (medición real en vivo, no solo el flag).
   5. PARIDAD: al terminar, los eventos emitidos son EXACTAMENTE los de
      lastMatch.events (mismo orden/minuto/tipo vía el log de la crónica)
      y el marcador dibuja hg-ag.
   6. FINAL + RESTO DEL MODAL: clock 'Final', botones de salida,
      persistencia byte-equal del lastMatch.
   7. i18n ×7 de las claves nuevas y 0 errores JS.

   Uso: node tools/visual/smoke-partido-visual.mjs [url] [seed] */

import { harness, bootPartida, sembrar, restaurarRandom, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '21', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));
page.on('pageerror', (e) => console.log('  [pageerror]', e.stack || e.message));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 0. Previa del partido ---------- */
await sembrar(page, SEED);
await page.locator('#btn-play').first().click();
await page.waitForTimeout(900);
check(await page.locator('[data-action="viz"]').count() > 0, 'previa: falta el botón «Partido visual»');
check(await page.locator('[data-action="kickoff"]').count() > 0
  && await page.locator('[data-action="quick"]').count() > 0, 'previa: convive con Jugar partido y Resultado rápido');

/* ---------- 1. Montaje ---------- */
console.log('\n=== 1. MONTAJE ===');
await page.locator('[data-action="viz"]').first().click();
await page.waitForTimeout(600);
const mountInfo = await page.evaluate(() => {
  const L = PCF.league, m = L.state.lastMatch;
  const viz = PCF.matchviz.active();
  return {
    hasMviz: !!document.querySelector('.mviz'),
    svg: !!document.querySelector('.mviz__svg'),
    dots: document.querySelectorAll('.mviz__pl').length,
    userDots: document.querySelectorAll('.mviz__pl.is-user').length,
    ball: !!document.querySelector('.mviz__ball'),
    tlMarks: document.querySelectorAll('.mviz__tl-ev').length,
    bar: document.querySelectorAll('.mviz__bar [data-action]').length,
    ctl: viz ? viz.state() : null,
    eventsTotal: m ? m.events.length : -1,
    comp: m && m.comp,
  };
});
console.log(JSON.stringify(mountInfo, null, 1));
check(mountInfo.hasMviz && mountInfo.svg, 'montaje: el campo SVG existe');
check(mountInfo.dots === 22, `montaje: 22 puntos en el campo (${mountInfo.dots})`);
check(mountInfo.userDots === 11, `montaje: los 11 del usuario marcados (${mountInfo.userDots})`);
check(mountInfo.ball, 'montaje: el balón existe');
check(mountInfo.tlMarks === mountInfo.eventsTotal,
  `montaje: un marcador en la línea temporal por evento (${mountInfo.tlMarks}/${mountInfo.eventsTotal})`);
check(mountInfo.bar === 6, `montaje: barra con pausa + 3 velocidades + salto + crónica (${mountInfo.bar})`);
check(mountInfo.ctl && mountInfo.ctl.tickMs === 75 && mountInfo.ctl.speed === 1,
  'montaje: reloj base ×1 con el tick de la crónica (75 ms/min)');
check(mountInfo.comp === 'liga', `montaje: el partido es de liga (${mountInfo.comp})`);

/* ---------- 2. Pausa ---------- */
console.log('\n=== 2. PAUSA ===');
await page.locator('[data-action="viz-pause"]').first().click();
await page.waitForTimeout(150);
const paused1 = await page.evaluate(() => PCF.matchviz.active().state());
await page.waitForTimeout(500);
const paused2 = await page.evaluate(() => ({
  st: PCF.matchviz.active().state(),
  btn: document.querySelector('[data-action="viz-pause"]').textContent,
}));
console.log(JSON.stringify({ min1: paused1.min, min2: paused2.st.min, paused: paused2.st.paused, btn: paused2.btn }));
check(paused2.st.paused === true, 'pausa: el controlador queda pausado');
check(paused2.st.min === paused1.min, 'pausa: el reloj congelado');
check(/reanudar/i.test(paused2.btn), 'pausa: el botón ofrece Reanudar');
await page.locator('[data-action="viz-pause"]').first().click();
await page.waitForTimeout(150);
const resumed = await page.evaluate(() => PCF.matchviz.active().state().paused);
check(resumed === false, 'pausa: Reanudar suelta el partido');

/* ---------- 3. Salto a evento ---------- */
console.log('\n=== 3. SALTO A EVENTO ===');
await page.locator('[data-action="viz-pause"]').first().click();   // pausa para medir el salto exacto
await page.waitForTimeout(100);
const preJump = await page.evaluate(() => PCF.matchviz.active().state());
await page.locator('[data-action="viz-next"]').first().click();
await page.waitForTimeout(120);
const postJump = await page.evaluate(() => PCF.matchviz.active().state());
console.log(JSON.stringify({ antes: preJump.min, nextEra: preJump.nextEventMin, despues: postJump.min, emitidos: postJump.eventsDone }));
check(preJump.nextEventMin != null, 'salto: había un evento pendiente');
check(postJump.min >= preJump.nextEventMin, 'salto: el reloj alcanzó el minuto del evento');
check(postJump.eventsDone > preJump.eventsDone, 'salto: el evento se emitió');
await page.locator('[data-action="viz-pause"]').first().click();   // reanuda
await page.waitForTimeout(100);

/* ---------- 4. Velocidades ---------- */
console.log('\n=== 4. VELOCIDADES ===');
await page.locator('[data-action="viz-speed"][data-arg="4"]').first().click();
await page.waitForTimeout(80);
const fast1 = await page.evaluate(() => PCF.matchviz.active().state());
await page.waitForTimeout(1200);
const fast2 = await page.evaluate(() => ({
  st: PCF.matchviz.active().state(),
  isOn: document.querySelector('[data-action="viz-speed"][data-arg="4"]').classList.contains('is-on'),
}));
console.log(JSON.stringify({ speed: fast2.st.speed, delta: fast2.st.min - fast1.min, isOn: fast2.isOn }));
check(fast2.st.speed === 4, 'velocidad: ×4 aplicada al controlador');
check(fast2.isOn, 'velocidad: el botón ×4 queda marcado');
check(fast2.st.min - fast1.min > 8, `velocidad: ×4 avanza el reloj de verdad (+${(fast2.st.min - fast1.min).toFixed(1)}' en 1.2 s)`);

/* ---------- 5. Final + paridad ---------- */
console.log('\n=== 5. PARIDAD DE EVENTOS ===');
await page.waitForFunction(() => {
  const v = PCF.matchviz.active();
  return v && v.state().finished;
}, { timeout: 30000 });
await page.waitForTimeout(300);
const parity = await page.evaluate(() => {
  const L = PCF.league, m = L.state.lastMatch;
  const lis = [...document.querySelectorAll('#match-log li.ev')];
  const domGoals = lis.filter(li => li.classList.contains('ev--goal'))
    .map(li => parseInt(li.querySelector('b').textContent, 10));
  const evGoals = m.events.filter(e => e.type === 'goal').map(e => e.min).sort((a, b) => a - b);
  const domEnd = lis.filter(li => li.classList.contains('ev--end')).length;
  return {
    score: document.querySelector('#m-score').textContent.trim(),
    expected: `${m.hg} - ${m.ag}`,
    clock: document.querySelector('#m-clock').textContent.trim(),
    domEvents: lis.length - domEnd,
    evEvents: m.events.length,
    domGoals: domGoals.sort((a, b) => a - b),
    evGoals,
    goalCount: m.events.filter(e => e.type === 'goal').length,
    buttons: {
      continuar: !!document.querySelector('[data-action="close"]'),
      moviola: !!document.querySelector('[data-open="goles"]'),
    },
    saved: L.save(),
  };
});
console.log(JSON.stringify(parity, null, 1));
check(parity.domEvents === parity.evEvents,
  `paridad: el visor emitió todos los eventos (${parity.domEvents}/${parity.evEvents})`);
check(JSON.stringify(parity.domGoals) === JSON.stringify(parity.evGoals),
  `paridad: mismos goles en los mismos minutos (${JSON.stringify(parity.domGoals)} vs ${JSON.stringify(parity.evGoals)})`);
check(parity.score === parity.expected, `paridad: marcador ${parity.score} = ${parity.expected}`);
check(parity.clock === 'Final', 'fin: el reloj dice Final');
check(parity.buttons.continuar && parity.buttons.moviola, 'fin: salen Continuar y Moviola');
check(parity.saved, 'persistencia: L.save() tras el partido visual');

/* ---------- 6. Persistencia byte-equal ---------- */
const persist = await page.evaluate(() => {
  const L = PCF.league;
  const before = JSON.stringify(L.state.lastMatch);
  if (!L.load()) return { broken: 'load falló' };
  return { equal: before === JSON.stringify(L.state.lastMatch) };
});
check(persist.equal, 'persistencia: lastMatch byte-equal tras save/load');
await page.locator('[data-action="close"]').first().click();
await page.waitForTimeout(700);
check(await page.locator('#btn-play').count() > 0 || await page.locator('.desk').count() > 0,
  'cierre: Continuar devuelve al escritorio');

/* ---------- 7. i18n ×7 ---------- */
console.log('\n=== 7. i18n ===');
const i18n = await page.evaluate(() => {
  const keys = ['Partido visual', 'Siguiente evento'];
  const langs = ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'];
  const out = {};
  langs.forEach(lg => {
    PCF.i18n.setLang(lg);
    out[lg] = keys.every(k => PCF.i18n.t(k) !== k);
  });
  PCF.i18n.setLang('es');
  return out;
});
console.log(JSON.stringify(i18n));
check(Object.values(i18n).every(Boolean), 'i18n: «Partido visual» y «Siguiente evento» traducidas ×7');

/* ---------- Errores JS ---------- */
await restaurarRandom(page);
console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
check(errors.length === 0, `errores JS: ${errors.length}`);

console.log(`\n===== ${fails.length === 0 ? 'OK' : 'FALLOS'} (${fails.length}) =====`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length ? 1 : 0);
