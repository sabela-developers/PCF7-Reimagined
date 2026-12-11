/* Verificación end-to-end de la TÁCTICA AVANZADA:
   launcher → setup → teamsel 2000/01 → Real Madrid → Tácticas → Avanzadas.
   Comprueba el estado neutro, edición de vectores por fase, seguimiento del
   balón, marcaje por posición, la PIZARRA INTERACTIVA horizontal (arrastre
   de chapas, flechas tirando desde la chapa, línea de presión movible y
   marcaje al hombre sobre rival fantasma — contrato nuevo del simulador,
   medido en vivo con tools/_probe-tsim-nuevo.mjs), la simulación en tiempo
   real que ejecuta lo dibujado, el efecto cuantificado en tacticalReport(),
   partido jugado y persistencia tras recargar.
   OJO contrato del simulador (tacsim.js reescrito):
   · la pestaña arranca en modo PIZARRA (board): el reloj NO corre hasta
     pulsar «Simular la jugada» (tsim-mode sim); el registro existe en el
     estado aunque visualmente solo se muestra en modo sim.
   · la interacción es ARRASTRE de ratón sobre el canvas, en el espacio de
     golpeo normalizado SIN padding (clientX/rect.width): las posiciones de
     chapa se calculan con la misma fórmula que positions() del motor.
   · lo dibujado vive en tactics.advanced: simpos/simarrows (horizontal
     0-1) + runs/marking (el modelo vertical que ya gobierna el partido).
   Uso: node tools/visual/smoke-tactica.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };
const nearly = (a, b, eps = 0.0001) => Math.abs(a - b) < eps;

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2000/2001');
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(), season: PCF.DATA.season, team: PCF.DATA.userTeam,
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);

/* --- abrir Tácticas y entrar en Avanzadas --- */
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(1000);
check(await page.locator('.tac__table').count() > 0, 'la pizarra base no se montó');
await page.locator('[data-action="tac-mode"][data-arg="avanzadas"]').first().click();
await page.waitForTimeout(800);
const general = await page.evaluate(() => ({
  tabs: document.querySelectorAll('.adv__tabs button').length,
  sliders: document.querySelectorAll('.adv__panel input[type="range"]').length,
  slots: document.querySelectorAll('.adv-slot').length,
  ghosts: document.querySelectorAll('.adv-ghost').length,
  report: PCF.league.tacticalReport(),
}));
console.log('=== GENERAL / ESTADO NEUTRO ===');
console.log(JSON.stringify({ ...general, report: {
  atkMul: general.report.atkMul, concedeMul: general.report.concedeMul,
  wear: general.report.wear, cohesion: general.report.cohesion,
} }, null, 1));
check(general.tabs === 6, `pestañas avanzadas ${general.tabs} != 6`);
check(general.sliders === 3, `controles generales ${general.sliders} != 3`);
check(general.slots === 11, `slots del once ${general.slots} != 11`);
check(general.ghosts === 11, 'la silueta general no se dibuja');
check(nearly(general.report.atkMul, 1), `estado neutro atkMul ${general.report.atkMul}`);
check(nearly(general.report.concedeMul, 1), `estado neutro concedeMul ${general.report.concedeMul}`);
check(nearly(general.report.wear, 0), `estado neutro wear ${general.report.wear}`);
await page.screenshot({ path: `${outDir}/tactica-general.png` });

/* --- Ataque: seleccionar un jugador y trazar una flecha real con el ratón --- */
await page.locator('[data-action="adv-tab"][data-arg="attack"]').first().click();
await page.waitForTimeout(500);
await page.locator('[data-action="adv-slot"][data-arg="7"]').first().click();
await page.waitForTimeout(350);
const pitchA = page.locator('[data-adv-pitch="attack"]').first();
const boxA = await pitchA.boundingBox();
check(!!boxA, 'no hay bounding box del pitch de ataque');
if (boxA) await page.mouse.click(boxA.x + boxA.width * 0.65, boxA.y + boxA.height * 0.25);
await page.waitForTimeout(700);
const attack = await page.evaluate(() => ({
  vector: (PCF.league.state.tactics.advanced.runs.attack || {})['7'] || null,
  arrows: document.querySelectorAll('.adv-arrow').length,
  report: PCF.league.tacticalReport(),
}));
console.log('=== ATAQUE: VECTOR MANUAL ===');
console.log(JSON.stringify({ vector: attack.vector, arrows: attack.arrows, report: attack.report }, null, 1));
check(attack.vector && attack.vector.dy < 0, 'el clic en el campo no guardó un desmarque de ataque');
check(attack.arrows >= 1, 'la flecha verde de ataque no se dibuja');
check(attack.report.attackRuns > 0, 'el vector no entra en attackRuns del informe');
check(attack.report.atkMul > 1, 'el vector ofensivo no aumenta atkMul');
check(attack.report.concedeMul > 1, 'el vector ofensivo no expone la defensa (tradeoff)');
check(attack.report.wear > 0, 'la carrera no incrementa el desgaste');
await page.screenshot({ path: `${outDir}/tactica-ataque.png` });

/* --- Defensa: la pauta del segundo cubre al equipo y reduce el riesgo --- */
const concedeSoloAtaque = attack.report.concedeMul;
await page.locator('[data-action="adv-tab"][data-arg="defense"]').first().click();
await page.waitForTimeout(500);
await page.locator('[data-action="adv-preset"][data-arg="defense:contencion"]').first().click();
await page.waitForTimeout(700);
const defense = await page.evaluate(() => ({
  count: Object.keys(PCF.league.state.tactics.advanced.runs.defense || {}).length,
  arrows: document.querySelectorAll('.adv-arrow').length,
  report: PCF.league.tacticalReport(),
}));
console.log('=== DEFENSA: PAUTA DE CONTENCIÓN ===');
console.log(JSON.stringify(defense, null, 1));
check(defense.count >= 8, `la pauta de contención solo cubre ${defense.count} slots`);
check(defense.arrows >= 8, 'las flechas verdes de contención no se dibujan');
check(defense.report.defenseRuns > 0, 'la contención no entra en defenseRuns');
check(defense.report.concedeMul < concedeSoloAtaque, 'la cobertura no reduce el multiplicador de goles encajados');
await page.screenshot({ path: `${outDir}/tactica-defensa.png` });

