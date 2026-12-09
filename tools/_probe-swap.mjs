import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { existsSync } = require('fs');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', err => errors.push(String(err.message).slice(0, 100)));
await page.goto('http://127.0.0.1:5196/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().click();
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(1300);
const antes = await page.evaluate(() => {
  const sep = [...document.querySelectorAll('.ali__sep')].map(s => s.textContent.trim().slice(0, 30));
  const xiRows = [...document.querySelectorAll('.tac-row.is-xi .tac-row__name')].map(x => x.textContent.trim());
  return { secciones: sep, primerXi: xiRows[0] || '', nXi: xiRows.length };
});
console.log('antes:', JSON.stringify(antes));
// intercambio: clic en un alineado y luego en un convocado no-alineado
const alineado = page.locator('.tac-row.is-xi').nth(4); // un defensa/medio
const nombreAlineado = await alineado.locator('.tac-row__name').textContent();
await alineado.click();
await page.waitForTimeout(350);
// el primer convocado que no esta en el once (fila sin is-xi dentro de la segunda seccion)
const convocado = page.locator('.tac-row:not(.is-xi):not(.ali__row--out)').first();
const nombreConv = await convocado.locator('.tac-row__name').textContent();
await convocado.click();
await page.waitForTimeout(600);
const despues = await page.evaluate(() => {
  const xiNames = [...document.querySelectorAll('.tac-row.is-xi .tac-row__name')].map(x => x.textContent.trim());
  return { nXi: xiNames.length, xi: xiNames.slice(0, 12) };
});
console.log('intercambio:', nombreAlineado.trim(), '<->', nombreConv.trim());
console.log('despues: xi tiene', despues.nXi, 'jugadores; entra el convocado?', despues.xi.some(n => n.includes(nombreConv.trim().split(' ')[0])) ? 'SI' : 'NO');
await page.screenshot({ path: 'artifacts/visual/ali-secciones.png' });
console.log('errores:', errors.length ? errors.join(' | ') : 'ninguno');
await browser.close();
