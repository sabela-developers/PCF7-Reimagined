import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { existsSync } = require('fs');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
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
await page.locator('[data-open="tacticas"]').first().click({ timeout: 15000 });
await page.waitForTimeout(1200);
await page.locator('[data-action="tac-presets"]').first().click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'artifacts/visual/presets-v3.png' });
// elegir la 3-2-4-1: NO debe cerrarse el modal y debe quedar marcada
const antes = await page.evaluate(() => PCF.league.state.formation);
await page.locator('.fmini[data-arg="3-2-4-1"]').first().click();
await page.waitForTimeout(800);
const r = await page.evaluate(() => ({
  despues: PCF.league.state.formation,
  modalAbierto: !document.getElementById('modal').hidden,
  marcada: !!document.querySelector('.fmini[data-arg="3-2-4-1"].is-on'),
  existe3241: !!PCF.DATA.formations['3-2-4-1'],
  slots: (PCF.DATA.formations['3-2-4-1'] || []).length,
  descripciones: document.querySelectorAll('.fmini__desc').length
}));
console.log(JSON.stringify({ antes, ...r }));
await page.screenshot({ path: 'artifacts/visual/presets-v3b.png' });
await browser.close();
console.log('probe modal listo');