/* --- General: amplitud movida desde la UI y cambio cuantificado --- */
await page.locator('[data-action="adv-tab"][data-arg="general"]').first().click();
await page.waitForTimeout(500);
const antesWidth = await page.evaluate(() => PCF.league.tacticalReport().atkMul);
await page.locator('[data-bind="adv-width"]').evaluate((el) => {
  el.value = '2';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});
await page.waitForTimeout(500);
const despuesWidth = await page.evaluate(() => ({
  width: PCF.league.state.tactics.advanced.width,
  atkMul: PCF.league.tacticalReport().atkMul,
}));
console.log('=== GENERAL: AMPLITUD +2 ===');
console.log(JSON.stringify({ antesWidth, despuesWidth }, null, 1));
check(despuesWidth.width === 2, 'el slider de amplitud no escribe tactics.advanced.width');
check(despuesWidth.atkMul > antesWidth, 'abrir el campo con foco mixto no mejora el ataque esperado');

/* --- Seguimiento del balón: balón de prueba + intensidad real --- */
await page.locator('[data-action="adv-tab"][data-arg="ball"]').first().click();
await page.waitForTimeout(500);
const ballBefore = await page.evaluate(() => ({
  arrows: document.querySelectorAll('.adv-arrow').length,
  wear: PCF.league.tacticalReport().wear,
}));
check(ballBefore.arrows >= 8, 'el seguimiento del balón no dibuja flechas de línea');
const pitchB = page.locator('[data-adv-pitch="ball"]').first();
const boxB = await pitchB.boundingBox();
if (boxB) await page.mouse.click(boxB.x + boxB.width * 0.75, boxB.y + boxB.height * 0.35);
await page.waitForTimeout(600);
await page.locator('[data-bind="adv-ball-MED"]').evaluate((el) => {
  el.value = '3';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});
await page.waitForTimeout(500);
const ballAfter = await page.evaluate(() => ({
  ballStyle: document.querySelector('.adv-ball')?.getAttribute('style') || '',
  med: PCF.league.state.tactics.advanced.ball.MED,
  wear: PCF.league.tacticalReport().wear,
  concedeMul: PCF.league.tacticalReport().concedeMul,
}));
console.log('=== SEGUIMIENTO DEL BALÓN ===');
console.log(JSON.stringify({ ballBefore, ballAfter }, null, 1));
check(/left:\s*7[0-9](\.\d+)?%/.test(ballAfter.ballStyle), `el balón de prueba no se movió a la derecha (${ballAfter.ballStyle})`);
check(ballAfter.med === 3, 'el slider de medios no escribe ball.MED');
check(ballAfter.wear > ballBefore.wear, 'subir el seguimiento no incrementa el desgaste');

/* --- Seguimiento por posición: marcaje individual en un defensa --- */
await page.locator('[data-action="adv-tab"][data-arg="position"]').first().click();
await page.waitForTimeout(500);
await page.locator('[data-action="adv-slot"][data-arg="2"]').first().click();
await page.waitForTimeout(350);
await page.locator('.adv__panel [data-action="adv-mark"][data-arg="2"]').first().click();
await page.waitForTimeout(600);
const marking = await page.evaluate(() => ({
  mark: (PCF.league.state.tactics.advanced.marking || {})['2'],
  ringed: document.querySelectorAll('.adv-slot--m2').length,
  report: PCF.league.tacticalReport(),
}));
console.log('=== SEGUIMIENTO POR POSICIÓN ===');
console.log(JSON.stringify(marking, null, 1));
check(marking.mark === 2, 'el marcaje individual no se guardó en el slot 2');
check(marking.ringed >= 1, 'el slot no refleja visualmente el marcaje individual');
check(marking.report.marking > 0, 'el marcaje individual no entra en el informe');
await page.screenshot({ path: `${outDir}/tactica-posicion.png` });

/* ================= PIZARRA INTERACTIVA (contrato nuevo) ================= */
await page.locator('[data-action="adv-tab"][data-arg="simulation"]').first().click();
await page.waitForTimeout(1200);

