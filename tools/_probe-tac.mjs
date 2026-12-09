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
// tácticas completa
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'artifacts/visual/tac-antes.png' });
// cabecera sola
await page.locator('.scr__head').screenshot({ path: 'artifacts/visual/head-antes.png' });
// medidas: qué desborda en tácticas
const m = await page.evaluate(() => {
  const r = {};
  const side = document.querySelector('.tac__side');
  const wrap = document.querySelector('.tac__tablewrap');
  const shell = document.querySelector('.tac-shell');
  const body = document.querySelector('.scr__body');
  const tac = document.querySelector('.tac');
  const pitch = document.querySelector('.tac__pitch');
  const head = document.querySelector('.scr__head');
  r.head = head ? head.offsetHeight : -1;
  r.bodyScroll = body ? body.scrollHeight - body.clientHeight : -1;
  r.sideScroll = side ? side.scrollHeight - side.clientHeight : -1;
  r.sideH = side ? side.offsetHeight : -1;
  r.pitchH = pitch ? pitch.offsetHeight : -1;
  r.tacH = tac ? tac.offsetHeight : -1;
  r.shellH = shell ? shell.offsetHeight : -1;
  r.sideOverflow = side ? side.scrollHeight - side.clientHeight : -1;
  r.tablaScroll = wrap ? wrap.scrollHeight - wrap.clientHeight : -1;
  return r;
});
console.log('medidas tácticas:', JSON.stringify(m));
// alineación: el botón volver
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(900);
await page.locator('.scr__foot').screenshot({ path: 'artifacts/visual/back-antes.png' }).catch(()=>{});
await browser.close();
console.log('capturas listas');
