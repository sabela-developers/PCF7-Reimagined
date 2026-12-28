/* smoke-partido-visual.mjs — e2e del PARTIDO VISUAL (factory F-21 V1 +
   F-22 V2, spec partido-visual): el visor 2D reproduce sobre el campo lo
   que el partido abierto decide por tramos — en vivo, con cambios en la
   pausa que pesan en el tramo restante.

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001, J1):

   1. MONTAJE: «Partido visual» en la previa abre el partido SIN sortear
      (LIVE activo, sin lastMatch) y monta .mviz con el SVG del campo, 22
      puntos (11+11), el balón, línea temporal SIN marcadores (llegan con
      la narración) y la barra con el botón Cambios.
   2. PAUSA: congela el reloj (min no avanza) y Reanudar lo suelta.
   3. PANEL DE CAMBIOS: «Cambios» abre el panel dentro del .mviz y pausa
      el partido; planes A/B/C con el activo marcado y la lista Sale/Entra.
   4. SUSTITUCIÓN REAL: Sale→Entra cambia S.xi, suma al contador, narra el
      cambio en la crónica (evento 'sub') y el punto del campo hereda el
      entrante. La fuerza del equipo se mueve (efecto del cambio).
   5. TOPE ×3 Y NO REINGRESO: el cuarto cambio es rechazado y quien salió
      no aparece en el banquillo disponible.
   6. PLAN EN VIVO: viz-plan conmuta pro.activeSlot y re-deriva la presión.
   7. SALTO A EVENTO: jumpNext lleva el reloj al próximo minuto pendiente
      (peek del partido abierto) y lo emite.
   8. VELOCIDADES: ×4 avanza el reloj claramente más rápido que ×1.
   9. PARIDAD: al terminar, los eventos emitidos son EXACTAMENTE los de
      lastMatch.events post-commit y el marcador dibuja hg-ag.
   10. CIERRE A MITAD: un segundo partido visual abandonado a mitad se
      compromete igual (liveCommit): lastMatch cerrado, sin LIVE.
   11. i18n ×7 de las claves nuevas y 0 errores JS.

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

/* ---------- 1. Montaje del partido abierto ---------- */
console.log('\n=== 1. MONTAJE ===');
await page.locator('[data-action="viz"]').first().click();
await page.waitForTimeout(600);
const mountInfo = await page.evaluate(() => {
  const L = PCF.league, live = L.liveMatch && L.liveMatch();
  const viz = PCF.matchviz.active();
  return {
    hasMviz: !!document.querySelector('.mviz'),
    svg: !!document.querySelector('.mviz__svg'),
    dots: document.querySelectorAll('.mviz__pl').length,
    userDots: document.querySelectorAll('.mviz__pl.is-user').length,
    ball: !!document.querySelector('.mviz__ball'),
    tlMarks: document.querySelectorAll('.mviz__tl-ev').length,
    bar: document.querySelectorAll('.mviz__bar [data-action]').length,
    changesBtn: !!document.querySelector('[data-action="viz-changes"]'),
    panel: !!document.querySelector('.mviz__panel'),
    ctl: viz ? viz.state() : null,
    liveOpen: !!live,
    comp: live && live.e && live.e.comp,
    lastMatchYet: !!L.state.lastMatch,
  };
});
console.log(JSON.stringify(mountInfo, null, 1));
check(mountInfo.hasMviz && mountInfo.svg, 'montaje: el campo SVG existe');
check(mountInfo.dots === 22, `montaje: 22 puntos en el campo (${mountInfo.dots})`);
check(mountInfo.userDots === 11, `montaje: los 11 del usuario marcados (${mountInfo.userDots})`);
check(mountInfo.ball, 'montaje: el balón existe');
check(mountInfo.tlMarks === 0, `montaje: la línea temporal nace sin marcadores (feed perezoso, ${mountInfo.tlMarks})`);
check(mountInfo.bar === 7, `montaje: barra con pausa + 3 velocidades + salto + cambios + crónica (${mountInfo.bar})`);
check(mountInfo.changesBtn && mountInfo.panel, 'montaje: botón Cambios y panel dentro del .mviz');
check(mountInfo.ctl && mountInfo.ctl.tickMs === 75 && mountInfo.ctl.speed === 1,
  'montaje: reloj base ×1 con el tick de la crónica (75 ms/min)');
check(mountInfo.liveOpen && !mountInfo.lastMatchYet,
  'montaje: partido ABIERTO (LIVE activo, lastMatch aún sin cerrar)');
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

