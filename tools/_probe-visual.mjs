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
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
// TÁCTICAS
await page.locator('[data-open="tacticas"]').first().click({ timeout: 15000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: 'artifacts/visual/tac-v2.png' });
await page.locator('.scr__head').screenshot({ path: 'artifacts/visual/head-v2.png' });
const m = await page.evaluate(() => {
  const side = document.querySelector('.tac__side');
  const body = document.querySelector('.scr__body');
  const head = document.querySelector('.scr__head');
  return {
    head: head ? head.offsetHeight : -1,
    bodyScroll: body ? body.scrollHeight - body.clientHeight : -1,
    sideOverflow: side ? side.scrollHeight - side.clientHeight : -1,
    sideH: side ? side.offsetHeight : -1
  };
});
console.log('tácticas:', JSON.stringify(m));
// modal de predefinidas
await page.locator('[data-action="tac-presets"]').first().click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'artifacts/visual/presets-v2.png' });
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
// volver al escritorio y abrir ALINEACIÓN
await page.locator('[data-action="close-screen"]').first().click();
await page.waitForTimeout(900);
await page.locator('[data-open="alineacion"]').first().click({ timeout: 15000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: 'artifacts/visual/ali-v2.png' });
await page.locator('.scr__foot').screenshot({ path: 'artifacts/visual/back-v2.png' }).catch(() => {});
const m2 = await page.evaluate(() => {
  const sb = document.querySelector('.scr__body');
  const side = document.querySelector('.ali__side');
  return {
    bodyScroll: sb ? sb.scrollHeight - sb.clientHeight : -1,
    sideOverflow: side ? side.scrollHeight - side.clientHeight : -1
  };
});
console.log('alineación:', JSON.stringify(m2));
await browser.close();
console.log('capturas listas');