/* arranque en modo pizarra: edición visible, reloj congelado */
const simBoot = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const vis = (el) => !!el && getComputedStyle(el).display !== 'none';
  const st = PCF.tacsim && PCF.tacsim.state;
  const bd = PCF.tacsim && PCF.tacsim.board;
  const fx = PCF.league.fixtureAt(PCF.league.state.ev);
  const esperado = fx ? (fx.h === PCF.league.U ? fx.a : fx.h) : null;
  return {
    canvas: document.querySelectorAll('[data-tsim-canvas]').length,
    mode: bd ? bd.mode : null, phase: bd ? bd.phase : null, tool: bd ? bd.tool : null,
    boardbar: vis(q('[data-tsim-boardbar]')),
    simbar: vis(q('[data-tsim-simbar]')),
    btnSim: vis(q('[data-tsim-mode="sim"]')),
    btnBoard: vis(q('[data-tsim-mode="board"]')),
    logVisible: vis(q('[data-tsim-log]')),
    minute: st ? st.minute : -1,
    users: st ? st.users.filter(Boolean).length : 0,
    opps: st ? st.opps.length : 0,
    oppName: bd ? bd.sig.split('|')[2] : null,
    esperado,
    log: st ? st.log.length : 0,
    badge: q('[data-tsim-badge]') ? q('[data-tsim-badge]').textContent : '',
    clock: q('[data-tsim-clock]') ? q('[data-tsim-clock]').textContent : '',
  };
});
console.log('=== PIZARRA: ARRANQUE EN MODO EDICIÓN ===');
console.log(JSON.stringify(simBoot, null, 1));
check(simBoot.canvas === 1, 'no se montó el canvas del simulador 2d');
check(simBoot.mode === 'board', `la pestaña no arranca en modo pizarra (${simBoot.mode})`);
check(simBoot.phase === 'attack' && simBoot.tool === 'move', `fase/herramienta inicial inesperada (${simBoot.phase}/${simBoot.tool})`);
check(simBoot.boardbar, 'la barra de pizarra (fases+herramientas) no se ve en modo edición');
check(!simBoot.simbar, 'la barra de simulación se ve antes de simular');
check(simBoot.btnSim && !simBoot.btnBoard, 'los botones de modo no arrancan ofreciendo «Simular la jugada»');
check(!simBoot.logVisible, 'el registro se muestra en modo pizarra');
check(simBoot.users === 11, `chapas del usuario ${simBoot.users} != 11`);
check(simBoot.opps === 11, `chapas del rival ${simBoot.opps} != 11`);
check(simBoot.oppName === simBoot.esperado, `el rival de la simulación (${simBoot.oppName}) no es el próximo del calendario (${simBoot.esperado})`);
check(simBoot.log >= 1, 'el registro no arranca con el saque inicial');
check(/pizarra: con balón/i.test(simBoot.badge), `la insignia no anuncia la pizarra con balón (${simBoot.badge})`);
check(simBoot.clock === "00'", `el reloj no arranca a cero (${simBoot.clock})`);
/* el reloj NO corre en modo pizarra */
await page.waitForTimeout(1100);
const minutosPizarra = await page.evaluate(() => PCF.tacsim.state.minute);
check(minutosPizarra === simBoot.minute, `el reloj corre en modo pizarra (${simBoot.minute} -> ${minutosPizarra})`);