/* ---------- 3. Panel de cambios ---------- */
console.log('\n=== 3. PANEL DE CAMBIOS ===');
await page.locator('[data-action="viz-changes"]').first().click();
await page.waitForTimeout(250);
const panelInfo = await page.evaluate(() => {
  const panel = document.querySelector('.mviz__panel');
  return {
    visible: panel && !panel.hidden,
    inside: !!(panel && panel.closest('.mviz')),
    paused: PCF.matchviz.active().state().paused,
    plans: panel ? panel.querySelectorAll('[data-mviz-plans] button').length : 0,
    planOn: panel ? panel.querySelectorAll('[data-mviz-plans] button.is-on').length : 0,
    saleRows: panel ? panel.querySelectorAll('[data-action="viz-out"]').length : 0,
    entraRows: panel ? panel.querySelectorAll('[data-action="viz-in"]').length : 0,
    adv: panel ? (panel.querySelector('[data-mviz-adv]') || {}).textContent || '' : '',
    segundo: PCF.league.feedLevel('segundo'),
  };
});
console.log(JSON.stringify(panelInfo, null, 1));
check(panelInfo.visible && panelInfo.inside, 'panel: se abre dentro del .mviz');
check(panelInfo.paused, 'panel: abrir Cambios deja el partido en pausa');
check(panelInfo.plans === 3 && panelInfo.planOn === 1,
  `panel: tres planes con el activo marcado (${panelInfo.plans}/${panelInfo.planOn})`);
check(panelInfo.saleRows === 11, `panel: los 11 titulares en «Sale» (${panelInfo.saleRows})`);
check(panelInfo.entraRows > 0, `panel: banquillo con relevos (${panelInfo.entraRows})`);
if (panelInfo.segundo === 'top' || panelInfo.segundo === 'mid') {
  check(panelInfo.adv.length > 0, `panel: el consejo del segundo tiene línea (banda ${panelInfo.segundo})`);
} else {
  console.log(`  (segundo banda ${panelInfo.segundo}: sin línea, correcto)`);
}

/* ---------- 4. Sustitución real ---------- */
console.log('\n=== 4. SUSTITUCIÓN REAL ===');
const subPick = await page.evaluate(() => {
  const L = PCF.league;
  const xi = L.state.xi.map((id, i) => ({ id, i, p: L.player(id) })).filter(r => r.p);
  const bench = L.liveBench();
  /* El cambio con más delta de media para que el efecto sea visible. */
  const out = xi.reduce((a, b) => (b.p.med < a.p.med ? b : a));
  const inn = bench.reduce((a, b) => (b.med > a.med ? b : a));
  return { outI: out.i, outId: out.id, outName: out.p.short, inId: inn.id, inName: inn.short, strength: L.userStrength() };
});
console.log(JSON.stringify(subPick, null, 1));
await page.locator(`[data-action="viz-out"][data-arg="${subPick.outI}"]`).first().click();
await page.waitForTimeout(120);
await page.locator(`[data-action="viz-in"][data-arg="${subPick.inId}"]`).first().click();
await page.waitForTimeout(250);
const subDone = await page.evaluate(({ outId, inId }) => {
  const L = PCF.league, live = L.liveMatch();
  return {
    xiHasIn: L.state.xi.includes(inId),
    xiLostOut: !L.state.xi.includes(outId),
    subs: live ? live.subs.length : -1,
    strength: L.userStrength(),
    subEvLog: document.querySelectorAll('#match-log li.ev--sub').length,
    subEvBuf: live ? live.emitted.filter(e => e.type === 'sub').length : -1,
    subMarks: document.querySelectorAll('.mviz__tl-ev.ev--sub').length,
  };
}, subPick);
console.log(JSON.stringify(subDone, null, 1));
check(subDone.xiHasIn && subDone.xiLostOut, 'cambio: el entrante ocupa el once y el saliente se fue');
check(subDone.subs === 1, `cambio: contador de cambios a 1 (${subDone.subs})`);
check(subDone.subEvLog >= 1 && subDone.subEvBuf >= 1, 'cambio: narrado en la crónica (evento sub)');
check(subDone.subMarks >= 1, 'cambio: marcador de cambio en la línea temporal');
check(subDone.strength !== subPick.strength,
  `cambio: la fuerza del equipo se movió (${subPick.strength.toFixed(2)} → ${subDone.strength.toFixed(2)})`);

