/* Verificación end-to-end de las PREDEFINIDAS VISUALES de sistema:
   launcher → setup → teamsel 2000/01 → Real Madrid → Tácticas.
   Comprueba la rejilla de minicampos clicables (una tarjeta por sistema de
   D.formations, 11 puntos y portero diferenciado en cada una), el resaltado
   en oro del sistema activo, el cambio real de coordenadas en el campo
   grande al pulsar otra tarjeta, el reseteo de la selección pick-slot, la
   convivencia con las flechas de AVANZADAS y la ausencia de errores JS.
   Uso: node tools/visual/smoke-predefinidas.mjs [url] */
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
  booted: PCF.packboot.booted(), season: PCF.DATA.season,
  systems: Object.keys(PCF.DATA.formations).length,
  formation: PCF.league.state.formation,
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);
check(boot.systems >= 10, `sistemas registrados ${boot.systems} < 10`);

/* --- la rejilla de minicampos en la pizarra --- */
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(1000);
check(await page.locator('.tac__table').count() > 0, 'la pizarra base no se montó');

const grid = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.tac__controls .fgrid .fmini')];
  const names = Object.keys(PCF.DATA.formations);
  const rows = new Set(cards.map(c => Math.round(c.getBoundingClientRect().top)));
  const per = cards.map(c => ({
    arg: c.dataset.arg,
    dots: c.querySelectorAll('circle.fmini__dot').length,
    gk: c.querySelectorAll('circle.fmini__dot--gk').length,
    name: (c.querySelector('.fmini__name') || {}).textContent || '',
    pressed: c.getAttribute('aria-pressed'),
    on: c.classList.contains('is-on'),
  }));
  const active = cards.find(c => c.classList.contains('is-on'));
  const gold = active ? getComputedStyle(active).borderColor : '';
  return {
    count: cards.length, expected: names.length, rows: rows.size, per,
    activeArg: active ? active.dataset.arg : null, gold,
    formation: PCF.league.state.formation,
    everyNamed: per.every(c => c.name.trim().length > 0),
  };
});
console.log('=== REJILLA DE MINICAMPOS (PIZARRA) ===');
console.log(JSON.stringify({ ...grid, per: grid.per.slice(0, 3) }, null, 1));
check(grid.count === grid.expected, `tarjetas ${grid.count} != sistemas ${grid.expected}`);
check(grid.count >= 10, `tarjetas ${grid.count} < 10 (spec PCF7)`);
check(grid.per.every(c => c.dots === 11), 'algún minicampo no tiene exactamente 11 puntos');
check(grid.per.every(c => c.gk === 1), 'algún minicampo no diferencia al portero (1 punto oro)');
check(grid.everyNamed, 'alguna tarjeta no muestra el nombre del sistema');
check(grid.rows === 2, `la rejilla no se compone en 2 filas (salen ${grid.rows})`);
check(grid.activeArg === grid.formation, `tarjeta activa ${grid.activeArg} != sistema ${grid.formation}`);
check(grid.per.filter(c => c.pressed === 'true').length === 1, 'aria-pressed no marca exactamente una tarjeta');
check(/253, 224, 71/.test(grid.gold), `el sistema activo no se resalta en oro (${grid.gold})`);
await page.screenshot({ path: `${outDir}/predefinidas-pizarra-antes.png` });

/* --- interacción pick-slot: seleccionar un titular antes de cambiar --- */
await page.locator('.tac__pitch .slot').nth(5).click();
await page.waitForTimeout(400);
const selBefore = await page.evaluate(() => document.querySelectorAll('.tac__pitch .slot.is-selected').length);
check(selBefore === 1, `pick-slot no selecciona un titular (${selBefore})`);