/* helpers de arrastre en el espacio de golpeo del canvas (normalizado sin padding) */
async function drag(nx1, ny1, nx2, ny2) {
  const box = await page.locator('[data-tsim-canvas]').first().boundingBox();
  if (!box) { fails.push('sin bounding box del canvas para arrastrar'); return; }
  await page.mouse.move(box.x + nx1 * box.width, box.y + ny1 * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + nx2 * box.width, box.y + ny2 * box.height, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(350);
}
/* posición efectiva de chapa como la calcula positions() del motor */
const posOf = (i, phase) => page.evaluate(([i2, ph]) => {
  const adv = PCF.league.state.tactics.advanced;
  const sp = (adv.simpos || {})[ph] || {};
  if (sp[i2]) return sp[i2];
  const u = PCF.tacsim.state.users[i2];
  const base = { x: 1 - u.baseY / 100, y: u.baseX / 100 };
  if (ph === 'attack' || u.pos === 'POR') return base;
  return {
    x: Math.max(0.05, Math.min(0.9, base.x - 0.20)),
    y: Math.max(0.06, Math.min(0.94, 0.5 + (base.y - 0.5) * 0.82)),
  };
}, [i, phase]);

/* arrastre de chapa con la herramienta mover: se guarda en simpos */
const p7 = await posOf(7, 'attack');
await drag(p7.x, p7.y, Math.min(0.9, p7.x + 0.12), Math.min(0.9, p7.y + 0.08));
const trasMover = await page.evaluate(() => ({
  s7: ((PCF.league.state.tactics.advanced.simpos || {}).attack || {})['7'] || null,
}));
console.log('=== PIZARRA: CHAPA ARRASTRADA (slot 7) ===');
console.log(JSON.stringify({ antes: p7, despues: trasMover.s7 }, null, 1));
check(trasMover.s7 && trasMover.s7.x > p7.x + 0.05, 'arrastrar la chapa no guarda el despliegue en simpos.attack');

/* flecha de desmarque tirando desde la chapa: simarrows + runs en unidades de partido */
await page.locator('[data-tsim-tool="run"]').first().click();
await page.waitForTimeout(250);
const toolTrasClick = await page.evaluate(() => PCF.tacsim.board.tool);
check(toolTrasClick === 'run', `la herramienta desmarque no se activa (${toolTrasClick})`);
const p9 = await posOf(9, 'attack');
await drag(p9.x, p9.y, Math.min(0.95, p9.x + 0.18), p9.y);
const trasFlecha = await page.evaluate(() => {
  const adv = PCF.league.state.tactics.advanced;
  return {
    arr: ((adv.simarrows || {}).attack || {})['9'] || null,
    run: ((adv.runs || {}).attack || {})['9'] || null,
    logTop: PCF.tacsim.state.log[0] ? PCF.tacsim.state.log[0].html : '',
  };
});
console.log('=== PIZARRA: FLECHA DE DESMARQUE (slot 9) ===');
console.log(JSON.stringify(trasFlecha, null, 1));
check(trasFlecha.arr && trasFlecha.arr.type === 'run', 'la flecha de desmarque no se guarda en simarrows');
check(trasFlecha.arr && trasFlecha.arr.toX > p9.x + 0.08, 'la punta de la flecha no queda hacia la portería rival');
check(trasFlecha.run && trasFlecha.run.dy < -5, `la flecha no vuelca al modelo del partido como desmarque (dy ${trasFlecha.run && trasFlecha.run.dy})`);
check(/dibujado en la pizarra/i.test(trasFlecha.logTop), `el registro no anota el dibujo de la flecha (${trasFlecha.logTop})`);

/* fase sin balón: la línea de presión se arrastra y escribe av.line */
await page.locator('[data-tsim-phase="defense"]').first().click();
await page.waitForTimeout(400);
const preLinea = await page.evaluate(() => ({
  badge: document.querySelector('[data-tsim-badge]')?.textContent || '',
  line: PCF.league.state.tactics.advanced.line,
  phase: PCF.tacsim.board.phase,
}));
check(preLinea.phase === 'defense', 'la fase sin balón no se activa');
check(/pizarra: sin balón/i.test(preLinea.badge), `la insignia no anuncia la pizarra sin balón (${preLinea.badge})`);
check(preLinea.line === 0, `la línea no arranca atrasada (${preLinea.line})`);
await drag(0.26, 0.5, 0.52, 0.5);
const trasLinea = await page.evaluate(() => PCF.league.state.tactics.advanced.line);
console.log('=== PIZARRA: LÍNEA DE PRESIÓN MOVIDA ===');
console.log(JSON.stringify({ antes: preLinea.line, despues: trasLinea }, null, 1));
check(trasLinea === 2, `arrastrar la línea de presión no escribe la altura nueva (${trasLinea} != 2)`);

/* marcaje al hombre: se tira desde la chapa propia hasta un rival fantasma */
await page.locator('[data-tsim-tool="mark"]').first().click();
await page.waitForTimeout(250);
const p5 = await posOf(5, 'defense');
const oppTarget = await page.evaluate(() => {
  const o = PCF.tacsim.state.opps.find(o2 => o2.pos === 'DEL') || PCF.tacsim.state.opps[9];
  return { x: o.baseHx, y: o.baseHy, idx: o.idx };
});
await drag(p5.x, p5.y, oppTarget.x, oppTarget.y);
const trasMark = await page.evaluate(() => {
  const adv = PCF.league.state.tactics.advanced;
  return {
    mark: (adv.marking || {})['5'],
    arr: ((adv.simarrows || {}).defense || {})['5'] || null,
    logTop: PCF.tacsim.state.log[0] ? PCF.tacsim.state.log[0].html : '',
  };
});
console.log('=== PIZARRA: MARCAJE AL HOMBRE (slot 5) ===');
console.log(JSON.stringify({ objetivo: oppTarget, resultado: trasMark }, null, 1));
check(trasMark.mark === 2, 'el marcaje de pizarra no escribe el individual del modelo (marking)');
check(trasMark.arr && trasMark.arr.type === 'mark' && trasMark.arr.oppIdx === oppTarget.idx, 'la flecha de marcaje no fija el rival fantasma correcto');
check(/marcaje al hombre/i.test(trasMark.logTop), `el registro no anota el marcaje (${trasMark.logTop})`);
await page.screenshot({ path: `${outDir}/tactica-pizarra.png` });

/* informe táctico: lo dibujado en la pizarra ya mueve las agujas */
const repPizarra = await page.evaluate(() => PCF.league.tacticalReport());
console.log('=== INFORME CON DIBUJO DE PIZARRA ===');
console.log(JSON.stringify({ atkMul: repPizarra.atkMul, attackRuns: repPizarra.attackRuns, marking: repPizarra.marking, wear: repPizarra.wear }, null, 1));
check(repPizarra.attackRuns > 0, 'el desmarque de pizarra no entra en attackRuns del informe');
check(repPizarra.marking > 0, 'el marcaje de pizarra no entra en el informe');

/* --- modo simulación: el reloj corre y las chapas ejecutan el dibujo --- */
await page.locator('[data-tsim-mode="sim"]').first().click();
await page.waitForTimeout(400);
const simMode = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const vis = (el) => !!el && getComputedStyle(el).display !== 'none';
  return {
    mode: PCF.tacsim.board.mode,
    simbar: vis(q('[data-tsim-simbar]')),
    boardbar: vis(q('[data-tsim-boardbar]')),
    btnSim: vis(q('[data-tsim-mode="sim"]')),
    btnBoard: vis(q('[data-tsim-mode="board"]')),
    logVisible: vis(q('[data-tsim-log]')),
  };
});
console.log('=== SIMULACIÓN: CAMBIO DE MODO ===');
console.log(JSON.stringify(simMode, null, 1));
check(simMode.mode === 'sim', 'no se entra en modo simulación');
check(simMode.simbar && !simMode.boardbar, 'las barras no intercambian visibilidad al simular');
check(!simMode.btnSim && simMode.btnBoard, 'los botones de modo no se intercambian al simular');
check(simMode.logVisible, 'el registro no se muestra en modo simulación');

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
check(muestra2.minute > muestra1.minute, 'el reloj de la simulación no avanza en modo sim');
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
/* ×4: la velocidad se verifica por el cableado del estado y por la prueba
   end-to-end de la simulación completa — que corre a ×4 y llega a los 90'
   dentro del presupuesto de espera, imposible a ×1 con la RAF estrangulada
   del headless. NO se mide el ritmo del reloj contra el tiempo de pared:
   la RAF va capada (dt ≤ 0.05s) y las celebraciones de gol congelan el
   minuto por diseño — cualquier medida de ritmo es flaky sin señal. */
await page.locator('[data-action="tsim-speed"][data-arg="4"]').first().click();
await page.waitForTimeout(350);
const speedState = await page.evaluate(() => ({
  speed: PCF.tacsim.state.speed,
  paused: PCF.tacsim.state.paused,
  on: document.querySelector('[data-tsim-speed="4"]')?.classList.contains('is-on') || false,
}));
console.log('=== CONTROLES ===');
console.log(JSON.stringify({ pausa1, pausa2, speedState }, null, 1));
check(speedState.speed === 4 && !speedState.paused, `el botón ×4 no fija la velocidad en el estado (${speedState.speed}, pausa ${speedState.paused})`);
check(speedState.on, 'el botón ×4 no queda marcado como activo');
/* reiniciar: el botón se prueba por la caída brusca del reloj y el cero
   exacto se mide llamando al motor dentro del mismo turno JS. El minuto
   alto se fija por cirugía — con la RAF estrangulada del headless el reloj
   no acumula minutos a ritmo de pared y un umbral contra el avance real
   es flaky sin señal (igual que la velocidad). */
