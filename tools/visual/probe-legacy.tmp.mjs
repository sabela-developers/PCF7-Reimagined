import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.locator('[data-lmod="manager"]').first().click();
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1200);
const yp = page.locator('[data-ts="ypanel"]').first();
if (await yp.count()) await yp.click();
await page.locator('[data-ts="year:2026/2027"]').first().click().catch(()=>{});
await page.waitForTimeout(400);
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!await club.count()) club = page.locator('.ts-club').first();
await club.click();
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(6000);
// simular SOLO un save legado: blob en la clave vieja, sin huecos
await page.evaluate(() => {
  for(let i=1;i<=8;i++) localStorage.removeItem('pcf7-slot-'+i);
  localStorage.removeItem('pcf7-slots'); localStorage.removeItem('pcf7-current');
  const key = (window.PCF && PCF.DATA && PCF.DATA.saveKey) || 'pcf7-temporada-99';
  const S = PCF.league.state;
  localStorage.setItem(key, JSON.stringify(S));
  window.__KEY = key;
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(1500);
const btn = page.locator('[data-ps="load"]').first();
console.log('CARGAR-VISIBLE:', await btn.count());
await btn.click();
await page.waitForTimeout(600);
const dlg = await page.evaluate(() => ({
  open: !!document.querySelector('.saveui'),
  legacy: document.querySelector('.saveui__slot--legacy')?.innerText.replace(/\s+/g,' ').slice(0,90) || null,
  rows: document.querySelectorAll('.saveui__slot').length,
  canLoad: !document.querySelector('[data-sv="go-load"]')?.disabled
}));
console.log('DLG:', JSON.stringify(dlg));
// cargar la partida anterior → entra al despacho
await page.screenshot({ path: 'artifacts/visual/saveui-legacy.png' });
await page.locator('[data-sv="go-load"]').click();
await page.waitForTimeout(1500);
const desk = await page.evaluate(() => ({ saveuiGone: !document.querySelector('.saveui'), setupHidden: document.getElementById('setup')?.hidden }));
console.log('LOADED:', JSON.stringify(desk));
await browser.close();
