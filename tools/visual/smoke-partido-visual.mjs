/* smoke-partido-visual.mjs — e2e del PARTIDO VISUAL (factory F-21 V1 +
   F-22 V2 + F-23 V3, spec partido-visual): el visor 2D reproduce sobre el
   campo lo que el partido abierto decide por tramos — en vivo, con
   cambios en la pausa que pesan en el tramo restante y las jugadas
   firmadas recreadas por canal.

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
   12. V3 FLECHAS + JUGADAS FIRMADAS: cirugía tactics.pro (desmarques,
      repliegues, patrón encadenado, presión máxima) + barrido de
      semillas → partido visual con gol por canal + intervención: los
      puntos llevan el cheurón .mviz__vec y recorren el vector, cada
      suceso firmado se recrea (state().plays con moved real y globo del
      canal) y su marcador de la línea temporal lleva is-signed.
   13. V3 RUPTURA: desacople geométrico (presión máxima + bloque hundido
      SIN flechas) + barrido → tactic sin canal se recrea como ruptura
      a solas; control negativo vecs=0.
   14. i18n ×7 de las claves nuevas y 0 errores JS.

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
if (postJump.halftime) await page.locator('.mviz__half-go').first().click();   // el descanso se reanuda por SEGUIR
else await page.locator('[data-action="viz-pause"]').first().click();   // reanuda
await page.waitForTimeout(100);
/* PI-14: si este salto no cayó exactamente en el 45', la tanda ×4 sí lo
   cruzará. Este harness mide velocidad/final del modo visual, no la
   parada del descanso (verificada en el interactivo), así que el míster
   pulsa SEGUIR cuando la pantalla aparezca. */
await page.evaluate(() => {
  clearInterval(window.__vizHalfAuto);
  window.__vizHalfAuto = setInterval(() => {
    const b = document.querySelector('.mviz__half-go');
    if (b) b.click();
  }, 140);
});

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
      moviola: !!document.querySelector('[data-open="moviola"]'),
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

/* ---------- 12. V3: flechas PRO + jugadas firmadas ----------
   Cirugía del dibujo (desmarques máximos, repliegue total, presión alta
   y un patrón encadenado run→pass→shot) y barridos de semillas por
   save/load. Un partido con gol firmado + intervención a la vez es
   estadísticamente raro, así que se siembran DOS partidos visuales:
   A) uno con gol por canal (se prefiere la jugada ensayada) y
   B) otro con intervención defensiva firmada. */
console.log('\n=== 12. V3: FLECHAS PRO + JUGADAS FIRMADAS ===');
const dibujo = await page.evaluate(() => {
  const L = PCF.league;
  const pos = L.proFactoryPositions(L.state.formation);
  if (!pos) return { factory: false };
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const fslots = PCF.DATA.formations[L.state.formation] || [];
  const xiPos = L.state.xi.map((id, i) => { const p = L.player(id); return p ? { i, pos: p.pos } : null; });
  const medI = xiPos.findIndex(x => x && x.pos === 'MED');
  const delI = xiPos.findIndex(x => x && x.pos === 'DEL');
  const arrows = [];
  fslots.forEach((sl, i) => {
    if (i === 0) return;
    if (sl.pos === 'DEL') arrows.push({ slot: i, type: 'arrow_run', toX: cx(pos.attackPos[i].x + 0.24), toY: pos.attackPos[i].y });
    else arrows.push({ slot: i, type: 'arrow_back', toX: cx(pos.defensePos[i].x - 0.24), toY: pos.defensePos[i].y });
  });
  /* La jugada ensayada por dentro: el nueve desmarca al punto dibujado
     y el medio filtra el pase con remate (mismo patrón del smoke-tactica). */
  if (medI >= 0 && delI >= 0) {
    const delP = pos.attackPos[delI];
    const zone = { x: cx(delP.x + 0.18), y: 0.5 };
    arrows.push({ slot: delI, type: 'arrow_run', toX: zone.x, toY: zone.y });
    arrows.push({ slot: medI, type: 'arrow_cut', toX: zone.x, toY: zone.y, toSlot: delI, shotX: 0.96, shotY: 0.5 });
  }
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: pos.attackPos.map(p => ({ x: p.x, y: p.y })),
    defensePos: pos.defensePos.map(p => ({ x: p.x, y: p.y })),
    pressureLineX: 0.72, attackLanes: [true, false, true],
    arrows: arrows.map(a => ({ ...a })),
  });
  const s0 = mkSlot();
  L.state.tactics.pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  const r = L.tacticalReport();
  return {
    factory: true, atkMul: r.atkMul, concedeMul: r.concedeMul, cohesion: r.cohesion,
    channels: r._influence.attackChannels, patterns: r._influence.patterns.length,
  };
});
console.log(JSON.stringify(dibujo, null, 1));
check(dibujo.factory && dibujo.atkMul > 1.02, `V3: el dibujo de estrés carga el informe (atk ${dibujo.atkMul})`);
check(dibujo.patterns >= 1, 'V3: la jugada ensayada encadenada quedó dibujada');