const antesReset = await page.evaluate(() => { PCF.tacsim.state.minute = 30; return 30; });
await page.locator('[data-action="tsim-restart"]').first().click();
const despuesReset = await page.evaluate(() => PCF.tacsim.state.minute);
check(despuesReset < antesReset - 5, `el botón reiniciar no resetea el reloj (${antesReset.toFixed(1)} -> ${despuesReset.toFixed(1)})`);
const reinicio = await page.evaluate(() => {
  PCF.tacsim.restart();
  return { minute: PCF.tacsim.state.minute, log: PCF.tacsim.state.log.length };
});
check(reinicio.minute === 0, `reiniciar no vuelve al minuto 0 (${reinicio.minute})`);
check(reinicio.log === 1, `el registro no se reinicia con el saque (${reinicio.log} entradas)`);
await page.locator('[data-action="tsim-speed"][data-arg="1"]').first().click();

/* el dibujo se ejecuta de verdad: la flecha de desmarque trazada en la
   pizarra (slot 9) aleja a la chapa de su posición base cuando ataca —
   se mide la desviación máxima observada en una ventana de juego. */
const fidelidad = await page.evaluate(async () => {
  const st = PCF.tacsim.state;
  const arr = ((PCF.league.state.tactics.advanced.simarrows || {}).attack || {})['9'];
  const u = st.users[9];
  if (!arr || !u) return { arr, maxDev: 0 };
  const base = { x: 1 - u.baseY / 100, y: u.baseX / 100 };
  let maxDev = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < 4200) {
    await new Promise(r => setTimeout(r, 120));
    maxDev = Math.max(maxDev, Math.hypot(u.x - base.x, u.y - base.y));
  }
  return { arr, maxDev };
});
console.log('=== FIDELIDAD DEL DIBUJO (flecha de pizarra) ===');
console.log(JSON.stringify(fidelidad, null, 1));
check(fidelidad.arr && fidelidad.maxDev > 0.05, `la chapa con desmarque de pizarra no ejecuta la flecha en la simulación (desviación ${fidelidad.maxDev && fidelidad.maxDev.toFixed ? fidelidad.maxDev.toFixed(3) : fidelidad.maxDev})`);
await page.screenshot({ path: `${outDir}/tactica-simulacion.png` });

/* volver a la pizarra congela el reloj de nuevo */
await page.locator('[data-tsim-mode="board"]').first().click();
await page.waitForTimeout(400);
const vuelta1 = await page.evaluate(() => PCF.tacsim.state.minute);
await page.waitForTimeout(1000);
const vuelta2 = await page.evaluate(() => ({
  minute: PCF.tacsim.state.minute,
  mode: PCF.tacsim.board.mode,
}));
console.log('=== VUELTA A LA PIZARRA ===');
console.log(JSON.stringify({ vuelta1, vuelta2 }, null, 1));
check(vuelta2.mode === 'board', 'no se vuelve al modo pizarra');
check(vuelta2.minute === vuelta1, 'el reloj no se congela al volver a la pizarra');

/* ============ PARIDAD CON LA PIZARRA ORIGINAL (2026-12-11) ============
   Carriles de ataque conmutables por clic en vacío + iluminación medida
   por luminancia real del canvas, leyenda de roles, reloj en vivo y la
   simulación completa con ocasiones claras, estela y desgaste por rol. */

/* fase con balón + herramienta mover: el gesto de carril es clic en vacío */
await page.locator('[data-tsim-phase="attack"]').first().click();
await page.waitForTimeout(250);
await page.locator('[data-tsim-tool="move"]').first().click();
await page.waitForTimeout(250);

/* luminancia media de una franja del carril alto (sin chapas encima) */
const lumaCarril = () => page.evaluate(() => {
  const c = document.querySelector('[data-tsim-canvas]');
  if (!c) return -1;
  const ctx = c.getContext('2d');
  const x0 = Math.floor(c.width * 0.30), x1 = Math.floor(c.width * 0.70);
  const y0 = Math.floor(c.height * 0.04), y1 = Math.floor(c.height * 0.13);
  const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let sum = 0, n = 0;
  for (let i = 0; i < img.length; i += 4) {
    sum += 0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2];
    n++;
  }
  return sum / n;
});

/* estado inicial canónico: los tres carriles encendidos, orientación mixta */
const lanesIni = await page.evaluate(() => ({
  lanes: (PCF.league.state.tactics.advanced.lanes || []).slice(),
  focus: PCF.league.state.tactics.advanced.focus,
}));
console.log('=== PARIDAD: CARRILES INICIALES ===');
console.log(JSON.stringify(lanesIni, null, 1));
check(lanesIni.lanes.length === 3 && lanesIni.lanes.every(v => v === true), `los carriles no arrancan todos encendidos (${lanesIni.lanes})`);
check(lanesIni.focus === 1, `la orientación no arranca mixta (${lanesIni.focus})`);

/* clic en vacío en el carril alto (y<1/3): la banda izquierda se apaga */
const clickCanvas = async (nx, ny) => {
  const box = await page.locator('[data-tsim-canvas]').first().boundingBox();
  if (!box) { fails.push('sin bounding box del canvas para el clic de carril'); return; }
  await page.mouse.click(box.x + nx * box.width, box.y + ny * box.height);
  await page.waitForTimeout(350);
};
const lumaEncendido = await lumaCarril();
await clickCanvas(0.5, 0.07);
const trasApagar = await page.evaluate(() => ({
  lanes: (PCF.league.state.tactics.advanced.lanes || []).slice(),
  focus: PCF.league.state.tactics.advanced.focus,
  logTop: PCF.tacsim.state.log[0] || null,
}));
await page.waitForTimeout(500);
const lumaApagado = await lumaCarril();
console.log('=== PARIDAD: CARRIL APAGADO POR CLIC ===');
console.log(JSON.stringify({ trasApagar, lumaEncendido, lumaApagado }, null, 1));
check(trasApagar.lanes[0] === false && trasApagar.lanes[1] === true, `el clic en el carril alto no apaga la banda izquierda (${trasApagar.lanes})`);
check(trasApagar.logTop && trasApagar.logTop.kind === 'lane', `el toggle de carril no entra en el registro como evento de carril (${trasApagar.logTop && trasApagar.logTop.kind})`);
check(/apagada/i.test(trasApagar.logTop ? trasApagar.logTop.html : ''), 'el registro no anuncia el carril apagado');
check(lumaApagado < lumaEncendido - 4, `la iluminación del carril no se apaga en el canvas (luma ${lumaEncendido.toFixed(1)} -> ${lumaApagado.toFixed(1)})`);

