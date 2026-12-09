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
// comprobacion bootflash: js-boot presente tras arrancar
const boot = await page.evaluate(() => ({
  jsboot: document.documentElement.classList.contains('js-boot'),
  vis: getComputedStyle(document.querySelector('.app')).visibility
}));
console.log('arranque: js-boot=' + boot.jsboot, '| .app=' + boot.vis);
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
// lesionados
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(1100);
await page.locator('.toolbar--alifam [data-open="lesionados"]').first().click();
await page.waitForTimeout(1100);
await page.screenshot({ path: 'artifacts/visual/les-footer.png' });
// seguros
await page.locator('.toolbar--alifam [data-open="seguros"]').first().click();
await page.waitForTimeout(1100);
await page.screenshot({ path: 'artifacts/visual/seg-footer.png' });
// medidas del posible desborde
const med = await page.evaluate(() => {
  const body = document.querySelector('.scr__body');
  return { scrollH: body ? body.scrollHeight : 0, clientH: body ? body.clientHeight : 0, scrollY: window.scrollY };
});
console.log('scr_body scrollHeight=' + med.scrollH, 'clientHeight=' + med.clientH);
console.log('errores:', errors.length ? errors.join(' | ') : 'ninguno');
await browser.close();
