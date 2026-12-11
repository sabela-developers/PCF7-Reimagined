/* Verificación end-to-end de las PREDEFINIDAS VISUALES de sistema
   (reescrita en el trasplante 3c paso 4: la pizarra clásica murió — la
   rejilla viva es la de ALINEACIÓN, que comparte formationButtons() con
   todo el juego):
   launcher → setup → teamsel 2000/01 → Real Madrid → Alineación.
   Comprueba la anatomía de la rejilla de minicampos clicables (una
   tarjeta por sistema de D.formations, 11 puntos y portero diferenciado
   en cada una, nombre visible, dos filas, oro y aria-pressed en la activa),
   la anatomía del campo grande (11 chapas dentro del campo), el cambio
   real al pulsar la tarjeta del 4-3-3 (estado, oro que viaja, coordenadas
   nuevas, selección pick-slot reseteada) y la persistencia tras recarga.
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

/* --- la rejilla de minicampos en ALINEACIÓN --- */
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(1000);
check(await page.locator('.ali__pitch').count() > 0, 'la pantalla de alineación no se montó');

const grid = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.ali__systems .fgrid .fmini')];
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
console.log('=== REJILLA DE MINICAMPOS (ALINEACIÓN) ===');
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

/* --- anatomía del campo grande --- */
const pitch0 = await page.evaluate(() => ({
  slots: document.querySelectorAll('.ali__pitch .slot').length,
  outside: [...document.querySelectorAll('.ali__pitch .slot')].filter(s => {
    const x = parseFloat(s.style.left), y = parseFloat(s.style.top);
    return x < 0 || x > 100 || y < 0 || y > 100;
  }).length,
  gk: document.querySelectorAll('.ali__pitch .slot--gk').length,
}));
console.log('=== CAMPO GRANDE ===');
console.log(JSON.stringify(pitch0, null, 1));
check(pitch0.slots === 11, `el campo grande no tiene 11 chapas (${pitch0.slots})`);
check(pitch0.outside === 0, `hay ${pitch0.outside} chapas fuera del campo`);
check(pitch0.gk === 1, `el portero no va diferenciado (${pitch0.gk})`);
await page.screenshot({ path: `${outDir}/predefinidas-alineacion-antes.png` });

/* --- interacción pick-slot: seleccionar un titular antes de cambiar --- */
await page.locator('.ali__pitch .slot').nth(5).click();
await page.waitForTimeout(400);
const selBefore = await page.evaluate(() => document.querySelectorAll('.ali__pitch .slot.is-selected').length);
check(selBefore === 1, `pick-slot no selecciona un titular (${selBefore})`);

/* --- pulsar la tarjeta del 4-3-3: cambio real en estado y dibujo --- */
const before = await page.evaluate(() => ({
  coords: [...document.querySelectorAll('.ali__pitch .slot')].map(s => `${s.style.left}|${s.style.top}`),
}));
await page.locator('.ali__systems .fmini[data-arg="4-3-3"]').first().click();
await page.waitForTimeout(900);
const after = await page.evaluate(() => ({
  formation: PCF.league.state.formation,
  coords: [...document.querySelectorAll('.ali__pitch .slot')].map(s => `${s.style.left}|${s.style.top}`),
  slots: document.querySelectorAll('.ali__pitch .slot').length,
  selected: document.querySelectorAll('.ali__pitch .slot.is-selected').length,
  onCount: document.querySelectorAll('.ali__systems .fmini.is-on').length,
  onArg: (document.querySelector('.ali__systems .fmini.is-on') || {}).dataset
    ? document.querySelector('.ali__systems .fmini.is-on').dataset.arg : null,
  pressedCount: [...document.querySelectorAll('.ali__systems .fmini')].filter(c => c.getAttribute('aria-pressed') === 'true').length,
  outside: [...document.querySelectorAll('.ali__pitch .slot')].filter(s => {
    const x = parseFloat(s.style.left), y = parseFloat(s.style.top);
    return x < 0 || x > 100 || y < 0 || y > 100;
  }).length,
}));
console.log('=== TRAS PULSAR 4-3-3 ===');
console.log(JSON.stringify({ formation: after.formation, slots: after.slots, onArg: after.onArg }, null, 1));
check(after.formation === '4-3-3', `el sistema no cambió a 4-3-3 (${after.formation})`);
check(after.slots === 11, `slots en campo ${after.slots} != 11`);
check(after.coords.join(',') !== before.coords.join(','), 'el dibujo del campo grande es idéntico al anterior');
check(after.coords.some((c, i) => c !== before.coords[i]), 'las coordenadas del campo grande no cambiaron');
check(after.selected === 0, 'la selección pick-slot no se reseteó al cambiar de sistema');
check(after.onCount === 1 && after.onArg === '4-3-3', `el oro no viajó a la tarjeta 4-3-3 (${after.onArg})`);
check(after.pressedCount === 1, `aria-pressed no quedó en exactamente una tarjeta (${after.pressedCount})`);
check(after.outside === 0, `hay ${after.outside} slots fuera del campo`);
await page.screenshot({ path: `${outDir}/predefinidas-alineacion-433.png` });

/* --- persistencia tras recarga: el sistema elegido sobrevive --- */
await page.evaluate(() => PCF.league.save());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const persisted = await page.evaluate(() => PCF.league.state.formation);
console.log(`sistema tras recarga: ${persisted}`);
check(persisted === '4-3-3', `el sistema no persistió tras recargar (${persisted})`);

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach(e => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach(f => console.log('  ' + f)); }
if (!errors.length && !fails.length) console.log('TODO EN VERDE — predefinidas visuales correctas');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
