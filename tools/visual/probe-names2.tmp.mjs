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
await page.waitForTimeout(1200);
const st = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  const chips = [...doc.querySelectorAll('.pn .lb')].map(lb => {
    const r = lb.getBoundingClientRect();
    return { name: lb.textContent.trim(), l: r.left, r: r.right, t: r.top, b: r.bottom };
  });
  const overlaps = [];
  for (let i = 0; i < chips.length; i++) for (let j = i+1; j < chips.length; j++) {
    const a = chips[i], b = chips[j];
    if (a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t) overlaps.push([a.name, b.name]);
  }
  const fars = [...doc.querySelectorAll('.pn[data-label-offset="far"]')].map(n => n.querySelector('.lb-name')?.textContent);
  return { overlaps, fars };
});
console.log('SOLAPES:', JSON.stringify(st, null, 1));
// estilo .bi.sel: seleccionar un suplente y medir
await page.locator('.bi').first().click();
await page.waitForTimeout(500);
const sel = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  const s = doc.querySelector('.bi.sel');
  if (!s) return null;
  const cs = getComputedStyle(s);
  return { outline: cs.outlineWidth, leftBorder: cs.borderLeftColor, bg: cs.backgroundColor,
    shadow: cs.boxShadow.slice(0, 80) };
});
console.log('SEL:', JSON.stringify(sel, null, 1));
await page.screenshot({ path: 'artifacts/visual/probe-alin-fixed.png' });
await browser.close();
