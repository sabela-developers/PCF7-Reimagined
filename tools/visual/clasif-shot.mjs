/* Captura la vista de clasificación del manager. Uso: node tools/visual/clasif-shot.mjs [url] [tag] */
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5196/';
const tag = process.argv[3] || 'x';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 100)));
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
await page.waitForTimeout(1500);
const card = page.locator('[data-lmod="manager"]').first();
if (await card.count()) { await card.click(); await page.waitForTimeout(900); }
const go = page.locator('.ps-btn--go, [data-ps="go"]').first();
if (await go.count()) { await go.click(); await page.waitForTimeout(1500); }
const chip = page.locator('.ts-chip').first();
if (await chip.count()) { await chip.click(); await page.waitForTimeout(700); }
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
if (await club.count()) { await club.click(); await page.waitForTimeout(500); }
const goBtn = page.locator('[data-ts="go"]').first();
if (await goBtn.count() && !(await goBtn.isDisabled())) {
  await goBtn.click();
  await page.waitForTimeout(6000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
}
const cls = page.locator('[data-open="clasificacion"]').first();
if (await cls.count()) {
  await cls.click();
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
      const r = document.querySelector('#modal-body tr.is-user');
      if (r) r.scrollIntoView({ block: 'center' });
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `artifacts/visual/clasif-${tag}.png` });
  console.log('captura ok | errores: ' + (errors.length ? errors.join(';') : 'ninguno'));
} else console.log('no se encontro el boton clasificacion');
await browser.close();
