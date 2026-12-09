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
const antes = await page.evaluate(() => PCF.league.state.formation);
await page.locator('[data-action="tac-presets"]').first().click();
await page.waitForTimeout(700);
// clic en el minicampo de 4-3-3 — en el CENTRO del botón (donde cae el SVG)
const btn = page.locator('.fmini[data-arg="4-3-3"]').first();
const hayBtn = await btn.count();
await btn.click();
await page.waitForTimeout(800);
const despues = await page.evaluate(() => PCF.league.state.formation);
const modalAbierto = await page.evaluate(() => !document.getElementById('modal').hidden);
const sysbar = await page.locator('.tac__sysname').textContent().catch(() => 'N/A');
console.log(JSON.stringify({ antes, despues, hayBtn, modalAbierto, sysbar, cambia: antes !== despues }));
// segundo intento por si el primero no cuajó
if (antes === despues) {
  const btn2 = page.locator('.fmini[data-arg="4-3-3"]').first();
  if (await btn2.count()) { await btn2.click(); await page.waitForTimeout(800); }
  const d2 = await page.evaluate(() => PCF.league.state.formation);
  console.log('segundo intento:', d2);
}
await browser.close();
console.log('probe preset listo');
