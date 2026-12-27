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
await page.evaluate(() => { const A = window.PCFALI; A.S.form='3-2-4-1'; A.autofill(true); A.render(); });
await page.waitForTimeout(600);
const badges = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  return [...doc.querySelectorAll('.tbl tbody tr')].map(tr => ({
    name: (tr.querySelector('td:nth-child(2)')?.textContent||'').trim().replace(/\s+/g,' ').slice(0,30),
    dem: tr.querySelector('td:nth-child(3)')?.textContent.trim()
  })).filter(x => x.dem && x.dem.includes('→'));
});
console.log('BADGES:', JSON.stringify(badges));
// navegar a tacticas por la tarjeta del segundo
await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').contentDocument;
  doc.querySelector('.asst2').click();
});
await page.waitForFunction(() => { const h=document.querySelector('#scr-body [data-tacpro]'); return h && h.shadowRoot && window.PCFPRO && h.contentDocument.querySelector('.tac-v2'); }, null, { timeout: 15000 });
await page.waitForTimeout(1800);
const out = await page.evaluate(() => {
  const P = window.PCFPRO;
  const st = P.state;
  const findings = (P.analystFindings ? P.analystFindings() : []).map(f => ({ id: f.id, title: (f.title||'').slice(0,60), kind: f.action && f.action.kind, sev: f.severity }));
  const xi = (st.players || []).filter(p => p.slotIndex != null || p.inXI).map(p => ({
    name: p.name, dem: p.dem, nz: p.naturalZone ? `${p.naturalZone.x.toFixed(2)},${p.naturalZone.y.toFixed(2)}` : null,
  }));
  return { findings, xi, formation: st.slots[st.activeSlot].formation };
});
console.log('FORM:', out.formation);
console.log('XI:', JSON.stringify(out.xi));
console.log('FINDINGS:', JSON.stringify(out.findings));
await browser.close();
