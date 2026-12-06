import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
console.log('paso 1: launcher cargado');
await page.click('[data-lmod="manager"]');
await page.waitForTimeout(1000);
console.log('paso 2: setup visible?', await page.locator('.ps-btn--go').count());
await page.click('.ps-btn--go');
console.log('paso 3: click SEGUIR hecho, esperando teamsel...');
await page.waitForTimeout(5000);
const ts = await page.evaluate(() => ({
  yrMain: !!document.querySelector('.ts-yr-main'),
  visible: !!(PCF.teamsel && PCF.teamsel.visible),
  ligas: PCF.world.all().length,
}));
console.log('paso 4: teamsel estado:', JSON.stringify(ts));
if (ts.yrMain) {
  await page.click('.ts-yr-main');
  await page.waitForTimeout(500);
  const panel = await page.evaluate(() => ({
    open: !!document.querySelector('.ts-yr-panel.is-open'),
    tiles: document.querySelectorAll('.ts-yr-panel .ts-yr').length,
  }));
  console.log('paso 5: panel:', JSON.stringify(panel));
  await page.screenshot({ path: 'artifacts/visual/years-panel.png' });
  const tile = page.locator('.ts-yr-panel .ts-yr', { hasText: '10/11' }).first();
  if (await tile.count()) {
    await tile.click();
    await page.waitForTimeout(800);
    console.log('paso 6: temporada tras click:', await page.evaluate(() => document.querySelector('.ts-yr-main b')?.textContent));
    await page.screenshot({ path: 'artifacts/visual/years-selected.png' });
  }
}
console.log('errores:', errs.length ? errs.slice(0, 4) : 'ninguno');
await browser.close();
