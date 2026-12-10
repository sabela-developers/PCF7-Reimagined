/* Verificación end-to-end de la TÁCTICA AVANZADA:
   launcher → setup → teamsel 2000/01 → Real Madrid → Tácticas → Avanzadas.
   Comprueba el estado neutro, edición de vectores por fase, seguimiento del
   balón, marcaje por posición, simulación de jugada, efecto cuantificado en
   tacticalReport(), partido jugado y persistencia tras recargar.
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

/* --- Simulación de jugada: simulador 2D en tiempo real contra el próximo rival --- */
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
/* reiniciar: el botón se prueba por la caída brusca del reloj (de ~15 min a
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
await page.locator('[data-action="tsim-speed"][data-arg="1"]').first().click();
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

/* --- Persistencia: guardar y recargar --- */
await page.evaluate(() => PCF.league.save());
await page.reload({ waitUntil: 'networkidle', timeout: 20000 });
await page.waitForTimeout(1500);
const persisted = await page.evaluate(() => {
  const av = PCF.league.state.tactics.advanced;
  return {
    attack7: (av.runs.attack || {})['7'] || null,
    defenseCount: Object.keys(av.runs.defense || {}).length,
    width: av.width,
    ballMed: av.ball.MED,
    mark2: (av.marking || {})['2'],
    played: Object.keys(PCF.league.state.played).length,
    report: PCF.league.tacticalReport(),
  };
});
console.log('=== PERSISTENCIA TRAS RECARGAR ===');
console.log(JSON.stringify(persisted, null, 1));
check(persisted.attack7 && persisted.attack7.dy < 0, 'la flecha manual de ataque no persiste');
check(persisted.defenseCount >= 8, 'la pauta de defensa no persiste');
check(persisted.width === 2, 'la amplitud no persiste');
check(persisted.ballMed === 3, 'el seguimiento del balón no persiste');
check(persisted.mark2 === 2, 'el marcaje por posición no persiste');
check(persisted.played >= 1, 'el partido jugado no persiste');

console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS FUNCIONALES (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
