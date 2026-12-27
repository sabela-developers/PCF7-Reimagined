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
await page.waitForTimeout(800);
// 3-2-4-1 como la captura
await page.evaluate(() => { const A = window.PCFALI; A.S.form='3-2-4-1'; A.autofill(true); A.render(); });
await page.waitForTimeout(800);
// badges de demarcación en la tabla del once
const badges = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  return [...doc.querySelectorAll('.tbl tbody tr')].map(tr => {
    const dem = tr.querySelector('td:nth-child(3)') || tr.querySelector('.dem');
    return { name: tr.querySelector('td:nth-child(2)')?.textContent.trim().slice(0,30), dem: dem?.textContent.trim() };
  }).filter(x => x.dem && /⚠|→|\?/.test(x.dem));
});
console.log('BADGES ALI:', JSON.stringify(badges));
// ahora tácticas
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForFunction(() => { const h=document.querySelector('#scr-body [data-tacpro]'); return h && h.shadowRoot && window.PCFPRO; }, null, { timeout: 15000 });
await page.waitForTimeout(1500);
const pro = await page.evaluate(() => {
  const P = window.PCFPRO;
  const findings = P.analystFindings ? P.analystFindings() : [];
  return findings.map(f => ({ id: f.id, title: f.title, kind: f.action && f.action.kind, sev: f.severity }));
});
console.log('FINDINGS:', JSON.stringify(pro, null, 1));
await browser.close();