/* ---------- 5. Tope ×3 y no reingreso ---------- */
console.log('\n=== 5. TOPE Y NO REINGRESO ===');
for (let n = 0; n < 2; n++) {
  const pick = await page.evaluate(nth => {
    const L = PCF.league;
    const xi = L.state.xi.map((id, i) => ({ id, i, p: L.player(id) })).filter(r => r.p);
    const bench = L.liveBench();
    return xi.length && bench.length ? { i: xi[nth].i, inId: bench[0].id } : null;
  }, n);
  if (!pick) break;
  await page.locator(`[data-action="viz-out"][data-arg="${pick.i}"]`).first().click();
  await page.waitForTimeout(100);
  await page.locator(`[data-action="viz-in"][data-arg="${pick.inId}"]`).first().click();
  await page.waitForTimeout(150);
}
const cap = await page.evaluate(() => {
  const L = PCF.league, live = L.liveMatch();
  const outSet = new Set(live.subs.map(s => s.outId));
  return {
    subs: live.subs.length,
    benchHasOut: L.liveBench().some(p => outSet.has(p.id)),
    leftInXi: live.subs.some(s => L.state.xi.includes(s.outId)),
  };
});
console.log(JSON.stringify(cap, null, 1));
check(cap.subs === 3, `tope: tres cambios realizados (${cap.subs})`);
check(!cap.benchHasOut, 'no reingreso: quien salió no está en el banquillo');
check(!cap.leftInXi, 'no reingreso: ningún saliente volvió al once');
/* El cuarto cambio por UI debe ser rechazado. */
const fourth = await page.evaluate(() => {
  const L = PCF.league;
  const xi = L.state.xi.map((id, i) => ({ id, i, p: L.player(id) })).filter(r => r.p);
  const bench = L.liveBench();
  return xi.length && bench.length ? { i: xi[0].i, inId: bench[0].id } : null;
});
await page.locator(`[data-action="viz-out"][data-arg="${fourth.i}"]`).first().click();
await page.waitForTimeout(100);
await page.locator(`[data-action="viz-in"][data-arg="${fourth.inId}"]`).first().click();
await page.waitForTimeout(200);
const afterFourth = await page.evaluate(() => PCF.league.liveMatch().subs.length);
check(afterFourth === 3, `tope: el cuarto cambio fue rechazado (${afterFourth}/3)`);

/* ---------- 6. Plan en vivo ---------- */
console.log('\n=== 6. PLAN EN VIVO ===');
const planInfo = await page.evaluate(() => {
  const pro = PCF.league.state.tactics.pro;
  const prev = pro.activeSlot;
  return { prev, next: (prev + 1) % 3 };
});
await page.locator(`[data-action="viz-plan"][data-arg="${planInfo.next}"]`).first().click();
await page.waitForTimeout(200);
const planDone = await page.evaluate(k => {
  const s = PCF.league.state;
  const pro = s.tactics.pro;
  const px = pro.slots[k].pressureLineX;
  const expected = typeof px === 'number'
    ? Math.min(4, Math.max(0, Math.round((Math.min(0.72, Math.max(0.24, px)) - 0.24) / 0.48 * 4)))
    : s.tactics.pressure;
  return { active: pro.activeSlot, pressure: s.tactics.pressure, expected };
}, planInfo.next);
console.log(JSON.stringify({ ...planInfo, ...planDone }));
check(planDone.active === planInfo.next, 'plan: el slot activo cambió en vivo');
check(planDone.pressure === planDone.expected,
  `plan: presión re-derivada del slot (${planDone.pressure} = ${planDone.expected})`);

/* ---------- 7. Salto a evento ---------- */
console.log('\n=== 7. SALTO A EVENTO ===');
const preJump = await page.evaluate(() => PCF.matchviz.active().state());
await page.locator('[data-action="viz-next"]').first().click();
await page.waitForTimeout(120);
const postJump = await page.evaluate(() => PCF.matchviz.active().state());
console.log(JSON.stringify({ antes: preJump.min, nextEra: preJump.nextEventMin, despues: postJump.min, emitidos: postJump.eventsDone }));
check(preJump.nextEventMin != null, 'salto: el partido abierto conoce el próximo evento (peek)');
check(postJump.min >= preJump.nextEventMin, 'salto: el reloj alcanzó el minuto del evento');
check(postJump.eventsDone > preJump.eventsDone, 'salto: el evento se emitió');
await page.locator('[data-action="viz-pause"]').first().click();   // reanuda
await page.waitForTimeout(100);

/* ---------- 8. Velocidades ---------- */
console.log('\n=== 8. VELOCIDADES ===');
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

