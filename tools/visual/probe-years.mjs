import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.click('[data-lmod="manager"]');
await page.waitForTimeout(900);
const go = page.locator('.ps-btn--go').first();
if (await go.count()) await go.click();
await page.waitForTimeout(2500);
// abrir panel de temporadas
const yr = page.locator('.ts-yr-main').first();
if (await yr.count()) {
  await yr.click();
  await page.waitForTimeout(500);
} else errs.push('no existe .ts-yr-main');
await page.screenshot({ path: 'artifacts/visual/years-panel.png' });
const st = await page.evaluate(() => ({
  panel: !!document.querySelector('.ts-yr-panel.is-open'),
  tiles: document.querySelectorAll('.ts-yr-panel .ts-yr').length,
}));
console.log('panel:', JSON.stringify(st), '| errores:', errs.length ? errs : 'ninguno');
// click en 2010/2011 y comprobar que cambia
const tile = page.locator('.ts-yr-panel .ts-yr', { hasText: '10/11' }).first();
if (await tile.count()) {
  await tile.click();
  await page.waitForTimeout(700);
  const cur = await page.evaluate(() => document.querySelector('.ts-yr-main b')?.textContent);
  console.log('temporada tras click:', cur);
}
await browser.close();