/* Barrido A: partido con gol firmado (preferido: de jugada ensayada). */
const scan = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  L.save();
  const realRandom = Math.random;
  const out = { seeds: 3000, firstGoal: null, firstPattern: null, sample: null };
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const ev = m ? m.events : [];
    const tg = ev.filter(e => e.type === 'goal' && e.user && e.tactical);
    if (!tg.length) continue;
    const sample = { score: `${m.hg}-${m.ag}`, goals: tg.map(e => ({ ch: e.tactical, pat: !!e.pattern })) };
    if (out.firstGoal == null) { out.firstGoal = seed; out.sample = sample; }
    if (tg.some(e => e.pattern)) { out.firstPattern = seed; out.sample = sample; break; }
  }
  L.load();
  Math.random = realRandom;
  return out;
}, PRNG_SRC);
console.log(JSON.stringify(scan, null, 1));
check(scan.firstGoal != null, `V3: ninguna semilla de ${scan.seeds} produce gol firmado`);
const v3seed = scan.firstPattern != null ? scan.firstPattern : scan.firstGoal;

await page.locator('#btn-play').first().click();
await page.waitForTimeout(900);
/* La semilla queda instalada TODO el partido: en modo visual los tramos
   se sortean perezosos (liveEnsure por demanda), así que restaurar tras
   el clic rompería la paridad con el barrido. El visor usa su propia
   mulberry32 (model.seed) y app.js no consume Math.random: el stream
   del motor es idéntico al de playNext. */
await page.evaluate(([seed, prng]) => {
  eval(prng);
  window.__seededRR = Math.random;
  Math.random = mulberry32(seed);
  document.querySelector('[data-action="viz"]').click();
}, [v3seed, PRNG_SRC]);
await page.waitForTimeout(600);

const v3mount = await page.evaluate(() => {
  const st = PCF.matchviz.active().state();
  return { vecs: st.vecs, domVecs: document.querySelectorAll('.mviz__vec').length,
           userVecs: document.querySelectorAll('.mviz__pl.is-user .mviz__vec').length };
});
console.log(JSON.stringify(v3mount, null, 1));
check(v3mount.vecs >= 6 && v3mount.domVecs === v3mount.vecs,
  `V3: las flechas del dibujo van pegadas a los puntos del usuario (${v3mount.domVecs} DOM / ${v3mount.vecs} estado)`);

/* Los puntos instruidos RECORREN su flecha: en ~900 ms de reloj real
   (×1 ≈ 12' de partido, ~1.5 ciclos del vaivén de la ruta) al menos un
   punto con cheurón cubre un rango claro sobre su vector. */
const recorrido = await page.evaluate(async () => {
  const grab = () => [...document.querySelectorAll('.mviz__pl')].map(g => {
    const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform') || '');
    return m ? { x: +m[1], y: +m[2], vec: !!g.querySelector('.mviz__vec') } : null;
  });
  const t0 = grab();
  await new Promise(r => setTimeout(r, 450));
  const t1 = grab();
  await new Promise(r => setTimeout(r, 450));
  const t2 = grab();
  let maxR = 0;
  t0.forEach((a, i) => {
    if (!a || !a.vec || !t1[i] || !t2[i]) return;
    const xs = [a.x, t1[i].x, t2[i].x], ys = [a.y, t1[i].y, t2[i].y];
    maxR = Math.max(maxR, Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)));
  });
  return { maxR };
});
console.log(JSON.stringify(recorrido));
check(recorrido.maxR > 4, `V3: los puntos recorren la flecha dibujada (rango ${recorrido.maxR.toFixed(1)})`);

/* ×4 para bajar el runtime: la coreografía va ligada al minuto de juego,
   no al reloj real, así que la verificación no cambia. */