/* apagar también la banda baja: solo queda el centro — orientación por dentro */
await clickCanvas(0.5, 0.88);
const soloCentro = await page.evaluate(() => ({
  lanes: (PCF.league.state.tactics.advanced.lanes || []).slice(),
  focus: PCF.league.state.tactics.advanced.focus,
}));
check(soloCentro.lanes[1] === true && !soloCentro.lanes[0] && !soloCentro.lanes[2], `el segundo toggle no deja solo el carril central (${soloCentro.lanes})`);
check(soloCentro.focus === 0, `solo centro no proyecta orientación por dentro (focus ${soloCentro.focus})`);
console.log('=== PARIDAD: SOLO CENTRO -> POR DENTRO ===');
console.log(JSON.stringify(soloCentro, null, 1));

/* reencender la banda alta: la iluminación vuelve y el foco se resincroniza */
await clickCanvas(0.5, 0.07);
await page.waitForTimeout(500);
const lumaReencendido = await lumaCarril();
const reencendido = await page.evaluate(() => ({
  lanes: (PCF.league.state.tactics.advanced.lanes || []).slice(),
  focus: PCF.league.state.tactics.advanced.focus,
  logTop: PCF.tacsim.state.log[0] || null,
}));
console.log('=== PARIDAD: CARRIL REENCENDIDO ===');
console.log(JSON.stringify({ reencendido, lumaReencendido }, null, 1));
check(reencendido.lanes[0] === true, 'el segundo clic no reenciende la banda izquierda');
check(reencendido.focus === 1, `la orientación no vuelve a mixta al reabrir un carril (${reencendido.focus})`);
check(/iluminada/i.test(reencendido.logTop ? reencendido.logTop.html : ''), 'el registro no anuncia el carril iluminado');
check(lumaReencendido > lumaApagado + 4, `la iluminación no vuelve al reencender el carril (luma ${lumaApagado.toFixed(1)} -> ${lumaReencendido.toFixed(1)})`);

/* leyenda de roles e inferencia honesta desde los params reales */
const roles = await page.evaluate(() => {
  const el = document.querySelector('[data-tsim-roles]');
  const vis = !!el && getComputedStyle(el).display !== 'none' && el.offsetHeight > 0;
  const st = PCF.tacsim.state;
  const catalogo = Object.keys(PCF.tacsim.roles || {});
  const del11 = st.users.filter(Boolean).map(u => PCF.tacsim.roleOf(u));
  return {
    visible: vis, html: el ? el.innerHTML.length : 0,
    chips: el ? el.querySelectorAll('.tsim__role').length : 0,
    catalogo: catalogo.length,
    del11, distintos: new Set(del11).size,
    validos: del11.every(r => catalogo.includes(r)),
  };
});
console.log('=== PARIDAD: ROLES EN CHAPAS ===');
console.log(JSON.stringify(roles, null, 1));
check(roles.catalogo === 14, `el catálogo de roles no tiene 14 entradas (${roles.catalogo})`);
check(roles.validos, `la inferencia devuelve roles fuera del catálogo (${roles.del11})`);
check(roles.distintos >= 3, `la inferencia no distingue perfiles en el once (${roles.distintos} distintos)`);
check(roles.visible && roles.chips >= 3, `la leyenda de roles no se muestra en la pizarra (${roles.chips} chips)`);

/* el reloj del marcador TV luce apagado en pizarra y EN VIVO al simular */
const clockBoard = await page.evaluate(() => ({
  off: document.querySelector('[data-tsim-clock]')?.classList.contains('is-off') || false,
  dot: document.querySelectorAll('.tsim__dot').length,
  bigboxes: !!document.querySelector('[data-tsim-big-h]') && !!document.querySelector('[data-tsim-big-a]'),
}));
console.log('=== PARIDAD: MARCADOR TV EN PIZARRA ===');
console.log(JSON.stringify(clockBoard, null, 1));
check(clockBoard.off, 'el reloj no luce apagado (is-off) en modo pizarra');
check(clockBoard.dot === 2, `los puntos de color del kit no están en el marcador (${clockBoard.dot})`);
check(clockBoard.bigboxes, 'el marcador no tiene las cajas de ocasiones claras');

/* lienzo protagonista: el canvas manda en la pestaña de simulación */
const canvasBox = await page.locator('[data-tsim-canvas]').first().boundingBox();
console.log('=== PARIDAD: LIENZO ===');
console.log(JSON.stringify({ w: canvasBox && Math.round(canvasBox.width), h: canvasBox && Math.round(canvasBox.height) }, null, 1));
check(canvasBox && canvasBox.width >= 700, `el lienzo no es protagonista (${Math.round(canvasBox ? canvasBox.width : 0)}px de ancho)`);

