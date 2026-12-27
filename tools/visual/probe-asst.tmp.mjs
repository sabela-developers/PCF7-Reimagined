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
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForFunction(() => { const h=document.querySelector('#scr-body [data-alipro]'); return h && h.shadowRoot && window.PCFALI; }, null, { timeout: 15000 });
await page.waitForTimeout(1000);
// clic real en la tarjeta del segundo entrenador
await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  const card = doc.querySelector('.asst2');
  card.scrollIntoView({block:'center'});
});
await page.waitForTimeout(300);
const box = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  const r = doc.querySelector('.asst2').getBoundingClientRect();
  return {x: r.left + r.width/2, y: r.top + 30, cursor: getComputedStyle(doc.querySelector('.asst2')).cursor};
});
console.log('CARD:', JSON.stringify(box));
await page.mouse.click(box.x, box.y);
await page.waitForTimeout(1500);
const where = await page.evaluate(() => {
  const tp = document.querySelector('#scr-body [data-tacpro]');
  const ap = document.querySelector('#scr-body [data-alipro]');
  return { tacpro: !!(tp && tp.shadowRoot && tp.shadowRoot.querySelector('.tac-v2')), alipro: !!ap,
           title: document.querySelector('.scr__bar-title, .scr-title')?.textContent || document.title };
});
console.log('DESTINO:', JSON.stringify(where));
await browser.close();