await page.locator('[data-action="viz-speed"][data-arg="4"]').click();
await page.waitForFunction(() => {
  const v = PCF.matchviz.active();
  return v && v.state().finished;
}, { timeout: 30000 });
await page.waitForTimeout(400);
const v3 = await page.evaluate(() => {
  const L = PCF.league, m = L.state.lastMatch;
  if (window.__seededRR) { Math.random = window.__seededRR; delete window.__seededRR; }
  const signed = (m ? m.events : []).filter(e => e.user && (
    (e.type === 'goal' && (e.tactical || e.pattern)) ||
    (e.type === 'tactic' && e.min < 90 && !/^Informe/.test(e.key || ''))));
  const st = PCF.matchviz.active() ? PCF.matchviz.active().state() : null;
  return {
    score: m ? `${m.hg}-${m.ag}` : null,
    signed: signed.map(e => ({ min: e.min, type: e.type, ch: e.tactical || null, pat: !!e.pattern })),
    plays: st ? st.plays : [],
    signedMarks: document.querySelectorAll('.mviz__tl-ev.is-signed').length,
  };
});
console.log(JSON.stringify(v3, null, 1));
check(v3.score === scan.sample.score,
  `V3: paridad con el barrido — el visor reprodujo el mismo partido (${v3.score} vs ${scan.sample.score})`);
check(v3.signed.length > 0, 'V3: el partido sembrado trajo sucesos firmados');
check(v3.plays.length >= 1 && v3.plays.length <= v3.signed.length,
  `V3: los sucesos firmados se recrearon (${v3.plays.length}/${v3.signed.length})`);
check(v3.signedMarks === v3.signed.length,
  `V3: marcadores firmados en la línea temporal (${v3.signedMarks}/${v3.signed.length})`);
check(v3.plays.every(p => p.moved > 2),
  `V3: los actores recorrieron la jugada de verdad (${v3.plays.map(p => p.moved).join(', ')})`);
check(v3.plays.every(p => p.call && p.call.length > 0), 'V3: el globo del canal apareció en cada jugada');
check(v3.plays.some(p => p.kind === 'pattern' || /^gol-/.test(p.kind)), 'V3: gol firmado recreado');
if (scan.firstPattern != null)
  check(v3.plays.some(p => p.kind === 'pattern' && p.pattern), 'V3: la jugada ensayada se recreó con su pase del habilitador');
await page.locator('#match-actions [data-action="close"]').first().click();
await page.waitForTimeout(900);

/* Barrido B: partido con intervención defensiva firmada (rareza honesta,
   por eso va en partido propio en vez de exigirse junto al gol). */
const scanB = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  L.save();
  const realRandom = Math.random;
  const out = { seeds: 3000, found: null, sample: null };
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const ev = m ? m.events : [];
    const st = ev.filter(e => e.type === 'tactic' && e.user && e.tactical);
    if (st.length) {
      out.found = seed;
      out.sample = { score: `${m.hg}-${m.ag}`, stops: st.map(e => e.tactical) };
      break;
    }
  }
  L.load();
  Math.random = realRandom;
  return out;
}, PRNG_SRC);
console.log(JSON.stringify(scanB, null, 1));
check(scanB.found != null, `V3: ninguna semilla de ${scanB.seeds} produce intervención defensiva`);

if (scanB.found != null) {
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(900);
  await page.evaluate(([seed, prng]) => {
    eval(prng);
    window.__seededRR = Math.random;
    Math.random = mulberry32(seed);
    document.querySelector('[data-action="viz"]').click();
  }, [scanB.found, PRNG_SRC]);
  await page.locator('[data-action="viz-speed"][data-arg="4"]').click();
  await page.waitForFunction(() => {
    const v = PCF.matchviz.active();
    return v && v.state().finished;
  }, { timeout: 30000 });
  await page.waitForTimeout(300);
  const v3b = await page.evaluate(() => {
    const m = PCF.league.state.lastMatch;
    if (window.__seededRR) { Math.random = window.__seededRR; delete window.__seededRR; }
    const st = PCF.matchviz.active() ? PCF.matchviz.active().state() : null;
    return {
      score: m ? `${m.hg}-${m.ag}` : null,
      plays: st ? st.plays : [],
      signedMarks: document.querySelectorAll('.mviz__tl-ev.is-signed').length,
    };
  });
  console.log(JSON.stringify(v3b, null, 1));
  check(v3b.score === scanB.sample.score,
    `V3 intervención: paridad con el barrido (${v3b.score} vs ${scanB.sample.score})`);
  const stops = v3b.plays.filter(p => /^stop-/.test(p.kind));
  check(stops.length > 0, `V3: intervención defensiva recreada (${stops.map(p => p.kind).join(',') || 'ninguna'})`);
  check(stops.every(p => p.moved > 2), `V3: el defensor llegó al corte (${stops.map(p => p.moved).join(',')})`);
  await page.locator('#match-actions [data-action="close"]').first().click();
  await page.waitForTimeout(900);
}