/* --- simulación completa a ×4: ocasiones, estela, desgaste y crónica --- */
await page.locator('[data-tsim-mode="sim"]').first().click();
await page.waitForTimeout(400);
await page.locator('[data-action="tsim-speed"][data-arg="4"]').first().click();
await page.waitForTimeout(300);
const clockSim = await page.evaluate(() => ({
  off: document.querySelector('[data-tsim-clock]')?.classList.contains('is-off') || false,
}));
check(!clockSim.off, 'el reloj no luce EN VIVO al entrar en la simulación');
/* el partido entero: 90 minutos simulados a ×4 (~20 s reales) */
let finSim = null;
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(1100);
  finSim = await page.evaluate(() => ({
    minute: PCF.tacsim.state.minute, finished: PCF.tacsim.state.finished,
  }));
  if (finSim.finished) break;
}
const resumen = await page.evaluate(() => {
  const st = PCF.tacsim.state;
  const campo = st.users.filter(u => u && u.pos !== 'POR');
  const energies = campo.map(u => u.energy);
  const rolesSpread = {};
  campo.forEach(u => {
    const r = PCF.tacsim.roleOf(u);
    (rolesSpread[r] = rolesSpread[r] || []).push(Math.round(u.energy));
  });
  return {
    minute: st.minute, finished: st.finished,
    shotsH: st.shotsH, shotsA: st.shotsA, bigH: st.bigH, bigA: st.bigA,
    domBigH: document.querySelector('[data-tsim-big-h]')?.textContent,
    domBigA: document.querySelector('[data-tsim-big-a]')?.textContent,
    scoreH: st.scoreH, scoreA: st.scoreA,
    trail: st.ball.trail.length,
    spread: Math.round((Math.max(...energies) - Math.min(...energies)) * 10) / 10,
    eMin: Math.round(Math.min(...energies)), eMax: Math.round(Math.max(...energies)),
    rolesSpread,
    entries: document.querySelectorAll('.tsim__entry').length,
    kinds: [...new Set([...document.querySelectorAll('.tsim__entry')].map(e => (e.className.match(/tsim__entry--(\w+)/) || [])[1]))],
    laneEntries: document.querySelectorAll('.tsim__entry--lane').length,
    orphanKinds: st.log.filter(e2 => !e2.kind).length,
  };
});
console.log('=== PARIDAD: SIMULACIÓN COMPLETA ===');
console.log(JSON.stringify(resumen, null, 1));
check(finSim.finished && resumen.minute >= 90, `la simulación no llega al final (${resumen.minute}')`);
check(resumen.shotsH + resumen.shotsA >= 2, `apenas hubo remates en 90 minutos (${resumen.shotsH}+${resumen.shotsA})`);
check(resumen.bigH <= resumen.shotsH && resumen.bigA <= resumen.shotsA, `las ocasiones claras superan los tiros (${resumen.bigH}/${resumen.shotsH}·${resumen.bigA}/${resumen.shotsA}) — cableado roto`);
check(resumen.domBigH === String(resumen.bigH) && resumen.domBigA === String(resumen.bigA), `el marcador de ocasiones no refleja el estado (${resumen.domBigH}!=${resumen.bigH})`);
check(resumen.trail >= 10, `la estela del balón no acumula puntos (${resumen.trail})`);
check(resumen.spread >= 4, `el desgaste por rol no diferencia a los jugadores (spread ${resumen.spread})`);
check(resumen.entries > 3, 'la crónica no muestra entradas en modo simulación');
check(resumen.laneEntries >= 2, `los eventos de carril no llegan coloreados a la crónica (${resumen.laneEntries})`);
check(resumen.orphanKinds === 0, `hay entradas de crónica sin tipo (${resumen.orphanKinds})`);
check(resumen.kinds.every(k => ['goal', 'steal', 'chance', 'save', 'mark', 'lane', 'board', 'end', 'info'].includes(k)), `tipos de crónica desconocidos (${resumen.kinds})`);
await page.screenshot({ path: `${outDir}/tactica-paridad-sim.png` });

/* --- PLANES TÁCTICOS A/B/C: tres identidades conmutables de un clic ---
   hay DOS selectores sincronizados: el de la cabecera de tácticas
   (.tac-plans) y el selector en vivo de la boardbar del laboratorio
   (.tsim__plans) — ambos deben reflejar siempre el mismo plan activo. */
const planes0 = await page.evaluate(() => ({
  btnsHead: document.querySelectorAll('.tac-plans .tac-plan').length,
  btnsLive: document.querySelectorAll('.tsim__plans .tac-plan').length,
  onHead: document.querySelectorAll('.tac-plans .tac-plan.is-on').length,
  onLive: document.querySelectorAll('.tsim__plans .tac-plan.is-on').length,
  active: PCF.league.state.tactics.activePlan,
  formations: (PCF.league.state.tactics.plans || []).map(p => p.formation),
  runA9: ((PCF.league.state.tactics.advanced.runs || {}).attack || {})['9'] || null,
}));
console.log('=== PLANES A/B/C: ESTADO INICIAL ===');
console.log(JSON.stringify(planes0, null, 1));
check(planes0.btnsHead === 3, `el selector de cabecera no muestra los tres botones (${planes0.btnsHead})`);
check(planes0.btnsLive === 3, `el selector en vivo de la boardbar no muestra los tres botones (${planes0.btnsLive})`);
check(planes0.onHead === 1 && planes0.onLive === 1 && planes0.active === 0, `el plan A no arranca al mando en ambos selectores (${planes0.onHead}/${planes0.onLive}, activo ${planes0.active})`);
check(planes0.formations.length === 3, `no existen las tres identidades archivadas (${planes0.formations})`);
check(planes0.runA9 && planes0.runA9.dy < -5, 'el desmarque de pizarra no está en el plan A vivo antes de conmutar');

/* conmutar al plan C: la identidad completa toma el mando y el dibujo del
   A se archiva en su casilla (la flecha del slot 9 deja de estar viva) */
await page.locator('[data-action="tac-plan"][data-arg="2"]').first().click();
await page.waitForTimeout(900);
const planesC = await page.evaluate(() => ({
  active: PCF.league.state.tactics.activePlan,
  formation: PCF.league.state.formation,
  run9: ((PCF.league.state.tactics.advanced.runs || {}).attack || {})['9'] || null,
  archivada9: (((PCF.league.state.tactics.plans || [])[0] || {}).advanced || {}).runs?.attack?.['9'] || null,
  isOn: [...document.querySelectorAll('.tac-plan')].map(b => b.classList.contains('is-on')),
}));
console.log('=== PLANES A/B/C: PLAN C AL MANDO ===');
console.log(JSON.stringify(planesC, null, 1));
check(planesC.active === 2, 'el plan C no toma el mando');
check(planesC.formation === planes0.formations[2], `la formación del plan C no se aplica (${planesC.formation})`);
check(!planesC.run9, 'el dibujo del plan A sigue vivo tras conmutar al C — no se archivó');
check(planesC.archivada9 && planesC.archivada9.dy < -5, 'el desmarque del plan A no quedó archivado en su casilla');
check(planesC.isOn[2] === true && planesC.isOn[0] === false, 'el selector de cabecera no refleja el plan C activo');
/* los dos selectores viven sincronizados: los índices 0-2 son la cabecera
   de tácticas y los 3-5 el selector en vivo de la boardbar del laboratorio */