/* --- pulsar la tarjeta del 4-3-3: cambio real en el campo grande --- */
const before = await page.evaluate(() => ({
  coords: [...document.querySelectorAll('.tac__pitch .slot')].map(s => `${s.style.left}|${s.style.top}`),
  slots: document.querySelectorAll('.tac__pitch .slot').length,
}));
await page.locator('.tac__controls .fmini[data-arg="4-3-3"]').first().click();
await page.waitForTimeout(800);
const after = await page.evaluate(() => ({
  formation: PCF.league.state.formation,
  coords: [...document.querySelectorAll('.tac__pitch .slot')].map(s => `${s.style.left}|${s.style.top}`),
  slots: document.querySelectorAll('.tac__pitch .slot').length,
  selected: document.querySelectorAll('.tac__pitch .slot.is-selected').length,
  onCount: document.querySelectorAll('.tac__controls .fmini.is-on').length,
  onArg: (document.querySelector('.tac__controls .fmini.is-on') || {}).dataset
    ? document.querySelector('.tac__controls .fmini.is-on').dataset.arg : null,
  outside: [...document.querySelectorAll('.tac__pitch .slot')].filter(s => {
    const x = parseFloat(s.style.left), y = parseFloat(s.style.top);
    return x < 0 || x > 100 || y < 0 || y > 100;
  }).length,
}));
console.log('=== TRAS PULSAR 4-3-3 ===');
console.log(JSON.stringify({ formation: after.formation, slots: after.slots, onArg: after.onArg }, null, 1));
check(after.formation === '4-3-3', `el sistema no cambió a 4-3-3 (${after.formation})`);
check(after.slots === 11 && before.slots === 11, `slots en campo ${after.slots} != 11`);
check(after.coords.some((c, i) => c !== before.coords[i]), 'las coordenadas del campo grande no cambiaron');
check(after.coords.join(',') !== before.coords.join(','), 'el dibujo del campo grande es idéntico al anterior');
check(after.selected === 0, 'la selección pick-slot no se reseteó al cambiar de sistema');
check(after.onCount === 1 && after.onArg === '4-3-3', `el oro no viajó a la tarjeta 4-3-3 (${after.onArg})`);
check(after.outside === 0, `hay ${after.outside} slots fuera del campo`);
await page.screenshot({ path: `${outDir}/predefinidas-pizarra-despues.png` });

/* --- convivencia con AVANZADAS: flecha dibujada, luego cambio de sistema --- */
await page.locator('[data-action="tac-mode"][data-arg="avanzadas"]').first().click();
await page.waitForTimeout(700);
await page.locator('[data-action="adv-tab"][data-arg="attack"]').first().click();
await page.waitForTimeout(500);
await page.locator('[data-action="adv-slot"][data-arg="7"]').first().click();
await page.waitForTimeout(350);
const pitchA = page.locator('[data-adv-pitch="attack"]').first();
const boxA = await pitchA.boundingBox();
check(!!boxA, 'no hay bounding box del pitch de ataque');
if (boxA) await page.mouse.click(boxA.x + boxA.width * 0.65, boxA.y + boxA.height * 0.25);
await page.waitForTimeout(700);
const preSwitch = await page.evaluate(() => ({
  vector: (PCF.league.state.tactics.advanced.runs.attack || {})['7'] || null,
  arrows: document.querySelectorAll('.adv-arrow').length,
}));
check(preSwitch.vector && preSwitch.vector.dy < 0, 'no se trazó la flecha de ataque previa al cambio');
console.log('=== FLECHA PREVIA AL CAMBIO ===');
console.log(JSON.stringify(preSwitch, null, 1));

/* cambiar de sistema desde la propia vista avanzada no es posible (el selector
   vive en la pizarra): se sale y se vuelve, que es el camino del usuario */