/* ---------- 13. V3: ruptura por desacople ----------
   Presión máxima con el bloque hundido y SIN una sola flecha: la jugada
   pautada se rompe por cohesión — el actor arranca solo. Control
   negativo: sin flechas no hay cheurones. */
console.log('\n=== 13. V3: RUPTURA A SOLAS ===');
const geo = await page.evaluate(() => {
  const L = PCF.league;
  const pos = L.proFactoryPositions(L.state.formation);
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: pos.attackPos.map(p => ({ x: p.x, y: p.y })),
    defensePos: pos.defensePos.map((p, i) => i === 0 ? { x: p.x, y: p.y } : { x: cx(Math.max(0.14, p.x - 0.12)), y: p.y }),
    pressureLineX: 0.72,
    attackLanes: [true, true, true],
    arrows: [],
  });
  const s0 = mkSlot();
  L.state.tactics.pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  const r = L.tacticalReport();
  return { exec: r.exec, cohesion: r.cohesion };
});
console.log(JSON.stringify(geo, null, 1));
check(geo.exec < 1, `V3 ruptura: el desacople erosiona la ejecución (${geo.exec})`);

const rupScan = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  L.save();
  const realRandom = Math.random;
  const out = { seeds: 2500, found: null, min: null };
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const rup = (m ? m.events : []).find(e => e.type === 'tactic' && e.user && !e.tactical
      && e.min < 90 && /arranca la jugada pautada/.test(e.key || ''));
    if (rup) { out.found = seed; out.min = rup.min; break; }
  }
  L.load();
  Math.random = realRandom;
  return out;
}, PRNG_SRC);
console.log(JSON.stringify(rupScan, null, 1));
check(rupScan.found != null, `V3 ruptura: ninguna semilla de ${rupScan.seeds} produce ruptura geométrica`);

if (rupScan.found != null) {
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(900);
  await page.evaluate(([seed, prng]) => {
    eval(prng);
    window.__seededRR = Math.random;
    Math.random = mulberry32(seed);
    document.querySelector('[data-action="viz"]').click();
  }, [rupScan.found, PRNG_SRC]);
  await page.waitForTimeout(400);
  const rupVecs = await page.evaluate(() => PCF.matchviz.active().state().vecs);
  check(rupVecs === 0, `V3 ruptura: control negativo — sin flechas no hay cheurones (${rupVecs})`);
  await page.waitForFunction(() => {
    const v = PCF.matchviz.active();
    return v && v.state().finished;
  }, { timeout: 30000 });
  await page.waitForTimeout(300);
  const rup = await page.evaluate(() => {
    const st = PCF.matchviz.active() ? PCF.matchviz.active().state() : null;
    const m = PCF.league.state.lastMatch;
    if (window.__seededRR) { Math.random = window.__seededRR; delete window.__seededRR; }
    const nRup = (m ? m.events : []).filter(e => e.type === 'tactic' && e.user && !e.tactical
      && e.min < 90 && /arranca la jugada pautada/.test(e.key || '')).length;
    return { plays: st ? st.plays : [], nRup };
  });
  console.log(JSON.stringify(rup, null, 1));
  const rupturas = rup.plays.filter(p => p.kind === 'ruptura');
  check(rupturas.length === rup.nRup && rupturas.length > 0,
    `V3 ruptura: la ruptura se recreó a solas (${rupturas.length}/${rup.nRup})`);
  check(rupturas.every(p => p.moved > 4), `V3 ruptura: el actor arrancó su carrera en soledad (${rupturas.map(p => p.moved).join(',')})`);
  check(rupturas.every(p => p.call === 'El equipo no se entiende'), 'V3 ruptura: el globo dice «El equipo no se entiende»');
  await page.locator('#match-actions [data-action="close"]').first().click();
  await page.waitForTimeout(900);
}

/* ---------- 14. i18n ×7 ---------- */
console.log('\n=== 14. i18n ===');
const i18n = await page.evaluate(() => {
  const keys = ['Partido visual', 'Siguiente evento', 'Cambios', 'Cambios en directo',
    'Sale::campo', 'Entra::campo', 'Cambio: sale {o} y entra {e}.',
    'Ya hiciste los {n} cambios', 'El jugador que salió no puede volver',
    'El segundo señala a {p}: está fundido, un cambio le vendría bien.',
    'Jugada ensayada', 'Estructura', 'Intervención', 'El equipo no se entiende',
    'Desmarque', 'Presión', 'Amplitud'];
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