check(planesC.isOn.length === 6 && planesC.isOn[5] === true && planesC.isOn[3] === false, 'el selector en vivo de la boardbar no va sincronizado con el de cabecera');

/* volver al A: la identidad archivada se restaura entera */
await page.locator('[data-action="tac-plan"][data-arg="0"]').first().click();
await page.waitForTimeout(900);
const planesA = await page.evaluate(() => ({
  active: PCF.league.state.tactics.activePlan,
  run9: ((PCF.league.state.tactics.advanced.runs || {}).attack || {})['9'] || null,
  line: PCF.league.state.tactics.advanced.line,
  width: PCF.league.state.tactics.advanced.width,
}));
console.log('=== PLANES A/B/C: VUELTA AL PLAN A ===');
console.log(JSON.stringify(planesA, null, 1));
check(planesA.active === 0, 'no se vuelve al plan A');
check(planesA.run9 && planesA.run9.dy < -5, 'el dibujo del plan A no se restaura al volver');
check(planesA.line === 2, `la línea de presión del plan A no se restaura (${planesA.line})`);
check(planesA.width === 2, `la amplitud del plan A no se restaura (${planesA.width})`);
await page.screenshot({ path: `${outDir}/tactica-planes.png` });

/* --- El modelo convive con un partido real del motor --- */
await page.locator('[data-action="close-screen"]').first().click();
await page.waitForTimeout(800);
await page.locator('#btn-play').first().click();
await page.waitForTimeout(900);
const quick = page.locator('[data-action="quick"]').first();
check(await quick.count() > 0, 'no se abrió la previa del partido');
if (await quick.count()) await quick.click();
await page.waitForTimeout(2400);
const match = await page.evaluate(() => ({
  played: Object.keys(PCF.league.state.played).length,
  last: PCF.league.state.lastMatch ? `${PCF.league.state.lastMatch.hg}-${PCF.league.state.lastMatch.ag}` : null,
  wear: PCF.league.tacticalReport().wear,
}));
console.log('=== PARTIDO CON TÁCTICA AVANZADA ===');
console.log(JSON.stringify(match, null, 1));
check(match.played >= 1, 'no se disputó el partido con la táctica avanzada activa');

/* --- Persistencia: guardar y recargar (incluye lo dibujado en pizarra) --- */
await page.evaluate(() => PCF.league.save());
await page.reload({ waitUntil: 'networkidle', timeout: 20000 });
await page.waitForTimeout(1500);
const persisted = await page.evaluate(() => {
  const av = PCF.league.state.tactics.advanced;
  return {
    attack7: (av.runs.attack || {})['7'] || null,
    attack9: (av.runs.attack || {})['9'] || null,
    simarrow9: ((av.simarrows || {}).attack || {})['9'] || null,
    simpos7: ((av.simpos || {}).attack || {})['7'] || null,
    simmark5: ((av.simarrows || {}).defense || {})['5'] || null,
    defenseCount: Object.keys(av.runs.defense || {}).length,
    width: av.width,
    line: av.line,
    lanes: (av.lanes || []).slice(),
    focus: av.focus,
    ballMed: av.ball.MED,
    mark2: (av.marking || {})['2'],
    mark5: (av.marking || {})['5'],
    activePlan: PCF.league.state.tactics.activePlan,
    plans: (PCF.league.state.tactics.plans || []).length,
    played: Object.keys(PCF.league.state.played).length,
    report: PCF.league.tacticalReport(),
  };
});
console.log('=== PERSISTENCIA TRAS RECARGAR ===');
console.log(JSON.stringify(persisted, null, 1));
check(persisted.attack7 && persisted.attack7.dy < 0, 'la flecha manual de ataque no persiste');
check(persisted.attack9 && persisted.attack9.dy < -5, 'el desmarque dibujado en pizarra no persiste en runs');
check(persisted.simarrow9 && persisted.simarrow9.type === 'run', 'la flecha tal cual se dibujó (simarrows) no persiste');
check(persisted.simpos7 && persisted.simpos7.x > 0.55, 'el despliegue arrastrado (simpos) no persiste');
check(persisted.simmark5 && persisted.simmark5.type === 'mark', 'el marcaje de pizarra (simarrows defensa) no persiste');
check(persisted.defenseCount >= 8, 'la pauta de defensa no persiste');
check(persisted.width === 2, 'la amplitud no persiste');
check(persisted.line === 2, 'la línea de presión movida no persiste');
check(Array.isArray(persisted.lanes) && persisted.lanes.length === 3 && persisted.lanes[0] === true && persisted.lanes[2] === false, `los carriles conmutados no persisten (${persisted.lanes})`);
check(persisted.focus === 1, `la orientación proyectada no persiste resincronizada (${persisted.focus})`);
check(persisted.activePlan === 0 && persisted.plans === 3, `los planes A/B/C no persisten (activo ${persisted.activePlan}, ${persisted.plans} planes)`);
check(persisted.ballMed === 3, 'el seguimiento del balón no persiste');
check(persisted.mark2 === 2, 'el marcaje por posición no persiste');
check(persisted.mark5 === 2, 'el marcaje al hombre de pizarra no persiste en el modelo');
check(persisted.played >= 1, 'el partido jugado no persiste');

console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS FUNCIONALES (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