await page.locator('[data-action="tac-mode"][data-arg="pizarra"]').first().click();
await page.waitForTimeout(600);
await page.locator('.tac__controls .fmini[data-arg="5-3-2"]').first().click();
await page.waitForTimeout(700);
await page.locator('[data-action="tac-mode"][data-arg="avanzadas"]').first().click();
await page.waitForTimeout(700);
const postSwitch = await page.evaluate(() => {
  const lines = [...document.querySelectorAll('.adv-arrow')];
  return {
    formation: PCF.league.state.formation,
    slots: document.querySelectorAll('.adv-slot').length,
    arrows: lines.length,
    vector: (PCF.league.state.tactics.advanced.runs.attack || {})['7'] || null,
    outArrows: lines.filter(l => {
      const x2 = parseFloat(l.getAttribute('x2')), y2 = parseFloat(l.getAttribute('y2'));
      return !(x2 >= 0 && x2 <= 100 && y2 >= 0 && y2 <= 100);
    }).length,
    report: (() => { try { const r = PCF.league.tacticalReport(); return { ok: true, atkMul: r.atkMul }; }
      catch (e) { return { ok: false, err: e.message }; } })(),
  };
});
console.log('=== AVANZADAS TRAS CAMBIAR A 5-3-2 ===');
console.log(JSON.stringify(postSwitch, null, 1));
check(postSwitch.formation === '5-3-2', `el sistema no cambió a 5-3-2 (${postSwitch.formation})`);
check(postSwitch.slots === 11, `slots avanzados ${postSwitch.slots} != 11`);
check(postSwitch.arrows >= 1, 'las flechas por slot no se reinterpretan contra el nuevo dibujo');
check(postSwitch.vector && postSwitch.vector.dy < 0, 'el vector del slot 7 se perdió al cambiar de sistema');
check(postSwitch.outArrows === 0, `hay ${postSwitch.outArrows} flechas fuera del campo`);
check(postSwitch.report.ok, `tacticalReport rompe tras el cambio: ${postSwitch.report.err || ''}`);
await page.screenshot({ path: `${outDir}/predefinidas-avanzadas-5-3-2.png` });

/* --- la misma rejilla en ALINEACIÓN --- */
await page.locator('[data-action="close-screen"]').first().click();
await page.waitForTimeout(900);
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(900);
const ali = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.ali__systems .fgrid .fmini')];
  const rows = new Set(cards.map(c => Math.round(c.getBoundingClientRect().top)));
  const active = cards.find(c => c.classList.contains('is-on'));
  return {
    count: cards.length, rows: rows.size,
    activeArg: active ? active.dataset.arg : null,
    formation: PCF.league.state.formation,
    dotsOk: cards.every(c => c.querySelectorAll('circle.fmini__dot').length === 11),
    overflow: (() => {
      const g = document.querySelector('.ali__systems .fgrid');
      return g ? g.scrollWidth - g.clientWidth : 99;
    })(),
  };
});
console.log('=== REJILLA EN ALINEACIÓN ===');
console.log(JSON.stringify(ali, null, 1));
check(ali.count >= 10, `alineación solo pinta ${ali.count} tarjetas`);
check(ali.rows === 2, `la rejilla de alineación no se compone en 2 filas (salen ${ali.rows})`);
check(ali.activeArg === '5-3-2', `alineación no refleja el sistema activo (${ali.activeArg})`);
check(ali.dotsOk, 'algún minicampo de alineación no tiene 11 puntos');
check(ali.overflow <= 1, `la rejilla de alineación desborda ${ali.overflow}px`);
await page.screenshot({ path: `${outDir}/predefinidas-alineacion.png` });

/* --- persistencia tras recarga: el sistema elegido sobrevive --- */
await page.evaluate(() => PCF.league.save());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const persisted = await page.evaluate(() => PCF.league.state.formation);
console.log(`sistema tras recarga: ${persisted}`);
check(persisted === '5-3-2', `el sistema no persistió tras recargar (${persisted})`);

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach(e => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach(f => console.log('  ' + f)); }
if (!errors.length && !fails.length) console.log('TODO EN VERDE — predefinidas visuales correctas');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
