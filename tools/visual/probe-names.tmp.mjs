import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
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
await page.waitForTimeout(900);
const st = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  // 1) desbordamiento de nombres en banco/no convocados
  const bis = [...doc.querySelectorAll('.bi')].map(bi => {
    const nm = bi.querySelector('.nm'), strong = nm?.querySelector('strong');
    return { name: strong?.textContent, nmOverflow: nm ? nm.scrollWidth - nm.clientWidth : 0,
      strongOverflow: strong ? strong.scrollWidth - strong.clientWidth : 0,
      rect: nm ? Math.round(nm.getBoundingClientRect().width) : 0 };
  }).filter(x => x.nmOverflow > 0 || x.strongOverflow > 0);
  // 2) solapes de chapas en el campo
  const chips = [...doc.querySelectorAll('.pn .lb')].map(lb => {
    const r = lb.getBoundingClientRect();
    return { name: lb.textContent.trim(), l: r.left, r: r.right, t: r.top, b: r.bottom };
  });
  const overlaps = [];
  for (let i = 0; i < chips.length; i++) for (let j = i+1; j < chips.length; j++) {
    const a = chips[i], b = chips[j];
    if (a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t) overlaps.push([a.name, b.name]);
  }
  // 3) cualquier otro texto desbordado en la pantalla
  const all = [...doc.querySelectorAll('.nm strong, .tname b, .pc .ph b')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent + ' (' + (e.scrollWidth-e.clientWidth) + 'px)');
  return { biOverflow: bis, chipOverlaps: overlaps, otros: all };
});
console.log(JSON.stringify(st, null, 1));
await page.screenshot({ path: 'artifacts/visual/probe-alin.png' });
await browser.close();