/* ---------- 9. Final + paridad post-commit ---------- */
console.log('\n=== 9. PARIDAD DE EVENTOS ===');
await page.waitForFunction(() => {
  const v = PCF.matchviz.active();
  return v && v.state().finished;
}, { timeout: 30000 });
await page.waitForTimeout(400);
const parity = await page.evaluate(() => {
  const L = PCF.league, m = L.state.lastMatch;
  const lis = [...document.querySelectorAll('#match-log li.ev')];
  const domGoals = lis.filter(li => li.classList.contains('ev--goal'))
    .map(li => parseInt(li.querySelector('b').textContent, 10));
  const evGoals = m.events.filter(e => e.type === 'goal').map(e => e.min).sort((a, b) => a - b);
  const domEnd = lis.filter(li => li.classList.contains('ev--end')).length;
  return {
    liveGone: !L.liveMatch(),
    score: document.querySelector('#m-score').textContent.trim(),
    expected: `${m.hg} - ${m.ag}`,
    clock: document.querySelector('#m-clock').textContent.trim(),
    domEvents: lis.length - domEnd,
    evEvents: m.events.length,
    domGoals: domGoals.sort((a, b) => a - b),
    evGoals,
    subEvents: m.events.filter(e => e.type === 'sub').length,
    buttons: {
      continuar: !!document.querySelector('[data-action="close"]'),
      moviola: !!document.querySelector('[data-open="goles"]'),
    },
    saved: L.save(),
  };
});
console.log(JSON.stringify(parity, null, 1));
check(parity.liveGone, 'commit: el partido abierto se cerró al 90\'');
check(parity.domEvents === parity.evEvents,
  `paridad: el visor emitió todos los eventos comprometidos (${parity.domEvents}/${parity.evEvents})`);
check(JSON.stringify(parity.domGoals) === JSON.stringify(parity.evGoals),
  `paridad: mismos goles en los mismos minutos (${JSON.stringify(parity.domGoals)} vs ${JSON.stringify(parity.evGoals)})`);
check(parity.score === parity.expected, `paridad: marcador ${parity.score} = ${parity.expected}`);
check(parity.subEvents === 3, `paridad: los 3 cambios quedaron en la narración (${parity.subEvents})`);
check(parity.clock === 'Final', 'fin: el reloj dice Final');
check(parity.buttons.continuar && parity.buttons.moviola, 'fin: salen Continuar y Moviola');
check(parity.saved, 'persistencia: L.save() tras el partido visual');

/* ---------- 10. Persistencia byte-equal ---------- */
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

/* ---------- 11. Cierre a mitad de partido ---------- */
console.log('\n=== 11. CIERRE A MITAD ===');
await sembrar(page, SEED + 1);
await page.locator('#btn-play').first().click();
await page.waitForTimeout(900);
await page.locator('[data-action="viz"]').first().click();
await page.waitForTimeout(500);
await page.locator('[data-action="viz-speed"][data-arg="4"]').first().click();
await page.waitForFunction(() => {
  const v = PCF.matchviz.active();
  return v && v.state().min > 15;
}, { timeout: 15000 });
const midClose = await page.evaluate(() => ({
  min: PCF.matchviz.active().state().min,
  live: !!PCF.league.liveMatch(),
}));
await page.locator('#modal-close').first().click();
await page.waitForTimeout(1800);
const afterClose = await page.evaluate(() => {
  const L = PCF.league;
  return {
    live: !!L.liveMatch(),
    lastMatch: L.state.lastMatch ? { i: L.state.lastMatch.i, hg: L.state.lastMatch.hg, ag: L.state.lastMatch.ag, evs: L.state.lastMatch.events.length } : null,
    modalHidden: document.querySelector('#modal').hidden,
  };
});
console.log(JSON.stringify({ midClose, afterClose }, null, 1));
check(midClose.live, 'cierre a mitad: el partido estaba abierto al salir');
check(!afterClose.live, 'cierre a mitad: LIVE comprometido al cerrar el modal');
check(afterClose.lastMatch && afterClose.lastMatch.i >= 0,
  'cierre a mitad: lastMatch cerrado con el partido decidido');
check(afterClose.modalHidden, 'cierre a mitad: el modal quedó cerrado');

/* ---------- 12. i18n ×7 ---------- */
console.log('\n=== 12. i18n ===');
const i18n = await page.evaluate(() => {
  const keys = ['Partido visual', 'Siguiente evento', 'Cambios', 'Cambios en directo',
    'Sale::campo', 'Entra::campo', 'Cambio: sale {o} y entra {e}.',
    'Ya hiciste los {n} cambios', 'El jugador que salió no puede volver',
    'El segundo señala a {p}: está fundido, un cambio le vendría bien.'];
  const langs = ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'];
  const strict = {};
  langs.forEach(lg => {
    PCF.i18n.setLang(lg);
    strict[lg] = keys.every(k => {
      const v = PCF.i18n.t(k, { o: 'X', e: 'Y', n: 3, p: 'Z' });
      /* Sin fila la clave se muestra tal cual (menos el ::contexto). */
      return v !== k && v.indexOf('::campo') === -1;
    });
  });
  PCF.i18n.setLang('es');
  return strict;
});
console.log(JSON.stringify(i18n));
check(Object.values(i18n).every(Boolean), 'i18n: las claves del visor y los cambios traducidas ×7');

/* ---------- Errores JS ---------- */
await restaurarRandom(page);
console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
check(errors.length === 0, `errores JS: ${errors.length}`);

console.log(`\n===== ${fails.length === 0 ? 'OK' : 'FALLOS'} (${fails.length}) =====`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length ? 1 : 0);
