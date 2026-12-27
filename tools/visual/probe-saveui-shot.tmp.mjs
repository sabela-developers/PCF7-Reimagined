import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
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
// graba dos partidas para ver huecos llenos y libres
await page.evaluate(() => {
  PCF.saveui.open({mode:'grabar'});
});
await page.waitForSelector('.saveui');
await page.fill('#saveui-name','MI GRAN TEMPORADA');
await page.locator('.saveui__slot[data-sv="1"]').click();
await page.locator('[data-sv="go-save"]').click();
await page.waitForTimeout(300);
await page.evaluate(() => PCF.saveui.open({mode:'grabar'}));
await page.waitForSelector('.saveui');
await page.fill('#saveui-name','CONTRA EL BARÇA');
await page.locator('.saveui__slot[data-sv="3"]').click();
await page.locator('[data-sv="go-save"]').click();
await page.waitForTimeout(300);
// diálogo de cargar con las dos
await page.evaluate(() => PCF.saveui.open({mode:'cargar'}));
await page.waitForTimeout(400);
await page.screenshot({ path: 'artifacts/visual/saveui-cargar.png' });
await browser.close();
